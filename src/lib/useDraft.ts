import { useEffect, useRef, useState } from 'react';
import { useStore } from '@/lib/store';
import { asQuestion, punctuate } from '@/lib/punctuate.mjs';
import { useDictation } from '@/lib/speech';

const LONGEST = 500;
const join = (before: string, words: string) => [before.trimEnd(), words.trim()].filter(Boolean).join(' ');

/** Text that can be typed, spoken, or a bit of both. */
export function useDraft(kind: 'need' | 'offer' | 'reply') {
  const lang = useStore((state) => state.lang);
  const [text, setText] = useState(() => { const { draft } = useStore.getState(); return draft?.kind === kind ? draft.text : ''; });
  useEffect(() => {
    if (kind === 'reply') return;
    const forget = () => useStore.setState({ draft: null });
    forget();
    return forget;
  }, [kind]);
  const [spoken, setSpoken] = useState(false);
  const [unasked, setUnasked] = useState(''); // the words as they were before a tap made them a question
  const before = useRef(''); // what was there before the words being spoken now
  const { listening, toggle } = useDictation(lang, (words, final) => {
    const all = join(before.current, words);
    const next = (final ? punctuate(all, lang, kind) : all).slice(0, LONGEST);
    setText(next);
    if (!final) return;
    before.current = next;
    setSpoken(true);
    setUnasked('');
  });
  const type = (next: string) => {
    before.current = next;
    setText(next);
    setUnasked('');
    if (!next) setSpoken(false);
  };

  // Spoken words that could be a question or not. Only the person who said them knows.
  const asked = asQuestion(text, lang);
  const unclear = spoken && !listening && (unasked !== '' || (asked !== text && asked.length <= LONGEST));
  const question = unclear && {
    on: unasked !== '',
    flip: () => { setText(unasked || asked); setUnasked(unasked ? '' : text); },
  };
  return { text, type, listening, speak: () => { before.current = text; void toggle(); }, question };
}
