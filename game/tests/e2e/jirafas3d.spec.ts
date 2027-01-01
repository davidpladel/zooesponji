import { expect, test, type Page } from '@playwright/test';
import type * as Phaser from 'phaser';

/** Lola y Pecas en 3D: solo con sus dibujos importados (GitHub no los tiene). Sin azar: el sitio y la sed se fuerzan. */
const JIRAFAS = ['lola', 'pecas'] as const;
const SICK = /^(enfermo|estornuda)/;
/** La charca de la sabana (del mapa). */
const POND = { x: 480, y: 160, size: 48 };

/** Donde acaba el cartel con el nombre en la ventana de comer (px, a 1280×720). */
const SIGN_BOTTOM = 126;
/** Lo que sube la cabeza en el salto de alegría dentro de su propio dibujo (`feliz2`), en partes del cuadro. */
const JUMP = 0.08;

interface Vec { x: number; y: number }
interface Animal { residentId: string; thirst: number; roam: { pos: Vec; target: Vec | null; rest: number }; walker: { object: Phaser.GameObjects.Sprite; x: number; y: number; moveTo(x: number, y: number): void; stop(): void } }
interface PenLike { id: string; animals: Animal[] }
interface Lab { __PEN__: () => PenLike; __GAME__: Phaser.Game; __PUT__: (id: string, at: Vec) => void }

async function start(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?mapa=antes&sin-tutorial');
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.62);
  await page.waitForFunction(() => ['World', 'Hud'].every((s) => window.__ZOO__?.activeScenes().includes(s)));
  const manifest = await page.request.get('/art/manifest.json');
  test.skip(!manifest.ok() || !('jirafa-pecas-cuidado' in ((await manifest.json()).dibujos3d ?? {})), 'Solo con los dibujos en 3D importados');
  await page.evaluate(async () => {
    await window.__ZOO__!.addCoins(5000);
    if (!(await window.__ZOO__!.buy('sabana'))) throw new Error('No se ha podido comprar el recinto');
    // Raya, Brisa y Pecas.
    for (let i = 0; i < 3; i++) if (!(await window.__ZOO__!.buy('extra-sabana'))) throw new Error('No se ha podido comprar el animal');
    const w = window as unknown as Lab;
    const world = w.__GAME__.scene.getScene('World');
    w.__PEN__ = () => (world as unknown as { pens: { pens: PenLike[] } }).pens.pens.find((p) => p.id === 'sabana')!;
    w.__PUT__ = (id, at) => {
      const a = w.__PEN__().animals.find((d) => d.residentId === id)!;
      a.walker.moveTo(at.x, at.y);
      a.walker.stop();
      a.roam = { ...a.roam, pos: at, target: null, rest: 1e9 };
      a.thirst = 1e9;
    };
    world.cameras.main.stopFollow();
    world.events.on('postupdate', () => world.cameras.main.centerOn(400, 140));
    w.__PUT__('lola', { x: 340, y: 150 });
    w.__PUT__('pecas', { x: 400, y: 200 });
    w.__PUT__('raya', { x: 270, y: 90 });
    w.__PUT__('brisa', { x: 270, y: 200 });
  });
  return errors;
}
const dressed = (page: Page): Promise<unknown> => page.waitForFunction((all) => all.every((id) => window.__ZOO__!.penLion3d(id) !== null), JIRAFAS, { timeout: 60_000 });

async function drop(page: Page, targets: () => Promise<{ from: Vec; to: Vec }>, hook: 'feedLion3d' | 'cureAnimal3d', ms: number): Promise<string[]> {
  const box = (await page.locator('canvas').boundingBox())!;
  const { from, to } = await targets();
  await page.mouse.move(box.x + from.x, box.y + from.y);
  await page.mouse.down();
  await page.mouse.move(box.x + to.x, box.y + to.y, { steps: 6 });
  const seen = page.evaluate(
    ([which, time]) =>
      new Promise<string[]>((resolve) => {
        const all = new Set<string>();
        const timer = setInterval(() => all.add(window.__ZOO__![which]() ?? ''), 20);
        setTimeout(() => (clearInterval(timer), resolve([...all])), time);
      }),
    [hook, ms] as const,
  );
  await page.mouse.up();
  return seen;
}
/** Suelta la comida encima de la jirafa y apunta los dibujos que pone. */
async function give(page: Page, food: 'platano' | 'lechuga' | 'carne', ms: number): Promise<string[]> {
  await page.waitForFunction(() => window.__ZOO__!.feedFoodsHome());
  return drop(page, async () => {
    const { animal, foods } = (await page.evaluate(() => window.__ZOO__!.feedTargets()))!;
    return { from: foods[food]!, to: animal };
  }, 'feedLion3d', ms);
}
const kinds = (names: string[]): string[] => names.map((n) => n.replace(/\d+$/, ''));

test('las dos con su hoja; Pecas bebe con las patas abiertas, el hocico llega al agua y ella no la pisa; tocarle la cabeza a Lola abre su comida', async ({ page }) => {
  const errors = await start(page);
  await dressed(page);
  const log = await page.evaluate(
    (pond) =>
      new Promise<{ frames: string[]; flips: boolean[]; feet: Vec[]; wet: number }>((resolve) => {
        const w = window as unknown as Lab;
        const world = w.__GAME__.scene.getScene('World');
        const pecas = w.__PEN__().animals.find((a) => a.residentId === 'pecas')!;
        pecas.thirst = 0;
        const out = { frames: [] as string[], flips: [] as boolean[], feet: [] as Vec[], wet: 0 };
        const look = (): void => {
          const name = window.__ZOO__!.penLion3d('pecas')!;
          const { x, y } = pecas.walker;
          if (x > pond.x && x < pond.x + pond.size && y > pond.y && y < pond.y + pond.size) out.wet++;
          if (name.startsWith('bebe')) {
            const skin = (world.children.list as Phaser.GameObjects.Image[]).find((o) => o.texture?.key === '3d-jirafa-pecas-paseo')!;
            if (out.frames.at(-1) !== name) out.frames.push(name);
            out.flips.push(skin.flipX);
            if (out.feet.at(-1)?.x !== x || out.feet.at(-1)?.y !== y) out.feet.push({ x, y });
          } else if (out.frames.length > 0) {
            world.events.off('postupdate', look);
            resolve(out);
          }
        };
        world.events.on('postupdate', look);
      }),
    POND,
  );
  expect(log.frames.slice(0, 3)).toEqual(['bebe0', 'bebe1', 'bebe2']);
  expect(log.frames.at(-1)).toBe('bebe4');
  expect(log.wet).toBe(0);
  expect(log.feet).toHaveLength(1);
  // Llega por la izquierda de la charca y la mira (los dibujos miran a la izquierda: va del revés).
  expect(new Set(log.flips)).toEqual(new Set([true]));
  const gap = POND.x - log.feet[0]!.x;
  expect(gap).toBeGreaterThan(8);
  expect(gap).toBeLessThan(28);

  // La cabeza de Lola queda a unos 57 px del suelo: un toque ahí es para ella.
  const head = await page.evaluate(() => {
    const world = (window as unknown as Lab).__GAME__.scene.getScene('World');
    const feet = window.__ZOO__!.residentScreenPos('lola')!;
    return { x: feet.x, y: feet.y - 57 * world.cameras.main.zoomX };
  });
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + head.x, box.y + head.y);
  await page.waitForFunction(() => window.__ZOO__!.activeScenes().includes('Feed'), undefined, { timeout: 60_000 });
  await page.waitForFunction(() => window.__ZOO__!.feedLion3d() !== null);
  const key = await page.evaluate(() => (window as unknown as Lab).__GAME__.scene.getScene('Feed').children.list.map((o) => (o as Phaser.GameObjects.Image).texture?.key ?? '').filter((k) => k.startsWith('3d-')));
  expect(key).toEqual(['3d-jirafa-comida']);
  expect(errors).toEqual([]);
});

test('Pecas: el plátano, de fiesta y sin meter la cabeza bajo el cartel; lechuga, sin plátano; carne, asco; malita y curada', async ({ page }) => {
  const errors = await start(page);
  await dressed(page);
  await page.evaluate(() => window.__ZOO__!.openFeed('pecas'));
  await page.waitForFunction(() => window.__ZOO__!.feedLion3d() !== null);
  // Lo más arriba que llega su cuadro, con el margen vacío que lleva encima descontado (`alto` y `suelo` de su hoja).
  await page.evaluate(async (jump) => {
    const info = (await (await fetch('/art/manifest.json')).json()).dibujos3d['jirafa-pecas-comida'] as { alto: number };
    const feed = (window as unknown as Lab).__GAME__.scene.getScene('Feed');
    const w = window as unknown as { __TOP__: number };
    w.__TOP__ = 1e9;
    feed.events.on('postupdate', () => {
      const skin = (feed.children.list as Phaser.GameObjects.Image[]).find((o) => /^3d-jirafa-pecas-comida$/.test(o.texture?.key ?? ''))!;
      w.__TOP__ = Math.min(w.__TOP__, skin.y - skin.displayHeight * (info.alto + (window.__ZOO__!.feedLion3d()?.startsWith('feliz') ? jump : 0)));
    });
  }, JUMP);
  const banana = await give(page, 'platano', 3000);
  expect(banana).toContain('agacha2');
  expect(kinds(banana)).toEqual(expect.arrayContaining(['mastica', 'feliz']));
  expect(await page.evaluate(() => (window as unknown as { __TOP__: number }).__TOP__)).toBeGreaterThan(SIGN_BOTTOM);
  const lettuce = await give(page, 'lechuga', 2600);
  expect(lettuce).toContain('agacha1');
  expect(lettuce).not.toContain('agacha2');
  expect(kinds(await give(page, 'carne', 1200))).toContain('asco');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.__ZOO__!.activeScenes().includes('Feed'));

  await page.evaluate(() => void window.__ZOO__!.forceSick('pecas'));
  await page.waitForFunction(() => /^(enfermo|estornuda)/.test(window.__ZOO__!.penLion3d('pecas')!), undefined, { timeout: 60_000 });
  await page.evaluate(async () => {
    await window.__ZOO__!.giveClinic();
    window.__ZOO__!.openClinic();
  });
  await page.waitForFunction(() => /^(enfermo|estornuda)/.test(window.__ZOO__!.clinicAnimal3d(window.__ZOO__!.clinicBeds()?.indexOf('pecas') ?? -1) ?? ''));
  await page.evaluate(() => window.__ZOO__!.openCure('pecas'));
  await page.waitForFunction(() => window.__ZOO__!.cureAnimal3d() !== null);
  let happy = false;
  for (const id of ['pastilla', 'jarabe', 'vendaje', 'termometro', 'pastilla', 'jarabe', 'vendaje', 'termometro'] as const) {
    expect(await page.evaluate(() => window.__ZOO__!.cureAnimal3d())).toMatch(SICK);
    const faces = await drop(page, async () => {
      const { animal, medicines } = (await page.evaluate(() => window.__ZOO__!.cureTargets()))!;
      return { from: medicines[id]!, to: animal };
    }, 'cureAnimal3d', 1300);
    happy = kinds(faces).includes('feliz');
    if (happy) break;
  }
  expect(happy).toBe(true);
  expect(errors).toEqual([]);
});

test('sin sus hojas: las jirafas de siempre, no van a beber y sin errores', async ({ page }) => {
  await page.route('**/art/3d-jirafa*', (route) => route.abort());
  const errors = await start(page);
  await page.evaluate(() => void ((window as unknown as Lab).__PEN__().animals.find((a) => a.residentId === 'lola')!.thirst = 0));
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => (window as unknown as Lab).__PEN__().animals.find((a) => a.residentId === 'lola')!.roam.target)).toBeNull();
  await page.evaluate(() => window.__ZOO__!.openFeed('pecas'));
  await page.waitForFunction(() => window.__ZOO__!.feedTargets() !== null);
  await page.waitForTimeout(1500);
  expect(await page.evaluate((ids) => ids.map((id) => window.__ZOO__!.penLion3d(id)), JIRAFAS)).toEqual([null, null]);
  expect(await page.evaluate(() => window.__ZOO__!.feedLion3d())).toBeNull();
  expect(errors).toEqual([]);
});
