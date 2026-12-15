import React from 'react';
import { ArrowLeft, HelpCircle, Keyboard, Shield } from 'lucide-react';

export function HelpPage({ onBackToConverter }) {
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
          <h1
            style={{
              margin: '0 0 0.5rem',
              fontSize: '1.65rem',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: '0.55rem',
            }}
          >
            <HelpCircle size={22} style={{ color: 'var(--accent-primary)' }} />
            Help &amp; User Guide
          </h1>
          <p style={{ margin: 0, color: 'var(--text-secondary)', lineHeight: 1.65 }}>
            Quick guide to converting Mangal (Unicode) and Kruti Dev 010 text accurately with
            LipiSetu.
          </p>
        </section>

        <section className="card" style={{ padding: '1.75rem' }}>
          <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.15rem' }}>How to Convert Text</h2>
          <ol
            style={{
              margin: 0,
              paddingLeft: '1.25rem',
              color: 'var(--text-secondary)',
              lineHeight: 1.75,
            }}
          >
            <li>
              Choose your conversion mode: <strong>Mangal to Kruti Dev</strong> or{' '}
              <strong>Kruti Dev to Mangal</strong> (or click the swap button to switch).
            </li>
            <li>
              Type or paste your text in the left panel. With <strong>Auto Convert</strong> enabled,
              converted output appears instantly.
            </li>
            <li>
              Click <strong>Convert</strong> anytime to force conversion and save a snapshot in your
              local Conversion History.
            </li>
            <li>
              Use <strong>Copy</strong> to copy the converted text, or <strong>Download</strong> to
              save a <code>.txt</code> file.
            </li>
          </ol>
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
            <Shield size={18} style={{ color: 'var(--accent-primary)' }} />
            Handling Mixed Hindi &amp; English Text
          </h2>
          <p style={{ margin: '0 0 0.65rem', color: 'var(--text-secondary)', lineHeight: 1.65 }}>
            Because Kruti Dev 010 uses standard Latin keys to represent Devanagari glyphs (for
            example, <code>jke</code> represents <code>राम</code>), short ASCII words can be
            ambiguous when converting from Kruti Dev to Mangal.
          </p>
          <ul
            style={{
              margin: 0,
              paddingLeft: '1.2rem',
              color: 'var(--text-secondary)',
              lineHeight: 1.7,
            }}
          >
            <li>
              Open <strong>Mixed-Text Rules</strong> in the toolbar to toggle protection for English
              words, numbers (<code>100.50</code>, <code>2026</code>), URLs, emails, and symbols.
            </li>
            <li>
              To protect any specific or ambiguous word/phrase, highlight it in the input editor
              and click <strong>Protect Selection</strong>, or type it in the Protected Terms input.
            </li>
            <li>
              In <strong>Kruti Dev → Mangal</strong> mode, use the <strong>% Handling</strong>{' '}
              selector if your document uses <code>%</code> consistently as a colon (<code>:</code>)
              or visarga (<code>ः</code>).
            </li>
          </ul>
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
            <Keyboard size={18} style={{ color: 'var(--accent-primary)' }} />
            Keyboard Shortcuts
          </h2>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left' }}>
                  <th style={{ padding: '0.55rem 0.5rem' }}>Shortcut</th>
                  <th style={{ padding: '0.55rem 0.5rem' }}>Action</th>
                </tr>
              </thead>
              <tbody style={{ color: 'var(--text-secondary)' }}>
                <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '0.55rem 0.5rem' }}>
                    <code>Ctrl / Cmd + Enter</code>
                  </td>
                  <td style={{ padding: '0.55rem 0.5rem' }}>
                    Convert immediately &amp; save to History
                  </td>
                </tr>
                <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '0.55rem 0.5rem' }}>
                    <code>Ctrl / Cmd + Shift + S</code>
                  </td>
                  <td style={{ padding: '0.55rem 0.5rem' }}>
                    Swap conversion direction &amp; move output to input
                  </td>
                </tr>
                <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '0.55rem 0.5rem' }}>
                    <code>Ctrl / Cmd + Shift + C</code>
                  </td>
                  <td style={{ padding: '0.55rem 0.5rem' }}>Copy converted output to clipboard</td>
                </tr>
                <tr>
                  <td style={{ padding: '0.55rem 0.5rem' }}>
                    <code>Esc</code>
                  </td>
                  <td style={{ padding: '0.55rem 0.5rem' }}>Exit full-screen editor mode</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
