import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end test (T25, 2): the whole app in Chrome, against the production build,
 * with every outside service answered by invented data (e2e/fixtures.ts), so it needs
 * no network and runs the same in CI. `npm run build` first; it serves `dist` itself.
 */
export default defineConfig({
  testDir: 'e2e',
  timeout: 180_000,
  expect: { timeout: 30_000 },
  fullyParallel: false,
  retries: 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: 'http://localhost:4173/rodillo-virtual/',
    viewport: { width: 1280, height: 900 },
    trace: 'off',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 } },
    },
  ],
  webServer: {
    command: 'npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173/rodillo-virtual/',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
