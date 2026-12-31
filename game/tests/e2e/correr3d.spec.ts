import { expect, test, type Page } from '@playwright/test';
import type * as Phaser from 'phaser';

/** La cuidadora corre cuando va lejos: solo con sus dibujos importados (GitHub no los tiene). */
interface Vec { x: number; y: number }
interface Step { name: string; x: number; y: number; speed: number; pet: number }
interface Lab { __GAME__: Phaser.Game; __PASOS__: Step[] }
interface World { grid: { width: number; height: number; cells: Uint8Array }; pathTo(to: Vec): Vec[] | null }

async function start(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?mapa=antes&sin-tutorial');
  const manifest = await page.request.get('/art/manifest.json');
  test.skip(!manifest.ok() || !('cuidadora-corre' in ((await manifest.json()).dibujos3d ?? {})), 'Solo con los dibujos en 3D importados');
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.62);
  await page.waitForFunction(() => ['World', 'Hud'].every((s) => window.__ZOO__?.activeScenes().includes(s)));
  // Fotograma a fotograma: qué dibujo lleva, dónde está, a qué velocidad va y lo lejos que queda Luna.
  await page.evaluate(() => {
    const w = window as unknown as Lab;
    const world = w.__GAME__.scene.getScene('World');
    w.__PASOS__ = [];
    world.events.on('postupdate', () => {
      const { x, y } = (world as unknown as { keeper: Vec }).keeper;
      const luna = window.__ZOO__!.petPosition();
      w.__PASOS__.push({ name: window.__ZOO__!.keeper3d() ?? '', x, y, speed: window.__ZOO__!.keeperSpeed(), pet: luna ? Math.hypot(luna.x - x, luna.y - y) : 0 });
    });
  });
  return errors;
}
const loaded = (page: Page): Promise<unknown> =>
  page.waitForFunction(() => (window as unknown as Lab).__GAME__.textures.exists('3d-cuidadora-corre'), undefined, { timeout: 30_000 });
const steps = (page: Page): Promise<Step[]> => page.evaluate(() => (window as unknown as Lab).__PASOS__.splice(0));
const kinds = (all: readonly Step[]): string[] => all.map((s) => s.name.split('-')[0]!).filter((k, i, a) => k !== a[i - 1]);

/** Toca el suelo a una distancia entre `min` y `max` px, con `room` casillas libres a cada lado, y espera a que llegue. */
async function walk(page: Page, min: number, max: number, room = 0): Promise<Step[]> {
  await steps(page);
  const gone = await page.evaluate(
    ([least, most, side]) => {
      const world = (window as unknown as Lab).__GAME__.scene.getScene('World') as unknown as World & { keeper: Vec };
      const { grid, keeper } = world;
      const open = (x: number, y: number): boolean => {
        for (let dy = -1; dy <= 1; dy++) for (let dx = -side!; dx <= side!; dx++) if (grid.cells[(y + dy) * grid.width + x + dx] !== 1) return false;
        return true;
      };
      let best: { x: number; y: number; far: number } | null = null;
      for (let y = 0; y < grid.height; y += 2) {
        for (let x = 0; x < grid.width; x += 2) {
          if (side ? !open(x, y) : grid.cells[y * grid.width + x] !== 1) continue;
          const far = Math.hypot(x * 16 + 8 - keeper.x, y * 16 + 8 - keeper.y);
          if (far > least! && far < most! && (!best || far < best.far)) best = { x, y, far };
        }
      }
      return best !== null && window.__ZOO__!.goToTile(best.x, best.y);
    },
    [min, max, room],
  );
  expect(gone, 'un sitio al que ir').toBe(true);
  await page.waitForFunction(() => ((window as unknown as Lab).__GAME__.scene.getScene('World') as unknown as { route: unknown[] }).route.length === 0, undefined, { timeout: 90_000 });
  await page.waitForTimeout(400);
  return steps(page);
}

test('cerca, anda; lejos, corre: empieza y acaba andando, no pasa de su velocidad y Luna no se queda atrás', async ({ page }) => {
  const errors = await start(page);
  await loaded(page);
  await page.waitForTimeout(300);
  const near = await walk(page, 30, 60);
  expect(kinds(near)).toContain('anda');
  expect(kinds(near)).not.toContain('corre');

  const far = await walk(page, 600, 900);
  const order = kinds(far);
  expect(order).toContain('corre');
  expect(order.at(-1), order.join(' ')).toBe('pie');
  // Los últimos pasos, sin correr.
  expect(order.indexOf('corre')).toBeLessThan(order.lastIndexOf('anda'));
  expect(Math.max(...far.map((s) => s.speed))).toBe(90);
  expect(Math.max(...far.map((s) => s.pet))).toBeLessThan(80);

  // Un tirón de medio segundo en mitad del camino: lo anda entero, pero a trozos, sin saltarse ninguna casilla.
  const jerk = await page.evaluate(() => {
    const world = (window as unknown as Lab).__GAME__.scene.getScene('World') as unknown as { keeper: Vec & { moveTo(x: number, y: number): void }; moveKeeper(ms: number): void };
    const spawn = window.__ZOO__!.gateApproachTile('cabra')!;
    window.__ZOO__!.goToTile(spawn.x, spawn.y);
    const { keeper } = world;
    const usual = keeper.moveTo;
    const jumps: number[] = [];
    keeper.moveTo = (x, y) => {
      jumps.push(Math.hypot(x - keeper.x, y - keeper.y));
      usual.call(keeper, x, y);
    };
    world.moveKeeper(500);
    keeper.moveTo = usual;
    return { most: Math.max(...jumps), all: jumps.reduce((a, b) => a + b, 0) };
  });
  expect(jerk.all).toBeGreaterThan(25);
  expect(jerk.most).toBeLessThan(8.01);
  expect(errors).toEqual([]);
});

test('con el teclado corre a los 5 segundos seguidos, aunque gire; al soltar frena en unos pasos y se para', async ({ page }) => {
  const errors = await start(page);
  await loaded(page);
  // De un lado a otro en un sitio abierto, sin pararse nunca.
  await walk(page, 0, 9999, 4);
  await steps(page);
  const began = Date.now();
  let key = 'ArrowRight';
  await page.keyboard.down(key);
  await page.waitForTimeout(1000);
  expect(kinds(await steps(page))).not.toContain('corre');
  while (!(await page.evaluate(() => window.__ZOO__!.keeper3d()!.startsWith('corre'))) && Date.now() - began < 40_000) {
    const other = key === 'ArrowRight' ? 'ArrowLeft' : 'ArrowRight';
    await page.keyboard.up(key);
    await page.keyboard.down(other);
    key = other;
    await page.waitForTimeout(500);
  }
  expect(Date.now() - began).toBeGreaterThan(4900);
  expect(await page.evaluate(() => window.__ZOO__!.keeper3d())).toMatch(/^corre-lado/);
  await page.waitForTimeout(300);
  await steps(page);
  await page.keyboard.up(key);
  await page.waitForTimeout(900);
  const after = await steps(page);
  expect(kinds(after)).toContain('frena');
  expect(kinds(after).at(-1)).toMatch(/^(pie|quieta)/);
  const slide = after.slice(after.findIndex((s) => s.name.startsWith('frena')));
  expect(Math.abs(slide.at(-1)!.x - slide[0]!.x)).toBeLessThan(20);
  expect(errors).toEqual([]);
});

test('sin la hoja de correr, en un móvil apaisado bajo, va andando a todas partes, como siempre', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await page.route('**/3d-cuidadora-corre.webp*', (route) => route.abort());
  const errors = await start(page);
  await page.waitForTimeout(1000);
  const far = await walk(page, 300, 500);
  expect(kinds(far)).toContain('anda');
  expect(kinds(far).filter((k) => k === 'corre' || k === 'frena')).toEqual([]);
  expect(Math.max(...far.map((s) => s.speed))).toBe(64);
  expect(errors).toEqual([]);
});
