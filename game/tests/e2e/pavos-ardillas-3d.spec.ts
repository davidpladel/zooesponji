import { expect, test, type Page } from '@playwright/test';
import type * as Phaser from 'phaser';

/** Pavos reales y ardillas en el zoo grande, con sus dibujos nuevos. GitHub no los tiene, y sin ellos no tienen que verse. */
interface Lab { __GAME__: Phaser.Game }
type Life = { peacocks: { walker: { object: Phaser.GameObjects.Sprite } }[]; squirrels: { state: string; walker: { object: Phaser.GameObjects.Sprite } }[]; trees: { x: number; y: number }[] };
type World = Phaser.Scene & { parkLife: Life; keeper: { moveTo(x: number, y: number): void } };

async function enter(page: Page, want: 'con' | 'sin'): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const manifest = await page.request.get('/art/manifest.json');
  const art = manifest.ok() ? ((await manifest.json()) as { dibujos3d?: Record<string, unknown>; parque3dGrande?: unknown }) : {};
  test.skip(!art.parque3dGrande || (want === 'con' && !('pavo-paseo' in (art.dibujos3d ?? {}))), 'Solo con los dibujos en 3D importados');
  // Como si no hubieran llegado: ni pavos ni ardillas, tampoco los de siempre.
  if (want === 'sin') await page.route(/\/3d-(pavo|ardilla)[^/]*\.webp/, (r) => r.abort());
  await page.goto('/?sin-tutorial&vista=b&mapa=grande');
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  const box = (await page.locator('canvas').first().boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.62);
  await page.waitForFunction(() => ['World', 'Hud'].every((s) => window.__ZOO__?.activeScenes().includes(s)));
  return errors;
}
const frameOf = (page: Page, i: number): Promise<string | null> =>
  page.evaluate((n) => {
    const { object } = ((window as unknown as Lab).__GAME__.scene.getScene('World') as World).parkLife.peacocks[n]!.walker;
    return object.visible ? ((object.getData('dibujo3d') as string | undefined) ?? null) : null;
  }, i);
/** La cuidadora, junto a un árbol del centro del zoo que no es un cerezo. */
const nearTree = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const world = (window as unknown as Lab).__GAME__.scene.getScene('World') as World;
    const tree = world.parkLife.trees.filter((t) => (t as { crown?: number }).crown! > 16)[40]!;
    world.keeper.moveTo(tree.x, tree.y + 24);
  });
const spawn = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__ZOO__!.spawnSquirrel()), { timeout: 30_000 }).toBe(true);
const states = (page: Page): Promise<string[]> => page.evaluate(() => window.__ZOO__!.park().squirrels.map((s) => s.state));

for (const size of [{ width: 1280, height: 720 }, { width: 568, height: 320 }])
  test(`pavo a ${size.width}×${size.height}: come el grano, abre la cola con sus dibujos y da la moneda`, async ({ page }) => {
    await page.setViewportSize(size);
    const errors = await enter(page, 'con');
    await page.evaluate(() => window.__ZOO__!.bringPeacock(0));
    await expect.poll(() => frameOf(page, 0), { timeout: 30_000 }).toMatch(/^(pie|quieto|parpadeo)/);
    const before = await page.evaluate(() => window.__ZOO__!.coins());
    const at = (await page.evaluate(() => window.__ZOO__!.peacockScreenPos(0)))!;
    const box = (await page.locator('canvas').first().boundingBox())!;
    await page.mouse.click(box.x + at.x, box.y + at.y);
    await expect.poll(() => frameOf(page, 0), { timeout: 30_000, intervals: [50] }).toMatch(/^pica/);
    await expect.poll(() => frameOf(page, 0), { timeout: 10_000, intervals: [50] }).toMatch(/^tiembla/);
    await page.screenshot({ path: test.info().outputPath('cola.png') });
    // La cuidadora, a su lado: delante le taparía la cola.
    const aside = await page.evaluate(() => {
      const world = (window as unknown as Lab).__GAME__.scene.getScene('World') as World & { keeper: { x: number } };
      return Math.abs(world.keeper.x - world.parkLife.peacocks[0]!.walker.object.x);
    });
    expect(aside).toBeGreaterThan(24);
    expect(await page.evaluate(() => window.__ZOO__!.coins())).toBe(before + 1);
    expect(errors).toEqual([]);
  });

test('ardilla: come al pie de un árbol cualquiera, corre y se mete en la copa', async ({ page }) => {
  const errors = await enter(page, 'con');
  await nearTree(page);
  await spawn(page);
  expect(await states(page)).toEqual(['come']);
  await page.waitForTimeout(400);
  await page.screenshot({ path: test.info().outputPath('come.png') });
  await expect.poll(() => states(page), { timeout: 5000, intervals: [50] }).toEqual(['corre']);
  await expect.poll(() => states(page), { timeout: 30_000, intervals: [30] }).toEqual(['trepa']);
  await page.screenshot({ path: test.info().outputPath('trepa.png') });
  await expect.poll(() => states(page), { timeout: 5000 }).toEqual([]);
  expect(errors).toEqual([]);
});

test('ardilla: si se la toca mientras come, huye en el acto', async ({ page }) => {
  const errors = await enter(page, 'con');
  await nearTree(page);
  await spawn(page);
  const after = await page.evaluate(async () => {
    const world = (window as unknown as Lab).__GAME__.scene.getScene('World') as unknown as { parkLife: { squirrelAt(at: unknown, reach: number): unknown; squirrelPos(): unknown; scareSquirrel(s: unknown): void } };
    const life = world.parkLife;
    // Hasta que no se la ve, no se toca.
    for (let i = 0; i < 60 && !life.squirrelAt(life.squirrelPos(), 14); i++) await new Promise((r) => requestAnimationFrame(r));
    const before = window.__ZOO__!.park().squirrels[0]!.state;
    life.scareSquirrel(life.squirrelAt(life.squirrelPos(), 14));
    return [before, window.__ZOO__!.park().squirrels[0]!.state];
  });
  expect(after).toEqual(['come', 'huye']);
  await expect.poll(() => states(page), { timeout: 15_000 }).toEqual([]);
  expect(errors).toEqual([]);
});

test('sin sus hojas no se ve ninguno, no se tocan y no salen los dibujos de siempre', async ({ page }) => {
  const errors = await enter(page, 'sin');
  await nearTree(page);
  await page.evaluate(() => window.__ZOO__!.bringPeacock(0));
  await page.waitForTimeout(2500);
  expect(await page.evaluate(() => window.__ZOO__!.spawnSquirrel())).toBe(false);
  const seen = await page.evaluate(() => {
    const world = (window as unknown as Lab).__GAME__.scene.getScene('World') as World & { parkLife: { peacockAt(at: unknown, reach: number): number | null } };
    const { object } = world.parkLife.peacocks[0]!.walker;
    return { visible: object.visible, texture: object.texture.key, tap: world.parkLife.peacockAt({ x: object.x, y: object.y }, 20) };
  });
  expect(seen).toEqual({ visible: false, texture: '__DEFAULT', tap: null });
  expect(errors).toEqual([]);
});
