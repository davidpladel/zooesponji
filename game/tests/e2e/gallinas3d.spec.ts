import { expect, test, type Page } from '@playwright/test';
import type * as Phaser from 'phaser';

/** Pepa, Clo, Miga y Kiko en 3D: solo con sus dibujos importados (GitHub no los tiene). Son dos especies, en el recinto de los caballos. */
const AVES = ['pepa', 'kiko', 'clo', 'miga'] as const;
const LOOKS = ['gallina', 'gallina-clo', 'gallina-miga', 'gallo'];
const SICK = /^(enfermo|estornuda)/;

interface Vec { x: number; y: number }
interface Lab { __GAME__: Phaser.Game }

async function start(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?sin-tutorial');
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.62);
  await page.waitForFunction(() => ['World', 'Hud'].every((s) => window.__ZOO__?.activeScenes().includes(s)));
  const manifest = await page.request.get('/art/manifest.json');
  test.skip(!manifest.ok() || !('gallo-cuidado' in ((await manifest.json()).dibujos3d ?? {})), 'Solo con los dibujos en 3D importados');
  await page.evaluate(async () => {
    await window.__ZOO__!.addCoins(5000);
    if (!(await window.__ZOO__!.buy('establo'))) throw new Error('No se ha podido comprar el establo');
    for (let i = 0; i < 7; i++) if (!(await window.__ZOO__!.buy('extra-establo'))) throw new Error('No se ha podido comprar el animal');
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
/** Suelta la comida encima del animal y apunta los dibujos que pone. */
async function give(page: Page, food: 'maiz' | 'pan' | 'pescado' | 'huevo', ms: number): Promise<string[]> {
  await page.waitForFunction(() => window.__ZOO__!.feedFoodsHome());
  return drop(page, async () => {
    const { animal, foods } = (await page.evaluate(() => window.__ZOO__!.feedTargets()))!;
    return { from: foods[food]!, to: animal };
  }, 'feedLion3d', ms);
}
const kinds = (names: string[]): string[] => names.map((n) => n.replace(/\d+$/, ''));
async function feed(page: Page, id: string): Promise<void> {
  await page.evaluate((who) => window.__ZOO__!.openFeed(who), id);
  await page.waitForFunction(() => window.__ZOO__!.feedLion3d() !== null);
}
async function closeFeed(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.__ZOO__!.activeScenes().includes('Feed'));
}

test('los cuatro con su hoja, entre los caballos, y Kiko canta', async ({ page }) => {
  const errors = await start(page);
  await dressed(page, AVES);
  const keys = await page.evaluate(() => {
    const world = (window as unknown as Lab).__GAME__.scene.getScene('World');
    return [...new Set((world.children.list as Phaser.GameObjects.Image[]).map((o) => o.texture?.key ?? '').filter((k) => k.startsWith('3d-gall')))].sort();
  });
  expect(keys).toEqual(LOOKS.map((l) => `3d-${l}-paseo`).sort());
  await page.waitForFunction(() => window.__ZOO__!.penLion3d('kiko')?.startsWith('propio'), undefined, { timeout: 60_000, polling: 50 });
  expect(errors).toEqual([]);
});

test('Miga: pan, su favorita; pescado, asco. Kiko: maíz y pan, come; huevo, asco; malito y curado', async ({ page }) => {
  const errors = await start(page);
  await dressed(page, ['miga', 'kiko']);
  await feed(page, 'miga');
  // `traga2` solo sale al comer algo que no es su favorita.
  const treat = await give(page, 'pan', 2600);
  expect(kinds(treat)).toEqual(expect.arrayContaining(['agacha', 'mastica', 'feliz']));
  expect(treat).not.toContain('traga2');
  expect(kinds(await give(page, 'pescado', 1200))).toContain('asco');
  await closeFeed(page);

  await feed(page, 'kiko');
  for (const food of ['pan', 'maiz'] as const) {
    const eaten = await give(page, food, 3000);
    expect(eaten).toContain('traga2');
    expect(kinds(eaten)).not.toContain('asco');
  }
  expect(kinds(await give(page, 'huevo', 1200))).toContain('asco');
  await closeFeed(page);

  await page.evaluate(() => void window.__ZOO__!.forceSick('kiko'));
  await page.waitForFunction(() => /^(enfermo|estornuda)/.test(window.__ZOO__!.penLion3d('kiko')!), undefined, { timeout: 60_000 });
  await page.evaluate(async () => {
    await window.__ZOO__!.giveClinic();
    window.__ZOO__!.openClinic();
  });
  await page.waitForFunction(() => /^(enfermo|estornuda)/.test(window.__ZOO__!.clinicAnimal3d(window.__ZOO__!.clinicBeds()?.indexOf('kiko') ?? -1) ?? ''));
  await page.evaluate(() => window.__ZOO__!.openCure('kiko'));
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

test('sin sus hojas: las gallinas y el gallo de siempre, sin errores', async ({ page }) => {
  await page.route('**/art/3d-gall*', (route) => route.abort());
  const errors = await start(page);
  await page.evaluate(() => window.__ZOO__!.openFeed('kiko'));
  await page.waitForFunction(() => window.__ZOO__!.feedTargets() !== null);
  await page.waitForTimeout(1500);
  expect(await page.evaluate((ids) => ids.map((id) => window.__ZOO__!.penLion3d(id)), AVES)).toEqual([null, null, null, null]);
  expect(await page.evaluate(() => window.__ZOO__!.feedLion3d())).toBeNull();
  expect(errors).toEqual([]);
});
