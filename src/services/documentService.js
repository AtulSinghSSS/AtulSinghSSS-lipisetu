import { krutidevAdapter } from '../adapters/krutidevAdapter.js';
import { CONVERSION_MODES } from '../constants/conversion.js';
import { convertText, detectTextType } from './conversionService.js';
import { convertDocxInPlace, inspectDocxBuffer } from './docxService.js';
import {
  createGraphicsOnlyContextProxy,
  renderDigitalPdfPageLayout,
  renderImageOrOcrPageLayout,
} from './pageCanvasRenderer.js';

const IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif']);
const TEXT_EXTENSIONS = new Set(['txt', 'md', 'csv', 'log', 'json', 'text']);

export function getFileCategory(file) {
  if (!file) return 'unsupported';
  const name = (file.name || '').toLowerCase();
  const ext = name.includes('.') ? name.split('.').pop() : '';
  const type = (file.type || '').toLowerCase();

  if (ext === 'pdf' || type === 'application/pdf') return 'pdf';
  if (
    ext === 'docx' ||
    type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    return 'docx';
  }
  if (IMAGE_EXTENSIONS.has(ext) || type.startsWith('image/')) return 'image';
  if (TEXT_EXTENSIONS.has(ext) || type.startsWith('text/')) return 'text';
  return 'unsupported';
}

function extractPositionedPdfLines(items = [], styles = {}, viewport, utilTransform) {
  const positioned = [];

  for (const item of items) {
    const str = item.str ?? '';
    if (!str) continue;

    const m = utilTransform(viewport.transform, item.transform);
    const x = m[4];
    const y = m[5];
    const fontSize = Math.max(6, Math.hypot(m[2], m[3]) || Math.hypot(m[0], m[1]));
    const width = Math.max(0, (item.width || 0) * viewport.scale);
    const fontFamily = (styles?.[item.fontName]?.fontFamily || '').toLowerCase();
    const fontNameLower = (item.fontName || '').toLowerCase();

    positioned.push({
      x,
      y,
      width,
      fontSize,
      text: str,
      hasEOL: Boolean(item.hasEOL),
      isBold: fontFamily.includes('bold') || fontNameLower.includes('bold'),
      isItalic:
        fontFamily.includes('italic') ||
        fontFamily.includes('oblique') ||
        fontNameLower.includes('italic'),
    });
  }

  // Group positioned items into visual lines (preserving columns separated by wide horizontal gaps)
  const lines = [];
  let current = null;

  for (const item of positioned) {
    if (!current) {
      current = {
        x: item.x,
        y: item.y,
        endX: item.x + item.width,
        fontSize: item.fontSize,
        text: item.text,
        isBold: item.isBold,
        isItalic: item.isItalic,
      };
    } else {
      const sameBaseline = Math.abs(item.y - current.y) <= current.fontSize * 0.45;
      const gap = item.x - current.endX;
      const closeHorizontally = gap >= -current.fontSize * 0.5 && gap <= current.fontSize * 1.8;

      if (sameBaseline && closeHorizontally) {
        if (gap > current.fontSize * 0.2 && !current.text.endsWith(' ') && !item.text.startsWith(' ')) {
          current.text += ' ';
        }
        current.text += item.text;
        current.endX = Math.max(current.endX, item.x + item.width);
        current.fontSize = Math.max(current.fontSize, item.fontSize);
      } else {
        lines.push({
          ...current,
          width: Math.max(8, current.endX - current.x),
        });
        current = {
          x: item.x,
          y: item.y,
          endX: item.x + item.width,
          fontSize: item.fontSize,
          text: item.text,
          isBold: item.isBold,
          isItalic: item.isItalic,
        };
      }
    }

    if (item.hasEOL && current) {
      lines.push({
        ...current,
        width: Math.max(8, current.endX - current.x),
      });
      current = null;
    }
  }

  if (current) {
    lines.push({
      ...current,
      width: Math.max(8, current.endX - current.x),
    });
  }

  // Build readable plain text preserving line breaks
  const textLines = lines.map((l) => l.text.trimEnd()).filter((t) => t.length > 0);
  return {
    lines,
    plainText: textLines.join('\n').trim(),
  };
}

function collectOcrLines(ocrData) {
  const lines = [];
  for (const block of ocrData?.blocks || []) {
    for (const para of block.paragraphs || []) {
      for (const line of para.lines || []) {
        if (line.text && line.text.trim()) {
          lines.push({
            text: line.text.trim(),
            bbox: line.bbox,
            baseline: line.baseline,
          });
        }
      }
    }
  }
  return lines;
}

async function runOcrWithLayout(source, onProgress, labelPrefix = 'Recognizing text') {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('hin+eng', 1, {
    logger: (info) => {
      if (info?.status === 'recognizing text' && typeof info.progress === 'number') {
        const pct = Math.round(info.progress * 100);
        onProgress?.({
          stage: 'ocr',
          percent: pct,
          message: `${labelPrefix} (${pct}%)...`,
        });
      } else if (info?.status) {
        onProgress?.({
          stage: 'ocr',
          percent: 15,
          message: `${labelPrefix}: ${info.status}...`,
        });
      }
    },
  });

  try {
    const result = await worker.recognize(source, {}, { blocks: true });
    return {
      text: (result?.data?.text || '').trim(),
      ocrLines: collectOcrLines(result?.data),
    };
  } finally {
    await worker.terminate();
  }
}

async function extractTextFromTextFile(file, onProgress) {
  onProgress?.({ stage: 'reading', percent: 50, message: 'Reading text file...' });
  const text = await file.text();
  onProgress?.({ stage: 'done', percent: 100, message: 'Text file loaded.' });
  return {
    pages: [{ pageNumber: 1, text, method: 'text' }],
    usedOcr: false,
    hasKrutiPdfFont: false,
  };
}

async function extractDocxFile(file, onProgress) {
  onProgress?.({ stage: 'reading', percent: 30, message: 'Inspecting Word (.docx) package...' });
  const arrayBuffer = await file.arrayBuffer();
  const info = await inspectDocxBuffer(arrayBuffer);
  onProgress?.({ stage: 'done', percent: 100, message: 'Word (.docx) ready for in-place conversion.' });

  return {
    pages: [{ pageNumber: 1, text: info.text, method: 'docx' }],
    usedOcr: false,
    hasKrutiPdfFont: false,
    docxBuffer: arrayBuffer,
    docxMediaCount: info.mediaCount,
    docxParagraphCount: info.paragraphCount,
  };
}

async function extractPdfFile(file, onProgress) {
  onProgress?.({ stage: 'loading', percent: 10, message: 'Loading PDF engine...' });

  const [pdfjsLib, workerModule] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);

  pdfjsLib.GlobalWorkerOptions.workerSrc = workerModule.default;

  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;

  const pages = [];
  let hasKrutiPdfFont = false;
  let totalChars = 0;
  const renderScale = 2.0;

  for (let i = 1; i <= pdf.numPages; i++) {
    onProgress?.({
      stage: 'extracting',
      percent: Math.round((i / pdf.numPages) * 80),
      message: `Reading PDF page ${i} of ${pdf.numPages} & preserving graphics...`,
    });

    const page = await pdf.getPage(i);
    const baseViewport = page.getViewport({ scale: 1.0 });
    const viewport = page.getViewport({ scale: renderScale });
    const textContent = await page.getTextContent();

    if (textContent.styles) {
      for (const style of Object.values(textContent.styles)) {
        if (style?.fontFamily && krutidevAdapter.isKrutiFont(style.fontFamily)) {
          hasKrutiPdfFont = true;
        }
      }
    }

    const { lines, plainText } = extractPositionedPdfLines(
      textContent.items,
      textContent.styles,
      viewport,
      pdfjsLib.Util.transform
    );
    totalChars += plainText.length;

    let originalCanvas = null;
    let graphicsCanvas = null;
    let originalDataUrl = null;

    if (typeof document !== 'undefined') {
      originalCanvas = document.createElement('canvas');
      originalCanvas.width = viewport.width;
      originalCanvas.height = viewport.height;
      const origCtx = originalCanvas.getContext('2d', { willReadFrequently: true });
      await page.render({ canvasContext: origCtx, viewport }).promise;
      originalDataUrl = originalCanvas.toDataURL('image/png');

      graphicsCanvas = document.createElement('canvas');
      graphicsCanvas.width = viewport.width;
      graphicsCanvas.height = viewport.height;
      const gfxCtx = graphicsCanvas.getContext('2d');
      await page.render({
        canvasContext: createGraphicsOnlyContextProxy(gfxCtx),
        viewport,
      }).promise;
    }

    pages.push({
      pageNumber: i,
      text: plainText,
      method: 'pdf-text',
      widthPt: baseViewport.width,
      heightPt: baseViewport.height,
      originalCanvas,
      graphicsCanvas,
      originalDataUrl,
      pdfLines: lines,
    });
  }

  // Scanned/image-only PDF fallback using OCR with bounding boxes
  if (totalChars === 0 && pages.some((p) => p.originalCanvas)) {
    const ocrPages = [];
    for (const p of pages) {
      const { text, ocrLines } = await runOcrWithLayout(
        p.originalCanvas,
        onProgress,
        `Scanned PDF OCR (Page ${p.pageNumber}/${pages.length})`
      );
      ocrPages.push({
        ...p,
        text,
        method: 'pdf-ocr',
        ocrLines,
      });
    }

    onProgress?.({ stage: 'done', percent: 100, message: 'Scanned PDF OCR complete.' });
    return {
      pages: ocrPages,
      usedOcr: true,
      hasKrutiPdfFont: false,
    };
  }

  onProgress?.({ stage: 'done', percent: 100, message: 'PDF layout & text extracted.' });
  return {
    pages,
    usedOcr: false,
    hasKrutiPdfFont,
  };
}

async function loadImageToCanvas(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode uploaded image.'));
      el.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    return {
      canvas,
      dataUrl: canvas.toDataURL('image/png'),
      width: canvas.width,
      height: canvas.height,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function extractImageFile(file, onProgress) {
  onProgress?.({ stage: 'ocr', percent: 10, message: 'Loading image & starting Hindi OCR...' });
  const imgData =
    typeof document !== 'undefined' ? await loadImageToCanvas(file) : null;
  const { text, ocrLines } = await runOcrWithLayout(
    imgData?.canvas || file,
    onProgress,
    'Reading page image'
  );
  onProgress?.({ stage: 'done', percent: 100, message: 'Image OCR complete.' });

  return {
    pages: [
      {
        pageNumber: 1,
        text,
        method: 'image-ocr',
        widthPt: imgData ? imgData.width * 0.75 : 595,
        heightPt: imgData ? imgData.height * 0.75 : 842,
        originalCanvas: imgData?.canvas || null,
        originalDataUrl: imgData?.dataUrl || null,
        ocrLines,
      },
    ],
    usedOcr: true,
    hasKrutiPdfFont: false,
  };
}

export async function extractDocument(file, { onProgress } = {}) {
  const category = getFileCategory(file);
  if (category === 'unsupported') {
    throw new Error(
      'Unsupported file type. Please upload PDF, DOCX, TXT, or an Image (PNG, JPG, WEBP).'
    );
  }

  let extracted;
  if (category === 'text') {
    extracted = await extractTextFromTextFile(file, onProgress);
  } else if (category === 'docx') {
    extracted = await extractDocxFile(file, onProgress);
  } else if (category === 'pdf') {
    extracted = await extractPdfFile(file, onProgress);
  } else {
    extracted = await extractImageFile(file, onProgress);
  }

  const combinedText = extracted.pages.map((p) => p.text).join('\n\n').trim();
  const detected = detectTextType(combinedText);

  let recommendedDirection = detected.recommendedDirection;
  if (extracted.hasKrutiPdfFont) {
    recommendedDirection = CONVERSION_MODES.KRUTI_TO_UNICODE;
  }

  return {
    fileName: file.name,
    fileSize: file.size,
    category,
    pages: extracted.pages,
    combinedText,
    usedOcr: extracted.usedOcr,
    hasKrutiPdfFont: extracted.hasKrutiPdfFont,
    docxBuffer: extracted.docxBuffer || null,
    docxMediaCount: extracted.docxMediaCount || 0,
    docxParagraphCount: extracted.docxParagraphCount || 0,
    detectedType: detected,
    recommendedDirection,
  };
}

export function convertExtractedDocument(extractedDoc, direction, protectionOptions = {}) {
  if (!extractedDoc || !Array.isArray(extractedDoc.pages)) {
    return null;
  }

  const convertedPages = extractedDoc.pages.map((page) => {
    const res = convertText(page.text, direction, protectionOptions);
    return {
      ...page,
      inputText: page.text,
      outputText: res.output,
      segments: res.segments,
      protectedCount: res.protectedCount,
      unknown: res.unknown,
      durationMs: res.durationMs,
    };
  });

  const combinedOutput = convertedPages.map((p) => p.outputText).join('\n\n');
  const totalProtected = convertedPages.reduce((sum, p) => sum + p.protectedCount, 0);
  const totalDurationMs =
    Math.round(convertedPages.reduce((sum, p) => sum + p.durationMs, 0) * 100) / 100;
  const unknownSet = new Set();
  for (const p of convertedPages) {
    for (const ch of p.unknown || []) unknownSet.add(ch);
  }

  return {
    fileName: extractedDoc.fileName,
    category: extractedDoc.category,
    direction,
    pages: convertedPages,
    combinedOutput,
    totalProtected,
    unknown: Array.from(unknownSet),
    totalDurationMs,
  };
}

/**
 * Generates layout-preserved converted page canvases (for PDF/Image) or
 * in-place converted .docx Blob (for Word documents).
 */
export async function buildLayoutPreservedOutput(extractedDoc, direction, protectionOptions = {}) {
  if (!extractedDoc) return null;

  if (extractedDoc.category === 'docx' && extractedDoc.docxBuffer) {
    const docxResult = await convertDocxInPlace(
      extractedDoc.docxBuffer,
      direction,
      protectionOptions
    );
    return {
      type: 'docx',
      docxBlob: docxResult.blob,
      partsUpdated: docxResult.partsUpdated,
      renderedPages: [],
    };
  }

  const renderedPages = [];
  for (const page of extractedDoc.pages) {
    let convertedCanvas = null;
    if (page.method === 'pdf-text' && page.originalCanvas && page.graphicsCanvas) {
      convertedCanvas = await renderDigitalPdfPageLayout({
        originalCanvas: page.originalCanvas,
        graphicsCanvas: page.graphicsCanvas,
        lines: page.pdfLines || [],
        direction,
        protectionOptions,
      });
    } else if (
      (page.method === 'pdf-ocr' || page.method === 'image-ocr') &&
      page.originalCanvas
    ) {
      convertedCanvas = await renderImageOrOcrPageLayout({
        originalCanvas: page.originalCanvas,
        ocrLines: page.ocrLines || [],
        direction,
        protectionOptions,
      });
    }

    renderedPages.push({
      ...page,
      convertedCanvas,
      convertedDataUrl: convertedCanvas ? convertedCanvas.toDataURL('image/png') : null,
    });
  }

  return {
    type: extractedDoc.category,
    docxBlob: null,
    renderedPages,
  };
}
