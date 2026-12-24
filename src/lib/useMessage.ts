import { useState } from 'react';
import type { Lang } from '@/i18n';
import { useStore } from './store';
import type { Post, Reply } from './types';

/** The words to show for a post or reply: in the reader's language if we have it, with the original one tap away. */
export function useMessage(message: Post | Reply) {
  const reader = useStore((state) => state.lang);
  const [original, setOriginal] = useState(false);
  const foreign = message.lang !== reader;
  const translated = message.translations?.[reader];
  const showing: Lang = foreign && translated && !original ? reader : message.lang;
  return {
    text: showing === reader && foreign ? translated! : message.body,
    lang: showing,
    /** Set while the translation is on its way. An empty string means there will not be one. */
    translating: foreign && translated === undefined,
    toggle: foreign && translated ? { original, flip: () => setOriginal(!original) } : null,
  };
}
