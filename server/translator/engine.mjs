// One translation engine for one direction, for example Spanish to English, in a
// thread of its own.
//
// It has to be alone. The engine puts its functions in the global scope, so two in
// one thread overwrite each other's memory. It also can't use more than 2 GB, and
// never works again once that is full: a single engine switching between models
// got there after about ten switches. With one model each that doesn't happen, and
// if an engine does break, local.mjs replaces it.
import { closeSync, existsSync, openSync, readFileSync, readSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { parentPort, workerData } from 'node:worker_threads';

const { dir, compiled } = workerData;
const require = createRequire(import.meta.url);

const GEMM = {
  int8_prepare_a: 'int8PrepareAFallback',
  int8_prepare_b: 'int8PrepareBFallback',
  int8_prepare_b_from_transposed: 'int8PrepareBFromTransposedFallback',
  int8_prepare_b_from_quantized_transposed: 'int8PrepareBFromQuantizedTransposedFallback',
  int8_prepare_bias: 'int8PrepareBiasFallback',
  int8_multiply_and_add_bias: 'int8MultiplyAndAddBiasFallback',
  int8_select_columns_of_b: 'int8SelectColumnsOfBFallback',
};

const CONFIG = [
  'beam-size: 4', // slower than 1, but it fixes real mistakes
  'normalize: 1.0',
  'word-penalty: 0',
  'cpu-threads: 0',
  'gemm-precision: int8shiftAlphaAll',
  'skip-cost: false',
  'alignment: soft',
  'quiet: true',
  'quiet-translation: true',
  'max-length-break: 128',
  'mini-batch-words: 1024',
  'workspace: 128',
  'max-length-factor: 2.0',
].join('\n');

// The package's own worker does not start on current Node versions, so load the
// engine it ships directly.
const engine = await new Promise((resolve, reject) => {
  const home = join(dirname(require.resolve('@browsermt/bergamot-translator/package.json')), 'worker');
  const glue = readFileSync(join(home, 'bergamot-translator-worker.js'), 'utf8');
  const Module = {
    instantiateWasm(imports, accept) {
      const gemm = Object.fromEntries(Object.entries(GEMM).map(([name, fallback]) => [name, (...args) => Module.asm[fallback](...args)]));
      WebAssembly.instantiate(compiled, { ...imports, wasm_gemm: gemm }).then(accept, reject);
      return {};
    },
    onRuntimeInitialized: () => resolve(Module),
    print() {},
    printErr: (line) => /error|abort/i.test(line) && console.error('[translator]', line),
  };
  new Function('Module', 'require', '__dirname', '__filename', glue)(Module, require, home, join(home, 'engine.js'));
});

function load(part, alignment) {
  const path = join(dir, `${part}.bin`);
  const block = new engine.AlignedMemory(statSync(path).size, alignment);
  const file = openSync(path);
  readSync(file, block.getByteArrayView());
  closeSync(file);
  return block;
}

const vocabs = new engine.AlignedMemoryList();
for (const part of existsSync(join(dir, 'vocab.bin')) ? ['vocab'] : ['srcVocab', 'trgVocab']) vocabs.push_back(load(part, 64));
const model = new engine.TranslationModel(CONFIG, load('model', 256), load('lexicalShortlist', 64), vocabs, null);
const service = new engine.BlockingService({ cacheSize: 0 });

function translate(text) {
  const input = new engine.VectorString();
  const options = new engine.VectorResponseOptions();
  input.push_back(text);
  options.push_back({ alignment: false, html: false, qualityScores: false });
  const responses = service.translate(model, input, options);
  const response = responses.get(0);
  const translated = response.getTranslatedText().trim();
  for (const used of [input, options, response, responses]) used.delete();
  return translated;
}

// An error in here ends the thread, and local.mjs hears about it.
parentPort.on('message', (text) => parentPort.postMessage(translate(text)));
