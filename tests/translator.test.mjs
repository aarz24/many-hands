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

test('Indonesian without punctuation means the same in English', async () => {
  // Word for word what Chrome and a real phone made of two spoken sentences.
  const question = await english('Ada yang bisa bantu memperbaiki mesin jahit saya yang rusak');
  const two = await english('mesin jahit aku rusak Ada yang bisa bantu membetulkannya');
  assert.match(question, /^can any(one|body) help (repair|fix) my broken sewing machine\?$/i);
  assert.match(two, /^my sewing machine is broken\. can any(one|body) help (repair|fix) it\?$/i);
  for (const text of [question, two]) assert.equal(brokenItem(text, 'id'), 'sewing_machine');

  assert.match(await english('Saya butuh tangga untuk hari Sabtu'), /^I need a ladder for Saturday\.?$/i);
  assert.match(await english('tidak ada yang bisa bantu', 'reply'), /^no(body| one) can help\.?$/i); // the opposite stays the opposite
  assert.equal(brokenItem(await english('layar HP aku pecah'), 'id'), 'phone'); // was "HP screen I broke"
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
