export const CONVERSION_MODES = {
  UNICODE_TO_KRUTI: 'unicode-to-kruti',
  KRUTI_TO_UNICODE: 'kruti-to-unicode',
};

export const MODE_META = {
  [CONVERSION_MODES.UNICODE_TO_KRUTI]: {
    id: CONVERSION_MODES.UNICODE_TO_KRUTI,
    label: 'Mangal to Kruti Dev',
    shortLabel: 'Mangal → Kruti Dev',
    sourceLabel: 'Mangal / Unicode Hindi',
    targetLabel: 'Kruti Dev 010',
    sourceFontClass: 'font-unicode',
    targetFontClass: 'font-krutidev',
    placeholder:
      'यहाँ यूनिकोड (मंगल) हिंदी टेक्स्ट लिखें या पेस्ट करें...\nउदाहरण: भारत सरकार का नया नियम। PDF File, 2026',
  },
  [CONVERSION_MODES.KRUTI_TO_UNICODE]: {
    id: CONVERSION_MODES.KRUTI_TO_UNICODE,
    label: 'Kruti Dev to Mangal',
    shortLabel: 'Kruti Dev → Mangal',
    sourceLabel: 'Kruti Dev 010',
    targetLabel: 'Mangal / Unicode Hindi',
    sourceFontClass: 'font-krutidev',
    targetFontClass: 'font-unicode',
    placeholder:
      'यहाँ कृति देव 010 टेक्स्ट पेस्ट करें (या टाइप करें)...\nउदाहरण: Hkkjr ljdkj dk u;k fu;eA PDF File, 2026',
  },
};

export const DEFAULT_PROTECTION_OPTIONS = {
  protectUrls: true,
  protectEmails: true,
  protectNumbers: true,
  protectEnglish: true,
  protectSpecialChars: true,
  visargaMode: 'auto', // 'auto' | 'visarga' | 'colon'
  protectedTerms: [],
};

export const STORAGE_KEYS = {
  THEME: 'lipisetu_theme',
  HISTORY: 'lipisetu_conversion_history',
  SETTINGS: 'lipisetu_converter_settings',
};

export const MAX_HISTORY_ITEMS = 30;
export const AUTO_CONVERT_DEBOUNCE_MS = 180;
export const CHUNK_THRESHOLD_CHARS = 45000;
