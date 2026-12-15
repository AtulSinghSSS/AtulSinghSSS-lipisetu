import React from 'react';
import { ShieldCheck } from 'lucide-react';
import './Footer.css';

export function Footer({ onNavigate }) {
  const year = new Date().getFullYear();

  return (
    <footer className="ls-footer">
      <div className="container">
        <div className="ls-footer-grid">
          <div className="ls-footer-brand">
            <div className="ls-footer-title">
              <span
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 7,
                  background: 'var(--accent-primary)',
                  color: '#fff',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                }}
                aria-hidden="true"
              >
                लि
              </span>
              <span>LipiSetu</span>
            </div>
            <p className="ls-footer-desc">
              Smart Hindi Font Converter for bidirectional Mangal (Unicode) and Kruti Dev 010
              conversion. Runs 100% locally in your browser with offline support.
            </p>
            <div>
              <span className="badge badge-success">
                <ShieldCheck size={13} />
                100% Client-Side &amp; Private
              </span>
            </div>
          </div>

          <div className="ls-footer-col">
            <h3>Product</h3>
            <ul className="ls-footer-links">
              <li>
                <button type="button" className="ls-footer-link-btn" onClick={() => onNavigate('converter')}>
                  Hindi Converter
                </button>
              </li>
              <li>
                <button type="button" className="ls-footer-link-btn" onClick={() => onNavigate('features')}>
                  Features
                </button>
              </li>
              <li>
                <button type="button" className="ls-footer-link-btn" onClick={() => onNavigate('about')}>
                  About LipiSetu
                </button>
              </li>
            </ul>
          </div>

          <div className="ls-footer-col">
            <h3>Support &amp; Trust</h3>
            <ul className="ls-footer-links">
              <li>
                <button type="button" className="ls-footer-link-btn" onClick={() => onNavigate('help')}>
                  Help &amp; Shortcuts
                </button>
              </li>
              <li>
                <button type="button" className="ls-footer-link-btn" onClick={() => onNavigate('privacy')}>
                  Privacy Policy
                </button>
              </li>
              <li>
                <button type="button" className="ls-footer-link-btn" onClick={() => onNavigate('contact')}>
                  Contact
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="ls-footer-bottom">
          <span>&copy; {year} LipiSetu — Smart Hindi Font Converter. All rights reserved.</span>
          <span>Zero server uploads · Local conversion engine</span>
        </div>
      </div>
    </footer>
  );
}
