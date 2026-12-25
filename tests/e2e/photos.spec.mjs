import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, shown, test } from '../helpers/app.mjs';
import { fromCamera, look, tiny } from '../helpers/photo.mjs';

// Only phones have this, and the app shows its camera button by it.
const withCamera = () => { Object.defineProperty(HTMLInputElement.prototype, 'capture', { value: '', writable: true }); };

/** Tap a button that opens the camera or the files, and give it this photo. */
async function give(page, button, photo) {
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: button, exact: true }).click()]);
  await chooser.setFiles({ name: 'IMG_0001.jpg', mimeType: 'image/jpeg', buffer: photo });
  return chooser.element().getAttribute('capture').catch(() => null);
}
async function ask(page, text, photo) {
  await page.getByRole('button', { name: 'I need help' }).click();
  await page.getByRole('textbox').fill(text);
  await give(page, 'Photo', photo);
  await expect(page.getByRole('button', { name: 'Remove the photo' })).toBeVisible();
  await page.getByRole('button', { name: 'Put it on the board' }).click();
}
const photos = (page) => shown(page.getByRole('img', { name: 'Photo' }));
/** Which posts this phone keeps a photo of. */
const kept = (page) => page.evaluate(() => new Promise((resolve, reject) => {
  const open = indexedDB.open('many-hands', 1);
  open.onerror = reject;
  open.onsuccess = () => {
    const all = open.result.transaction('photos').objectStore('photos').getAllKeys();
    all.onsuccess = () => { open.result.close(); resolve(all.result); };
  };
}));

test('a photo reaches everyone, but not where it was taken', async ({ phone, host, server }) => {
  const { page: sari } = await phone({ name: 'Sari', lang: 'id', setup: withCamera });
  const { page: ben } = await phone({ name: 'Ben' });
  const photo = await fromCamera(sari);
  expect(look(photo)).toEqual({ width: 4000, height: 3000, details: true });

  await sari.getByRole('button', { name: 'Saya butuh bantuan' }).click();
  await sari.getByRole('textbox').fill('Kipas angin saya mati.');
  await give(sari, 'Galeri', tiny);
  await sari.getByRole('button', { name: 'Hapus fotonya' }).click(); // the wrong one
  await give(sari, 'Kamera', photo);
  await expect(shown(sari.getByRole('img', { name: 'Foto' }))).toBeVisible();
  await sari.getByRole('button', { name: 'Pasang di papan' }).click();
  await expect(shown(sari.getByRole('img', { name: 'Foto' }))).toBeVisible();

  await expect(ben.getByRole('link', { name: 'My electric fan stopped working.' })).toBeVisible();
  await photos(ben).click(); // opens the post, like its words do
  await expect(ben.getByRole('textbox', { name: 'Write a reply' })).toBeVisible();
  await expect.poll(async () => { const { width, height } = await photos(ben).boundingBox(); return width / height; }).toBeCloseTo(3 / 4, 1); // upright, and all of it

  const [post] = await host.pb.collection('posts').getFullList();
  const storage = join(server.dataDir, 'storage');
  const file = readdirSync(storage, { recursive: true }).find((name) => name.endsWith(post.photo));
  expect(look(readFileSync(join(storage, file)))).toEqual({ width: 960, height: 1280, details: false });
});

test('a photo waits for signal with its post, and stays to look at without any', async ({ phone, host, line }) => {
  const { page } = await phone({ url: line.url });
  const { page: other } = await phone({ name: 'Ben' });
  const photo = await fromCamera(page, 800, 600);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(async () => (await (await caches.open('many-hands-1')).keys()).filter(({ url }) => url.includes('/_expo/')).length)).toBeGreaterThan(0);

  line.cut();
  await expect(page.getByText(/^No signal/)).toBeVisible();
  await ask(page, 'My chair is broken', photo);
  await expect(shown(page.getByText('Waiting for signal'))).toBeVisible();
  await expect(photos(page)).toBeVisible();
  await page.goto(line.url); // close it and open it again, still without signal
  await expect(page.getByText('My chair is broken')).toBeVisible();
  await expect(photos(page)).toBeVisible();
  await expect(photos(other)).toHaveCount(0);

  line.restore();
  await expect(photos(other)).toBeVisible();
  await expect(page.getByText('Waiting for signal')).toHaveCount(0);
  const posts = await host.pb.collection('posts').getFullList();
  expect(posts).toHaveLength(1);
  expect(posts[0].photo).toMatch(/\.jpg$/);

  // What someone else posted is here to look at too, once it has been seen.
  await host.post('offer', 'I have a lamp', { photo: new File([tiny], 'photo.jpg', { type: 'image/jpeg' }) });
  await expect(photos(page)).toHaveCount(2);
  await expect.poll(() => kept(page)).toHaveLength(2);
  await expect.poll(() => page.evaluate(() => localStorage['many-hands'])).toContain('I have a lamp');
  line.cut();
  await page.goto(line.url);
  await expect(photos(page)).toHaveCount(2);
});

test('a post with a photo whose answer got lost is not sent twice', async ({ phone, host }) => {
  const { page } = await phone();
  const photo = await fromCamera(page, 800, 600);
  let lost = 0;
  await page.route('**/api/collections/posts/records', async (route) => {
    if (route.request().method() !== 'POST' || lost) return route.fallback();
    lost += 1;
    await new Promise((resolve) => setTimeout(resolve, 1500)); // a slow line
    await route.fetch();
    await route.abort();
  });
  await ask(page, 'A kettle', photo);
  await expect(page.getByText('Sending…')).toBeVisible();
  await expect(page.getByText('Sending…')).toBeHidden();
  await expect(page.getByText('Waiting for signal')).toBeHidden();
  expect(lost).toBe(1);
  expect(await host.pb.collection('posts').getFullList()).toHaveLength(1);
});

test('an answer is in sight, however tall the photo is', async ({ phone, host }) => {
  const { page } = await phone({ name: 'Sari' });
  await page.setViewportSize({ width: 360, height: 640 });
  await ask(page, 'My fan is broken', await fromCamera(page, 800, 600));
  const posts = () => host.pb.collection('posts').getFullList();
  await expect.poll(posts).toHaveLength(1);
  const [post] = await posts();
  await host.act(post, 'help');
  await host.reply(post, 'I can fix it tomorrow.');

  await page.getByRole('link', { name: 'My fan is broken' }).click();
  await expect(page.getByText('I can fix it tomorrow.')).toBeInViewport({ ratio: 1 });
  await page.getByRole('textbox', { name: 'Write a reply' }).fill('Thank you!');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByText('Thank you!')).toBeInViewport({ ratio: 1 });
  await expect(page.getByTestId('repair')).toBeAttached(); // further down, like the photo
  await expect(photos(page)).toBeAttached();
});

test('photos leave the phone when their post goes, and when its owner leaves', async ({ phone, host }) => {
  const { page, me } = await phone({ name: 'Ben' });
  const file = () => new File([tiny], 'photo.jpg', { type: 'image/jpeg' });
  const [lamp, chair] = [await host.post('offer', 'I have a lamp', { photo: file() }), await host.post('offer', 'I have a chair', { photo: file() })];
  await expect.poll(async () => (await kept(page)).sort()).toEqual([lamp.id, chair.id].sort());
  await host.pb.collection('posts').delete(lamp.id);
  await expect.poll(() => kept(page)).toEqual([chair.id]);

  await page.getByRole('button', { name: 'Invite' }).click();
  await page.getByRole('button', { name: 'Leave the group' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Leave the group' }).click();
  await expect(page.getByRole('heading', { name: 'Many Hands' })).toBeVisible();
  await expect.poll(() => kept(page)).toEqual([]);
  await expect(host.pb.collection('members').getOne(me.id)).rejects.toThrow();
});

test('a file that is not a photo says so, and the words stay', async ({ phone }) => {
  const { page } = await phone({ setup: withCamera });
  await page.getByRole('button', { name: 'I need help' }).click();
  await page.getByRole('textbox').fill('My kettle is broken');
  await give(page, 'Gallery', Buffer.from('not a photo'));
  await expect(page.getByText("That didn't work. Try another photo.")).toBeVisible();
  await expect(page.getByRole('button', { name: 'Camera' })).toBeVisible();
  await expect(page.getByRole('textbox')).toHaveValue('My kettle is broken');

  // A phone short of memory closes the app behind the camera.
  await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Camera' }).click()]);
  await page.reload();
  await expect(page.getByRole('textbox')).toHaveValue('My kettle is broken');
  await page.getByRole('button', { name: 'Put it on the board' }).click();
  await expect(page.getByTestId('post')).toContainText('My kettle is broken');
  await page.getByRole('button', { name: 'I need help' }).click();
  await expect(page.getByRole('textbox')).toHaveValue('');
});
