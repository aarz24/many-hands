import { expect, shown, test } from '../helpers/app.mjs';

const ask = async (page, text) => {
  await page.getByRole('button', { name: 'I need help' }).click();
  await page.getByRole('textbox').fill(text);
  await page.getByRole('button', { name: 'Put it on the board' }).click();
};
const copies = async (host, body) => (await host.pb.collection('posts').getFullList({ filter: host.pb.filter('body = {:body}', { body }) })).length;

test('works with no signal, even after closing the app, and sends everything once', async ({ phone, host, line }) => {
  const old = await host.post('need', 'Someone to water plants');
  const { page } = await phone({ url: line.url });
  await expect(page.getByText('Someone to water plants')).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(async () => (await (await caches.open('many-hands-1')).keys()).filter(({ url }) => url.includes('/_expo/')).length)).toBeGreaterThan(0);

  line.cut();
  await expect(page.getByText(/^No signal/)).toBeVisible();
  await ask(page, 'A drill for an hour');
  await expect(shown(page.getByText('Waiting for signal'))).toBeVisible();
  await page.getByText('Someone to water plants').click();
  await page.getByRole('heading', { name: 'Someone to water plants' }).waitFor();
  await page.getByRole('button', { name: 'I can help' }).click();
  await page.getByRole('textbox').fill('I pass by every morning');
  await page.getByRole('button', { name: 'Send' }).click();

  await page.goto(line.url); // close it and open it again, still without signal
  await expect(page.getByText('A drill for an hour')).toBeVisible();
  await expect(page.getByText('You are helping')).toBeVisible();
  expect(await copies(host, 'A drill for an hour')).toBe(0);

  line.restore();
  await expect(page.getByText('Waiting for signal')).toHaveCount(0);
  await expect(page.getByText(/^No signal/)).toBeHidden();
  expect(await copies(host, 'A drill for an hour')).toBe(1);
  expect((await host.pb.collection('posts').getOne(old.id)).status).toBe('helping');
  expect(await host.pb.collection('replies').getFullList({ filter: `post = "${old.id}"` })).toHaveLength(1);
});

test('a post whose answer got lost is not sent twice', async ({ phone, host }) => {
  const { page } = await phone();
  let lost = 0;
  await page.route('**/api/collections/posts/records', async (route) => {
    if (route.request().method() !== 'POST' || lost++) return route.fallback();
    await route.fetch(); // it reaches the server
    await route.abort(); // but the phone never hears back
  });
  await ask(page, 'A baby bath');
  await expect.poll(() => lost, { timeout: 15_000 }).toBeGreaterThan(1);
  await expect(page.getByText('Waiting for signal')).toBeHidden();
  await expect(page.getByText('A baby bath')).toHaveCount(1);
  expect(await copies(host, 'A baby bath')).toBe(1);
});

test('one message the server refuses does not block the rest', async ({ phone, host }) => {
  const { page } = await phone();
  await page.route('**/api/collections/posts/records', async (route) =>
    route.request().postData()?.includes('Refused') ? route.fulfill({ status: 400, json: { status: 400, message: 'No', data: {} } }) : route.fallback());
  await ask(page, 'Refused by the server');
  await ask(page, 'A chair to borrow');
  await expect(page.getByText('This could not be sent.')).toBeVisible();
  await expect.poll(() => copies(host, 'A chair to borrow')).toBe(1);
  await page.unroute('**/api/collections/posts/records');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect.poll(() => copies(host, 'Refused by the server')).toBe(1);
  await expect(page.getByText('This could not be sent.')).toBeHidden();
});

test('still updates where live connections are blocked', async ({ browser, server, host }) => {
  // Some tunnels and office networks accept a live connection and then never deliver anything.
  const context = await browser.newContext({ locale: 'en-GB' });
  const page = await context.newPage();
  await page.route('**/api/realtime', (route) => (route.request().method() === 'GET' ? new Promise(() => {}) : route.fallback()));
  await page.goto(`${server.url}/j/${host.group.code}`);
  await page.getByRole('button', { name: /Join/ }).click();
  await expect(page.getByText('Nothing here yet')).toBeVisible();
  await host.post('need', 'Help moving a sofa');
  await expect(page.getByText('Help moving a sofa')).toBeVisible();
});

test('live updates arrive in under a second', async ({ phone, host }) => {
  const { page } = await phone();
  await page.waitForTimeout(1000);
  const start = Date.now();
  await host.post('need', 'A cup of sugar');
  await page.getByText('A cup of sugar').waitFor();
  expect(Date.now() - start).toBeLessThan(1000);
});

test('a slow refresh does not undo newer live updates', async ({ phone, host }) => {
  const { page } = await phone({ name: 'Luz', lang: 'es' });
  await page.waitForTimeout(1000); // connected live by now
  // Hold back one full refresh: it leaves the server now and reaches the phone late.
  let release, left;
  const held = new Promise((resolve) => { release = resolve; });
  const leaves = new Promise((resolve) => { left = resolve; });
  await page.route('**/api/collections/posts/records?*', async (route) => {
    if (route.request().method() !== 'GET') return route.fallback();
    const response = await route.fetch();
    left();
    await held;
    await route.fulfill({ response });
  });
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); // back from another app, so it refreshes
  await leaves;
  await host.post('need', 'I need a ladder for Saturday.');
  await expect(page.getByTestId('post')).toContainText('escalera'); // came in live, and translated
  release();
  await page.waitForTimeout(700);
  await expect(page.getByTestId('post')).toContainText('escalera', { timeout: 100 }); // the old refresh changed nothing
});
