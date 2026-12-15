import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Code2,
  Copy,
  Download,
  Edit3,
  Eye,
  FileText,
  FileType,
  Image as ImageIcon,
  Layers,
  Printer,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { CONVERSION_MODES, MODE_META } from '../../constants/conversion.js';
import { segmentKrutiSourceText } from '../../services/conversionService.js';
import {
  buildLayoutPreservedOutput,
  convertExtractedDocument,
  extractDocument,
} from '../../services/documentService.js';
import {
  copyConvertedSegments,
  downloadAsTxt,
  downloadBlob,
  downloadPdfFromCanvases,
  downloadPdfFromSegments,
  downloadPngFromCanvas,
  openPrintPdfView,
  stripExtension,
} from '../../utils/documentExport.js';
import { TextEditor } from '../TextEditor/TextEditor.jsx';
import './DocumentConverter.css';

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DocumentConverter({
  mode,
  onSelectMode,
  protectionOptions,
  onOpenInEditor,
  initialFile = null,
  onConsumeInitialFile,
}) {
  const fileInputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState({ percent: 0, message: '' });
  const [error, setError] = useState('');
  const [extractedDoc, setExtractedDoc] = useState(null);
  const [layoutResult, setLayoutResult] = useState(null);
  const [renderingLayout, setRenderingLayout] = useState(false);
  const [activePageIndex, setActivePageIndex] = useState(0);
  const [viewMode, setViewMode] = useState('visual'); // 'visual' | 'text'
  const [showRawKruti, setShowRawKruti] = useState(false);
  const [copied, setCopied] = useState(false);

  const isU2K = mode === CONVERSION_MODES.UNICODE_TO_KRUTI;
  const meta = MODE_META[mode];

  const convertedDoc = useMemo(() => {
    if (!extractedDoc) return null;
    return convertExtractedDocument(extractedDoc, mode, protectionOptions);
  }, [extractedDoc, mode, protectionOptions]);

  // Re-render exact layout-preserved pages / in-place .docx whenever file, mode, or protection rules change
  useEffect(() => {
    let cancelled = false;
    if (!extractedDoc) {
      setLayoutResult(null);
      return undefined;
    }

    if (extractedDoc.category === 'text') {
      setLayoutResult(null);
      return undefined;
    }

    setRenderingLayout(true);
    buildLayoutPreservedOutput(extractedDoc, mode, protectionOptions)
      .then((res) => {
        if (!cancelled) {
          setLayoutResult(res);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err?.message || 'Failed to render layout-preserved output.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setRenderingLayout(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [extractedDoc, mode, protectionOptions]);

  const handleFileSelected = async (file) => {
    if (!file) return;
    setError('');
    setLoading(true);
    setProgress({ percent: 5, message: `Opening ${file.name}...` });

    try {
      const doc = await extractDocument(file, {
        onProgress: (p) => setProgress(p),
      });

      if (!doc.combinedText) {
        setError(
          'No readable Hindi or English text was detected in this file. Try a clearer image or selectable-text PDF.'
        );
        setExtractedDoc(null);
      } else {
        setExtractedDoc(doc);
        setActivePageIndex(0);
        setViewMode(doc.category === 'pdf' || doc.category === 'image' ? 'visual' : 'text');

        // Auto-match conversion direction to the uploaded file's detected script
        if (
          doc.recommendedDirection &&
          doc.recommendedDirection !== mode &&
          (doc.hasKrutiPdfFont || doc.detectedType?.confidence >= 0.65)
        ) {
          onSelectMode(doc.recommendedDirection);
        }
      }
    } catch (err) {
      setError(err?.message || 'Could not process the uploaded file.');
      setExtractedDoc(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialFile) {
      handleFileSelected(initialFile);
      onConsumeInitialFile?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) handleFileSelected(file);
  };

  const handleClearFile = () => {
    setExtractedDoc(null);
    setLayoutResult(null);
    setError('');
    setProgress({ percent: 0, message: '' });
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const hasVisualPages = Boolean(
    layoutResult?.renderedPages?.some((p) => p.convertedDataUrl)
  );

  const activeVisualPage = useMemo(() => {
    if (!hasVisualPages) return null;
    const idx = activePageIndex < 0 ? 0 : activePageIndex;
    return layoutResult.renderedPages[idx] || layoutResult.renderedPages[0];
  }, [hasVisualPages, layoutResult, activePageIndex]);

  const activeTextPage = useMemo(() => {
    if (!convertedDoc) return null;
    if (activePageIndex === -1 || convertedDoc.pages.length === 1) {
      const mergedSegments = [];
      convertedDoc.pages.forEach((p, idx) => {
        if (idx > 0) {
          mergedSegments.push({ text: '\n\n', isProtected: true, category: 'break' });
        }
        mergedSegments.push(...p.segments);
      });
      return {
        inputText: convertedDoc.pages.map((p) => p.inputText).join('\n\n'),
        outputText: convertedDoc.combinedOutput,
        segments: mergedSegments,
        durationMs: convertedDoc.totalDurationMs,
      };
    }
    return convertedDoc.pages[activePageIndex] || convertedDoc.pages[0];
  }, [convertedDoc, activePageIndex]);

  const krutiSourceSegments = useMemo(() => {
    if (isU2K || showRawKruti || !activeTextPage?.inputText) return null;
    return segmentKrutiSourceText(activeTextPage.inputText, protectionOptions);
  }, [isU2K, showRawKruti, activeTextPage, protectionOptions]);

  const handleCopyAll = async () => {
    if (!convertedDoc?.combinedOutput) return;
    try {
      const allSegments = [];
      convertedDoc.pages.forEach((p, idx) => {
        if (idx > 0) allSegments.push({ text: '\n\n', isProtected: true });
        allSegments.push(...p.segments);
      });
      const ok = await copyConvertedSegments(convertedDoc.combinedOutput, allSegments, mode);
      if (!ok) throw new Error('Clipboard unavailable');
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError('Clipboard copy failed. Use a Download button instead.');
    }
  };

  const handleDownloadTxt = () => {
    if (!convertedDoc?.combinedOutput) return;
    const suffix = isU2K ? 'krutidev010' : 'mangal';
    downloadAsTxt(
      convertedDoc.combinedOutput,
      `${stripExtension(convertedDoc.fileName)}-${suffix}.txt`
    );
  };

  const handleDownloadDocx = async () => {
    if (!extractedDoc) return;
    const suffix = isU2K ? 'krutidev010' : 'mangal';
    if (layoutResult?.docxBlob) {
      downloadBlob(layoutResult.docxBlob, `${stripExtension(extractedDoc.fileName)}-${suffix}.docx`);
      return;
    }
    setExporting(true);
    try {
      const fresh = await buildLayoutPreservedOutput(extractedDoc, mode, protectionOptions);
      if (fresh?.docxBlob) {
        downloadBlob(fresh.docxBlob, `${stripExtension(extractedDoc.fileName)}-${suffix}.docx`);
      }
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!extractedDoc) return;
    setExporting(true);
    try {
      if (hasVisualPages && layoutResult?.renderedPages?.length) {
        await downloadPdfFromCanvases(
          layoutResult.renderedPages,
          extractedDoc.fileName,
          mode
        );
      } else if (convertedDoc?.pages?.length) {
        const allSegments = [];
        convertedDoc.pages.forEach((p, idx) => {
          if (idx > 0) allSegments.push({ text: '\n\n', isProtected: true });
          allSegments.push(...p.segments);
        });
        await downloadPdfFromSegments(allSegments, extractedDoc.fileName, mode);
      }
    } catch (err) {
      setError(err?.message || 'Failed to generate PDF.');
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadImage = () => {
    if (!activeVisualPage?.convertedCanvas) return;
    downloadPngFromCanvas(
      activeVisualPage.convertedCanvas,
      extractedDoc.fileName,
      mode
    );
  };

  const handlePrintPdf = () => {
    if (hasVisualPages) {
      openPrintPdfView(layoutResult.renderedPages, mode, extractedDoc.fileName);
      return;
    }
    if (convertedDoc?.pages) {
      const opened = openPrintPdfView(convertedDoc.pages, mode, extractedDoc.fileName);
      if (!opened) {
        setError('Pop-up blocked. Allow pop-ups for this site to print.');
      }
    }
  };

  const showMismatchSuggestion =
    extractedDoc &&
    extractedDoc.recommendedDirection &&
    extractedDoc.recommendedDirection !== mode &&
    (extractedDoc.hasKrutiPdfFont || extractedDoc.detectedType?.confidence >= 0.65);

  return (
    <div className="ls-doc-wrap">
      {/* UPLOAD DROPZONE */}
      <div
        className={`ls-dropzone ${dragging ? 'is-dragging' : ''}`}
        onClick={() => !loading && fileInputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !loading) {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        aria-label="Upload PDF, Word, Text, or Image file for full layout-preserved conversion"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.docx,.txt,.md,.csv,.png,.jpg,.jpeg,.webp,.bmp"
          style={{ display: 'none' }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFileSelected(file);
          }}
        />
        <div className="ls-dropzone-icon" aria-hidden="true">
          <Upload size={24} />
        </div>
        <h2 className="ls-dropzone-title">
          Upload a Page, PDF, Word (.docx), or Image to Convert
        </h2>
        <p className="ls-dropzone-sub">
          Preserves your page design, embedded images, tables, borders, and graphics in-place while
          converting only Hindi text between Mangal and Kruti Dev 010.
        </p>
        <div className="ls-file-types">
          <span className="badge">
            <FileText size={12} /> PDF (Preserves Graphics &amp; Layout)
          </span>
          <span className="badge">
            <FileType size={12} /> Word (.docx In-Place)
          </span>
          <span className="badge">
            <ImageIcon size={12} /> Image (Preserves Photos/Graphics)
          </span>
          <span className="badge">
            <FileText size={12} /> Text (.txt)
          </span>
        </div>
      </div>

      {/* PROGRESS BAR */}
      {loading && (
        <div className="card ls-progress-card" role="status" aria-live="polite">
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
            <strong>{progress.message || 'Processing file...'}</strong>
            <span>{progress.percent}%</span>
          </div>
          <div className="ls-progress-bar-track">
            <div className="ls-progress-bar-fill" style={{ width: `${progress.percent}%` }} />
          </div>
        </div>
      )}

      {/* ERROR BANNER */}
      {error && (
        <div className="ls-alert-banner ls-alert-danger" role="alert">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            <AlertCircle size={16} />
            {error}
          </span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setError('')}
            aria-label="Dismiss error"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* MISMATCH SUGGESTION */}
      {showMismatchSuggestion && (
        <div className="ls-alert-banner ls-alert-warning" role="status">
          <span>
            {extractedDoc.hasKrutiPdfFont
              ? 'This PDF embeds Kruti Dev 010 font.'
              : `Detected ${extractedDoc.detectedType.label} content in this file.`}{' '}
            Switch to <strong>{MODE_META[extractedDoc.recommendedDirection].label}</strong>?
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onSelectMode(extractedDoc.recommendedDirection)}
          >
            Switch Mode
            <ArrowRight size={14} />
          </button>
        </div>
      )}

      {/* EXTRACTED + CONVERTED RESULT */}
      {extractedDoc && convertedDoc && activeTextPage && (
        <>
          <div className="card ls-doc-summary">
            <div className="ls-doc-meta">
              <strong>{extractedDoc.fileName}</strong>
              <span className="badge">{formatBytes(extractedDoc.fileSize)}</span>
              <span className="badge badge-accent">
                {extractedDoc.pages.length}{' '}
                {extractedDoc.pages.length === 1 ? 'page' : 'pages'}
              </span>
              {extractedDoc.category === 'docx' && (
                <span className="badge badge-success">
                  In-Place .docx ({extractedDoc.docxMediaCount} images preserved)
                </span>
              )}
              {extractedDoc.usedOcr && <span className="badge badge-warning">OCR Layout</span>}
              {extractedDoc.hasKrutiPdfFont && (
                <span className="badge badge-accent">Kruti Dev PDF Font</span>
              )}
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={handleClearFile}
                title="Remove file"
              >
                <X size={14} />
                Remove
              </button>
            </div>

            <div className="ls-doc-export-bar">
              {(extractedDoc.category === 'docx' || extractedDoc.category === 'text') && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleDownloadPdf}
                  disabled={exporting || renderingLayout}
                  title="Download visual PDF (displays Hindi identically on Mac, Windows & Mobile)"
                >
                  <Download size={14} />
                  {exporting ? 'Building PDF...' : 'Download PDF (Visual Hindi)'}
                </button>
              )}

              {extractedDoc.category === 'docx' && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleDownloadDocx}
                  disabled={exporting || renderingLayout}
                  title="Download editable .docx (for Kruti Dev display in Word/Pages, install Font .ttf)"
                >
                  <FileType size={14} />
                  Download .docx
                </button>
              )}

              {hasVisualPages && extractedDoc.category === 'pdf' && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleDownloadPdf}
                  disabled={exporting || renderingLayout}
                >
                  <Download size={14} />
                  {exporting ? 'Building PDF...' : 'Download Converted .pdf'}
                </button>
              )}

              {hasVisualPages && extractedDoc.category === 'image' && (
                <>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={handleDownloadImage}
                    disabled={renderingLayout}
                  >
                    <Download size={14} />
                    Download Image (.png)
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={handleDownloadPdf}
                    disabled={exporting || renderingLayout}
                  >
                    <FileText size={14} />
                    Download .pdf
                  </button>
                </>
              )}

              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleDownloadTxt}
                title="Download raw Kruti Dev / Unicode plain text (.txt)"
              >
                <Download size={14} />
                Download .txt
              </button>

              <button type="button" className="btn btn-secondary btn-sm" onClick={handlePrintPdf}>
                <Printer size={14} />
                Save / Print PDF
              </button>

              {isU2K && (
                <a
                  href="/fonts/KrutiDev010.ttf"
                  download="KrutiDev010.ttf"
                  className="btn btn-ghost btn-sm"
                  title="Install Kruti Dev 010 font on your computer so .docx and .txt display as Hindi in Word/Pages/Notepad"
                >
                  <Download size={14} />
                  Font (.ttf)
                </a>
              )}

              <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopyAll}>
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? 'Copied' : 'Copy Text'}
              </button>

              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => onOpenInEditor(extractedDoc.combinedText)}
                title="Load extracted text into the main editor"
              >
                <Edit3 size={14} />
                Edit Text
              </button>
            </div>
          </div>

          <div className="ls-doc-subbar">
            {convertedDoc.pages.length > 1 ? (
              <div className="ls-page-tabs" role="tablist" aria-label="Document Pages">
                {viewMode === 'text' && (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activePageIndex === -1}
                    className={`ls-page-tab ${activePageIndex === -1 ? 'is-active' : ''}`}
                    onClick={() => setActivePageIndex(-1)}
                  >
                    All Pages ({convertedDoc.pages.length})
                  </button>
                )}
                {convertedDoc.pages.map((p, idx) => (
                  <button
                    key={p.pageNumber}
                    type="button"
                    role="tab"
                    aria-selected={activePageIndex === idx}
                    className={`ls-page-tab ${activePageIndex === idx ? 'is-active' : ''}`}
                    onClick={() => setActivePageIndex(idx)}
                  >
                    Page {p.pageNumber}
                  </button>
                ))}
              </div>
            ) : (
              <div />
            )}

            {hasVisualPages && (
              <div className="ls-page-tabs" role="tablist" aria-label="Document Preview Mode">
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'visual'}
                  className={`ls-page-tab ${viewMode === 'visual' ? 'is-active' : ''}`}
                  onClick={() => {
                    setViewMode('visual');
                    if (activePageIndex === -1) setActivePageIndex(0);
                  }}
                >
                  <Layers size={13} style={{ marginRight: 4, verticalAlign: 'text-bottom' }} />
                  Exact Page Design
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'text'}
                  className={`ls-page-tab ${viewMode === 'text' ? 'is-active' : ''}`}
                  onClick={() => setViewMode('text')}
                >
                  <FileText size={13} style={{ marginRight: 4, verticalAlign: 'text-bottom' }} />
                  Text View
                </button>
              </div>
            )}
          </div>

          {viewMode === 'visual' && activeVisualPage ? (
            <div className="ls-converter-grid">
              <div className="card ls-page-preview-card">
                <div className="ls-page-preview-header">
                  <span>Original Page {activeVisualPage.pageNumber}</span>
                  <span className="badge">{meta.sourceLabel}</span>
                </div>
                <div className="ls-page-preview-frame">
                  <img
                    src={activeVisualPage.originalDataUrl}
                    alt={`Original Page ${activeVisualPage.pageNumber}`}
                    className="ls-page-preview-img"
                  />
                </div>
              </div>

              <div className="card ls-page-preview-card">
                <div className="ls-page-preview-header">
                  <span>
                    Converted Page {activeVisualPage.pageNumber}{' '}
                    {renderingLayout ? '(Rendering...)' : ''}
                  </span>
                  <span className="badge badge-success">{meta.targetLabel}</span>
                </div>
                <div className="ls-page-preview-frame">
                  <img
                    src={activeVisualPage.convertedDataUrl}
                    alt={`Converted Page ${activeVisualPage.pageNumber}`}
                    className="ls-page-preview-img"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="ls-converter-grid">
              <TextEditor
                id="lipisetu-doc-source"
                label={`Extracted · ${meta.sourceLabel}`}
                badge={<span className="badge">{extractedDoc.category.toUpperCase()}</span>}
                value={activeTextPage.inputText}
                segments={krutiSourceSegments}
                readOnly
                fontClass={!isU2K && showRawKruti ? 'font-mono-code' : meta.sourceFontClass}
                headerActions={
                  !isU2K && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setShowRawKruti((prev) => !prev)}
                    >
                      {showRawKruti ? <Eye size={14} /> : <Code2 size={14} />}
                      {showRawKruti ? 'Visual' : 'Raw'}
                    </button>
                  )
                }
                footerRight={<span>Original document text</span>}
              />

              <TextEditor
                id="lipisetu-doc-output"
                label={`Converted · ${meta.targetLabel}`}
                badge={<span className="badge badge-success">{activeTextPage.durationMs} ms</span>}
                value={activeTextPage.outputText}
                segments={isU2K && !showRawKruti ? activeTextPage.segments : null}
                readOnly
                fontClass={isU2K && showRawKruti ? 'font-mono-code' : meta.targetFontClass}
                headerActions={
                  isU2K && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setShowRawKruti((prev) => !prev)}
                    >
                      {showRawKruti ? <Eye size={14} /> : <Code2 size={14} />}
                      {showRawKruti ? 'Kruti Font' : 'Raw Code'}
                    </button>
                  )
                }
                footerRight={
                  <span>
                    {extractedDoc.category === 'docx'
                      ? 'Download .docx for exact layout & images'
                      : isU2K
                      ? showRawKruti
                        ? 'Viewing Raw Kruti Code'
                        : 'Rendered in Kruti Dev 010'
                      : 'Rendered in Mangal / Unicode'}
                  </span>
                }
              />
            </div>
          )}

          <div className="ls-diagnostics-bar">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <ShieldCheck size={15} style={{ color: 'var(--success-text)' }} />
              <strong>{convertedDoc.totalProtected}</strong> mixed tokens protected ·{' '}
              {extractedDoc.category === 'docx'
                ? 'Word images, tables, borders & styles preserved in-place'
                : hasVisualPages
                ? 'Page graphics, images & layout preserved in-place'
                : 'Plain text converted'}
            </span>
            <span style={{ color: 'var(--text-muted)' }}>
              {isU2K
                ? 'Tip: For .txt or .docx on Mac/Windows without Kruti Dev installed, download Font (.ttf) or use PDF export.'
                : 'Processed locally in browser · Zero uploads'}
            </span>
          </div>
        </>
      )}
    </div>
  );
}
