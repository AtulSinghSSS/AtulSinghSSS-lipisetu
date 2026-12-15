import { describe, expect, it } from 'vitest';
import { CONVERSION_MODES } from '../constants/conversion.js';
import {
  convertText,
  detectTextType,
  krutiToUnicode,
  unicodeToKruti,
} from '../services/conversionService.js';

describe('LipiSetu Conversion Engine', () => {
  it('converts basic Hindi vowels and consonants in both directions', () => {
    const unicode = 'अ आ इ ई उ ऊ ऋ ए ऐ ओ औ क ख ग घ च छ ज झ ट ठ ड ढ ण त थ द ध न प फ ब भ म य र ल व श ष स ह';
    const kruti = unicodeToKruti(unicode);
    expect(kruti).toBeTruthy();
    expect(kruti).not.toMatch(/[\u0900-\u097F]/);

    const roundTrip = krutiToUnicode(kruti);
    expect(roundTrip).toBe(unicode);
  });

  it('handles all vowel signs and matras accurately', () => {
    const unicode = 'का कि की कु कू कृपा के कै को कौ कं कँ कः';
    const kruti = unicodeToKruti(unicode);
    expect(krutiToUnicode(kruti)).toBe(unicode);
  });

  it('handles half letters and conjunct consonants', () => {
    const words = [
      'क्षत्रिय',
      'त्रिशूल',
      'ज्ञानी',
      'श्रमिक',
      'विद्वान',
      'उद्देश्य',
      'भक्त',
      'पक्का',
      'प्रद्युम्न',
      'चिह्न',
      'ब्राह्मण',
      'कृपया',
      'हृदय',
    ];
    for (const word of words) {
      const kruti = unicodeToKruti(word);
      const back = krutiToUnicode(kruti);
      expect(back).toBe(word);
    }
  });

  it('handles reph and rakar forms accurately', () => {
    const unicode = 'कर्म धर्म वर्ष सूर्य क्रम प्रकाश ग्राम राष्ट्र ड्रम ट्रक';
    const kruti = unicodeToKruti(unicode);
    expect(krutiToUnicode(kruti)).toBe(unicode);
  });

  it('handles nukta characters accurately', () => {
    const unicode = 'फ़ाइल ज़िंदगी ग़ज़ल क़लम ख़बर सड़क पढ़ाई';
    const kruti = unicodeToKruti(unicode);
    expect(krutiToUnicode(kruti)).toBe(unicode);
  });

  it('handles Hindi and English punctuation consistently', () => {
    const unicode = 'नमस्ते, भारत! क्या हाल है? (हाँ); विवरण।';
    const kruti = unicodeToKruti(unicode, { protectSpecialChars: false });
    const back = krutiToUnicode(kruti);
    expect(back).toBe(unicode);
  });

  it('detects Unicode, Kruti Dev, and empty text reliably', () => {
    expect(detectTextType('').type).toBe('empty');
    expect(detectTextType('भारत सरकार का नया नियम।').type).toBe('unicode');
    expect(detectTextType('Hkkjr ljdkj dk u;k fu;eA').type).toBe('kruti');
    expect(detectTextType('भारत सरकार का नया नियम।').recommendedDirection).toBe(
      CONVERSION_MODES.UNICODE_TO_KRUTI
    );
    expect(detectTextType('Hkkjr ljdkj dk u;k fu;eA').recommendedDirection).toBe(
      CONVERSION_MODES.KRUTI_TO_UNICODE
    );
  });

  it('performs Kruti Dev -> Unicode -> Kruti Dev round-trip for standard sentences', () => {
    const krutiSample = 'esjk uke jke gSA Hkkjr ljdkj dk u;k fu;eA';
    const unicode = krutiToUnicode(krutiSample);
    expect(unicode).toBe('मेरा नाम राम है। भारत सरकार का नया नियम।');
    const backToKruti = unicodeToKruti(unicode);
    expect(backToKruti).toBe(krutiSample);
  });

  it('preserves multi-line structure and line breaks', () => {
    const multiLine = 'पहली पंक्ति।\n\nदूसरी पंक्ति।\n  तीसरी पंक्ति।';
    const kruti = unicodeToKruti(multiLine);
    expect(kruti.split('\n').length).toBe(4);
    expect(krutiToUnicode(kruti)).toBe(multiLine);
  });

  it('handles large multi-line documents (> 55,000 chars) via chunking without data loss', () => {
    const line = 'भारत सरकार का नया नियम 2026 और PDF File रिपोर्ट।\n';
    const largeDoc = line.repeat(1300); // ~63,700 chars
    expect(largeDoc.length).toBeGreaterThan(55000);

    const res = convertText(largeDoc, CONVERSION_MODES.UNICODE_TO_KRUTI);
    expect(res.output.split('\n').length).toBe(largeDoc.split('\n').length);

    const back = convertText(res.output, CONVERSION_MODES.KRUTI_TO_UNICODE);
    expect(back.output).toBe(largeDoc);
  });

  it('reports unsupported characters in diagnostics without deleting them', () => {
    const input = 'भारत ★ विज्ञान 🚀';
    const res = convertText(input, CONVERSION_MODES.UNICODE_TO_KRUTI);
    expect(res.output).toContain('★');
    expect(res.output).toContain('🚀');
    expect(res.unknown).toContain('★');
    expect(res.unknown).toContain('🚀');
  });
});
