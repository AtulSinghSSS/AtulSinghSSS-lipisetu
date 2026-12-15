import React from 'react';
import { ArrowLeftRight, ArrowRight } from 'lucide-react';
import { CONVERSION_MODES } from '../../constants/conversion.js';
import './DirectionSwitch.css';

export function DirectionSwitch({
  mode,
  onSelectMode,
  onSwapDirection,
  onConvert,
  hasInput,
  showConvertButton = true,
}) {
  const isU2K = mode === CONVERSION_MODES.UNICODE_TO_KRUTI;

  // Keep the active source conversion mode on the left side (aligned with the Left Input Panel)
  const leftMode = isU2K
    ? { id: CONVERSION_MODES.UNICODE_TO_KRUTI, label: 'Mangal to Kruti Dev' }
    : { id: CONVERSION_MODES.KRUTI_TO_UNICODE, label: 'Kruti Dev to Mangal' };

  const rightMode = isU2K
    ? { id: CONVERSION_MODES.KRUTI_TO_UNICODE, label: 'Kruti Dev to Mangal' }
    : { id: CONVERSION_MODES.UNICODE_TO_KRUTI, label: 'Mangal to Kruti Dev' };

  return (
    <div className="ls-direction-bar" role="region" aria-label="Conversion Direction Controls">
      <div className="ls-mode-group">
        <button
          type="button"
          className="ls-mode-btn is-active"
          onClick={() => onSelectMode(leftMode.id)}
          aria-pressed={true}
        >
          {leftMode.label}
        </button>

        <button
          type="button"
          className={`ls-swap-btn ${!isU2K ? 'is-swapped' : ''}`}
          onClick={onSwapDirection}
          aria-label="Swap conversion direction"
          title="Swap conversion direction (Ctrl/Cmd + Shift + S)"
        >
          <ArrowLeftRight size={17} />
        </button>

        <button
          type="button"
          className="ls-mode-btn"
          onClick={() => onSelectMode(rightMode.id)}
          aria-pressed={false}
        >
          {rightMode.label}
        </button>
      </div>

      {showConvertButton && (
        <div className="ls-convert-actions">
          <button
            type="button"
            className="btn btn-primary ls-convert-cta"
            onClick={onConvert}
            disabled={!hasInput}
            title="Convert text now and save to history (Ctrl/Cmd + Enter)"
          >
            Convert
            <ArrowRight size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
