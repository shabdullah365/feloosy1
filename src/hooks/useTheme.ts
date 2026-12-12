import { useEffect } from 'react';
import type { AccentTheme, AppLanguage, ThemeMode } from '../types/finance';

export function useThemeEffect(
  themeMode: ThemeMode,
  accentTheme: AccentTheme,
  language: AppLanguage = 'ar'
) {
  useEffect(() => {
    const root = document.documentElement;
    root.lang = language === 'en' ? 'en' : 'ar';
    root.dir = language === 'en' ? 'ltr' : 'rtl';
  }, [language]);

  useEffect(() => {
    const root = document.documentElement;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const shouldBeDark =
        themeMode === 'dark' || (themeMode === 'system' && mq.matches);
      if (shouldBeDark) {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }

      if (accentTheme === 'green') {
        root.removeAttribute('data-accent');
      } else {
        root.setAttribute('data-accent', accentTheme);
      }

      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) {
        const themeColor =
          accentTheme === 'purple'
            ? shouldBeDark ? '#171422' : '#6d28d9'
            : accentTheme === 'beige'
              ? shouldBeDark ? '#1e1914' : '#9a6b3b'
              : shouldBeDark ? '#131c1a' : '#0f766e';
        metaTheme.setAttribute('content', themeColor);
      }
    };

    applyTheme();
    mq.addEventListener('change', applyTheme);
    return () => mq.removeEventListener('change', applyTheme);
  }, [themeMode, accentTheme]);
}
