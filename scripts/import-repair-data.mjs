// Turns the Open Repair Alliance's records into src/packs/repair/stats.json.
//
//   node scripts/import-repair-data.mjs                    download the July 2026 release (116 MB)
//   node scripts/import-repair-data.mjs 2021 file.csv ...  use files you already have, with their year
//
// Data: Open Repair Alliance, openrepair.org, CC BY-SA 4.0.
import { createReadStream } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';

const RELEASE = '202607';
const COMMIT = 'd1b2ab5a7b05c96645f5d4afec7951fc912639e1'; // of github.com/openrepair/data
const LATEST = ['eee', 'non-eee'].map(
  (part) => `https://media.githubusercontent.com/media/openrepair/data/${COMMIT}/OpenRepairData_v0.3_aggregate_${RELEASE}_${part}.csv`,
);
const OUT = fileURLToPath(new URL('../src/packs/repair/stats.json', import.meta.url));

// Their category names, and the items detect.mjs can recognise.
const ITEMS = {
  'coffee maker': 'coffee_maker', 'sewing machine': 'sewing_machine', 'large home electrical': 'washing_machine', 'hair dryer': 'hair_dryer',
  kettle: 'kettle', toaster: 'toaster', 'food processor': 'blender', vacuum: 'vacuum', iron: 'iron', laptop: 'laptop',
  tablet: 'tablet', mobile: 'phone', 'printer/scanner': 'printer', headphones: 'headphones', 'portable radio': 'radio', 'flat screen': 'tv',
  fan: 'fan', lamp: 'lamp', 'watch/clock': 'clock', 'power tool': 'power_tool', toy: 'toy',
  'small kitchen item': 'small_kitchen', 'hi-fi separates': 'hifi', 'hi-fi integrated': 'hifi', 'hair & beauty item': 'shaver',
  'desktop computer': 'computer', 'digital compact camera': 'camera', 'dslr/video camera': 'camera', 'games console': 'console',
  'unpowered - bicycle': 'bicycle', 'unpowered - textile': 'clothing', 'unpowered - furniture': 'furniture',
  'unpowered - jewellery': 'jewellery',
};
const BARRIERS = {
  'spare parts not available': 'parts_unavailable', 'spare parts too expensive': 'parts_expensive', 'no way to open product': 'cannot_open',
  'repair information not available': 'no_information', 'lack of equipment': 'no_equipment',
  'product too worn out': 'worn_out',
};
const ENOUGH_REPAIRS = 100; // fewer than this and "n in 10" would be a guess
const ENOUGH_BARRIERS = 50;

/** Rows of a CSV, one at a time. Handles quotes, and line breaks inside quotes. */
export async function* rows(chunks) {
  let row = [], cell = '', quoted = false, maybeEnd = false;
  for await (const chunk of chunks) {
    for (const char of chunk) {
      if (maybeEnd) {
        maybeEnd = false;
        if (char === '"') { cell += '"'; continue; }
        quoted = false;
      }
      if (quoted) {
        if (char === '"') maybeEnd = true;
        else cell += char;
      } else if (char === '"') quoted = true;
      else if (char === ',') { row.push(cell); cell = ''; }
      else if (char === '\n') { row.push(cell); yield row; row = []; cell = ''; }
      else if (char !== '\r') cell += char;
    }
  }
  if (cell || row.length) { row.push(cell); yield row; }
}

export async function count(sources) {
  const tally = {};
  for (const chunks of sources) {
    let column;
    for await (const row of rows(chunks)) {
      if (!column) { column = Object.fromEntries(row.map((name, index) => [name.replace(/^\ufeff/, ''), index])); continue; }
      const item = ITEMS[row[column.product_category]?.trim().toLowerCase()];
      const status = row[column.repair_status];
      if (!item || !['Fixed', 'Repairable', 'End of life'].includes(status)) continue; // "Unknown" says nothing either way
      const entry = (tally[item] ??= { tried: 0, fixed: 0, barriers: {} });
      entry.tried++;
      if (status === 'Fixed') entry.fixed++;
      const barrier = BARRIERS[row[column.repair_barrier_if_end_of_life]?.trim().toLowerCase()];
      if (status === 'End of life' && barrier) entry.barriers[barrier] = (entry.barriers[barrier] ?? 0) + 1;
    }
  }
  const items = {};
  for (const [item, { tried, fixed, barriers }] of Object.entries(tally).sort()) {
    if (tried < ENOUGH_REPAIRS) continue;
    const reasons = Object.entries(barriers).sort((a, b) => b[1] - a[1]);
    const known = reasons.reduce((sum, [, n]) => sum + n, 0);
    items[item] = { tried, fixed, ...(known >= ENOUGH_BARRIERS && { barrier: reasons[0][0] }) };
  }
  return items;
}

async function download(url) {
  console.log(`Downloading ${url.split('/').pop()}`);
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}: ${url}`);
  return Readable.fromWeb(response.body).setEncoding('utf8');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [year, ...files] = process.argv.slice(2);
  const sources = files.length ? files.map((file) => createReadStream(file, 'utf8')) : await Promise.all(LATEST.map(download));
  const items = await count(sources);
  await writeFile(OUT, `${JSON.stringify({ year: Number(year ?? RELEASE.slice(0, 4)), items }, null, 2)}\n`);
  for (const [item, { tried, fixed, barrier }] of Object.entries(items)) {
    console.log(`${item.padEnd(16)} ${String(tried).padStart(7)} tried   ${String(Math.round((fixed / tried) * 100)).padStart(3)}% fixed   ${barrier ?? ''}`);
  }
}
