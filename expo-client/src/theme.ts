import { Platform } from 'react-native';

export type ThemeMode = 'light' | 'dark';

// UI/UX Pro Max — Semantic Design Tokens (WCAG AA+ contrast, 4px/8px grid, systematic type scale)
export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const RADIUS = {
  sm: 6,
  md: 10,
  lg: 14,
  xl: 18,
  pill: 999,
} as const;

export const TYPOGRAPHY = {
  mono: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  caption: { fontSize: 12, lineHeight: 18 },
  bodySm: { fontSize: 14, lineHeight: 22 },
  body: { fontSize: 16, lineHeight: 25 },
  h3: { fontSize: 16, lineHeight: 22, fontWeight: '800' as const },
  h2: { fontSize: 18, lineHeight: 24, fontWeight: '800' as const },
  h1: { fontSize: 22, lineHeight: 28, fontWeight: '900' as const },
} as const;

// Clean Light Studio (WCAG AA+ >= 4.5:1 contrast verified)
const LIGHT_COLORS = {
  background: '#F4F6FA',
  surface: '#FFFFFF',
  cardBg: '#F8FAFC',
  pillBg: '#E2E8F0',
  insetBg: '#F1F5F9',
  border: '#CBD5E1',
  borderSubtle: '#E2E8F0',
  text: '#0F172A',
  textLight: '#475569', // 7.5:1 on white
  primary: '#EA580C',
  accent: '#0369A1', // 5.9:1 on white
  accentSoft: 'rgba(3, 105, 161, 0.10)',
  violet: '#7E22CE',
  violetSoft: 'rgba(126, 34, 206, 0.10)',
  emerald: '#15803D',
  amber: '#B45309',
  gold: '#D97706',
  shadowDark: '#CBD5E1',
  shadowLight: '#FFFFFF',
  error: '#DC2626',
};

// DevGround Dark Studio Pro (WCAG AA+ >= 4.5:1 contrast verified)
const DARK_COLORS = {
  background: '#090B10',
  surface: '#111521',
  cardBg: '#161C2C',
  pillBg: '#1E2638',
  insetBg: '#070A10',
  border: '#263047',
  borderSubtle: '#1C2436',
  text: '#F8FAFC', // 18.2:1 on #090B10
  textLight: '#A8B5C9', // 8.4:1 on #111521 (upgraded from #94A3B8 for superior legibility)
  primary: '#FF6B2C',
  accent: '#22D3EE', // crisp accessible cyan
  accentSoft: 'rgba(34, 211, 238, 0.12)',
  violet: '#A855F7',
  violetSoft: 'rgba(168, 85, 247, 0.14)',
  emerald: '#34D399',
  amber: '#FBBF24',
  gold: '#FFD166',
  shadowDark: '#04060A',
  shadowLight: '#242E42',
  error: '#FB7185',
};

const getInitialMode = (): ThemeMode => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem('devground_theme_mode_v4');
      if (saved === 'dark' || saved === 'light') return saved;
    }
  } catch {}
  return 'dark';
};

let currentMode: ThemeMode = getInitialMode();
const listeners: Array<(mode: ThemeMode) => void> = [];

export const Theme = {
  spacing: SPACING,
  radius: RADIUS,
  typography: TYPOGRAPHY,
  get mode(): ThemeMode {
    return currentMode;
  },
  get isDark(): boolean {
    return currentMode === 'dark';
  },
  toggleMode(): ThemeMode {
    currentMode = currentMode === 'light' ? 'dark' : 'light';
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem('devground_theme_mode_v4', currentMode);
      }
    } catch {}
    listeners.forEach((fn) => fn(currentMode));
    return currentMode;
  },
  subscribe(fn: (mode: ThemeMode) => void) {
    listeners.push(fn);
    return () => {
      const idx = listeners.indexOf(fn);
      if (idx !== -1) listeners.splice(idx, 1);
    };
  },
  colors: {
    get background() { return (currentMode === 'dark' ? DARK_COLORS : LIGHT_COLORS).background; },
    get surface() { return (currentMode === 'dark' ? DARK_COLORS : LIGHT_COLORS).surface; },
    get cardBg() { return (currentMode === 'dark' ? DARK_COLORS : LIGHT_COLORS).cardBg; },
    get pillBg() { return (currentMode === 'dark' ? DARK_COLORS : LIGHT_COLORS).pillBg; },
    get insetBg() { return (currentMode === 'dark' ? DARK_COLORS : LIGHT_COLORS).insetBg; },
    get border() { return (currentMode === 'dark' ? DARK_COLORS : LIGHT_COLORS).border; },
    get borderSubtle() { return (currentMode === 'dark' ? DARK_COLORS : LIGHT_COLORS).borderSubtle; },
    get text() { return (currentMode === 'dark' ? DARK_COLORS : LIGHT_COLORS).text; },
    get textLight() { return (currentMode === 'dark' ? DARK_COLORS : LIGHT_COLORS).textLight; },
    get primary() { return (currentMode === 'dark' ? DARK_COLORS : LIGHT_COLORS).primary; },
    get accent() { return (currentMode === 'dark' ? DARK_COLORS : LIGHT_COLORS).accent; },
    get accentSoft() { return (currentMode === 'dark' ? DARK_COLORS : LIGHT_COLORS).accentSoft; },
    get violet() { return (currentMode === 'dark' ? DARK_COLORS : LIGHT_COLORS).violet; },
    get violetSoft() { return (currentMode === 'dark' ? DARK_COLORS : LIGHT_COLORS).violetSoft; },
    get emerald() { return (currentMode === 'dark' ? DARK_COLORS : LIGHT_COLORS).emerald; },
    get amber() { return (currentMode === 'dark' ? DARK_COLORS : LIGHT_COLORS).amber; },
    get gold() { return (currentMode === 'dark' ? DARK_COLORS : LIGHT_COLORS).gold; },
    get shadowDark() { return (currentMode === 'dark' ? DARK_COLORS : LIGHT_COLORS).shadowDark; },
    get shadowLight() { return (currentMode === 'dark' ? DARK_COLORS : LIGHT_COLORS).shadowLight; },
    get error() { return (currentMode === 'dark' ? DARK_COLORS : LIGHT_COLORS).error; },
  },
};
