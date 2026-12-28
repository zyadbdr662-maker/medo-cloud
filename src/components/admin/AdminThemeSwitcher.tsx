import React, { useEffect, useState } from 'react';
import { Palette } from 'lucide-react';
import {
  ADMIN_THEMES,
  ADMIN_THEME_EVENT,
  ADMIN_THEME_LIST,
  AdminTheme,
  applyAdminTheme,
  getStoredAdminTheme,
} from '../../config/adminTheme';

interface AdminThemeSwitcherProps {
  compact?: boolean;
  className?: string;
}

export const AdminThemeSwitcher: React.FC<AdminThemeSwitcherProps> = ({
  compact = false,
  className = '',
}) => {
  const [activeKey, setActiveKey] = useState<AdminTheme['key']>(() => getStoredAdminTheme());

  useEffect(() => {
    const initial = getStoredAdminTheme();
    applyAdminTheme(initial);
    setActiveKey(initial);

    const handleThemeEvent = (event: Event) => {
      const custom = event as CustomEvent<{ themeKey?: AdminTheme['key'] }>;
      if (custom.detail?.themeKey && ADMIN_THEMES[custom.detail.themeKey]) {
        setActiveKey(custom.detail.themeKey);
      }
    };

    window.addEventListener(ADMIN_THEME_EVENT, handleThemeEvent);
    return () => window.removeEventListener(ADMIN_THEME_EVENT, handleThemeEvent);
  }, []);

  const currentTheme = ADMIN_THEMES[activeKey] ?? ADMIN_THEMES.default;

  const handleSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const applied = applyAdminTheme(e.target.value);
    setActiveKey(applied.key);
  };

  return (
    <div
      dir="rtl"
      className={`inline-flex items-center gap-2 rounded-xl border px-2.5 py-1.5 transition-colors ${className}`}
      style={{
        backgroundColor: 'var(--admin-secondary, #172A45)',
        borderColor: 'var(--admin-border, rgba(201, 162, 39, 0.25))',
        color: 'var(--admin-text, #F8FAFC)',
      }}
      title="تغيير مظهر بوابة المالك"
    >
      <span
        className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/20"
        style={{ backgroundColor: currentTheme.gold }}
        aria-hidden="true"
      />
      {!compact && (
        <Palette
          className="h-3.5 w-3.5 shrink-0"
          style={{ color: 'var(--admin-gold, #C9A227)' }}
          aria-hidden="true"
        />
      )}
      <label htmlFor="admin-theme-selector" className="sr-only">
        ثيم بوابة المالك
      </label>
      <select
        id="admin-theme-selector"
        value={activeKey}
        onChange={handleSelectChange}
        className="cursor-pointer bg-transparent text-xs font-semibold outline-none"
        style={{
          color: 'var(--admin-text, #F8FAFC)',
          fontFamily: "'Cairo', 'Tajawal', sans-serif",
        }}
      >
        {ADMIN_THEME_LIST.map((theme) => (
          <option
            key={theme.key}
            value={theme.key}
            style={{
              backgroundColor: theme.surface,
              color: theme.text,
            }}
          >
            {theme.labelAr}
          </option>
        ))}
      </select>
    </div>
  );
};

export default AdminThemeSwitcher;
