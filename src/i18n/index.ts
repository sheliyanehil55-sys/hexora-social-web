'use client';

import { useCallback } from 'react';
import { translate, type TranslationKey } from './translations';
import { useAppStore } from '@/store/useAppStore';

export { translate, type TranslationKey };

export function useTranslation() {
  const language = useAppStore((s) => s.language);
  const setLanguage = useAppStore((s) => s.setLanguage);
  const t = useCallback((key: TranslationKey) => translate(language, key), [language]);
  return { t, language, setLanguage };
}
