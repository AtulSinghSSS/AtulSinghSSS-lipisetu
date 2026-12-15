import { krutidevAdapter } from '../adapters/krutidevAdapter.js';
import {
  CHUNK_THRESHOLD_CHARS,
  CONVERSION_MODES,
  DEFAULT_PROTECTION_OPTIONS,
} from '../constants/conversion.js';
import {
  buildOutputSegments,
  isPlaceholderChar,
  protectMixedContent,
  restoreProtectedContent,
} from './mixedContentService.js';

export { protectMixedContent, restoreProtectedContent };

/**
 * Detects whether the input text is predominantly Mangal/Unicode Hindi,
 * Kruti Dev 010 legacy ASCII, English/Latin, or mixed.
 */
export function detectTextType(text) {
  if (!text || !text.trim()) {
    return {
      type: 'empty',
      label: 'Empty',
      confidence: 1,
      detail: { unicodeWords: 0, krutiWords: 0, englishWords: 0 },
      recommendedDirection: null,
    };
  }

  const guess = krutidevAdapter.detectEncoding(text);
  const labelMap = {
    unicode: 'Mangal / Unicode Hindi',
    kruti: 'Kruti Dev 010',
    english: 'English / Numbers',
    mixed: 'Mixed Script',
    empty: 'Empty',
  };

  let recommendedDirection = null;
  if (guess.kind === 'unicode') {
    recommendedDirection = CONVERSION_MODES.UNICODE_TO_KRUTI;
  } else if (guess.kind === 'kruti') {
    recommendedDirection = CONVERSION_MODES.KRUTI_TO_UNICODE;
  } else if (guess.kind === 'mixed') {
    const { unicodeWords = 0, krutiWords = 0 } = guess.detail || {};
    if (unicodeWords > krutiWords) {
      recommendedDirection = CONVERSION_MODES.UNICODE_TO_KRUTI;
    } else if (krutiWords > unicodeWords) {
      recommendedDirection = CONVERSION_MODES.KRUTI_TO_UNICODE;
    }
  }

  return {
    type: guess.kind,
    label: labelMap[guess.kind] || 'Unknown',
    confidence: guess.confidence,
    detail: guess.detail,
    recommendedDirection,
  };
}

/**
 * Converts Mangal / Unicode Hindi text to Kruti Dev 010 encoding.
 */
export function unicodeToKruti(text, options = {}) {
  if (!text) return '';
  const merged = {
    ...DEFAULT_PROTECTION_OPTIONS,
    ...options,
    direction: CONVERSION_MODES.UNICODE_TO_KRUTI,
  };

  const { protectedText, tokens } = protectMixedContent(text, merged);
  const parts =
    protectedText.length > CHUNK_THRESHOLD_CHARS
      ? krutidevAdapter.splitIntoParts(protectedText, CHUNK_THRESHOLD_CHARS)
      : [protectedText];

  const converted = parts.map((part) => krutidevAdapter.toKruti(part)).join('');
  return restoreProtectedContent(converted, tokens);
}

/**
 * Converts Kruti Dev 010 legacy encoded text to Mangal / Unicode Hindi.
 */
export function krutiToUnicode(text, options = {}) {
  if (!text) return '';
  const merged = {
    ...DEFAULT_PROTECTION_OPTIONS,
    ...options,
    direction: CONVERSION_MODES.KRUTI_TO_UNICODE,
  };

  const { protectedText, tokens } = protectMixedContent(text, merged);
  const parts =
    protectedText.length > CHUNK_THRESHOLD_CHARS
      ? krutidevAdapter.splitIntoParts(protectedText, CHUNK_THRESHOLD_CHARS)
      : [protectedText];

  const engineOpts = {
    keepEnglish: merged.protectEnglish !== false,
    visarga: merged.visargaMode || 'auto',
  };

  const converted = parts.map((part) => krutidevAdapter.toUnicode(part, engineOpts)).join('');
  return restoreProtectedContent(converted, tokens);
}

/**
 * Full conversion pipeline with mixed-content protection, large-document chunking,
 * segmented font metadata, and structured diagnostic reporting.
 */
export function convertText(text, direction = CONVERSION_MODES.UNICODE_TO_KRUTI, options = {}) {
  const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const normalizedDirection =
    direction === CONVERSION_MODES.KRUTI_TO_UNICODE
      ? CONVERSION_MODES.KRUTI_TO_UNICODE
      : CONVERSION_MODES.UNICODE_TO_KRUTI;

  if (!text) {
    return {
      output: '',
      segments: [],
      direction: normalizedDirection,
      detectedType: detectTextType(''),
      protectedItems: [],
      protectedCount: 0,
      keptEnglish: [],
      unknown: [],
      stats: { chars: 0, devanagari: 0 },
      warnings: [],
      durationMs: 0,
    };
  }

  const merged = {
    ...DEFAULT_PROTECTION_OPTIONS,
    ...options,
    direction: normalizedDirection,
  };

  const detectedType = detectTextType(text);
  const { protectedText, tokens, protectedItems } = protectMixedContent(text, merged);

  const parts =
    protectedText.length > CHUNK_THRESHOLD_CHARS
      ? krutidevAdapter.splitIntoParts(protectedText, CHUNK_THRESHOLD_CHARS)
      : [protectedText];

  const engineOpts = {
    keepEnglish: merged.protectEnglish !== false,
    visarga: merged.visargaMode || 'auto',
  };

  const unknownSet = new Set();
  const keptEnglishSet = new Set();
  let totalDevanagari = 0;
  const convertedParts = [];

  for (const part of parts) {
    const report = krutidevAdapter.convertWithReport(part, normalizedDirection, engineOpts);
    convertedParts.push(report.text);
    totalDevanagari += report.stats?.devanagari || 0;

    if (Array.isArray(report.keptEnglish)) {
      for (const word of report.keptEnglish) {
        keptEnglishSet.add(word);
      }
    }

    if (Array.isArray(report.unknown)) {
      for (const ch of report.unknown) {
        if (!isPlaceholderChar(ch)) {
          unknownSet.add(ch);
        }
      }
    }
  }

  const convertedWithPlaceholders = convertedParts.join('');
  const output = restoreProtectedContent(convertedWithPlaceholders, tokens);
  const segments = buildOutputSegments(convertedWithPlaceholders, tokens);
  const unknown = Array.from(unknownSet);
  const keptEnglish = Array.from(keptEnglishSet);

  const warnings = [];
  if (unknown.length > 0) {
    warnings.push(
      `${unknown.length} unmapped or non-standard character${unknown.length > 1 ? 's' : ''} preserved as-is.`
    );
  }
  if (
    normalizedDirection === CONVERSION_MODES.UNICODE_TO_KRUTI &&
    detectedType.type === 'kruti' &&
    detectedType.confidence >= 0.7
  ) {
    warnings.push(
      'Input looks like Kruti Dev 010 text, but mode is Mangal → Kruti Dev. Consider switching direction.'
    );
  } else if (
    normalizedDirection === CONVERSION_MODES.KRUTI_TO_UNICODE &&
    detectedType.type === 'unicode' &&
    detectedType.confidence >= 0.7
  ) {
    warnings.push(
      'Input looks like Unicode Hindi text, but mode is Kruti Dev → Mangal. Consider switching direction.'
    );
  }

  const endTime = typeof performance !== 'undefined' ? performance.now() : Date.now();

  return {
    output,
    segments,
    direction: normalizedDirection,
    detectedType,
    protectedItems,
    protectedCount: protectedItems.length,
    keptEnglish,
    unknown,
    stats: {
      chars: Array.from(text).length,
      devanagari: totalDevanagari,
    },
    warnings,
    durationMs: Math.max(0, Math.round((endTime - startTime) * 100) / 100),
  };
}

/**
 * Segments raw Kruti Dev 010 source text (without modifying any character) into
 * Kruti Hindi spans (isProtected: false) and English/number/URL/email/symbol spans
 * (isProtected: true) so Kruti Dev input boxes display English & numbers normally.
 */
export function segmentKrutiSourceText(text, options = {}) {
  if (!text) return [];
  const merged = {
    ...DEFAULT_PROTECTION_OPTIONS,
    ...options,
    direction: CONVERSION_MODES.KRUTI_TO_UNICODE,
  };

  const { protectedText, tokens } = protectMixedContent(text, merged);

  let extraEnglishTerms = [];
  if (merged.protectEnglish !== false) {
    const samplePart =
      protectedText.length > CHUNK_THRESHOLD_CHARS
        ? protectedText.slice(0, CHUNK_THRESHOLD_CHARS)
        : protectedText;
    const report = krutidevAdapter.convertWithReport(
      samplePart,
      CONVERSION_MODES.KRUTI_TO_UNICODE,
      { keepEnglish: true, visarga: merged.visargaMode || 'auto' }
    );
    extraEnglishTerms = report.keptEnglish || [];
  }

  if (extraEnglishTerms.length === 0) {
    return buildOutputSegments(protectedText, tokens);
  }

  const fullPass = protectMixedContent(text, {
    ...merged,
    autoEnglishWords: extraEnglishTerms,
  });
  return buildOutputSegments(fullPass.protectedText, fullPass.tokens);
}
