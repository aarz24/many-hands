import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Readable } from 'node:stream';
import { test } from 'node:test';
import { count, rows } from '../scripts/import-repair-data.mjs';
import { clearer } from '../server/translator/household.mjs';
import { boardPosts, parseInvite, postReplies, showCode } from '../src/lib/board.ts';
import { asQuestion, punctuate } from '../src/lib/punctuate.mjs';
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
    "My rice cooker won't turn on. Can anyone lend one for a bit?": 'small_kitchen',
    'I have a sewing machine. It is broken.': 'sewing_machine',
    'Does anyone have time to fix my fan?': 'fan',
    'My waffle iron is broken': 'small_kitchen',
    'My iron is broken': 'iron',
    'The TVs are broken': 'tv',
  };
  for (const [text, item] of Object.entries(broken)) assert.equal(brokenItem(text), item, text);
  assert.equal(brokenItem("My boiler's broken.", 'ar'), 'kettle', 'one word for both in Arabic');
  assert.equal(brokenItem("My boiler's broken.", 'en'), '');
  for (const text of [
    'Can I borrow a drill to fix my shelf?', "My mother's heater is dead. Does anyone have a fan?", 'Can you watch my dog? The leash is broken.',
    'I need a ladder for Saturday.', 'Can I borrow a kettle?', 'I have soup for four people tonight.', 'Someone to watch my dog',
    'Call my phone when you arrive', 'My arm is broken and I need a lift', '', undefined,
  ]) assert.equal(brokenItem(text), '', String(text));
});

test('English words with two meanings are made clear, and all others are left alone', () => {
  for (const [said, clear] of Object.entries({
    'My fan died.': 'My electric fan stopped working.',
    'I have a fan.': 'I have an electric fan.',
    'My iron is broken.': 'My electric iron is broken.',
    'I have two torches.': 'I have two flashlights.',
    'Can someone watch my two kids?': 'Can someone look after my two kids?',
    'I can walk your dog.': 'I can take your dog for a walk.',
    'I need a hand moving a sofa.': 'I need help moving a sofa.',
    'I need a hand with the sofa.': 'I need help with the sofa.',
    'My toilet is blocked.': 'My toilet is clogged.',
    'Can I borrow a power drill?': 'Can I borrow an electric drill?',
  })) assert.equal(clearer(said), clear);
  for (const text of [
    "I'm a big fan of soup.", 'Football fans are welcome.', 'We have an iron gate to paint.', 'Can you iron my shirts?', 'Tap on the window.', 'Mind the step.',
    'Watch out for the dog.', 'I need a watch for my son.', 'My hand hurts.', 'I need a hand saw.', 'Our neighbour died last week.', 'My cat is dead.', 'He blocked my number.',
  ]) assert.equal(clearer(text), text);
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

const letters = (text) => text.replace(/[^\p{L}\p{M}\p{N}]/gu, '').toLowerCase();

test('puts back the question marks and full stops that speech leaves out', () => {
  for (const [lang, heard, written] of [
    // What Chrome and a real phone wrote down when someone said this.
    ['id', 'Ada yang bisa bantu memperbaiki mesin jahit saya yang rusak', 'Ada yang bisa bantu memperbaiki mesin jahit saya yang rusak?'],
    ['id', 'mesin jahit aku rusak Ada yang bisa bantu membetulkannya', 'Mesin jahit aku rusak. Ada yang bisa bantu membetulkannya?'],
    ['id', 'mesin pemotong rumput saya rusak Apakah ada seseorang yang bisa meminjamkan mesin pemotong rumputnya kepada saya',
      'Mesin pemotong rumput saya rusak. Apakah ada seseorang yang bisa meminjamkan mesin pemotong rumputnya kepada saya?'],
    ['id', 'kipas angin saya mati Ada yang punya kipas cadangan malam ini', 'Kipas angin saya mati. Ada yang punya kipas cadangan malam ini?'],
    ['id', 'rice cooker Saya tidak menyala anak saya lapar ada yang bisa pinjamkan sebentar', 'Rice cooker Saya tidak menyala. Anak saya lapar. Ada yang bisa pinjamkan sebentar?'],
    ['id', 'ada yang bisa bantu saya butuh tangga', 'Ada yang bisa bantu? Saya butuh tangga'],
    ['id', 'karena kipas saya mati saya tidak bisa tidur ada yang bisa bantu', 'Karena kipas saya mati saya tidak bisa tidur. Ada yang bisa bantu?'],
    ['id', 'apakah ada yang bisa bantu saya pindahan', 'Apakah ada yang bisa bantu saya pindahan?'],
    ['id', 'bisa bantu saya angkat lemari', 'Bisa bantu saya angkat lemari?'],
    ['id', 'bisa tolong jaga anak saya sebentar', 'Bisa tolong jaga anak saya sebentar?'],
    ['id', 'siapa yang bisa bantu pasang gas', 'Siapa yang bisa bantu pasang gas?'],
    ['id', 'keran di dapur bocor ada yang punya kunci inggris', 'Keran di dapur bocor. Ada yang punya kunci inggris?'],
    ['id', 'hari Minggu ada yang bisa bantu pindahan', 'Hari Minggu ada yang bisa bantu pindahan?'],
    ['id', 'saya punya tangga tapi apakah kamu bisa ambil sendiri', 'Saya punya tangga. Tapi apakah kamu bisa ambil sendiri?'],
    ['id', 'kamu bisa datang jam berapa', 'Kamu bisa datang jam berapa?'],
    ['id', 'layar HP aku pecah', 'Layar HP aku pecah.'],
    ['id', 'anak saya sakit saya tidak bisa datang', 'Anak saya sakit. Saya tidak bisa datang'],
    ['en', 'my fan is broken, can anyone help me fix it', 'My fan is broken. Can anyone help me fix it?'],
    ['en', 'on Sunday morning can anyone help me move', 'On Sunday morning can anyone help me move?'],
    ['en', 'I have a ladder but can you pick it up', 'I have a ladder but can you pick it up?'],
    ['en', 'when can someone come to fix it', 'When can someone come to fix it?'],
    ['es', 'mi hervidor está roto alguien puede ayudarme', 'Mi hervidor está roto. ¿Alguien puede ayudarme?'],
    ['es', 'hola ¿alguien tiene una escalera', 'Hola ¿alguien tiene una escalera?'],
    ['pt', 'minha chaleira quebrou alguém pode me ajudar', 'Minha chaleira quebrou. Alguém pode me ajudar?'],
    ['fr', "ma bouilloire est cassée quelqu'un peut m'aider", "Ma bouilloire est cassée. Quelqu'un peut m'aider\u00a0?"],
    ['ar', 'غلايتي معطلة هل يمكن لأحد أن يساعدني', 'غلايتي معطلة. هل يمكن لأحد أن يساعدني؟'],
    ['hi', 'मेरी केतली टूट गई है क्या कोई इसे ठीक कर सकता है', 'मेरी केतली टूट गई है। क्या कोई इसे ठीक कर सकता है?'],
    ['tl', 'sira ang takure ko may makakatulong ba sa akin', 'Sira ang takure ko. May makakatulong ba sa akin?'],
    ['tr', 'yarın gelebilir misin', 'Yarın gelebilir misin?'],
  ]) {
    assert.equal(punctuate(heard, lang), written);
    assert.equal(letters(written), letters(heard), 'not one word is added, changed or lost');
    assert.equal(punctuate(written, lang), written, 'what is already right stays as it is');
  }
  assert.equal(punctuate('kulkas saya bagus\nada yang bisa bantu 🙏\nterima kasih', 'id'), 'kulkas saya bagus\nAda yang bisa bantu? 🙏\nterima kasih', 'line by line');
  assert.equal(punctuate('Halo. ada yang bisa bantu', 'id'), 'Halo. Ada yang bisa bantu?', 'only the last sentence is touched');
  assert.equal(punctuate('  ', 'en'), '  ');
});

test('leaves statements and anything unclear exactly as they were', () => {
  for (const [lang, ...sentences] of [
    ['id', 'Saya butuh tangga untuk hari Sabtu', 'saya bisa bantu besok', 'dia bisa bantu memperbaiki mesin jahit', 'saya cari orang yang bisa bantu pindahan',
      'tidak ada yang bisa bantu', 'sampai sekarang belum ada yang bisa bantu', 'kalau ada yang bisa bantu kabari saya', 'semoga ada yang bisa bantu',
      'saya tidak tahu siapa yang bisa', 'nanti saya cek apakah masih ada', 'siapa yang mau silakan ambil', 'siapa cepat dia dapat', 'kapan saja boleh',
      'tetangga saya ada yang bisa memperbaiki', 'mesin jahit saya yang rusak', 'kalau mesin jahit saya rusak', 'mungkin besok',
      'sejak kipas saya mati saya tidak bisa tidur', 'saya tidak memperhatikan apakah ada tangga di sana'],
    ['en', 'I need a ladder for Saturday', 'I can help tomorrow', 'help is on the way', 'nobody can help until Friday', 'as soon as I can I will come',
      'if anyone has a ladder I would like to borrow it', "there isn't anyone free on Sunday", 'I do not know what time works', 'have a ladder you can borrow', 'maybe tomorrow'],
    ['es', 'necesito una escalera para el sábado', 'si alguien puede ayudarme se lo agradezco', 'alguien me ayudó ayer', 'tienes razón', 'mañana me puedes llamar'],
    ['pt', 'preciso de uma escada para sábado', 'quando você puder me avise', 'quem tem fome pode vir', 'alguém me ajudou ontem'],
    ['fr', "j'ai besoin d'une échelle pour samedi", "si quelqu'un peut m'aider ce serait super", "quelqu'un a pris mon vélo", 'quand tu veux'],
    ['ar', 'أحتاج سلما ليوم السبت', 'لا يوجد أحد يستطيع المساعدة', 'لا أعرف هل سيأتي'],
    ['hi', 'मुझे शनिवार के लिए सीढ़ी चाहिए', 'कोई मदद नहीं कर सकता है', 'कोई भी आ सकता है'],
    ['tl', 'kailangan ko ng hagdan para sa Sabado', 'hindi ko alam kung may makakatulong ba sa akin'],
    ['tr', 'cumartesi için merdivene ihtiyacım var', 'ne zaman istersen gel', 'gelir mi bilmiyorum'],
  ]) for (const sentence of sentences) for (const kind of [undefined, 'need', 'offer', 'reply']) assert.equal(punctuate(sentence, lang, kind), sentence);
});

test('the same words can ask on the board and answer in a reply', () => {
  for (const [lang, words, asks] of [
    ['id', 'ada yang punya di lantai dua', ['need', 'offer']],
    ['id', 'bisa bantu angkat barang hari Minggu', ['need']],
    ['id', 'boleh pinjam tangga saya', ['need']],
    ['es', 'alguien tiene una en el segundo piso', ['need', 'offer']],
  ]) for (const kind of ['need', 'offer', 'reply']) assert.equal(/\?$/.test(punctuate(words, lang, kind)), asks.includes(kind), `${words} (${kind})`);
});

test('one tap makes the last sentence a question, the way its language writes one', () => {
  for (const [lang, heard, asked] of [
    ['id', 'ada tukang servis di sekitar sini', 'Ada tukang servis di sekitar sini?'],
    ['id', 'Mesin jahit aku rusak. kamu tahu tukang servis', 'Mesin jahit aku rusak. Kamu tahu tukang servis?'],
    ['en', 'Thank you!\nyou have a ladder 🪜', 'Thank you!\nYou have a ladder? 🪜'],
    ['es', 'Hola. mañana a las cinco', 'Hola. ¿Mañana a las cinco?'],
    ['fr', 'vous avez une échelle', 'Vous avez une échelle\u00a0?'],
    ['ar', 'عندكم سلم', 'عندكم سلم؟'],
  ]) {
    assert.equal(punctuate(heard, lang, 'reply'), heard, 'the app cannot tell by itself');
    assert.equal(asQuestion(heard, lang), asked);
    assert.equal(letters(asked), letters(heard), 'not one word is added, changed or lost');
    assert.equal(asQuestion(asked, lang), asked, 'once is enough');
  }
  for (const text of ['', ' ', '🙏', 'Besok.', 'Besok? 🙏', 'Sudah selesai! ', 'Halo.\n🙏\n']) assert.equal(asQuestion(text, 'id'), text);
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
