import { create } from 'zustand';

type Question = { text: string; yes: string; answer: (yes: boolean) => void };

export const useNotice = create<{ message: string; question: Question | null }>(() => ({ message: '', question: null }));

let timer: ReturnType<typeof setTimeout> | undefined;
/** Show one line at the bottom of the screen for a few seconds. */
export function say(message: string) {
  clearTimeout(timer);
  useNotice.setState({ message });
  timer = setTimeout(() => useNotice.setState({ message: '' }), 3500);
}

/** Ask before doing something that can't be undone. */
export const ask = (text: string, yes: string) =>
  new Promise<boolean>((resolve) => {
    useNotice.setState({ question: { text, yes, answer: (value) => { useNotice.setState({ question: null }); resolve(value); } } });
  });
