// Fetches the one server program we need, checks it against a pinned hash, and
// returns the path to it. Nothing is installed outside this project folder.
import { createHash } from 'node:crypto';
import { chmod, mkdir, rename, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { inflateRawSync } from 'node:zlib';

export const VERSION = '0.40.6';

// From the checksums.txt published with the release.
const SHA256 = {
  darwin_amd64: '970464cfdb8faf0ad57e0b6b806fd85e81f99cb78000a1c9f78cdcb1b36d4b7a',
  darwin_arm64: '7f2f7544e9ee5994ab69f84b22a4ab9a3bcfed58c1dad7206d05ebeb753f968b',
  linux_amd64: '0e1f609158ed945f809f8a02ae012aa0427129c66ebb63c1aee76f2c0309373f',
  linux_arm64: 'd22c66ceb67ca92b7d767f36d826e848a276bcfa3c197ead20bf87c42208984f',
  linux_armv7: '33f1145b80531df8ecca8f6d90387f6f661e1169e313689fbb070d5ee21621c0',
  windows_amd64: '33a2a1d255cadded77346fc7f5de37dca21ba4bad0d9cae0235a50b3b703d6d9',
  windows_arm64: '7ca50a72b768965f0da194b907d2a1e8865e614cdbebb27fa64ca7ff1d7f5182',
};

const target = () => {
  const os = { darwin: 'darwin', linux: 'linux', win32: 'windows' }[process.platform];
  const cpu = { x64: 'amd64', arm64: 'arm64', arm: 'armv7' }[process.arch];
  const name = `${os}_${cpu}`;
  if (!SHA256[name]) throw new Error(`PocketBase has no download for this computer (${process.platform} ${process.arch}).`);
  return name;
};

/** Pull one file out of a zip. Enough for this archive, so we need no zip package. */
export function unzipOne(zip, wanted) {
  let end = zip.length - 22;
  while (end >= 0 && zip.readUInt32LE(end) !== 0x06054b50) end--;
  if (end < 0) throw new Error('Not a zip file.');
  let at = zip.readUInt32LE(end + 16);
  for (let left = zip.readUInt16LE(end + 10); left > 0; left--) {
    const method = zip.readUInt16LE(at + 10);
    const size = zip.readUInt32LE(at + 20);
    const nameLength = zip.readUInt16LE(at + 28);
    const name = zip.toString('utf8', at + 46, at + 46 + nameLength);
    if (name === wanted) {
      const local = zip.readUInt32LE(at + 42);
      const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
      const data = zip.subarray(start, start + size);
      return method === 0 ? Buffer.from(data) : inflateRawSync(data);
    }
    at += 46 + nameLength + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
  }
  throw new Error(`${wanted} is not in the archive.`);
}

export async function ensurePocketBase(root) {
  const file = process.platform === 'win32' ? 'pocketbase.exe' : 'pocketbase';
  const dir = join(root, 'data', 'bin', VERSION);
  const path = join(dir, file);
  if (existsSync(path)) return path;

  const name = target();
  const url = `https://github.com/pocketbase/pocketbase/releases/download/v${VERSION}/pocketbase_${VERSION}_${name}.zip`;
  console.log(`Downloading PocketBase ${VERSION} (13 MB, first run only)`);
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not download PocketBase: ${response.status} ${response.statusText}`);
  const zip = Buffer.from(await response.arrayBuffer());
  const hash = createHash('sha256').update(zip).digest('hex');
  if (hash !== SHA256[name]) throw new Error('The PocketBase download does not match its published checksum. Not running it.');

  await mkdir(dir, { recursive: true });
  await writeFile(`${path}.part`, unzipOne(zip, file));
  await chmod(`${path}.part`, 0o755);
  await rename(`${path}.part`, path);
  return path;
}
