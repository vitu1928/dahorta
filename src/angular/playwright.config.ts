import { resolve } from 'node:path';
import { defineConfig } from '@playwright/test';

const angularRoot = resolve(__dirname);

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4300',
    browserName: 'chromium',
    headless: true
  },
  webServer: {
    command: 'npm start -- --host 127.0.0.1 --port 4300',
    cwd: angularRoot,
    url: 'http://127.0.0.1:4300',
    timeout: 120_000,
    reuseExistingServer: !process.env.CI
  }
});
