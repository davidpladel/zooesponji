import { expect, test, type Page } from '@playwright/test';
import type * as Phaser from 'phaser';

// Para quien no lee (bloque 6 de la 2.14.0). Spec: 2026-12-25-sin-leer-design.md.
test.setTimeout(150_000);

const BASE = 'https://comunidad.test';

async function at(page: Page, pos: { x: number; y: number } | null): Promise<void> {
  if (!pos) throw new Error('No hay dónde tocar');
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + pos.x, box.y + pos.y);
}
const scenes = (page: Page) => page.evaluate(() => window.__ZOO__!.activeScenes());

async function startGame(page: Page, query = '?sin-tutorial'): Promise<void> {
  await page.goto(`/${query}`);
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  const box = (await page.locator('canvas').boundingBox())!;
  await at(page, { x: box.width / 2, y: box.height * 0.62 });
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Hud'));
}

/** Comunidad de mentira sin votación: hay tablón y no salta ningún aviso. */
async function withBoard(page: Page): Promise<{ x: number; y: number }> {
  await page.route(`${BASE}/**`, (route) =>
    route.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*' }, json: { hoy: '2026-11-03', ideas: 3, votacion: null, muro: [] } }),
  );
  await page.evaluate((b) => window.__ZOO__!.communityStart(b), BASE);
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.boardTile()), { timeout: 15_000 }).not.toBeNull();
  return (await page.evaluate(() => window.__ZOO__!.boardTile()))!;
}

async function walkTo(page: Page, tile: { x: number; y: number }): Promise<void> {
  await page.evaluate(({ x, y }) => window.__ZOO__!.goToTile(x, y), tile);
  await page.waitForFunction(({ x, y }) => { const k = window.__ZOO__!.keeperTile(); return k?.x === x && k?.y === y; }, tile, { timeout: 60_000 });
}

test.describe('el tablón', () => {
  test('pasar por delante o pararse ahí no lo abre; tocarlo, sí', async ({ page }) => {
    await startGame(page);
    const tile = await withBoard(page);
    await walkTo(page, tile);
    await page.waitForTimeout(1000);
    expect(await scenes(page)).not.toContain('Board');
    await at(page, await page.evaluate(() => window.__ZOO__!.boardScreenPos()));
    await expect.poll(() => scenes(page)).toContain('Board');
    // Al cerrarlo, sigue delante y no se vuelve a abrir.
    await page.evaluate(() => window.__ZOO__!.back());
    await expect.poll(() => scenes(page)).not.toContain('Board');
    await page.waitForTimeout(1000);
    expect(await scenes(page)).not.toContain('Board');
  });

  test('en pantalla baja (568×320) vale tocarlo a 30 px de su centro', async ({ page }) => {
    await page.setViewportSize({ width: 568, height: 320 });
    await startGame(page);
    const tile = await withBoard(page);
    // Unas casillas por debajo, para que no lo tape la cuidadora.
    await walkTo(page, { x: tile.x, y: tile.y + 2 });
    const pos = (await page.evaluate(() => window.__ZOO__!.boardScreenPos()))!;
    await at(page, { x: pos.x + 30, y: pos.y });
    await expect.poll(() => scenes(page)).toContain('Board');
  });
});

test('el bocadillo del borde hace lo mismo que el botón de la tienda', async ({ page }) => {
  await startGame(page);
  const before = await page.evaluate(() => window.__ZOO__!.keeperTile());
  await at(page, await page.evaluate(() => window.__ZOO__!.hudShopButtonPos()));
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.hudShopEdgePos())).not.toBeNull();
  await at(page, await page.evaluate(() => window.__ZOO__!.hudShopEdgePos()));
  // Con las huellas puestas y fuera del tutorial, las apaga; y ella no se va hacia lo que hay debajo.
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.shopTrailTiles().length)).toBe(0);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.__ZOO__!.keeperTile())).toEqual(before);
});

test('un animal, solo el más cercano, se para a esperarla y se le da de comer con un toque', async ({ page }) => {
  await startGame(page);
  test.skip(!(await page.evaluate(() => window.__ZOO__!.artMode())), 'Sin los dibujos importados (GitHub) los animales no pasean');
  const gate = (await page.evaluate(() => window.__ZOO__!.gateApproachTile('cabra')))!;
  await walkTo(page, gate);
  // Gordi pasea: en cuanto pasa cerca de la puerta, se queda quieto. Se le manda pasear hacia ella: al azar podía tardar más de 90 s en acercarse.
  await expect.poll(() => page.evaluate(() => {
    interface Goat { residentId: string; roam: { pos: { x: number; y: number }; target: { x: number; y: number } | null; rest: number } }
    const world = (window as unknown as { __GAME__: Phaser.Game }).__GAME__.scene.getScene('World') as unknown as { pens: { pens: { id: string; space: { inner: { y: number; height: number } }; animals: Goat[] }[] } };
    const stopped = window.__ZOO__!.stoppedAnimal();
    const pen = world.pens.pens.find((p) => p.id === 'cabra')!;
    const gordi = pen.animals.find((g) => g.residentId === 'gordi')!;
    if (stopped === null && gordi.roam.target === null) gordi.roam = { ...gordi.roam, target: { x: window.__ZOO__!.keeperPosition()!.x, y: pen.space.inner.y + pen.space.inner.height - 12 }, rest: 0 };
    return stopped;
  }), { timeout: 90_000, intervals: [100] }).toBe('gordi');
  const [a, b] = await page.evaluate(async () => {
    const z = window.__ZOO__!;
    const first = z.residentScreenPos('gordi')!;
    await new Promise((r) => setTimeout(r, 300));
    return [first, z.residentScreenPos('gordi')!];
  });
  expect(Math.hypot(a!.x - b!.x, a!.y - b!.y)).toBeLessThan(2);
  await at(page, b!);
  await expect.poll(() => scenes(page), { timeout: 30_000 }).toContain('Feed');
});

for (const [width, height] of [[568, 320], [1280, 720]] as const) {
  test(`huellitas en la tienda (${width}×${height}): las que tienes, rellenas; al comprar, una más`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await startGame(page);
    await page.evaluate(() => window.__ZOO__!.addCoins(500));
    await walkTo(page, (await page.evaluate(() => window.__ZOO__!.shopDoorTile()))!).catch(() => {});
    await page.waitForFunction(() => window.__ZOO__!.activeScenes().includes('Shop'), undefined, { timeout: 60_000 });
    const paws = () => page.evaluate(() => window.__ZOO__!.shopPaws('extra-cabra'));
    await expect.poll(async () => (await paws())?.filled).toEqual([true, false, false, false, false]);
    // Caben en su peana: no llegan a la mitad del camino hasta las de al lado.
    const { rect } = (await paws())!;
    const mine = (await page.evaluate(() => window.__ZOO__!.shopCardScreenPos('extra-cabra')))!;
    const other = (await page.evaluate(() => window.__ZOO__!.shopCardScreenPos('pantera')))!;
    expect(rect.width).toBeLessThan(Math.abs(mine.x - other.x));
    expect(rect.y + rect.height).toBeLessThan(height);
    await at(page, mine);
    await expect.poll(() => page.evaluate(() => window.__ZOO__!.shopBuyBubblePos()), { timeout: 30_000 }).not.toBeNull();
    await page.waitForTimeout(400);
    await at(page, await page.evaluate(() => window.__ZOO__!.shopBuyBubblePos()));
    await expect.poll(async () => (await paws())?.filled).toEqual([true, true, false, false, false]);
  });
}
