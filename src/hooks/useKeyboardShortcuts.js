import { useEffect } from 'react';

export function useKeyboardShortcuts({ onConvert, onSwap, onCopyOutput, onExitFullscreen }) {
  useEffect(() => {
    function handleKeyDown(event) {
      const mod = event.ctrlKey || event.metaKey;

      if (event.key === 'Escape' && onExitFullscreen) {
        onExitFullscreen();
        return;
      }

      if (!mod) return;

      if (event.key === 'Enter' && onConvert) {
        event.preventDefault();
        onConvert();
      } else if (event.shiftKey && event.key.toLowerCase() === 's' && onSwap) {
        event.preventDefault();
        onSwap();
      } else if (event.shiftKey && event.key.toLowerCase() === 'c' && onCopyOutput) {
        event.preventDefault();
        onCopyOutput();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onConvert, onSwap, onCopyOutput, onExitFullscreen]);
}
