import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AUTO_CONVERT_DEBOUNCE_MS,
  CONVERSION_MODES,
  DEFAULT_PROTECTION_OPTIONS,
  STORAGE_KEYS,
} from '../constants/conversion.js';
import { convertText, detectTextType } from '../services/conversionService.js';

function loadSavedSettings() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.SETTINGS);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function useConverter({ onSaveHistory } = {}) {
  const saved = useMemo(() => loadSavedSettings(), []);

  const [mode, setMode] = useState(
    saved?.mode === CONVERSION_MODES.KRUTI_TO_UNICODE
      ? CONVERSION_MODES.KRUTI_TO_UNICODE
      : CONVERSION_MODES.UNICODE_TO_KRUTI
  );
  const [inputText, setInputText] = useState('');
  const [outputText, setOutputText] = useState('');
  const [autoConvert, setAutoConvert] = useState(saved?.autoConvert ?? true);
  const [protectionOptions, setProtectionOptions] = useState({
    ...DEFAULT_PROTECTION_OPTIONS,
    ...(saved?.protectionOptions || {}),
    protectedTerms: saved?.protectionOptions?.protectedTerms || [],
  });
  const [report, setReport] = useState(null);
  const [conversionError, setConversionError] = useState(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showRawKruti, setShowRawKruti] = useState(false);

  // Transient round-trip protection hints populated on swapDirection so brand names
  // and Hindi-adjacent colons (e.g. "चिह्न:") survive an immediate U->K->U swap intact.
  const [swapSessionContext, setSwapSessionContext] = useState(null);

  const debounceRef = useRef(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.SETTINGS,
        JSON.stringify({
          mode,
          autoConvert,
          protectionOptions,
        })
      );
    } catch {
      // Ignore storage errors
    }
  }, [mode, autoConvert, protectionOptions]);

  const detectedInput = useMemo(() => detectTextType(inputText), [inputText]);

  const buildEffectiveOptions = useCallback(
    (sourceText, targetMode, options, sessionCtx) => {
      if (
        !sessionCtx ||
        sessionCtx.targetMode !== targetMode ||
        sessionCtx.expectedInput !== sourceText
      ) {
        return options;
      }
      const mergedTerms = Array.from(
        new Set([...(options.protectedTerms || []), ...(sessionCtx.extraProtectedTerms || [])])
      );
      return {
        ...options,
        protectedTerms: mergedTerms,
      };
    },
    []
  );

  const executeConversion = useCallback(
    (sourceText, targetMode, options, recordHistory = false, sessionCtx = swapSessionContext) => {
      try {
        setConversionError(null);
        if (!sourceText) {
          setOutputText('');
          setReport(null);
          return null;
        }

        const effectiveOptions = buildEffectiveOptions(sourceText, targetMode, options, sessionCtx);
        let result = convertText(sourceText, targetMode, effectiveOptions);

        // Restore any literal Hindi-adjacent colon tokens (e.g. "fpà:" -> "चिह्न:") recorded during swap
        if (
          sessionCtx &&
          sessionCtx.targetMode === targetMode &&
          sessionCtx.expectedInput === sourceText &&
          sessionCtx.colonWordPairs?.length > 0
        ) {
          let adjusted = result.output;
          for (const pair of sessionCtx.colonWordPairs) {
            if (pair.decodedWrong && pair.expected) {
              adjusted = adjusted.split(pair.decodedWrong).join(pair.expected);
            }
          }
          if (adjusted !== result.output) {
            result = { ...result, output: adjusted };
          }
        }

        setOutputText(result.output);
        setReport(result);

        if (recordHistory && onSaveHistory && sourceText.trim()) {
          onSaveHistory({
            mode: targetMode,
            input: sourceText,
            output: result.output,
            protectedCount: result.protectedCount,
          });
        }
        return result;
      } catch (err) {
        setConversionError(err?.message || 'Conversion failed unexpectedly.');
        return null;
      }
    },
    [onSaveHistory, buildEffectiveOptions, swapSessionContext]
  );

  useEffect(() => {
    if (!autoConvert) return undefined;

    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    if (!inputText) {
      setOutputText('');
      setReport(null);
      setConversionError(null);
      return undefined;
    }

    debounceRef.current = setTimeout(() => {
      executeConversion(inputText, mode, protectionOptions, false, swapSessionContext);
    }, AUTO_CONVERT_DEBOUNCE_MS);

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, [inputText, mode, protectionOptions, autoConvert, executeConversion, swapSessionContext]);

  const convertNow = useCallback(() => {
    return executeConversion(inputText, mode, protectionOptions, true, swapSessionContext);
  }, [executeConversion, inputText, mode, protectionOptions, swapSessionContext]);

  const swapDirection = useCallback(() => {
    const nextMode =
      mode === CONVERSION_MODES.UNICODE_TO_KRUTI
        ? CONVERSION_MODES.KRUTI_TO_UNICODE
        : CONVERSION_MODES.UNICODE_TO_KRUTI;

    let nextSessionCtx = null;
    if (outputText && mode === CONVERSION_MODES.UNICODE_TO_KRUTI) {
      const extraTerms = (report?.protectedItems || [])
        .filter((item) => item.category !== 'symbol' && item.value && item.value.length >= 2)
        .map((item) => item.value);

      // Capture Hindi words ending with literal ':' (e.g. "चिह्न:") that K->U would decode as "रू"
      const colonWordPairs = [];
      const hindiColonMatches = inputText.match(/[\u0900-\u097F]+:/g) || [];
      for (const wordWithColon of hindiColonMatches) {
        const stem = wordWithColon.slice(0, -1);
        const krutiStem = convertText(stem, CONVERSION_MODES.UNICODE_TO_KRUTI, protectionOptions).output;
        const decodedWrong = convertText(`${krutiStem}:`, CONVERSION_MODES.KRUTI_TO_UNICODE, protectionOptions).output;
        if (decodedWrong !== wordWithColon) {
          colonWordPairs.push({ decodedWrong, expected: wordWithColon });
        }
      }

      nextSessionCtx = {
        targetMode: nextMode,
        expectedInput: outputText,
        extraProtectedTerms: extraTerms,
        colonWordPairs,
      };
    }

    setSwapSessionContext(nextSessionCtx);
    setMode(nextMode);
    if (outputText) {
      setInputText(outputText);
      if (!autoConvert) {
        executeConversion(outputText, nextMode, protectionOptions, false, nextSessionCtx);
      }
    }
  }, [mode, inputText, outputText, report, autoConvert, executeConversion, protectionOptions]);

  const handleSetInputText = useCallback((value) => {
    setSwapSessionContext(null);
    setInputText(value);
  }, []);

  const clearAll = useCallback(() => {
    setSwapSessionContext(null);
    setInputText('');
    setOutputText('');
    setReport(null);
    setConversionError(null);
  }, []);

  const updateProtectionOption = useCallback((key, value) => {
    setProtectionOptions((prev) => ({
      ...prev,
      [key]: value,
    }));
  }, []);

  const addProtectedTerm = useCallback((term) => {
    const clean = String(term || '').trim();
    if (!clean) return false;
    setProtectionOptions((prev) => {
      if (prev.protectedTerms.includes(clean)) return prev;
      return {
        ...prev,
        protectedTerms: [...prev.protectedTerms, clean],
      };
    });
    return true;
  }, []);

  const removeProtectedTerm = useCallback((term) => {
    setProtectionOptions((prev) => ({
      ...prev,
      protectedTerms: prev.protectedTerms.filter((item) => item !== term),
    }));
  }, []);

  const restoreHistoryItem = useCallback(
    (item) => {
      if (!item) return;
      setSwapSessionContext(null);
      setMode(item.mode);
      setInputText(item.input);
      executeConversion(item.input, item.mode, protectionOptions, false, null);
    },
    [executeConversion, protectionOptions]
  );

  return {
    mode,
    setMode,
    inputText,
    setInputText: handleSetInputText,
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
  };
}
