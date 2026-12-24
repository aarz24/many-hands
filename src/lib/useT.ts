import { useCallback } from 'react';
import { translate, type Key } from '@/i18n';
import { useStore } from './store';

/** The interface text, in the language this person picked. */
export function useT() {
  const lang = useStore((state) => state.lang);
  return useCallback((key: Key, vars?: Record<string, string | number>) => translate(lang, key, vars), [lang]);
}
