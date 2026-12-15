import { CONVERSION_MODES } from '../constants/conversion.js';
import { convertText } from './conversionService.js';

const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const R_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const REL_NS = 'http://schemas.openxmlformats.org/package/2006/relationships';
const CT_NS = 'http://schemas.openxmlformats.org/package/2006/content-types';
const FONT_REL_TYPE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/font';
const FONT_TABLE_REL_TYPE =
  'http://schemas.openxmlformats.org/officeDocument/2006/relationships/fontTable';

let cachedFontBytes = null;

async function getKrutiFontBytes() {
  if (cachedFontBytes) return cachedFontBytes;
  if (typeof fetch !== 'function' || typeof window === 'undefined') return null;
  try {
    const res = await fetch('/fonts/KrutiDev010.ttf');
    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    cachedFontBytes = new Uint8Array(buf);
    return cachedFontBytes;
  } catch {
    return null;
  }
}

/**
 * Obfuscates TrueType font bytes per ECMA-376 §M.2.2 (.odttf) using a GUID key.
 */
function obfuscateFontToOdttf(ttfBytes, guidStr) {
  const hex = guidStr.replace(/[{}-]/g, '');
  const keyBytes = new Uint8Array(16);
  for (let i = 0; i < 16; i++) {
    keyBytes[15 - i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  const out = new Uint8Array(ttfBytes);
  const limit = Math.min(32, out.length);
  for (let i = 0; i < limit; i++) {
    out[i] = out[i] ^ keyBytes[i % 16];
  }
  return out;
}

/**
 * Embeds Kruti Dev 010 font inside the .docx archive (word/fontTable.xml + word/fonts/*.odttf)
 * so Microsoft Word renders Kruti Dev Hindi even on machines without the font pre-installed.
 */
async function embedKrutiFontInDocx(zip, fontBytes) {
  if (!fontBytes || fontBytes.length < 32) return;

  const parser = new DOMParser();
  const serializer = new XMLSerializer();
  const guid = '{8A3F4B1C-9D2E-4A7B-8C1D-2E3F4A5B6C7D}';
  const odttfBytes = obfuscateFontToOdttf(fontBytes, guid);

  zip.file('word/fonts/fontKruti010.odttf', odttfBytes);

  // 1. Ensure [Content_Types].xml declares .odttf and /word/fontTable.xml
  const ctEntry = zip.file('[Content_Types].xml');
  if (ctEntry) {
    const ctDoc = parser.parseFromString(await ctEntry.async('string'), 'application/xml');
    const typesRoot = ctDoc.documentElement;
    const defaults = Array.from(ctDoc.getElementsByTagName('Default'));
    const hasOdttf = defaults.some(
      (d) => (d.getAttribute('Extension') || '').toLowerCase() === 'odttf'
    );
    if (!hasOdttf) {
      const defEl = ctDoc.createElementNS(CT_NS, 'Default');
      defEl.setAttribute('Extension', 'odttf');
      defEl.setAttribute(
        'ContentType',
        'application/vnd.openxmlformats-officedocument.obfuscatedFont'
      );
      typesRoot.appendChild(defEl);
    }

    const overrides = Array.from(ctDoc.getElementsByTagName('Override'));
    const hasFontTableOverride = overrides.some(
      (o) => (o.getAttribute('PartName') || '').toLowerCase() === '/word/fonttable.xml'
    );
    if (!hasFontTableOverride) {
      const ovEl = ctDoc.createElementNS(CT_NS, 'Override');
      ovEl.setAttribute('PartName', '/word/fontTable.xml');
      ovEl.setAttribute(
        'ContentType',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.fontTable+xml'
      );
      typesRoot.appendChild(ovEl);
    }
    zip.file('[Content_Types].xml', serializer.serializeToString(ctDoc));
  }

  // 2. Ensure word/_rels/document.xml.rels links fontTable.xml
  const docRelsPath = 'word/_rels/document.xml.rels';
  const docRelsEntry = zip.file(docRelsPath);
  if (docRelsEntry) {
    const relsDoc = parser.parseFromString(await docRelsEntry.async('string'), 'application/xml');
    const rels = Array.from(relsDoc.getElementsByTagName('Relationship'));
    const hasFontTable = rels.some((r) => r.getAttribute('Type') === FONT_TABLE_REL_TYPE);
    if (!hasFontTable) {
      const relEl = relsDoc.createElementNS(REL_NS, 'Relationship');
      relEl.setAttribute('Id', 'rIdKrutiFontTable');
      relEl.setAttribute('Type', FONT_TABLE_REL_TYPE);
      relEl.setAttribute('Target', 'fontTable.xml');
      relsDoc.documentElement.appendChild(relEl);
      zip.file(docRelsPath, serializer.serializeToString(relsDoc));
    }
  }

  // 3. Ensure word/_rels/fontTable.xml.rels points to fonts/fontKruti010.odttf
  const fontRelsPath = 'word/_rels/fontTable.xml.rels';
  let fontRelsDoc;
  const existingFontRels = zip.file(fontRelsPath);
  if (existingFontRels) {
    fontRelsDoc = parser.parseFromString(await existingFontRels.async('string'), 'application/xml');
  } else {
    fontRelsDoc = parser.parseFromString(
      `<Relationships xmlns="${REL_NS}"></Relationships>`,
      'application/xml'
    );
  }
  const existingFontRelIds = Array.from(fontRelsDoc.getElementsByTagName('Relationship'));
  if (!existingFontRelIds.some((r) => r.getAttribute('Id') === 'rIdKruti010')) {
    const rel = fontRelsDoc.createElementNS(REL_NS, 'Relationship');
    rel.setAttribute('Id', 'rIdKruti010');
    rel.setAttribute('Type', FONT_REL_TYPE);
    rel.setAttribute('Target', 'fonts/fontKruti010.odttf');
    fontRelsDoc.documentElement.appendChild(rel);
  }
  zip.file(fontRelsPath, serializer.serializeToString(fontRelsDoc));

  // 4. Update or create word/fontTable.xml with Kruti Dev 010 entry
  const fontTablePath = 'word/fontTable.xml';
  let fontTableDoc;
  const existingFontTable = zip.file(fontTablePath);
  if (existingFontTable) {
    fontTableDoc = parser.parseFromString(await existingFontTable.async('string'), 'application/xml');
  } else {
    fontTableDoc = parser.parseFromString(
      `<w:fonts xmlns:w="${W_NS}" xmlns:r="${R_NS}"></w:fonts>`,
      'application/xml'
    );
  }
  if (!fontTableDoc.documentElement.getAttribute('xmlns:r')) {
    fontTableDoc.documentElement.setAttribute('xmlns:r', R_NS);
  }
  const fonts = Array.from(fontTableDoc.getElementsByTagName('w:font'));
  if (!fonts.some((f) => f.getAttribute('w:name') === 'Kruti Dev 010')) {
    const fontEl = fontTableDoc.createElementNS(W_NS, 'w:font');
    fontEl.setAttributeNS(W_NS, 'w:name', 'Kruti Dev 010');

    const charset = fontTableDoc.createElementNS(W_NS, 'w:charset');
    charset.setAttributeNS(W_NS, 'w:val', '00');
    fontEl.appendChild(charset);

    const family = fontTableDoc.createElementNS(W_NS, 'w:family');
    family.setAttributeNS(W_NS, 'w:val', 'swiss');
    fontEl.appendChild(family);

    const pitch = fontTableDoc.createElementNS(W_NS, 'w:pitch');
    pitch.setAttributeNS(W_NS, 'w:val', 'variable');
    fontEl.appendChild(pitch);

    const embed = fontTableDoc.createElementNS(W_NS, 'w:embedRegular');
    embed.setAttributeNS(R_NS, 'r:id', 'rIdKruti010');
    embed.setAttributeNS(W_NS, 'w:fontKey', guid);
    fontEl.appendChild(embed);

    fontTableDoc.documentElement.appendChild(fontEl);
  }
  zip.file(fontTablePath, serializer.serializeToString(fontTableDoc));

  // 5. Enable <w:embedTrueTypeFonts/> in word/settings.xml (create if missing)
  const settingsEntry = zip.file('word/settings.xml');
  if (settingsEntry) {
    const settingsDoc = parser.parseFromString(
      await settingsEntry.async('string'),
      'application/xml'
    );
    if (settingsDoc.getElementsByTagName('w:embedTrueTypeFonts').length === 0) {
      const embedFlag = settingsDoc.createElementNS(W_NS, 'w:embedTrueTypeFonts');
      settingsDoc.documentElement.appendChild(embedFlag);
      zip.file('word/settings.xml', serializer.serializeToString(settingsDoc));
    }
  } else {
    zip.file(
      'word/settings.xml',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:settings xmlns:w="${W_NS}"><w:embedTrueTypeFonts/></w:settings>`
    );
  }
}

function isTextOnlyRun(node) {
  if (!node || node.nodeName !== 'w:r') return false;
  if (
    node.getElementsByTagName('w:drawing').length > 0 ||
    node.getElementsByTagName('w:pict').length > 0 ||
    node.getElementsByTagName('w:object').length > 0 ||
    node.getElementsByTagName('mc:AlternateContent').length > 0
  ) {
    return false;
  }
  return node.getElementsByTagName('w:t').length > 0;
}

function getRunPlainText(runNode) {
  const parts = [];
  for (const child of runNode.childNodes) {
    if (child.nodeName === 'w:t') {
      parts.push(child.textContent || '');
    } else if (child.nodeName === 'w:tab') {
      parts.push('\t');
    } else if (child.nodeName === 'w:br' || child.nodeName === 'w:cr') {
      parts.push('\n');
    }
  }
  return parts.join('');
}

function getRunPrSignature(runNode, serializer) {
  const rPr = Array.from(runNode.childNodes).find((c) => c.nodeName === 'w:rPr');
  return rPr ? serializer.serializeToString(rPr) : '';
}

function buildReplacementRun(xmlDoc, templateRun, segmentText, targetFontFamily, isKrutiTarget) {
  const newRun = xmlDoc.createElementNS(W_NS, 'w:r');
  const templateRPr = Array.from(templateRun.childNodes).find((c) => c.nodeName === 'w:rPr');

  if (templateRPr || targetFontFamily) {
    const rPr = templateRPr ? templateRPr.cloneNode(true) : xmlDoc.createElementNS(W_NS, 'w:rPr');
    if (targetFontFamily) {
      let rFonts = Array.from(rPr.childNodes).find((c) => c.nodeName === 'w:rFonts');
      if (!rFonts) {
        rFonts = xmlDoc.createElementNS(W_NS, 'w:rFonts');
        rPr.insertBefore(rFonts, rPr.firstChild);
      }
      rFonts.setAttributeNS(W_NS, 'w:ascii', targetFontFamily);
      rFonts.setAttributeNS(W_NS, 'w:hAnsi', targetFontFamily);
      rFonts.setAttributeNS(W_NS, 'w:cs', targetFontFamily);
      rFonts.setAttributeNS(W_NS, 'w:eastAsia', targetFontFamily);
      rFonts.removeAttributeNS(W_NS, 'asciiTheme');
      rFonts.removeAttributeNS(W_NS, 'hAnsiTheme');
      rFonts.removeAttributeNS(W_NS, 'cstheme');
      rFonts.removeAttributeNS(W_NS, 'eastAsiaTheme');
      rFonts.removeAttributeNS(W_NS, 'hint');
      rFonts.removeAttribute('w:asciiTheme');
      rFonts.removeAttribute('w:hAnsiTheme');
      rFonts.removeAttribute('w:cstheme');
      rFonts.removeAttribute('w:eastAsiaTheme');
      rFonts.removeAttribute('w:hint');

      // Remove Complex Script / RTL hints on Kruti Dev runs so Word renders ASCII glyphs via Kruti Dev 010
      if (isKrutiTarget) {
        const rtlEl = Array.from(rPr.childNodes).find((c) => c.nodeName === 'w:rtl');
        if (rtlEl) rPr.removeChild(rtlEl);
        const csEl = Array.from(rPr.childNodes).find((c) => c.nodeName === 'w:cs');
        if (csEl) rPr.removeChild(csEl);
        const langEl = Array.from(rPr.childNodes).find((c) => c.nodeName === 'w:lang');
        if (langEl) {
          langEl.removeAttributeNS(W_NS, 'bidi');
          langEl.removeAttribute('w:bidi');
        }
      }
    }
    newRun.appendChild(rPr);
  }

  const parts = segmentText.split(/(\t|\n)/);
  for (const part of parts) {
    if (part === '\t') {
      newRun.appendChild(xmlDoc.createElementNS(W_NS, 'w:tab'));
    } else if (part === '\n') {
      newRun.appendChild(xmlDoc.createElementNS(W_NS, 'w:br'));
    } else if (part.length > 0) {
      const tEl = xmlDoc.createElementNS(W_NS, 'w:t');
      tEl.setAttribute('xml:space', 'preserve');
      tEl.textContent = part;
      newRun.appendChild(tEl);
    }
  }

  return newRun;
}

function getTargetFontForSegment(segment, direction) {
  if (segment.isProtected) {
    return null;
  }
  return direction === CONVERSION_MODES.UNICODE_TO_KRUTI ? 'Kruti Dev 010' : 'Mangal';
}

function processParagraphElement(pEl, xmlDoc, serializer, direction, protectionOptions, stats) {
  const children = Array.from(pEl.childNodes);
  let i = 0;

  while (i < children.length) {
    const node = children[i];
    if (!isTextOnlyRun(node)) {
      i++;
      continue;
    }

    const baseSig = getRunPrSignature(node, serializer);
    const groupRuns = [node];
    let j = i + 1;

    while (j < children.length) {
      const next = children[j];
      if (next.nodeName === 'w:proofErr') {
        j++;
        continue;
      }
      if (isTextOnlyRun(next) && getRunPrSignature(next, serializer) === baseSig) {
        groupRuns.push(next);
        j++;
      } else {
        break;
      }
    }

    const groupText = groupRuns.map(getRunPlainText).join('');
    if (groupText) {
      const result = convertText(groupText, direction, protectionOptions);
      stats.protectedCount += result.protectedCount;
      for (const ch of result.unknown || []) stats.unknown.add(ch);

      if (result.output !== groupText || result.segments.some((s) => !s.isProtected)) {
        const templateRun = groupRuns[0];
        const anchorNext = groupRuns[groupRuns.length - 1].nextSibling;
        const isKrutiTarget = direction === CONVERSION_MODES.UNICODE_TO_KRUTI;

        for (const seg of result.segments) {
          if (!seg.text) continue;
          const targetFont = getTargetFontForSegment(seg, direction);
          const replacement = buildReplacementRun(
            xmlDoc,
            templateRun,
            seg.text,
            targetFont,
            Boolean(targetFont && isKrutiTarget)
          );
          pEl.insertBefore(replacement, anchorNext);
        }

        for (const oldRun of groupRuns) {
          if (oldRun.parentNode === pEl) {
            pEl.removeChild(oldRun);
          }
        }
      }
    }

    i = j;
  }
}

export async function inspectDocxBuffer(arrayBuffer) {
  const JSZip = (await import('jszip')).default;
  const zip = await JSZip.loadAsync(arrayBuffer);
  const docXmlFile = zip.file('word/document.xml');
  if (!docXmlFile) {
    throw new Error('Invalid .docx file: word/document.xml was not found.');
  }

  const xmlText = await docXmlFile.async('string');
  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(xmlText, 'application/xml');
  const paragraphs = Array.from(xmlDoc.getElementsByTagName('w:p'));

  const lines = paragraphs.map((p) => {
    const chunks = [];
    const walk = (node) => {
      if (node.nodeName === 'w:t') chunks.push(node.textContent || '');
      else if (node.nodeName === 'w:tab') chunks.push('\t');
      else if (node.nodeName === 'w:br' || node.nodeName === 'w:cr') chunks.push('\n');
      else if (node.childNodes) {
        for (const child of node.childNodes) walk(child);
      }
    };
    walk(p);
    return chunks.join('');
  });

  const mediaFiles = Object.entries(zip.files).filter(
    ([name, entry]) => !entry.dir && name.startsWith('word/media/')
  );
  return {
    text: lines.join('\n').trim(),
    mediaCount: mediaFiles.length,
    paragraphCount: paragraphs.length,
  };
}

/**
 * Converts Hindi text in-place inside a .docx archive while preserving 100% of
 * embedded images, drawings, tables, borders, headers, footers, colors, and layout,
 * and embeds Kruti Dev 010 (.odttf) when converting to Kruti Dev.
 */
export async function convertDocxInPlace(arrayBuffer, direction, protectionOptions = {}) {
  const JSZip = (await import('jszip')).default;
  const zip = await JSZip.loadAsync(arrayBuffer);
  const parser = new DOMParser();
  const serializer = new XMLSerializer();

  const targetXmlPaths = Object.keys(zip.files).filter((name) =>
    /^word\/(document|header\d+|footer\d+|footnotes|endnotes)\.xml$/i.test(name)
  );

  if (!targetXmlPaths.includes('word/document.xml')) {
    throw new Error('Invalid .docx file: word/document.xml was not found.');
  }

  const stats = {
    protectedCount: 0,
    unknown: new Set(),
    partsUpdated: 0,
  };

  for (const xmlPath of targetXmlPaths) {
    const fileEntry = zip.file(xmlPath);
    if (!fileEntry) continue;

    const xmlText = await fileEntry.async('string');
    const xmlDoc = parser.parseFromString(xmlText, 'application/xml');
    const paragraphs = Array.from(xmlDoc.getElementsByTagName('w:p'));

    for (const pEl of paragraphs) {
      processParagraphElement(pEl, xmlDoc, serializer, direction, protectionOptions, stats);
    }

    const updatedXml = serializer.serializeToString(xmlDoc);
    zip.file(xmlPath, updatedXml);
    stats.partsUpdated++;
  }

  if (direction === CONVERSION_MODES.UNICODE_TO_KRUTI) {
    const fontBytes = await getKrutiFontBytes();
    await embedKrutiFontInDocx(zip, fontBytes);
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  return {
    blob,
    protectedCount: stats.protectedCount,
    unknown: Array.from(stats.unknown),
    partsUpdated: stats.partsUpdated,
  };
}
