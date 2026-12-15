import React, { useCallback, useLayoutEffect, useRef } from 'react';
import { getTextStats } from '../../utils/textStats.js';
import './TextEditor.css';

function extractPlainTextFromElement(el) {
  if (!el) return '';
  const chunks = [];
  const walk = (node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      chunks.push(node.nodeValue || '');
    } else if (node.nodeName === 'BR') {
      chunks.push('\n');
    } else {
      const isBlock = node !== el && (node.nodeName === 'DIV' || node.nodeName === 'P');
      if (isBlock && chunks.length > 0 && !chunks[chunks.length - 1].endsWith('\n')) {
        chunks.push('\n');
      }
      for (const child of node.childNodes) {
        walk(child);
      }
    }
  };
  walk(el);
  return chunks.join('');
}

function getSelectionOffsets(root) {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return null;
  const range = sel.getRangeAt(0);
  if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) {
    return null;
  }

  let start = 0;
  let end = 0;
  let foundStart = false;
  let foundEnd = false;
  let offset = 0;

  const walk = (node) => {
    if (foundStart && foundEnd) return;
    if (node.nodeType === Node.TEXT_NODE) {
      const len = (node.nodeValue || '').length;
      if (!foundStart && node === range.startContainer) {
        start = offset + range.startOffset;
        foundStart = true;
      }
      if (!foundEnd && node === range.endContainer) {
        end = offset + range.endOffset;
        foundEnd = true;
      }
      offset += len;
    } else if (node.nodeName === 'BR') {
      offset += 1;
    } else {
      for (const child of node.childNodes) {
        walk(child);
      }
    }
  };

  walk(root);
  return foundStart && foundEnd ? { start, end } : null;
}

function restoreCaretOffset(root, targetOffset) {
  const sel = window.getSelection();
  if (!sel || targetOffset === null || targetOffset === undefined) return;

  let remaining = Math.max(0, targetOffset);
  const range = document.createRange();
  let placed = false;

  const walk = (node) => {
    if (placed) return;
    if (node.nodeType === Node.TEXT_NODE) {
      const len = (node.nodeValue || '').length;
      if (remaining <= len) {
        range.setStart(node, remaining);
        range.collapse(true);
        placed = true;
        return;
      }
      remaining -= len;
    } else if (node.nodeName === 'BR') {
      if (remaining <= 1) {
        range.setStartAfter(node);
        range.collapse(true);
        placed = true;
        return;
      }
      remaining -= 1;
    } else {
      for (const child of node.childNodes) {
        walk(child);
        if (placed) return;
      }
    }
  };

  walk(root);
  if (!placed) {
    range.selectNodeContents(root);
    range.collapse(false);
  }
  sel.removeAllRanges();
  sel.addRange(range);
}

export function TextEditor({
  id,
  label,
  badge,
  value,
  segments = null,
  editableSegments = null,
  onChange,
  onSelect,
  onSelectionText,
  textareaRef,
  placeholder,
  readOnly = false,
  fontClass = 'font-unicode',
  headerActions,
  footerRight,
  isFullscreen = false,
}) {
  const stats = getTextStats(value);
  const editableRef = useRef(null);
  const pendingCaretRef = useRef(null);

  const useReadOnlySegmented = readOnly && Array.isArray(segments);
  const useEditableSegmented = !readOnly && Array.isArray(editableSegments);

  const syncEditableRef = useCallback(
    (node) => {
      editableRef.current = node;
      if (textareaRef) {
        textareaRef.current = node;
      }
    },
    [textareaRef]
  );

  useLayoutEffect(() => {
    if (!useEditableSegmented || !editableRef.current) return;
    if (pendingCaretRef.current !== null && document.activeElement === editableRef.current) {
      restoreCaretOffset(editableRef.current, pendingCaretRef.current);
      pendingCaretRef.current = null;
    }
  }, [value, editableSegments, useEditableSegmented]);

  const handleEditableInput = (e) => {
    const el = e.currentTarget;
    const offsets = getSelectionOffsets(el);
    pendingCaretRef.current = offsets ? offsets.end : null;
    const plain = extractPlainTextFromElement(el);
    onChange?.(plain);
  };

  const handleEditablePaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData?.getData('text/plain') || '';
    const el = e.currentTarget;
    const currentText = value || '';
    const offsets = getSelectionOffsets(el);

    if (offsets) {
      const nextText =
        currentText.slice(0, offsets.start) + pasted + currentText.slice(offsets.end);
      pendingCaretRef.current = offsets.start + pasted.length;
      onChange?.(nextText);
    } else {
      pendingCaretRef.current = currentText.length + pasted.length;
      onChange?.(currentText + pasted);
    }
  };

  const handleEditableKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const el = e.currentTarget;
      const currentText = value || '';
      const offsets = getSelectionOffsets(el);
      if (offsets) {
        const nextText =
          currentText.slice(0, offsets.start) + '\n' + currentText.slice(offsets.end);
        pendingCaretRef.current = offsets.start + 1;
        onChange?.(nextText);
      } else {
        pendingCaretRef.current = currentText.length + 1;
        onChange?.(currentText + '\n');
      }
    }
  };

  const handleEditableSelect = () => {
    if (useEditableSegmented && editableRef.current && onSelectionText) {
      const offsets = getSelectionOffsets(editableRef.current);
      if (offsets && offsets.end > offsets.start) {
        onSelectionText((value || '').slice(offsets.start, offsets.end).trim());
      } else {
        onSelectionText('');
      }
    } else {
      onSelect?.();
    }
  };

  const handleRichOutputCopy = (e) => {
    if (!useReadOnlySegmented || !e.clipboardData) return;
    const sel = window.getSelection();
    const selected = sel ? sel.toString() : '';
    if (!selected) return;

    e.preventDefault();
    e.clipboardData.setData('text/plain', selected);
    const escaped = selected
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\n/g, '<br/>');
    e.clipboardData.setData(
      'text/html',
      `<span style="font-family:'Kruti Dev 010','KrutiDev010',sans-serif;font-size:14pt;">${escaped}</span>`
    );
  };

  return (
    <div className="ls-editor-card">
      <div className="ls-editor-header">
        <div className="ls-editor-title-wrap">
          <h2 id={`${id}-heading`} className="ls-editor-title">
            {label}
          </h2>
          {badge}
        </div>
        <div className="ls-editor-actions">{headerActions}</div>
      </div>

      {useReadOnlySegmented ? (
        <div
          id={id}
          role="textbox"
          aria-readonly="true"
          aria-multiline="true"
          aria-label={label}
          tabIndex={0}
          className="ls-editor-rich-output"
          style={isFullscreen ? { minHeight: '52vh', maxHeight: '65vh' } : undefined}
          onCopy={handleRichOutputCopy}
        >
          {value ? (
            segments.map((seg, idx) => (
              <span
                key={`${idx}-${seg.category}`}
                className={seg.isProtected ? 'font-latin-safe' : fontClass}
              >
                {seg.text}
              </span>
            ))
          ) : (
            <span className="ls-editor-rich-placeholder">{placeholder}</span>
          )}
        </div>
      ) : useEditableSegmented ? (
        <div
          id={id}
          ref={syncEditableRef}
          role="textbox"
          aria-multiline="true"
          aria-label={label}
          contentEditable
          suppressContentEditableWarning
          spellCheck={false}
          data-placeholder={placeholder}
          className="ls-editor-rich-output ls-editor-rich-editable"
          style={isFullscreen ? { minHeight: '52vh', maxHeight: '65vh' } : undefined}
          onInput={handleEditableInput}
          onPaste={handleEditablePaste}
          onKeyDown={handleEditableKeyDown}
          onMouseUp={handleEditableSelect}
          onKeyUp={handleEditableSelect}
        >
          {value
            ? editableSegments.map((seg, idx) => (
                <span
                  key={`${idx}-${seg.category}-${seg.text.length}`}
                  className={seg.isProtected ? 'font-latin-safe' : fontClass}
                >
                  {seg.text}
                </span>
              ))
            : null}
        </div>
      ) : (
        <textarea
          id={id}
          ref={textareaRef}
          className={`ls-editor-textarea ${fontClass}`}
          style={isFullscreen ? { minHeight: '52vh' } : undefined}
          value={value}
          onChange={onChange ? (e) => onChange(e.target.value) : undefined}
          onSelect={onSelect}
          onKeyUp={onSelect}
          onMouseUp={onSelect}
          placeholder={placeholder}
          readOnly={readOnly}
          spellCheck={false}
          aria-label={label}
        />
      )}

      <div className="ls-editor-footer">
        <div className="ls-editor-stats">
          <span className="ls-stat-item">
            <strong>{stats.characters.toLocaleString()}</strong> chars
          </span>
          <span className="ls-stat-item">
            <strong>{stats.words.toLocaleString()}</strong> words
          </span>
          <span className="ls-stat-item">
            <strong>{stats.lines.toLocaleString()}</strong> lines
          </span>
        </div>
        {footerRight && <div>{footerRight}</div>}
      </div>
    </div>
  );
}
