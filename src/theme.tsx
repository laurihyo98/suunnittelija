import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { useLocalStorage } from './lib/storage';

export type ThemeId = 'luumu' | 'metsa' | 'samppanja';

export interface ThemeInfo {
  id: ThemeId;
  label: string;
  swatch: string;
  /** Kaavioiden värit: tummille taustoille vaaleammat sävyt */
  palette: string[];
  chart: { net: string; assets: string; debts: string };
}

const DARK = ['#e8c89a', '#86a9d9', '#7fc79a', '#e0a066', '#c9a0dc', '#e58f9b', '#7fcfcf', '#b9b3a8', '#d6d37a', '#9aa7e8', '#f0b8a0', '#8fd0a8'];
const LIGHT = ['#8c4a5e', '#3f6c9a', '#3b7a57', '#b86a2e', '#7a55a0', '#b4442f', '#2f8080', '#6b655c', '#8f8a28', '#4d5bb0', '#b5694e', '#4a8a63'];

export const THEMES: ThemeInfo[] = [
  { id: 'luumu', label: 'Luumu', swatch: 'linear-gradient(135deg,#3b2634 20%,#e8c89a)', palette: DARK, chart: { net: '#e8c89a', assets: '#86a9d9', debts: '#ff9d8a' } },
  { id: 'metsa', label: 'Metsä', swatch: 'linear-gradient(135deg,#24392f 20%,#d9c58a)', palette: DARK, chart: { net: '#d9c58a', assets: '#86a9d9', debts: '#ff9d8a' } },
  { id: 'samppanja', label: 'Samppanja', swatch: 'linear-gradient(135deg,#f3e6d6 20%,#8c4a5e)', palette: LIGHT, chart: { net: '#8c4a5e', assets: '#3f6c9a', debts: '#b4442f' } },
];

interface Ctx { theme: ThemeInfo; setTheme: (id: ThemeId) => void }
const ThemeCtx = createContext<Ctx | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [id, setId] = useLocalStorage<ThemeId>('suunnittelija.theme', 'luumu');
  const theme = THEMES.find((t) => t.id === id) ?? THEMES[0];
  useEffect(() => {
    document.documentElement.dataset.theme = theme.id;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.id === 'samppanja' ? '#f3e6d6' : '#1b1219');
  }, [theme.id]);
  return <ThemeCtx.Provider value={{ theme, setTheme: setId }}>{children}</ThemeCtx.Provider>;
}

export function useTheme(): Ctx {
  const c = useContext(ThemeCtx);
  if (!c) throw new Error('useTheme vaatii ThemeProviderin');
  return c;
}
