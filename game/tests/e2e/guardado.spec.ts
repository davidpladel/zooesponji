import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

/**
 * Que ningún niño pierda su partida (spec 2026-12-29-guardado-seguro): en el juego de verdad, con los dos mapas. Los casos,
 * uno a uno, están en las unitarias (`guardado.test.ts`); aquí, que el juego entero guarda, se cierra y se vuelve a abrir.
 */
const MAIN = 'zooesponji_v3_save';
const COPY = 'zooesponji_v3_save_copia';
interface Old { version: string; caso: string; guardado: { state: { coins: number; counts: Record<string, number> } } }
const saves = JSON.parse(readFileSync(new URL('../unit/data/partidas-viejas.json', import.meta.url), 'utf8')) as Old[];
const full = saves.find((s) => s.version === 'v2.13.0' && s.caso === 'con-todo')!.guardado;

/** Lo que hay guardado se pone una sola vez: al reabrir manda lo que haya escrito el juego. */
async function seed(page: Page, values: Record<string, string>): Promise<void> {
  await page.goto('/privacidad.html');
  await page.evaluate((v) => {
    localStorage.clear();
    for (const [key, value] of Object.entries(v)) localStorage.setItem(key, value);
  }, values);
}
async function play(page: Page, query = ''): Promise<void> {
  await page.goto(`/?sin-tutorial${query}`);
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  const box = (await page.locator('canvas').first().boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.62);
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('World'));
}
const now = (page: Page) => page.evaluate(() => ({ coins: window.__ZOO__!.coins(), counts: window.__ZOO__!.counts() as Record<string, number> }));
const stored = (page: Page, key: string) => page.evaluate((k) => localStorage.getItem(k), key);

for (const query of ['', '&vista=b&mapa=grande']) {
  test(`partida completa${query ? ' en el zoo grande' : ''}: se juega, se cierra y al volver está todo, dos veces`, async ({ page }) => {
    await seed(page, { [MAIN]: JSON.stringify(full) });
    let coins = full.state.coins;
    for (let i = 0; i < 2; i++) {
      await play(page, query);
      expect(await now(page)).toEqual({ coins, counts: full.state.counts });
      await page.evaluate(() => window.__ZOO__!.addCoins(7));
      coins += 7;
      await expect.poll(async () => (JSON.parse((await stored(page, COPY))!) as Old['guardado']).state.coins).toBe(coins);
      expect(await stored(page, COPY)).toBe(await stored(page, MAIN));
    }
    await play(page, query);
    expect(await now(page)).toEqual({ coins, counts: full.state.counts });
  });
}

test('lo comprado justo antes de cerrar sigue ahí al volver', async ({ page }) => {
  await seed(page, {});
  await play(page);
  await page.evaluate(async () => {
    await window.__ZOO__!.addCoins(500);
    await window.__ZOO__!.buy('pantera');
    await window.__ZOO__!.buy('extra-cabra');
  });
  const before = await now(page);
  expect(before.counts).toMatchObject({ pantera: 1, cabra: 2 });
  await play(page);
  expect(await now(page)).toEqual(before);
});

test('con la partida principal rota, el juego se abre con la copia y no sale nada raro', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await seed(page, { [MAIN]: JSON.stringify(full) });
  await play(page);
  await expect.poll(() => stored(page, COPY)).not.toBeNull();
  await page.goto('/privacidad.html');
  await page.evaluate((key) => localStorage.setItem(key, localStorage.getItem(key)!.slice(0, 90)), MAIN);
  await play(page);
  expect(await now(page)).toEqual({ coins: full.state.coins, counts: full.state.counts });
  await expect(page.locator('#error-screen')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('si el navegador no deja leer ni escribir, el juego arranca, se puede jugar y no sale «¡Ups!»', async ({ page }) => {
  await page.addInitScript(() => {
    const broken = (): never => {
      throw new Error('almacenamiento bloqueado');
    };
    Storage.prototype.getItem = broken;
    Storage.prototype.setItem = broken;
  });
  await play(page);
  await page.evaluate(() => window.__ZOO__!.addCoins(500));
  expect(await page.evaluate(() => window.__ZOO__!.buy('pantera'))).toBe(true);
  expect((await now(page)).counts.pantera).toBe(1);
  await expect(page.locator('#error-screen')).toHaveCount(0);
});
