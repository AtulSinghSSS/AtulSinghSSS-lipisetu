import { describe, expect, it } from 'vitest';
import { CONVERSION_MODES } from '../constants/conversion.js';
import {
  convertText,
  krutiToUnicode,
  protectMixedContent,
  restoreProtectedContent,
  segmentKrutiSourceText,
  unicodeToKruti,
} from '../services/conversionService.js';

describe('Mixed Content Protection', () => {
  it('protects and restores URLs, emails, numbers, symbols, and English words cleanly', () => {
    const input =
      'भारत सरकार का नया नियम। PDF File, Word Document, Email, Mobile App. 2026, 12345, 100.50. @, #, %, ₹, &, +, /. https://example.com example@gmail.com';

    const { protectedText, tokens, protectedItems } = protectMixedContent(input, {
      direction: CONVERSION_MODES.UNICODE_TO_KRUTI,
    });

    expect(tokens.length).toBeGreaterThan(0);
    expect(protectedItems.some((item) => item.value === 'https://example.com')).toBe(true);
    expect(protectedItems.some((item) => item.value === 'example@gmail.com')).toBe(true);
    expect(protectedItems.some((item) => item.value === '100.50')).toBe(true);
    expect(protectedItems.some((item) => item.value.includes('PDF File'))).toBe(true);

    // Protected text should restore identically when no conversion runs
    expect(restoreProtectedContent(protectedText, tokens)).toBe(input);
  });

  it('preserves English, decimals, URLs, emails, and special symbols during Unicode -> Kruti conversion', () => {
    const input =
      'भारत सरकार ने वर्ष 2026 में Digital India अभियान शुरू किया। 100% सेवाएँ, 25 Employees, MS Word, PDF, Excel और Google Chrome। ' +
      'हमारी कंपनी का नाम ABC Technologies Pvt. Ltd. है। वेबसाइट https://example.com और ईमेल support@example.com है। ' +
      'कीमत ₹1,499.50, डिस्काउंट 20%, ऑर्डर नंबर #ORD2026-12345, कॉल 9876543210। विशेष चिह्न: @ # % $ ₹ & * + - = ( ) ! ? /';

    const res = convertText(input, CONVERSION_MODES.UNICODE_TO_KRUTI);
    const output = res.output;

    expect(res.unknown).toEqual([]);
    expect(output).toContain('Hkkjr ljdkj us o"kZ 2026 esa Digital India vfHk;ku');
    expect(output).toContain('100%');
    expect(output).toContain('25 Employees');
    expect(output).toContain('MS Word, PDF, Excel');
    expect(output).toContain('Google Chrome');
    expect(output).toContain('ABC Technologies Pvt. Ltd.');
    expect(output).toContain('https://example.com');
    expect(output).toContain('support@example.com');
    expect(output).toContain('₹1,499.50');
    expect(output).toContain('20%');
    expect(output).toContain('#ORD2026-12345');
    expect(output).toContain('9876543210');
    expect(output).toContain('@ # % $ ₹ & * + - = ( ) ! ? /');

    // Verify segments separate Hindi (isProtected: false) and non-Hindi (isProtected: true)
    expect(res.segments.some((s) => s.text === 'ABC Technologies Pvt. Ltd.' && s.isProtected)).toBe(true);
    expect(res.segments.some((s) => s.text === '#ORD2026-12345' || (s.text === 'ORD2026-12345' && s.isProtected))).toBe(true);
    expect(res.segments.some((s) => s.text.includes('Hkkjr') && !s.isProtected)).toBe(true);
  });

  it('preserves URLs, emails, and decimal numbers during Kruti -> Unicode conversion', () => {
    const krutiInput =
      'Hkkjr ljdkj dk u;k fu;eA PDF File, 2026, 100.50, https://example.com, example@gmail.com';

    const output = krutiToUnicode(krutiInput);

    expect(output).toContain('भारत सरकार का नया नियम।');
    expect(output).toContain('PDF File');
    expect(output).toContain('2026');
    expect(output).toContain('100.50');
    expect(output).toContain('https://example.com');
    expect(output).toContain('example@gmail.com');
  });

  it('supports manual protected terms for ambiguous ASCII sequences in Kruti -> Unicode', () => {
    // "jke" in Kruti Dev normally decodes to "राम"; protecting "jke" keeps it literal
    expect(krutiToUnicode('jke')).toBe('राम');
    expect(
      krutiToUnicode('jke vkSj jke', {
        protectedTerms: ['jke'],
      })
    ).toBe('jke और jke');

    // Ambiguous English word "Word" when keepEnglish is false vs manually protected
    expect(
      krutiToUnicode('Word dks cnyssa', {
        protectEnglish: false,
        protectedTerms: ['Word'],
      })
    ).toContain('Word');
  });

  it('respects configurable protection toggles', () => {
    const res = convertText('100.50', CONVERSION_MODES.KRUTI_TO_UNICODE, {
      protectNumbers: false,
    });
    // Without number protection, '.' in Kruti Dev decodes as 'ण्'
    expect(res.output).toBe('100ण्50');

    const resProtected = convertText('100.50', CONVERSION_MODES.KRUTI_TO_UNICODE, {
      protectNumbers: true,
    });
    expect(resProtected.output).toBe('100.50');
  });

  it('preserves visarga vs colon mode for % in Kruti -> Unicode', () => {
    const sample = 'fo"k;% okf"kZd';
    expect(krutiToUnicode(sample, { visargaMode: 'colon' })).toBe('विषय: वार्षिक');
    expect(krutiToUnicode(sample, { visargaMode: 'visarga' })).toBe('विषयः वार्षिक');
  });

  it('preserves Digital India, #ORD2026-12345, @username, slash dates, and standalone symbols on Kruti -> Mangal round-trip', () => {
    const original =
      'भारत सरकार 2026 में Digital India और #ORD2026-12345। आप @username से संपर्क करें। दिनांक 15/07/2025, /07/25, ---00---। कीमत ₹1,499.50 (20%)। चिह्न @ # % $ ₹ & * + - = ( ) ! ? /';
    const kruti = unicodeToKruti(original);
    const back = krutiToUnicode(kruti);
    expect(back).toContain('Digital India');
    expect(back).toContain('#ORD2026-12345');
    expect(back).toContain('@username');
    expect(back).toContain('15/07/2025');
    expect(back).toContain('/07/25');
    expect(back).toContain('---00---');
    expect(back).toContain('₹1,499.50');
    expect(back).toContain('20%');
    expect(back).toContain('@ # % $ ₹ & * + - = ( ) ! ? /');
  });

  it('segments Kruti Dev source text losslessly so English and numbers keep Latin-safe font', () => {
    const krutiSource = 'Hkkjr ljdkj 2026 Digital India ABC Pvt. Ltd. ₹1,499.50';
    const segs = segmentKrutiSourceText(krutiSource);
    expect(segs.map((s) => s.text).join('')).toBe(krutiSource);

    const protectedTextList = segs.filter((s) => s.isProtected).map((s) => s.text);
    expect(protectedTextList).toContain('2026');
    expect(protectedTextList).toContain('Digital');
    expect(protectedTextList).toContain('India');
    expect(protectedTextList).toContain('1,499.50');
    expect(segs.some((s) => s.text.includes('Hkkjr') && !s.isProtected)).toBe(true);
  });

  it('accurately converts official Kruti Dev letters with emails, parenthesized numbers, (म.प्र.), :- colons, and slash dates', () => {
    const krutiSample =
      'Email ID-Sp_maihar@mppolice.gov.in\n' +
      'dk;kZy; iqfyl v/kh{kd ftyk eSgj (e-ç-)\n' +
      '10 (18) (19) ] 1501(1301)(1347) ] O(0)(0)\n' +
      'Vhi:- fnukad 01.03.2024 ls 15/07/2025 ---00---';

    const out = krutiToUnicode(krutiSample);
    expect(out).toContain('Email ID-Sp_maihar@mppolice.gov.in');
    expect(out).toContain('कार्यालय पुलिस अधीक्षक जिला मैहर (म.प्र.)');
    expect(out).toContain('10 (18) (19)');
    expect(out).toContain('1501(1301)(1347)');
    expect(out).toContain('O(0)(0)');
    expect(out).toContain('टीप:- दिनांक 01.03.2024 से 15/07/2025 ---00---');
  });
});
