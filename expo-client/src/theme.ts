export type ThemeMode = 'light' | 'dark';

// Clean Light Studio (Optional Toggle)
const LIGHT_COLORS = {
  background: '#F1F5F9',
  surface: '#FFFFFF',
  pillBg: '#E2E8F0',
  insetBg: '#F8FAFC',
  border: '#CBD5E1',
  text: '#0F172A',
  textLight: '#475569',
  primary: '#EA580C',
  accent: '#0284C7',
  violet: '#7E22CE',
  emerald: '#16A34A',
  amber: '#D97706',
  shadowDark: '#CBD5E1',
  shadowLight: '#FFFFFF',
  error: '#E11D48'
};

// DevGround Engine Forge Edition (Default Dark Workspace)
const DARK_COLORS = {
  background: '#0F131A',
  surface: '#161C26',
  pillBg: '#1E2634',
  insetBg: '#0B0F16',
  border: '#273244',
  text: '#F1F5F9',
  textLight: '#94A3B8',
  primary: '#FF6B2C',
  accent: '#00E5FF',
  violet: '#A855F7',
  emerald: '#22C55E',
  amber: '#F59E0B',
  shadowDark: '#05070B',
  shadowLight: '#242E3F',
  error: '#F43F5E'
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
    get pillBg() { return (currentMode === 'dark' ? DARK_COLORS : LIGHT_COLORS).pillBg; },
    get insetBg() { return (currentMode === 'dark' ? DARK_COLORS : LIGHT_COLORS).insetBg; },
    get border() { return (currentMode === 'dark' ? DARK_COLORS : LIGHT_COLORS).border; },
    get text() { return (currentMode === 'dark' ? DARK_COLORS : LIGHT_COLORS).text; },
    get textLight() { return (currentMode === 'dark' ? DARK_COLORS : LIGHT_COLORS).textLight; },
    get primary() { return (currentMode === 'dark' ? DARK_COLORS : LIGHT_COLORS).primary; },
    get accent() { return (currentMode === 'dark' ? DARK_COLORS : LIGHT_COLORS).accent; },
    get violet() { return (currentMode === 'dark' ? DARK_COLORS : LIGHT_COLORS).violet; },
    get emerald() { return (currentMode === 'dark' ? DARK_COLORS : LIGHT_COLORS).emerald; },
    get amber() { return (currentMode === 'dark' ? DARK_COLORS : LIGHT_COLORS).amber; },
    get shadowDark() { return (currentMode === 'dark' ? DARK_COLORS : LIGHT_COLORS).shadowDark; },
    get shadowLight() { return (currentMode === 'dark' ? DARK_COLORS : LIGHT_COLORS).shadowLight; },
    get error() { return (currentMode === 'dark' ? DARK_COLORS : LIGHT_COLORS).error; },
  }
};
