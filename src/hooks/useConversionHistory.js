import { useCallback, useEffect, useState } from 'react';
import { MAX_HISTORY_ITEMS, STORAGE_KEYS } from '../constants/conversion.js';

function loadHistory() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.HISTORY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function useConversionHistory() {
  const [history, setHistory] = useState(loadHistory);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(history));
    } catch {
      // Ignore storage quota errors
    }
  }, [history]);

  const addHistoryEntry = useCallback((entry) => {
    if (!entry || !entry.input || !entry.input.trim()) return;

    setHistory((prev) => {
      // Deduplicate consecutive identical conversions
      if (
        prev.length > 0 &&
        prev[0].input === entry.input &&
        prev[0].mode === entry.mode
      ) {
        return prev;
      }

      const item = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: Date.now(),
        mode: entry.mode,
        input: entry.input,
        output: entry.output,
        protectedCount: entry.protectedCount || 0,
      };

      return [item, ...prev].slice(0, MAX_HISTORY_ITEMS);
    });
  }, []);

  const removeHistoryEntry = useCallback((id) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
    try {
      window.localStorage.removeItem(STORAGE_KEYS.HISTORY);
    } catch {
      // Ignore storage errors
    }
  }, []);

  return {
    history,
    addHistoryEntry,
    removeHistoryEntry,
    clearHistory,
  };
}
