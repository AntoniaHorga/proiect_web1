// E2E tests (npm run test:e2e): `next start` on TEST_DATABASE_URL, which must end in _test.
// Run `npm run build` first. Users created here all have an @e2e.test email; the global
// teardown deletes exactly those rows (sessions cascade).
import { defineConfig, devices } from '@playwright/test';
import { loadEnv, requireEnv } from './src/db/env';

loadEnv();
const PORT = 3100;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: false,
  workers: 1,
  globalSetup: './tests/e2e/global-setup.ts',
  globalTeardown: './tests/e2e/global-teardown.ts',
  use: { baseURL: `http://localhost:${PORT}`, ...devices['Desktop Chrome'] },
  webServer: {
    command: `npx next start --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    env: { DATABASE_URL: requireEnv('TEST_DATABASE_URL') },
  },
});
