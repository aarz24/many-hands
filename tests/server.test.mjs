import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { get } from 'node:http';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import PocketBase from 'pocketbase';
import { tiny } from './helpers/photo.mjs';
import { device, newId, startServer, until } from './helpers/server.mjs';

let server, ana, omar, stranger;
const fails = (promise, status) => assert.rejects(promise, (error) => {
  assert.equal(error.status, status, `expected ${status}, got ${error.status}: ${error.message}`);
  return true;
});

before(async () => {
  server = await startServer();
  ana = await device(server.url, '/api/mh/groups', { group: '  Calle   Olmo ', name: 'Ana', lang: 'es' });
  omar = await device(server.url, '/api/mh/join', { code: ana.group.code, name: 'Omar', lang: 'ar' });
  stranger = await device(server.url, '/api/mh/groups', { group: 'Somewhere else', name: 'Eve', lang: 'en' });
});
after(() => server?.stop());

test('a group gets a tidy name and an 8 letter code', () => {
  assert.equal(ana.group.name, 'Calle Olmo');
  assert.match(ana.group.code, /^[A-HJ-NP-Z2-9]{8}$/);
  assert.equal(omar.group.id, ana.group.id);
});

test('codes work however people type them, and wrong ones do not', async () => {
  const { code } = ana.group;
  const typed = await device(server.url, '/api/mh/join', { code: ` ${code.slice(0, 4).toLowerCase()}-${code.slice(4)} `, lang: 'en' });
  assert.equal(typed.group.id, ana.group.id);
  await typed.pb.collection('members').delete(typed.me.id);
  await fails(device(server.url, '/api/mh/join', { code: 'AAAAAAAA', lang: 'en' }), 404);
  await fails(device(server.url, '/api/mh/join', { code: '', lang: 'en' }), 404);
});

test('nothing asks for or stores an email address', async () => {
  const members = await ana.pb.collection('members').getFullList();
  assert.deepEqual(members.map((m) => m.name).sort(), ['Ana', 'Omar']);
  for (const member of members) assert.ok(!member.email, 'no email');
});

test('outsiders see nothing', async () => {
  const post = await ana.post('need', 'Necesito una escalera');
  const reply = await omar.reply(post, 'عندي سلم');
  const nobody = new PocketBase(server.url);
  nobody.autoCancellation(false);
  for (const pb of [stranger.pb, nobody]) {
    for (const [collection, id] of [['posts', post.id], ['replies', reply.id], ['members', ana.me.id], ['groups', ana.group.id]]) {
      await fails(pb.collection(collection).getOne(id), 404);
      const list = await pb.collection(collection).getFullList();
      assert.ok(!list.some((record) => record.id === id), `${collection} leaked`);
    }
  }
  await fails(stranger.act(post, 'help'), 404);
  await fails(stranger.reply(post, 'hello'), 400);
  await fails(nobody.send(`/api/mh/posts/${post.id}/help`, { method: 'POST' }), 401);
});

test('nobody can fake a post or a reply', async () => {
  const post = await ana.post('need', 'Busco una olla grande');
  await fails(omar.post('need', 'x', { author: ana.me.id }), 400);
  await fails(stranger.post('need', 'x', { group: ana.group.id }), 400);
  await fails(omar.post('need', 'x', { status: 'done' }), 400);
  await fails(omar.post('need', 'x', { helper: ana.me.id }), 400);
  await fails(omar.post('need', 'x', { translations: { es: 'mentira' } }), 400);
  await fails(omar.post('need', 'x', { item: 'kettle' }), 400);
  await fails(omar.reply(post, 'x', { author: ana.me.id }), 400);
  await fails(omar.reply(post, 'x', { translations: { es: 'mentira' } }), 400);
  await fails(omar.post('need', 'x'.repeat(501)), 400);
  await fails(omar.pb.collection('posts').update(post.id, { body: 'cambiado' }), 403);
  await fails(ana.pb.collection('posts').update(post.id, { status: 'done' }), 403);
  await fails(omar.pb.collection('posts').delete(post.id), 404);
  await fails(omar.pb.collection('members').update(omar.me.id, { group: stranger.group.id }), 404);
  await fails(omar.pb.collection('members').update(ana.me.id, { name: 'Nope' }), 404);
  await fails(omar.pb.collection('members').create({ group: ana.group.id, lang: 'en', password: '12345678', passwordConfirm: '12345678' }), 403);
});

const jpeg = (bytes = tiny) => new File([bytes], 'photo.jpg', { type: 'image/jpeg' });

test('only the group can open a photo', async () => {
  const post = await ana.post('need', 'Mi hervidor está roto', { photo: jpeg() });
  const open = async (token) => fetch(ana.pb.files.getURL(post, post.photo, { token }));
  const seen = await open(await omar.pb.files.getToken());
  assert.equal(seen.status, 200);
  assert.deepEqual(Buffer.from(await seen.arrayBuffer()), tiny);
  assert.equal((await open('')).status, 404);
  assert.equal((await open(ana.pb.authStore.token)).status, 404, 'a sign-in does not work as a link');
  assert.equal((await open(await stranger.pb.files.getToken())).status, 404);
  const translated = await until(async () => { const now = await omar.pb.collection('posts').getOne(post.id); return now.translations?.ar && now; }, 'the translation');
  assert.equal(translated.photo, post.photo, 'translating leaves the photo alone');
});

test('only a real photo of a reasonable size is taken, and only with a new post', async () => {
  await fails(ana.post('need', 'x', { photo: jpeg('<script>alert(1)</script>') }), 400);
  await fails(ana.post('need', 'x', { photo: jpeg(Buffer.concat([tiny, Buffer.alloc(2_000_000)])) }), 400);
  const post = await ana.post('need', 'Busco una silla');
  assert.equal(post.photo, '');
  for (const { pb } of [ana, omar]) await fails(pb.collection('posts').update(post.id, { photo: jpeg() }), 403);
});

test('a photo is deleted with its post, and with the person who posted it', async () => {
  const guest = await device(server.url, '/api/mh/join', { code: ana.group.code, name: 'Guest', lang: 'es' });
  const [one, two] = [await guest.post('offer', 'Una mesa', { photo: jpeg() }), await guest.post('offer', 'Una lámpara', { photo: jpeg() })];
  const storage = join(server.dataDir, 'storage');
  const kept = ({ photo }) => existsSync(storage) && readdirSync(storage, { recursive: true }).some((file) => file.includes(photo));
  assert.ok(kept(one) && kept(two));
  await guest.pb.collection('posts').delete(one.id);
  await until(() => !kept(one), 'the first photo to go', 5000);
  assert.ok(kept(two));
  await guest.pb.collection('members').delete(guest.me.id);
  await until(() => !kept(two), 'the second photo to go', 5000);
});

test('sending the same post twice keeps one copy', async () => {
  const id = newId();
  await ana.post('offer', 'Regalo plantas', { id });
  await fails(ana.post('offer', 'Regalo plantas', { id }), 400);
  assert.equal((await ana.pb.collection('posts').getFullList({ filter: 'body = "Regalo plantas"' })).length, 1);
});

test('helping, finishing and reopening', async () => {
  const lena = await device(server.url, '/api/mh/join', { code: ana.group.code, name: 'Lena', lang: 'en' });
  const done = async () => (await ana.pb.collection('groups').getOne(ana.group.id)).done;
  const start = await done();
  const post = await ana.post('need', 'Ayuda con las bolsas');
  await fails(ana.act(post, 'help'), 400);
  await fails(omar.act(post, 'done'), 403);
  assert.deepEqual(await omar.act(post, 'help'), { id: post.id, status: 'helping', helper: omar.me.id });
  await omar.act(post, 'help'); // a repeat after a lost connection is fine
  await fails(lena.act(post, 'help'), 409);
  await fails(lena.act(post, 'reopen'), 403);
  await omar.act(post, 'done');
  await ana.act(post, 'done');
  assert.equal(await done(), start + 1, 'counted once');
  assert.deepEqual(await ana.act(post, 'reopen'), { id: post.id, status: 'open', helper: '' });
  assert.equal(await done(), start);
  await fails(ana.act(post, 'explode'), 404);
  await lena.pb.collection('members').delete(lena.me.id);
});

test('a post is translated for everyone, and the broken item is recognised', async () => {
  const post = await ana.post('need', 'Se me rompió el hervidor y tengo un bebé en casa');
  const read = () => omar.pb.collection('posts').getOne(post.id);
  const done = await until(async () => { const record = await read(); return record.translations?.ar && record; }, 'Arabic');
  assert.match(done.translations.en, /kettle/i);
  assert.match(done.translations.ar, /[\u0600-\u06ff]/);
  assert.equal(done.item, 'kettle');
  assert.equal(done.body, 'Se me rompió el hervidor y tengo un bebé en casa', 'the original is untouched');

  const reply = await omar.reply(post, 'يمكنني إصلاحها غدا');
  const answered = await until(async () => { const record = await ana.pb.collection('replies').getOne(reply.id); return record.translations?.es && record; }, 'Spanish');
  assert.match(answered.translations.es, /mañana/i);
});

test('someone joining with a new language gets the open posts in it', async () => {
  const post = await ana.post('offer', 'Tengo sopa para cuatro personas');
  const budi = await device(server.url, '/api/mh/join', { code: ana.group.code, name: 'Budi', lang: 'id' });
  const seen = await until(async () => { const record = await budi.pb.collection('posts').getOne(post.id); return record.translations?.id && record; }, 'Indonesian');
  assert.match(seen.translations.id, /sup/i);
  await budi.pb.collection('members').delete(budi.me.id);
});

test('leaving deletes the person and everything they wrote', async () => {
  const tess = await device(server.url, '/api/mh/join', { code: ana.group.code, name: 'Tess', lang: 'en' });
  const hers = await tess.post('need', 'A ride on Friday');
  const mine = await ana.post('need', 'Clases de inglés');
  const reply = await tess.reply(mine, 'I can teach you');
  await tess.pb.collection('members').delete(tess.me.id);
  await fails(ana.pb.collection('posts').getOne(hers.id), 404);
  await fails(ana.pb.collection('replies').getOne(reply.id), 404);
  await ana.pb.collection('posts').getOne(mine.id);
});

test('a broken item is recognised in a group that only speaks English', async () => {
  const sam = await device(server.url, '/api/mh/groups', { group: 'Elm 3', name: 'Sam', lang: 'en' });
  const post = await sam.post('need', 'My toaster is broken. Can anyone fix it?');
  await until(async () => (await sam.pb.collection('posts').getOne(post.id)).item === 'toaster', 'the item');
});

test('phones are told the public address only by the computer running the server', async () => {
  const own = await startServer({ PUBLIC_URL: 'https://hands.example.org' });
  try {
    const { port } = new URL(own.url);
    const ask = (host) => new Promise((resolve, reject) => {
      get({ host: '127.0.0.1', port, path: '/api/mh/address', headers: { host } }, async (response) => {
        let body = '';
        for await (const chunk of response) body += chunk;
        resolve(JSON.parse(body).url);
      }).on('error', reject);
    });
    assert.equal(await ask(`localhost:${port}`), 'https://hands.example.org');
    assert.equal(await ask('somewhere-else.example.org'), '');
  } finally {
    await own.stop();
  }
});

test('the translator password can never be mistaken for a command line option', () => {
  assert.match(JSON.parse(readFileSync(`${server.dataDir}/translator.json`)).password, /^[0-9a-f]{48}$/);
});

test('a newcomer can read finished posts and their replies too', async () => {
  const hana = await device(server.url, '/api/mh/groups', { group: 'Birch 2', name: 'Hana', lang: 'en' });
  const post = await hana.post('need', 'I need a ladder for Saturday.');
  await hana.reply(post, 'Thank you very much.');
  const luz = await device(server.url, '/api/mh/join', { code: hana.group.code, name: 'Luz', lang: 'es' });
  await luz.act(post, 'help');
  await luz.act(post, 'done');
  const deniz = await device(server.url, '/api/mh/join', { code: hana.group.code, name: 'Deniz', lang: 'tr' });
  await until(async () => (await deniz.pb.collection('posts').getOne(post.id)).translations?.tr, 'the finished post in Turkish');
  await until(async () => (await deniz.pb.collection('replies').getFirstListItem('')).translations?.tr, 'its reply in Turkish');
});

// Last, because it really does lock this computer out for a minute.
test('trying codes at random gets cut off', async () => {
  const guesses = await Promise.all(Array.from({ length: 330 }, () => fetch(`${server.url}/api/mh/join`, { method: 'POST', body: new URLSearchParams({ code: 'AAAAAAAA' }) }).then(({ status }) => status)));
  assert.ok(guesses.includes(404) && guesses.includes(429), `got ${[...new Set(guesses)]}`);
});
