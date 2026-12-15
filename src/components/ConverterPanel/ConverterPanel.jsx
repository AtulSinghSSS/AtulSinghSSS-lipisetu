import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  ClipboardPaste,
  Code2,
  Copy,
  Download,
  Eye,
  Lock,
  ShieldCheck,
  X,
} from 'lucide-react';
import { CONVERSION_MODES, MODE_META } from '../../constants/conversion.js';
import { segmentKrutiSourceText } from '../../services/conversionService.js';
import { copyConvertedSegments, downloadPdfFromSegments } from '../../utils/documentExport.js';
import { downloadTextFile } from '../../utils/textStats.js';
import { TextEditor } from '../TextEditor/TextEditor.jsx';
import './ConverterPanel.css';

export function ConverterPanel({
  mode,
  inputText,
  onInputChange,
  outputText,
  onSelectMode,
  onAddProtectedTerm,
  protectionOptions,
  detectedInput,
  report,
  conversionError,
  showRawKruti,
  onToggleRawKruti,
  isFullscreen,
  onCopySuccess,
}) {
  const inputRef = useRef(null);
  const [selectedText, setSelectedText] = useState('');
  const [copied, setCopied] = useState(false);
  const [clipboardFeedback, setClipboardFeedback] = useState('');

  const meta = MODE_META[mode];
  const isU2K = mode === CONVERSION_MODES.UNICODE_TO_KRUTI;

  const sourceFontClass =
    !isU2K && showRawKruti ? 'font-mono-code' : meta.sourceFontClass;
  const targetFontClass =
    isU2K && showRawKruti ? 'font-mono-code' : meta.targetFontClass;

  const krutiEditableSegments = useMemo(() => {
    if (isU2K || showRawKruti) return null;
    return segmentKrutiSourceText(inputText, protectionOptions);
  }, [isU2K, showRawKruti, inputText, protectionOptions]);

  const handleSelectionChange = useCallback(() => {
    const el = inputRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    if (typeof start === 'number' && typeof end === 'number' && end > start) {
      setSelectedText(el.value.slice(start, end).trim());
    } else {
      setSelectedText('');
    }
  }, []);

  const handleProtectSelection = () => {
    if (!selectedText) return;
    onAddProtectedTerm(selectedText);
    setSelectedText('');
  };

  const handlePaste = async () => {
    setClipboardFeedback('');
    try {
      if (!navigator.clipboard || !navigator.clipboard.readText) {
        setClipboardFeedback('Clipboard read unavailable here. Press Ctrl/Cmd + V inside the input box.');
        inputRef.current?.focus();
        return;
      }
      const clipText = await navigator.clipboard.readText();
      if (clipText) {
        onInputChange(clipText);
      } else {
        setClipboardFeedback('Clipboard is empty.');
      }
    } catch {
      setClipboardFeedback('Clipboard permission denied. Press Ctrl/Cmd + V inside the input box.');
      inputRef.current?.focus();
    }
  };

  const handleCopy = async () => {
    if (!outputText) return;
    try {
      const ok = await copyConvertedSegments(outputText, report?.segments, mode);
      if (!ok) throw new Error('Clipboard unavailable');
      setCopied(true);
      if (onCopySuccess) onCopySuccess();
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setClipboardFeedback('Copy blocked by browser. Select output text and press Ctrl/Cmd + C.');
    }
  };

  const handleDownload = () => {
    if (!outputText) return;
    const suffix = isU2K ? 'krutidev010' : 'mangal-unicode';
    downloadTextFile(outputText, `lipisetu-${suffix}.txt`);
  };

  const handleDownloadPdf = async () => {
    if (!outputText) return;
    const segs =
      report?.segments && report.segments.length > 0
        ? report.segments
        : [{ text: outputText, isProtected: false }];
    await downloadPdfFromSegments(segs, 'lipisetu-converted', mode);
  };

  const showMismatchSuggestion =
    inputText.trim().length > 0 &&
    detectedInput?.recommendedDirection &&
    detectedInput.recommendedDirection !== mode &&
    detectedInput.confidence >= 0.65;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
      {conversionError && (
        <div className="ls-alert-banner ls-alert-danger" role="alert">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            <AlertCircle size={16} />
            <strong>Conversion Error:</strong> {conversionError}
          </span>
        </div>
      )}

      {clipboardFeedback && (
        <div className="ls-alert-banner ls-alert-warning" role="status">
          <span>{clipboardFeedback}</span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setClipboardFeedback('')}
            aria-label="Dismiss message"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {showMismatchSuggestion && (
        <div className="ls-alert-banner ls-alert-warning" role="status">
          <span>
            Detected <strong>{detectedInput.label}</strong> input. Would you like to switch to{' '}
            <strong>{MODE_META[detectedInput.recommendedDirection].label}</strong>?
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onSelectMode(detectedInput.recommendedDirection)}
          >
            Switch Mode
            <ArrowRight size={14} />
          </button>
        </div>
      )}

      <div className="ls-converter-grid">
        {/* LEFT PANEL — INPUT */}
        <TextEditor
          id="lipisetu-input-editor"
          label={`Input · ${meta.sourceLabel}`}
          badge={
            inputText.trim() ? (
              <span className="badge badge-accent">{detectedInput.label}</span>
            ) : (
              <span className="badge">{isU2K ? 'Unicode' : 'Kruti Dev 010'}</span>
            )
          }
          value={inputText}
          editableSegments={krutiEditableSegments}
          onChange={onInputChange}
          onSelect={handleSelectionChange}
          onSelectionText={setSelectedText}
          textareaRef={inputRef}
          placeholder={meta.placeholder}
          fontClass={sourceFontClass}
          isFullscreen={isFullscreen}
          headerActions={
            <>
              {selectedText && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleProtectSelection}
                  title="Keep selected text unchanged during conversion"
                >
                  <Lock size={13} />
                  Protect Selection
                </button>
              )}

              {!isU2K && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={onToggleRawKruti}
                  title="Toggle between Kruti Dev 010 font rendering and raw ASCII codes"
                >
                  {showRawKruti ? <Eye size={14} /> : <Code2 size={14} />}
                  {showRawKruti ? 'Visual' : 'Raw'}
                </button>
              )}

              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handlePaste}
                title="Paste text from clipboard"
              >
                <ClipboardPaste size={14} />
                Paste
              </button>

              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => onInputChange('')}
                disabled={!inputText}
                title="Clear input text"
              >
                <X size={14} />
                Clear
              </button>
            </>
          }
          footerRight={
            <span>{isU2K ? 'Unicode Input' : showRawKruti ? 'Raw Encoding' : 'Kruti Dev 010 Font'}</span>
          }
        />

        {/* RIGHT PANEL — CONVERTED OUTPUT */}
        <TextEditor
          id="lipisetu-output-editor"
          label={`Converted · ${meta.targetLabel}`}
          badge={
            outputText ? (
              <span className="badge badge-success">
                {report?.durationMs !== undefined ? `${report.durationMs} ms` : 'Ready'}
              </span>
            ) : (
              <span className="badge">{isU2K ? 'Kruti Dev 010' : 'Unicode'}</span>
            )
          }
          value={outputText}
          segments={isU2K && !showRawKruti ? report?.segments || [] : null}
          readOnly
          placeholder={
            isU2K
              ? 'यहाँ रूपांतरित कृति देव 010 टेक्स्ट दिखाई देगा...'
              : 'यहाँ रूपांतरित मंगल / यूनिकोड हिंदी टेक्स्ट दिखाई देगा...'
          }
          fontClass={targetFontClass}
          isFullscreen={isFullscreen}
          headerActions={
            <>
              {isU2K && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={onToggleRawKruti}
                  title="Toggle between Kruti Dev 010 font display and raw Kruti Dev ASCII codes"
                >
                  {showRawKruti ? <Eye size={14} /> : <Code2 size={14} />}
                  {showRawKruti ? 'Kruti Font' : 'Raw Code'}
                </button>
              )}

              <button
                type="button"
                className={`btn btn-sm ${copied ? 'btn-primary' : 'btn-secondary'}`}
                onClick={handleCopy}
                disabled={!outputText}
                title="Copy converted output (Ctrl/Cmd + Shift + C)"
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? 'Copied' : 'Copy'}
              </button>

              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleDownloadPdf}
                disabled={!outputText}
                title="Download visual PDF (displays Hindi identically on all devices)"
              >
                <Download size={14} />
                Download PDF
              </button>

              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleDownload}
                disabled={!outputText}
                title="Download raw encoded text as .txt"
              >
                <Download size={14} />
                .txt
              </button>
            </>
          }
          footerRight={
            <span>
              {isU2K
                ? showRawKruti
                  ? 'Viewing Raw Kruti Code'
                  : 'Rendered in Kruti Dev 010'
                : 'Rendered in Mangal / Unicode'}
            </span>
          }
        />
      </div>

      {/* CONVERSION DIAGNOSTICS BAR */}
      {report && outputText && (
        <div className="ls-diagnostics-bar" aria-label="Conversion Accuracy and Protection Report">
          <div className="ls-diag-group">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <ShieldCheck size={15} style={{ color: 'var(--success-text)' }} />
              <strong>{report.protectedCount}</strong> mixed tokens protected
            </span>

            {report.keptEnglish?.length > 0 && (
              <span>
                <strong>{report.keptEnglish.length}</strong> English term
                {report.keptEnglish.length > 1 ? 's' : ''} preserved
              </span>
            )}

            {report.unknown?.length > 0 && (
              <span className="ls-unknown-list">
                <span>Unmapped chars:</span>
                {report.unknown.slice(0, 10).map((ch) => (
                  <code key={ch} className="ls-unknown-char">
                    {ch}
                  </code>
                ))}
                {report.unknown.length > 10 && <span>+{report.unknown.length - 10} more</span>}
              </span>
            )}
          </div>

          <span style={{ color: 'var(--text-muted)' }}>
            {isU2K ? (
              <>
                Kruti Dev `.txt`/clipboard needs{' '}
                <a
                  href="/fonts/KrutiDev010.ttf"
                  download="KrutiDev010.ttf"
                  style={{ color: 'var(--accent-primary)', textDecoration: 'underline' }}
                >
                  Kruti Dev 010 font (.ttf)
                </a>{' '}
                installed in Word/OS to display as Hindi.
              </>
            ) : (
              'Processed locally in browser · No data sent to any server'
            )}
          </span>
        </div>
      )}
    </div>
  );
}
