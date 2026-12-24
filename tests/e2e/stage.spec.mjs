import { expect, test } from '../helpers/app.mjs';

test.use({ viewport: { width: 1440, height: 810 } });

test('one person can present with two phones on one screen', async ({ page, server }) => {
  await page.goto(`${server.url}/stage`);
  const ana = page.frameLocator('iframe[name=seat-a]');
  const omar = page.frameLocator('iframe[name=seat-b]');
  await expect(ana.getByText('Todavía no hay nada')).toBeVisible();
  await expect(omar.getByText('لا شيء هنا بعد')).toBeVisible();

  await page.getByRole('button', { name: 'Cut signal' }).first().click();
  await expect(ana.getByText(/^Sin señal/)).toBeVisible();
  await ana.getByRole('button', { name: 'Necesito ayuda' }).click();
  await ana.getByRole('textbox').fill('Necesito una escalera para el sábado.');
  await ana.getByRole('button', { name: 'Ponerlo en el tablero' }).click();
  await expect(ana.getByText('Esperando señal')).toBeVisible();
  await expect(omar.getByTestId('post')).toHaveCount(0);

  await page.getByRole('button', { name: 'Reconnect' }).click();
  await expect(omar.getByTestId('post')).toContainText(/السبت/);
  await expect(ana.getByText('Esperando señal')).toBeHidden();

  await page.getByLabel("Omar's language").selectOption('tr');
  await expect(omar.getByText('İmece')).toBeVisible();
  await expect(omar.getByTestId('post')).toContainText(/merdiven/);

  await page.reload(); // an accidental refresh on stage must not lose the group
  await expect(ana.getByTestId('post')).toHaveCount(1);
  await expect(omar.getByText('İmece')).toBeVisible();

  await page.getByRole('button', { name: 'Add example posts' }).click();
  await expect(omar.getByTestId('post')).toHaveCount(4);
  await page.getByRole('button', { name: 'New group' }).click();
  await expect(ana.getByText('Todavía no hay nada')).toBeVisible();
});
