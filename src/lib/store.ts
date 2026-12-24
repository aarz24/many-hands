import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { deviceLanguage, type Lang } from '@/i18n';
import type { Group, Job, Kind, Member, Post, Reply } from './types';

export type Session = { server: string; token: string; member: string };

/** Everything kept on this device, so the app opens and works without signal. */
export type Saved = {
  lang: Lang;
  readAloud: boolean;
  session: Session | null;
  group: Group | null;
  members: Record<string, Member>;
  posts: Record<string, Post>;
  replies: Record<string, Reply>;
  outbox: Job[];
  /** What someone was writing when they opened the camera: a phone short of memory may close the app behind it. */
  draft: { kind: Kind; text: string } | null;
};

type State = Saved & { ready: boolean; online: boolean };

export const nobody = { session: null, group: null, members: {}, posts: {}, replies: {}, outbox: [], draft: null } satisfies Partial<Saved>;

export const useStore = create<State>(() => ({ lang: deviceLanguage(), readAloud: false, ...nobody, ready: false, online: true }));

// The two phones on the /stage page share one browser, so each keeps its own data.
const seat = Platform.OS === 'web' && /^seat-[ab]$/.test(window.name) ? `${window.name}/` : '';
export const storageKey = (seatName = '') => `${seatName ? `${seatName}/` : seat}many-hands`;

export async function loadStore() {
  let saved: Partial<Saved> = {};
  try {
    saved = JSON.parse((await AsyncStorage.getItem(storageKey())) ?? '{}');
  } catch { /* start fresh rather than not start */ }
  useStore.setState({ ...saved, ready: true });
}

const KEEP = ['lang', 'readAloud', 'session', 'group', 'members', 'posts', 'replies', 'outbox', 'draft'] as const;

function save() {
  const state = useStore.getState();
  void AsyncStorage.setItem(storageKey(), JSON.stringify(Object.fromEntries(KEEP.map((key) => [key, state[key]])))).catch(() => {});
}

let timer: ReturnType<typeof setTimeout> | undefined;
useStore.subscribe((state, before) => {
  if (!before.ready || KEEP.every((key) => state[key] === before[key])) return;
  clearTimeout(timer);
  // Things only this device knows are saved at once. The rest can wait a moment.
  if (state.outbox !== before.outbox || state.session !== before.session || state.lang !== before.lang || state.draft !== before.draft) save();
  else timer = setTimeout(save, 400);
});
