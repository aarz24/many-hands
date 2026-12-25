import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Readable } from 'node:stream';
import { test } from 'node:test';
import { count, rows } from '../scripts/import-repair-data.mjs';
import { atHome, clearer, forTarget } from '../server/translator/household.mjs';
import { boardPosts, parseInvite, postReplies, showCode } from '../src/lib/board.ts';
import { matches } from '../src/lib/match.ts';
import { asQuestion, punctuate } from '../src/lib/punctuate.mjs';
import { brokenItem, ITEM_KEYS } from '../src/packs/repair/detect.mjs';

const read = (path) => JSON.parse(readFileSync(new URL(`../src/${path}`, import.meta.url)));
const languages = read('i18n/languages.json').map(({ code }) => code);
const holes = (text) => (text.match(/\{\w+\}/g) ?? []).sort();

const SAME = ['fr.photo', 'tl.camera', 'tl.gallery']; // these really are the same word there

test('every language has every sentence, with the same blanks to fill in', () => {
  const english = read('i18n/en.json');
  for (const code of languages) {
    const words = read(`i18n/${code}.json`);
    assert.deepEqual(Object.keys(words), Object.keys(english), code);
    for (const key of Object.keys(english)) {
      assert.ok(words[key].trim(), `${code}.${key} is empty`);
      assert.deepEqual(holes(words[key]), holes(english[key]), `${code}.${key}`);
      if (code !== 'en') assert.ok(words[key] !== english[key] || key === 'code' || SAME.includes(`${code}.${key}`), `${code}.${key} is still in English`);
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

const say = (id, kind, body, extra = {}) => ({ id, author: id, kind, lang: 'en', body, translations: null, status: 'open', helper: '', item: '', ...extra });

test('a need and an offer for the same thing find each other', () => {
  for (const [need, offer] of [
    ['My fan is dead. Does anyone have a spare fan tonight?', 'I have a ventilator nobody is using.'], // what some languages turn a fan into
    ['I need a ladder for Saturday.', 'My ladder can be borrowed.'],
    ['Does anyone have an English key?', 'Toolbox here with a wrench, saw and pliers.'],
    ['Can I borrow a saw?', 'Toolbox here with a wrench, saw and pliers.'],
    ['Does anybody have a trumpet?', 'There is a trumpet in my attic if anyone wants it.'],
    ['My trumpet is broken and we have a concert tomorrow.', 'I have two old trumpets to give away.'],
    ['I need 20 chairs for Saturday.', 'Folding tables and chairs can be borrowed.'],
    ['Does anyone have a box?', 'I have boxes.'],
    ['Does anyone have some toys?', 'I have a box of toys to give away.'],
    ['Can someone watch my kids on Wednesday?', 'I can look after children on Wednesday afternoons.'],
    ['Can anyone take my mother to the hospital tomorrow?', 'I can drive people on Fridays.'],
    ["My rice cooker won't turn on. My child is hungry.", 'I have soup for four people tonight.'],
    ['Can someone carry a box upstairs?', 'I can help people move furniture.'],
    ['I want to learn guitar.', 'I can teach guitar.'],
  ]) {
    const board = [say('sari', 'need', need), say('ben', 'offer', offer)];
    assert.deepEqual(matches(board[0], board).map(({ id }) => id), ['ben'], `${need} / ${offer}`);
    assert.deepEqual(matches(board[1], board).map(({ id }) => id), ['sari'], `${offer} / ${need}`);
  }
});

test('things that only look alike are left alone', () => {
  for (const [need, offer] of [
    ['My mother needs a wheelchair.', 'I have two folding chairs.'],
    ['My sewing machine is broken.', 'You can use my washing machine.'],
    ['Does anyone have a rice cooker?', 'I have rice to share.'],
    ['Can I borrow a bike pump?', 'I can fix bikes.'],
    ['I need help on Saturday.', 'I can help on Saturday.'],
    ['Does anyone have time tonight?', 'I have time tonight.'],
    ['Hello neighbours! My child is ill.', 'Hello neighbours! My child likes to sing.'],
    ['Assalamualaikum, can anyone help?', 'Assalamualaikum, I can cut hair.'],
    ['Can I borrow a hard drive?', 'I can drive you home.'],
    ['Can someone watch my kids after lunch?', 'I have lunch for two.'],
    ['', 'I have a ladder.'], ['I need a ladder.', ''],
  ]) assert.deepEqual(matches(say('sari', 'need', need), [say('ben', 'offer', offer)]), [], `${need} / ${offer}`);
});

test('something broken finds whoever can fix things', () => {
  const kettle = say('sari', 'need', 'My kettle is broken.', { item: 'kettle' });
  const jacket = say('sari', 'need', 'The zip on my jacket is torn.', { item: 'clothing' });
  const ids = (post, ...offers) => matches(post, offers.map((text, index) => say(String(index), 'offer', text))).map(({ id }) => id);
  assert.deepEqual(ids(kettle, 'I can fix small appliances.', 'I like repairing things.', 'I can cut hair.'), ['0', '1']);
  assert.deepEqual(ids(jacket, 'I can fix small appliances.', 'I like repairing things.', 'I can cut hair.'), ['1']);
  assert.deepEqual(ids(say('sari', 'need', 'Can I borrow a kettle?'), 'I can fix small appliances.'), [], 'nothing is broken');
});

test('a match works across languages, and only while both are still open', () => {
  const need = say('sari', 'need', 'Kipas angin saya mati.', { lang: 'id', translations: { en: 'My fan is dead.' } });
  const offer = (id, extra) => say(id, 'offer', 'Tengo un ventilador.', { lang: 'es', translations: { en: 'I have a fan.' }, ...extra });
  const board = [
    offer('new'), offer('taken', { status: 'helping', helper: 'x' }), offer('finished', { status: 'done' }), offer('mine', { author: 'sari' }),
    offer('waiting', { translations: null }), offer('failed', { translations: { en: '' } }), offer('old'), say('ana', 'need', 'I need a fan.'),
  ];
  assert.deepEqual(matches(need, board).map(({ id }) => id), ['new', 'old'], 'in the order of the board');
  assert.deepEqual(matches({ ...need, status: 'helping' }, board), []);
  assert.deepEqual(matches({ ...need, translations: null }, board), [], 'not translated yet');
});

test('English words with two meanings are made clear, and all others are left alone', () => {
  for (const [said, clear] of Object.entries({
    'My fan died.': 'My electric fan stopped working.',
    'I can’t help today.': 'I cannot help today.',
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
    'I need a handle.', 'I need a handrail.', 'I want a handyman.', 'My blowtorch broke.', 'I need a fan belt.',
    'Watch out for the dog.', 'I need a watch for my son.', 'My hand hurts.', 'I need a hand saw.', 'Our neighbour died last week.', 'My cat is dead.', 'He blocked my number.',
  ]) assert.equal(clearer(text), text);
});

test('household corrections stay in their own sentence', () => {
  const mixed = 'I am a fan of music. I have an electric fan.';
  assert.equal(atHome('Saya penggemar musik. Saya punya kipas listrik.', mixed, 'id'), 'Saya penggemar musik. Saya punya kipas angin.');
  const turkish = 'Müzik hayranıyım ve bir vantilatöre ihtiyacım var.';
  assert.equal(atHome(turkish, 'I am a fan of music and need an electric fan.', 'tr'), turkish);
  assert.equal(atHome('Saya penggemar musik.', mixed, 'id'), 'Saya penggemar musik.');
});

test('Turkish gets unambiguous clock times', () => {
  assert.equal(forTarget('At 12 am, at 12 pm, at 3:15 PM.', 'tr'), 'At 00:00, at 12:00, at 15:15.');
  assert.equal(forTarget('I can come at 4 pm.', 'tr'), 'I will be able to come at 16:00.');
});

test('indirect questions stay statements', () => {
  for (const [lang, text] of [
    ['es', 'no recuerdo a qué hora llega'],
    ['pt', 'não lembro a que horas começa'],
    ['fr', 'je me demande à quelle heure il arrive'],
    ['id', 'sampai sekarang blm ada yg bisa bantu'],
    ['id', 'di sini gk ada yang bisa bantu'],
  ]) assert.equal(punctuate(text, lang, 'reply'), text);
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
