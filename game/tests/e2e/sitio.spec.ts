import { expect, test, type Page } from '@playwright/test';

// Móvil sin sitio para guardar (spec 2026-12-29-guardado-seguro). En el navegador no se mira nada: el sitio es de mentira (`spaceFake`).

const MB = 1024 * 1024;

const scenes = (page: Page) => page.evaluate(() => window.__ZOO__!.activeScenes());
const log = (page: Page) => page.evaluate(() => window.__ZOO__!.busLog().filter((name) => name.startsWith('space-')));
const fake = (page: Page, bytes: number | null) => page.evaluate((b) => window.__ZOO__!.spaceFake(b), bytes);
const back = (page: Page, bytes: number | null) => page.evaluate((b) => window.__ZOO__!.spaceBack(b), bytes);

async function click(page: Page, pos: { x: number; y: number } | null): Promise<void> {
  if (!pos) throw new Error('No hay dónde tocar');
  const box = await page.locator('canvas').boundingBox();
  if (!box) throw new Error('No hay canvas');
  await page.mouse.click(box.x + pos.x, box.y + pos.y);
}

const tap = async (page: Page, key: 'retry' | 'exit') => click(page, await page.evaluate((k) => window.__ZOO__!.spacePos(k), key));

async function tapPlay(page: Page): Promise<void> {
  const size = page.viewportSize()!;
  await page.mouse.click(size.width / 2, size.height * 0.62);
}

async function atTitle(page: Page, query = ''): Promise<void> {
  await page.goto(`/?sin-tutorial${query}`);
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
}

test('en el PC no sale nunca y se juega', async ({ page }) => {
  await atTitle(page);
  await tapPlay(page);
  await expect.poll(() => scenes(page)).toContain('World');
  expect(await log(page)).toEqual([]);
});

test('sin sitio no se puede jugar; al liberar y mirar otra vez, sí', async ({ page }) => {
  await atTitle(page);
  await fake(page, MB);
  await expect.poll(() => scenes(page)).toContain('NoSpace');
  // Tocar donde estaba ▶ no entra en el parque.
  await tapPlay(page);
  await page.waitForTimeout(500);
  expect(await scenes(page)).not.toContain('World');
  await tap(page, 'retry');
  await expect.poll(() => log(page)).toEqual(['space-full', 'space-retry']);
  expect(await scenes(page)).toContain('NoSpace');
  await back(page, 500 * MB);
  await expect.poll(() => scenes(page)).not.toContain('NoSpace');
  await tapPlay(page);
  await expect.poll(() => scenes(page)).toContain('World');
});

test('se llena con la portada abierta: al pulsar ▶ no se entra', async ({ page }) => {
  await atTitle(page);
  await fake(page, 500 * MB);
  await back(page, 0);
  await expect.poll(() => scenes(page)).toContain('NoSpace');
  expect(await scenes(page)).not.toContain('World');
});

test('si el móvil no dice cuánto queda, se juega', async ({ page }) => {
  await atTitle(page);
  await fake(page, null);
  await tapPlay(page);
  await expect.poll(() => scenes(page)).toContain('World');
  expect(await log(page)).toEqual([]);
});

test('en mitad de la partida no sale', async ({ page }) => {
  await atTitle(page);
  await fake(page, 500 * MB);
  await tapPlay(page);
  await expect.poll(() => scenes(page)).toContain('World');
  await back(page, 0);
  expect(await scenes(page)).not.toContain('NoSpace');
});

test('la puerta y «atrás» preguntan si salir', async ({ page }) => {
  await atTitle(page);
  await fake(page, 0);
  await expect.poll(() => scenes(page)).toContain('NoSpace');
  await tap(page, 'exit');
  await expect.poll(() => scenes(page)).toContain('Quit');
  expect(await page.evaluate(() => window.__ZOO__!.back())).toBe('close-quit');
  await expect.poll(() => scenes(page)).not.toContain('Quit');
  expect(await scenes(page)).toContain('NoSpace');
  expect(await page.evaluate(() => window.__ZOO__!.back())).toBe('ask-quit');
});

// Que el texto quepa en todos los idiomas lo mira `textos-caben.spec.ts`.
test('pantalla baja apaisada: los dos botones, enteros dentro', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 320 });
  await atTitle(page);
  await fake(page, 0);
  await expect.poll(() => scenes(page)).toContain('NoSpace');
  for (const key of ['retry', 'exit'] as const) {
    const pos = (await page.evaluate((k) => window.__ZOO__!.spacePos(k), key))!;
    expect(pos.x).toBeGreaterThan(26);
    expect(pos.x).toBeLessThan(614);
    expect(pos.y).toBeLessThan(294);
  }
});
