import { defineConfig, devices } from '@playwright/test';
import baseConfig from './playwright.config';

// Gerador das imagens do README (`npm run screenshots`). Fica fora do CI: o E2E usa só ./e2e.
export default defineConfig({
  testDir: './screenshots',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: baseConfig.use?.baseURL,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
    reducedMotion: 'reduce',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        deviceScaleFactor: 2,
        launchOptions: { args: ['--lang=pt-BR'] },
      },
    },
  ],
  webServer: baseConfig.webServer,
});
