import React from 'react';
import { ArrowLeft, Cpu, Lock, ShieldCheck } from 'lucide-react';

export function AboutPage({ onBackToConverter, focusSection }) {
  return (
    <div className="container" style={{ maxWidth: 880, paddingTop: '2rem' }}>
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        onClick={onBackToConverter}
        style={{ marginBottom: '1rem' }}
      >
        <ArrowLeft size={15} />
        Back to Converter
      </button>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <section className="card" style={{ padding: '1.75rem' }}>
          <h1 style={{ margin: '0 0 0.5rem', fontSize: '1.65rem', fontWeight: 700 }}>
            About LipiSetu
          </h1>
          <p style={{ margin: 0, color: 'var(--text-secondary)', lineHeight: 1.65 }}>
            <strong>LipiSetu</strong> (लिपिसेतु — &ldquo;Bridge of Scripts&rdquo;) is a modern,
            privacy-first Hindi font converter engineered for fast and accurate bidirectional
            conversion between <strong>Mangal (Unicode Devanagari)</strong> and{' '}
            <strong>Kruti Dev 010</strong>.
          </p>
        </section>

        <section className="card" style={{ padding: '1.75rem' }}>
          <h2
            style={{
              margin: '0 0 0.75rem',
              fontSize: '1.15rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <Cpu size={18} style={{ color: 'var(--accent-primary)' }} />
            Why Font Conversion Matters
          </h2>
          <p style={{ margin: '0 0 0.75rem', color: 'var(--text-secondary)', lineHeight: 1.65 }}>
            Kruti Dev 010 is a legacy non-Unicode ASCII font based on the Remington typewriter
            layout. Strings typed in Kruti Dev 010 store Latin characters such as{' '}
            <code>Hkkjr ljdkj</code>, which only look like Hindi when rendered with the Kruti Dev
            010 typeface. Mangal, Noto Sans Devanagari, and Nirmala UI are Unicode fonts that store
            standardized Devanagari code points understood across mobile devices, websites, and
            search engines.
          </p>
          <p style={{ margin: 0, color: 'var(--text-secondary)', lineHeight: 1.65 }}>
            LipiSetu performs true character-encoding conversion using the MIT-licensed{' '}
            <code>@kovapdf/krutidev-unicode</code> engine wrapped with configurable mixed-content
            protection for URLs, email addresses, formatted numbers, and manually selected English
            terms.
          </p>
        </section>

        <section
          id="privacy-policy"
          className="card"
          style={{
            padding: '1.75rem',
            borderColor: focusSection === 'privacy' ? 'var(--accent-primary)' : undefined,
          }}
        >
          <h2
            style={{
              margin: '0 0 0.75rem',
              fontSize: '1.15rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <ShieldCheck size={18} style={{ color: 'var(--success-text)' }} />
            Privacy Policy
          </h2>
          <ul
            style={{
              margin: 0,
              paddingLeft: '1.2rem',
              color: 'var(--text-secondary)',
              lineHeight: 1.7,
            }}
          >
            <li>
              <strong>Zero Server Uploads:</strong> Every conversion runs 100% locally in your
              browser. Your text never leaves your device.
            </li>
            <li>
              <strong>No Tracking or Text Analytics:</strong> LipiSetu does not collect, log, or
              analyze typed or pasted content.
            </li>
            <li>
              <strong>Local Storage Only:</strong> Conversion history and preferences (light/dark
              theme, mixed-text rules) are stored exclusively in your browser&apos;s{' '}
              <code>localStorage</code> and can be cleared anytime from the History panel.
            </li>
          </ul>
        </section>

        <section
          id="contact"
          className="card"
          style={{
            padding: '1.75rem',
            borderColor: focusSection === 'contact' ? 'var(--accent-primary)' : undefined,
          }}
        >
          <h2
            style={{
              margin: '0 0 0.75rem',
              fontSize: '1.15rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <Lock size={18} style={{ color: 'var(--accent-primary)' }} />
            Offline Support &amp; Contact
          </h2>
          <p style={{ margin: 0, color: 'var(--text-secondary)', lineHeight: 1.65 }}>
            Once loaded, LipiSetu caches its core app assets and the Kruti Dev 010 font via a
            local Service Worker so you can continue converting Hindi documents offline. For bug
            reports, font mapping feedback, or feature requests, reach out via your project
            administrator or repository issue tracker.
          </p>
        </section>
      </div>
    </div>
  );
}
