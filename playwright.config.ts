import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: 'tests/e2e', timeout: 180_000, workers: 1,
  expect: { timeout: 10_000 },
  use: { baseURL: process.env.APP_URL || 'http://localhost:3000', ...devices['Pixel 7'], trace: 'retain-on-failure' },
});
