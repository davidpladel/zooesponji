import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import type * as Phaser from 'phaser';

/** Cabras en la montaña, león en su roca y pandas en las tarimas: solo en el zoo grande y con los dibujos en 3D (GitHub no los tiene). */
interface Vec { x: number; y: number }
interface Beast { residentId: string | null; whim: number; climber: { climb: { piece: string } } | null; roam: { rest: number; target: Vec | null; pos: Vec }; walker: { object: Phaser.GameObjects.Sprite } }
interface World extends Phaser.Scene {
  keeper: Vec & { moveTo(x: number, y: number): void };
  pens: { pens: { id: string; animals: Beast[]; companion: Beast | null; rect: Vec & { width: number; height: number } }[] };
}
interface Lab { __GAME__: Phaser.Game }
const saves = JSON.parse(readFileSync(new URL('../unit/data/partidas-viejas.json', import.meta.url), 'utf8')) as { version: string; caso: string; guardado: unknown }[];

async function enter(page: Page, beside: Vec): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const manifest = await page.request.get('/art/manifest.json');
  test.skip(!manifest.ok() || !('cabra-paseo' in ((await manifest.json()).dibujos3d ?? {})), 'Solo con los dibujos en 3D importados');
  await page.addInitScript((data) => localStorage.setItem('zooesponji_v3_save', JSON.stringify(data)), saves.find((s) => s.version === 'v2.13.0' && s.caso === 'con-todo')!.guardado);
  await page.goto('/?sin-tutorial&vista=b&mapa=grande');
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  const box = (await page.locator('canvas').first().boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.62);
  await page.waitForFunction(() => ['World', 'Hud'].every((s) => window.__ZOO__?.activeScenes().includes(s)));
  await page.evaluate(({ x, y }) => ((window as unknown as Lab).__GAME__.scene.getScene('World') as World).keeper.moveTo(x * 16 + 8, y * 16 + 8), beside);
  return errors;
}
/** Les entran ganas a todos los de la jaula, y espera a que uno esté descansando subido a `piece`, a más de `up` px. */
const waitUp = (page: Page, pen: string, piece: string, up: number): Promise<string> =>
  page.waitForFunction(
    ([id, wanted, least]) => {
      const world = (window as unknown as Lab).__GAME__.scene.getScene('World') as World;
      const home = world.pens.pens.find((p) => p.id === id)!;
      const all = [...home.animals, ...(home.companion ? [home.companion] : [])];
      const found = all.find((w) => w.climber?.climb.piece === wanted && ((w.walker.object.getData('subido') as number | null) ?? 0) > least && w.walker.object.getData('salto') === null && !w.walker.object.anims.isPlaying);
      if (found) return found.residentId;
      for (const w of all) if (!w.climber) w.whim = Math.min(w.whim, 0);
      return null;
    },
    [pen, piece, up] as const,
    { timeout: 150_000, polling: 50 },
  ).then((h) => h.jsonValue()) as Promise<string>;
const heightOf = (page: Page, id: string): Promise<number> =>
  page.evaluate((who) => {
    const world = (window as unknown as Lab).__GAME__.scene.getScene('World') as World;
    const w = world.pens.pens.flatMap((p) => [...p.animals, ...(p.companion ? [p.companion] : [])]).find((a) => a.residentId === who)!;
    return (w.walker.object.getData('subido') as number | null) ?? 0;
  }, id);

test('una cabra sube a la cima; se la llama, baja enseguida y come', async ({ page }) => {
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 844, height: 390 });
  const errors = await enter(page, { x: 93, y: 48 });
  const id = await waitUp(page, 'cabra', 'montana_cabras', 45);
  await page.screenshot({ path: test.info().outputPath('cima.png') });
  await page.evaluate((who) => ((window as unknown as Lab).__GAME__.scene.getScene('World') as unknown as { feedResident(id: string): boolean }).feedResident(who), id);
  await expect.poll(() => heightOf(page, id), { timeout: 10_000 }).toBe(0);
  await page.waitForFunction(() => window.__ZOO__!.activeScenes().includes('Feed'), undefined, { timeout: 60_000 });
  expect(errors).toEqual([]);
});

test('el león o la leona suben a su roca', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = await enter(page, { x: 54, y: 49 });
  await waitUp(page, 'leon', 'roca_leones', 30);
  await page.screenshot({ path: test.info().outputPath('roca.png') });
  expect(errors).toEqual([]);
});

test('un panda sube por la rampa a la tarima de arriba', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = await enter(page, { x: 92, y: 90 });
  await waitUp(page, 'panda', 'plataforma_panda', 24);
  await page.screenshot({ path: test.info().outputPath('tarima.png') });
  expect(errors).toEqual([]);
});
