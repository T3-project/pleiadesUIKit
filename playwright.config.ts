import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  fullyParallel: true,
  use: { baseURL: 'http://127.0.0.1:1421', trace: 'retain-on-failure' },
  projects: [{ name: 'Chromium browser', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run gallery:web -- --port 1421',
    url: 'http://127.0.0.1:1421',
  },
});
