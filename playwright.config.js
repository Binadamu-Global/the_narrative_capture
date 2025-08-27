// @ts-check
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  retries: process.env.CI ? 2 : 0,
  timeout: 30_000,
  use: {
    baseURL: 'http://localhost:5500',
    headless: true,
    actionTimeout: 10_000,
  trace: 'retain-on-failure',
  video: 'retain-on-failure',
  screenshot: 'only-on-failure',
    permissions: ['microphone'],
    launchOptions: {
      args: [
        '--use-fake-ui-for-media-stream',
        '--use-fake-device-for-media-stream'
      ]
    }
  },
  webServer: {
    command: 'npm run serve',
    port: 5500,
    reuseExistingServer: !process.env.CI,
    timeout: 20_000
  }
});
