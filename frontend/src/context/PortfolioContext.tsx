import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { loadPortfolio, type LoadResult } from '../api/client';
import type { SectionConfig } from '../types/portfolio';

type State =
  | { status: 'loading' }
  | { status: 'error'; error: Error }
  | ({ status: 'ready' } & LoadResult);

interface PortfolioContextValue extends LoadResult {
  sections: SectionConfig[];
  reload: () => void;
}

// Sections marked localOnly appear in the dev server only, never on the deployed site.
const SHOW_LOCAL_ONLY = import.meta.env.DEV || import.meta.env.VITE_SHOW_LOCAL_ONLY === 'true';

const Ctx = createContext<PortfolioContextValue | null>(null);

export function usePortfolio() {
  const value = useContext(Ctx);
  if (!value) throw new Error('usePortfolio must be used inside <PortfolioProvider> after data has loaded');
  return value;
}

export function useSection(id: SectionConfig['id']) {
  return usePortfolio().sections.find((s) => s.id === id);
}

interface Props {
  children: ReactNode;
  /** Rendered while loading or on error; receives the state so it can show progress / retry. */
  fallback: (state: { status: 'loading' } | { status: 'error'; error: Error; retry: () => void }) => ReactNode;
}

export function PortfolioProvider({ children, fallback }: Props) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [nonce, setNonce] = useState(0);
  const reload = useCallback(() => setNonce((n) => n + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    loadPortfolio(controller.signal)
      .then((result) => setState({ status: 'ready', ...result }))
      .catch((error: Error) => {
        if (!controller.signal.aborted) setState({ status: 'error', error });
      });
    return () => controller.abort();
  }, [nonce]);

  // Dev only: the Vite plugin pings us when data/portfolio.json changes → refetch in place, no reload.
  useEffect(() => {
    if (!import.meta.hot) return;
    const handler = () => reload();
    import.meta.hot.on('portfolio:update', handler);
    return () => import.meta.hot?.off?.('portfolio:update', handler);
  }, [reload]);

  const value = useMemo<PortfolioContextValue | null>(() => {
    if (state.status !== 'ready') return null;
    return {
      data: state.data,
      source: state.source,
      version: state.version,
      sections: state.data.sections.filter((s) => s.enabled !== false && (!s.localOnly || SHOW_LOCAL_ONLY)),
      reload,
    };
  }, [state, reload]);

  if (state.status === 'loading') return <>{fallback({ status: 'loading' })}</>;
  if (state.status === 'error') return <>{fallback({ status: 'error', error: state.error, retry: reload })}</>;
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
