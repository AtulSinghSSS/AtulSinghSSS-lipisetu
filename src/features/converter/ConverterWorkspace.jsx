import React, { Suspense, lazy, useCallback, useRef, useState } from 'react';
import { FileUp, Languages, Upload } from 'lucide-react';
import { ConversionHistory } from '../../components/ConversionHistory/ConversionHistory.jsx';
import { ConversionToolbar } from '../../components/ConversionToolbar/ConversionToolbar.jsx';
import { ConverterPanel } from '../../components/ConverterPanel/ConverterPanel.jsx';
import { DirectionSwitch } from '../../components/DirectionSwitch/DirectionSwitch.jsx';
import { useConversionHistory } from '../../hooks/useConversionHistory.js';
import { useConverter } from '../../hooks/useConverter.js';
import { useKeyboardShortcuts } from '../../hooks/useKeyboardShortcuts.js';
import './ConverterWorkspace.css';

const DocumentConverter = lazy(() =>
  import('../../components/DocumentConverter/DocumentConverter.jsx').then((m) => ({
    default: m.DocumentConverter,
  }))
);

export function ConverterWorkspace() {
  const [workspaceTab, setWorkspaceTab] = useState('editor'); // 'editor' | 'document'
  const [pendingFile, setPendingFile] = useState(null);
  const [bannerDragging, setBannerDragging] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const quickFileInputRef = useRef(null);

  const { history, addHistoryEntry, removeHistoryEntry, clearHistory } =
    useConversionHistory();

  const {
    mode,
    setMode,
    inputText,
    setInputText,
    outputText,
    autoConvert,
    setAutoConvert,
    protectionOptions,
    updateProtectionOption,
    addProtectedTerm,
    removeProtectedTerm,
    report,
    detectedInput,
    conversionError,
    isFullscreen,
    setIsFullscreen,
    showRawKruti,
    setShowRawKruti,
    convertNow,
    swapDirection,
    clearAll,
    restoreHistoryItem,
  } = useConverter({ onSaveHistory: addHistoryEntry });

  const handleLoadSample = useCallback(
    (sample) => {
      if (!sample) return;
      setMode(sample.direction);
      setInputText(sample.text);
      setWorkspaceTab('editor');
    },
    [setMode, setInputText]
  );

  const handleCopyShortcut = useCallback(async () => {
    if (!outputText || !navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(outputText);
    } catch {
      // Ignore clipboard failures on shortcut
    }
  }, [outputText]);

  const handleExitFullscreen = useCallback(() => {
    setIsFullscreen(false);
  }, [setIsFullscreen]);

  const handleOpenExtractedInEditor = useCallback(
    (extractedText) => {
      setInputText(extractedText || '');
      setWorkspaceTab('editor');
    },
    [setInputText]
  );

  const handleQuickFileUpload = useCallback((file) => {
    if (!file) return;
    setPendingFile(file);
    setWorkspaceTab('document');
  }, []);

  useKeyboardShortcuts({
    onConvert: convertNow,
    onSwap: swapDirection,
    onCopyOutput: handleCopyShortcut,
    onExitFullscreen: isFullscreen ? handleExitFullscreen : null,
  });

  const content = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
      {/* LARGE WORKSPACE MODE CARDS */}
      <div
        className="ls-workspace-switcher"
        role="tablist"
        aria-label="Hindi Converter Mode"
      >
        <button
          type="button"
          role="tab"
          aria-selected={workspaceTab === 'editor'}
          className={`ls-workspace-card-btn ${workspaceTab === 'editor' ? 'is-active' : ''}`}
          onClick={() => setWorkspaceTab('editor')}
        >
          <span className="ls-workspace-card-icon" aria-hidden="true">
            <Languages size={21} />
          </span>
          <span>
            <span className="ls-workspace-card-title">
              Mangal ↔ Kruti Dev Converter
            </span>
            <span className="ls-workspace-card-sub">
              Instant live Hindi font conversion with English &amp; number protection
            </span>
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={workspaceTab === 'document'}
          className={`ls-workspace-card-btn ${workspaceTab === 'document' ? 'is-active' : ''}`}
          onClick={() => setWorkspaceTab('document')}
        >
          <span className="ls-workspace-card-icon" aria-hidden="true">
            <FileUp size={21} />
          </span>
          <span>
            <span className="ls-workspace-card-title">
              Upload Page, PDF, Word (.docx) or Image
            </span>
            <span className="ls-workspace-card-sub">
              Convert full files while preserving page design, photos &amp; tables
            </span>
          </span>
        </button>
      </div>

      <DirectionSwitch
        mode={mode}
        onSelectMode={setMode}
        onSwapDirection={swapDirection}
        onConvert={convertNow}
        hasInput={Boolean(inputText.trim())}
        showConvertButton={workspaceTab === 'editor'}
      />

      {workspaceTab === 'document' ? (
        <Suspense
          fallback={
            <div className="card" style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
              Loading PDF, Word &amp; Image converter...
            </div>
          }
        >
          <DocumentConverter
            mode={mode}
            onSelectMode={setMode}
            protectionOptions={protectionOptions}
            onOpenInEditor={handleOpenExtractedInEditor}
            initialFile={pendingFile}
            onConsumeInitialFile={() => setPendingFile(null)}
          />
        </Suspense>
      ) : (
        <>
          <ConversionToolbar
            mode={mode}
            autoConvert={autoConvert}
            onToggleAutoConvert={setAutoConvert}
            protectionOptions={protectionOptions}
            onUpdateProtectionOption={updateProtectionOption}
            onAddProtectedTerm={addProtectedTerm}
            onRemoveProtectedTerm={removeProtectedTerm}
            onLoadSample={handleLoadSample}
            onClearAll={clearAll}
            historyCount={history.length}
            showHistory={showHistory}
            onToggleHistory={() => setShowHistory((prev) => !prev)}
            isFullscreen={isFullscreen}
            onToggleFullscreen={() => setIsFullscreen((prev) => !prev)}
            hasContent={Boolean(inputText || outputText)}
          />

          {showHistory && (
            <ConversionHistory
              history={history}
              onRestore={(item) => {
                restoreHistoryItem(item);
                setShowHistory(false);
              }}
              onDelete={removeHistoryEntry}
              onClearAll={clearHistory}
              onClose={() => setShowHistory(false)}
            />
          )}

          <ConverterPanel
            mode={mode}
            inputText={inputText}
            onInputChange={setInputText}
            outputText={outputText}
            onSelectMode={setMode}
            onAddProtectedTerm={addProtectedTerm}
            protectionOptions={protectionOptions}
            detectedInput={detectedInput}
            report={report}
            conversionError={conversionError}
            showRawKruti={showRawKruti}
            onToggleRawKruti={() => setShowRawKruti((prev) => !prev)}
            isFullscreen={isFullscreen}
          />

          {/* PROMINENT DIRECT FILE UPLOAD STRIP */}
          <div
            className={`ls-quick-upload-banner ${bannerDragging ? 'is-dragging' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setBannerDragging(true);
            }}
            onDragLeave={() => setBannerDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setBannerDragging(false);
              const file = e.dataTransfer?.files?.[0];
              if (file) handleQuickFileUpload(file);
            }}
          >
            <input
              ref={quickFileInputRef}
              type="file"
              accept=".pdf,.docx,.txt,.md,.csv,.png,.jpg,.jpeg,.webp,.bmp"
              style={{ display: 'none' }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleQuickFileUpload(file);
              }}
            />
            <div className="ls-quick-upload-info">
              <span className="ls-quick-upload-icon" aria-hidden="true">
                <Upload size={18} />
              </span>
              <div>
                <strong style={{ fontSize: '0.92rem', display: 'block' }}>
                  Convert a Full PDF, Word (.docx), Page or Image File
                </strong>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  Drag &amp; drop a file here or upload directly — keeps your original layout,
                  images, logos, and tables intact.
                </span>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => quickFileInputRef.current?.click()}
            >
              <FileUp size={16} />
              Upload PDF / Word / Image
            </button>
          </div>
        </>
      )}
    </div>
  );

  if (isFullscreen) {
    return (
      <div className="ls-fullscreen-overlay" role="dialog" aria-label="Full screen converter">
        <div className="container" style={{ maxWidth: '1400px' }}>
          {content}
        </div>
      </div>
    );
  }

  return content;
}
