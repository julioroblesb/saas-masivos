import { defineConfig, devices } from '@playwright/test';
import path from 'node:path';

// Entirely local fixtures: never connects to a real tenant or WhatsApp provider.
const root = path.resolve(__dirname, '../..');
export default defineConfig({
  testDir: './e2e',
  testMatch: 'workspace.ux.spec.ts',
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 25_000 },
  reporter: 'list',
  outputDir: '../../tmp/ux-test-results',
  use: {
    baseURL: 'http://127.0.0.1:3101',
    timezoneId: 'America/Lima',
    contextOptions: { reducedMotion: 'reduce' },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'workspace-desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1000 } },
    },
    {
      name: 'workspace-mobile',
      use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } },
    },
  ],
  webServer: [
    {
      command: 'node scripts/ux/fixture-server.mjs',
      cwd: root,
      url: 'http://127.0.0.1:54330/fixture-session',
      env: { UX_FIXTURE_PORT: '54330' },
      reuseExistingServer: false,
    },
    {
      command: 'node node_modules/next/dist/bin/next dev apps/web --hostname 127.0.0.1 --port 3101',
      cwd: root,
      url: 'http://127.0.0.1:3101/api/health',
      timeout: 120_000,
      reuseExistingServer: false,
      env: {
        NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54330',
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'fixture-public-key',
        SUPABASE_SERVICE_ROLE_KEY: 'fixture-server-key-for-isolated-local-test',
        NEXT_TELEMETRY_DISABLED: '1',
      },
    },
  ],
});
