import { expect, test, type Page } from '@playwright/test';
import type * as Phaser from 'phaser';

/** Noche y Sombra en 3D: solo con sus dibujos importados (GitHub no los tiene). */
const PANTHERS = ['noche', 'sombra'] as const;
type Panther = (typeof PANTHERS)[number];
const LOOK: Record<Panther, string> = { noche: 'pantera', sombra: 'pantera-sombra' };
const SICK = /^(enfermo|estornuda)/;

interface Vec { x: number; y: number }
/** Lo de dentro del recinto que la prueba mira y fuerza, para no depender del azar. */
interface Animal { residentId: string; thirst: number; shore: { at: Vec; side: 'left' | 'right' } | null; roam: { pos: Vec; target: Vec | null; rest: number }; walker: { object: Phaser.GameObjects.Sprite; x: number; y: number; moveTo(x: number, y: number): void } }
interface PenLike { id: string; space: { inner: { x: number; y: number; width: number; height: number }; obstacles: { x: number; y: number; width: number; height: number }[] }; animals: Animal[] }
interface Lab { pen: PenLike; world: Phaser.Scene; of(id: string): Animal; skin(id: string): Phaser.GameObjects.Image; put(id: string, at: Vec): void; quiet(id: string): void }
declare global {
  interface Window { __LAB__?: Lab }
}

async function start(page: Page): Promise<void> {
  await page.goto('/?sin-tutorial');
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.62);
  await page.waitForFunction(() => {
    const scenes = window.__ZOO__?.activeScenes() ?? [];
    return scenes.includes('World') && scenes.includes('Hud');
  });
  const manifest = await page.request.get('/art/manifest.json');
  test.skip(!manifest.ok() || !('pantera-sombra-paseo' in ((await manifest.json()).dibujos3d ?? {})), 'Solo con los dibujos en 3D importados');
  await page.evaluate(async () => {
    await window.__ZOO__!.addCoins(5000);
    if (!(await window.__ZOO__!.buy('pantera'))) throw new Error('No se ha podido comprar el recinto');
  });
}
const buySombra = async (page: Page): Promise<void> => expect(await page.evaluate(() => window.__ZOO__!.buy('extra-pantera'))).toBe(true);
const errorsOf = (page: Page): string[] => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
};
const in3d = (page: Page, who: Panther): Promise<unknown> => page.waitForFunction((id) => window.__ZOO__!.penLion3d(id) !== null, who, { timeout: 60_000 });

/** Las dos en su jaula, con la cámara fija en ella (solo se mueven los animales que se ven). */
async function lab(page: Page): Promise<void> {
  await buySombra(page);
  for (const who of PANTHERS) await in3d(page, who);
  await page.evaluate(() => {
    const world = (window as unknown as { __GAME__: Phaser.Game }).__GAME__.scene.getScene('World');
    const pen = (world as unknown as { pens: { pens: PenLike[] } }).pens.pens.find((p) => p.id === 'pantera')!;
    const camera = world.cameras.main;
    camera.stopFollow();
    world.events.on('postupdate', () => camera.centerOn(pen.space.inner.x + pen.space.inner.width / 2, pen.space.inner.y + pen.space.inner.height / 2));
    const of = (id: string): Animal => pen.animals.find((a) => a.residentId === id)!;
    window.__LAB__ = {
      pen,
      world,
      of,
      skin: (id) => {
        const base = of(id).walker.object;
        return (world.children.list as Phaser.GameObjects.Image[]).filter((o) => /^3d-pantera/.test(o.texture?.key ?? '')).sort((a, b) => Math.hypot(a.x - base.x, a.y - base.y) - Math.hypot(b.x - base.x, b.y - base.y))[0]!;
      },
      put: (id, at) => {
        const w = of(id);
        w.walker.moveTo(at.x, at.y);
        w.roam = { ...w.roam, pos: { ...at }, target: null, rest: 60_000 };
      },
      quiet: (id) => {
        of(id).thirst = 1e9;
        of(id).roam.rest = 1e9;
      },
    };
  });
  // Recién comprada, aparece creciendo: se espera a que esté entera.
  await page.waitForFunction(() => window.__LAB__!.pen.animals.every((a) => Math.abs(a.walker.object.scaleX - 1) < 0.01));
}
/** Dos sitios libres de la jaula: a la izquierda y a la derecha de la charca. */
const spots = (page: Page): Promise<{ left: Vec; right: Vec; pond: { x: number; y: number; width: number; height: number } }> =>
  page.evaluate(() => {
    const { space } = window.__LAB__!.pen;
    const parts = space.obstacles.filter((o) => o.width === 48);
    const y = Math.min(...parts.map((o) => o.y));
    const pond = { x: parts[0]!.x, y, width: 48, height: Math.max(...parts.map((o) => o.y + o.height)) - y };
    return { left: { x: pond.x - 34, y: pond.y + 30 }, right: { x: pond.x + pond.width + 16, y: pond.y - 24 }, pond };
  });

test('recinto: cada una con sus hojas; Sombra, comprada a mitad de partida; hacen su gesto y otros', async ({ page }) => {
  const errors = errorsOf(page);
  await start(page);
  await in3d(page, 'noche');
  await lab(page);
  const keys = await page.evaluate((ids) => {
    const lab = window.__LAB__!;
    // Lejos una de otra, para saber cuál es cuál.
    const { inner } = lab.pen.space;
    lab.put('noche', { x: inner.x + 20, y: inner.y + 20 });
    lab.put('sombra', { x: inner.x + 110, y: inner.y + 20 });
    return new Promise<string[]>((resolve) => setTimeout(() => resolve(ids.map((id) => lab.skin(id).texture.key)), 300));
  }, PANTHERS);
  expect(keys).toEqual(['3d-pantera-paseo', '3d-pantera-sombra-paseo']);
  const seen = await page.evaluate(
    (ids) =>
      new Promise<Record<string, string[]>>((resolve) => {
        const names: Record<string, Set<string>> = Object.fromEntries(ids.map((id) => [id, new Set<string>()]));
        const started = performance.now();
        const timer = setInterval(() => {
          for (const id of ids) {
            window.__LAB__!.quiet(id);
            names[id]!.add(window.__ZOO__!.penLion3d(id)!.replace(/\d+$/, ''));
          }
          const done = ids.every((id) => [...names[id]!].filter((n) => /^(propio|guino|lava|rasca|estornuda|bosteza|agazapa|estira)$/.test(n)).length >= 2);
          if (!done && performance.now() - started < 60_000) return;
          clearInterval(timer);
          resolve(Object.fromEntries(ids.map((id) => [id, [...names[id]!]])));
        }, 20);
      }),
    PANTHERS,
  );
  for (const who of PANTHERS) {
    expect(seen[who], who).toEqual(expect.arrayContaining(['quieto']));
    expect(seen[who]!.filter((n) => /^(propio|guino|lava|rasca|estornuda|bosteza|agazapa|estira)$/.test(n)).length, who).toBeGreaterThanOrEqual(2);
    expect(seen[who], who).not.toContain('bebe');
  }
  expect(errors).toEqual([]);
});

test('miran hacia donde andan en las ocho direcciones', async ({ page }) => {
  await start(page);
  await lab(page);
  await page.evaluate(() => window.__LAB__!.quiet('noche'));
  for (const [dx, dy, view, flip] of [
    [-1, 0, 'lado', false], [1, 0, 'lado', true], [0, 1, 'abajo', false], [0, -1, 'arriba', false],
    [-1, 1, 'bajando', false], [1, 1, 'bajando', true], [-1, -1, 'subiendo', false], [1, -1, 'subiendo', true],
  ] as const) {
    const seen = await page.evaluate(
      ([x, y]) =>
        new Promise<{ name: string; flip: boolean }[]>((resolve) => {
          const lab = window.__LAB__!;
          const { inner } = lab.pen.space;
          // En el rincón sin adornos de arriba a la derecha; la otra, lejos.
          const from = { x: inner.x + inner.width - 40, y: inner.y + 26 };
          lab.put('noche', { x: inner.x + 16, y: inner.y + inner.height - 16 });
          lab.quiet('noche');
          lab.put('sombra', from);
          lab.of('sombra').thirst = 1e9;
          lab.of('sombra').roam.target = { x: from.x + x * 14, y: from.y + y * 14 };
          const list: { name: string; flip: boolean }[] = [];
          const look = (): void => {
            list.push({ name: window.__ZOO__!.penLion3d('sombra')!, flip: lab.skin('sombra').flipX });
            if (lab.of('sombra').roam.target) return;
            lab.world.events.off('postupdate', look);
            resolve(list);
          };
          lab.world.events.on('postupdate', look);
        }),
      [dx, dy] as const,
    );
    // Los primeros dibujos aún pueden ser de la vuelta anterior.
    const walking = seen.filter((s) => s.name.startsWith('anda-')).slice(-8);
    expect(walking.length, `${view} ${flip}`).toBeGreaterThan(3);
    for (const s of walking) {
      expect(s.name).toMatch(new RegExp(`^anda-${view}\\d$`));
      if (view !== 'abajo' && view !== 'arriba') expect(s.flip).toBe(flip);
    }
  }
});

for (const [from, side] of [['left', 'right'], ['right', 'left']] as const) {
  test(`beber: va a la orilla ${from === 'left' ? 'izquierda' : 'derecha'}, mira al agua, no entra, y la otra no la empuja; después se va`, async ({ page }) => {
    const errors = errorsOf(page);
    await start(page);
    await lab(page);
    const at = await spots(page);
    const log = await page.evaluate(
      ([spot, pond]) =>
        new Promise<{ frames: string[]; flips: boolean[]; places: Vec[]; inWater: number; nearest: number; back: string }>((resolve, reject) => {
          const lab = window.__LAB__!;
          const { inner } = lab.pen.space;
          lab.put('noche', spot);
          lab.put('sombra', { x: inner.x + 100, y: inner.y + 16 });
          lab.of('sombra').thirst = 1e9;
          const w = lab.of('noche');
          w.thirst = 0;
          const out = { frames: [] as string[], flips: [] as boolean[], places: [] as Vec[], inWater: 0, nearest: 1e9, back: '' };
          const started = performance.now();
          let last = { x: 0, y: 0 };
          const look = (): void => {
            if (performance.now() - started > 90_000) {
              lab.world.events.off('postupdate', look);
              reject(new Error(`No ha acabado de beber: ${JSON.stringify(out.frames.slice(-3))}`));
            }
            const name = window.__ZOO__!.penLion3d('noche')!;
            const { x, y } = w.walker;
            if (x > pond.x && x < pond.x + pond.width && y > pond.y && y < pond.y + pond.height) out.inWater++;
            if (name.startsWith('bebe')) {
              const skin = lab.skin('noche');
              out.frames.push(name);
              out.flips.push(skin.flipX);
              if (last.x !== x || last.y !== y) out.places.push((last = { x, y }));
              // La otra se empeña en ir a donde está ella.
              const other = lab.of('sombra').roam;
              if (!other.target) lab.of('sombra').roam = { ...other, target: { x, y }, rest: 0 };
              out.nearest = Math.min(out.nearest, Math.hypot(other.pos.x - x, other.pos.y - y));
            } else if (out.frames.length > 0) {
              lab.world.events.off('postupdate', look);
              out.back = name;
              resolve(out);
            }
          };
          lab.world.events.on('postupdate', look);
        }),
      [at[from], at.pond] as const,
    );
    expect(new Set(log.frames)).toEqual(new Set(['bebe0', 'bebe1', 'bebe2', 'bebe3']));
    expect(log.frames.at(-1)).toBe('bebe3');
    expect(new Set(log.flips)).toEqual(new Set([side === 'right']));
    expect(log.places).toHaveLength(1);
    const { x, y } = log.places[0]!;
    const gap = side === 'right' ? at.pond.x - x : x - (at.pond.x + at.pond.width);
    expect(gap).toBeGreaterThan(0);
    expect(gap).toBeLessThan(24);
    expect(y).toBeGreaterThan(at.pond.y);
    expect(y).toBeLessThan(at.pond.y + at.pond.height);
    expect(log.inWater).toBe(0);
    expect(log.nearest).toBeGreaterThan(14);
    expect(log.back).not.toMatch(/^bebe/);
    // Y luego sigue con su vida.
    await page.evaluate(() => void (window.__LAB__!.of('noche').roam.rest = 0));
    await page.waitForFunction(() => window.__ZOO__!.penLion3d('noche')!.startsWith('anda-'), undefined, { timeout: 30_000 });
    expect(errors).toEqual([]);
  });
}

for (const [why, cut, then] of [
  ['se pone malita', () => window.__ZOO__!.forceSick('noche'), '^(enfermo|estornuda|quieto|parpadeo|pie-)'],
  ['la cuidadora va a verla', () => void window.__ZOO__!.feedResident('noche'), '^(quieto|parpadeo|pie-)'],
] as const) {
  test(`deja de beber si ${why}`, async ({ page }) => {
    await start(page);
    await lab(page);
    const at = await spots(page);
    await page.evaluate((spot) => {
      const lab = window.__LAB__!;
      lab.put('sombra', { x: lab.pen.space.inner.x + 16, y: lab.pen.space.inner.y + 16 });
      lab.quiet('sombra');
      lab.put('noche', spot);
      lab.of('noche').thirst = 0;
    }, at.left);
    await page.waitForFunction(() => window.__ZOO__!.penLion3d('noche') === 'bebe1', undefined, { timeout: 60_000 });
    await page.evaluate(cut);
    await page.waitForFunction(() => !window.__ZOO__!.penLion3d('noche')!.startsWith('bebe'), undefined, { timeout: 3000 });
    expect(await page.evaluate(() => window.__ZOO__!.penLion3d('noche'))).toMatch(new RegExp(then));
  });
}

/** Apunta los tipos de dibujo distintos (`mastica2` → `mastica`) que se ven durante `ms`. */
const watch = (page: Page, hook: 'feedLion3d' | 'cureAnimal3d', ms: number): Promise<string[]> =>
  page.evaluate(
    ([which, time]) =>
      new Promise<string[]>((resolve) => {
        const seen = new Set<string>();
        const timer = setInterval(() => {
          const name = window.__ZOO__![which]();
          if (name) seen.add(name.replace(/\d+$/, ''));
        }, 20);
        setTimeout(() => {
          clearInterval(timer);
          resolve([...seen]);
        }, time);
      }),
    [hook, ms] as const,
  );
/** Las hojas en 3D que se ven en una ventana (comida o cura). */
const sheetsIn = (page: Page, scene: string): Promise<string[]> =>
  page.evaluate((name) => {
    const list = (window as unknown as { __GAME__: Phaser.Game }).__GAME__.scene.getScene(name).children.list as Phaser.GameObjects.Image[];
    return list.map((o) => o.texture?.key ?? '').filter((k) => k.startsWith('3d-'));
  }, scene);
async function give(page: Page, food: 'zanahoria' | 'carne', ms: number): Promise<string[]> {
  await page.waitForFunction(() => window.__ZOO__!.feedFoodsHome());
  const { animal, foods } = (await page.evaluate(() => window.__ZOO__!.feedTargets()))!;
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.move(box.x + foods[food]!.x, box.y + foods[food]!.y);
  await page.mouse.down();
  await page.mouse.move(box.x + animal.x, box.y + animal.y, { steps: 8 });
  const seen = watch(page, 'feedLion3d', ms);
  await page.mouse.up();
  return seen;
}

for (const who of PANTHERS) {
  test(`${who} comiendo: carne, la mastica; zanahoria, asco`, async ({ page }) => {
    const errors = errorsOf(page);
    await start(page);
    if (who === 'sombra') await buySombra(page);
    await page.evaluate((id) => window.__ZOO__!.openFeed(id), who);
    await page.waitForFunction(() => window.__ZOO__!.feedLion3d() !== null);
    expect(await sheetsIn(page, 'Feed')).toEqual([`3d-${LOOK[who]}-comida`]);
    const meat = await give(page, 'carne', 2600);
    expect(meat).toEqual(expect.arrayContaining(['agacha', 'mastica']));
    expect(meat).not.toContain('asco');
    const carrot = await give(page, 'zanahoria', 1500);
    expect(carrot).toContain('asco');
    expect(errors).toEqual([]);
  });

  test(`${who} malita: en el recinto, al comer, en la clínica y en la cura; al curarse, contenta`, async ({ page }) => {
    const errors = errorsOf(page);
    await start(page);
    await lab(page);
    await page.evaluate((id) => window.__ZOO__!.forceSick(id), who);
    await page.evaluate((id) => window.__LAB__!.quiet(id), who);
    await page.waitForFunction((id) => /^enfermo/.test(window.__ZOO__!.penLion3d(id)!), who, { timeout: 30_000 });
    expect(await page.evaluate((id) => window.__ZOO__!.penLion3d(id), who === 'noche' ? 'sombra' : 'noche')).not.toMatch(/^enfermo/);

    await page.evaluate((id) => window.__ZOO__!.openFeed(id), who);
    await page.waitForFunction(() => /^(enfermo|estornuda)/.test(window.__ZOO__!.feedLion3d() ?? ''));
    const seen = await give(page, 'carne', 1200);
    expect(seen).toContain('asco');
    expect(seen).not.toContain('mastica');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !window.__ZOO__!.activeScenes().includes('Feed'));

    await page.evaluate(async () => {
      await window.__ZOO__!.giveClinic();
      window.__ZOO__!.openClinic();
    });
    await page.waitForFunction((id) => window.__ZOO__!.clinicBeds()?.includes(id), who);
    await page.waitForFunction((id) => /^(enfermo|estornuda)/.test(window.__ZOO__!.clinicAnimal3d(window.__ZOO__!.clinicBeds()!.indexOf(id)) ?? ''), who);
    await page.evaluate((id) => window.__ZOO__!.openCure(id), who);
    await page.waitForFunction(() => window.__ZOO__!.cureAnimal3d() !== null);
    expect(await sheetsIn(page, 'Cure')).toEqual([`3d-${LOOK[who]}-cuidado`]);
    const box = (await page.locator('canvas').boundingBox())!;
    let happy = false;
    for (const id of ['pastilla', 'jarabe', 'vendaje', 'termometro', 'pastilla', 'jarabe', 'vendaje', 'termometro'] as const) {
      expect(await page.evaluate(() => window.__ZOO__!.cureAnimal3d())).toMatch(SICK);
      const { animal, medicines } = (await page.evaluate(() => window.__ZOO__!.cureTargets()))!;
      await page.mouse.move(box.x + medicines[id]!.x, box.y + medicines[id]!.y);
      await page.mouse.down();
      await page.mouse.move(box.x + animal.x, box.y + animal.y, { steps: 8 });
      const faces = watch(page, 'cureAnimal3d', 1300);
      await page.mouse.up();
      happy = (await faces).includes('feliz');
      if (happy) break;
    }
    expect(happy).toBe(true);
    expect(errors).toEqual([]);
  });
}

test('sin sus hojas (o si falla la carga), las de siempre, sin ir a beber y sin errores del juego', async ({ page }) => {
  await page.route('**/art/3d-pantera*', (route) => route.abort());
  const broken: string[] = [];
  page.on('pageerror', (e) => broken.push(e.message));
  await start(page);
  await buySombra(page);
  await page.waitForTimeout(2000);
  for (const who of PANTHERS) expect(await page.evaluate((id) => window.__ZOO__!.penLion3d(id), who)).toBeNull();
  await page.evaluate(() => window.__ZOO__!.openFeed('sombra'));
  await page.waitForFunction(() => window.__ZOO__!.feedTargets() !== null);
  await page.waitForTimeout(1000);
  expect(await page.evaluate(() => window.__ZOO__!.feedLion3d())).toBeNull();
  expect(broken).toEqual([]);
});
