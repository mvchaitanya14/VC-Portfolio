import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { usePortfolio } from './PortfolioContext';

type Resolved = 'dark' | 'light';
const STORAGE_KEY = 'pf-theme';

interface ThemeValue {
  theme: Resolved;
  toggle: () => void;
}

const Ctx = createContext<ThemeValue | null>(null);
export const useTheme = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error('useTheme outside ThemeProvider');
  return v;
};

const systemTheme = (): Resolved => (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');

// localStorage can throw in private modes / sandboxed iframes; theming must still work.
function readSaved(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}
function save(value: Resolved) {
  try {
    localStorage.setItem(STORAGE_KEY, value);
  } catch {
    /* not persisted, still applied */
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { data } = usePortfolio();
  const configured = data.theme?.defaultMode ?? 'dark';

  const [theme, setTheme] = useState<Resolved>(() => {
    const saved = readSaved();
    if (saved === 'dark' || saved === 'light') return saved;
    return configured === 'system' ? systemTheme() : configured;
  });

  // Accent colours come from the data file.
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (data.theme?.accent) root.style.setProperty('--accent', data.theme.accent);
    if (data.theme?.accentSecondary) root.style.setProperty('--accent-2', data.theme.accentSecondary);
  }, [data.theme?.accent, data.theme?.accentSecondary]);

  useLayoutEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // With defaultMode "system", follow OS changes until the visitor picks a theme.
  useEffect(() => {
    if (configured !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const onChange = () => !readSaved() && setTheme(systemTheme());
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [configured]);

  const toggle = useCallback(() => {
    setTheme((current) => {
      const next: Resolved = current === 'dark' ? 'light' : 'dark';
      save(next);
      return next;
    });
  }, []);

  return <Ctx.Provider value={{ theme, toggle }}>{children}</Ctx.Provider>;
}
