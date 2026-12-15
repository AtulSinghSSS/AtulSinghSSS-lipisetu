import React, { Suspense, lazy, useCallback, useState } from 'react';
import { ErrorBoundary } from '../components/ErrorBoundary/ErrorBoundary.jsx';
import { Footer } from '../components/Footer/Footer.jsx';
import { Header } from '../components/Header/Header.jsx';
import { useTheme } from '../hooks/useTheme.js';
import { HomePage } from '../pages/Home/HomePage.jsx';

const AboutPage = lazy(() =>
  import('../pages/About/AboutPage.jsx').then((m) => ({ default: m.AboutPage }))
);
const HelpPage = lazy(() =>
  import('../pages/Help/HelpPage.jsx').then((m) => ({ default: m.HelpPage }))
);

export function AppShell() {
  const { theme, toggleTheme } = useTheme();
  const [activeNav, setActiveNav] = useState('home');

  const handleNavigate = useCallback((target) => {
    setActiveNav(target);

    if (target === 'home' || target === 'converter') {
      setTimeout(() => {
        const el = document.getElementById('converter-section');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        else window.scrollTo({ top: 0, behavior: 'smooth' });
      }, 20);
      return;
    }

    if (target === 'features') {
      setTimeout(() => {
        const el = document.getElementById('features-section');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 20);
      return;
    }

    if (target === 'privacy' || target === 'contact') {
      setTimeout(() => {
        const id = target === 'privacy' ? 'privacy-policy' : 'contact';
        const el = document.getElementById(id);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        else window.scrollTo({ top: 0, behavior: 'smooth' });
      }, 60);
      return;
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const isAboutView =
    activeNav === 'about' || activeNav === 'privacy' || activeNav === 'contact';
  const isHelpView = activeNav === 'help';

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Header
        activePage={activeNav}
        onNavigate={handleNavigate}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      <main style={{ flex: 1 }}>
        <ErrorBoundary>
          <Suspense
            fallback={
              <div className="container" style={{ padding: '3rem 1rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                Loading page...
              </div>
            }
          >
            {isAboutView ? (
              <AboutPage
                focusSection={activeNav}
                onBackToConverter={() => handleNavigate('converter')}
              />
            ) : isHelpView ? (
              <HelpPage onBackToConverter={() => handleNavigate('converter')} />
            ) : (
              <HomePage />
            )}
          </Suspense>
        </ErrorBoundary>
      </main>

      <Footer onNavigate={handleNavigate} />
    </div>
  );
}
