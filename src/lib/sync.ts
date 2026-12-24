import './polyfill';
import PocketBase, { BaseAuthStore, ClientResponseError, type RecordModel } from 'pocketbase';
import { AppState, Platform } from 'react-native';
import { translate, type Lang } from '@/i18n';
import { newId } from './board';
import { say } from './notice';
import { downloadPhoto, findPhoto, keepPhoto, tidyPhotos, type Photo } from './photos';
import { announce } from './speech';
import { nobody, useStore, type Session } from './store';
import type { Action, Group, Job, Kind, Member, Post, Reply } from './types';

const { getState: get, setState: set } = useStore;

/** Where a group lives when the invite didn't say: this website, or the address the app was built with. */
export const homeServer = process.env.EXPO_PUBLIC_SERVER ?? (Platform.OS === 'web' ? window.location.origin : 'http://localhost:8090');

// The sign-in is kept in our own store, not the SDK's, so two seats can share a browser.
const pb = new PocketBase(homeServer, new BaseAuthStore());
pb.autoCancellation(false);

let cut = false; // the "no signal" switch on the /stage page
pb.beforeSend = (url, options) => {
  const giveUp = new AbortController();
  setTimeout(() => giveUp.abort(new Error('Too slow')), options.body instanceof FormData ? 90_000 : 12_000); // a photo takes longer
  const noSignal = async () => { throw new TypeError('No signal'); };
  return { url, options: { ...options, signal: giveUp.signal, ...(cut && { fetch: noSignal }) } };
};

const statusOf = (error: unknown) => (error instanceof ClientResponseError ? error.status : 0);

// ---------------------------------------------------------------- joining

type Entry = { token: string; record: RecordModel; meta: { group: Group } };

async function enter(path: string, body: object, server = homeServer) {
  pb.baseURL = server;
  const { token, record, meta } = await pb.send<Entry>(path, { method: 'POST', body: { ...body, lang: get().lang } });
  set({ ...nobody, session: { server, token, member: record.id }, group: meta.group, members: { [record.id]: toMember(record) }, online: true });
}

export const startGroup = (group: string, name: string) => enter('/api/mh/groups', { group, name });
export const joinGroup = (code: string, name: string, server?: string) => enter('/api/mh/join', { code, name }, server);

export async function peekGroup(code: string, server = homeServer) {
  const visitor = new PocketBase(server, new BaseAuthStore());
  return (await visitor.send<{ name: string }>(`/api/mh/groups/${code}`, { requestKey: null })).name;
}

/** Deletes this person and everything they wrote, here and on the server. */
export async function leaveGroup() {
  const { session } = get();
  if (session) await pb.collection('members').delete(session.member);
  set(nobody);
}

export async function inviteLink(code: string) {
  const { server } = get().session ?? { server: homeServer };
  // "localhost" means nothing to a phone, so ask for an address that does.
  const { url } = /\/\/(localhost|127\.0\.0\.1)/.test(server)
    ? await pb.send<{ url: string }>('/api/mh/address', {}).catch(() => ({ url: '' }))
    : { url: '' };
  return `${url || server}/j/${code}`;
}

// ---------------------------------------------------------------- what people do

const written = (body: string) => {
  const { session, lang } = get();
  return { id: newId(), author: session!.member, lang, body: body.trim(), translations: null, created: new Date().toISOString().replace('T', ' ') };
};

function queue(job: Job) {
  set((state) => ({ outbox: [...state.outbox, job] }));
  void flush();
}

export function addPost(kind: Kind, body: string, photo?: Photo | null) {
  const record: Post = { ...written(body), group: get().group!.id, kind, status: 'open', helper: '', item: '', photo: photo ? 'photo.jpg' : '' };
  if (photo) void keepPhoto(record.id, photo).catch(() => {}); // if this device won't store it, it is still here until the app closes
  queue({ id: record.id, type: 'posts', record });
  return record.id;
}

export function addReply(post: string, body: string) {
  const record: Reply = { ...written(body), post };
  queue({ id: record.id, type: 'replies', record });
}

export const act = (post: string, action: Action) => queue({ id: newId(), type: 'act', post, action });
export const deletePost = (post: string) => queue({ id: newId(), type: 'delete', post });

export function retry(id: string) {
  set((state) => ({ outbox: state.outbox.map((job) => (job.id === id ? { ...job, failed: false } : job)) }));
  void flush();
}
export const discard = (id: string) => set((state) => ({ outbox: state.outbox.filter((job) => job.id !== id) }));

export function setLang(lang: Lang) {
  set({ lang });
  if (get().session) void Promise.resolve(refreshing).then(refresh); // tells the server, which starts translating into it
}

// ---------------------------------------------------------------- the server's side of the board

const toMember = ({ id, name, lang }: RecordModel): Member => ({ id, name, lang });
const toGroup = ({ id, name, code, done }: RecordModel): Group => ({ id, name, code, done });
const toPost = ({ id, group, author, lang, body, translations, kind, status, helper, item, photo, created }: RecordModel): Post =>
  ({ id, group, author, lang, body, translations, kind, status, helper, item, photo, created });
const toReply = ({ id, post, author, lang, body, translations, created }: RecordModel): Reply =>
  ({ id, post, author, lang, body, translations, created });
const byId = <T extends { id: string }>(list: T[]) => Object.fromEntries(list.map((entry) => [entry.id, entry]));

const convert = { members: toMember, posts: toPost, replies: toReply };
type Table = keyof typeof convert;

// What changes here while a refresh is on its way is newer than what the refresh
// brings. So it is written down, and done again on top.
let meanwhile: (() => void)[] | undefined;
function change(doIt: () => void) {
  doIt();
  meanwhile?.push(doIt);
}

const put = (table: Table, record: RecordModel) =>
  change(() => set((state) => ({ [table]: { ...state[table], [record.id]: convert[table](record) } })));
const drop = (table: Table, id: string) =>
  change(() => set((state) => { const { [id]: _, ...rest } = state[table] as Record<string, never>; return { [table]: rest }; }));

let refreshing: Promise<void> | undefined;
/** Fetch the whole board. It is small: one group, and old posts are forgotten. */
export function refresh() {
  refreshing ??= (async () => {
    const { session, group } = get();
    if (!session || !group) return;
    const newer: (() => void)[] = [];
    meanwhile = newer;
    try {
      const [latest, members, posts, replies] = await Promise.all([
        pb.collection('groups').getOne(group.id),
        pb.collection('members').getFullList(),
        pb.collection('posts').getFullList(),
        pb.collection('replies').getFullList(),
      ]);
      if (get().session?.member !== session.member) return;
      set({
        online: true,
        group: toGroup(latest),
        members: byId(members.map(toMember)),
        posts: byId(posts.map(toPost)),
        replies: byId(replies.map(toReply)),
      });
      meanwhile = undefined;
      for (const again of newer) again();
      for (const record of [...posts, ...replies]) announce(record.id);
      const mine = members.find((member) => member.id === session.member);
      if (mine && mine.lang !== get().lang) await pb.collection('members').update(mine.id, { lang: get().lang });
    } catch (error) {
      const status = statusOf(error);
      if (status === 401 || status === 404) set(nobody); // the group or this member was deleted
      else if (status === 0 && get().session) set({ online: false });
    }
  })().finally(() => { refreshing = undefined; meanwhile = undefined; });
  return refreshing;
}

function receive(table: Table | 'groups', { action, record }: { action: string; record: RecordModel }) {
  if (table === 'groups') {
    if (action === 'update') change(() => set({ group: toGroup(record) }));
  } else if (action === 'delete') {
    if (record.id === get().session?.member) set(nobody);
    else drop(table, record.id);
  } else {
    put(table, record);
    announce(record.id);
  }
}

// ---------------------------------------------------------------- photos

const isHere = (id: string) => id in get().posts || get().outbox.some((job) => job.id === id);

const loading = new Map<string, Promise<string>>();
/** Where to show a post's photo from. It is downloaded once, and then stays on this device for as long as the post does. */
export function loadPhoto({ id, photo }: Post) {
  const started = loading.get(id) ?? (async () => {
    const kept = await findPhoto(id).catch(() => null);
    if (kept) return kept.uri;
    const token = await pb.files.getToken(); // only people in the group get one that opens this photo
    const downloaded = await downloadPhoto(pb.files.getURL({ collectionName: 'posts', id }, photo!, { token }));
    if (isHere(id)) await keepPhoto(id, downloaded).catch(() => {});
    return ((await findPhoto(id).catch(() => null)) ?? downloaded).uri;
  })().finally(() => loading.delete(id));
  loading.set(id, started);
  return started;
}

// Whichever way a post goes, its photo goes with it: deleted, forgotten, or because someone left.
let photos: string | undefined;
useStore.subscribe(({ ready, posts, outbox }) => {
  const now = [...Object.values(posts), ...outbox.map((job) => (job.type === 'posts' ? job.record : undefined))].flatMap((post) => (post?.photo ? post.id : [])).sort().join();
  if (!ready || now === photos) return;
  photos = now;
  void tidyPhotos(isHere).catch(() => {});
});

// ---------------------------------------------------------------- sending

async function deliver(job: Job) {
  if (job.type === 'act') {
    const { status, helper } = await pb.send<Post>(`/api/mh/posts/${job.post}/${job.action}`, { method: 'POST' });
    change(() => set((state) => {
      const post = state.posts[job.post];
      return post ? { posts: { ...state.posts, [post.id]: { ...post, status, helper } } } : state;
    }));
  } else if (job.type === 'delete') {
    await pb.collection('posts').delete(job.post);
    drop('posts', job.post);
  } else {
    // The id is made on this device, so sending twice can never make two copies.
    const { id, author, lang, body } = job.record;
    const rest = job.type === 'posts' ? { group: job.record.group, kind: job.record.kind, status: 'open' } : { post: job.record.post };
    const photo = job.type === 'posts' && job.record.photo ? (await findPhoto(id).catch(() => null))?.file : undefined;
    try {
      const record = await pb.collection(job.type).create({ id, author, lang, body, ...rest, photo });
      if (!get()[job.type][id]) put(job.type, record); // it can already be here, live and with translations
    } catch (error) {
      if (statusOf(error) !== 400) throw error;
      put(job.type, await pb.collection(job.type).getOne(id)); // it arrived last time, only the answer got lost
    }
  }
}

let flushing = false;
/** Send everything waiting, oldest first. Stops at the first sign of no signal and is called again later. */
async function flush() {
  if (flushing) return;
  flushing = true;
  try {
    for (let job; (job = get().outbox.find((waiting) => !waiting.failed)); ) {
      const { id, type } = job;
      try {
        await deliver(job);
        discard(id);
        set({ online: true });
      } catch (error) {
        const status = statusOf(error);
        if (status === 0) { set({ online: false }); return; }
        if (status === 429 || status >= 500) return;
        if (type === 'posts' || type === 'replies') {
          // Keep the words so they can try again, and carry on with the rest.
          set((state) => ({ outbox: state.outbox.map((other) => (other.id === id ? { ...other, failed: true } : other)) }));
        } else {
          discard(id);
          if (status === 409) say(translate(get().lang, 'taken'));
          await refresh();
        }
      }
    }
  } finally {
    flushing = false;
  }
}

// ---------------------------------------------------------------- staying up to date

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Keep the board live while someone is signed in. Returns a function that stops it. */
export function startSync(session: Session) {
  let running = true;
  let wasLive = false;
  pb.baseURL = session.server;
  pb.authStore.save(session.token);

  async function goLive() {
    while (running && !cut) {
      try {
        await Promise.all((['groups', 'members', 'posts', 'replies'] as const).map((table) =>
          pb.collection(table).subscribe('*', (event) => receive(table, event))));
        return; // from here the SDK reconnects by itself
      } catch {
        // Some networks and tunnels block live connections. tick() asks every two
        // seconds instead, and we try again now and then.
        await pb.realtime.unsubscribe().catch(() => {});
        await pause(20_000);
      }
    }
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  async function tick() {
    clearTimeout(timer);
    await flush();
    const live = pb.realtime.isConnected;
    if (!live || !wasLive || !get().online) await refresh();
    wasLive = live;
    clearTimeout(timer);
    if (running) timer = setTimeout(tick, live || !get().online ? 4000 : 2000);
  }

  async function renew() {
    const { token } = await pb.collection('members').authRefresh();
    const now = get().session;
    if (now?.member === session.member) set({ session: { ...now, token } });
  }

  function setCut(next: boolean) {
    if (cut === next) return;
    cut = next;
    if (cut) { void pb.realtime.unsubscribe().catch(() => {}); set({ online: false }); }
    else { void goLive(); void tick(); }
  }
  const onMessage = ({ origin, data }: MessageEvent) => {
    if (origin !== window.location.origin || !data?.manyHands) return;
    if ('cut' in data.manyHands) setCut(data.manyHands.cut);
    if ('lang' in data.manyHands) setLang(data.manyHands.lang);
  };
  const onOffline = () => set({ online: false });
  const onReturn = () => void tick();

  pb.realtime.onDisconnect = onReturn;
  void goLive();
  void tick();
  void renew().catch(() => {});
  const appState = AppState.addEventListener('change', (state) => { if (state === 'active') { wasLive = false; void tick(); } });
  if (Platform.OS === 'web') {
    window.addEventListener('message', onMessage);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onReturn);
  }

  return () => {
    running = false;
    clearTimeout(timer);
    appState.remove();
    pb.realtime.onDisconnect = undefined;
    void pb.realtime.unsubscribe().catch(() => {});
    pb.authStore.clear();
    if (Platform.OS === 'web') {
      window.removeEventListener('message', onMessage);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onReturn);
    }
  };
}
