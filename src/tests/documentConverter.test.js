import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { CONVERSION_MODES } from '../constants/conversion.js';
import { convertDocxInPlace } from '../services/docxService.js';
import {
  buildLayoutPreservedOutput,
  convertExtractedDocument,
  extractDocument,
  getFileCategory,
} from '../services/documentService.js';
import { buildRichClipboardHtml } from '../utils/documentExport.js';

describe('Document & File Conversion Service', () => {
  it('categorizes supported and unsupported file types accurately', () => {
    expect(getFileCategory({ name: 'notice.pdf', type: 'application/pdf' })).toBe('pdf');
    expect(getFileCategory({ name: 'letter.docx', type: '' })).toBe('docx');
    expect(getFileCategory({ name: 'notes.txt', type: 'text/plain' })).toBe('text');
    expect(getFileCategory({ name: 'scan.jpg', type: 'image/jpeg' })).toBe('image');
    expect(getFileCategory({ name: 'archive.zip', type: 'application/zip' })).toBe('unsupported');
  });

  it('extracts and converts a full TXT document in both directions', async () => {
    const unicodeText = 'भारत सरकार का नया नियम।\nDigital India 2026\n₹1,499.50';
    const file = new File([unicodeText], 'notice.txt', { type: 'text/plain' });
    if (typeof file.text !== 'function') {
      file.text = async () => unicodeText;
    }

    const extracted = await extractDocument(file);
    expect(extracted.category).toBe('text');
    expect(extracted.pages).toHaveLength(1);
    expect(extracted.recommendedDirection).toBe(CONVERSION_MODES.UNICODE_TO_KRUTI);

    const converted = convertExtractedDocument(extracted, CONVERSION_MODES.UNICODE_TO_KRUTI);
    expect(converted.combinedOutput).toContain('Hkkjr ljdkj dk u;k fu;eA');
    expect(converted.combinedOutput).toContain('Digital India 2026');
    expect(converted.combinedOutput).toContain('₹1,499.50');

    const krutiFile = new File([converted.combinedOutput], 'kruti.txt', { type: 'text/plain' });
    if (typeof krutiFile.text !== 'function') {
      krutiFile.text = async () => converted.combinedOutput;
    }
    const extractedKruti = await extractDocument(krutiFile);
    const back = convertExtractedDocument(extractedKruti, CONVERSION_MODES.KRUTI_TO_UNICODE, {
      protectedTerms: ['India'],
    });
    expect(back.combinedOutput).toContain('भारत सरकार का नया नियम।');
    expect(back.combinedOutput).toContain('Digital India 2026');
    expect(back.combinedOutput).toContain('₹1,499.50');
  });

  it('preserves embedded media, drawings, tables, headers, and styling in-place for .docx files', async () => {
    const zip = new JSZip();
    const fakePng = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    zip.file('word/media/logo.png', fakePng);
    zip.file(
      'word/header1.xml',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
       <w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
         <w:p><w:r><w:t>भारत सरकार</w:t></w:r></w:p>
       </w:hdr>`
    );
    zip.file(
      'word/document.xml',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
       <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
         <w:body>
           <w:p>
             <w:r><w:drawing><w:inline/></w:drawing></w:r>
             <w:r>
               <w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Mangal" w:hint="cs"/><w:b/><w:color w:val="1D4ED8"/><w:lang w:bidi="hi-IN"/></w:rPr>
               <w:t>कार्यालय आदेश 2026 ABC</w:t>
             </w:r>
           </w:p>
         </w:body>
       </w:document>`
    );

    const uint8 = await zip.generateAsync({ type: 'uint8array' });
    const file = new File([uint8], 'order.docx', {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
    if (typeof file.arrayBuffer !== 'function') {
      file.arrayBuffer = async () => uint8.buffer;
    }

    const extracted = await extractDocument(file);
    expect(extracted.category).toBe('docx');
    expect(extracted.docxMediaCount).toBe(1);

    const result = await convertDocxInPlace(uint8.buffer, CONVERSION_MODES.UNICODE_TO_KRUTI);
    expect(result.partsUpdated).toBe(2);

    const outBuffer = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsArrayBuffer(result.blob);
    });
    const outZip = await JSZip.loadAsync(outBuffer);

    // Media and drawing untouched
    expect(outZip.file('word/media/logo.png')).not.toBeNull();
    const outDocXml = await outZip.file('word/document.xml').async('string');
    const outHeaderXml = await outZip.file('word/header1.xml').async('string');

    expect(outDocXml).toContain('<w:drawing>');
    expect(outDocXml).toContain('<w:b/>');
    expect(outDocXml).toContain('w:val="1D4ED8"');
    expect(outDocXml).toContain('dk;kZy; vkns\'k');
    expect(outDocXml).toContain('Kruti Dev 010');
    expect(outDocXml).toContain('2026');
    expect(outDocXml).toContain('ABC');
    expect(outDocXml).toContain('Calibri');
    expect(outDocXml).toContain('<w:rFonts w:ascii="Kruti Dev 010" w:hAnsi="Kruti Dev 010" w:cs="Kruti Dev 010" w:eastAsia="Kruti Dev 010"/>');
    expect(outHeaderXml).toContain('Hkkjr ljdkj');

    const layoutOut = await buildLayoutPreservedOutput(extracted, CONVERSION_MODES.UNICODE_TO_KRUTI);
    expect(layoutOut.type).toBe('docx');
    expect(layoutOut.docxBlob).toBeTruthy();
  });

  it('builds rich HTML clipboard markup applying Kruti Dev 010 to Hindi and Calibri to protected segments', () => {
    const html = buildRichClipboardHtml(
      [
        { text: 'jk"Vªh; ', isProtected: false },
        { text: '2026', isProtected: true },
      ],
      CONVERSION_MODES.UNICODE_TO_KRUTI
    );
    expect(html).toContain("font-family:'Kruti Dev 010'");
    expect(html).toContain('jk&quot;Vªh; ');
    expect(html).toContain("font-family:'Calibri'");
    expect(html).toContain('2026');
  });
});
