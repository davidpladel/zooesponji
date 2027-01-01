import { expect, test, type Page, type Route } from '@playwright/test';
import type * as Phaser from 'phaser';

/**
 * Con la vista nueva y el zoo grande, los animales de píxeles no se ven nunca (David, 2026-12-28): ni mientras cargan los nuevos, ni si su
 * dibujo falla, ni al volver a una jaula. En su sitio, la figurita. Solo con los dibujos importados (GitHub no los tiene).
 */
test.setTimeout(120_000);

type Mode = 'ok' | 'hold' | 'fail';
interface Vec { x: number; y: number }
interface PenLike { id: string; animals: { walker: { object: Phaser.GameObjects.Sprite; x: number; y: number } }[] }
interface Lab { __GAME__: Phaser.Game; __AT__?: Vec; __OLD__: string[] }

/** Las hojas de los animales, a voluntad: pasan, se quedan esperando o fallan. Menos las de los leones que espera la portada. */
class Net {
  private mode: Mode = 'hold';
  private waiting: (() => void)[] = [];
  readonly asked: string[] = [];

  async listen(page: Page): Promise<void> {
    await page.route(/\/art\/3d-(?!leona?-(paseo|comida)|cuidadora).*-(paseo|comida|cuidado|barro)\.webp/, async (route: Route) => {
      this.asked.push(route.request().url());
      if (this.mode === 'hold') await new Promise<void>((go) => this.waiting.push(go));
      await (this.mode === 'fail' ? route.abort() : route.continue()).catch(() => {});
    });
  }

  set(mode: Mode): void {
    this.mode = mode;
    if (mode !== 'hold') this.waiting.splice(0).forEach((go) => go());
  }
}

/** Entra en el zoo grande y, desde el arranque, apunta en cada fotograma cualquier animal de píxeles que se pinte, en la pantalla que sea. */
async function start(page: Page, net: Net, before?: () => Promise<unknown>): Promise<string[]> {
  const manifest = await page.request.get('/art/manifest.json');
  const art = manifest.ok() ? ((await manifest.json()) as { dibujos3d?: object; retratos?: object; parque3dGrande?: object }) : {};
  test.skip(!art.retratos || !art.parque3dGrande || !('jirafa-paseo' in (art.dibujos3d ?? {})), 'Solo con los dibujos en 3D importados');
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await net.listen(page);
  await before?.();
  await page.goto('/?sin-tutorial&vista=b&mapa=grande');
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  await page.evaluate(() => {
    const lab = window as unknown as Lab;
    lab.__OLD__ = [];
    const walk = (list: Phaser.GameObjects.GameObject[], camera: Phaser.Cameras.Scene2D.Camera, scene: string): void => {
      for (const o of list as (Phaser.GameObjects.Sprite & { list?: Phaser.GameObjects.GameObject[] })[]) {
        if (!o.willRender(camera)) continue;
        if (o.list) walk(o.list, camera, scene);
        else if (/^art-(animal|companion)-/.test(o.texture?.key ?? '')) lab.__OLD__.push(`${scene}: ${o.texture.key}`);
      }
    };
    lab.__GAME__.events.on('postrender', () => {
      for (const s of lab.__GAME__.scene.getScenes(true)) walk(s.children.list, s.cameras.main, s.scene.key);
    });
  });
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.62);
  await page.waitForFunction(() => ['World', 'Hud'].every((s) => window.__ZOO__?.activeScenes().includes(s)));
  await page.evaluate(async () => {
    const zoo = window.__ZOO__!;
    await zoo.addCoins(90_000);
    for (const id of ['panda', 'cerdos', 'pinguinos', 'sabana', 'elefantes-africanos'] as const) await zoo.buy(id);
    const lab = window as unknown as Lab;
    const world = lab.__GAME__.scene.getScene('World');
    world.cameras.main.stopFollow();
    world.events.on('postupdate', () => {
      if (lab.__AT__) world.cameras.main.centerOn(lab.__AT__.x, lab.__AT__.y);
    });
  });
  return errors;
}

/** La cámara, de golpe, encima de los animales de ese recinto. */
const look = (page: Page, id: string): Promise<void> =>
  page.evaluate((penId) => {
    const lab = window as unknown as Lab;
    const { animals } = (lab.__GAME__.scene.getScene('World') as unknown as { pens: { pens: PenLike[] } }).pens.pens.find((p) => p.id === penId)!;
    const mean = (of: (w: Vec) => number): number => animals.reduce((sum, a) => sum + of(a.walker), 0) / animals.length;
    lab.__AT__ = { x: mean((w) => w.x), y: mean((w) => w.y) };
  }, id);

/** Qué se pinta de cada animal del recinto: su figurita, su dibujo bueno, los dos o nada. */
const drawn = (page: Page, id: string): Promise<string[]> =>
  page.evaluate((penId) => {
    const world = (window as unknown as Lab).__GAME__.scene.getScene('World');
    const shown = (world.children.list as Phaser.GameObjects.Image[]).filter((o) => o.willRender(world.cameras.main) && /^(figuritas$|3d-(?!cuidadora))/.test(o.texture?.key ?? ''));
    return (world as unknown as { pens: { pens: PenLike[] } }).pens.pens
      .find((p) => p.id === penId)!
      .animals.map(({ walker: { object } }) =>
        shown
          .filter((s) => Math.abs(s.x - object.x) < 0.01 && Math.abs(s.depth - object.depth) < 0.01)
          .map((s) => (s.texture.key === 'figuritas' ? 'figurita' : 'bueno'))
          .join('+'),
      );
  }, id);
const all = async (page: Page, id: string, what: 'figurita' | 'bueno'): Promise<void> => {
  await expect.poll(async () => [...new Set(await drawn(page, id))], { timeout: 30_000 }).toEqual([what]);
};
/** Cuántas figuritas y dibujos buenos pinta esa pantalla. */
const inScene = (page: Page, key: string): Promise<{ figurita: number; bueno: number }> =>
  page.evaluate((name) => {
    const scene = (window as unknown as Lab).__GAME__.scene.getScene(name);
    const keys = (scene.children.list as Phaser.GameObjects.Image[]).filter((o) => o.willRender(scene.cameras.main)).map((o) => o.texture?.key ?? '');
    return { figurita: keys.filter((k) => k === 'figuritas').length, bueno: keys.filter((k) => /^3d-(?!cuidadora)/.test(k)).length };
  }, key);
const old = (page: Page): Promise<string[]> => page.evaluate(() => [...new Set((window as unknown as Lab).__OLD__)]);

test('al llegar de golpe a una jaula se ven las figuritas, y después los buenos', async ({ page }) => {
  const net = new Net();
  const errors = await start(page, net);
  // Primero las dos jaulas sin dibujos: al dejarlos pasar llegan los de todas las recién compradas, no solo los de la que se mira.
  net.set('hold');
  for (const id of ['sabana', 'pinguinos']) {
    await look(page, id);
    await all(page, id, 'figurita');
  }
  net.set('ok');
  for (const id of ['pinguinos', 'sabana']) {
    await look(page, id);
    await all(page, id, 'bueno');
  }
  expect(await old(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test('si la hoja falla sigue la figurita, y se vuelve a pedir sola', async ({ page }) => {
  const net = new Net();
  const errors = await start(page, net);
  net.set('fail');
  await look(page, 'sabana');
  await expect.poll(() => net.asked.some((url) => url.includes('3d-jirafa-paseo')), { timeout: 15_000 }).toBe(true);
  await all(page, 'sabana', 'figurita');
  net.set('ok');
  await all(page, 'sabana', 'bueno');
  expect(await old(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test('al volver a una jaula cuya hoja se soltó: nunca un hueco ni el de píxeles', async ({ page }) => {
  const net = new Net();
  const errors = await start(page, net);
  net.set('ok');
  await look(page, 'sabana');
  await all(page, 'sabana', 'bueno');
  // Lejos y con el zoo lleno: la memoria pasa del tope y el juego suelta la de la jirafa.
  await look(page, 'cerdos');
  await page.evaluate(async () => {
    const zoo = window.__ZOO__!;
    for (const id of ['pantera', 'estanque', 'ovejas', 'establo', 'elefantes-asiaticos'] as const) await zoo.buy(id);
    for (const id of ['cabra', 'pantera', 'panda', 'estanque', 'ovejas', 'cerdos', 'establo', 'pinguinos', 'elefantes-africanos', 'elefantes-asiaticos'] as const) while (await zoo.buy(`extra-${id}`));
  });
  await expect.poll(() => page.evaluate(() => (window as unknown as Lab).__GAME__.textures.exists('3d-jirafa-paseo')), { timeout: 30_000 }).toBe(false);
  net.set('hold');
  await look(page, 'sabana');
  for (let i = 0; i < 10; i++) for (const seen of await drawn(page, 'sabana')) expect(['figurita', 'bueno']).toContain(seen);
  net.set('ok');
  await all(page, 'sabana', 'bueno');
  expect(await old(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test('comer, el baño, la camilla y la cura: figurita si falla la hoja, y el bueno al llegar', async ({ page }) => {
  const net = new Net();
  const errors = await start(page, net);
  const closed = (name: string): Promise<unknown> => page.waitForFunction((n) => !window.__ZOO__!.activeScenes().includes(n), name);
  const both = async (name: string): Promise<void> => {
    await expect.poll(() => inScene(page, name), { timeout: 15_000 }).toMatchObject({ figurita: 1, bueno: 0 });
    net.set('ok');
    await expect.poll(async () => (await inScene(page, name)).figurita, { timeout: 30_000 }).toBe(0);
    expect((await inScene(page, name)).bueno).toBeGreaterThan(0);
  };

  net.set('fail');
  await page.evaluate(() => window.__ZOO__!.openFeed('lola'));
  await both('Feed');
  await page.evaluate(() => window.__ZOO__!.back());
  await closed('Feed');

  net.set('fail');
  await page.evaluate(async () => {
    await window.__ZOO__!.forceSoil('rosita');
    window.__ZOO__!.openClean('rosita');
  });
  await both('Clean');
  await page.evaluate(() => window.__ZOO__!.back());
  await closed('Clean');

  net.set('fail');
  await page.evaluate(async () => {
    await window.__ZOO__!.giveClinic();
    await window.__ZOO__!.forceSick('tembo');
    window.__ZOO__!.openClinic();
  });
  await page.waitForFunction(() => window.__ZOO__!.clinicBeds() !== null);
  await both('Clinic');
  net.set('fail');
  const bed = (await page.evaluate(() => window.__ZOO__!.clinicBedPos(0)))!;
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + bed.x, box.y + bed.y);
  await page.waitForFunction(() => window.__ZOO__!.cureDoses() !== null, undefined, { timeout: 20_000 });
  // La hoja de la camilla puede seguir en memoria: aquí basta con que se vea uno, y nunca el de píxeles.
  await expect.poll(async () => { const s = await inScene(page, 'Cure'); return s.figurita + s.bueno; }, { timeout: 15_000 }).toBeGreaterThan(0);
  expect(await old(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test('sin la lámina de retratos no hay figuritas ni peanas con animal: nada, pero nunca el de píxeles', async ({ page }) => {
  const net = new Net();
  const errors = await start(page, net, () => page.route(/\/art\/.*retratos.*\.webp/, (route) => route.abort()));
  await look(page, 'sabana');
  await page.waitForTimeout(1000);
  expect([...new Set(await drawn(page, 'sabana'))]).toEqual(['']);
  await page.evaluate(() => window.__ZOO__!.openShop());
  await page.waitForFunction(() => window.__ZOO__!.activeScenes().includes('Shop') && window.__ZOO__!.shopDoorScreenPos() !== null, undefined, { timeout: 20_000 });
  await page.waitForTimeout(500);
  expect(await old(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test('en el zoo grande no hay dos postes de flechas pegados', async ({ page }) => {
  const manifest = await page.request.get('/art/manifest.json');
  const pieces = manifest.ok() ? ((await manifest.json()) as { parque3dGrande?: { puestos: (Vec & { p: string })[] } }).parque3dGrande?.puestos : undefined;
  test.skip(!pieces, 'Solo con los dibujos en 3D importados');
  const posts = pieces!.filter(({ p }) => p === 'flechas');
  expect(posts.length).toBeGreaterThan(5);
  const close = posts.flatMap((a, i) => posts.slice(i + 1).filter((b) => Math.hypot(a.x - b.x, a.y - b.y) < 90).map((b) => [a, b]));
  expect(close).toEqual([]);
});
