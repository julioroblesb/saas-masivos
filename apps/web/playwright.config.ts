import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  testIgnore: '**/workspace.ux.spec.ts',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    actionTimeout: 15_000,
    baseURL: 'http://127.0.0.1:3102',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'desktop-chromium',
      use: { ...devices['Desktop Chrome'] },
      testIgnore: [/mobile\.spec\.ts/, /workspace\.ux\.spec\.ts/],
    },
    {
      name: 'mobile-chromium',
      use: { ...devices['Pixel 7'] },
      testMatch: /mobile\.spec\.ts/,
    },
  ],
  webServer: [
    {
      command: 'node ../../scripts/ux/evolution-fixture.mjs',
      url: 'http://127.0.0.1:3199/health',
      reuseExistingServer: false,
    },
    {
      command: 'npm run dev -- --port 3102',
      url: 'http://127.0.0.1:3102/api/health',
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        EVOLUTION_API_URL: 'http://127.0.0.1:3199',
        EVOLUTION_API_KEY: 'local-provider-fixture-key',
        INTERNAL_TOKEN: 'local-internal-token-for-isolated-tests',
        CRON_SECRET: 'local-cron-token-for-isolated-tests',
        APP_PUBLIC_URL: 'http://127.0.0.1:3102',
      },
    },
  ],
});
