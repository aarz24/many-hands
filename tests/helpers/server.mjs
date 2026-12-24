// Starts a real server and translator on a spare port with an empty data folder, or the one given.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { connect, createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import PocketBase from 'pocketbase';

export const root = fileURLToPath(new URL('../..', import.meta.url));

const freePort = () => new Promise((resolve) => {
  const probe = createServer().listen(0, '127.0.0.1', () => {
    const { port } = probe.address();
    probe.close(() => resolve(port));
  });
});

export async function startServer(env = {}, dataDir = mkdtempSync(join(tmpdir(), 'many-hands-'))) {
  const port = await freePort();
  // Reuse downloaded languages; everything else starts empty.
  mkdirSync(join(root, 'data/models'), { recursive: true });
  if (!existsSync(join(dataDir, 'models'))) symlinkSync(join(root, 'data/models'), join(dataDir, 'models'), 'junction');

  const child = spawn(process.execPath, [join(root, 'server/start.mjs')], {
    env: { ...process.env, ANTHROPIC_API_KEY: '', KEEP_BUILD: '1', ...env, PORT: String(port), DATA_DIR: dataDir }, // several start at once, so none may rebuild the app
  });
  let log = '';
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Server not ready:\n${log}`)), 90_000);
    const read = (chunk) => {
      log += chunk;
      if (log.includes('Translator ready')) { clearTimeout(timer); resolve(); }
    };
    child.stdout.on('data', read);
    child.stderr.on('data', read);
    child.on('exit', () => reject(new Error(`Server stopped:\n${log}`)));
  });

  const url = `http://127.0.0.1:${port}`;
  return {
    url,
    dataDir,
    log: () => log,
    stop: ({ keepData } = {}) => new Promise((resolve) => {
      child.removeAllListeners('exit');
      child.on('exit', () => { if (!keepData) rmSync(dataDir, { recursive: true, force: true }); resolve(); });
      child.kill('SIGTERM');
    }),
  };
}

/** A connection to the server that can be cut and restored, like a cable. */
export async function cable(serverUrl) {
  const port = Number(new URL(serverUrl).port);
  const sockets = new Set();
  let connected = true;
  const middle = createServer((near) => {
    if (!connected) return near.destroy();
    const far = connect(port, '127.0.0.1');
    for (const [one, other] of [[near, far], [far, near]]) {
      sockets.add(one);
      one.pipe(other);
      one.on('error', () => other.destroy());
      one.on('close', () => { sockets.delete(one); other.destroy(); });
    }
  });
  await new Promise((resolve) => middle.listen(0, '127.0.0.1', resolve));
  const cut = () => { connected = false; for (const socket of sockets) socket.destroy(); };
  return {
    url: `http://127.0.0.1:${middle.address().port}`,
    cut,
    restore: () => { connected = true; },
    close: () => { cut(); middle.close(); },
  };
}

export const newId = () => Array.from({ length: 15 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('');

/** A signed-in device, talking to the API the way the app does. */
export async function device(url, path, body) {
  const pb = new PocketBase(url);
  pb.autoCancellation(false);
  const { token, record, meta } = await pb.send(path, { method: 'POST', body });
  pb.authStore.save(token, record);
  const me = record;
  return {
    pb,
    me,
    group: meta.group,
    post: (kind, text, extra = {}) => pb.collection('posts').create({ id: newId(), group: meta.group.id, author: me.id, lang: me.lang, kind, status: 'open', body: text, ...extra }),
    reply: (post, text, extra = {}) => pb.collection('replies').create({ id: newId(), post: post.id, author: me.id, lang: me.lang, body: text, ...extra }),
    act: (post, action) => pb.send(`/api/mh/posts/${post.id}/${action}`, { method: 'POST' }),
  };
}

export async function until(check, what, timeout = 30_000) {
  const end = Date.now() + timeout;
  for (;;) {
    const value = await check();
    if (value) return value;
    if (Date.now() > end) throw new Error(`Timed out waiting for ${what}`);
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
}
