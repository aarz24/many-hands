import { expect, test } from '../helpers/app.mjs';

test.use({ viewport: { width: 1440, height: 810 } });

test('one person can present with two phones on one screen', async ({ page, server }) => {
  await page.goto(`${server.url}/stage`);
  const sari = page.frameLocator('iframe[name=seat-a]');
  const ben = page.frameLocator('iframe[name=seat-b]');
  await expect(sari.getByText('Belum ada apa-apa')).toBeVisible();
  await expect(ben.getByText('Nothing here yet')).toBeVisible();

  await page.getByRole('button', { name: 'Cut signal' }).first().click();
  await expect(sari.getByText(/^Tidak ada sinyal/)).toBeVisible();
  await sari.getByRole('button', { name: 'Saya butuh bantuan' }).click();
  await sari.getByRole('textbox').fill('Saya butuh tumpangan ke puskesmas hari Jumat.');
  await sari.getByRole('button', { name: 'Pasang di papan' }).click();
  await expect(sari.getByText('Menunggu sinyal')).toBeVisible();
  await expect(ben.getByTestId('post')).toHaveCount(0);

  await page.getByRole('button', { name: 'Reconnect' }).click();
  await expect(ben.getByTestId('post')).toContainText('Friday');
  await expect(sari.getByText('Menunggu sinyal')).toBeHidden();

  await page.getByLabel("Ben's language").selectOption('tr');
  await expect(ben.getByText('İmece')).toBeVisible();
  await expect(ben.getByTestId('post')).toContainText(/Cuma/); // "Friday"

  await page.reload(); // an accidental refresh on stage must not lose the group
  await expect(sari.getByTestId('post')).toHaveCount(1);
  await expect(ben.getByText('İmece')).toBeVisible();

  await page.getByRole('button', { name: 'Add example posts' }).click();
  await expect(ben.getByTestId('post')).toHaveCount(4);
  await page.getByLabel("Ben's language").selectOption('en');
  await ben.getByRole('button', { name: 'I can help', exact: true }).last().click();
  await ben.getByRole('textbox').fill('I have a ladder you can borrow.');
  await ben.getByRole('button', { name: 'Put it on the board' }).click();
  await expect(ben.getByTestId('match')).toContainText(/Ana.? needs this.*ladder for Saturday/); // asked for in Spanish
  await page.getByRole('button', { name: 'New group' }).click();
  await expect(sari.getByText('Belum ada apa-apa')).toBeVisible();
});

test('after an update that changed the names, the demo starts a new group', async ({ page, server }) => {
  await page.goto(`${server.url}/stage`);
  const sari = page.frameLocator('iframe[name=seat-a]');
  await expect(sari.getByText('Belum ada apa-apa')).toBeVisible();
  const code = await page.getByText(/^\w{4}-\w{4}$/).textContent();
  await page.evaluate(() => {
    const show = JSON.parse(localStorage.getItem('many-hands-stage'));
    show.seats[0] = { id: 'seat-a', name: 'Ana', lang: 'es' };
    localStorage.setItem('many-hands-stage', JSON.stringify(show));
  });
  await page.reload();
  await expect(sari.getByText('Belum ada apa-apa')).toBeVisible();
  await expect(page.getByText(/^\w{4}-\w{4}$/)).not.toHaveText(code);
});
