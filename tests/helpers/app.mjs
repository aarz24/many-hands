import { test as base } from '@playwright/test';
import { cable, device, startServer } from './server.mjs';

/** One real server per test worker. Every test makes its own group on it. */
export const test = base.extend({
  server: [async ({}, use) => { const server = await startServer(); await use(server); await server.stop(); }, { scope: 'worker', timeout: 60_000 }],

  /** A group with one person in it, reached over the API. */
  host: async ({ server }, use) => { await use(await device(server.url, '/api/mh/groups', { group: 'Olmo 14', name: 'Hana', lang: 'en' })); },

  /** Another way to the same server, which the test can cut. */
  line: async ({ server }, use) => { const line = await cable(server.url); await use(line); line.close(); },

  /** Opens the app on a new phone that has already joined the host's group. */
  phone: async ({ browser, server, host }, use) => {
    const open = [];
    await use(async ({ name = 'Sam', lang = 'en', setup, url = server.url } = {}) => {
      const who = await device(server.url, '/api/mh/join', { code: host.group.code, name, lang });
      const context = await browser.newContext();
      open.push(context);
      await context.addInitScript((saved) => { localStorage['many-hands'] ??= saved; }, JSON.stringify({
        lang, readAloud: false, session: { server: url, token: who.pb.authStore.token, member: who.me.id },
        group: who.group, members: {}, posts: {}, replies: {}, outbox: [],
      }));
      if (setup) await context.addInitScript(setup);
      const page = await context.newPage();
      await page.goto(url);
      await page.getByRole('heading', { name: 'Olmo 14' }).waitFor();
      return { page, context, ...who };
    });
    await Promise.all(open.map((context) => context.close()));
  },
});

/** Only what is on the open screen. The previous one waits underneath, hidden. */
export const shown = (locator) => locator.filter({ visible: true });
export { expect } from '@playwright/test';
