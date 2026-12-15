import React from 'react';
import { History, RotateCcw, Trash2, X } from 'lucide-react';
import { CONVERSION_MODES } from '../../constants/conversion.js';
import { formatRelativeTime } from '../../utils/textStats.js';
import './ConversionHistory.css';

export function ConversionHistory({
  history,
  onRestore,
  onDelete,
  onClearAll,
  onClose,
}) {
  return (
    <section className="card ls-history-panel" aria-label="Local Conversion History">
      <div className="ls-history-header">
        <h3 className="ls-history-title">
          <History size={16} style={{ color: 'var(--accent-primary)' }} />
          Conversion History ({history.length})
        </h3>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          {history.length > 0 && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onClearAll}
              style={{ color: 'var(--danger-text)' }}
            >
              <Trash2 size={14} />
              Clear History
            </button>
          )}
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            aria-label="Close history panel"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      {history.length === 0 ? (
        <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>
          No saved conversions yet. Click <strong>Convert</strong> (or press{' '}
          <code>Ctrl/Cmd + Enter</code>) to save a snapshot locally in your browser.
        </p>
      ) : (
        <div className="ls-history-list">
          {history.map((item) => {
            const isU2K = item.mode === CONVERSION_MODES.UNICODE_TO_KRUTI;
            return (
              <article key={item.id} className="ls-history-item">
                <div className="ls-history-meta">
                  <span className="badge badge-accent">
                    {isU2K ? 'Mangal → Kruti' : 'Kruti → Mangal'}
                  </span>
                  <span>{formatRelativeTime(item.timestamp)}</span>
                </div>
                <p className="ls-history-preview">{item.input}</p>
                <div className="ls-history-actions">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onRestore(item)}
                  >
                    <RotateCcw size={13} />
                    Restore
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => onDelete(item.id)}
                    aria-label="Delete history item"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
