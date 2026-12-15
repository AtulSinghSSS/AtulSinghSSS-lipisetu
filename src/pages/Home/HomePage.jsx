import React from 'react';
import {
  ArrowLeftRight,
  FileText,
  History,
  Keyboard,
  ShieldCheck,
  Type,
  WifiOff,
} from 'lucide-react';
import { ConverterWorkspace } from '../../features/converter/ConverterWorkspace.jsx';
import './HomePage.css';

const FEATURES = [
  {
    icon: ArrowLeftRight,
    title: 'Mangal ↔ Kruti Dev 010 Accuracy',
    description:
      'Bidirectional Hindi font conversion handling vowels, matras, half letters, conjuncts (क्ष, त्र, ज्ञ, श्र), reph, rakar, and nukta.',
  },
  {
    icon: FileText,
    title: 'Layout-Preserved PDF, Word & Image',
    description:
      'Upload full .docx, .pdf, or page images—LipiSetu keeps images, tables, borders, and graphics untouched while converting Hindi text.',
  },
  {
    icon: Type,
    title: 'True Kruti Dev 010 Font Preview',
    description:
      'Displays Kruti Dev output with a locally hosted Kruti Dev 010 typeface while keeping English and numbers in a crisp readable font.',
  },
  {
    icon: ShieldCheck,
    title: 'English, Numbers & Symbols Protection',
    description:
      'Automatically preserves A–Z English words, 0–9 numbers, decimals (1,499.50), URLs, emails, and symbols (@ # % $ ₹ & * + - =).',
  },
  {
    icon: WifiOff,
    title: '100% Private & Offline-Capable',
    description:
      'Runs directly in your browser. Typed text, PDFs, and Word documents are never uploaded to any external server.',
  },
  {
    icon: Keyboard,
    title: 'DTP Shortcuts & Local History',
    description:
      'Instant auto-conversion, full-screen editor, local history restore, and direct downloads in .docx, .pdf, .png, and .txt.',
  },
];

const FAQS = [
  {
    q: 'How do I convert Mangal (Unicode) Hindi to Kruti Dev 010 online?',
    a: 'Select "Mangal to Kruti Dev" mode, type or paste your Unicode Hindi text in the left panel, and get instant Kruti Dev 010 output on the right. Click Copy or Download .txt to use it in MS Word, PageMaker, or CorelDraw.',
  },
  {
    q: 'Can I upload a full PDF, Word (.docx), or scanned page image without losing its design?',
    a: 'Yes. Use the "Upload Page, PDF, Word (.docx) or Image" option. Word (.docx) files are updated in-place to keep all embedded images, tables, headers, and styling intact. PDF and image pages preserve graphics, borders, and photos while converting only the Hindi text.',
  },
  {
    q: 'Why do English words, numbers, and symbols stay unchanged during conversion?',
    a: 'LipiSetu protects English alphabetic words (A–Z), numeric values (like 2026 and 1,499.50), URLs, email addresses, and special symbols so only Hindi Devanagari words are converted—preventing scrambled codes or broken links.',
  },
  {
    q: 'How does Kruti Dev 010 to Mangal Unicode conversion work?',
    a: 'Switch to "Kruti Dev to Mangal" mode and paste legacy Kruti Dev 010 text (or upload a Kruti Dev PDF/DOCX). LipiSetu converts Remington-encoded characters into standard Unicode Hindi readable across websites, Android, iOS, and modern Office apps.',
  },
];

export function HomePage() {
  return (
    <div className="container">
      <section className="ls-hero" id="converter-section">
        <h1 className="ls-hero-title">
          Mangal to Kruti Dev &amp; Kruti Dev to Mangal Converter
        </h1>
        <p className="ls-hero-subtitle">
          Convert Hindi text, PDF, Word (.docx), and page images between Mangal Unicode and Kruti
          Dev 010—keeping English, numbers, symbols, images, and page design intact.
        </p>
      </section>

      <ConverterWorkspace />

      <section
        className="ls-features-section"
        aria-labelledby="supported-conversions-heading"
      >
        <div className="ls-section-heading">
          <h2 id="supported-conversions-heading">
            Complete Hindi Font Conversion for Typing, Print &amp; Office Documents
          </h2>
          <p>
            Purpose-built for government forms, DTP operators, publishers, and office workflows
            needing fast, accurate Mangal and Kruti Dev 010 conversion.
          </p>
        </div>

        <div className="ls-seo-grid">
          <article className="card ls-seo-card">
            <h3>Mangal (Unicode) to Kruti Dev 010 Converter</h3>
            <p>
              Convert modern Unicode Devanagari Hindi (Mangal, Nirmala UI, Noto Sans Devanagari)
              into legacy Kruti Dev 010 encoding for desktop publishing, court/exam forms, and
              printing presses—while keeping English terms, dates, numbers, and URLs untouched.
            </p>
          </article>

          <article className="card ls-seo-card">
            <h3>Kruti Dev 010 to Mangal (Unicode) Converter</h3>
            <p>
              Turn legacy Kruti Dev 010 ASCII strings and older Kruti Dev PDF/Word files into clean
              Unicode Mangal Hindi for websites, emails, Google Docs, mobile apps, and search-friendly
              digital archives.
            </p>
          </article>
        </div>
      </section>

      <section
        className="ls-features-section"
        id="features-section"
        aria-labelledby="features-heading"
      >
        <div className="ls-section-heading">
          <h2 id="features-heading">Why Use LipiSetu Hindi Font Converter</h2>
          <p>
            Everything you need for accurate Hindi text and layout-preserved document conversion in
            one clean workspace.
          </p>
        </div>

        <div className="ls-features-grid">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <article key={feature.title} className="card ls-feature-card">
                <div className="ls-feature-icon" aria-hidden="true">
                  <Icon size={19} />
                </div>
                <h3>{feature.title}</h3>
                <p>{feature.description}</p>
              </article>
            );
          })}
        </div>
      </section>

      <section className="ls-features-section" aria-labelledby="faq-heading">
        <div className="ls-section-heading">
          <h2 id="faq-heading">Frequently Asked Questions</h2>
          <p>Quick answers about Mangal to Kruti Dev conversion, PDF/DOCX support, and privacy.</p>
        </div>

        <div className="ls-faq-list">
          {FAQS.map((item) => (
            <details key={item.q} className="card ls-faq-item">
              <summary>{item.q}</summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
