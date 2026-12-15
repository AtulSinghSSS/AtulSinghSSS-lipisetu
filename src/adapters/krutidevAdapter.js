import {
  ATTRIBUTION,
  KRUTI_FONT_NAMES,
  VERSION,
  convertWithReport,
  detectEncoding,
  isKrutiFont,
  krutiToUnicode as libKrutiToUnicode,
  splitIntoParts,
  unicodeToKruti as libUnicodeToKruti,
} from '@kovapdf/krutidev-unicode';

/**
 * Adapter around the verified @kovapdf/krutidev-unicode v1.0.1 API.
 * Centralizes library calls so the rest of LipiSetu never couples directly
 * to third-party implementation details.
 */
export const krutidevAdapter = {
  engineName: '@kovapdf/krutidev-unicode',
  engineVersion: VERSION,
  license: 'MIT',
  attribution: ATTRIBUTION,
  supportedFontNames: KRUTI_FONT_NAMES,

  toUnicode(text, options = {}) {
    return libKrutiToUnicode(text, {
      keepEnglish: options.keepEnglish ?? true,
      visarga: options.visarga ?? 'auto',
    });
  },

  toKruti(text, options = {}) {
    return libUnicodeToKruti(text, options);
  },

  convertWithReport(text, direction, options = {}) {
    return convertWithReport(text, direction, options);
  },

  detectEncoding(text) {
    return detectEncoding(text);
  },

  splitIntoParts(text, size) {
    return splitIntoParts(text, size);
  },

  isKrutiFont(fontName) {
    return isKrutiFont(fontName);
  },
};
