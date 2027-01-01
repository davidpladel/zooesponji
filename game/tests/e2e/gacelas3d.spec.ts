import { expect, test, type Page } from '@playwright/test';
import type * as Phaser from 'phaser';

/** Brisa, Salto, Miel y Pipa en 3D: solo con sus dibujos importados (GitHub no los tiene). Sin azar: el sitio y la sed se fuerzan. */
const GACELAS = ['brisa', 'salto', 'miel', 'pipa'] as const;
const SICK = /^(enfermo|estornuda)/;
/** La charca de la sabana (del mapa). */
const POND = { x: 480, y: 160, size: 48 };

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
  test.skip(!manifest.ok() || !('gacela-pipa-cuidado' in ((await manifest.json()).dibujos3d ?? {})), 'Solo con los dibujos en 3D importados');
  await page.evaluate(async () => {
    await window.__ZOO__!.addCoins(9000);
    if (!(await window.__ZOO__!.buy('sabana'))) throw new Error('No se ha podido comprar el recinto');
    // Los ocho de la sabana.
    for (let i = 0; i < 7; i++) if (!(await window.__ZOO__!.buy('extra-sabana'))) throw new Error('No se ha podido comprar el animal');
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
    w.__PUT__('lola', { x: 320, y: 150 });
    w.__PUT__('pecas', { x: 270, y: 90 });
    w.__PUT__('raya', { x: 380, y: 90 });
    w.__PUT__('zigzag', { x: 260, y: 215 });
    w.__PUT__('brisa', { x: 440, y: 215 });
    w.__PUT__('salto', { x: 330, y: 215 });
    w.__PUT__('miel', { x: 400, y: 180 });
    w.__PUT__('pipa', { x: 400, y: 130 });
  });
  return errors;
}
const dressed = (page: Page): Promise<unknown> => page.waitForFunction((all) => all.every((id) => window.__ZOO__!.penLion3d(id) !== null), GACELAS, { timeout: 60_000 });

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
/** Suelta la comida encima de la gacela y apunta los dibujos que pone. */
async function give(page: Page, food: 'maiz' | 'zanahoria' | 'huevo', ms: number): Promise<string[]> {
  await page.waitForFunction(() => window.__ZOO__!.feedFoodsHome());
  return drop(page, async () => {
    const { animal, foods } = (await page.evaluate(() => window.__ZOO__!.feedTargets()))!;
    return { from: foods[food]!, to: animal };
  }, 'feedLion3d', ms);
}
const kinds = (names: string[]): string[] => names.map((n) => n.replace(/\d+$/, ''));

test('las cuatro con su hoja: Miel bebe sin pisar el agua, Salto bota al andar y Pipa se esconde detrás de Lola, y se la puede tocar', async ({ page }) => {
  const errors = await start(page);
  await dressed(page);
  const log = await page.evaluate(
    (pond) =>
      new Promise<{ frames: string[]; wet: number; feet: Vec[]; hops: number[]; lola: number }>((resolve) => {
        const w = window as unknown as Lab;
        const world = w.__GAME__.scene.getScene('World');
        const find = (id: string): Animal => w.__PEN__().animals.find((a) => a.residentId === id)!;
        const [miel, salto, pipa, lola] = ['miel', 'salto', 'pipa', 'lola'].map(find) as [Animal, Animal, Animal, Animal];
        miel.thirst = 0;
        salto.roam = { ...salto.roam, target: { x: 400, y: 215 } };
        // Pipa, libre: ya no está quieta donde se la dejó.
        pipa.roam = { ...pipa.roam, rest: 0 };
        const out = { frames: [] as string[], wet: 0, feet: [] as Vec[], hops: [] as number[], lola: 0 };
        let done = false;
        const look = (): void => {
          const name = window.__ZOO__!.penLion3d('miel')!;
          const { x, y } = miel.walker;
          if (x > pond.x && x < pond.x + pond.size && y > pond.y && y < pond.y + pond.size) out.wet++;
          if (name.startsWith('bebe')) {
            if (out.frames.at(-1) !== name) out.frames.push(name);
            if (out.feet.at(-1)?.x !== x || out.feet.at(-1)?.y !== y) out.feet.push({ x, y });
          } else if (out.frames.length > 0) done = true;
          if (window.__ZOO__!.penLion3d('salto')!.startsWith('anda-')) {
            const skin = (world.children.list as Phaser.GameObjects.Image[]).find((o) => /^3d-gacela-salto-paseo$/.test(o.texture?.key ?? ''))!;
            out.hops.push(salto.walker.y - skin.y);
          }
          out.lola = Math.hypot(pipa.walker.x - lola.walker.x, pipa.walker.y - lola.walker.y);
          if (done && out.hops.length > 0 && pipa.roam.target === null && out.lola < 42) {
            world.events.off('postupdate', look);
            resolve(out);
          }
        };
        world.events.on('postupdate', look);
      }),
    POND,
  );
  expect(log.frames.slice(0, 3)).toEqual(['bebe0', 'bebe1', 'bebe2']);
  expect(log.frames.at(-1)).toBe('bebe3');
  expect(log.wet).toBe(0);
  expect(log.feet).toHaveLength(1);
  // Bota: sube y baja unos píxeles, sin volar.
  const hop = Math.max(...log.hops) - Math.min(...log.hops);
  expect(hop).toBeGreaterThan(3);
  expect(hop).toBeLessThan(8);

  // Pipa, por detrás de Lola y a un lado; un toque en ella abre su comida, no la de Lola.
  const spot = await page.evaluate(() => {
    const [pipa, lola] = ['pipa', 'lola'].map((id) => (window as unknown as Lab).__PEN__().animals.find((a) => a.residentId === id)!.walker as Vec) as [Vec, Vec];
    const world = (window as unknown as Lab).__GAME__.scene.getScene('World');
    const feet = window.__ZOO__!.residentScreenPos('pipa')!;
    return { dx: Math.abs(pipa.x - lola.x), dy: lola.y - pipa.y, at: { x: feet.x, y: feet.y - 8 * world.cameras.main.zoomX } };
  });
  expect(spot.dy).toBeGreaterThan(0);
  expect(spot.dx).toBeGreaterThan(16);
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + spot.at.x, box.y + spot.at.y);
  await page.waitForFunction(() => window.__ZOO__!.activeScenes().includes('Feed'), undefined, { timeout: 60_000 });
  await page.waitForFunction(() => window.__ZOO__!.feedLion3d() !== null);
  const key = await page.evaluate(() => (window as unknown as Lab).__GAME__.scene.getScene('Feed').children.list.map((o) => (o as Phaser.GameObjects.Image).texture?.key ?? '').filter((k) => k.startsWith('3d-')));
  expect(key).toEqual(['3d-gacela-pipa-comida']);
  expect(errors).toEqual([]);
});

test('Pipa: el maíz, de fiesta; zanahoria, sin maíz; huevo, asco; malita y curada', async ({ page }) => {
  const errors = await start(page);
  await dressed(page);
  await page.evaluate(() => window.__ZOO__!.openFeed('pipa'));
  await page.waitForFunction(() => window.__ZOO__!.feedLion3d() !== null);
  const corn = await give(page, 'maiz', 3000);
  expect(corn).toContain('agacha2');
  expect(kinds(corn)).toEqual(expect.arrayContaining(['mastica', 'feliz']));
  const carrot = await give(page, 'zanahoria', 2600);
  expect(carrot).toContain('agacha1');
  expect(carrot).not.toContain('agacha2');
  expect(kinds(await give(page, 'huevo', 1200))).toContain('asco');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.__ZOO__!.activeScenes().includes('Feed'));

  await page.evaluate(() => void window.__ZOO__!.forceSick('pipa'));
  await page.waitForFunction(() => /^(enfermo|estornuda)/.test(window.__ZOO__!.penLion3d('pipa')!), undefined, { timeout: 60_000 });
  await page.evaluate(async () => {
    await window.__ZOO__!.giveClinic();
    window.__ZOO__!.openClinic();
  });
  await page.waitForFunction(() => /^(enfermo|estornuda)/.test(window.__ZOO__!.clinicAnimal3d(window.__ZOO__!.clinicBeds()?.indexOf('pipa') ?? -1) ?? ''));
  await page.evaluate(() => window.__ZOO__!.openCure('pipa'));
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

test('sin sus hojas: las gacelas de siempre, no van a beber y sin errores', async ({ page }) => {
  await page.route('**/art/3d-gacela*', (route) => route.abort());
  const errors = await start(page);
  await page.evaluate(() => void ((window as unknown as Lab).__PEN__().animals.find((a) => a.residentId === 'miel')!.thirst = 0));
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => (window as unknown as Lab).__PEN__().animals.find((a) => a.residentId === 'miel')!.roam.target)).toBeNull();
  await page.evaluate(() => window.__ZOO__!.openFeed('pipa'));
  await page.waitForFunction(() => window.__ZOO__!.feedTargets() !== null);
  await page.waitForTimeout(1500);
  expect(await page.evaluate((ids) => ids.map((id) => window.__ZOO__!.penLion3d(id)), GACELAS)).toEqual([null, null, null, null]);
  expect(await page.evaluate(() => window.__ZOO__!.feedLion3d())).toBeNull();
  expect(errors).toEqual([]);
});
