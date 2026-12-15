import { CONVERSION_MODES, DEFAULT_PROTECTION_OPTIONS } from '../constants/conversion.js';

const TOKEN_START = '\uE010';
const TOKEN_END = '\uE011';
const DIGIT_BASE = 0xe020;

const PUA_TOKEN_REGEX = /\uE010[\uE020-\uE029]+\uE011/g;

// Common English proper nouns, country/city names, and tech terms that legacy
// Kruti Dev heuristics can misclassify when converting Kruti Dev -> Mangal.
const EXTRA_ENGLISH_PROPER_TERMS = new Set([
  'India',
  'Delhi',
  'Mumbai',
  'Kolkata',
  'Chennai',
  'Bengaluru',
  'Bangalore',
  'Hyderabad',
  'Pune',
  'Jaipur',
  'Lucknow',
  'Patna',
  'Bhopal',
  'Noida',
  'Gurugram',
  'Gurgaon',
  'Chrome',
  'Excel',
  'PowerPoint',
  'Outlook',
  'OneDrive',
  'WhatsApp',
  'YouTube',
  'Instagram',
  'Facebook',
  'LinkedIn',
  'Twitter',
  'Android',
  'Windows',
  'MacBook',
  'iPhone',
  'iPad',
  'Google',
  'Microsoft',
  'Apple',
  'Amazon',
  'Gmail',
  'Email',
  'LipiSetu',
  'File',
  'Online',
  'Offline',
  'Order',
  'Copy',
  'Username',
  'Password',
  'Admin',
  'Invoice',
  'Receipt',
  'Discount',
  'Ltd',
  'Pvt',
  'Inc',
  'Corp',
  'MS',
  'HTML',
  'CSS',
  'JSON',
  'DOCX',
  'XLSX',
  'PPTX',
  'PNG',
  'JPG',
  'JPEG',
  'WEBP',
  'API',
  'URL',
  'OTP',
  'KYC',
  'PAN',
  'GST',
  'UPI',
  'USB',
  'WiFi',
  'QR',
  'ID',
]);

function encodeTokenId(index) {
  const digits = String(index)
    .split('')
    .map((d) => String.fromCharCode(DIGIT_BASE + Number(d)))
    .join('');
  return `${TOKEN_START}${digits}${TOKEN_END}`;
}

function decodeTokenId(token) {
  const inner = token.slice(1, -1);
  let numStr = '';
  for (let i = 0; i < inner.length; i++) {
    numStr += String(inner.charCodeAt(i) - DIGIT_BASE);
  }
  return Number(numStr);
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function trimTrailingUrlPunctuation(raw) {
  let end = raw.length;
  while (end > 0) {
    const ch = raw[end - 1];
    if ('.,;:!?\'"।'.includes(ch)) {
      end--;
      continue;
    }
    if (
      ch === ')' &&
      (raw.slice(0, end).match(/\(/g) || []).length <
        (raw.slice(0, end).match(/\)/g) || []).length
    ) {
      end--;
      continue;
    }
    if (
      ch === ']' &&
      (raw.slice(0, end).match(/\[/g) || []).length <
        (raw.slice(0, end).match(/\]/g) || []).length
    ) {
      end--;
      continue;
    }
    break;
  }
  return raw.slice(0, end);
}

function collectMatches(text, regex, category, priority, spans, transformMatch) {
  regex.lastIndex = 0;
  let match;
  while ((match = regex.exec(text)) !== null) {
    const raw = match[0];
    const value = transformMatch ? transformMatch(raw) : raw;
    if (!value) continue;
    spans.push({
      start: match.index,
      end: match.index + value.length,
      value,
      category,
      priority,
    });
    if (regex.lastIndex === match.index) {
      regex.lastIndex++;
    }
  }
}

/**
 * Protects non-Hindi or user-designated segments before font encoding conversion
 * so URLs, emails, decimals/numbers, alphanumeric IDs, standalone symbols,
 * English words (when enabled), and manually protected terms are never altered.
 */
export function protectMixedContent(text, options = {}) {
  if (!text) {
    return {
      protectedText: '',
      tokens: [],
      protectedItems: [],
    };
  }

  const opts = {
    ...DEFAULT_PROTECTION_OPTIONS,
    direction: CONVERSION_MODES.UNICODE_TO_KRUTI,
    ...options,
  };

  const isUnicodeToKruti = opts.direction !== CONVERSION_MODES.KRUTI_TO_UNICODE;
  const candidateSpans = [];

  // 1. Manually protected terms (highest priority)
  const terms = Array.isArray(opts.protectedTerms)
    ? [...new Set(opts.protectedTerms.map((t) => String(t).trim()).filter(Boolean))].sort(
        (a, b) => b.length - a.length
      )
    : [];

  if (terms.length > 0) {
    const termRegex = new RegExp(terms.map(escapeRegExp).join('|'), 'g');
    collectMatches(text, termRegex, 'manual', 1, candidateSpans);
  }

  // 1b. Whole-word auto-detected English terms (used for Kruti source segmentation)
  const autoWords = Array.isArray(opts.autoEnglishWords)
    ? [...new Set(opts.autoEnglishWords.map((w) => String(w).trim()).filter(Boolean))].sort(
        (a, b) => b.length - a.length
      )
    : [];

  if (autoWords.length > 0) {
    const autoWordRegex = new RegExp(`\\b(?:${autoWords.map(escapeRegExp).join('|')})\\b\\.?`, 'g');
    collectMatches(text, autoWordRegex, 'english', 6, candidateSpans);
  }

  // 2. URLs
  if (opts.protectUrls !== false) {
    const urlRegex = /(?:https?:\/\/|www\.)[^\s<>"{}|\\^`[\]]+/gi;
    collectMatches(text, urlRegex, 'url', 2, candidateSpans, trimTrailingUrlPunctuation);
  }

  // 3. Email addresses
  if (opts.protectEmails !== false) {
    const emailRegex = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
    collectMatches(text, emailRegex, 'email', 3, candidateSpans);
  }

  // 4. Alphanumeric IDs, Hashtags & Handles (e.g., #ORD2026-12345, @username, O(0), ORD-2026, ISO9001)
  if (opts.protectNumbers !== false || opts.protectEnglish !== false) {
    const idRegex =
      /#[A-Za-z0-9][A-Za-z0-9_-]*|@[A-Za-z][A-Za-z0-9._-]*|\b[A-Za-z](?=\(\d+\))|\b[A-Za-z]{2,}\d+(?:[-_][A-Za-z0-9]+)*\b|\b\d+[A-Za-z]{2,}(?:[-_][A-Za-z0-9]+)*\b/g;
    collectMatches(text, idRegex, 'identifier', 4, candidateSpans);
  }

  // 5. Numbers, dates & dividers (2026, 1,499.50, 20%, 15/07/2025, /07/25, /2025, 15-07-2025, ---00---)
  if (opts.protectNumbers !== false) {
    const numberRegex = /-{2,}\d+-{2,}|-{3,}|\/?\d+(?:[.,/]\d+)*%?|\b\d+(?:-\d+)+\b/g;
    collectMatches(text, numberRegex, 'number', 5, candidateSpans);
  }

  // 6. English words / phrases
  if (isUnicodeToKruti && opts.protectEnglish !== false) {
    const englishPhraseRegex =
      /[A-Za-z][A-Za-z0-9'’-]*\.?(?:[,;:]?\s+[A-Za-z][A-Za-z0-9'’-]*\.?)*/g;
    collectMatches(text, englishPhraseRegex, 'english', 6, candidateSpans);
  } else if (!isUnicodeToKruti && opts.protectEnglish !== false) {
    // Protect known English proper nouns / acronyms / tech terms in Kruti Dev -> Mangal
    const wordRegex = /\b[A-Za-z]{2,}\b/g;
    let m;
    while ((m = wordRegex.exec(text)) !== null) {
      if (EXTRA_ENGLISH_PROPER_TERMS.has(m[0])) {
        candidateSpans.push({
          start: m.index,
          end: m.index + m[0].length,
          value: m[0],
          category: 'english',
          priority: 6,
        });
      }
    }
  }

  // 7. Special characters & symbols
  if (isUnicodeToKruti && opts.protectSpecialChars !== false) {
    const specialRegex = /[@#$%₹&*+\-=()!?/\\~^_[\]{}|<>£€:]+/g;
    collectMatches(text, specialRegex, 'symbol', 7, candidateSpans);
  } else if (!isUnicodeToKruti) {
    if (opts.protectSpecialCharsInKruti) {
      const allSymbolsRegex = /[@#$%₹&*+\-=()!?/\\~^_[\]{}|<>£€:]+/g;
      collectMatches(text, allSymbolsRegex, 'symbol', 7, candidateSpans);
    } else {
      // Protect currency symbols everywhere, plus isolated space-delimited symbols (e.g. "@ # % $ ₹ & * + - = ( ) ! ? /")
      const currencyRegex = /[₹$€£]+/g;
      collectMatches(text, currencyRegex, 'symbol', 7, candidateSpans);

      const isolatedSymbolRegex = /(?:^|(?<=\s))[@#$%&*+\-=()!?/\\:]+(?=$|\s)/g;
      collectMatches(text, isolatedSymbolRegex, 'symbol', 7, candidateSpans);

      // Protect parentheses wrapping numbers/currency/English/abbreviations (e.g. "(₹1,499.50, 20%)", "(e-ç-)")
      const openParenRegex = /\((?=[₹$€£\dA-Za-z])/g;
      collectMatches(text, openParenRegex, 'symbol', 7, candidateSpans);
      const closeParenRegex = /(?<=[-%\dA-Za-z.])\)/g;
      collectMatches(text, closeParenRegex, 'symbol', 7, candidateSpans);

      // Protect trailing or punctuation-adjacent slashes (e.g. "iq-v-/", "jhMj/") without touching internal Kruti "/" ("ध्")
      const nonKrutiSlashRegex = /(?<=[-.])\/|\/(?=$|\s)/g;
      collectMatches(text, nonKrutiSlashRegex, 'symbol', 7, candidateSpans);

      // Protect literal ":-", colons before "f" (chhoti i), and common Kruti heading colons ("Vhi:", "fo"k;:")
      const krutiColonRegex = /:-|\:(?=f)|(?<=\b(?:Vhi|uksV|fo"k;|lanHkZ|fnukad|Øekad|uke|irk)):(?=$|\s)/g;
      collectMatches(text, krutiColonRegex, 'symbol', 7, candidateSpans);
    }
  }

  // Resolve overlaps: earlier start, then higher priority (lower number), then longer span
  candidateSpans.sort((a, b) => {
    if (a.start !== b.start) return a.start - b.start;
    if (a.priority !== b.priority) return a.priority - b.priority;
    return b.end - a.end;
  });

  const accepted = [];
  let cursor = 0;
  for (const span of candidateSpans) {
    if (span.start < cursor) continue;
    accepted.push(span);
    cursor = span.end;
  }

  if (accepted.length === 0) {
    return {
      protectedText: text,
      tokens: [],
      protectedItems: [],
    };
  }

  const parts = [];
  const tokens = [];
  const protectedItems = [];
  let pos = 0;

  accepted.forEach((span, index) => {
    if (span.start > pos) {
      parts.push(text.slice(pos, span.start));
    }
    const placeholder = encodeTokenId(index);
    parts.push(placeholder);
    tokens.push({
      id: index,
      placeholder,
      value: span.value,
      category: span.category,
    });
    protectedItems.push({
      value: span.value,
      category: span.category,
    });
    pos = span.end;
  });

  if (pos < text.length) {
    parts.push(text.slice(pos));
  }

  return {
    protectedText: parts.join(''),
    tokens,
    protectedItems,
  };
}

/**
 * Restores previously protected placeholders back to their exact original strings.
 */
export function restoreProtectedContent(text, tokens = []) {
  if (!text || !Array.isArray(tokens) || tokens.length === 0) {
    return text || '';
  }

  return text.replace(PUA_TOKEN_REGEX, (match) => {
    const id = decodeTokenId(match);
    const token = tokens[id];
    return token ? token.value : match;
  });
}

/**
 * Splits converted text (still containing placeholders) into renderable segments
 * so Hindi Kruti Dev spans and protected non-Hindi spans can use their proper fonts.
 */
export function buildOutputSegments(textWithPlaceholders, tokens = []) {
  if (!textWithPlaceholders) return [];
  if (!Array.isArray(tokens) || tokens.length === 0) {
    return [{ text: textWithPlaceholders, isProtected: false, category: 'hindi' }];
  }

  const segments = [];
  PUA_TOKEN_REGEX.lastIndex = 0;
  let lastIndex = 0;
  let match;

  while ((match = PUA_TOKEN_REGEX.exec(textWithPlaceholders)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        text: textWithPlaceholders.slice(lastIndex, match.index),
        isProtected: false,
        category: 'hindi',
      });
    }
    const id = decodeTokenId(match[0]);
    const token = tokens[id];
    if (token) {
      segments.push({
        text: token.value,
        isProtected: true,
        category: token.category,
      });
    } else {
      segments.push({
        text: match[0],
        isProtected: false,
        category: 'hindi',
      });
    }
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < textWithPlaceholders.length) {
    segments.push({
      text: textWithPlaceholders.slice(lastIndex),
      isProtected: false,
      category: 'hindi',
    });
  }

  return segments;
}

export function isPlaceholderChar(ch) {
  if (!ch) return false;
  const code = ch.charCodeAt(0);
  return code === 0xe010 || code === 0xe011 || (code >= 0xe020 && code <= 0xe029);
}
