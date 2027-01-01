import { expect, test, type Page } from '@playwright/test';
import type * as Phaser from 'phaser';

/** Canela, Lucero, Tizón y Mancha en 3D: solo con sus dibujos importados (GitHub no los tiene). También montados. */
const CABALLOS = ['canela', 'lucero', 'tizon', 'mancha'] as const;
const LOOKS = ['caballo', 'caballo-lucero', 'caballo-mancha', 'caballo-tizon'];
const SICK = /^(enfermo|estornuda)/;

interface Vec { x: number; y: number }
interface Rect extends Vec { width: number; height: number }
interface Animal { residentId: string; rideRest: number; roam: { pos: Vec; target: Vec | null; rest: number }; walker: { object: Phaser.GameObjects.Sprite; moveTo(x: number, y: number): void; stop(): void } }
interface Pens { pens: { id: string; rect: Rect; space: { inner: Rect }; animals: Animal[] }[]; residentAt(at: Vec, state: unknown, reach: number): { residentId: string } | null }
interface Lab { __GAME__: Phaser.Game; __PENS__: () => Pens; __SEEN__: string[] }

async function start(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?sin-tutorial');
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.62);
  await page.waitForFunction(() => ['World', 'Hud'].every((s) => window.__ZOO__?.activeScenes().includes(s)));
  const manifest = await page.request.get('/art/manifest.json');
  test.skip(!manifest.ok() || !('caballo-mancha-cuidado' in ((await manifest.json()).dibujos3d ?? {})), 'Solo con los dibujos en 3D importados');
  await page.evaluate(async () => {
    const w = window as unknown as Lab;
    w.__PENS__ = () => (w.__GAME__.scene.getScene('World') as unknown as { pens: Pens }).pens;
    await window.__ZOO__!.addCoins(5000);
    if (!(await window.__ZOO__!.buy('establo'))) throw new Error('No se ha podido comprar el establo');
    for (let i = 0; i < 7; i++) if (!(await window.__ZOO__!.buy('extra-establo'))) throw new Error('No se ha podido comprar el animal');
    // Ningún visitante se los lleva a dar una vuelta: lo que se prueba es la cuidadora.
    for (const a of w.__PENS__().pens.find((p) => p.id === 'establo')!.animals) a.rideRest = 1e9;
  });
  return errors;
}
const dressed = (page: Page, ids: readonly string[]): Promise<unknown> => page.waitForFunction((all) => all.every((id) => window.__ZOO__!.penLion3d(id) !== null), ids, { timeout: 60_000 });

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
/** Suelta la comida encima del caballo y apunta los dibujos que pone. */
async function give(page: Page, food: 'zanahoria' | 'manzana' | 'piedra', ms: number): Promise<string[]> {
  await page.waitForFunction(() => window.__ZOO__!.feedFoodsHome());
  return drop(page, async () => {
    const { animal, foods } = (await page.evaluate(() => window.__ZOO__!.feedTargets()))!;
    return { from: foods[food]!, to: animal };
  }, 'feedLion3d', ms);
}

test('los cuatro con su hoja y se les toca la cara; suelto, montado y otra vez suelto, en 3D: siempre un solo Canela, nunca dos ni ninguno, ni el de siempre', async ({ page }) => {
  const errors = await start(page);
  await dressed(page, CABALLOS);
  const keys = await page.evaluate(() => {
    const world = (window as unknown as Lab).__GAME__.scene.getScene('World');
    return [...new Set((world.children.list as Phaser.GameObjects.Image[]).map((o) => o.texture?.key ?? '').filter((k) => k.startsWith('3d-caballo')))].sort();
  });
  expect(keys).toEqual(LOOKS.map((l) => `3d-${l}-paseo`).sort());

  // Tizón, con una gallina delante: en la cara, él; en la gallina, ella.
  const tapped = await page.evaluate(() => {
    const pens = (window as unknown as Lab).__PENS__();
    const { animals, space: { inner } } = pens.pens.find((p) => p.id === 'establo')!;
    const at = { x: inner.x + inner.width / 2, y: inner.y + inner.height / 2 };
    animals.forEach((a, i) => {
      const to = a.residentId === 'tizon' ? at : a.residentId === 'miga' ? { x: at.x, y: at.y + 10 } : { x: inner.x + 12 + i * 30, y: inner.y + inner.height - 6 };
      a.walker.moveTo(to.x, to.y);
      a.walker.stop();
      a.roam = { ...a.roam, pos: to, target: null, rest: 1e9 };
    });
    const who = (x: number, y: number): string | undefined => pens.residentAt({ x, y }, { counts: { establo: 8 } }, 14)?.residentId;
    return [who(at.x - 4, at.y - 32), who(at.x, at.y + 5)];
  });
  expect(tapped).toEqual(['tizon', 'miga']);

  // En cada fotograma que se pinta: cuántos Canela se ven y cómo.
  await page.evaluate(() => {
    const w = window as unknown as Lab;
    const world = w.__GAME__.scene.getScene('World');
    w.__SEEN__ = [];
    w.__GAME__.events.on('prerender', () => {
      const skins = (world.children.list as Phaser.GameObjects.Image[]).filter((o) => /^3d-caballo-(paseo|cuidado|trote)$/.test(o.texture?.key ?? '') && o.visible).length;
      const rider = window.__ZOO__!.riderLook();
      const now = `${skins} en 3D, ${rider ? 'llamado o montado' : 'suelto'}${rider?.classic ? ' Y EL DE SIEMPRE' : ''}`;
      if (w.__SEEN__.at(-1) !== now) w.__SEEN__.push(now);
    });
  });
  await page.waitForFunction(() => (window as unknown as Lab).__SEEN__.length > 0);
  expect(await page.evaluate(() => window.__ZOO__!.mount('canela', 'comida'))).toBe(true);
  await page.waitForFunction(() => window.__ZOO__!.riderSeated());
  await page.waitForTimeout(1500);
  const mounted = await page.evaluate(() => window.__ZOO__!.riderLook()!);
  expect(mounted.horse3d).toMatch(/^(pie|trota)-/);
  expect(mounted.rider3d).toBe(mounted.horse3d);
  // Escondido no se queda a medias de ningún gesto.
  expect(await page.evaluate(() => window.__ZOO__!.penLion3d('canela'))).toMatch(/^(quieto|parpadeo|pie-)/);
  await page.evaluate(() => window.__ZOO__!.advanceRide(600_000));
  await page.waitForFunction(() => window.__ZOO__!.ride() === null && window.__ZOO__!.horsesInStable().includes('canela'), undefined, { timeout: 90_000 });
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => (window as unknown as Lab).__SEEN__)).toEqual(['1 en 3D, suelto', '1 en 3D, llamado o montado', '1 en 3D, suelto']);
  expect(await page.evaluate(() => window.__ZOO__!.penLion3d('canela'))).not.toBeNull();
  expect(errors).toEqual([]);
});

test('Tizón: con la manzana, fiesta y la coge con los labios; zanahoria, sin manzana; piedra, asco; malito no se monta; curado', async ({ page }) => {
  const errors = await start(page);
  await dressed(page, ['tizon']);
  await page.evaluate(() => window.__ZOO__!.openFeed('tizon'));
  await page.waitForFunction(() => window.__ZOO__!.feedLion3d() !== null);
  const kinds = (names: string[]): string[] => names.map((n) => n.replace(/\d+$/, ''));
  const apple = await give(page, 'manzana', 2600);
  expect(apple).toContain('agacha2');
  expect(kinds(apple)).toEqual(expect.arrayContaining(['mastica', 'feliz']));
  const carrot = await give(page, 'zanahoria', 2600);
  expect(carrot).toContain('agacha1');
  expect(carrot).not.toContain('agacha2');
  expect(kinds(await give(page, 'piedra', 1200))).toContain('asco');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.__ZOO__!.activeScenes().includes('Feed'));

  await page.evaluate(() => void window.__ZOO__!.forceSick('tizon'));
  await page.waitForFunction(() => /^(enfermo|estornuda)/.test(window.__ZOO__!.penLion3d('tizon')!), undefined, { timeout: 60_000 });
  expect(await page.evaluate(() => window.__ZOO__!.mount('tizon', 'comida'))).toBe(false);
  await page.evaluate(async () => {
    await window.__ZOO__!.giveClinic();
    window.__ZOO__!.openClinic();
  });
  await page.waitForFunction(() => /^(enfermo|estornuda)/.test(window.__ZOO__!.clinicAnimal3d(window.__ZOO__!.clinicBeds()?.indexOf('tizon') ?? -1) ?? ''));
  await page.evaluate(() => window.__ZOO__!.openCure('tizon'));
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

test('sin sus hojas: en su recinto, los de siempre; al montar no sale el dibujo de siempre: sigue a pie y el caballo vuelve, sin errores', async ({ page }) => {
  await page.route('**/art/3d-caballo*', (route) => route.abort());
  const errors = await start(page);
  await page.evaluate(() => window.__ZOO__!.openFeed('canela'));
  await page.waitForFunction(() => window.__ZOO__!.feedTargets() !== null);
  await page.waitForTimeout(1500);
  expect(await page.evaluate((ids) => ids.map((id) => window.__ZOO__!.penLion3d(id)), CABALLOS)).toEqual([null, null, null, null]);
  expect(await page.evaluate(() => window.__ZOO__!.feedLion3d())).toBeNull();
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.__ZOO__!.activeScenes().includes('Feed'));
  expect(await page.evaluate(() => window.__ZOO__!.mount('canela', 'valla'))).toBe(true);
  const seen = await page.evaluate(
    () =>
      new Promise<string[]>((resolve) => {
        const all = new Set<string>();
        const world = (window as unknown as Lab).__GAME__.scene.getScene('World');
        const look = (): void => {
          const rider = window.__ZOO__!.riderLook();
          if (rider?.classic) all.add('el de siempre');
          if (window.__ZOO__!.riderSeated()) all.add('subida');
          if (rider) return;
          world.events.off('postupdate', look);
          resolve([...all]);
        };
        world.events.on('postupdate', look);
      }),
  );
  expect(seen).toEqual([]);
  expect(await page.evaluate(() => window.__ZOO__!.ride())).toBeNull();
  expect(await page.evaluate(() => window.__ZOO__!.keeperVisible())).toBe(true);
  await page.waitForFunction(() => window.__ZOO__!.horsesInStable().includes('canela'), undefined, { timeout: 60_000 });
  expect(errors).toEqual([]);
});
