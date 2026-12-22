import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests. They run against a LOCAL dev server started with EMPTY Supabase variables, so the app can never reach (or modify) any real Supabase project;
 * the fixture in e2e/fixtures.ts additionally blocks and reports any request to *.supabase.co. Each test gets a fresh browser context = fresh localStorage = seeded demo data.
 * Browsers: the Playwright version is pinned to the one pre-installed here (1.63); elsewhere run `npx playwright install chromium` once.
 */
const PORT = Number(process.env.E2E_PORT ?? 5199);
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: [['list']],
  timeout: 45_000,
  expect: { timeout: 10_000 },
  use: { baseURL: `http://localhost:${PORT}`, trace: 'off', screenshot: 'only-on-failure', video: 'off', deviceScaleFactor: 1 },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
    { name: 'mobile', use: { ...devices['Pixel 5'] }, testMatch: /(responsive|smoke)\.spec\.ts/ },
  ],
  webServer: {
    command: `npx vite --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '' },
  },
});
