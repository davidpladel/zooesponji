import { expect, test, type Page } from '@playwright/test';
import type * as Phaser from 'phaser';

/** Las cabras en 3D: solo con sus dibujos importados (GitHub no los tiene). */
const GOATS = ['gordi', 'nube', 'galleta', 'tolon', 'chispa'];

async function start(page: Page): Promise<void> {
  await page.goto('/?sin-tutorial');
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.62);
  await page.waitForFunction(() => {
    const scenes = window.__ZOO__?.activeScenes() ?? [];
    return scenes.includes('World') && scenes.includes('Hud');
  });
}
const has3d = async (page: Page): Promise<boolean> => (await page.request.get('/art/manifest.json')).ok() && 'cabra-paseo' in ((await (await page.request.get('/art/manifest.json')).json()).dibujos3d ?? {});
const skipWithoutArt = async (page: Page): Promise<void> => test.skip(!(await has3d(page)), 'Solo con los dibujos en 3D importados');
const errorsOf = (page: Page): string[] => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
};
/** Compra las cabras que faltan (la primera viene con el recinto). */
const buyGoats = (page: Page): Promise<unknown> =>
  page.evaluate(async () => {
    const zoo = window.__ZOO__!;
    await zoo.addCoins(5000);
    for (let i = 0; i < 4; i++) await zoo.buy('extra-cabra');
  });
type Hook = 'penLion3d' | 'feedLion3d' | 'cureAnimal3d';
/** Apunta los tipos de dibujo distintos (`mastica2` → `mastica`) que se ven durante `ms`. */
const watch = (page: Page, hook: Hook, ms: number, id = ''): Promise<string[]> =>
  page.evaluate(
    ([which, time, who]) =>
      new Promise<string[]>((resolve) => {
        const seen = new Set<string>();
        const timer = setInterval(() => {
          const zoo = window.__ZOO__!;
          const name = which === 'penLion3d' ? zoo.penLion3d(who) : zoo[which]();
          if (name) seen.add(name.replace(/\d+$/, ''));
        }, 20);
        setTimeout(() => {
          clearInterval(timer);
          resolve([...seen]);
        }, time);
      }),
    [hook, ms, id] as const,
  );

test('recinto: las cinco en 3D (también las compradas a mitad de partida); andan, descansan y hacen gestos', async ({ page }) => {
  const errors = errorsOf(page);
  await start(page);
  await skipWithoutArt(page);
  // Se apunta desde antes de comprarlas: el gesto propio de cada una es el primero que hacen.
  await page.evaluate((ids) => {
    const seen: Record<string, string[]> = Object.fromEntries(ids.map((id) => [id, []]));
    (window as unknown as { seen3d: typeof seen }).seen3d = seen;
    setInterval(() => {
      for (const id of ids) {
        const name = window.__ZOO__!.penLion3d(id)?.replace(/\d+$/, '');
        if (name && !seen[id]!.includes(name)) seen[id]!.push(name);
      }
    }, 20);
  }, GOATS);
  await buyGoats(page);
  for (const id of GOATS) await page.waitForFunction((who) => window.__ZOO__!.penLion3d(who) !== null, id);
  // Solo se mueven los animales que se ven: la cuidadora va hasta su recinto y se queda allí.
  await page.evaluate(() => window.__ZOO__!.feedResident('gordi'));
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Feed'), undefined, { timeout: 90_000 });
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.__ZOO__!.activeScenes().includes('Feed'));
  const all = (): Promise<Record<string, string[]>> => page.evaluate(() => (window as unknown as { seen3d: Record<string, string[]> }).seen3d);
  const missing = async (): Promise<string[]> => {
    const seen = await all();
    return GOATS.flatMap((id) => [
      ...['quieto', 'propio'].filter((n) => !seen[id]!.includes(n)).map((n) => `${id}: ${n}`),
      ...(seen[id]!.some((n) => n.startsWith('anda-')) ? [] : [`${id}: anda`]),
    ]);
  };
  await expect.poll(missing, { timeout: 40_000 }).toEqual([]);
  for (const [id, names] of Object.entries(await all())) expect(names, id).not.toContain('enfermo');
  expect(errors).toEqual([]);
});

test('cabras y leones miran hacia donde andan, también en diagonal', async ({ page }) => {
  await start(page);
  await skipWithoutArt(page);
  await buyGoats(page);
  for (const id of [...GOATS, 'bills']) await page.waitForFunction((who) => window.__ZOO__!.penLion3d(who) !== null, id);
  const sheets = (await (await page.request.get('/art/manifest.json')).json()).dibujos3d as Record<string, { frames: string[] }>;
  const result = await page.evaluate(
    (art) =>
      new Promise<{ seen: string[]; wrong: string[] }>((resolve) => {
        const world = (window as unknown as { __GAME__: Phaser.Game }).__GAME__.scene.getScene('World');
        // Solo se mueven los animales que se ven: los dos recintos, a la vez en pantalla.
        const camera = world.cameras.main;
        camera.stopFollow();
        camera.setZoom(1.5);
        const last = new Map<Phaser.GameObjects.Image, { x: number; y: number }>();
        const seen = new Set<string>();
        const wrong: string[] = [];
        const check = (): void => {
          camera.centerOn(825, 485);
          for (const o of world.children.list as Phaser.GameObjects.Image[]) {
            const sheet = /^3d-(leon|leona|cabra.*)-paseo$/.exec(o.texture?.key ?? '');
            if (!sheet) continue;
            const name = art[`${sheet[1]}-paseo`]!.frames[Number(o.frame.name)]!;
            const before = last.get(o);
            last.set(o, { x: o.x, y: o.y });
            const view = /^anda-([a-z]+)/.exec(name)?.[1];
            if (!before || !view || (o.x === before.x && o.y === before.y)) continue;
            const deg = (Math.atan2(o.y - before.y, (o.x - before.x) * (o.flipX ? -1 : 1)) * 180) / Math.PI;
            // Ya vuelto a la izquierda: de lado, 180°; bajando, 135°; subiendo, 225°.
            const wants = { abajo: 90, arriba: 270, lado: 180, bajando: 135, subiendo: 225 }[view]!;
            const off = Math.abs(((deg - wants + 900) % 360) - 180);
            if (off > 32) wrong.push(`${sheet[1]} ${name} ${Math.round(off)}`);
            seen.add(`${sheet[1]!.startsWith('leon') ? 'león' : 'cabra'} ${view}`);
          }
        };
        const wanted = ['león', 'cabra'].flatMap((who) => ['bajando', 'subiendo'].map((v) => `${who} ${v}`));
        world.events.on('postupdate', check);
        const started = performance.now();
        const timer = setInterval(() => {
          if (!wanted.every((w) => seen.has(w)) && performance.now() - started < 60_000) return;
          clearInterval(timer);
          world.events.off('postupdate', check);
          resolve({ seen: [...seen], wrong: wrong.slice(0, 10) });
        }, 200);
      }),
    sheets,
  );
  expect(result.wrong).toEqual([]);
  expect(result.seen).toEqual(expect.arrayContaining(['león bajando', 'león subiendo', 'cabra bajando', 'cabra subiendo']));
});

test('recinto: malita, cara pachucha; al curarse mientras se la mira, vuelve a lo normal', async ({ page }) => {
  await start(page);
  await skipWithoutArt(page);
  await page.waitForFunction(() => window.__ZOO__!.penLion3d('gordi') !== null);
  await page.evaluate(() => window.__ZOO__!.feedResident('gordi'));
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Feed'), undefined, { timeout: 90_000 });
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.__ZOO__!.forceSick('gordi'));
  await page.waitForFunction(() => /^enfermo/.test(window.__ZOO__!.penLion3d('gordi')!));
  await page.evaluate(() => window.__ZOO__!.cureResident('gordi'));
  await page.waitForFunction(() => !/^(enfermo|estornuda)/.test(window.__ZOO__!.penLion3d('gordi')!), undefined, { timeout: 1000 });
});

test('sin sus hojas (o si falla la carga), la de siempre y sin errores del juego', async ({ page }) => {
  await page.route('**/art/3d-cabra*', (route) => route.abort());
  const broken: string[] = [];
  page.on('pageerror', (e) => broken.push(e.message));
  await start(page);
  await skipWithoutArt(page);
  await page.waitForTimeout(2000);
  expect(await page.evaluate(() => window.__ZOO__!.penLion3d('gordi'))).toBeNull();
  await page.evaluate(() => window.__ZOO__!.openFeed('gordi'));
  await page.waitForFunction(() => window.__ZOO__!.feedTargets() !== null);
  await page.waitForTimeout(1000);
  expect(await page.evaluate(() => window.__ZOO__!.feedLion3d())).toBeNull();
  expect(broken).toEqual([]);
});

/** Arrastra una comida hasta la cabra y devuelve las caras que pone. */
async function give(page: Page, food: 'zanahoria' | 'carne' | 'conejo', ms: number): Promise<string[]> {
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

for (const [food, faces, never] of [
  ['zanahoria', ['agacha', 'mastica'], 'asco'],
  ['conejo', ['mastica', 'feliz'], 'asco'],
  ['carne', ['asco'], 'mastica'],
] as const) {
  test(`comida: ${food} → ${faces.join(' y ')}`, async ({ page }) => {
    await start(page);
    await skipWithoutArt(page);
    await page.evaluate(() => window.__ZOO__!.openFeed('gordi'));
    await page.waitForFunction(() => window.__ZOO__!.feedLion3d() !== null);
    const seen = await give(page, food, 2600);
    for (const face of faces) expect(seen).toContain(face);
    expect(seen).not.toContain(never);
  });
}

test('comida, malita: pachucha al abrir y asco al darle algo', async ({ page }) => {
  await start(page);
  await skipWithoutArt(page);
  await page.evaluate(() => window.__ZOO__!.forceSick('gordi'));
  await page.evaluate(() => window.__ZOO__!.openFeed('gordi'));
  await page.waitForFunction(() => window.__ZOO__!.feedLion3d() !== null);
  expect(await page.evaluate(() => window.__ZOO__!.feedLion3d())).toMatch(/^enfermo/);
  expect(await give(page, 'zanahoria', 1200)).toContain('asco');
});

test('comida: cerrarla nada más abrirla, con la hoja a medio cargar, no da errores', async ({ page }) => {
  await start(page);
  await skipWithoutArt(page);
  const errors = errorsOf(page);
  await page.route('**/art/3d-cabra-gordi-comida*', async (route) => {
    await new Promise((r) => setTimeout(r, 1500));
    await route.continue();
  });
  await page.evaluate(() => window.__ZOO__!.openFeed('gordi'));
  await page.waitForFunction(() => window.__ZOO__!.activeScenes().includes('Feed'));
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.__ZOO__!.activeScenes().includes('Feed'));
  await page.waitForTimeout(2500);
  expect(errors).toEqual([]);
  // Y al volver a abrirla, sale en 3D.
  await page.evaluate(() => window.__ZOO__!.openFeed('gordi'));
  await page.waitForFunction(() => window.__ZOO__!.feedLion3d() !== null);
});

test('clínica y cura: pachucha en la camilla y hasta la última medicina; después, feliz', async ({ page }) => {
  await start(page);
  await skipWithoutArt(page);
  await page.evaluate(async () => {
    await window.__ZOO__!.giveClinic();
    await window.__ZOO__!.forceSick('gordi');
    window.__ZOO__!.openClinic();
  });
  await page.waitForFunction(() => window.__ZOO__!.clinicBeds()?.includes('gordi'));
  await page.waitForFunction(() => /^(enfermo|estornuda)/.test(window.__ZOO__!.clinicAnimal3d(window.__ZOO__!.clinicBeds()!.indexOf('gordi')) ?? ''));
  await page.evaluate(() => window.__ZOO__!.openCure('gordi'));
  await page.waitForFunction(() => window.__ZOO__!.cureAnimal3d() !== null);
  const box = (await page.locator('canvas').boundingBox())!;
  const dose = async (id: 'pastilla' | 'jarabe' | 'vendaje' | 'termometro'): Promise<void> => {
    const { animal, medicines } = (await page.evaluate(() => window.__ZOO__!.cureTargets()))!;
    await page.mouse.move(box.x + medicines[id]!.x, box.y + medicines[id]!.y);
    await page.mouse.down();
    await page.mouse.move(box.x + animal.x, box.y + animal.y, { steps: 8 });
    await page.mouse.up();
  };
  let given = 0;
  for (const id of ['pastilla', 'jarabe', 'vendaje', 'termometro', 'pastilla', 'jarabe', 'vendaje', 'termometro'] as const) {
    expect(await page.evaluate(() => window.__ZOO__!.cureAnimal3d())).toMatch(/^(enfermo|estornuda)/);
    const seen = watch(page, 'cureAnimal3d', 1300);
    await dose(id);
    given++;
    await page.waitForFunction((n) => (window.__ZOO__!.cureDoses() ?? n) >= n, given);
    if ((await seen).includes('feliz')) return;
  }
  throw new Error('No se ha puesto feliz al acabar las medicinas');
});
