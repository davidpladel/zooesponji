import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  // Los topes solo cazan cuelgues, no miden velocidad: con la máquina cargada el juego va a pocos
  // fotogramas y todo tarda varias veces más (una prueba normal dura 5–25 s; los paseos, unos 12 s).
  timeout: 180_000,
  expect: { timeout: 15_000 },
  retries: process.env.CI ? 1 : 0,
  use: {
    ...devices['Desktop Chrome'],
    // En local se usa el Chrome instalado; en CI, el Chromium que instala Playwright.
    channel: process.env.CI ? undefined : 'chrome',
    baseURL: 'http://localhost:5173',
    viewport: { width: 1280, height: 720 },
    // Las pruebas de siempre leen textos en español; el inglés tiene su propio archivo (english.spec.ts).
    locale: 'es-ES',
    // De cada prueba que falla queda en test-results/ la captura, el vídeo y la traza, para revisarla después.
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5173',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
