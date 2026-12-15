import { lazy, Suspense, useEffect, type ComponentType, type LazyExoticComponent } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { Preloader } from './components/Preloader';
import { ScrollProgress } from './components/ScrollProgress';
import { PortfolioProvider, usePortfolio } from './context/PortfolioContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { Hero } from './sections/Hero';
import type { SectionId } from './types/portfolio';

/**
 * Section registry: portfolio.json decides WHICH sections render and in WHAT order;
 * this map only says which component draws each id. Sections below the hero are code-split.
 */
const registry: Record<SectionId, LazyExoticComponent<ComponentType>> = {
  about: lazy(() => import('./sections/About')),
  experience: lazy(() => import('./sections/Experience')),
  skills: lazy(() => import('./sections/Skills')),
  projects: lazy(() => import('./sections/Projects')),
  architecture: lazy(() => import('./sections/Architecture')),
  contact: lazy(() => import('./sections/Contact')),
};

function Page() {
  const { data, sections } = usePortfolio();

  useEffect(() => {
    document.title = data.meta.siteTitle;
    document.documentElement.lang = (data.meta.locale ?? 'en').split('-')[0] ?? 'en';
  }, [data.meta]);

  // Sections load lazily, so a deep link like /#projects needs a nudge once they have rendered.
  useEffect(() => {
    if (!location.hash) return;
    const t = setTimeout(() => document.getElementById(location.hash.slice(1))?.scrollIntoView(), 300);
    return () => clearTimeout(t);
  }, []);

  return (
    <>
      <ScrollProgress />
      <Navbar />
      <main id="main">
        <Hero />
        {sections.map((s) => {
          const Section = registry[s.id];
          if (!Section) return null;
          return (
            <ErrorBoundary key={s.id} name={s.label}>
              <Suspense fallback={<div className="section-placeholder" id={s.id} />}>
                <Section />
              </Suspense>
            </ErrorBoundary>
          );
        })}
      </main>
      <Footer />
    </>
  );
}

export default function App() {
  return (
    <PortfolioProvider fallback={(state) => (state.status === 'error' ? <Preloader error={state.error} onRetry={state.retry} /> : <Preloader />)}>
      <ThemeProvider>
        <ToastProvider>
          <Page />
        </ToastProvider>
      </ThemeProvider>
    </PortfolioProvider>
  );
}
