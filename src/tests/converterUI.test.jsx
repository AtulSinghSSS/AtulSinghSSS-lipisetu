import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import App from '../App.jsx';

describe('LipiSetu UI & Converter Workflow', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('renders header branding, main heading, and converter panels', () => {
    render(<App />);
    expect(screen.getByRole('button', { name: 'LipiSetu Home' })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /Mangal to Kruti Dev & Kruti Dev to Mangal Converter/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mangal to Kruti Dev' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Kruti Dev to Mangal' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Upload PDF \/ Word \/ Image/i })).toBeInTheDocument();
  });

  it('converts Mangal Unicode text to Kruti Dev and renders Hindi in Kruti font while keeping English/numbers in Latin-safe font', async () => {
    render(<App />);
    const input = screen.getByLabelText(/Input · Mangal/i);
    const output = screen.getByLabelText(/Converted · Kruti Dev 010/i);

    fireEvent.change(input, { target: { value: 'भारत सरकार 2026 Digital India' } });

    await waitFor(() => {
      expect(output).toHaveTextContent('Hkkjr ljdkj 2026 Digital India');
    });

    const hindiSpan = output.querySelector('.font-krutidev');
    const englishSpan = Array.from(output.querySelectorAll('.font-latin-safe')).find((el) =>
      el.textContent.includes('Digital India')
    );
    expect(hindiSpan).not.toBeNull();
    expect(hindiSpan.textContent).toContain('Hkkjr ljdkj');
    expect(englishSpan).toBeTruthy();
  });

  it('swaps conversion direction and preserves mixed English, IDs, colons, and symbols cleanly', async () => {
    render(<App />);
    const sample =
      'भारत सरकार 2026 Digital India #ORD2026-12345 विशेष चिह्न: @ # % $ ₹ & * + - = ( ) ! ? /';
    const input = screen.getByLabelText(/Input · Mangal/i);
    fireEvent.change(input, { target: { value: sample } });

    await waitFor(() => {
      expect(screen.getByLabelText(/Converted · Kruti Dev 010/i)).toHaveTextContent(
        'Hkkjr ljdkj 2026 Digital India'
      );
    });

    const swapBtn = screen.getByRole('button', { name: /Swap conversion direction/i });
    expect(swapBtn.className).not.toContain('is-swapped');
    fireEvent.click(swapBtn);

    await waitFor(() => {
      const newOutput = screen.getByLabelText(/Converted · Mangal/i);
      expect(newOutput.value).toBe(sample);
    });

    // Active mode should now sit on the left side and swap button should reflect swapped state
    expect(swapBtn.className).toContain('is-swapped');
    const modeButtons = screen
      .getByRole('region', { name: /Conversion Direction Controls/i })
      .querySelectorAll('.ls-mode-btn');
    expect(modeButtons[0].textContent).toBe('Kruti Dev to Mangal');
    expect(modeButtons[0].className).toContain('is-active');
    expect(modeButtons[1].textContent).toBe('Mangal to Kruti Dev');

    // Left Kruti Dev input box should render Hindi in Kruti font and English/numbers in Latin-safe font
    const krutiInputBox = screen.getByLabelText(/Input · Kruti Dev 010/i);
    expect(krutiInputBox.querySelector('.font-krutidev')?.textContent).toContain('Hkkjr ljdkj');
    const latinSpans = Array.from(krutiInputBox.querySelectorAll('.font-latin-safe')).map(
      (el) => el.textContent
    );
    expect(latinSpans).toContain('2026');
    expect(latinSpans).toContain('Digital');
    expect(latinSpans).toContain('India');
    expect(latinSpans).toContain('#ORD2026-12345');
  });

  it('saves conversion to localStorage history on Convert click and restores it', async () => {
    render(<App />);
    const input = screen.getByLabelText(/Input · Mangal/i);
    fireEvent.change(input, { target: { value: 'नमस्ते भारत' } });

    const convertBtn = screen.getByRole('button', { name: /^Convert$/i });
    fireEvent.click(convertBtn);

    fireEvent.click(screen.getByRole('button', { name: /Clear All/i }));
    expect(input.value).toBe('');

    const historyBtn = screen.getByRole('button', { name: /History \(1\)/i });
    fireEvent.click(historyBtn);

    expect(screen.getByText('नमस्ते भारत')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Restore/i }));

    await waitFor(() => {
      expect(screen.getByLabelText(/Input · Mangal/i).value).toBe('नमस्ते भारत');
    });
  });

  it('toggles between light and dark themes', () => {
    render(<App />);
    const themeBtn = screen.getByRole('button', { name: /Switch to (dark|light) theme/i });
    const before = document.documentElement.getAttribute('data-theme');
    fireEvent.click(themeBtn);
    const after = document.documentElement.getAttribute('data-theme');
    expect(after).not.toBe(before);
  });

  it('navigates cleanly to About and Help pages', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'About' }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'About LipiSetu' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Help' }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Help & User Guide/i })).toBeInTheDocument();
    });
  });

  it('switches to File / PDF / Image converter tab cleanly', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('tab', { name: /Upload Page, PDF, Word \(\.docx\) or Image/i }));
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /Upload a Page, PDF, Word \(\.docx\), or Image to Convert/i,
        })
      ).toBeInTheDocument();
    });
  });
});
