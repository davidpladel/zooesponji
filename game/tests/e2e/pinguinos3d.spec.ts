import { expect, test, type Page } from '@playwright/test';
import type * as Phaser from 'phaser';

/** Pingu, Copito, Frac, Tobogán y Hielo en 3D: solo con sus dibujos importados (GitHub no los tiene). Sin azar: el sitio y el destino se fuerzan. */
const PINGUINOS = ['pingu', 'copito', 'frac', 'tobogan', 'hielo'] as const;
const LOOKS = ['pinguino', 'pinguino-copito', 'pinguino-frac', 'pinguino-tobogan', 'pinguino-hielo'];
const SICK = /^(enfermo|estornuda)/;
/** La charca del mapa (`agua-112`), debajo de la catarata de hielo. */
const POND = { x: 256, y: 576, size: 48 };
const inPond = ({ x, y }: Vec): boolean => x >= POND.x && x <= POND.x + POND.size && y >= POND.y && y <= POND.y + POND.size;

interface Vec { x: number; y: number }
interface Animal { residentId: string; roam: { pos: Vec; target: Vec | null; rest: number }; walker: { object: Phaser.GameObjects.Sprite; x: number; y: number; moveTo(x: number, y: number): void } }
interface PenLike { id: string; animals: Animal[] }
interface Lab { __PEN__: () => PenLike; __GAME__: Phaser.Game; __PUT__: (id: string, at: Vec, target?: Vec | null) => void }

async function start(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?mapa=antes&sin-tutorial');
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.62);
  await page.waitForFunction(() => ['World', 'Hud'].every((s) => window.__ZOO__?.activeScenes().includes(s)));
  const manifest = await page.request.get('/art/manifest.json');
  test.skip(!manifest.ok() || !('pinguino-hielo-paseo' in ((await manifest.json()).dibujos3d ?? {})), 'Solo con los dibujos en 3D importados');
  await page.evaluate(async () => {
    await window.__ZOO__!.addCoins(5000);
    if (!(await window.__ZOO__!.buy('pinguinos'))) throw new Error('No se ha podido comprar el recinto');
  });
  return errors;
}
const buyMore = async (page: Page, n: number): Promise<void> => {
  for (let i = 0; i < n; i++) expect(await page.evaluate(() => window.__ZOO__!.buy('extra-pinguinos'))).toBe(true);
};
const names = (page: Page): Promise<(string | null)[]> => page.evaluate((ids) => ids.map((id) => window.__ZOO__!.penLion3d(id)), PINGUINOS);
const dressed = (page: Page, ids: readonly string[]): Promise<unknown> => page.waitForFunction((all) => all.every((id) => window.__ZOO__!.penLion3d(id) !== null), ids, { timeout: 60_000 });
/** Las herramientas de la prueba (el recinto por dentro y poner a un pingüino en un sitio) y la cámara, en su recinto. */
async function lab(page: Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as unknown as Lab;
    const world = w.__GAME__.scene.getScene('World');
    w.__PEN__ = () => (world as unknown as { pens: { pens: PenLike[] } }).pens.pens.find((p) => p.id === 'pinguinos')!;
    w.__PUT__ = (id, at, target = null) => {
      const a = w.__PEN__().animals.find((d) => d.residentId === id)!;
      a.walker.moveTo(at.x, at.y);
      a.roam = { ...a.roam, pos: at, target, rest: target ? 0 : 1e9 };
    };
    world.cameras.main.stopFollow();
    world.events.on('postupdate', () => world.cameras.main.centerOn(208, 568));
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
/** Suelta la comida encima del pingüino y apunta las caras (`mastica2` → `mastica`) que pone. */
async function give(page: Page, food: 'pescado' | 'piedra' | 'pan', ms: number): Promise<string[]> {
  await page.waitForFunction(() => window.__ZOO__!.feedFoodsHome());
  return drop(page, async () => {
    const { animal, foods } = (await page.evaluate(() => window.__ZOO__!.feedTargets()))!;
    return { from: foods[food]!, to: animal };
  }, 'feedLion3d', ms);
}

test('recinto: los cinco con su hoja; Frac va a la charca y nada; Tobogán resbala de barriga por la nieve y acaba de pie', async ({ page }) => {
  const errors = await start(page);
  await buyMore(page, 4);
  await dressed(page, PINGUINOS);
  await lab(page);
  await page.evaluate(() => {
    const { __PUT__: put } = window as unknown as Lab;
    put('pingu', { x: 110, y: 510 });
    put('copito', { x: 150, y: 510 });
    put('hielo', { x: 190, y: 510 });
    put('tobogan', { x: 110, y: 620 });
    put('frac', { x: 236, y: 600 });
  });
  const keys = await page.evaluate(() => {
    const world = (window as unknown as Lab).__GAME__.scene.getScene('World');
    return [...new Set((world.children.list as Phaser.GameObjects.Image[]).map((o) => o.texture?.key ?? '').filter((k) => k.startsWith('3d-pinguino')))].sort();
  });
  expect(keys).toEqual(LOOKS.map((l) => `3d-${l}-paseo`).sort());

  /** Lo que se le ve hasta que llega a `to`. Sin azar: `chance` es lo que sale siempre en ese rato. */
  const trip = (id: string, from: Vec, to: Vec, chance: number | null): Promise<string[]> =>
    page.evaluate(
      ([who, start, end, fixed]) =>
        new Promise<string[]>((resolve) => {
          const w = window as unknown as Lab;
          const world = w.__GAME__.scene.getScene('World');
          const usual = Math.random;
          w.__PUT__(who, start, fixed === null ? end : null);
          const bird = w.__PEN__().animals.find((a) => a.residentId === who)!;
          // Con el azar fijo elige él: siempre el mismo sitio de la nieve, lejos y en línea recta.
          if (fixed !== null) {
            Math.random = () => fixed;
            bird.roam = { ...bird.roam, rest: 0 };
          }
          const seen: string[] = [];
          let moving = false;
          const look = (): void => {
            const kind = window.__ZOO__!.penLion3d(who)!.replace(/-.*|\d+$/g, '');
            if (seen.at(-1) !== kind) seen.push(kind);
            if (bird.roam.target) {
              moving = true;
              Math.random = usual;
              return;
            }
            if (!moving || /^(anda|desliza|nada)$/.test(kind)) return;
            world.events.off('postupdate', look);
            bird.roam = { ...bird.roam, rest: 1e9 };
            resolve(seen);
          };
          world.events.on('postupdate', look);
        }),
      [id, from, to, chance] as const,
    );
  const swim = await trip('frac', { x: 236, y: 600 }, { x: 280, y: 600 }, null);
  expect(swim.filter((name) => /^(anda|nada)$/.test(name))).toEqual(['anda', 'nada']);
  expect(swim.at(-1)).toMatch(/^(flota|zambulle|chapotea)/);
  // 0.4: no toca nadar (0,3), pero a Tobogán sí le toca resbalar (0,5).
  const slide = await trip('tobogan', { x: 110, y: 630 }, { x: 0, y: 0 }, 0.4);
  expect(slide).toContain('desliza');
  expect(slide).not.toContain('nada');
  expect(slide.at(-1)).toBe('pie');
  expect(errors).toEqual([]);
});

test('se toca a Pingu nadando: sale a la orilla, ella no pisa el agua, se traga el pescado y guarda la piedra; malito no se queda dentro, y curado se alegra', async ({ page }) => {
  const errors = await start(page);
  await buyMore(page, 1);
  await dressed(page, ['pingu', 'copito']);
  await lab(page);
  await page.evaluate(() => {
    const { __PUT__: put } = window as unknown as Lab;
    put('copito', { x: 110, y: 510 });
    put('pingu', { x: 280, y: 600 });
  });
  await page.waitForFunction(() => /^(nada|flota|zambulle|chapotea)/.test(window.__ZOO__!.penLion3d('pingu')!));
  const watching = page.evaluate(
    () =>
      new Promise<{ keeper: Vec[]; at: Vec }>((resolve) => {
        const w = window as unknown as Lab;
        const world = w.__GAME__.scene.getScene('World') as Phaser.Scene & { keeperPosition(): Vec };
        const keeper: Vec[] = [];
        const timer = setInterval(() => {
          keeper.push({ ...world.keeperPosition() });
          if (!window.__ZOO__!.activeScenes().includes('Feed')) return;
          clearInterval(timer);
          const { x, y } = w.__PEN__().animals.find((a) => a.residentId === 'pingu')!.walker;
          resolve({ keeper, at: { x, y } });
        }, 20);
      }),
  );
  const spot = (await page.evaluate(() => window.__ZOO__!.residentScreenPos('pingu')))!;
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + spot.x, box.y + spot.y);
  const { keeper, at } = await watching;
  expect(keeper.filter(inPond)).toEqual([]);
  expect(inPond(at)).toBe(false);

  await page.waitForFunction(() => window.__ZOO__!.feedLion3d() !== null);
  const fish = await give(page, 'pescado', 2600);
  expect(fish).toEqual(expect.arrayContaining(['mastica', 'traga', 'feliz']));
  expect(fish).not.toContain('asco');
  // La piedra es un regalo: no se la come.
  const stone = await give(page, 'piedra', 3000);
  expect(stone).toContain('regalo');
  for (const eating of ['mastica', 'traga', 'asco']) expect(stone).not.toContain(eating);
  expect(await give(page, 'pan', 1200)).toContain('asco');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.__ZOO__!.activeScenes().includes('Feed'));

  // Se pone malito en medio de la charca: sale y ya no vuelve a entrar.
  await page.evaluate(() => {
    (window as unknown as Lab).__PUT__('pingu', { x: 280, y: 600 });
    window.__ZOO__!.forceSick('pingu');
  });
  await page.waitForFunction(() => /^(enfermo|estornuda)/.test(window.__ZOO__!.penLion3d('pingu')!), undefined, { timeout: 60_000 });
  const out = await page.evaluate(() => {
    const { x, y } = (window as unknown as Lab).__PEN__().animals.find((a) => a.residentId === 'pingu')!.walker;
    return { x, y };
  });
  expect(inPond(out)).toBe(false);
  await page.evaluate(async () => {
    await window.__ZOO__!.giveClinic();
    window.__ZOO__!.openClinic();
  });
  await page.waitForFunction(() => /^(enfermo|estornuda)/.test(window.__ZOO__!.clinicAnimal3d(window.__ZOO__!.clinicBeds()?.indexOf('pingu') ?? -1) ?? ''));
  await page.evaluate(() => window.__ZOO__!.openCure('pingu'));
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

test('sin sus hojas: los pingüinos de siempre, por tierra y sin errores', async ({ page }) => {
  await page.route('**/art/3d-pinguino*', (route) => route.abort());
  const errors = await start(page);
  await buyMore(page, 4);
  await lab(page);
  // Veinte veces a donde quieran: nunca al agua.
  const wet = await page.evaluate(
    () =>
      new Promise<Vec[]>((resolve) => {
        const w = window as unknown as Lab;
        const world = w.__GAME__.scene.getScene('World');
        const seen: Vec[] = [];
        let frames = 0;
        const look = (): void => {
          for (const a of w.__PEN__().animals) {
            a.roam.rest = Math.min(a.roam.rest, 1);
            seen.push({ x: a.walker.x, y: a.walker.y }, ...(a.roam.target ? [{ ...a.roam.target }] : []));
          }
          if (++frames < 600) return;
          world.events.off('postupdate', look);
          resolve(seen);
        };
        world.events.on('postupdate', look);
      }),
  );
  expect(wet.filter(inPond)).toEqual([]);
  await page.evaluate(() => window.__ZOO__!.openFeed('hielo'));
  await page.waitForFunction(() => window.__ZOO__!.feedTargets() !== null);
  await page.waitForTimeout(1500);
  expect(await names(page)).toEqual([null, null, null, null, null]);
  expect(await page.evaluate(() => window.__ZOO__!.feedLion3d())).toBeNull();
  expect(errors).toEqual([]);
});
