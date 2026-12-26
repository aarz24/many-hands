import { expect, shown, test } from '../helpers/app.mjs';

// A computer in a test has no microphone or speaker, so these stand in for the
// browser's own speech features and write down what the app asked of them.
const fakeSpeech = () => {
  window.said = [];
  window.heard = [];
  window.webkitSpeechRecognition = class extends EventTarget {
    start() { window.heard.push(this); }
    stop() { this.dispatchEvent(new Event('end')); }
    abort() { this.dispatchEvent(new Event('end')); }
    words(transcript, isFinal) {
      const result = Object.assign([{ transcript, confidence: 0.9 }], { isFinal });
      this.dispatchEvent(Object.assign(new Event('result'), { resultIndex: 0, results: [result] }));
    }
    fail(error) { this.dispatchEvent(Object.assign(new Event('error'), { error, message: error })); this.dispatchEvent(new Event('end')); }
  };
  const voices = ['en-US', 'es-MX', 'ar-SA', 'in_ID'].map((lang) => ({ lang, voiceURI: lang, name: lang, localService: true }));
  Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => voices, speak: (u) => window.said.push([u.lang, u.text]), cancel() {}, speaking: false } });
};

test('speak instead of typing, in your own language', async ({ phone, host }) => {
  const { page } = await phone({ name: 'Luz', lang: 'es', setup: fakeSpeech });
  await page.getByRole('button', { name: 'Necesito ayuda' }).click();
  const box = page.getByRole('textbox');
  await box.fill('Hola.');
  await page.getByRole('button', { name: 'Hablar' }).click();
  await expect(page.getByText('Escuchando…')).toBeVisible();
  await page.evaluate(() => window.heard[0].words('necesito una', false));
  await expect(box).toHaveValue('Hola. necesito una');
  await page.evaluate(() => window.heard[0].words('necesito una escalera alguien tiene una', true));
  const written = 'Hola. Necesito una escalera. ¿Alguien tiene una?'; // phones hear no punctuation
  await expect(box).toHaveValue(written);
  await page.getByRole('button', { name: 'Parar' }).click();
  await expect(page.getByRole('button', { name: 'Hablar' })).toBeVisible();
  expect(await page.evaluate(() => window.heard[0].lang)).toBe('es-US');
  await page.getByRole('button', { name: 'Ponerlo en el tablero' }).click();
  await expect.poll(async () => (await host.pb.collection('posts').getFullList()).map((post) => [post.lang, post.body])).toEqual([['es', written]]);
});

test('an Indonesian question heard without punctuation is read as a question', async ({ phone }) => {
  const sari = await phone({ name: 'Sari', lang: 'id', setup: fakeSpeech });
  const ben = await phone({ name: 'Ben' });
  await sari.page.getByRole('button', { name: 'Saya butuh bantuan' }).click();
  await sari.page.getByRole('button', { name: 'Bicara' }).click();
  // Exactly what a Redmi Note 12 wrote down.
  await sari.page.evaluate(() => window.heard[0].words('mesin jahit aku rusak Ada yang bisa bantu membetulkannya', true));
  await expect(sari.page.getByRole('textbox')).toHaveValue('Mesin jahit aku rusak. Ada yang bisa bantu membetulkannya?');
  await sari.page.getByRole('button', { name: 'Pasang di papan' }).click();
  const post = ben.page.getByTestId('post');
  await expect(post).toContainText(/My sewing machine is broken\. Can any(one|body) help (fix|repair) it\?/i);
  await post.getByRole('button', { name: 'I can help' }).click();
  await expect(ben.page.getByTestId('repair')).toContainText('Sewing machine');
});

test('a dead fan and a rice cooker reach the neighbour as what they are, with a repair card', async ({ phone, host }) => {
  const sari = await phone({ name: 'Sari', lang: 'id', setup: fakeSpeech });
  for (const [turn, heard, written, meant, item] of [ // both word for word from a real phone
    [0, 'kipas angin saya mati Ada yang punya kipas cadangan malam ini', 'Kipas angin saya mati. Ada yang punya kipas cadangan malam ini?',
      'My electric fan stopped working. Does anyone have a spare electric fan tonight?', 'Fan'],
    [1, 'rice cooker Saya tidak menyala anak saya lapar ada yang bisa pinjamkan sebentar', 'Rice cooker Saya tidak menyala. Anak saya lapar. Ada yang bisa pinjamkan sebentar?',
      "My rice cooker won't turn on. My child is hungry. Can anyone lend one for a bit?", 'Small kitchen appliance'],
  ]) {
    await shown(sari.page.getByRole('button', { name: 'Saya butuh bantuan' })).click();
    await shown(sari.page.getByRole('button', { name: 'Bicara' })).click();
    await sari.page.evaluate(([index, words]) => window.heard[index].words(words, true), [turn, heard]);
    await expect(shown(sari.page.getByRole('textbox'))).toHaveValue(written);
    await shown(sari.page.getByRole('button', { name: 'Pasang di papan' })).click();
    await expect.poll(async () => (await host.pb.collection('posts').getFullList({ sort: '-created' }))[0]?.body).toBe(written);

    const ben = await phone({ name: 'Ben' });
    await ben.page.getByTestId('post').getByText(meant).click();
    await expect(shown(ben.page.getByRole('heading', { name: meant }))).toBeVisible();
    await expect(ben.page.getByTestId('repair')).toContainText(item);
    await shown(ben.page.getByRole('button', { name: /^Show original/ })).click(); // what was really said stays one tap away
    await expect(shown(ben.page.getByRole('heading', { name: written }))).toBeVisible();
  }
});

test('when the app cannot tell, whoever spoke says that it is a question', async ({ phone }) => {
  const { page } = await phone({ name: 'Sari', lang: 'id', setup: fakeSpeech });
  const ben = await phone({ name: 'Ben' });
  await page.getByRole('button', { name: 'Saya butuh bantuan' }).click();
  const box = page.getByRole('textbox');
  const question = page.getByRole('checkbox', { name: 'Ini pertanyaan?' });
  await box.fill('Halo');
  await expect(question).toHaveCount(0); // whoever types has the ? key
  await box.fill('');
  await page.getByRole('button', { name: 'Bicara' }).click();
  await page.evaluate(() => window.heard[0].words('ada tukang servis di sekitar sini', true));
  await expect(box).toHaveValue('ada tukang servis di sekitar sini');
  await expect(question).toHaveCount(0); // still listening
  await page.getByRole('button', { name: 'Berhenti' }).click();
  await expect(question).not.toBeChecked();
  await question.click();
  await expect(question).toBeChecked();
  await expect(box).toHaveValue('Ada tukang servis di sekitar sini?');
  await question.click(); // tapped by mistake
  await expect(question).not.toBeChecked();
  await expect(box).toHaveValue('ada tukang servis di sekitar sini');
  await question.click();
  await page.getByRole('button', { name: 'Pasang di papan' }).click();
  await expect(ben.page.getByTestId('post')).toContainText(/^.*Is there .* around here\?/);
});

test('the question button in a reply starts fresh with every message', async ({ phone, host }) => {
  const post = await host.post('offer', 'I have a washing machine to give away.');
  const { page } = await phone({ name: 'Sari', lang: 'id', setup: fakeSpeech });
  await page.getByTestId('post').getByText(/mesin cuci/).click();
  const box = page.getByRole('textbox');
  const question = page.getByRole('checkbox', { name: 'Ini pertanyaan?' });
  const say = async (n, words) => {
    await page.getByRole('button', { name: 'Bicara' }).click();
    await page.evaluate(([index, text]) => window.heard[index].words(text, true), [n, words]);
    await page.getByRole('button', { name: 'Berhenti' }).click();
  };
  await say(0, 'mesinnya masih bisa dipakai');
  await question.click();
  await box.press('Enter');
  await expect(box).toHaveValue('');
  await expect(question).toHaveCount(0);
  await expect.poll(async () => (await host.pb.collection('replies').getFullList({ filter: `post = "${post.id}"` })).map((reply) => [reply.body, reply.translations?.en]))
    .toEqual([['Mesinnya masih bisa dipakai?', expect.stringMatching(/^Can the .* still be used\?$/)]]);

  await say(1, 'jam berapa bisa diambil'); // clearly a question, so there is nothing to ask
  await expect(box).toHaveValue('Jam berapa bisa diambil?');
  await expect(question).toHaveCount(0);
  await box.fill('');
  await say(2, 'besok saya ambil');
  await expect(question).not.toBeChecked();
});

test('a blocked microphone is explained', async ({ phone }) => {
  const { page } = await phone({ setup: fakeSpeech });
  await page.getByRole('button', { name: 'I can help' }).click();
  await page.getByRole('button', { name: 'Speak' }).click();
  await page.evaluate(() => window.heard[0].fail('not-allowed'));
  await expect(page.getByText('You can type instead.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Speak' })).toBeVisible();
});

test('listen to a post in your language', async ({ phone, host }) => {
  await host.post('need', 'I need a ladder for Saturday.');
  const { page } = await phone({ name: 'Luz', lang: 'es', setup: fakeSpeech });
  await expect(page.getByTestId('post')).toContainText('escalera');
  await page.getByRole('button', { name: 'Escuchar' }).click();
  await expect.poll(() => page.evaluate(() => window.said)).toEqual([['es-US', 'Necesito una escalera para el sábado.']]);
});

test('finds the Indonesian voice on phones that use its old code', async ({ phone, host }) => {
  await host.post('need', 'I need a ladder for Saturday.');
  const { page } = await phone({ name: 'Sari', lang: 'id', setup: fakeSpeech });
  await expect(page.getByTestId('post')).toContainText('tangga');
  await page.getByRole('button', { name: 'Dengarkan' }).click();
  await expect.poll(() => page.evaluate(() => window.said)).toEqual([['id-ID', 'Saya butuh tangga untuk hari Sabtu.']]);
});

test('new posts are read aloud when you ask for that', async ({ phone, host }) => {
  await host.post('need', 'An old post');
  const { page } = await phone({ setup: fakeSpeech });
  await expect(page.getByText('An old post')).toBeVisible();
  await page.getByRole('button', { name: 'Invite' }).click();
  await page.getByRole('switch', { name: 'Read new posts aloud' }).click();
  await host.post('offer', 'Fresh bread');
  await expect.poll(() => page.evaluate(() => window.said)).toEqual([['en-US', 'Fresh bread']]);
});

test('says so when the device has no voice for a language', async ({ phone, host }) => {
  await host.post('need', 'I need a ladder for Saturday.');
  const { page } = await phone({ name: 'Deniz', lang: 'tr', setup: fakeSpeech });
  await expect(page.getByTestId('post')).toContainText('merdiven');
  await page.getByRole('button', { name: 'Dinle' }).click();
  await expect(page.getByText('Bu cihazda bu dil için ses yok.')).toBeVisible();
  expect(await page.evaluate(() => window.said)).toEqual([]);
});
