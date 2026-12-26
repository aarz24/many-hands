// Opt in: these checks download every language pack, not just the four used by npm test.
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createLocalTranslator } from '../server/translator/local.mjs';

const translator = await createLocalTranslator({ cacheDir: fileURLToPath(new URL('../data/models', import.meta.url)) });
const appliance = {
  en: ['My fan is broken.', /\bfan\b/i],
  id: ['Kipas saya mati.', /kipas/i],
  es: ['Mi ventilador no funciona.', /ventilador/i],
  fr: ['Mon ventilateur ne marche plus.', /ventilateur/i],
  pt: ['Meu ventilador parou de funcionar.', /ventilador/i],
  ar: ['المروحة لا تعمل.', /مروح/],
  hi: ['मेरा पंखा काम नहीं कर रहा है।', /पंख|फैन/],
  tl: ['Sira ang electric fan ko.', /fan|bentilador/i],
  tr: ['Vantilatörüm bozuldu.', /vantilatör|fan/i],
};
const languages = Object.keys(appliance);
before(async () => {
  for (const lang of languages) await translator.download(lang);
});

for (const from of languages) {
  test(from + ': a fan is an appliance in every other language', async () => {
    const to = languages.filter((lang) => lang !== from);
    const out = await translator.translate({ from, to, text: appliance[from][0], kind: 'need' });
    for (const lang of to) assert.match(out[lang], appliance[lang][1], lang + ': ' + out[lang]);
  });
}

test('declining today and offering tomorrow keeps the speaker and time', async () => {
  const result = await translator.translate({
    from: 'en', to: ['tr', 'hi', 'fr', 'id'], kind: 'reply', text: 'I can’t help today. I can come tomorrow at 3 pm.',
  });
  assert.match(result.tr, /edemem.*15[:.]00.*gelebileceğim/i);
  assert.match(result.hi, /नहीं.*कल.*3/);
  assert.match(result.fr, /ne peux pas.*demain.*15/);
  assert.doesNotMatch(result.fr, /m['’]aider/);
  assert.match(result.id, /tidak bisa.*besok.*3 sore/);
});

test('a request to borrow keeps the quantity and deadline', async () => {
  const result = await translator.translate({
    from: 'en', to: ['pt', 'es', 'id', 'fr'], kind: 'need', text: 'Can I borrow 2 chairs until Friday?',
  });
  assert.match(result.pt, /me emprestar 2 cadeiras até sexta-feira/i);
  assert.match(result.es, /2 sillas hasta el viernes/i);
  assert.match(result.id, /meminjam 2 kursi sampai Jumat/i);
  assert.match(result.fr, /emprunter 2 chaises jusqu['’]à vendredi/i);
});
