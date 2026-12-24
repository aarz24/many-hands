import { useRef, useState } from 'react';
import { useStore } from '@/lib/store';
import { punctuate } from '@/lib/punctuate.mjs';
import { useDictation } from '@/lib/speech';

const join = (before: string, words: string) => [before.trimEnd(), words.trim()].filter(Boolean).join(' ');

/** Text that can be typed, spoken, or a bit of both. */
export function useDraft(kind: 'need' | 'offer' | 'reply') {
  const lang = useStore((state) => state.lang);
  const [text, setText] = useState('');
  const before = useRef(''); // what was there before the words being spoken now
  const { listening, toggle } = useDictation(lang, (words, final) => {
    const all = join(before.current, words);
    const next = (final ? punctuate(all, lang, kind) : all).slice(0, 500);
    setText(next);
    if (final) before.current = next;
  });
  const type = (next: string) => { before.current = next; setText(next); };
  return { text, type, listening, speak: () => { before.current = text; void toggle(); } };
}
