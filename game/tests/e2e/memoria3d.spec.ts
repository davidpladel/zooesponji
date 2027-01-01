import { expect, test, type Page } from '@playwright/test';
import type * as Phaser from 'phaser';

/** Las hojas en 3D se cargan cerca y se sueltan lejos y al cerrar la comida: solo con los dibujos importados (GitHub no los tiene). */
interface Vec { x: number; y: number }
interface PenLike { id: string; rect: Vec & { width: number; height: number }; animals: { walker: { object: Phaser.GameObjects.Sprite } }[] }
interface Lab { __GAME__: Phaser.Game; __AT__: Vec }

/** Todos los recintos y sus animales, comprados. */
async function start(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?sin-tutorial');
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.62);
  await page.waitForFunction(() => ['World', 'Hud'].every((s) => window.__ZOO__?.activeScenes().includes(s)));
  const manifest = await page.request.get('/art/manifest.json');
  test.skip(!manifest.ok() || !('jirafa-paseo' in ((await manifest.json()).dibujos3d ?? {})), 'Solo con los dibujos en 3D importados');
  await page.evaluate(async () => {
    const zoo = window.__ZOO__!;
    await zoo.addCoins(90_000);
    const pens = ['pantera', 'panda', 'estanque', 'ovejas', 'cerdos', 'establo', 'pinguinos', 'sabana', 'elefantes-africanos', 'elefantes-asiaticos'] as const;
    for (const id of pens) if (!(await zoo.buy(id))) throw new Error(`No se ha podido comprar ${id}`);
    for (const id of ['cabra', ...pens] as const) while (await zoo.buy(`extra-${id}`));
    const world = (window as unknown as Lab).__GAME__.scene.getScene('World');
    world.cameras.main.stopFollow();
    world.events.on('postupdate', () => {
      const at = (window as unknown as Partial<Lab>).__AT__;
      if (at) world.cameras.main.centerOn(at.x, at.y);
    });
  });
  return errors;
}
/** La cámara, de golpe, al centro de ese recinto. */
const look = (page: Page, id: string): Promise<void> =>
  page.evaluate((penId) => {
    const lab = window as unknown as Lab;
    const { rect } = (lab.__GAME__.scene.getScene('World') as unknown as { pens: { pens: PenLike[] } }).pens.pens.find((p) => p.id === penId)!;
    lab.__AT__ = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
  }, id);
const sheets = (page: Page, kind: string): Promise<string[]> => page.evaluate((end) => (window as unknown as Lab).__GAME__.textures.getTextureKeys().filter((k) => k.startsWith('3d-') && k.endsWith(end)).sort(), `-${kind}`);
/** De cada animal del recinto: cuántos dibujos suyos se pintan (siempre uno: el de siempre o el 3D) y si es el 3D. */
const drawn = (page: Page, id: string): Promise<{ one: boolean; in3d: boolean }[]> =>
  page.evaluate((penId) => {
    const world = (window as unknown as Lab).__GAME__.scene.getScene('World');
    const camera = world.cameras.main;
    const skins = (world.children.list as Phaser.GameObjects.Image[]).filter((o) => o.visible && /^3d-(?!cuidadora)/.test(o.texture?.key ?? ''));
    return (world as unknown as { pens: { pens: PenLike[] } }).pens.pens
      .find((p) => p.id === penId)!
      .animals.map(({ walker: { object } }) => {
        const mine = skins.filter((s) => Math.abs(s.x - object.x) < 0.01 && Math.abs(s.depth - object.depth) < 0.01).length;
        return { one: mine + (object.willRender(camera) ? 1 : 0) === 1, in3d: mine === 1 };
      });
  }, id);
const all3d = (page: Page, id: string): Promise<void> => expect.poll(async () => (await drawn(page, id)).every((a) => a.one && a.in3d), { timeout: 30_000 }).toBe(true);

test('alejarse suelta las hojas de paseo y volver las trae: siempre un dibujo por animal, y todos en 3D al llegar', async ({ page }) => {
  const errors = await start(page);
  await look(page, 'sabana');
  await all3d(page, 'sabana');
  expect(await sheets(page, 'paseo')).toContain('3d-jirafa-paseo');

  // Lejos de todo: los cerdos están en la otra punta.
  await look(page, 'cerdos');
  await all3d(page, 'cerdos');
  await expect.poll(() => sheets(page, 'paseo'), { timeout: 15_000 }).not.toContain('3d-jirafa-paseo');
  expect((await sheets(page, 'paseo')).length).toBeLessThan(30);

  // De vuelta: hasta que llegan, el de siempre; nunca dos ni ninguno.
  await look(page, 'sabana');
  for (let i = 0; i < 10; i++) for (const a of await drawn(page, 'sabana')) expect(a.one).toBe(true);
  await all3d(page, 'sabana');
  expect(errors).toEqual([]);
});

test('la hoja de comer se suelta al cerrar; si se vuelve a abrir enseguida, sigue en 3D', async ({ page }) => {
  const errors = await start(page);
  const feed = async (): Promise<void> => {
    await page.evaluate(() => window.__ZOO__!.openFeed('tembo'));
    await page.waitForFunction(() => window.__ZOO__!.feedLion3d() !== null, undefined, { timeout: 30_000 });
  };
  const close = async (): Promise<void> => {
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !window.__ZOO__!.activeScenes().includes('Feed'));
  };
  const mine = '3d-elefante-africano-comida';
  await feed();
  await close();
  await feed();
  // Abierta más de lo que aguanta una hoja sin uso: no se suelta.
  await page.waitForTimeout(4000);
  expect(await sheets(page, 'comida')).toContain(mine);
  expect(await page.evaluate(() => window.__ZOO__!.feedLion3d())).not.toBeNull();
  await close();
  await expect.poll(() => sheets(page, 'comida'), { timeout: 15_000 }).not.toContain(mine);
  await feed();
  expect(errors).toEqual([]);
});

test('malito y lejos: ni su hoja; al acercarse, la cara pachucha, y al curarse se suelta', async ({ page }) => {
  const errors = await start(page);
  await look(page, 'cerdos');
  await all3d(page, 'cerdos');
  await page.evaluate(() => window.__ZOO__!.forceSick('lola'));
  await page.waitForTimeout(1000);
  expect(await sheets(page, 'cuidado')).not.toContain('3d-jirafa-cuidado');
  await look(page, 'sabana');
  await page.waitForFunction(() => /^(enfermo|estornuda)/.test(window.__ZOO__!.penLion3d('lola') ?? ''), undefined, { timeout: 60_000 });
  await page.evaluate(() => window.__ZOO__!.cureResident('lola'));
  await expect.poll(() => sheets(page, 'cuidado'), { timeout: 15_000 }).not.toContain('3d-jirafa-cuidado');
  await all3d(page, 'sabana');
  expect(errors).toEqual([]);
});
