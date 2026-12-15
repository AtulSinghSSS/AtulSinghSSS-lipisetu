import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  FileText,
  History,
  Maximize2,
  Minimize2,
  Plus,
  Shield,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { CONVERSION_MODES } from '../../constants/conversion.js';
import { SAMPLE_TEXTS } from '../../constants/samples.js';
import './ConversionToolbar.css';

export function ConversionToolbar({
  mode,
  autoConvert,
  onToggleAutoConvert,
  protectionOptions,
  onUpdateProtectionOption,
  onAddProtectedTerm,
  onRemoveProtectedTerm,
  onLoadSample,
  onClearAll,
  historyCount,
  showHistory,
  onToggleHistory,
  isFullscreen,
  onToggleFullscreen,
  hasContent,
}) {
  const [samplesOpen, setSamplesOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [termDraft, setTermDraft] = useState('');
  const sampleRef = useRef(null);

  useEffect(() => {
    function handleOutside(e) {
      if (sampleRef.current && !sampleRef.current.contains(e.target)) {
        setSamplesOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleAddTerm = (e) => {
    e.preventDefault();
    if (onAddProtectedTerm(termDraft)) {
      setTermDraft('');
    }
  };

  const activeProtectionCount =
    [
      protectionOptions.protectEnglish,
      protectionOptions.protectNumbers,
      protectionOptions.protectUrls,
      protectionOptions.protectEmails,
      mode === CONVERSION_MODES.UNICODE_TO_KRUTI
        ? protectionOptions.protectSpecialChars
        : protectionOptions.protectSpecialCharsInKruti,
    ].filter(Boolean).length + (protectionOptions.protectedTerms?.length || 0);

  return (
    <div className="ls-toolbar-wrap">
      <div className="ls-toolbar">
        <div className="ls-toolbar-left">
          <label className="ls-toggle-pill" title="Convert automatically while typing">
            <input
              type="checkbox"
              checked={autoConvert}
              onChange={(e) => onToggleAutoConvert(e.target.checked)}
            />
            <span>Auto Convert</span>
          </label>

          <div className="ls-sample-dropdown" ref={sampleRef}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setSamplesOpen((prev) => !prev)}
              aria-expanded={samplesOpen}
            >
              <FileText size={14} />
              Sample Text
              <ChevronDown size={14} />
            </button>

            {samplesOpen && (
              <div className="ls-sample-menu" role="menu">
                {Object.values(SAMPLE_TEXTS).map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    className="ls-sample-item"
                    role="menuitem"
                    onClick={() => {
                      onLoadSample(sample);
                      setSamplesOpen(false);
                    }}
                  >
                    <span className="ls-sample-title">{sample.title}</span>
                    <span className="ls-sample-sub">
                      {sample.direction === CONVERSION_MODES.UNICODE_TO_KRUTI
                        ? 'Mangal → Kruti Dev'
                        : 'Kruti Dev → Mangal'}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            className={`btn btn-sm ${optionsOpen ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setOptionsOpen((prev) => !prev)}
            aria-expanded={optionsOpen}
          >
            <SlidersHorizontal size={14} />
            Mixed-Text Rules ({activeProtectionCount})
          </button>
        </div>

        <div className="ls-toolbar-right">
          <button
            type="button"
            className={`btn btn-sm ${showHistory ? 'btn-primary' : 'btn-secondary'}`}
            onClick={onToggleHistory}
          >
            <History size={14} />
            History ({historyCount})
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? 'Exit full screen editor' : 'Enter full screen editor'}
            title={isFullscreen ? 'Exit full screen (Esc)' : 'Full screen editor'}
          >
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            {isFullscreen ? 'Exit Full Screen' : 'Full Screen'}
          </button>

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClearAll}
            disabled={!hasContent}
          >
            <Trash2 size={14} />
            Clear All
          </button>
        </div>
      </div>

      {optionsOpen && (
        <div className="ls-options-drawer" aria-label="Mixed Content Protection Options">
          <div className="ls-options-grid">
            <label className="ls-check-label">
              <input
                type="checkbox"
                checked={protectionOptions.protectEnglish}
                onChange={(e) => onUpdateProtectionOption('protectEnglish', e.target.checked)}
              />
              <span>Preserve English words</span>
            </label>

            <label className="ls-check-label">
              <input
                type="checkbox"
                checked={protectionOptions.protectNumbers}
                onChange={(e) => onUpdateProtectionOption('protectNumbers', e.target.checked)}
              />
              <span>Preserve numbers (100.50, 2026)</span>
            </label>

            <label className="ls-check-label">
              <input
                type="checkbox"
                checked={protectionOptions.protectUrls}
                onChange={(e) => onUpdateProtectionOption('protectUrls', e.target.checked)}
              />
              <span>Preserve URLs</span>
            </label>

            <label className="ls-check-label">
              <input
                type="checkbox"
                checked={protectionOptions.protectEmails}
                onChange={(e) => onUpdateProtectionOption('protectEmails', e.target.checked)}
              />
              <span>Preserve emails</span>
            </label>

            {mode === CONVERSION_MODES.UNICODE_TO_KRUTI ? (
              <label className="ls-check-label">
                <input
                  type="checkbox"
                  checked={protectionOptions.protectSpecialChars}
                  onChange={(e) =>
                    onUpdateProtectionOption('protectSpecialChars', e.target.checked)
                  }
                />
                <span>Preserve symbols (@ # % $ ₹ &amp; * + - = ( ) ! ? / :)</span>
              </label>
            ) : (
              <>
                <label className="ls-check-label">
                  <input
                    type="checkbox"
                    checked={Boolean(protectionOptions.protectSpecialCharsInKruti)}
                    onChange={(e) =>
                      onUpdateProtectionOption('protectSpecialCharsInKruti', e.target.checked)
                    }
                  />
                  <span>Keep @ # % &amp; + / literal</span>
                </label>

                <div className="ls-visarga-group">
                  <label htmlFor="visarga-mode-select">% Handling:</label>
                  <select
                    id="visarga-mode-select"
                    className="ls-select"
                    value={protectionOptions.visargaMode || 'auto'}
                    onChange={(e) => onUpdateProtectionOption('visargaMode', e.target.value)}
                  >
                    <option value="auto">Auto (Smart Context)</option>
                    <option value="colon">Always Colon (:)</option>
                    <option value="visarga">Always Visarga (ः)</option>
                  </select>
                </div>
              </>
            )}
          </div>

          <div className="ls-manual-protect">
            <form className="ls-manual-row" onSubmit={handleAddTerm}>
              <Shield size={14} style={{ color: 'var(--accent-primary)' }} />
              <input
                type="text"
                className="ls-term-input"
                value={termDraft}
                onChange={(e) => setTermDraft(e.target.value)}
                placeholder="Add ambiguous word/phrase to keep unchanged..."
                aria-label="Manual protected term"
              />
              <button type="submit" className="btn btn-secondary btn-sm" disabled={!termDraft.trim()}>
                <Plus size={14} />
                Protect Term
              </button>
              <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                Tip: You can also highlight text in the input box and click &ldquo;Protect Selection&rdquo;.
              </span>
            </form>

            {protectionOptions.protectedTerms?.length > 0 && (
              <div className="ls-term-chips" aria-label="Manually protected terms">
                {protectionOptions.protectedTerms.map((term) => (
                  <span key={term} className="ls-term-chip">
                    {term}
                    <button
                      type="button"
                      onClick={() => onRemoveProtectedTerm(term)}
                      aria-label={`Remove ${term} from protected list`}
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
