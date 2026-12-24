import { expect, shown, test } from '../helpers/app.mjs';

test('two neighbours help each other without sharing a language', async ({ browser, server }) => {
  const ana = await (await browser.newContext({ locale: 'es-MX' })).newPage();
  await ana.goto(server.url);
  await expect(ana.getByRole('heading', { name: 'Minga' })).toBeVisible();
  await ana.getByRole('button', { name: 'Crear un grupo nuevo' }).click();
  await ana.getByLabel('Nombre del grupo').fill('Olmo 14');
  await ana.getByLabel('¿Cómo quieres que te llamen?').fill('Ana');
  await ana.getByRole('button', { name: 'Empezar' }).click();
  await ana.getByRole('button', { name: 'Invitar' }).click();
  const code = (await ana.getByText(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/).innerText()).replace('-', '');
  await ana.getByRole('button', { name: 'Volver' }).click();

  const omar = await (await browser.newContext({ locale: 'ar-EG' })).newPage();
  await omar.goto(`${server.url}/j/${code}`);
  await expect(omar.locator('html')).toHaveAttribute('dir', 'rtl');
  await omar.getByLabel('بماذا يناديك الجيران؟').fill('Omar');
  await omar.getByRole('button', { name: /Olmo 14/ }).click();

  await ana.getByRole('button', { name: 'Necesito ayuda' }).click();
  await ana.getByRole('textbox').fill('Mi hervidor está roto. ¿Alguien puede ayudarme a arreglarlo?');
  await ana.getByRole('button', { name: 'Ponerlo en el tablero' }).click();

  const post = omar.getByTestId('post');
  await expect(post).toContainText(/غلاي/); // "kettle", translated by the real engine
  await post.getByRole('button', { name: 'أستطيع المساعدة' }).click();
  await expect(omar.getByTestId('repair')).toContainText('غلاية');
  await omar.getByRole('button', { name: /عرض الأصل/ }).click();
  await expect(omar.getByRole('heading')).toContainText('Mi hervidor está roto');
  await omar.getByRole('textbox').fill('يمكنني إصلاحه غدا بعد العمل.');
  await omar.getByRole('textbox').press('Enter');

  await ana.getByText(/está ayudando/).click();
  await expect(ana.getByTestId('reply')).toContainText(/mañana/);
  await ana.getByRole('button', { name: 'Ya está hecho' }).click();
  await expect(ana.getByText('Sin dinero de por medio.')).toBeVisible();
  await expect(omar.getByText('أنجزناه معًا.')).toBeVisible();
  await ana.getByRole('button', { name: 'Volver' }).click();
  await expect(ana.getByText(/Hecho entre todos: .?1/)).toBeVisible();
});

test('an offer is answered with yes, not with help', async ({ phone, host }) => {
  await host.post('offer', 'I have soup for four people tonight.');
  const { page } = await phone();
  await page.getByRole('button', { name: 'Yes, please' }).click();
  await expect(shown(page.getByText('You said yes'))).toBeVisible();
});

test('a need and an offer for the same thing find each other, whatever the language', async ({ phone, host }) => {
  const sari = (await phone({ name: 'Sari', lang: 'id' })).page;
  const ben = (await phone({ name: 'Ben' })).page;
  await host.post('need', 'Does anyone have a spare fan?'); // someone else's need is not Sari's business
  await ben.getByRole('button', { name: 'I can help', exact: true }).last().click();
  await ben.getByRole('textbox').fill('I have a spare fan.');
  await ben.getByRole('button', { name: 'Put it on the board' }).click();
  await expect(ben.getByTestId('match')).toContainText(/Hana.? needs this/);

  await sari.getByRole('button', { name: 'Saya butuh bantuan' }).click();
  await sari.getByRole('textbox').fill('Kipas angin saya mati. Ada yang punya kipas cadangan malam ini?');
  await sari.getByRole('button', { name: 'Pasang di papan' }).click();
  const match = shown(sari.getByTestId('match'));
  await expect(match).toHaveCount(1);
  await expect(match).toContainText(/Ben.? menawarkan ini/);
  await expect(match).toContainText('Saya punya kipas angin cadangan.');
  await expect(ben.getByTestId('match')).toContainText(/Sari.? needs this/); // the newest one

  // On her own post it comes with the button, under how often fans get fixed.
  await sari.getByRole('link', { name: /Kipas angin saya mati/ }).click();
  await expect(sari.getByTestId('repair')).toContainText('Kipas angin');
  await match.getByRole('button', { name: 'Ya, saya mau' }).click();
  await expect(shown(sari.getByText('Kamu bilang mau'))).toBeVisible();
  await expect(ben.getByText(/Sari.? said yes/)).toBeVisible();
  await expect(ben.getByTestId('match')).toHaveCount(0); // spoken for
});

test('two people tap help at once and only one gets it', async ({ phone, host }) => {
  const pages = [(await phone({ name: 'First' })).page, (await phone({ name: 'Second' })).page];
  await host.post('need', 'Can someone carry a box upstairs?');
  // Hold the first tap back until the second one is on its way too. Otherwise the
  // news travels so fast that the second person has no button left to tap.
  let tapped = 0;
  let release;
  const bothTapped = new Promise((resolve) => { release = resolve; });
  for (const page of pages) {
    await page.route('**/api/mh/posts/*/help', async (route) => {
      if (++tapped === 2) release();
      await bothTapped;
      await route.fallback();
    });
    await page.getByTestId('post').getByRole('button', { name: 'I can help' }).click();
  }
  await bothTapped;
  await expect.poll(async () => {
    const seen = await Promise.all(pages.map((page) => shown(page.getByText(/helping/)).first().innerText()));
    return seen.filter((text) => text === 'You are helping').length;
  }).toBe(1);
});

test('changing language changes everything, including who reads what', async ({ phone, host }) => {
  await host.post('need', 'I need a ladder for Saturday.');
  const { page } = await phone();
  await page.getByRole('button', { name: 'Invite' }).click();
  await page.getByRole('radio', { name: 'العربية' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page).toHaveTitle('العونة');
  await page.getByRole('button', { name: 'رجوع' }).click();
  await expect(page.getByTestId('post')).toContainText(/السبت/); // "Saturday"
});

test('leaving takes your words with you', async ({ phone, host }) => {
  const [sam, tess] = [await phone({ name: 'Sam' }), await phone({ name: 'Tess' })];
  await sam.post('need', 'A ride to the clinic on Friday');
  await expect(tess.page.getByText('A ride to the clinic on Friday')).toBeVisible();
  await sam.page.getByRole('button', { name: 'Invite' }).click();
  await sam.page.getByRole('button', { name: 'Leave the group' }).click();
  await sam.page.getByRole('dialog').getByRole('button', { name: 'Leave the group' }).click();
  await expect(sam.page.getByRole('heading', { name: 'Many Hands' })).toBeVisible();
  await expect(tess.page.getByText('A ride to the clinic on Friday')).toBeHidden();
  expect(await host.pb.collection('members').getFullList({ filter: 'name = "Sam"' })).toHaveLength(0);
  expect(await sam.page.evaluate(() => localStorage['many-hands'])).not.toContain('clinic');
});

test('a wrong code is explained, a pasted link works', async ({ browser, server, host }) => {
  const page = await (await browser.newContext({ locale: 'en-GB' })).newPage();
  await page.goto(server.url);
  await page.getByLabel('Group code').fill('aaaa-aaaa');
  await expect(page.getByText('No group has that code.')).toBeVisible();
  await page.getByLabel('Group code').fill(`${server.url}/j/${host.group.code}`);
  await page.getByRole('button', { name: /Join .?Olmo 14/ }).click();
  await expect(page.getByText('Nothing here yet')).toBeVisible();
});

test('nothing is sent to anyone but the group\'s own server', async ({ browser, server, host }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  const asked = new Set();
  page.on('request', (request) => asked.add(new URL(request.url()).origin));
  await page.goto(`${server.url}/j/${host.group.code}`);
  await page.getByRole('button', { name: /Join/ }).click();
  await page.getByRole('button', { name: 'I need help' }).click();
  await page.getByRole('textbox').fill('A plant pot');
  await page.getByRole('button', { name: 'Put it on the board' }).click();
  await expect(page.getByTestId('post')).toContainText('A plant pot');
  expect([...asked].filter((origin) => origin !== 'null')).toEqual([server.url]);
  expect(await context.cookies()).toEqual([]);
});
