import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import type * as Phaser from 'phaser';

/** El zoo grande (`?vista=b&mapa=grande`, solo en desarrollo) con partidas de versiones publicadas. */
interface Vec { x: number; y: number }
interface World extends Phaser.Scene {
  keeper: Vec & { moveTo(x: number, y: number): void };
  mapData: { width: number; height: number };
  goToTile(x: number, y: number): boolean;
}
interface Lab { __GAME__: Phaser.Game }
interface Old { version: string; caso: string; guardado: { state: { coins: number; counts: Record<string, number>; shopUnlocked: boolean } } }
const saves = JSON.parse(readFileSync(new URL('../unit/data/partidas-viejas.json', import.meta.url), 'utf8')) as Old[];
const saved = (version: string, caso: string): Old => saves.find((s) => s.version === version && s.caso === caso)!;

async function enter(page: Page, old: Old): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((data) => localStorage.setItem('zooesponji_v3_save', JSON.stringify(data)), old.guardado);
  await page.goto('/?sin-tutorial&vista=b&mapa=grande');
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  // En árabe hay más lienzos en la página: los de medir los textos.
  const box = (await page.locator('canvas').first().boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.62);
  await page.waitForFunction(() => ['World', 'Hud'].every((s) => window.__ZOO__?.activeScenes().includes(s)));
  return errors;
}
const place = (page: Page) =>
  page.evaluate(() => {
    const world = (window as unknown as Lab).__GAME__.scene.getScene('World') as World;
    const { x, y, zoom, worldView: v } = { x: world.keeper.x, y: world.keeper.y, zoom: world.cameras.main.zoom, worldView: world.cameras.main.worldView };
    return { x, y, zoom, size: [world.mapData.width, world.mapData.height], view: { left: v.left, right: v.right, top: v.top, bottom: v.bottom } };
  });

for (const [version, caso] of [['v2.0.0', 'con-todo'], ['v2.13.0', 'con-todo'], ['v2.13.0', 'mitad-del-tutorial']] as const) {
  test(`partida ${version} ${caso}: conserva monedas, animales y tienda, y la cuidadora sale de la entrada`, async ({ page }) => {
    const old = saved(version, caso);
    const errors = await enter(page, old);
    const now = await place(page);
    expect(now.size).toEqual([184, 111]);
    expect([Math.floor(now.x / 16), Math.floor(now.y / 16)]).toEqual([72, 100]);
    expect(await page.evaluate(() => window.__ZOO__!.coins())).toBeGreaterThanOrEqual(old.guardado.state.coins);
    const counts = (await page.evaluate(() => window.__ZOO__!.counts())) as Record<string, number>;
    for (const [pen, n] of Object.entries(old.guardado.state.counts)) expect(counts[pen]!, pen).toBeGreaterThanOrEqual(n);
    await page.waitForTimeout(3000);
    expect(errors).toEqual([]);
  });
}

test('en un móvil bajo: cruza el puente andando, y delante de la cascada la cámara se aleja y vuelve', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  const errors = await enter(page, saved('v2.13.0', 'con-todo'));
  await page.waitForTimeout(500);
  const usual = (await place(page)).zoom;
  expect(await page.evaluate(() => ((window as unknown as Lab).__GAME__.scene.getScene('World') as World).goToTile(72, 90))).toBe(true);
  await expect.poll(async () => Math.floor((await place(page)).y / 16), { timeout: 60_000 }).toBe(90);

  const stand = (tx: number, ty: number) =>
    page.evaluate(([x, y]) => ((window as unknown as Lab).__GAME__.scene.getScene('World') as World).keeper.moveTo(x! * 16 + 8, y! * 16 + 8), [tx, ty]);
  await stand(156, 24);
  await page.waitForTimeout(800);
  const looking = await place(page);
  expect(looking.zoom).toBeLessThan(usual);
  expect(looking.view.top).toBeLessThanOrEqual(323 - 141 / 0.68);
  expect(looking.view.left).toBeLessThan(2496 - 152);
  expect(looking.view.right).toBeGreaterThan(2496 + 156);
  expect(looking.view.bottom).toBeGreaterThan(looking.y);
  await page.screenshot({ path: test.info().outputPath('cascada.png') });
  await stand(100, 60);
  await page.waitForTimeout(800);
  expect((await place(page)).zoom).toBe(usual);
  expect(errors).toEqual([]);
});
