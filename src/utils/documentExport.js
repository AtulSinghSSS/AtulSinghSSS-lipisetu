import { CONVERSION_MODES } from '../constants/conversion.js';
import { ensureKrutiFontLoaded } from '../services/pageCanvasRenderer.js';

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderSegmentsToHtml(segments, direction) {
  const isU2K = direction === CONVERSION_MODES.UNICODE_TO_KRUTI;
  if (!Array.isArray(segments) || segments.length === 0) return '';

  return segments
    .map((seg) => {
      const escaped = escapeHtml(seg.text).replace(/\n/g, '<br/>');
      if (!isU2K) {
        return `<span style="font-family:'Mangal','Noto Sans Devanagari',sans-serif;">${escaped}</span>`;
      }
      if (seg.isProtected) {
        return `<span style="font-family:'Calibri','Arial',sans-serif;font-size:11pt;">${escaped}</span>`;
      }
      return `<span style="font-family:'Kruti Dev 010','KrutiDev010',sans-serif;font-size:14pt;">${escaped}</span>`;
    })
    .join('');
}

export function buildRichClipboardHtml(segments, direction) {
  const inner = renderSegmentsToHtml(segments, direction);
  return `<div>${inner}</div>`;
}

/**
 * Copies both rich HTML (preserving Kruti Dev 010 vs Calibri font per segment for
 * Word/Pages/Rich-Text paste) and plain text fallback to the clipboard.
 */
export async function copyConvertedSegments(plainText, segments, direction) {
  if (!plainText) return false;
  const segList =
    Array.isArray(segments) && segments.length > 0
      ? segments
      : [{ text: plainText, isProtected: false }];

  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard?.write &&
    typeof ClipboardItem !== 'undefined'
  ) {
    try {
      const html = buildRichClipboardHtml(segList, direction);
      const item = new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([plainText], { type: 'text/plain' }),
      });
      await navigator.clipboard.write([item]);
      return true;
    } catch {
      // Fall back to writeText below
    }
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(plainText);
    return true;
  }
  return false;
}

export function stripExtension(filename = 'lipisetu-converted') {
  return filename.replace(/\.[^/.]+$/, '') || 'lipisetu-converted';
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function downloadAsTxt(content, filename) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  downloadBlob(blob, filename);
}

/**
 * Generates a real multi-page PDF at exact original page dimensions from
 * layout-preserved converted page canvases.
 */
export async function downloadPdfFromCanvases(renderedPages, baseName, direction) {
  const { PDFDocument } = await import('pdf-lib');
  const pdfDoc = await PDFDocument.create();
  const suffix = direction === CONVERSION_MODES.UNICODE_TO_KRUTI ? 'krutidev010' : 'mangal';

  for (const page of renderedPages) {
    if (!page.convertedCanvas) continue;
    const dataUrl = page.convertedCanvas.toDataURL('image/png');
    const pngBytes = await fetch(dataUrl).then((r) => r.arrayBuffer());
    const pngImage = await pdfDoc.embedPng(pngBytes);

    const widthPt = page.widthPt || page.convertedCanvas.width * 0.5;
    const heightPt = page.heightPt || page.convertedCanvas.height * 0.5;
    const pdfPage = pdfDoc.addPage([widthPt, heightPt]);
    pdfPage.drawImage(pngImage, {
      x: 0,
      y: 0,
      width: widthPt,
      height: heightPt,
    });
  }

  const pdfBytes = await pdfDoc.save();
  const blob = new Blob([pdfBytes], { type: 'application/pdf' });
  downloadBlob(blob, `${stripExtension(baseName)}-${suffix}.pdf`);
}

function segmentFontForCanvas(isProtected, direction, baseSize) {
  if (direction === CONVERSION_MODES.UNICODE_TO_KRUTI) {
    if (isProtected) {
      return `${baseSize}px 'Inter', -apple-system, BlinkMacSystemFont, Arial, sans-serif`;
    }
    const krutiSize = Math.round(baseSize * 1.18);
    return `${krutiSize}px 'Kruti Dev 010', 'KrutiDev010', sans-serif`;
  }
  return `${baseSize}px 'Mangal', 'Noto Sans Devanagari', 'Kohinoor Devanagari', Arial, sans-serif`;
}

/**
 * Renders converted text segments onto A4 canvases with the exact screen fonts
 * (Kruti Dev 010 + Latin-safe, or Mangal Unicode) and saves as a universal PDF
 * that looks identical on every OS without requiring local font installation.
 */
export async function downloadPdfFromSegments(
  segments,
  baseName = 'lipisetu-converted',
  direction = CONVERSION_MODES.UNICODE_TO_KRUTI
) {
  if (!Array.isArray(segments) || segments.length === 0) return;
  await ensureKrutiFontLoaded();

  const pageWidthPx = 1190; // 2x A4 (595pt * 2)
  const pageHeightPx = 1684; // 2x A4 (842pt * 2)
  const marginX = 64;
  const marginY = 80;
  const maxWidth = pageWidthPx - marginX * 2;
  const fontSize = 22;
  const lineHeight = 36;

  // Split segments by newline into logical lines of runs
  const logicalLines = [[]];
  for (const seg of segments) {
    const parts = String(seg.text || '').split('\n');
    parts.forEach((part, idx) => {
      if (idx > 0) logicalLines.push([]);
      if (part.length > 0) {
        logicalLines[logicalLines.length - 1].push({
          text: part,
          isProtected: Boolean(seg.isProtected),
        });
      }
    });
  }

  // Word-wrap each logical line using offscreen measure context
  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d');
  const wrappedLines = [];

  for (const lineRuns of logicalLines) {
    if (lineRuns.length === 0) {
      wrappedLines.push([]);
      continue;
    }

    let currentLine = [];
    let currentWidth = 0;

    for (const run of lineRuns) {
      mCtx.font = segmentFontForCanvas(run.isProtected, direction, fontSize);
      const tokens = run.text.split(/(\s+)/);
      for (const token of tokens) {
        if (!token) continue;
        const w = mCtx.measureText(token).width;
        if (currentWidth + w > maxWidth && currentLine.length > 0 && !/^\s+$/.test(token)) {
          wrappedLines.push(currentLine);
          currentLine = [];
          currentWidth = 0;
        }
        currentLine.push({ text: token, isProtected: run.isProtected, width: w });
        currentWidth += w;
      }
    }
    if (currentLine.length > 0) {
      wrappedLines.push(currentLine);
    }
  }

  // Paint wrapped lines onto A4 canvases
  const canvases = [];
  const createBlankPage = () => {
    const c = document.createElement('canvas');
    c.width = pageWidthPx;
    c.height = pageHeightPx;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, pageWidthPx, pageHeightPx);
    return { canvas: c, ctx };
  };

  let { canvas, ctx } = createBlankPage();
  canvases.push({ convertedCanvas: canvas, widthPt: 595, heightPt: 842 });
  let cursorY = marginY + fontSize;

  for (const line of wrappedLines) {
    if (cursorY > pageHeightPx - marginY) {
      const next = createBlankPage();
      canvas = next.canvas;
      ctx = next.ctx;
      canvases.push({ convertedCanvas: canvas, widthPt: 595, heightPt: 842 });
      cursorY = marginY + fontSize;
    }

    let cursorX = marginX;
    ctx.fillStyle = '#0f172a';
    ctx.textBaseline = 'alphabetic';

    for (const token of line) {
      ctx.font = segmentFontForCanvas(token.isProtected, direction, fontSize);
      ctx.fillText(token.text, cursorX, cursorY);
      cursorX += token.width;
    }

    cursorY += lineHeight;
  }

  await downloadPdfFromCanvases(canvases, baseName, direction);
}

export function downloadPngFromCanvas(canvas, baseName, direction) {
  if (!canvas) return;
  const suffix = direction === CONVERSION_MODES.UNICODE_TO_KRUTI ? 'krutidev010' : 'mangal';
  canvas.toBlob((blob) => {
    if (blob) {
      downloadBlob(blob, `${stripExtension(baseName)}-${suffix}.png`);
    }
  }, 'image/png');
}

export function downloadAsWordDoc(convertedPages, direction, baseName = 'lipisetu-document') {
  const isU2K = direction === CONVERSION_MODES.UNICODE_TO_KRUTI;
  const suffix = isU2K ? 'krutidev010' : 'mangal';

  const bodyHtml = convertedPages
    .map((page, index) => {
      const pageBreak =
        index > 0 ? '<br clear="all" style="page-break-before:always" />' : '';
      const contentHtml = renderSegmentsToHtml(page.segments, direction);
      return `${pageBreak}<div class="page-block">${contentHtml}</div>`;
    })
    .join('\n');

  const docHtml = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns:v="urn:schemas-microsoft-com:vml">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(baseName)} (${suffix})</title>
  <style>
    body { margin: 1in; line-height: 1.65; color: #111827; }
    .page-block { white-space: normal; }
  </style>
</head>
<body>
${bodyHtml}
</body>
</html>`;

  const blob = new Blob(['\ufeff', docHtml], { type: 'application/msword;charset=utf-8' });
  downloadBlob(blob, `${stripExtension(baseName)}-${suffix}.doc`);
}

export function openPrintPdfView(convertedPages, direction, baseName = 'lipisetu-document') {
  const isU2K = direction === CONVERSION_MODES.UNICODE_TO_KRUTI;
  const suffix = isU2K ? 'Kruti Dev 010' : 'Mangal Unicode';
  const fontUrl = `${window.location.origin}/fonts/KrutiDev010.ttf`;

  const bodyHtml = convertedPages
    .map((page, index) => {
      const cls = index > 0 ? 'page-section page-break' : 'page-section';
      if (page.convertedDataUrl) {
        return `<section class="${cls} img-page"><img src="${page.convertedDataUrl}" alt="Page ${page.pageNumber}" /></section>`;
      }
      const contentHtml = renderSegmentsToHtml(page.segments, direction);
      return `<section class="${cls}">${contentHtml}</section>`;
    })
    .join('\n');

  const html = `<!DOCTYPE html>
<html lang="hi">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(stripExtension(baseName))} — ${suffix}</title>
  <style>
    @font-face {
      font-family: 'Kruti Dev 010';
      src: url('${fontUrl}') format('truetype');
      font-weight: normal;
      font-style: normal;
    }
    @page { margin: 0; }
    body {
      margin: 0;
      padding: 0;
      color: #0f172a;
      background: #ffffff;
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    }
    .page-break { page-break-before: always; break-before: page; }
    .page-section.img-page { display: flex; justify-content: center; }
    .page-section.img-page img { width: 100%; height: auto; display: block; }
    .page-section:not(.img-page) { padding: 24px; line-height: 1.75; }
  </style>
</head>
<body>
${bodyHtml}
<script>
  window.addEventListener('load', function () {
    setTimeout(function () { window.print(); }, 250);
  });
</script>
</body>
</html>`;

  const printWin = window.open('', '_blank', 'noopener,noreferrer');
  if (!printWin) return false;
  printWin.document.open();
  printWin.document.write(html);
  printWin.document.close();
  return true;
}
