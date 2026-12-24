import { defineConfig, devices } from '@playwright/test';
import { ADMIN_SECRET, API_PORT, DATABASE_URL, WEB_PORT } from './e2e/env';

/**
 * Puertos y base propios: no tocan el `pnpm dev` que esté abierto ni sus datos. Cada prueba crea su
 * negocio (`e2e/fixtures.ts`), así que no dependen del seed, ni del orden, ni unas de otras.
 * Requieren `pnpm test:db:up`.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  expect: { timeout: 7_000 },
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',

  use: {
    baseURL:    `http://localhost:${WEB_PORT}`,
    locale:     'es-BO',
    timezoneId: 'America/La_Paz',
    screenshot: 'only-on-failure',
    trace:      'retain-on-failure',
  },

  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],

  webServer: [
    {
      // La migración va aquí y no en globalSetup: Playwright levanta los servidores antes.
      command: 'pnpm --filter backend exec prisma migrate deploy && pnpm --filter backend dev',
      url:     `http://localhost:${API_PORT}/health`,
      env:     { DATABASE_URL, ADMIN_SECRET, PORT: String(API_PORT), JWT_SECRET: 'secreto-solo-para-pruebas', NODE_ENV: 'development' },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: `pnpm --filter frontend exec vite --port ${WEB_PORT} --strictPort`,
      url:     `http://localhost:${WEB_PORT}`,
      env:     { API_PROXY_TARGET: `http://localhost:${API_PORT}` },
      reuseExistingServer: false,
      timeout: 30_000,
    },
  ],
});
