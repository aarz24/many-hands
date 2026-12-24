import { requireOptionalNativeModule } from 'expo';
import * as Speech from 'expo-speech';
import type { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { language, translate, type Lang } from '@/i18n';
import { say } from './notice';
import { useStore } from './store';

// ---------------------------------------------------------------- reading aloud

/** Which message is being read right now. */
export const useSpeaking = create<{ id: string }>(() => ({ id: '' }));

// Some phones still use the old codes for Indonesian and Filipino.
const OLD_CODES: Record<string, string> = { in: 'id', tl: 'fil' };
const languageOf = (tag: string) => {
  const code = tag.toLowerCase().split(/[-_]/)[0] ?? '';
  return OLD_CODES[code] ?? code;
};

async function hasVoice(lang: Lang) {
  const voices = await Promise.race([
    Speech.getAvailableVoicesAsync(),
    new Promise<[]>((resolve) => setTimeout(() => resolve([]), 1000)), // some browsers never answer
  ]).catch(() => []);
  if (!voices.length) return true; // unknown, so just try
  return voices.some((voice) => languageOf(voice.language) === languageOf(language(lang).speech));
}

export async function read(id: string, text: string, lang: Lang) {
  await Speech.stop();
  if (useSpeaking.getState().id === id) return useSpeaking.setState({ id: '' });
  if (!(await hasVoice(lang))) return say(translate(useStore.getState().lang, 'noVoice'));
  useSpeaking.setState({ id });
  const finish = () => { if (useSpeaking.getState().id === id) useSpeaking.setState({ id: '' }); };
  Speech.speak(text, { language: language(lang).speech, onDone: finish, onStopped: finish, onError: finish });
}

// For people who would rather listen: read new messages from others as soon as
// they are available in this person's language.
const heard = new Set<string>();
const opened = new Date().toISOString().replace('T', ' ');

export function announce(id: string) {
  const { readAloud, lang, posts, replies, session } = useStore.getState();
  const message = posts[id] ?? replies[id];
  if (!message || heard.has(id)) return;
  if (!readAloud || message.author === session?.member || message.created < opened) { heard.add(id); return; }
  const text = message.lang === lang ? message.body : message.translations?.[lang];
  if (!text) return; // not translated yet, so wait for the next update
  heard.add(id);
  Speech.speak(text, { language: language(lang).speech });
}

// ---------------------------------------------------------------- speaking instead of typing

type Recognizer = typeof ExpoSpeechRecognitionModule;

// Optional on phones, so the app still opens inside Expo Go, which lacks it.
const recognizer: Recognizer | null = Platform.OS === 'web'
  ? require('expo-speech-recognition').ExpoSpeechRecognitionModule
  : requireOptionalNativeModule<Recognizer>('ExpoSpeechRecognition');

export const canDictate = Boolean(recognizer?.isRecognitionAvailable());

/** Turns speech into text. `onWords` gets the words so far, again and again, until they are final. */
export function useDictation(lang: Lang, onWords: (words: string, final: boolean) => void) {
  const [listening, setListening] = useState(false);
  const handler = useRef(onWords);
  handler.current = onWords;

  useEffect(() => {
    if (!recognizer) return;
    const listeners = [
      recognizer.addListener('result', (event) => handler.current(event.results[0]?.transcript ?? '', event.isFinal)),
      recognizer.addListener('end', () => setListening(false)),
      recognizer.addListener('error', (event) => {
        setListening(false);
        if (event.error !== 'aborted' && event.error !== 'no-speech') say(translate(useStore.getState().lang, 'noMic'));
      }),
    ];
    return () => { listeners.forEach((listener) => listener.remove()); recognizer.abort(); };
  }, []);

  async function toggle() {
    if (!recognizer) return;
    if (listening) return recognizer.stop();
    await Speech.stop();
    const { granted } = Platform.OS === 'web' ? { granted: true } : await recognizer.requestPermissionsAsync();
    if (!granted) return say(translate(useStore.getState().lang, 'noMic'));
    setListening(true);
    recognizer.start({ lang: language(lang).speech, interimResults: true, addsPunctuation: true });
  }

  return { listening, toggle };
}
