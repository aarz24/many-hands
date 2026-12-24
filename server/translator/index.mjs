// Watches for new posts and replies and adds each language the group uses.
// A message shows up at once in its own language; the others land moments later.
import { EventSource } from 'eventsource';
import PocketBase, { ClientResponseError } from 'pocketbase';
import { join } from 'node:path';
import { createLocalTranslator } from './local.mjs';
import { createClaudeTranslator } from './claude.mjs';
import { brokenItem } from '../../src/packs/repair/detect.mjs';

globalThis.EventSource = EventSource;

const { SERVER_URL, TRANSLATOR_EMAIL, TRANSLATOR_PASSWORD, DATA_DIR } = process.env;
const pb = new PocketBase(SERVER_URL);
pb.autoCancellation(false);

const report = (error) => console.error(`[translator] ${error.message}`);
const local = await createLocalTranslator({
  cacheDir: join(DATA_DIR, 'models'),
  onLanguage: () => void sweep().catch(report), // messages were waiting for it
});
const claude = process.env.ANTHROPIC_API_KEY ? createClaudeTranslator() : null;
console.log(`Translating with ${(claude ?? local).name}`);

async function translate(job) {
  if (claude) {
    try {
      return await claude.translate(job);
    } catch (error) {
      console.error(`[translator] ${error.message}. Using the local models for this one.`);
    }
  }
  return local.translate(job);
}

const signIn = () => pb.collection('_superusers').authWithPassword(TRANSLATOR_EMAIL, TRANSLATOR_PASSWORD);

// One message at a time. What someone just wrote goes before catching up on older
// messages, so a newcomer with a new language doesn't hold up a conversation. The
// lists hold names, not contents, so asking twice still translates only once.
const fresh = new Map();
const backlog = new Map();
let working = false;

function enqueue(list, collection, id, groupId) {
  list.set(`${collection}/${id}`, { collection, id, groupId });
  void work();
}

async function work() {
  if (working) return;
  working = true;
  for (let list; (list = [fresh, backlog].find(({ size }) => size)); ) {
    const [key, job] = list.entries().next().value;
    list.delete(key);
    try {
      await handle(job);
    } catch (error) {
      if (error instanceof ClientResponseError && error.status === 404) continue; // deleted meanwhile
      console.error(`[translator] ${key}: ${error.message}`); // the sweep below tries again
    }
  }
  working = false;
}

const languagesOf = async (groupId) => {
  const members = await pb.collection('members').getFullList({ filter: pb.filter('group = {:groupId}', { groupId }), fields: 'lang' });
  return new Set(members.map((member) => member.lang));
};

async function handle({ collection, id, groupId }) {
  const record = await pb.collection(collection).getOne(id);
  const parent = collection === 'replies' ? await pb.collection('posts').getOne(record.post) : null;
  const have = record.translations ?? {};
  const wanted = [...(await languagesOf(groupId ?? parent?.group ?? record.group)), 'en'];
  const to = [...new Set(wanted)].filter((lang) => lang !== record.lang && !(lang in have));
  if (!to.length && record.translations) return;

  const job = { text: record.body, from: record.lang, to, kind: parent ? 'reply' : record.kind, context: parent?.body };
  const added = to.length ? await translate(job) : {};
  const translations = { ...have, ...added };
  // When everyone reads the same language there is nothing to translate, but the
  // message still gets looked at once, for the repair feature.
  const english = record.lang === 'en' ? record.body : translations.en;
  const isFirstLook = !record.translations && english !== undefined;
  if (!Object.keys(added).length && !isFirstLook) return; // its language is still being downloaded

  const change = { translations };
  if (collection === 'posts' && !record.item && english) change.item = brokenItem(english, record.lang);
  await pb.collection(collection).update(id, change);
}

/** Queue anything still missing a language: after a restart, or when someone joins with a new one. */
async function sweep(groupId) {
  const within = (field) => (groupId ? pb.filter(`${field} = {:groupId}`, { groupId }) : '');
  // Open posts first, then the ones being helped with, then finished ones.
  const posts = await pb.collection('posts').getFullList({ filter: within('group'), sort: '-status,-created', fields: 'id,group,lang,translations' });
  const replies = await pb.collection('replies').getFullList({ filter: within('post.group'), sort: '-created', fields: 'id,post,lang,translations' });
  const groupOf = new Map(posts.map((post) => [post.id, post.group]));
  const languages = new Map();
  for (const [collection, messages] of [['posts', posts], ['replies', replies]]) {
    for (const { id, group, post, lang, translations } of messages) {
      const where = group ?? groupOf.get(post);
      if (!where) continue; // its post is newer than this sweep
      if (!languages.has(where)) languages.set(where, await languagesOf(where));
      const missing = [...languages.get(where), 'en'].some((wanted) => wanted !== lang && !(wanted in (translations ?? {})));
      if (missing || !translations) enqueue(backlog, collection, id, where);
    }
  }
}

async function watch() {
  await signIn();
  await pb.collection('posts').subscribe('*', ({ action, record }) => action === 'create' && enqueue(fresh, 'posts', record.id, record.group));
  await pb.collection('replies').subscribe('*', ({ action, record }) => action === 'create' && enqueue(fresh, 'replies', record.id));
  await pb.collection('members').subscribe('*', async ({ action, record }) => {
    if (action === 'delete') return;
    if (!claude) void local.prepare(record.lang).catch(report);
    await sweep(record.group).catch(report);
  });
}

await watch();
await sweep();
console.log('Translator ready');
if (!claude) {
  // Start the engines this computer needs, so the first message is quick too.
  const members = await pb.collection('members').getFullList({ fields: 'lang' });
  for (const lang of new Set(members.map((member) => member.lang))) void local.prepare(lang).catch(report);
}

// Safety net: renew the sign-in and pick up anything a dropped connection missed.
setInterval(async () => {
  try {
    if (!pb.authStore.isValid) await signIn();
    await sweep();
  } catch (error) {
    report(error);
  }
}, 60_000);
