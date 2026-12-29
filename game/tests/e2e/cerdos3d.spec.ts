import { expect, test, type Page } from '@playwright/test';
import type * as Phaser from 'phaser';

/** Rosita, Morrito, Trufa, Bellota y Churro en 3D: solo con sus dibujos importados (GitHub no los tiene). Sin azar: el sitio y el destino se fuerzan. */
const CERDOS = ['rosita', 'morrito', 'trufa', 'bellota', 'churro'] as const;
const LOOKS = ['cerdo', 'cerdo-bellota', 'cerdo-churro', 'cerdo-morrito', 'cerdo-trufa'];
const SICK = /^(enfermo|estornuda)/;

interface Vec { x: number; y: number }
interface Rect extends Vec { width: number; height: number }
interface Animal { residentId: string; itch: number; roam: { pos: Vec; target: Vec | null; rest: number }; walker: { object: Phaser.GameObjects.Sprite; x: number; y: number; moveTo(x: number, y: number): void } }
interface PenLike { id: string; wallowRest: number; rect: Rect; space: { inner: Rect }; animals: Animal[] }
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
  test.skip(!manifest.ok() || !('cerdo-churro-barro' in ((await manifest.json()).dibujos3d ?? {})), 'Solo con los dibujos en 3D importados');
  await page.evaluate(async () => {
    await window.__ZOO__!.addCoins(5000);
    if (!(await window.__ZOO__!.buy('cerdos'))) throw new Error('No se ha podido comprar el recinto');
  });
  return errors;
}
const buyMore = async (page: Page, n: number): Promise<void> => {
  for (let i = 0; i < n; i++) expect(await page.evaluate(() => window.__ZOO__!.buy('extra-cerdos'))).toBe(true);
};
const dressed = (page: Page, ids: readonly string[]): Promise<unknown> => page.waitForFunction((all) => all.every((id) => window.__ZOO__!.penLion3d(id) !== null), ids, { timeout: 60_000 });
/** El recinto por dentro, para la prueba, y la cámara en él. */
async function lab(page: Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as unknown as Lab;
    const world = w.__GAME__.scene.getScene('World');
    w.__PEN__ = () => (world as unknown as { pens: { pens: PenLike[] } }).pens.pens.find((p) => p.id === 'cerdos')!;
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
/** Suelta la comida encima del cerdo y apunta las caras (`mastica2` → `mastica`) que pone. */
async function give(page: Page, food: 'zanahoria' | 'manzana' | 'carne', ms: number): Promise<string[]> {
  await page.waitForFunction(() => window.__ZOO__!.feedFoodsHome());
  return drop(page, async () => {
    const { animal, foods } = (await page.evaluate(() => window.__ZOO__!.feedTargets()))!;
    return { from: foods[food]!, to: animal };
  }, 'feedLion3d', ms);
}

/** Apunta los dibujos que se ven de un animal del recinto hasta que `until` sale. */
const watch = (page: Page, id: string, until: string): Promise<string[]> =>
  page.evaluate(
    ([who, stop]) =>
      new Promise<string[]>((resolve) => {
        const world = (window as unknown as Lab).__GAME__.scene.getScene('World');
        const seen: string[] = [];
        const look = (): void => {
          const kind = (window.__ZOO__!.penLion3d(who!) ?? '').replace(/\d+$/, '');
          if (seen.at(-1) !== kind) seen.push(kind);
          if (kind !== stop) return;
          world.events.off('postupdate', look);
          resolve(seen);
        };
        world.events.on('postupdate', look);
      }),
    [id, until] as const,
  );

test('los cinco con su hoja; con el charco de barro, Rosita se revuelca y sale con barro en su dibujo', async ({ page }) => {
  const errors = await start(page);
  await buyMore(page, 4);
  await dressed(page, CERDOS);
  await lab(page);
  const keys = await page.evaluate(() => {
    const world = (window as unknown as Lab).__GAME__.scene.getScene('World');
    return [...new Set((world.children.list as Phaser.GameObjects.Image[]).map((o) => o.texture?.key ?? '').filter((k) => k.startsWith('3d-cerdo')))].sort();
  });
  expect(keys).toEqual(LOOKS.map((l) => `3d-${l}-paseo`).sort());

  const seen = watch(page, 'rosita', 'barro-quieto');
  await page.evaluate(async () => {
    await window.__ZOO__!.forceMuddy('cerdos');
    const pen = (window as unknown as Lab).__PEN__();
    const { inner } = pen.space;
    const puddle = window.__ZOO__!.puddleOf('cerdos')!;
    // Los demás, en fila y lejos; Rosita, a un paso del charco y con ganas.
    pen.animals.forEach((a, i) => {
      const at = i === 0 ? { x: puddle.x, y: puddle.y + 26 } : { x: inner.x + 20 + i * 45, y: inner.y + inner.height - 14 };
      a.walker.moveTo(at.x, at.y);
      a.roam = { ...a.roam, pos: at, target: null, rest: 1e9 };
      a.itch = i === 0 ? 1 : 1e9;
    });
    pen.wallowRest = 0;
    // Aunque al pisar el borde le toque siempre mancharse, llega al centro y se revuelca.
    Math.random = () => 0.1;
  });
  expect(await seen).toEqual(expect.arrayContaining(['anda-arriba', 'revuelca', 'barro-quieto']));
  expect((await page.evaluate(() => window.__ZOO__!.care())).dirty).toEqual(['rosita']);
  // Un malito no está sucio: se le va el barro.
  await page.evaluate(() => void window.__ZOO__!.forceSick('rosita'));
  await page.waitForFunction(() => /^(enfermo|estornuda)/.test(window.__ZOO__!.penLion3d('rosita')!), undefined, { timeout: 60_000 });
  expect(errors).toEqual([]);
});

test('Churro: el baño entero, con sus cuatro caras y limpio al final; manzana, fiesta; carne, asco; malito y curado', async ({ page }) => {
  const errors = await start(page);
  await buyMore(page, 4);
  await dressed(page, ['churro']);
  await page.evaluate(async () => {
    await window.__ZOO__!.forceSoil('churro');
    window.__ZOO__!.openClean('churro');
  });
  await page.waitForFunction(() => window.__ZOO__!.cleanAnimal3d() !== null);
  expect(await page.evaluate(() => window.__ZOO__!.cleanAnimal3d())).toEqual({ name: 'bano-frente', mud: 1 });
  // Se frota de verdad, con la herramienta de cada paso encima de él.
  // Las caras se apuntan dentro del juego: la risa dura 350 ms desde el último roce y, con el PC lento, al preguntar desde fuera ya se ha ido.
  await page.evaluate(() => {
    const seen = ((window as unknown as { __STEPS__: string[] }).__STEPS__ = []) as string[];
    const timer = setInterval(() => {
      const state = window.__ZOO__!.cleanState();
      const look = window.__ZOO__!.cleanAnimal3d();
      if (!state || state.step === 'hecho') return clearInterval(timer);
      const label = `${state.step} ${look!.name.replace(/\d+$/, '')}`;
      if (!seen.includes(label)) seen.push(label);
    }, 20);
  });
  const box = (await page.locator('canvas').boundingBox())!;
  for (let guard = 0; guard < 60; guard++) {
    const now = await page.evaluate(() => ({ state: window.__ZOO__!.cleanState(), at: window.__ZOO__!.cleanTargets() }));
    if (!now.state || now.state.step === 'hecho') break;
    const { animal, tool } = now.at!;
    await page.mouse.move(box.x + tool!.x, box.y + tool!.y);
    await page.mouse.down();
    for (let i = 0; i < 9; i++) await page.mouse.move(box.x + animal.x + (i % 2 ? 26 : -26), box.y + animal.y + (i % 3) * 5);
    await page.mouse.up();
    await page.waitForTimeout(60);
  }
  const steps = await page.evaluate(() => (window as unknown as { __STEPS__: string[] }).__STEPS__);
  expect(steps).toEqual(expect.arrayContaining(['cacahuete bano-frente', 'cepillo bano-frente', 'cepillo bano-lado', 'cepillo bano-culete', 'jabon bano-risa', 'agua bano-risa', 'toalla bano-risa']));
  await page.waitForFunction(() => window.__ZOO__!.cleanAnimal3d()?.name.startsWith('feliz') && window.__ZOO__!.cleanAnimal3d()!.mud === 0);
  await page.waitForFunction(() => !window.__ZOO__!.activeScenes().includes('Clean'), undefined, { timeout: 15_000 });
  expect((await page.evaluate(() => window.__ZOO__!.care())).dirty).toEqual([]);

  await page.evaluate(() => window.__ZOO__!.openFeed('churro'));
  await page.waitForFunction(() => window.__ZOO__!.feedLion3d() !== null);
  expect(await give(page, 'manzana', 2600)).toEqual(expect.arrayContaining(['agacha', 'mastica', 'feliz']));
  expect(await give(page, 'carne', 1200)).toContain('asco');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.__ZOO__!.activeScenes().includes('Feed'));

  await lab(page);
  await page.evaluate(() => void window.__ZOO__!.forceSick('churro'));
  await page.waitForFunction(() => /^(enfermo|estornuda)/.test(window.__ZOO__!.penLion3d('churro')!), undefined, { timeout: 60_000 });
  await page.evaluate(async () => {
    await window.__ZOO__!.giveClinic();
    window.__ZOO__!.openClinic();
  });
  await page.waitForFunction(() => /^(enfermo|estornuda)/.test(window.__ZOO__!.clinicAnimal3d(window.__ZOO__!.clinicBeds()?.indexOf('churro') ?? -1) ?? ''));
  await page.evaluate(() => window.__ZOO__!.openCure('churro'));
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

test('sin sus hojas: los cerdos y el baño de siempre, sin errores', async ({ page }) => {
  await page.route('**/art/3d-cerdo*', (route) => route.abort());
  const errors = await start(page);
  await buyMore(page, 4);
  await lab(page);
  await page.evaluate(() => window.__ZOO__!.openFeed('churro'));
  await page.waitForFunction(() => window.__ZOO__!.feedTargets() !== null);
  await page.waitForTimeout(1500);
  expect(await page.evaluate((ids) => ids.map((id) => window.__ZOO__!.penLion3d(id)), CERDOS)).toEqual([null, null, null, null, null]);
  expect(await page.evaluate(() => window.__ZOO__!.feedLion3d())).toBeNull();
  await page.keyboard.press('Escape');
  await page.evaluate(async () => {
    await window.__ZOO__!.forceSoil('churro');
    window.__ZOO__!.openClean('churro');
  });
  await page.waitForFunction(() => window.__ZOO__!.cleanState() !== null);
  await page.waitForTimeout(1000);
  expect(await page.evaluate(() => window.__ZOO__!.cleanAnimal3d())).toBeNull();
  expect(errors).toEqual([]);
});
