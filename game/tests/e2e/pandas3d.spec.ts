import { expect, test, type Page } from '@playwright/test';
import type * as Phaser from 'phaser';

/** Mochi, Pompón y Jose en 3D: solo con sus dibujos importados (GitHub no los tiene). Sin azar: la sed y el sitio se fuerzan. */
const PANDAS = ['mochi', 'pompon', 'jose'] as const;
const LOOKS = ['panda', 'panda-pompon', 'panda-jose'];
const GESTURE = /^(propio|guino|espalda|rueda|estornuda|bosteza)/;
const SICK = /^(enfermo|estornuda)/;

interface Vec { x: number; y: number }
interface Animal { residentId: string; thirst: number; roam: { pos: Vec; target: Vec | null; rest: number }; walker: { object: Phaser.GameObjects.Sprite; x: number; y: number; moveTo(x: number, y: number): void } }
interface PenLike { id: string; space: { inner: { x: number; y: number; width: number; height: number } }; animals: Animal[] }

async function start(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?mapa=antes&sin-tutorial');
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.62);
  await page.waitForFunction(() => ['World', 'Hud'].every((s) => window.__ZOO__?.activeScenes().includes(s)));
  const manifest = await page.request.get('/art/manifest.json');
  test.skip(!manifest.ok() || !('panda-jose-paseo' in ((await manifest.json()).dibujos3d ?? {})), 'Solo con los dibujos en 3D importados');
  await page.evaluate(async () => {
    await window.__ZOO__!.addCoins(5000);
    if (!(await window.__ZOO__!.buy('panda'))) throw new Error('No se ha podido comprar el recinto');
  });
  return errors;
}
/** Compra a los otros dos (Jose, el último) y deja la cámara en su jaula. */
async function buyAll(page: Page): Promise<void> {
  for (let i = 0; i < 2; i++) expect(await page.evaluate(() => window.__ZOO__!.buy('extra-panda'))).toBe(true);
}
/** La jaula, por dentro. */
const pen = (): PenLike => (((window as unknown as { __GAME__: Phaser.Game }).__GAME__.scene.getScene('World') as unknown as { pens: { pens: PenLike[] } }).pens.pens.find((p) => p.id === 'panda')!);
const names = (page: Page): Promise<(string | null)[]> => page.evaluate((ids) => ids.map((id) => window.__ZOO__!.penLion3d(id)), PANDAS);
async function lab(page: Page): Promise<void> {
  await page.addScriptTag({ content: `window.__PEN__ = ${pen.toString()}` });
  await buyAll(page);
  await page.waitForFunction((ids) => ids.every((id) => window.__ZOO__!.penLion3d(id) !== null), PANDAS, { timeout: 60_000 });
  await page.evaluate(() => {
    const world = (window as unknown as { __GAME__: Phaser.Game }).__GAME__.scene.getScene('World');
    const { inner } = (window as unknown as { __PEN__: () => PenLike }).__PEN__().space;
    world.cameras.main.stopFollow();
    world.events.on('postupdate', () => world.cameras.main.centerOn(inner.x + inner.width / 2, inner.y + inner.height / 2));
  });
}
/** Suelta la comida encima del panda y apunta las caras (`mastica2` → `mastica`) que pone. */
async function give(page: Page, food: 'zanahoria' | 'carne', ms: number): Promise<string[]> {
  await page.waitForFunction(() => window.__ZOO__!.feedFoodsHome());
  const { animal, foods } = (await page.evaluate(() => window.__ZOO__!.feedTargets()))!;
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.move(box.x + foods[food]!.x, box.y + foods[food]!.y);
  await page.mouse.down();
  await page.mouse.move(box.x + animal.x, box.y + animal.y, { steps: 6 });
  const seen = watch(page, 'feedLion3d', ms);
  await page.mouse.up();
  return seen;
}
const watch = (page: Page, hook: 'feedLion3d' | 'cureAnimal3d', ms: number): Promise<string[]> =>
  page.evaluate(
    ([which, time]) =>
      new Promise<string[]>((resolve) => {
        const seen = new Set<string>();
        const timer = setInterval(() => seen.add((window.__ZOO__![which]() ?? '').replace(/\d+$/, '')), 20);
        setTimeout(() => (clearInterval(timer), resolve([...seen])), time);
      }),
    [hook, ms] as const,
  );

/** Lo que mide el panda que está comiendo: el alto de su cuadro (los tres lo llenan casi igual). */
const mealHeight = (page: Page): Promise<number> =>
  page.evaluate(() => {
    const feed = (window as unknown as { __GAME__: Phaser.Game }).__GAME__.scene.getScene('Feed');
    return (feed.children.list as Phaser.GameObjects.Image[]).find((o) => o.texture?.key.startsWith('3d-panda'))!.displayHeight;
  });

test('recinto: los tres con su hoja y su gesto; Jose, comprado a mitad; beben en la orilla sin entrar en el agua', async ({ page }) => {
  const errors = await start(page);
  await lab(page);
  const keys = await page.evaluate(() => {
    const world = (window as unknown as { __GAME__: Phaser.Game }).__GAME__.scene.getScene('World');
    return [...new Set((world.children.list as Phaser.GameObjects.Image[]).map((o) => o.texture?.key ?? '').filter((k) => k.startsWith('3d-panda')))].sort();
  });
  expect(keys).toEqual(LOOKS.map((l) => `3d-${l}-paseo`).sort());

  // Quietos y sin sed: cada uno empieza por su gesto.
  const seen = await page.evaluate(
    (ids) =>
      new Promise<string[]>((resolve) => {
        const first: Record<string, string> = {};
        const started = performance.now();
        const timer = setInterval(() => {
          for (const a of (window as unknown as { __PEN__: () => PenLike }).__PEN__().animals) {
            a.thirst = 1e9;
            a.roam.rest = 1e9;
            const name = window.__ZOO__!.penLion3d(a.residentId)!;
            if (/^(propio|guino|espalda|rueda|estornuda|bosteza)/.test(name)) first[a.residentId] ??= name;
          }
          if (Object.keys(first).length < 3 && performance.now() - started < 40_000) return;
          clearInterval(timer);
          resolve(ids.map((id) => first[id] ?? ''));
        }, 20);
      }),
    PANDAS,
  );
  for (const name of seen) expect(name).toMatch(GESTURE);

  // Mochi tiene sed.
  const drink = await page.evaluate(
    () =>
      new Promise<{ frames: string[]; at: Vec; moved: boolean; inWater: number }>((resolve, reject) => {
        const world = (window as unknown as { __GAME__: Phaser.Game }).__GAME__.scene.getScene('World');
        const all = (window as unknown as { __PEN__: () => PenLike }).__PEN__().animals;
        const { inner } = (window as unknown as { __PEN__: () => PenLike }).__PEN__().space;
        const put = (a: Animal, at: Vec, rest: number): void => {
          a.walker.moveTo(at.x, at.y);
          a.roam = { ...a.roam, pos: at, target: null, rest };
        };
        const mochi = all.find((a) => a.residentId === 'mochi')!;
        all.filter((a) => a !== mochi).forEach((a, i) => put(a, { x: inner.x + 16 + i * 40, y: inner.y + inner.height - 14 }, 1e9));
        put(mochi, { x: 1052, y: 888 }, 1e9);
        mochi.thirst = 0;
        const out = { frames: [] as string[], at: { x: 0, y: 0 }, moved: false, inWater: 0 };
        const started = performance.now();
        const look = (): void => {
          const { x, y } = mochi.walker;
          const name = window.__ZOO__!.penLion3d('mochi')!;
          if (x > 1088 && x < 1136 && y > 864 && y < 912) out.inWater++;
          if (name.startsWith('bebe')) {
            if (out.frames.length > 0 && (x !== out.at.x || y !== out.at.y)) out.moved = true;
            out.frames.push(name);
            out.at = { x, y };
          } else if (out.frames.length > 0 || performance.now() - started > 60_000) {
            world.events.off('postupdate', look);
            if (out.frames.length > 0) resolve(out);
            else reject(new Error(`No ha bebido: ${name}`));
          }
        };
        world.events.on('postupdate', look);
      }),
  );
  expect(new Set(drink.frames)).toEqual(new Set(['bebe0', 'bebe1', 'bebe2', 'bebe3']));
  expect(drink).toMatchObject({ moved: false, inWater: 0 });
  expect(1088 - drink.at.x).toBeGreaterThan(0);
  expect(1088 - drink.at.x).toBeLessThan(24);
  expect(errors).toEqual([]);
});

test('Pompón come con las manos y pone cara de asco; Jose, malito y curado', async ({ page }) => {
  const errors = await start(page);
  await lab(page);
  await page.evaluate(() => window.__ZOO__!.openFeed('pompon'));
  await page.waitForFunction(() => window.__ZOO__!.feedLion3d() !== null);
  const adult = await mealHeight(page);
  const carrot = await give(page, 'zanahoria', 2400);
  expect(carrot).toEqual(expect.arrayContaining(['coge', 'mastica']));
  expect(carrot).not.toContain('asco');
  expect(await give(page, 'carne', 1200)).toContain('asco');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.__ZOO__!.activeScenes().includes('Feed'));

  // Jose, la cría, bastante más pequeño que los adultos.
  await page.evaluate(() => window.__ZOO__!.openFeed('jose'));
  await page.waitForFunction(() => window.__ZOO__!.feedLion3d() !== null);
  expect((await mealHeight(page)) / adult).toBeLessThan(0.85);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.__ZOO__!.activeScenes().includes('Feed'));

  await page.evaluate(() => window.__ZOO__!.forceSick('jose'));
  await page.waitForFunction(() => /^(enfermo|estornuda)/.test(window.__ZOO__!.penLion3d('jose')!), undefined, { timeout: 60_000 });
  await page.evaluate(async () => {
    await window.__ZOO__!.giveClinic();
    window.__ZOO__!.openClinic();
  });
  await page.waitForFunction(() => /^(enfermo|estornuda)/.test(window.__ZOO__!.clinicAnimal3d(window.__ZOO__!.clinicBeds()?.indexOf('jose') ?? -1) ?? ''));
  await page.evaluate(() => window.__ZOO__!.openCure('jose'));
  await page.waitForFunction(() => window.__ZOO__!.cureAnimal3d() !== null);
  const box = (await page.locator('canvas').boundingBox())!;
  let happy = false;
  for (const id of ['pastilla', 'jarabe', 'vendaje', 'termometro', 'pastilla', 'jarabe', 'vendaje', 'termometro'] as const) {
    expect(await page.evaluate(() => window.__ZOO__!.cureAnimal3d())).toMatch(SICK);
    const { animal, medicines } = (await page.evaluate(() => window.__ZOO__!.cureTargets()))!;
    await page.mouse.move(box.x + medicines[id]!.x, box.y + medicines[id]!.y);
    await page.mouse.down();
    await page.mouse.move(box.x + animal.x, box.y + animal.y, { steps: 6 });
    const faces = watch(page, 'cureAnimal3d', 1300);
    await page.mouse.up();
    happy = (await faces).includes('feliz');
    if (happy) break;
  }
  expect(happy).toBe(true);
  expect(errors).toEqual([]);
});

test('sin sus hojas, los pandas de siempre y sin errores', async ({ page }) => {
  await page.route('**/art/3d-panda*', (route) => route.abort());
  const errors = await start(page);
  await buyAll(page);
  await page.evaluate(() => window.__ZOO__!.openFeed('jose'));
  await page.waitForFunction(() => window.__ZOO__!.feedTargets() !== null);
  await page.waitForTimeout(1500);
  expect(await names(page)).toEqual([null, null, null]);
  expect(await page.evaluate(() => window.__ZOO__!.feedLion3d())).toBeNull();
  expect(errors).toEqual([]);
});
