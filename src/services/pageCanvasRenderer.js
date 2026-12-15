import { CONVERSION_MODES } from '../constants/conversion.js';
import { convertText } from './conversionService.js';

let fontLoadPromise = null;

export async function ensureKrutiFontLoaded() {
  if (typeof document === 'undefined' || !document.fonts?.load) return;
  if (!fontLoadPromise) {
    fontLoadPromise = Promise.all([
      document.fonts.load("16px 'Kruti Dev 010'"),
      document.fonts.load("bold 16px 'Kruti Dev 010'"),
    ]).catch(() => {
      // Proceed gracefully even if font loading reports non-fatal issue
    });
  }
  await fontLoadPromise;
}

/**
 * Wraps CanvasRenderingContext2D so pdfjs draws all images, paths, borders,
 * tables, and shading normally while skipping fillText/strokeText.
 */
export function createGraphicsOnlyContextProxy(ctx) {
  return new Proxy(ctx, {
    get(target, prop) {
      if (prop === 'fillText' || prop === 'strokeText') {
        return () => {};
      }
      const value = target[prop];
      return typeof value === 'function' ? value.bind(target) : value;
    },
    set(target, prop, value) {
      target[prop] = value;
      return true;
    },
  });
}

function median(values) {
  if (!values.length) return 255;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

function rgbToHex(r, g, b) {
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
}

function colorDistSq(r1, g1, b1, r2, g2, b2) {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return dr * dr + dg * dg + db * db;
}

/**
 * Samples local background color around a bounding box and foreground ink color inside it.
 */
export function sampleBoxColors(origCtx, x, y, w, h, canvasW, canvasH) {
  const pad = 2;
  const rx = Math.max(0, Math.floor(x - pad));
  const ry = Math.max(0, Math.floor(y - pad));
  const rx2 = Math.min(canvasW, Math.ceil(x + w + pad));
  const ry2 = Math.min(canvasH, Math.ceil(y + h + pad));
  const rw = Math.max(1, rx2 - rx);
  const rh = Math.max(1, ry2 - ry);

  const imgData = origCtx.getImageData(rx, ry, rw, rh).data;
  const bgR = [];
  const bgG = [];
  const bgB = [];

  for (let py = 0; py < rh; py++) {
    for (let px = 0; px < rw; px++) {
      if (py <= 1 || py >= rh - 2 || px <= 1 || px >= rw - 2) {
        const idx = (py * rw + px) * 4;
        bgR.push(imgData[idx]);
        bgG.push(imgData[idx + 1]);
        bgB.push(imgData[idx + 2]);
      }
    }
  }

  const mBgR = median(bgR);
  const mBgG = median(bgG);
  const mBgB = median(bgB);

  // Find pixels inside box with strong contrast against background to estimate ink color
  let bestDist = 0;
  let inkR = 15;
  let inkG = 23;
  let inkB = 42;
  const candidates = [];

  for (let py = 2; py < rh - 2; py++) {
    for (let px = 2; px < rw - 2; px++) {
      const idx = (py * rw + px) * 4;
      const r = imgData[idx];
      const g = imgData[idx + 1];
      const b = imgData[idx + 2];
      const dist = colorDistSq(r, g, b, mBgR, mBgG, mBgB);
      if (dist > 2200) {
        candidates.push({ r, g, b, dist });
      }
      if (dist > bestDist) {
        bestDist = dist;
        inkR = r;
        inkG = g;
        inkB = b;
      }
    }
  }

  if (candidates.length > 4) {
    // Average top 25% contrasting pixels to avoid JPEG compression noise
    candidates.sort((a, b) => b.dist - a.dist);
    const top = candidates.slice(0, Math.max(3, Math.floor(candidates.length * 0.25)));
    inkR = top.reduce((s, c) => s + c.r, 0) / top.length;
    inkG = top.reduce((s, c) => s + c.g, 0) / top.length;
    inkB = top.reduce((s, c) => s + c.b, 0) / top.length;
  }

  return {
    bgColor: rgbToHex(mBgR, mBgG, mBgB),
    inkColor: bestDist > 1200 ? rgbToHex(inkR, inkG, inkB) : '#0f172a',
  };
}

function getFontString(segment, fontSize, isBold, isItalic, direction) {
  const weight = isBold ? 'bold ' : '';
  const style = isItalic ? 'italic ' : '';

  if (direction === CONVERSION_MODES.UNICODE_TO_KRUTI) {
    if (segment.isProtected) {
      return `${weight}${style}${fontSize}px 'Inter', Arial, sans-serif`;
    }
    const krutiSize = Math.round(fontSize * 1.12 * 10) / 10;
    return `${weight}${style}${krutiSize}px 'Kruti Dev 010', 'KrutiDev010', sans-serif`;
  }

  return `${weight}${style}${fontSize}px 'Mangal', 'Noto Sans Devanagari', 'Kohinoor Devanagari', Arial, sans-serif`;
}

/**
 * Draws converted segments onto a canvas at exact (x, y) coordinates while fitting
 * within maxWidth so converted text never overflows columns or table borders.
 */
export function drawSegmentedLineOnCanvas(
  ctx,
  segments,
  { x, y, maxWidth, fontSize, color, isBold = false, isItalic = false, direction }
) {
  if (!segments || segments.length === 0) return;

  ctx.save();
  ctx.fillStyle = color || '#0f172a';
  ctx.textBaseline = 'alphabetic';

  // Measure total width at nominal fontSize
  let totalWidth = 0;
  for (const seg of segments) {
    ctx.font = getFontString(seg, fontSize, isBold, isItalic, direction);
    totalWidth += ctx.measureText(seg.text).width;
  }

  let scaleX = 1;
  if (maxWidth > 12 && totalWidth > maxWidth * 1.03) {
    scaleX = Math.max(0.62, maxWidth / totalWidth);
  }

  ctx.translate(x, y);
  if (scaleX < 1) {
    ctx.scale(scaleX, 1);
  }

  let cursorX = 0;
  for (const seg of segments) {
    ctx.font = getFontString(seg, fontSize, isBold, isItalic, direction);
    ctx.fillText(seg.text, cursorX, 0);
    cursorX += ctx.measureText(seg.text).width;
  }

  ctx.restore();
}

/**
 * Renders a digital PDF page keeping all original images, tables, borders, and graphics
 * intact while drawing converted Hindi and preserved English/numeric segments in-place.
 */
export async function renderDigitalPdfPageLayout({
  originalCanvas,
  graphicsCanvas,
  lines,
  direction,
  protectionOptions,
}) {
  await ensureKrutiFontLoaded();

  const outCanvas = document.createElement('canvas');
  outCanvas.width = graphicsCanvas.width;
  outCanvas.height = graphicsCanvas.height;

  const outCtx = outCanvas.getContext('2d');
  outCtx.drawImage(graphicsCanvas, 0, 0);

  const origCtx = originalCanvas.getContext('2d', { willReadFrequently: true });

  for (const line of lines) {
    if (!line.text || !line.text.trim()) continue;
    const { segments } = convertText(line.text, direction, protectionOptions);
    const { inkColor } = sampleBoxColors(
      origCtx,
      line.x,
      line.y - line.fontSize * 0.85,
      Math.max(8, line.width),
      Math.max(8, line.fontSize * 1.15),
      originalCanvas.width,
      originalCanvas.height
    );

    drawSegmentedLineOnCanvas(outCtx, segments, {
      x: line.x,
      y: line.y,
      maxWidth: line.width,
      fontSize: line.fontSize,
      color: inkColor,
      isBold: line.isBold,
      isItalic: line.isItalic,
      direction,
    });
  }

  return outCanvas;
}

/**
 * Renders an uploaded Image or Scanned PDF page preserving all photos, stamps,
 * logos, borders, and non-Hindi areas untouched, replacing only convertible Hindi lines in-place.
 */
export async function renderImageOrOcrPageLayout({
  originalCanvas,
  ocrLines,
  direction,
  protectionOptions,
}) {
  await ensureKrutiFontLoaded();

  const outCanvas = document.createElement('canvas');
  outCanvas.width = originalCanvas.width;
  outCanvas.height = originalCanvas.height;

  const outCtx = outCanvas.getContext('2d');
  outCtx.drawImage(originalCanvas, 0, 0);

  const origCtx = originalCanvas.getContext('2d', { willReadFrequently: true });

  for (const line of ocrLines || []) {
    const cleanText = (line.text || '').trim();
    if (!cleanText || !line.bbox) continue;

    const converted = convertText(cleanText, direction, protectionOptions);
    // Leave pure English/numeric/symbol lines and graphic labels completely untouched!
    if (converted.output === cleanText) continue;

    const { x0, y0, x1, y1 } = line.bbox;
    const boxW = Math.max(4, x1 - x0);
    const boxH = Math.max(6, y1 - y0);

    const { bgColor, inkColor } = sampleBoxColors(
      origCtx,
      x0,
      y0,
      boxW,
      boxH,
      originalCanvas.width,
      originalCanvas.height
    );

    // Mask ONLY this text line's bounding box with sampled local background color
    outCtx.fillStyle = bgColor;
    outCtx.fillRect(Math.max(0, x0 - 1), Math.max(0, y0 - 1), boxW + 2, boxH + 2);

    const fontSize = Math.max(10, Math.round(boxH * 0.78));
    const baselineY = line.baseline?.y0
      ? (line.baseline.y0 + line.baseline.y1) / 2
      : y0 + boxH * 0.8;

    drawSegmentedLineOnCanvas(outCtx, converted.segments, {
      x: x0,
      y: baselineY,
      maxWidth: boxW,
      fontSize,
      color: inkColor,
      direction,
    });
  }

  return outCanvas;
}
