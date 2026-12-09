import { useEffect } from 'react';
import { useSettingsStore } from '../../store/settingsStore';

/**
 * Applies the theme setting to <html> as data-theme="light" or "dark". «system» follows
 * the operating system and changes with it.
 */
export function useTheme(): void {
  const theme = useSettingsStore((s) => s.settings.theme);
  useEffect(() => {
    const root = document.documentElement;
    if (theme !== 'system') {
      root.dataset.theme = theme;
      return;
    }
    const media = window.matchMedia('(prefers-color-scheme: light)');
    const apply = () => (root.dataset.theme = media.matches ? 'light' : 'dark');
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [theme]);
}
