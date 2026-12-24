// `npm start`: the whole thing with one command. Builds the web app if needed,
// starts the server and the translator, and prints where to open it.
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensurePocketBase } from './pocketbase.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
try { process.loadEnvFile(join(root, '.env')); } catch { /* optional */ }

const port = process.env.PORT ?? '8090';
const dataDir = process.env.DATA_DIR ?? join(root, 'data');
const webDir = join(root, 'dist');
const url = `http://127.0.0.1:${port}`;

const pocketbase = await ensurePocketBase(root);
mkdirSync(dataDir, { recursive: true });

const builtAt = statSync(join(webDir, 'index.html'), { throwIfNoEntry: false })?.mtimeMs;
const inside = (folder) => readdirSync(join(root, folder), { recursive: true }).map((file) => join(folder, file));
const changedSince = () => ['app.json', 'package.json', ...inside('src'), ...inside('public')].some((file) => statSync(join(root, file)).mtimeMs > builtAt);
if (!builtAt || (!process.env.KEEP_BUILD && changedSince())) {
  console.log('Building the web app. This happens the first time, and again after an update.');
  const build = spawnSync('npm', ['run', 'build'], {
    cwd: root, stdio: 'inherit', shell: process.platform === 'win32', env: { ...process.env, EXPO_NO_TELEMETRY: '1' },
  });
  if (build.status) process.exit(build.status);
}

// The translator signs in with its own random password, kept only in data/. Hex, because
// a password that starts with a dash would be read as an option on the command line below.
const secretFile = join(dataDir, 'translator.json');
if (!existsSync(secretFile)) {
  writeFileSync(secretFile, JSON.stringify({ email: 'translator@many-hands.local', password: randomBytes(24).toString('hex') }), { mode: 0o600 });
}
const secret = JSON.parse(readFileSync(secretFile, 'utf8'));
const shared = ['--dir', dataDir, '--migrationsDir', join(root, 'server/migrations'), '--hooksDir', join(root, 'server/hooks'), '--automigrate=0'];
const upsert = spawnSync(pocketbase, ['superuser', 'upsert', secret.email, secret.password, ...shared], { encoding: 'utf8' });
if (upsert.status) {
  console.error(upsert.stdout, upsert.stderr);
  process.exit(1);
}

const lan = Object.values(networkInterfaces()).flat().find((address) => address?.family === 'IPv4' && !address.internal)?.address;
const publicUrl = process.env.PUBLIC_URL?.replace(/\/$/, '') ?? (lan ? `http://${lan}:${port}` : '');

let stopping = false;
const children = new Set();
function run(command, args, options, onExit) {
  const child = spawn(command, args, { stdio: 'inherit', ...options });
  children.add(child);
  child.on('exit', (code) => { children.delete(child); if (!stopping) onExit(code); });
}
function stop(code = 0) {
  stopping = true;
  for (const child of children) child.kill();
  process.exit(code);
}
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => stop()); // SIGHUP: the terminal was closed

run(pocketbase, ['serve', `--http=0.0.0.0:${port}`, '--publicDir', webDir, ...shared], {
  stdio: ['ignore', 'ignore', 'inherit'],
  env: { ...process.env, PUBLIC_URL: publicUrl },
}, (code) => {
  console.error(`The server stopped (${code}). Is something else using port ${port}?`);
  stop(1);
});

for (let tries = 0; ; tries++) {
  const ok = await fetch(`${url}/api/health`).then((response) => response.ok, () => false);
  if (ok) break;
  if (tries > 50) { console.error('The server did not start.'); stop(1); }
  await new Promise((resolve) => setTimeout(resolve, 200));
}

// The translator is separate, so if it ever crashes the app keeps working and
// people still see each other's original words.
let restarts = 0;
const startTranslator = () => run(process.execPath, [join(root, 'server/translator/index.mjs')], {
  env: { ...process.env, SERVER_URL: url, DATA_DIR: dataDir, TRANSLATOR_EMAIL: secret.email, TRANSLATOR_PASSWORD: secret.password },
}, () => {
  const wait = Math.min(30, 2 ** restarts++);
  console.error(`The translator stopped. Starting it again in ${wait}s.`);
  setTimeout(startTranslator, wait * 1000);
});
startTranslator();

console.log(`
  Many Hands is running

  Solo demo (two phones on one screen)   ${url.replace('127.0.0.1', 'localhost')}/stage
  Just the app                           ${url.replace('127.0.0.1', 'localhost')}${publicUrl && `
  Other phones and computers             ${publicUrl}`}

  Phones only allow the microphone on an https:// address.
  See "Put it on real phones" in README.md.
`);
