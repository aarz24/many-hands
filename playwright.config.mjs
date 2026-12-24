import { defineConfig } from '@playwright/test';

// Needs a build first: npm run build && npm run test:e2e
export default defineConfig({
  testDir: 'tests/e2e',
  testMatch: '*.spec.mjs',
  fullyParallel: true,
  workers: 4,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: 'list',
  use: { viewport: { width: 390, height: 844 }, actionTimeout: 10_000 },
});
