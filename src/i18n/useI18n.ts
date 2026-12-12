import { useCallback, useMemo } from 'react';
import { useFinanceStore } from '../hooks/useFinanceStore';
import {
  resolveLocaleTone,
  TRANSLATIONS,
  type QuadCopy,
  type TranslationKey,
} from './translations';
import type { AppLanguage, LocaleToneKey } from '../types/finance';

export function useI18n() {
  const { snapshot } = useFinanceStore();
  const language: AppLanguage = snapshot.preferences.language === 'en' ? 'en' : 'ar';
  const toneKey: LocaleToneKey = resolveLocaleTone(
    language,
    snapshot.preferences.arabicTone,
    snapshot.preferences.englishTone
  );
  const isRTL = language === 'ar';
  const currencyLabel = language === 'en' ? 'EGP' : 'ج.م';

  const t = useCallback(
    (key: TranslationKey): string => {
      const entry = TRANSLATIONS[key];
      return entry[toneKey] || entry['ar-eg'];
    },
    [toneKey]
  );

  const pick = useCallback(
    (copy: QuadCopy): string => {
      return copy[toneKey] || copy['ar-eg'];
    },
    [toneKey]
  );

  const bi = useCallback(
    (arEg: string, arMsa: string, enCasual: string, enFormal?: string): string => {
      switch (toneKey) {
        case 'ar-msa':
          return arMsa;
        case 'en-casual':
          return enCasual;
        case 'en-formal':
          return enFormal ?? enCasual;
        case 'ar-eg':
        default:
          return arEg;
      }
    },
    [toneKey]
  );

  return useMemo(
    () => ({
      language,
      toneKey,
      isRTL,
      currencyLabel,
      t,
      pick,
      bi,
    }),
    [language, toneKey, isRTL, currencyLabel, t, pick, bi]
  );
}
