import { expect, test, type Page } from '@playwright/test';
import type * as Phaser from 'phaser';

/** Cuac, Charco, Pluma, Remo y Pío en 3D: solo con sus dibujos importados (GitHub no los tiene). Sin azar: el sitio y el destino se fuerzan. */
const PATOS = ['cuac', 'charco', 'pluma', 'remo', 'pio'] as const;
const LOOKS = ['pato', 'pato-charco', 'pato-pluma', 'pato-remo', 'pato-pio'];
const SICK = /^(enfermo|estornuda)/;
/** El agua del mapa (`agua-132`). */
const POND = { x: 1568, y: 480, size: 96 };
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
  test.skip(!manifest.ok() || !('pato-pio-paseo' in ((await manifest.json()).dibujos3d ?? {})), 'Solo con los dibujos en 3D importados');
  await page.evaluate(async () => {
    await window.__ZOO__!.addCoins(5000);
    if (!(await window.__ZOO__!.buy('estanque'))) throw new Error('No se ha podido comprar el recinto');
  });
  return errors;
}
const buyMore = async (page: Page, n: number): Promise<void> => {
  for (let i = 0; i < n; i++) expect(await page.evaluate(() => window.__ZOO__!.buy('extra-estanque'))).toBe(true);
};
const names = (page: Page): Promise<(string | null)[]> => page.evaluate((ids) => ids.map((id) => window.__ZOO__!.penLion3d(id)), PATOS);
const dressed = (page: Page, ids: readonly string[]): Promise<unknown> => page.waitForFunction((all) => all.every((id) => window.__ZOO__!.penLion3d(id) !== null), ids, { timeout: 60_000 });
/** Las herramientas de la prueba (el recinto por dentro y poner a un pato en un sitio) y la cámara, en el estanque. */
async function lab(page: Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as unknown as Lab;
    const world = w.__GAME__.scene.getScene('World');
    w.__PEN__ = () => (world as unknown as { pens: { pens: PenLike[] } }).pens.pens.find((p) => p.id === 'estanque')!;
    w.__PUT__ = (id, at, target = null) => {
      const a = w.__PEN__().animals.find((d) => d.residentId === id)!;
      a.walker.moveTo(at.x, at.y);
      a.roam = { ...a.roam, pos: at, target, rest: target ? 0 : 1e9 };
    };
    world.cameras.main.stopFollow();
    world.events.on('postupdate', () => world.cameras.main.centerOn(1664, 552));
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
/** Suelta la comida encima del pato y apunta las caras (`mastica2` → `mastica`) que pone. */
async function give(page: Page, food: 'maiz' | 'pan', ms: number): Promise<string[]> {
  await page.waitForFunction(() => window.__ZOO__!.feedFoodsHome());
  return drop(page, async () => {
    const { animal, foods } = (await page.evaluate(() => window.__ZOO__!.feedTargets()))!;
    return { from: foods[food]!, to: animal };
  }, 'feedLion3d', ms);
}

test('estanque: los cinco con su hoja; Pío, comprado a mitad, sigue a Cuac al agua; entran y salen sin parpadeos', async ({ page }) => {
  const errors = await start(page);
  await buyMore(page, 3);
  await dressed(page, PATOS.slice(0, 4));
  await lab(page);
  await page.evaluate(() => {
    const { __PUT__: put } = window as unknown as Lab;
    put('charco', { x: 1760, y: 480 });
    put('pluma', { x: 1760, y: 620 });
    put('remo', { x: 1700, y: 480 });
    put('cuac', { x: 1616, y: 540 });
  });
  await buyMore(page, 1);
  await dressed(page, PATOS);
  const keys = await page.evaluate(() => {
    const world = (window as unknown as Lab).__GAME__.scene.getScene('World');
    return [...new Set((world.children.list as Phaser.GameObjects.Image[]).map((o) => o.texture?.key ?? '').filter((k) => k.startsWith('3d-pato')))].sort();
  });
  expect(keys).toEqual(LOOKS.map((l) => `3d-${l}-paseo`).sort());

  // Pío va desde la puerta hasta Cuac, que flota en medio del estanque.
  const trip = await page.evaluate(
    () =>
      new Promise<{ names: string[]; closest: number; gap: number }>((resolve, reject) => {
        const w = window as unknown as Lab;
        const world = w.__GAME__.scene.getScene('World');
        const [cuac, pio] = ['cuac', 'pio'].map((id) => w.__PEN__().animals.find((a) => a.residentId === id)!) as [Animal, Animal];
        const out = { names: [] as string[], closest: 1e9, gap: 0 };
        const started = performance.now();
        let still = 0;
        const look = (): void => {
          cuac.roam.rest = 1e9;
          const kind = window.__ZOO__!.penLion3d('pio')!.replace(/-.*|\d+$/g, '');
          if (out.names.at(-1) !== kind) out.names.push(kind);
          out.gap = Math.hypot(cuac.walker.x - pio.walker.x, cuac.walker.y - pio.walker.y);
          out.closest = Math.min(out.closest, out.gap);
          still = kind === 'flota' && out.gap < 32 ? still + 1 : 0;
          if (still < 20 && performance.now() - started < 60_000) return;
          world.events.off('postupdate', look);
          if (still >= 20) resolve(out);
          else reject(new Error(`Pío no ha llegado: ${JSON.stringify(out)}`));
        };
        world.events.on('postupdate', look);
      }),
  );
  expect(trip.closest).toBeGreaterThan(13);
  // Anda hasta la orilla y desde ahí nada: un solo cambio.
  expect(trip.names.filter((n, i) => n === 'nada' && trip.names[i - 1] !== 'flota')).toHaveLength(1);
  expect(trip.names.slice(trip.names.indexOf('nada'))).not.toContain('anda');

  // Remo cruza el estanque de lado a lado: anda, nada y anda.
  const cross = await page.evaluate(
    () =>
      new Promise<string[]>((resolve) => {
        const w = window as unknown as Lab;
        const world = w.__GAME__.scene.getScene('World');
        w.__PUT__('cuac', { x: 1760, y: 550 });
        w.__PUT__('pio', { x: 1740, y: 550 });
        w.__PUT__('remo', { x: 1700, y: 500 }, { x: 1560, y: 500 });
        const seen: string[] = [];
        const look = (): void => {
          const kind = window.__ZOO__!.penLion3d('remo')!.replace(/-.*|\d+$/g, '');
          if (seen.at(-1) !== kind) seen.push(kind);
          if (w.__PEN__().animals.find((a) => a.residentId === 'remo')!.roam.target) return;
          world.events.off('postupdate', look);
          resolve(seen);
        };
        world.events.once('postupdate', () => world.events.on('postupdate', look));
      }),
  );
  expect(cross).toEqual(['anda', 'nada', 'anda']);
  expect(errors).toEqual([]);
});

test('se toca a Charco nadando: sale a la orilla, ella no pisa el agua y come; malito no se queda dentro, y curado se alegra', async ({ page }) => {
  const errors = await start(page);
  await buyMore(page, 1);
  await dressed(page, ['cuac', 'charco']);
  await lab(page);
  await page.evaluate(() => {
    const { __PUT__: put } = window as unknown as Lab;
    put('cuac', { x: 1760, y: 480 });
    put('charco', { x: 1616, y: 528 });
  });
  await page.waitForFunction(() => /^(nada|flota|buzo|bebe|propioagua)/.test(window.__ZOO__!.penLion3d('charco')!));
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
          const { x, y } = w.__PEN__().animals.find((a) => a.residentId === 'charco')!.walker;
          resolve({ keeper, at: { x, y } });
        }, 20);
      }),
  );
  const spot = (await page.evaluate(() => window.__ZOO__!.residentScreenPos('charco')))!;
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + spot.x, box.y + spot.y);
  const { keeper, at } = await watching;
  expect(keeper.filter(inPond)).toEqual([]);
  expect(inPond(at)).toBe(false);

  await page.waitForFunction(() => window.__ZOO__!.feedLion3d() !== null);
  const corn = await give(page, 'maiz', 2400);
  expect(corn).toEqual(expect.arrayContaining(['agacha', 'mastica', 'traga']));
  expect(corn).not.toContain('asco');
  expect(await give(page, 'pan', 1200)).toContain('asco');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.__ZOO__!.activeScenes().includes('Feed'));

  // Se pone malito en medio del agua: sale y ya no vuelve a entrar.
  await page.evaluate(() => {
    (window as unknown as Lab).__PUT__('charco', { x: 1616, y: 528 });
    window.__ZOO__!.forceSick('charco');
  });
  await page.waitForFunction(() => /^(enfermo|estornuda)/.test(window.__ZOO__!.penLion3d('charco')!), undefined, { timeout: 60_000 });
  const out = await page.evaluate(() => {
    const { x, y } = (window as unknown as Lab).__PEN__().animals.find((a) => a.residentId === 'charco')!.walker;
    return { x, y };
  });
  expect(inPond(out)).toBe(false);
  await page.evaluate(async () => {
    await window.__ZOO__!.giveClinic();
    window.__ZOO__!.openClinic();
  });
  await page.waitForFunction(() => /^(enfermo|estornuda)/.test(window.__ZOO__!.clinicAnimal3d(window.__ZOO__!.clinicBeds()?.indexOf('charco') ?? -1) ?? ''));
  await page.evaluate(() => window.__ZOO__!.openCure('charco'));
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

test('sin sus hojas: los patos de siempre, por tierra y sin errores', async ({ page }) => {
  await page.route('**/art/3d-pato*', (route) => route.abort());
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
  await page.evaluate(() => window.__ZOO__!.openFeed('pio'));
  await page.waitForFunction(() => window.__ZOO__!.feedTargets() !== null);
  await page.waitForTimeout(1500);
  expect(await names(page)).toEqual([null, null, null, null, null]);
  expect(await page.evaluate(() => window.__ZOO__!.feedLion3d())).toBeNull();
  expect(errors).toEqual([]);
});
