import { expect, test, type Page } from '@playwright/test';
import type * as Phaser from 'phaser';

/** Lana, Bolita, Trueno, Algodón y Rizos en 3D: solo con sus dibujos importados (GitHub no los tiene). Sin azar: el sitio y el destino se fuerzan. */
const OVEJAS = ['lana', 'bolita', 'trueno', 'algodon', 'rizos'] as const;
const LOOKS = ['oveja', 'oveja-bolita', 'oveja-trueno', 'oveja-algodon', 'oveja-rizos'];
const SICK = /^(enfermo|estornuda)/;

interface Vec { x: number; y: number }
interface Rect extends Vec { width: number; height: number }
interface Animal { residentId: string; roam: { pos: Vec; target: Vec | null; rest: number }; walker: { object: Phaser.GameObjects.Sprite; x: number; y: number; moveTo(x: number, y: number): void } }
interface PenLike { id: string; rect: Rect; space: { inner: Rect }; animals: Animal[] }
interface Lab { __PEN__: () => PenLike; __GAME__: Phaser.Game }

async function start(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?sin-tutorial');
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.62);
  await page.waitForFunction(() => ['World', 'Hud'].every((s) => window.__ZOO__?.activeScenes().includes(s)));
  const manifest = await page.request.get('/art/manifest.json');
  test.skip(!manifest.ok() || !('oveja-rizos-paseo' in ((await manifest.json()).dibujos3d ?? {})), 'Solo con los dibujos en 3D importados');
  await page.evaluate(async () => {
    await window.__ZOO__!.addCoins(5000);
    if (!(await window.__ZOO__!.buy('ovejas'))) throw new Error('No se ha podido comprar el recinto');
  });
  return errors;
}
const buyMore = async (page: Page, n: number): Promise<void> => {
  for (let i = 0; i < n; i++) expect(await page.evaluate(() => window.__ZOO__!.buy('extra-ovejas'))).toBe(true);
};
const dressed = (page: Page, ids: readonly string[]): Promise<unknown> => page.waitForFunction((all) => all.every((id) => window.__ZOO__!.penLion3d(id) !== null), ids, { timeout: 60_000 });
/** El recinto por dentro, para la prueba, y la cámara en él. */
async function lab(page: Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as unknown as Lab;
    const world = w.__GAME__.scene.getScene('World');
    w.__PEN__ = () => (world as unknown as { pens: { pens: PenLike[] } }).pens.pens.find((p) => p.id === 'ovejas')!;
    const { rect } = w.__PEN__();
    world.cameras.main.stopFollow();
    world.events.on('postupdate', () => world.cameras.main.centerOn(rect.x + rect.width / 2, rect.y + rect.height / 2));
  });
}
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
        const timer = setInterval(() => all.add((window.__ZOO__![which]() ?? '').replace(/\d+$/, '')), 20);
        setTimeout(() => (clearInterval(timer), resolve([...all])), time);
      }),
    [hook, ms] as const,
  );
  await page.mouse.up();
  return seen;
}
/** Suelta la comida encima de la oveja y apunta las caras (`mastica2` → `mastica`) que pone. */
async function give(page: Page, food: 'lechuga' | 'gallina' | 'carne', ms: number): Promise<string[]> {
  await page.waitForFunction(() => window.__ZOO__!.feedFoodsHome());
  return drop(page, async () => {
    const { animal, foods } = (await page.evaluate(() => window.__ZOO__!.feedTargets()))!;
    return { from: foods[food]!, to: animal };
  }, 'feedLion3d', ms);
}

test('las cinco con su hoja; una echa a andar y otra la sigue; un visitante acaricia a una, con corazones y cara de gusto', async ({ page }) => {
  const errors = await start(page);
  await buyMore(page, 4);
  await dressed(page, OVEJAS);
  await lab(page);
  const keys = await page.evaluate(() => {
    const world = (window as unknown as Lab).__GAME__.scene.getScene('World');
    return [...new Set((world.children.list as Phaser.GameObjects.Image[]).map((o) => o.texture?.key ?? '').filter((k) => k.startsWith('3d-oveja')))].sort();
  });
  expect(keys).toEqual(LOOKS.map((l) => `3d-${l}-paseo`).sort());

  // Lana cruza el recinto; a Bolita se le acaba el descanso y va a donde va Lana.
  const gap = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const w = window as unknown as Lab;
        const world = w.__GAME__.scene.getScene('World');
        const { animals, space: { inner } } = w.__PEN__();
        const random = Math.random;
        Math.random = () => 0.3;
        animals.forEach((a, i) => {
          const at = { x: inner.x + 20 + i * 45, y: inner.y + inner.height - 16 };
          a.walker.moveTo(at.x, at.y);
          a.roam = { ...a.roam, pos: at, target: null, rest: 1e9 };
        });
        const [lana, bolita] = animals as [Animal, Animal];
        const goal = { x: lana.roam.pos.x, y: inner.y + 40 };
        lana.roam = { ...lana.roam, target: goal };
        bolita.roam = { ...bolita.roam, rest: 1 };
        const look = (): void => {
          const { target } = bolita.roam;
          if (!target) return;
          world.events.off('postupdate', look);
          Math.random = random;
          resolve(Math.hypot(target.x - goal.x, target.y - goal.y));
        };
        world.events.on('postupdate', look);
      }),
  );
  expect(gap).toBeLessThanOrEqual(36);

  const before = await page.evaluate(() => window.__ZOO__!.petHearts());
  expect(await page.evaluate(() => window.__ZOO__!.sendVisitorInside('ovejas'))).toBe(true);
  await page.waitForFunction((ids) => ids.some((id) => window.__ZOO__!.penLion3d(id)?.startsWith('gusto')), OVEJAS, { timeout: 60_000 });
  expect(await page.evaluate(() => window.__ZOO__!.petHearts())).toBeGreaterThan(before);
  expect(errors).toEqual([]);
});

test('Trueno: lechuga, se la come; la gallina es su amiga y no la mastica; carne, asco; malito y curado', async ({ page }) => {
  const errors = await start(page);
  await buyMore(page, 2);
  await dressed(page, ['trueno']);
  await page.evaluate(() => window.__ZOO__!.openFeed('trueno'));
  await page.waitForFunction(() => window.__ZOO__!.feedLion3d() !== null);
  const lettuce = await give(page, 'lechuga', 2200);
  expect(lettuce).toEqual(expect.arrayContaining(['agacha', 'mastica']));
  expect(lettuce).not.toContain('asco');
  const hen = await give(page, 'gallina', 3300);
  expect(hen).toEqual(expect.arrayContaining(['mimo', 'feliz']));
  for (const eating of ['agacha', 'mastica', 'relame']) expect(hen).not.toContain(eating);
  expect(await give(page, 'carne', 1200)).toContain('asco');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.__ZOO__!.activeScenes().includes('Feed'));

  await lab(page);
  await page.evaluate(() => void window.__ZOO__!.forceSick('trueno'));
  await page.waitForFunction(() => /^(enfermo|estornuda)/.test(window.__ZOO__!.penLion3d('trueno')!), undefined, { timeout: 60_000 });
  await page.evaluate(async () => {
    await window.__ZOO__!.giveClinic();
    window.__ZOO__!.openClinic();
  });
  await page.waitForFunction(() => /^(enfermo|estornuda)/.test(window.__ZOO__!.clinicAnimal3d(window.__ZOO__!.clinicBeds()?.indexOf('trueno') ?? -1) ?? ''));
  await page.evaluate(() => window.__ZOO__!.openCure('trueno'));
  await page.waitForFunction(() => window.__ZOO__!.cureAnimal3d() !== null);
  let happy = false;
  for (const id of ['pastilla', 'jarabe', 'vendaje', 'termometro', 'pastilla', 'jarabe', 'vendaje', 'termometro'] as const) {
    expect(await page.evaluate(() => window.__ZOO__!.cureAnimal3d())).toMatch(SICK);
    const faces = await drop(page, async () => {
      const { animal, medicines } = (await page.evaluate(() => window.__ZOO__!.cureTargets()))!;
      return { from: medicines[id]!, to: animal };
    }, 'cureAnimal3d', 1300);
    happy = faces.includes('feliz');
    if (happy) break;
  }
  expect(happy).toBe(true);
  expect(errors).toEqual([]);
});

test('sin sus hojas: las ovejas de siempre, sin errores', async ({ page }) => {
  await page.route('**/art/3d-oveja*', (route) => route.abort());
  const errors = await start(page);
  await buyMore(page, 4);
  await lab(page);
  await page.evaluate(() => window.__ZOO__!.openFeed('rizos'));
  await page.waitForFunction(() => window.__ZOO__!.feedTargets() !== null);
  await page.waitForTimeout(1500);
  expect(await page.evaluate((ids) => ids.map((id) => window.__ZOO__!.penLion3d(id)), OVEJAS)).toEqual([null, null, null, null, null]);
  expect(await page.evaluate(() => window.__ZOO__!.feedLion3d())).toBeNull();
  expect(errors).toEqual([]);
});
