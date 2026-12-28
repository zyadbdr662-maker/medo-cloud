export interface AdminTheme {
  key: 'default' | 'emerald' | 'crimson' | 'royal';
  labelAr: string;
  descriptionAr: string;
  primary: string;
  secondary: string;
  background: string;
  surface: string;
  gold: string;
  goldLight: string;
  text: string;
  muted: string;
  border: string;
  danger: string;
  success: string;
  warning: string;
}

export const ADMIN_THEME_STORAGE_KEY = 'medo_admin_theme';
export const ADMIN_THEME_EVENT = 'medo:admin_theme_changed';

export const ADMIN_THEMES: Record<AdminTheme['key'], AdminTheme> = {
  default: {
    key: 'default',
    labelAr: 'الذهبي الملكي (SAP Fiori)',
    descriptionAr: 'الثيم الرسمي لبوابة المالك باللون الكحلي الداكن والذهبي',
    primary: '#C9A227',
    secondary: '#172A45',
    background: '#0A192F',
    surface: '#112240',
    gold: '#C9A227',
    goldLight: '#E5C45B',
    text: '#F8FAFC',
    muted: '#94A3B8',
    border: 'rgba(201, 162, 39, 0.25)',
    danger: '#EF4444',
    success: '#10B981',
    warning: '#F59E0B',
  },
  emerald: {
    key: 'emerald',
    labelAr: 'الزمرد التنفيذي',
    descriptionAr: 'درجات الزمرد الداكن والذهبي الفاتح للوضوح العالي',
    primary: '#10B981',
    secondary: '#0F2E28',
    background: '#071B17',
    surface: '#0C2620',
    gold: '#34D399',
    goldLight: '#6EE7B7',
    text: '#F0FDF9',
    muted: '#86A8A0',
    border: 'rgba(52, 211, 153, 0.28)',
    danger: '#F87171',
    success: '#10B981',
    warning: '#FBBF24',
  },
  crimson: {
    key: 'crimson',
    labelAr: 'الياقوتي القرمزي',
    descriptionAr: 'ثيم أمني متباين باللون العنابي الداكن والعنبر',
    primary: '#F43F5E',
    secondary: '#311520',
    background: '#16090F',
    surface: '#231018',
    gold: '#FB7185',
    goldLight: '#FDA4AF',
    text: '#FFF1F2',
    muted: '#B3939A',
    border: 'rgba(244, 63, 94, 0.28)',
    danger: '#EF4444',
    success: '#22C55E',
    warning: '#F59E0B',
  },
  royal: {
    key: 'royal',
    labelAr: 'النيلي الملكي',
    descriptionAr: 'طابع قيادي باللون البنفسجي الكحلي والأزرق السماوي',
    primary: '#6366F1',
    secondary: '#1E1B4B',
    background: '#0B0D21',
    surface: '#141738',
    gold: '#818CF8',
    goldLight: '#A5B4FC',
    text: '#EEF2FF',
    muted: '#98A0C4',
    border: 'rgba(129, 140, 248, 0.28)',
    danger: '#F43F5E',
    success: '#10B981',
    warning: '#F59E0B',
  },
};

export const DEFAULT_ADMIN_THEME: AdminTheme['key'] = 'default';

export const ADMIN_THEME_LIST: AdminTheme[] = Object.values(ADMIN_THEMES);

export function isValidAdminThemeKey(value: unknown): value is AdminTheme['key'] {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(ADMIN_THEMES, value);
}

export function getStoredAdminTheme(): AdminTheme['key'] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return DEFAULT_ADMIN_THEME;
    }
    const stored = window.localStorage.getItem(ADMIN_THEME_STORAGE_KEY);
    return isValidAdminThemeKey(stored) ? stored : DEFAULT_ADMIN_THEME;
  } catch {
    return DEFAULT_ADMIN_THEME;
  }
}

export function applyAdminTheme(themeKey: string): AdminTheme {
  const resolvedKey = isValidAdminThemeKey(themeKey) ? themeKey : DEFAULT_ADMIN_THEME;
  const theme = ADMIN_THEMES[resolvedKey];

  if (typeof document !== 'undefined' && document.documentElement) {
    const root = document.documentElement;
    root.style.setProperty('--admin-primary', theme.primary);
    root.style.setProperty('--admin-secondary', theme.secondary);
    root.style.setProperty('--admin-bg', theme.background);
    root.style.setProperty('--admin-surface', theme.surface);
    root.style.setProperty('--admin-gold', theme.gold);
    root.style.setProperty('--admin-gold-light', theme.goldLight);
    root.style.setProperty('--admin-text', theme.text);
    root.style.setProperty('--admin-muted', theme.muted);
    root.style.setProperty('--admin-border', theme.border);
    root.style.setProperty('--admin-danger', theme.danger);
    root.style.setProperty('--admin-success', theme.success);
    root.style.setProperty('--admin-warning', theme.warning);
    root.setAttribute('data-admin-theme', theme.key);
  }

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(ADMIN_THEME_STORAGE_KEY, theme.key);
    }
  } catch {
    // Ignore storage quota errors in restricted browsing contexts
  }

  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent(ADMIN_THEME_EVENT, { detail: { themeKey: theme.key, theme } }));
  }

  return theme;
}
