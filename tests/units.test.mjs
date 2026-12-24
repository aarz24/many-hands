import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Readable } from 'node:stream';
import { test } from 'node:test';
import { count, rows } from '../scripts/import-repair-data.mjs';
import { boardPosts, parseInvite, postReplies, showCode } from '../src/lib/board.ts';
import { markQuestions, punctuate } from '../src/lib/punctuate.mjs';
import { brokenItem, ITEM_KEYS } from '../src/packs/repair/detect.mjs';

const read = (path) => JSON.parse(readFileSync(new URL(`../src/${path}`, import.meta.url)));
const languages = read('i18n/languages.json').map(({ code }) => code);
const holes = (text) => (text.match(/\{\w+\}/g) ?? []).sort();

test('every language has every sentence, with the same blanks to fill in', () => {
  const english = read('i18n/en.json');
  for (const code of languages) {
    const words = read(`i18n/${code}.json`);
    assert.deepEqual(Object.keys(words), Object.keys(english), code);
    for (const key of Object.keys(english)) {
      assert.ok(words[key].trim(), `${code}.${key} is empty`);
      assert.deepEqual(holes(words[key]), holes(english[key]), `${code}.${key}`);
      if (code !== 'en') assert.ok(words[key] !== english[key] || key === 'code', `${code}.${key} is still in English`);
    }
  }
});

test('every item and reason in the repair data has a name in every language', () => {
  const words = read('packs/repair/words.json');
  const { items } = read('packs/repair/stats.json');
  assert.deepEqual(Object.keys(items).sort(), [...ITEM_KEYS].sort(), 'everything the app recognises has numbers, and the other way round');
  for (const code of languages) {
    for (const [item, { tried, fixed, barrier }] of Object.entries(items)) {
      assert.ok(words[code].items[item], `${code} has no word for ${item}`);
      assert.ok(tried >= 100 && fixed > 0 && fixed < tried, item);
      if (barrier) assert.ok(words[code].barriers[barrier], `${code} has no words for ${barrier}`);
    }
    for (const key of ['fact', 'why', 'source']) assert.deepEqual(holes(words[code][key]), holes(words.en[key]), `${code}.${key}`);
  }
});

test('recognises what is broken, and stays quiet otherwise', () => {
  const broken = {
    'My kettle is broken and I have a baby at home.': 'kettle',
    'The coffee machine stopped working': 'coffee_maker',
    "My phone won't charge": 'phone',
    'My laptop won’t turn on': 'laptop',
    'Can someone repair my bike?': 'bicycle',
    'My washing machine\'s broken. Is there anyone who can look tomorrow?': 'washing_machine',
    'The zip on my jacket is torn': 'clothing',
    'My rice cooker isn’t working': 'small_kitchen',
    'My speakers are broken': 'hifi',
    'My shaver does not turn on': 'shaver',
    'My necklace broke': 'jewellery',
    'My waffle iron is broken': 'small_kitchen',
    'My iron is broken': 'iron',
    'The TVs are broken': 'tv',
  };
  for (const [text, item] of Object.entries(broken)) assert.equal(brokenItem(text), item, text);
  assert.equal(brokenItem("My boiler's broken.", 'ar'), 'kettle', 'one word for both in Arabic');
  assert.equal(brokenItem("My boiler's broken.", 'en'), '');
  for (const text of [
    'Can I borrow a drill to fix my shelf?', 'Can you watch my dog? The leash is broken.',
    'I need a ladder for Saturday.', 'Can I borrow a kettle?', 'I have soup for four people tonight.', 'Someone to watch my dog',
    'Call my phone when you arrive', 'My arm is broken and I need a lift', '', undefined,
  ]) assert.equal(brokenItem(text), '', String(text));
});

test('invites work as links, codes, and codes with spaces and dashes', () => {
  assert.deepEqual(parseInvite('https://hands.example.org/j/ABCD2345'), { code: 'ABCD2345', server: 'https://hands.example.org' });
  assert.deepEqual(parseInvite(' http://192.168.1.4:8090/j/ABCD2345?x=1 '), { code: 'ABCD2345', server: 'http://192.168.1.4:8090' });
  assert.deepEqual(parseInvite('abcd-2345'), { code: 'ABCD2345' });
  assert.deepEqual(parseInvite('ab cd 23 45 extra'), { code: 'ABCD2345' });
  assert.equal(showCode('ABCD2345'), 'ABCD-2345');
  assert.equal(showCode('ABC'), 'ABC');
});

test('the board shows what the server says plus what this phone has not sent yet', () => {
  const post = (id, created, extra = {}) => ({ id, created, status: 'open', helper: '', body: id, ...extra });
  const posts = { a: post('a', '1'), b: post('b', '2'), c: post('c', '3', { status: 'done' }) };
  const outbox = [
    { id: 'd', type: 'posts', record: post('d', '4') },
    { id: 'x', type: 'act', post: 'a', action: 'help' },
    { id: 'y', type: 'act', post: 'gone', action: 'help' },
    { id: 'z', type: 'delete', post: 'b' },
    { id: 'e', type: 'posts', record: post('e', '5'), failed: true },
  ];
  const view = boardPosts(posts, outbox, 'me');
  assert.deepEqual(view.map(({ id, delivery, status }) => [id, delivery, status]), [
    ['e', 'failed', 'open'], ['d', 'waiting', 'open'], ['a', 'waiting', 'helping'], ['c', undefined, 'done'],
  ]);
  assert.equal(view[2].helper, 'me');
  assert.equal(posts.a.status, 'open', 'what the server said is left alone');

  const replies = postReplies({ r: { id: 'r', post: 'a', created: '2' }, s: { id: 's', post: 'b', created: '1' } }, [{ id: 'q', type: 'replies', record: { id: 'q', post: 'a', created: '3' } }], 'a');
  assert.deepEqual(replies.map(({ id, delivery }) => [id, delivery]), [['r', undefined], ['q', 'waiting']]);
});

test('puts back the question marks and full stops that speech leaves out', () => {
  for (const [lang, heard, written] of [
    ['id', 'ada yang bisa bantu memperbaiki mesin jahit saya', 'Ada yang bisa bantu memperbaiki mesin jahit saya?'],
    ['id', 'mesin cuci saya tidak menyala ada yang bisa bantu', 'Mesin cuci saya tidak menyala. Ada yang bisa bantu?'],
    ['id', 'saya punya tangga tapi apakah kamu bisa ambil sendiri', 'Saya punya tangga. Tapi apakah kamu bisa ambil sendiri?'],
    ['id', 'kamu bisa datang jam berapa', 'Kamu bisa datang jam berapa?'],
    ['id', 'boleh pinjam tangga untuk besok', 'Boleh pinjam tangga untuk besok?'],
    ['en', 'my fan is broken, can anyone help me fix it', 'My fan is broken. Can anyone help me fix it?'],
    ['en', 'I have a ladder but can you pick it up', 'I have a ladder. But can you pick it up?'],
    ['en', 'I can come at five is that okay', 'I can come at five is that okay?'],
    ['en', 'when can someone come to fix it', 'When can someone come to fix it?'],
    ['es', 'mi hervidor está roto alguien puede ayudarme', 'Mi hervidor está roto. ¿Alguien puede ayudarme?'],
    ['es', 'hola ¿alguien tiene una escalera', 'Hola ¿alguien tiene una escalera?'],
    ['pt', 'a que horas posso ir', 'A que horas posso ir?'],
    ['fr', "quand est-ce que quelqu'un peut m'aider", "Quand est-ce que quelqu'un peut m'aider\u00a0?"],
    ['ar', 'غلايتي معطلة هل يمكن لأحد أن يساعدني', 'غلايتي معطلة. هل يمكن لأحد أن يساعدني؟'],
    ['hi', 'आप कब आ सकते हैं', 'आप कब आ सकते हैं?'],
    ['tl', 'sira ang takure ko may makakatulong ba sa akin', 'Sira ang takure ko. May makakatulong ba sa akin?'],
    ['tr', 'yarın gelebilir misin', 'Yarın gelebilir misin?'],
  ]) {
    assert.equal(punctuate(heard, lang), written);
    assert.equal(punctuate(written, lang), written, 'what is already right stays as it is');
  }
  assert.equal(punctuate('Hola. necesito una escalera', 'es'), 'Hola. Necesito una escalera.', 'only the last sentence is touched');
  assert.equal(punctuate('  ', 'en'), '');
});

test('never turns a statement into a question', () => {
  for (const [lang, ...statements] of [
    ['id', 'tidak ada yang bisa bantu', 'sampai sekarang belum ada yang bisa bantu', 'kalau ada yang punya tangga saya mau pinjam',
      'semoga ada yang bisa bantu', 'siapa tahu ada yang butuh', 'saya tidak tahu apakah dia datang', 'kapan saja boleh',
      'boleh pinjam tangga saya', 'saya bisa bantu besok'],
    ['en', 'can help tomorrow', 'nobody can help until Friday', 'if anyone has a ladder I would like to borrow it', 'what a nice day',
      'the problem is someone took my ladder', 'I do not know what time works', 'have a ladder you can borrow'],
    ['es', 'si alguien puede ayudarme se lo agradezco', 'creo que alguien tiene una escalera', 'tienes que venir'],
    ['pt', 'quem puder ajudar me avise', 'já tem alguém ajudando'],
    ['fr', "si quelqu'un peut m'aider ce serait super", "je pense que quelqu'un a une échelle"],
    ['ar', 'شكرا لكل من يستطيع المساعدة'],
    ['hi', 'मेरी केतली टूट गई है'],
    ['tl', 'hindi ko alam kung may makakatulong ba sa akin'],
    ['tr', 'ne zaman istersen gel'],
  ]) for (const statement of statements) {
    assert.match(punctuate(statement, lang), /^[^.?؟।]+[.।]$/);
    assert.equal(markQuestions(statement, lang), statement);
  }
});

test('the translator is only given missing question marks, line by line', () => {
  assert.equal(markQuestions('kulkas saya rusak\nada yang bisa bantu 🙏\nterima kasih', 'id'), 'kulkas saya rusak\nAda yang bisa bantu? 🙏\nterima kasih');
  assert.equal(markQuestions('Ada yang bisa? 🙏', 'id'), 'Ada yang bisa? 🙏');
});

test('the repair data importer reads awkward CSV and counts only clear outcomes', async () => {
  const csv = '\ufeffid,product_category,repair_status,repair_barrier_if_end_of_life,problem\r\n1,Kettle,Fixed,,"says ""click"", then\nnothing"\r\n2,Kettle,Unknown,,\r\n3,Spaceship,Fixed,,x';
  const pieces = Readable.from([...csv].map(String)); // one character at a time, so every split is tested
  const parsed = [];
  for await (const row of rows(pieces)) parsed.push(row);
  assert.equal(parsed.length, 4);
  assert.equal(parsed[1][4], 'says "click", then\nnothing');

  const line = (category, status, barrier = '') => `1,${category},${status},${barrier},x\n`;
  const many = `id,product_category,repair_status,repair_barrier_if_end_of_life,problem\n${line('Kettle', 'Fixed').repeat(60)}${line('Kettle', 'End of life', 'Spare parts not available').repeat(50)}${line('Kettle', 'Unknown').repeat(9)}${line('Toaster', 'Fixed').repeat(20)}`;
  assert.deepEqual(await count([Readable.from([many])]), { kettle: { tried: 110, fixed: 60, barrier: 'parts_unavailable' } });
});
