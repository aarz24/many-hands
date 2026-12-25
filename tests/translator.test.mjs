// The free translator by itself. Whatever happens, it has to keep going.
import assert from 'node:assert/strict';
import { copyFileSync, cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createLocalTranslator } from '../server/translator/local.mjs';
import { brokenItem } from '../src/packs/repair/detect.mjs';

const models = fileURLToPath(new URL('../data/models', import.meta.url));
const temporary = [];
let translator;

before(async () => {
  translator = await createLocalTranslator({ cacheDir: models });
  for (const lang of ['es', 'ar', 'id', 'fr']) await translator.download(lang);
});
after(() => temporary.forEach((folder) => rmSync(folder, { recursive: true, force: true })));

/** A folder with Spanish and Arabic in it, where tests can break things. */
function copyOfModels(change = (list) => list) {
  const folder = mkdtempSync(join(tmpdir(), 'many-hands-models-'));
  temporary.push(folder);
  for (const pair of ['en-es', 'ar-en', 'en-ar']) symlinkSync(join(models, pair), join(folder, pair), 'junction');
  cpSync(join(models, 'es-en'), join(folder, 'es-en'), { recursive: true });
  writeFileSync(join(folder, 'models.json'), JSON.stringify(change(JSON.parse(readFileSync(join(models, 'models.json'), 'utf8')))));
  return folder;
}

test('many languages in a row do not wear it out', async () => {
  const messages = {
    es: 'Mi hervidor está roto. ¿Alguien puede ayudarme?',
    fr: 'Je peux garder des enfants le mercredi après-midi.',
    id: 'Saya butuh tangga untuk hari Sabtu.',
    ar: 'يمكنني إصلاحه غدا بعد العمل.',
    en: 'I have soup for four people tonight.',
  };
  // What /stage does: three example posts, then two people talking. With a single
  // engine for all languages, the sixth message broke it for good.
  const afternoon = [
    ['en', 'es', 'ar'], ['id', 'es', 'ar', 'en'], ['fr', 'es', 'ar', 'en', 'id'], ['en', 'id', 'fr'], ['id', 'fr'],
    ['es', 'ar', 'en', 'id', 'fr'], ['ar', 'es', 'en', 'id', 'fr'], ['es', 'ar', 'en', 'id', 'fr'], ['ar', 'es', 'en', 'id', 'fr'],
  ];
  for (const [from, ...to] of afternoon) {
    const out = await translator.translate({ text: messages[from], from, to });
    for (const lang of to) assert.ok(out[lang]?.length > 5, `${from} to ${lang}: ${out[lang]}`);
  }
});

const english = async (text, kind = 'need') => (await translator.translate({ text, from: 'id', to: ['en'], kind })).en;

test('pickup roles, cancellations and conditions survive the English pivot', async () => {
  const cases = [
    ['Bisa jemput ibu saya di rumah sakit jam setengah delapan malam?', /Can you pick up my mother.*7:30 in the evening/, /Puedes recoger a mi madre.*7:30 de la noche/],
    ['Bisa saya jemput kamu jam 3 sore?', /Can I pick you up/, /Puedo recogerte/],
    ['Bisa antar ayah saya ke klinik?', /Can you take my father/, /Puedes llevar a mi padre/],
    ['Aku bisa bantu kalau nggak hujan.', /if it doesn't rain/, /si no llueve/],
    ['Nggak jadi, udah ada yang bantu.', /No need.*got help/, /No es necesario.*tengo ayuda/],
    ['Gak jadi dateng besok.', /won't be coming tomorrow/, /No vendré mañana/],
  ];
  for (const [text, englishPattern, spanishPattern] of cases) {
    const { en, es } = await translator.translate({ text, from: 'id', to: ['en', 'es'], kind: 'reply' });
    assert.match(en, englishPattern);
    assert.match(es, spanishPattern);
  }
});

test('spoken Indonesian distinguishes a powered fan, a supporter, and returning a loan', async () => {
  assert.match(await english('Kipas anginnya masih nyala tapi nggak muter.'), /electric fan is still on but not spinning/);
  assert.match(await english('Aku penggemar berat dia, tapi kipas anginku rusak.'), /big fan of them, but my electric fan is broken/);
  assert.match(await english('Boleh aku pinjem kipas anginnya? Nanti malam aku balikin.'), /Can I borrow the electric fan\?.*tonight I'll give it back/);
  assert.match(await english('Nggak bisa hari ini, baru bisa besok jam 3 sore.', 'reply'), /not available today.*only available tomorrow at 3 in the afternoon/);
});

test('what people really said on a phone means the same in English', async () => {
  // Word for word what Chrome wrote down on a Redmi Note 12, and what the repair card makes of it.
  for (const [heard, meant, item] of [
    ['Ada yang bisa bantu memperbaiki mesin jahit saya yang rusak', 'Can anyone help repair my broken sewing machine?', 'sewing_machine'],
    ['mesin jahit aku rusak Ada yang bisa bantu membetulkannya', 'My sewing machine is broken. Can anyone help fix it?', 'sewing_machine'],
    ['mesin pemotong rumput saya rusak Apakah ada seseorang yang bisa meminjamkan mesin pemotong rumputnya kepada saya',
      'My lawn mower is broken. Is there anyone who can lend me theirs?', ''], // the repair data has no lawn mowers
    ['kipas angin saya mati Ada yang punya kipas cadangan malam ini', 'My electric fan stopped working. Does anyone have a spare electric fan tonight?', 'fan'],
    ['rice cooker Saya tidak menyala anak saya lapar ada yang bisa pinjamkan sebentar',
      "My rice cooker won't turn on. My child is hungry. Can anyone lend one for a bit?", 'small_kitchen'],
    ['Saya butuh tangga untuk hari Sabtu', 'I need a ladder for Saturday', ''],
  ]) {
    const got = await english(heard);
    assert.equal(got, meant);
    assert.equal(brokenItem(got, 'id'), item, got);
  }
  assert.match(await english('tidak ada yang bisa bantu', 'reply'), /^no(body| one) can help\.?$/i); // the opposite stays the opposite
  assert.equal(brokenItem(await english('layar HP aku pecah'), 'id'), 'phone'); // was "HP screen I broke"
});

test('things at home keep their meaning, both ways', async () => {
  const inIndonesian = async (text) => (await translator.translate({ text, from: 'en', to: ['id'], kind: 'offer' })).id;
  // Before: a spare admirer, admirers who passed away, scrap metal, a training course in power,
  // someone to watch the children like a film, and a hand that moves a sofa.
  for (const [said, right, wrong] of [
    ['I have a spare fan. You can borrow it.', /^Saya punya kipas angin cadangan\./, /penggemar|fans/i],
    ['My fan died. Does anyone have a spare one tonight?', /^Kipas angin saya mati\./, /penggemar|fans|meninggal/i],
    ['My iron is broken.', /^Setrika saya rusak\./, /besi/i],
    ['Can anyone lend me a power drill?', /bor listrik/, /latihan/i],
    ['I can watch your kids on Wednesday.', /menjaga/, /menonton/i],
    ['I need a hand moving a sofa.', /bantuan/, /tangan/i],
    ["I'm a big fan of soup.", /penggemar/, /kipas/i],
  ]) {
    const out = await inIndonesian(said);
    assert.match(out, right, said);
    assert.doesNotMatch(out, wrong, said);
  }
  for (const [said, means, kind = 'offer'] of [
    ['Saya bisa bantu angkat barang hari Minggu.', /\blift things\b.*\bSunday\b/],
    ['Besok saya ke stasiun naik mobil, ada yang mau ikut?', /\bto the station by car\b/],
    ['Saya bisa servis mesin jahit.', /\b(fix|repair)\b.*\bsewing machine\b/],
    ['Saya punya mesin potong rumput, bisa dipinjam.', /\blawn ?mower\b/],
    ['Butuh 20 kursi untuk acara hari Sabtu.', /^I need 20 /, 'need'],
    ['Mau pinjam tangga besok.', /^I want to borrow a ladder\b/, 'need'],
    ['Butuh berapa kursi?', /^How many\b.*\?$/, 'reply'],
  ]) assert.match(await english(said, kind), means, said);
  // English readers see what was said, not the wording made for the next model.
  const { en, es } = await translator.translate({ text: 'Kipas angin saya mati.', from: 'id', to: ['en', 'es'], kind: 'need' });
  assert.equal(en, 'My electric fan stopped working.');
  assert.match(es, /ventilador/);
});

test('machines die and will not turn on, and only they get a repair card', async () => {
  for (const [heard, meant, item] of [
    ['kompor gas saya tidak nyala ada yang bisa cek', "My gas stove won't turn on. Can anyone check it?", 'washing_machine'],
    ['kulkas saya mati dari tadi pagi ada yang bisa bantu', 'My refrigerator has been dead since this morning. Can anyone help?', 'washing_machine'],
    ['laptop saya rusak ada yang bisa bantu', 'My laptop is broken. Can anyone help?', 'laptop'],
    ['listrik di rumah saya mati ada yang punya senter', 'The electricity in my house is out. Does anyone have a flashlight?', ''],
    ['kucing saya mati ada yang bisa bantu menguburkannya', 'My cat died. Can anyone help bury it?', ''],
    ['boleh pinjam kipas sampai besok', 'Can I borrow an electric fan until tomorrow?', ''],
    ['ada yang bisa pinjamkan setrika sampai besok', 'Can anyone lend an iron until tomorrow?', ''],
  ]) {
    const got = await english(heard);
    assert.equal(got, meant);
    assert.equal(brokenItem(got, 'id'), item, got);
  }
});

test('nobody becomes a man, a woman or the owner by guessing', async () => {
  for (const [kind, heard, meant] of [
    ['need', 'tetangga saya sakit dia butuh obat', 'My neighbor is sick. They need medicine.'],
    ['need', 'suami saya sakit dia butuh obat', 'My husband is sick. He needs medicine.'],
    ['need', 'istri saya sakit dia butuh obat', 'My wife is sick. She needs medicine.'],
    ['need', 'sepeda anak saya rusak Apakah ada yang bisa membetulkan sepedanya', "My child's bike is broken. Can anyone fix their bike?"],
    ['need', 'setrika saya rusak Ada yang bisa pinjamkan setrikanya', 'My iron is broken. Can anyone lend theirs?'],
    ['need', 'ada anak kecil hilang dia pakai baju merah', 'There is a child missing. They wear red clothes.'], // one child, not several
    ['need', 'ada orang jatuh di depan rumah saya dia butuh bantuan', 'Someone fell in front of my house. They need help.'],
    ['need', 'tolong bu dia jatuh', 'Help, they fell.'], // "bu" is who hears it, not who fell
    ['reply', 'kamu boleh pinjam punya saya', 'You can borrow mine'],
    ['reply', 'terima kasih bu', 'Thank you'],
  ]) assert.equal(await english(heard, kind), meant);
  // "They" is one person here, and has to stay one in languages where the word tells.
  const { es } = await translator.translate({ text: 'tetangga saya sakit dia butuh obat', from: 'id', to: ['es', 'en'], kind: 'need' });
  assert.match(es, /necesita\b/);
});

test('short Indonesian messages preserve negation, ownership and availability', async () => {
  assert.match(await english('di sini gk ada yang bisa bantu'), /no one|nobody/i);
  assert.match(await english('sampai sekarang blm ada yg bisa bantu'), /no one|nobody/i);
  assert.equal(await english('ada gk yg bisa bantu'), 'Can anyone help?');
  assert.equal(await english('ada yg bisa bantu benerin kipas angin gw?'), 'Can anyone help fix my electric fan?');
  assert.equal(await english('kipas saya mati'), 'My electric fan stopped working.');
  assert.match(await english('Kipas angin di rumah rusak'), /electric fan .* is broken/i);
  assert.match(await english('kipas saya gk nyala'), /won't turn on/);
  assert.match(await english('kipas saya tidak menyala dan kulkas saya mati'), /won't turn on.*refrigerator is dead/);
  assert.match(await english('Gak bisa hari ini, bisanya besok jam 3 sore', 'reply'), /not available today.*only available tomorrow at 3 in the afternoon/);
  assert.match(await english('besok bisa gak jam 3 sore?', 'reply'), /available tomorrow at 3 in the afternoon\?/);
  const { es } = await translator.translate({ text: 'dia bisa bantu besok jam 3 sore', from: 'id', to: ['es'], kind: 'reply' });
  assert.match(es, /esta persona puede ayudar/i);
});

test('appliances and people retain separate meanings in one post', async () => {
  const { id } = await translator.translate({ text: 'I am a fan of the team. I have a spare electric fan.', from: 'en', to: ['id'], kind: 'offer' });
  assert.match(id, /penggemar.*kipas angin/i);
});

test('a time stays that time', async () => {
  assert.equal(await english('Saya datang jam 13.30 siang.', 'reply'), 'I will come at 13:30.');
  assert.match(await english('Saya datang jam 12.30 siang.', 'reply'), /12:30 in the afternoon/);
  for (const [heard, time] of [ // "5" alone used to become "5 a.m." or "5 hours"
    ['saya bisa datang besok jam 5', /at 5 o'clock/], ['saya bisa datang jam lima sore', /at 5 in the afternoon/], ['jam setengah tujuh malam', /at 6:30 in the evening/i],
    ['jam 11 siang', /11 in the morning/], ['jam dua malam', /2 at night/], ['saya di rumah dari jam 5 sampai jam 7 malam', /5 o'clock until 7 in the evening/],
    ['saya datang jam 17.30', /17:30/], ['saya tunggu dua jam', /two hours/],
  ]) assert.match(await english(heard, 'reply'), time);
});

test('nobody comes on the wrong day', async () => {
  for (const [kind, heard, meant] of [
    ['need', 'saya butuh tangga malam Minggu', 'I need a ladder on Saturday night.'], // the night before Sunday, not "Sunday night"
    ['need', 'saya butuh tangga Minggu malam', 'I need a ladder on Sunday night.'],
    ['reply', 'saya bisa datang malam Jumat', 'I can come on Thursday night.'],
    ['reply', 'saya bisa datang lusa', 'I can come the day after tomorrow.'], // was "I can come in the area"
    ['need', 'boleh pinjam sampai lusa', 'Can I borrow until the day after tomorrow?'],
    ['reply', 'suami saya pulang besok', 'My husband will be home tomorrow.'], // was "came home tomorrow"
    ['need', 'kakak saya melahirkan besok ada yang bisa jaga rumah', 'My older sibling will give birth tomorrow. Can anyone take care of the house?'],
    ['reply', 'saya kembalikan minggu depan', "I'll give it back next week."],
    ['offer', 'saya bisa memperbaiki kipas angin gratis hari Sabtu', 'I can fix the electric fan for free Saturday'], // the help is free, not the fan
  ]) assert.equal(await english(heard, kind), meant);
});

test('what is broken now is not told as something from the past', async () => {
  assert.match(await english('Mesin jahit saya rusak.'), /sewing machine is broken/i);
  assert.match(await english('saya terjebak di lift ada yang bisa bantu'), /^I am stuck in the (elevator|lift)\. can any(one|body) help\?$/i);
  assert.match(await english('Kemarin mesin jahit saya rusak.'), /yesterday.*(was broken|broke)/i);
  assert.match(await english('Mesin jahit saya rusak, tapi sudah diperbaiki.', 'reply'), /was broken, but/i);
});

test('a language that cannot be downloaded does not hold up the others', async () => {
  const broken = await createLocalTranslator({
    cacheDir: copyOfModels((list) => {
      for (const pair of ['fr-en', 'en-fr']) for (const { files } of list.models[pair]) for (const file of Object.values(files)) file.path = 'does/not/exist';
      return list;
    }),
  });
  const out = await broken.translate({ text: 'Necesito una escalera para el sábado.', from: 'es', to: ['fr', 'ar', 'en', 'xx'] });
  assert.match(out.en, /ladder/i);
  assert.match(out.ar, /سلم/);
  assert.ok(!('fr' in out), 'French is left out, to be tried again later');
  assert.equal(out.xx, '', 'a language nobody can translate is marked, so it is not tried forever');
});

test('an engine that breaks is replaced', async () => {
  const folder = copyOfModels();
  const fragile = await createLocalTranslator({ cacheDir: folder });
  const message = { text: 'Necesito una escalera para el sábado.', from: 'es', to: ['en', 'ar'] };
  const model = join(folder, 'es-en/model.bin');
  writeFileSync(model, readFileSync(model).subarray(0, 1_000_000));
  await assert.rejects(fragile.translate(message));
  copyFileSync(join(models, 'es-en/model.bin'), model);
  assert.match((await fragile.translate(message)).en, /ladder/i);
});
