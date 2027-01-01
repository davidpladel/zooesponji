import { expect, test, type Page } from '@playwright/test';
import type * as Phaser from 'phaser';

/** La vista tumbada del parque (`?vista=b`): el suelo se ve al 68 % de alto y lo que está de pie, entero. */
const RATIO = 0.68;
interface Vec { x: number; y: number }
interface Building { info: { door: Vec; x: number; y: number; width: number; height: number }; facade: Vec & { width: number; height: number } }
interface World extends Phaser.Scene {
  undeclared(): string[];
  worldToScreen(at: Vec): Vec;
  route: Vec[];
  shop: Building;
  clinic: Building;
  aquarium: Building;
}
interface Lab { __GAME__: Phaser.Game }

async function enter(page: Page, vista: 'a' | 'b'): Promise<void> {
  await page.goto(`/?sin-tutorial&vista=${vista}`);
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.62);
  await page.waitForFunction(() => ['World', 'Hud'].every((s) => window.__ZOO__?.activeScenes().includes(s)));
}
const ratio = (page: Page): Promise<number> =>
  page.evaluate(() => {
    const camera = (window as unknown as Lab).__GAME__.scene.getScene('World').cameras.main;
    return camera.zoomY / camera.zoomX;
  });

test('el suelo se tumba, y todo lo del parque está de pie o tumbado a propósito', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await enter(page, 'b');
  expect(await ratio(page)).toBeCloseTo(RATIO);
  await page.evaluate(async () => {
    await window.__ZOO__!.addCoins(90_000);
    for (const id of ['cerdos', 'establo', 'sabana', 'pinguinos'] as const) if (!(await window.__ZOO__!.buy(id))) throw new Error(`No se ha podido comprar ${id}`);
  });
  await page.waitForTimeout(3000);
  expect(await page.evaluate(() => ((window as unknown as Lab).__GAME__.scene.getScene('World') as World).undeclared())).toEqual([]);
  expect(errors).toEqual([]);
});

for (const name of ['shop', 'clinic', 'aquarium'] as const) {
  test(`tocar el tejado (${name}) lleva a su puerta, no a lo que hay detrás`, async ({ page }) => {
    await enter(page, 'b');
    const roof = await page.evaluate((which) => {
      const world = (window as unknown as Lab).__GAME__.scene.getScene('World') as World;
      const { facade } = world[which];
      const camera = world.cameras.main;
      const foot = { x: facade.x + facade.width / 2, y: facade.y + facade.height };
      camera.stopFollow();
      world.events.on('postupdate', () => camera.centerOn(foot.x, foot.y - (facade.height / 2) * (camera.zoomX / camera.zoomY)));
      return new Promise<Vec>((done) => world.time.delayedCall(300, () => {
        const at = world.worldToScreen(foot);
        done({ x: at.x, y: at.y - (facade.height - 8) * camera.zoomX });
      }));
    }, name);
    const box = (await page.locator('canvas').boundingBox())!;
    expect(roof.y).toBeGreaterThan(0);
    await page.mouse.click(box.x + roof.x, box.y + roof.y);
    const end = await page.waitForFunction((which) => {
      const world = (window as unknown as Lab).__GAME__.scene.getScene('World') as World;
      const last = world.route.at(-1);
      return last ? { last: { x: Math.floor(last.x / 16), y: Math.floor(last.y / 16) }, door: world[which].info.door } : null;
    }, name);
    const { last, door } = (await end.jsonValue())!;
    expect(last).toEqual({ x: door.x, y: door.y });
  });
}

test('un toque en la cara de la jirafa, muy por encima de sus pies, abre su comida', async ({ page }) => {
  await enter(page, 'b');
  const manifest = await page.request.get('/art/manifest.json');
  test.skip(!manifest.ok() || !('jirafa-paseo' in ((await manifest.json()).dibujos3d ?? {})), 'Solo con los dibujos en 3D importados');
  await page.evaluate(async () => {
    await window.__ZOO__!.addCoins(5000);
    if (!(await window.__ZOO__!.buy('sabana'))) throw new Error('No se ha podido comprar el recinto');
    const world = (window as unknown as Lab).__GAME__.scene.getScene('World');
    world.cameras.main.stopFollow();
    world.events.on('postupdate', () => world.cameras.main.centerOn(400, 140));
  });
  await page.waitForFunction(() => window.__ZOO__!.penLion3d('lola') !== null, undefined, { timeout: 60_000 });
  const head = await page.evaluate(() => {
    const feet = window.__ZOO__!.residentScreenPos('lola')!;
    return { x: feet.x, y: feet.y - 57 * (window as unknown as Lab).__GAME__.scene.getScene('World').cameras.main.zoomX };
  });
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + head.x, box.y + head.y);
  await page.waitForFunction(() => window.__ZOO__!.activeScenes().includes('Feed'), undefined, { timeout: 60_000 });
});

test('una partida hecha con la vista de siempre sigue igual en la B', async ({ page }) => {
  await enter(page, 'a');
  expect(await ratio(page)).toBe(1);
  await page.evaluate(async () => {
    await window.__ZOO__!.addCoins(5000);
    if (!(await window.__ZOO__!.buy('sabana'))) throw new Error('No se ha podido comprar el recinto');
  });
  await page.waitForTimeout(1500);
  await enter(page, 'b');
  expect(await page.evaluate(() => window.__ZOO__!.residentScreenPos('lola'))).not.toBeNull();
});

for (const viewport of [{ width: 568, height: 320 }, { width: 390, height: 844 }]) {
  test(`en un móvil de ${viewport.width}×${viewport.height} también se tumba, y nunca se ve el borde del mapa`, async ({ page }) => {
    await enter(page, 'b');
    await page.setViewportSize(viewport);
    await page.waitForFunction((w) => (window as unknown as Lab).__GAME__.scene.getScene('World').cameras.main.width === w, viewport.width);
    expect(await ratio(page)).toBeCloseTo(RATIO);
    // A las cuatro esquinas: la cámara se para en el borde.
    const views = await page.evaluate(async () => {
      const camera = (window as unknown as Lab).__GAME__.scene.getScene('World').cameras.main;
      camera.stopFollow();
      const seen: { left: number; top: number; right: number; bottom: number }[] = [];
      for (const [x, y] of [[0, 0], [1872, 0], [0, 1200], [1872, 1200]] as const) {
        camera.centerOn(x, y);
        await new Promise((done) => setTimeout(done, 200));
        const v = camera.worldView;
        seen.push({ left: v.x, top: v.y, right: v.right, bottom: v.bottom });
      }
      return seen;
    });
    for (const v of views) {
      expect(v.left).toBeGreaterThanOrEqual(-1);
      expect(v.top).toBeGreaterThanOrEqual(-1);
      expect(v.right).toBeLessThanOrEqual(1873);
      expect(v.bottom).toBeLessThanOrEqual(1201);
    }
  });
}

test('andar hacia arriba o de lado: lo mismo en pantalla en el mismo tiempo', async ({ page }) => {
  await enter(page, 'b');
  // Una vuelta del mundo de 100 ms hacia cada lado, desde el mismo sitio.
  const [up, side] = await page.evaluate(() => {
    const world = (window as unknown as Lab).__GAME__.scene.getScene('World') as unknown as {
      keeper: { x: number; y: number; moveTo(x: number, y: number): void };
      inputDirection(): Vec;
      moveKeeper(delta: number): void;
    };
    const from = { x: world.keeper.x, y: world.keeper.y };
    return [{ x: 0, y: -1 }, { x: -1, y: 0 }].map((direction) => {
      world.keeper.moveTo(from.x, from.y);
      world.inputDirection = () => direction;
      world.moveKeeper(100);
      return { x: from.x - world.keeper.x, y: from.y - world.keeper.y };
    });
  });
  expect(side!.x).toBeCloseTo(6.4);
  expect(up!.y * RATIO).toBeCloseTo(6.4);
});

test('la carita de malito y quien va a caballo se cuentan desde los pies de su animal', async ({ page }) => {
  await enter(page, 'b');
  await page.evaluate(async () => {
    const zoo = window.__ZOO__!;
    await zoo.addCoins(2000);
    if (!(await zoo.buy('establo'))) throw new Error('No se ha podido comprar el establo');
    if (!zoo.mount('canela', 'comida')) throw new Error('No se ha podido montar');
    await zoo.forceSick('gordi');
  });
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.riderSeated())).toBe(true);
  const feet = await page.evaluate(async () => {
    // El mismo archivo que usa el juego (solo en desarrollo).
    const { footOf } = (await import(/* @vite-ignore */ '/src/world/standing.ts' as string)) as { footOf(o: unknown): number };
    const world = (window as unknown as Lab).__GAME__.scene.getScene('World') as unknown as {
      pens: { sickIcons: Map<string, unknown>; positionOf(id: string): Vec };
      onFoot: { object: unknown };
      keeper: Vec;
    };
    return { icon: footOf(world.pens.sickIcons.get('gordi')), goat: world.pens.positionOf('gordi').y, rider: footOf(world.onFoot.object), horse: world.keeper.y };
  });
  expect(feet.icon).toBe(feet.goat);
  expect(feet.rider).toBe(feet.horse);
});
