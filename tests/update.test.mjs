// What an update does with messages that are on the board already.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import PocketBase from 'pocketbase';
import { ensurePocketBase } from '../server/pocketbase.mjs';
import { device, root, startServer, until } from './helpers/server.mjs';

test('Indonesian messages from before get the better translation, and nothing else changes', async (t) => {
  let server = await startServer();
  t.after(() => server.stop());
  const sari = await device(server.url, '/api/mh/groups', { group: 'RT 05', name: 'Sari', lang: 'id' });
  const ana = await device(server.url, '/api/mh/join', { code: sari.group.code, name: 'Ana', lang: 'es' });
  const said = 'kipas angin saya mati Ada yang punya kipas cadangan malam ini';
  const fan = await sari.post('need', said);
  const ladder = await ana.post('need', 'Necesito una escalera');
  const reply = await sari.reply(ladder, 'kamu boleh pinjam punya saya');
  const read = (collection, { id }) => sari.pb.collection(collection).getOne(id);
  const translated = (collection, message) => until(async () => { const now = await read(collection, message); return now.translations?.en && now; }, 'the translation');
  await Promise.all([translated('posts', fan), translated('posts', ladder), translated('replies', reply)]);

  // What the first version had made of them.
  const admin = new PocketBase(server.url);
  const { email, password } = JSON.parse(readFileSync(join(server.dataDir, 'translator.json'), 'utf8'));
  await admin.collection('_superusers').authWithPassword(email, password);
  await admin.collection('posts').update(fan.id, { translations: { en: "my fan is off There's got a spare fan tonight", es: 'viejo' }, item: '' });
  await admin.collection('replies').update(reply.id, { translations: { en: 'You can borrow me', es: 'viejo' } });
  await admin.collection('posts').update(ladder.id, { translations: { en: 'kept', id: 'kept' } });
  await server.stop({ keepData: true });
  execFileSync(await ensurePocketBase(root), ['migrate', 'down', '2', '--dir', server.dataDir, '--migrationsDir', join(root, 'server/migrations')], { input: 'y\n' });

  server = await startServer({}, server.dataDir);
  sari.pb.baseURL = server.url;
  const again = await translated('posts', fan);
  assert.equal(again.translations.en, 'My electric fan stopped working. Does anyone have a spare electric fan tonight?');
  assert.ok(again.translations.es && again.translations.es !== 'viejo');
  assert.equal(again.item, 'fan');
  assert.equal(again.body, said, 'what was said stays as it was');
  assert.equal((await translated('replies', reply)).translations.en, 'You can borrow mine');
  assert.equal((await read('posts', ladder)).translations.en, 'kept');
});
