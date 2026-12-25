// Free, private translation on this computer: Mozilla's open Firefox models
// running in the Bergamot engine. No key, no company, and no internet once a
// language has been downloaded (45 to 75 MB each).
//
// Every translation goes through English, because that is how the models are
// trained: es -> en -> ar.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, rename, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { availableParallelism, totalmem } from 'node:os';
import { dirname, join } from 'node:path';
import { Worker } from 'node:worker_threads';
import { gunzipSync } from 'node:zlib';
import { punctuate } from '../../src/lib/punctuate.mjs';
import { atHome, clearer, forTarget } from './household.mjs';
import { fromIndonesian } from './indonesian.mjs';

const BUCKET = 'https://storage.googleapis.com/moz-fx-translations-data--303e-prod-translations-data';

// An engine takes up to 300 MB and half a second to start, so some stay ready for the
// next message: two on a computer with 4 GB of memory, three with 8, six with 16.
const KEPT = Math.min(8, Math.max(2, Math.round(totalmem() / 2 ** 30 / 2.5)));
const LANES = Math.min(4, KEPT, availableParallelism()); // languages translated at the same time

const require = createRequire(import.meta.url);

/** An engine in its own thread. If it breaks, everything asked of it fails and `broken` is true. */
function startEngine(workerData) {
  const worker = new Worker(new URL('./engine.mjs', import.meta.url), { workerData });
  const waiting = []; // answers come back in the order of the questions
  const engine = {
    broken: false,
    isBusy: () => waiting.length > 0,
    translate: (text) => new Promise((resolve, reject) => {
      waiting.push({ resolve, reject });
      worker.ref();
      worker.postMessage(text);
    }),
    stop: () => worker.terminate(),
  };
  const fail = (error) => {
    engine.broken = true;
    for (const { reject } of waiting.splice(0)) reject(error);
  };
  worker.on('message', (text) => {
    waiting.shift().resolve(text);
    if (!waiting.length) worker.unref(); // an idle engine doesn't keep the program running
  });
  worker.on('error', fail);
  worker.on('exit', () => fail(new Error('The translation engine stopped')));
  worker.unref();
  return engine;
}

const directions = (lang) => [`${lang}-en`, `en-${lang}`];
const report = (error) => console.error(`[translator] ${error.message}`);

/**
 * @param {object} options
 * @param {string} options.cacheDir where downloaded languages are kept
 * @param {(lang: string) => void} [options.onLanguage] called when a language has just been downloaded
 */
export async function createLocalTranslator({ cacheDir, onLanguage = () => {} }) {
  const compiled = await WebAssembly.compile(readFileSync(require.resolve('@browsermt/bergamot-translator/worker/bergamot-translator-worker.wasm')));

  // -------------------------------------------------------------- languages

  const fileOf = (pair, part) => join(cacheDir, pair, `${part}.bin`);

  async function save(file, data) {
    await mkdir(dirname(file), { recursive: true });
    await writeFile(`${file}.part`, data);
    await rename(`${file}.part`, file); // so half a download never looks like a whole one
  }

  let registry;
  const getRegistry = () => registry ??= (async () => {
    const file = join(cacheDir, 'models.json');
    if (!existsSync(file)) {
      const response = await fetch(`${BUCKET}/db/models.json`);
      if (!response.ok) throw new Error(`Could not get the language list: ${response.status}`);
      await save(file, Buffer.from(await response.arrayBuffer()));
    }
    return JSON.parse(readFileSync(file, 'utf8')).models;
  })().catch((error) => { registry = undefined; throw error; }); // a later message tries again

  /** The files of the released model for one direction, if there is one. */
  async function modelFor(pair) {
    const entries = (await getRegistry())[pair] ?? [];
    const released = entries.find(({ releaseStatus }) => releaseStatus === 'Release')
      ?? entries.find(({ releaseStatus }) => releaseStatus?.startsWith('Release'));
    return released?.files;
  }

  /** True if there are free models both ways between `lang` and English. */
  const supports = async (lang) => lang === 'en' || (await Promise.all(directions(lang).map(modelFor))).every(Boolean);

  /** True if `lang` is on this computer already. */
  async function isHere(lang) {
    if (lang === 'en') return true;
    const files = await Promise.all(directions(lang).map(async (pair) => Object.keys(await modelFor(pair)).map((part) => fileOf(pair, part))));
    return files.flat().every((file) => existsSync(file));
  }

  async function downloadModel(pair) {
    await Promise.all(Object.entries(await modelFor(pair)).map(async ([part, { path, uncompressedHash }]) => {
      if (existsSync(fileOf(pair, part))) return;
      const response = await fetch(`${BUCKET}/${path}`);
      if (!response.ok) throw new Error(`Could not download ${pair}: ${response.status}`);
      const raw = Buffer.from(await response.arrayBuffer());
      const data = path.endsWith('.gz') ? gunzipSync(raw) : raw;
      if (uncompressedHash && createHash('sha256').update(data).digest('hex') !== uncompressedHash) {
        throw new Error(`The ${pair} download is damaged.`);
      }
      await save(fileOf(pair, part), data);
    }));
  }

  const downloads = new Map(); // on their way right now
  /** Download a language both ways, unless it is here or on its way. */
  async function download(lang) {
    if (await isHere(lang)) return;
    if (!downloads.has(lang)) {
      downloads.set(lang, Promise.all(directions(lang).map(downloadModel))
        .then(() => onLanguage(lang))
        .finally(() => downloads.delete(lang)));
    }
    await downloads.get(lang);
  }

  // ---------------------------------------------------------------- engines

  const engines = new Map(); // by direction, least recently used first

  function engineFor(pair) {
    let engine = engines.get(pair);
    engines.delete(pair);
    if (!engine || engine.broken) {
      for (const [other, { isBusy, stop }] of [...engines]) {
        if (engines.size < KEPT) break;
        if (!isBusy()) { engines.delete(other); void stop(); }
      }
      engine = startEngine({ dir: join(cacheDir, pair), compiled });
    }
    engines.set(pair, engine);
    return engine;
  }

  const ask = (pair, text) => engineFor(pair).translate(text);
  const run = (pair, text) => ask(pair, text).catch(() => ask(pair, text)); // a broken engine is replaced once

  return {
    name: "Mozilla's open models, on this computer",
    supports,
    download,

    /** Get a language ready before the first message needs it. */
    async prepare(lang) {
      if (lang === 'en' || !(await supports(lang))) return;
      await download(lang);
      for (const pair of directions(lang)) if (engines.size < KEPT) engineFor(pair);
    },

    /**
     * @returns {Promise<Record<string, string>>} text by language code, English always
     * included. '' is a language that has no free model. One that is still being
     * downloaded, or that failed, is left out so it doesn't hold up the others.
     */
    async translate({ text, from, to, kind }) {
      if (!(await supports(from))) return Object.fromEntries(to.map((lang) => [lang, '']));
      const isReady = async (lang) => {
        const here = await isHere(lang);
        if (!here) download(lang).catch(report);
        return here;
      };
      if (!(await isReady(from))) return {};

      // Without its question mark, "can anyone help" gets read as "someone can help".
      const source = punctuate(text, from, kind);
      const translated = (words) => run(`${from}-en`, words);
      const english = from === 'en' ? source : from === 'id' ? await fromIndonesian(source, kind, translated) : await translated(source);
      const out = from === 'en' ? {} : { en: english };
      const left = to.filter((lang) => lang !== 'en' && lang !== from);
      // English says "they" for one person nobody described. Passed on, it would become several people.
      const isOne = from === 'id' && left.length && /\bthe(y|m|irs?)\b/i.test(english);
      const passedOn = clearer(isOne ? await fromIndonesian(source, kind, translated, true) : english);
      await Promise.all(Array.from({ length: LANES }, async () => {
        for (let lang; (lang = left.shift()); ) {
          if (!(await supports(lang))) out[lang] = '';
          else if (await isReady(lang)) {
            const input = forTarget(passedOn, lang);
            await run('en-' + lang, input).then((text) => { out[lang] = atHome(text, input, lang); }, report);
          }
        }
      }));
      return out;
    },
  };
}
