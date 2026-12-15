import React, { useState } from 'react';
import { Menu, Moon, Sun, X } from 'lucide-react';
import './Header.css';

const NAV_ITEMS = [
  { id: 'home', label: 'Home' },
  { id: 'converter', label: 'Hindi Converter' },
  { id: 'features', label: 'Features' },
  { id: 'about', label: 'About' },
  { id: 'help', label: 'Help' },
];

export function Header({ activePage, onNavigate, theme, onToggleTheme }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNavClick = (id) => {
    setMobileOpen(false);
    onNavigate(id);
  };

  return (
    <header className="ls-header">
      <div className="container ls-header-inner">
        <button
          type="button"
          className="ls-brand"
          onClick={() => handleNavClick('home')}
          aria-label="LipiSetu Home"
        >
          <span className="ls-brand-mark" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path
                d="M4 17C4 11.5 8 6.5 12 6.5C16 6.5 20 11.5 20 17"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <path d="M3 18.5H21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <circle cx="12" cy="4.5" r="1.75" fill="currentColor" />
            </svg>
          </span>
          <span className="ls-brand-text">
            <span className="ls-brand-name">LipiSetu</span>
            <span className="ls-brand-tagline">Smart Hindi Font Converter</span>
          </span>
        </button>

        <nav className="ls-nav-desktop" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`ls-nav-link ${activePage === item.id ? 'is-active' : ''}`}
              onClick={() => handleNavClick(item.id)}
              aria-current={activePage === item.id ? 'page' : undefined}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="ls-header-actions">
          <button
            type="button"
            className="ls-theme-btn"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
            title={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
          >
            {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
          </button>

          <button
            type="button"
            className="ls-theme-btn ls-mobile-toggle"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav className="ls-nav-mobile" aria-label="Mobile Navigation">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`ls-nav-link ${activePage === item.id ? 'is-active' : ''}`}
              onClick={() => handleNavClick(item.id)}
              aria-current={activePage === item.id ? 'page' : undefined}
            >
              {item.label}
            </button>
          ))}
        </nav>
      )}
    </header>
  );
}
