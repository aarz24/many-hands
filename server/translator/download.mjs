// Fetch languages ahead of time, so a slow connection at the venue doesn't matter.
//
//   npm run languages            all nine
//   npm run languages -- es ar   just these
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createLocalTranslator } from './local.mjs';

const known = JSON.parse(readFileSync(new URL('../../src/i18n/languages.json', import.meta.url))).map(({ code }) => code);
const wanted = process.argv.length > 2 ? process.argv.slice(2) : known;
const translator = await createLocalTranslator({ cacheDir: fileURLToPath(new URL('../../data/models', import.meta.url)) });
for (const lang of wanted) {
  if (!(await translator.supports(lang))) { console.log(`${lang}: no free model exists`); continue; }
  await translator.download(lang);
  console.log(`${lang}: ready`);
}
process.exit(0);
