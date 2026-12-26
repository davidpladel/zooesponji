import { expect, test, type Page } from '@playwright/test';
import type * as Phaser from 'phaser';

/** El exterior nuevo del parque (`?vista=b`): solo con los dibujos importados (GitHub no los tiene). */
interface Vec { x: number; y: number }
interface Report {
  chunks: number[];
  pieces: number;
  openGates: string[];
  alive: { still: boolean; river: number; falls: number; ducks: number; butterflies: number; leaves: number } | null;
}
interface World extends Phaser.Scene {
  park: { report(): Report } | null;
  keeper: Vec & { moveTo(x: number, y: number): void };
  worldToScreen(at: Vec): Vec;
  undeclared(): string[];
}
interface Lab { __GAME__: Phaser.Game }

async function enter(page: Page, vista: 'a' | 'b', mapa: 'hoy' | 'grande' = 'hoy'): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`/?sin-tutorial&vista=${vista}${mapa === 'grande' ? '&mapa=grande' : ''}`);
  const manifest = await page.request.get('/art/manifest.json');
  test.skip(!manifest.ok() || !(await manifest.json())[mapa === 'grande' ? 'parque3dGrande' : 'parque3d'], 'Solo con el parque en 3D importado');
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.62);
  await page.waitForFunction(() => ['World', 'Hud'].every((s) => window.__ZOO__?.activeScenes().includes(s)));
  return errors;
}
const report = (page: Page) => page.evaluate(() => ((window as unknown as Lab).__GAME__.scene.getScene('World') as World).park?.report() ?? null);
const keeper = (page: Page): Promise<Vec> =>
  page.evaluate(() => {
    const { x, y } = ((window as unknown as Lab).__GAME__.scene.getScene('World') as World).keeper;
    return { x, y };
  });

/** Toca ese punto del mapa y espera a que la cuidadora llegue. */
async function walk(page: Page, to: Vec): Promise<void> {
  const at = await page.evaluate((p) => ((window as unknown as Lab).__GAME__.scene.getScene('World') as World).worldToScreen(p), to);
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + at.x, box.y + at.y);
  await expect.poll(async () => { const k = await keeper(page); return Math.hypot(k.x - to.x, k.y - to.y); }, { timeout: 30_000 }).toBeLessThan(14);
}

test('entra en el zoo y cruza el puente', async ({ page }) => {
  const errors = await enter(page, 'b');
  await expect.poll(async () => (await report(page))?.chunks.length).toBeGreaterThan(0);
  await walk(page, { x: 776, y: 1160 });
  await walk(page, { x: 776, y: 1064 });
  expect(errors).toEqual([]);
});

test('anda por el camino hasta los leones, que abren su puerta y la cierran al irse', async ({ page }) => {
  const errors = await enter(page, 'b');
  await page.evaluate(() => ((window as unknown as Lab).__GAME__.scene.getScene('World') as World).keeper.moveTo(696, 744));
  await walk(page, { x: 616, y: 696 });
  expect((await report(page))!.openGates).toEqual([]);
  await walk(page, { x: 600, y: 616 });
  await walk(page, { x: 600, y: 568 });
  await expect.poll(async () => (await report(page))!.openGates).toEqual(['leon']);
  await walk(page, { x: 600, y: 632 });
  await expect.poll(async () => (await report(page))!.openGates).toEqual([]);
  expect(errors).toEqual([]);
});

test('recorriendo el zoo entero, en un móvil, nunca hay más de seis trozos de suelo ni queda nada sin decir si va de pie', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  const errors = await enter(page, 'b');
  const worst = await page.evaluate(async () => {
    const lab = window as unknown as Lab;
    const world = lab.__GAME__.scene.getScene('World') as World;
    world.cameras.main.stopFollow();
    const at = { x: 200, y: 100 };
    world.events.on('postupdate', () => world.cameras.main.centerOn(at.x, at.y));
    const loaded = () => lab.__GAME__.textures.getTextureKeys().filter((k) => /^parque3d-\d+$/.test(k)).length;
    const seen = { chunks: 0, pieces: 0, textures: 0, undeclared: [] as string[] };
    for (at.y = 100; at.y < 1200; at.y += 200)
      for (at.x = 200; at.x < 1800; at.x += 200) {
        await new Promise((r) => setTimeout(r, 250));
        const now = world.park!.report();
        seen.chunks = Math.max(seen.chunks, now.chunks.length);
        seen.pieces = Math.max(seen.pieces, now.pieces);
        seen.textures = Math.max(seen.textures, loaded());
        seen.undeclared.push(...world.undeclared());
      }
    await new Promise((r) => setTimeout(r, 3000));
    return { ...seen, atRest: loaded() };
  });
  expect(worst.chunks).toBeGreaterThan(0);
  expect(worst.chunks).toBeLessThanOrEqual(6);
  expect(worst.atRest).toBeLessThanOrEqual(6);
  expect([...new Set(worst.undeclared)]).toEqual([]);
  expect(errors).toEqual([]);
  console.log('parque3d', JSON.stringify({ ...worst, undeclared: 0 }));
});

test('sin poder cargar los trozos, queda el suelo en pequeño y se juega igual', async ({ page }) => {
  await page.route(/parque3d-suelo-/, (route) => route.abort());
  const errors = await enter(page, 'b');
  await walk(page, { x: 776, y: 1160 });
  expect((await report(page))!.chunks).toEqual([]);
  expect(errors).toEqual([]);
});

/** Deja la cámara quieta (los trozos de suelo no cuentan: pueden estar llegando) ahí y dice si lo que se ve cambia de un momento a otro. */
async function watch(page: Page, at: Vec): Promise<{ alive: Report['alive']; moved: boolean }> {
  return page.evaluate(async ({ x, y }) => {
    const { __GAME__: game } = window as unknown as Lab;
    const world = game.scene.getScene('World') as World;
    world.cameras.main.stopFollow();
    world.cameras.main.centerOn(x, y);
    await new Promise((r) => setTimeout(r, 1200));
    type Mover = Phaser.GameObjects.Image & { tilePositionX?: number };
    const pose = () =>
      (world.children.list as Mover[])
        .filter((o) => /^parque3d-\D/.test(o.texture?.key ?? '') && o.visible)
        .map((o) => [o.tilePositionX ?? 0, o.rotation, o.x, o.frame.name].join())
        .join(';');
    const before = pose();
    const { alive } = world.park!.report();
    await new Promise((r) => setTimeout(r, 700));
    return { alive, moved: pose() !== before };
  }, at);
}

test('el agua corre, los patos nadan y el viento mueve las plantas; lejos de ellos, no trabajan', async ({ page }) => {
  const errors = await enter(page, 'b');
  const river = await watch(page, { x: 600, y: 1090 });
  expect(river.alive).toMatchObject({ still: false, falls: 0 });
  expect(river.alive!.river).toBeGreaterThan(0);
  expect(river.alive!.ducks).toBeGreaterThan(0);
  expect(river.moved).toBe(true);
  expect((await watch(page, { x: 1640, y: 160 })).alive!.falls).toBe(1);
  expect((await watch(page, { x: 792, y: 690 })).alive).toMatchObject({ river: 0, falls: 0, ducks: 0 });
  expect(errors).toEqual([]);
});

test('quien pide menos movimiento en su móvil ve el parque entero, pero quieto', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors = await enter(page, 'b');
  const { alive, moved } = await watch(page, { x: 1640, y: 160 });
  expect(alive).toMatchObject({ still: true, falls: 1, ducks: 0, butterflies: 0, leaves: 0 });
  expect(moved).toBe(false);
  expect(errors).toEqual([]);
});

test('con la vista de siempre sale el parque de siempre', async ({ page }) => {
  const errors = await enter(page, 'a');
  expect(await report(page)).toBeNull();
  expect(await page.evaluate(() => (window as unknown as Lab).__GAME__.textures.getTextureKeys().filter((k) => k.startsWith('parque3d-')))).toEqual([]);
  expect(errors).toEqual([]);
});

for (const [vista, key] of [['b', 'parque3d-plano'], ['a', 'plano-zoo']] as const) {
  test(`el mapa del botón, con la vista ${vista}, sale con el dibujo ${key} y los mismos sitios que tocar`, async ({ page }) => {
    const errors = await enter(page, vista);
    await page.evaluate(() => (window as unknown as Lab).__GAME__.scene.getScene('World').scene.launch('Plan', {}));
    await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Plan'));
    const keys = await page.evaluate(() => ((window as unknown as Lab).__GAME__.scene.getScene('Plan').children.list as Phaser.GameObjects.Image[]).map((o) => o.texture?.key));
    expect(keys).toContain(key);
    expect(await page.evaluate(() => window.__ZOO__!.planPlacePos('leon'))).not.toBeNull();
    expect(errors).toEqual([]);
  });
}

/** Los trozos de suelo que hay pintados: su nombre y si su dibujo sigue vivo. */
const painted = (page: Page) =>
  page.evaluate(() =>
    ((window as unknown as Lab).__GAME__.scene.getScene('World').children.list as Phaser.GameObjects.Image[])
      .filter((o) => o.type === 'Image' && (/^parque3d-\d+$/.test(o.texture?.key ?? '') || !o.frame?.source?.glTexture))
      .map((o) => `${o.texture?.key} ${o.frame?.source?.glTexture ? 'bien' : 'borrado'}`)
      .sort(),
  );
/** Los trozos tardan ese rato en llegar. */
const slowGround = (page: Page, ms: number) =>
  page.route(/parque3d-suelo-/, async (route) => {
    await new Promise((r) => setTimeout(r, ms));
    await route.continue();
  });
const ENTRANCE = ['parque3d-10 bien', 'parque3d-9 bien'];

test('si el parque empieza otra vez a media carga, no queda suelo de otra zona en la entrada', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await slowGround(page, 1500);
  await enter(page, 'b');
  await page.evaluate(() => (window as unknown as Lab).__GAME__.scene.getScene('World').scene.restart());
  await expect.poll(() => painted(page)).toEqual(ENTRANCE);
  await page.waitForTimeout(3000);
  expect(await painted(page)).toEqual(ENTRANCE);
});

test('el suelo que llega con el parque en pausa se pinta igual', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await slowGround(page, 2500);
  await enter(page, 'b');
  await page.evaluate(() => (window as unknown as Lab).__GAME__.scene.getScene('World').scene.pause());
  await page.waitForTimeout(5000);
  await page.evaluate(() => (window as unknown as Lab).__GAME__.scene.getScene('World').scene.resume());
  await expect.poll(() => painted(page)).toEqual(ENTRANCE);
});

test('si un trozo de suelo falla una vez, se vuelve a pedir', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  const failed = new Set<string>();
  await page.route(/parque3d-suelo-/, (route) => {
    const url = route.request().url();
    if (failed.has(url)) return route.continue();
    failed.add(url);
    return route.abort();
  });
  await enter(page, 'b');
  await expect.poll(() => painted(page), { timeout: 30_000 }).toEqual(ENTRANCE);
});

/** ¿Cambia de dibujo alguna tela y gira algún molinillo, de los que se ven, en un rato? */
const cloths = (page: Page) =>
  page.evaluate(async () => {
    const world = (window as unknown as Lab).__GAME__.scene.getScene('World');
    const { worldView } = world.cameras.main;
    const all = (world.children.list as Phaser.GameObjects.Image[]).filter((o) => o.type === 'Image' && worldView.contains(o.x, o.y));
    const flags = all.filter((o) => /^(banderin|estandarte)/.test(String(o.frame?.name)));
    const mills = all.filter((o) => o.frame?.name === 'molinillo_aspas');
    const look = () => ({ frames: flags.map((o) => o.frame.name).join(), feet: flags.map((o) => `${o.x} ${o.y}`).join(), turns: mills.map((o) => o.rotation).join() });
    const before = look();
    await new Promise((r) => setTimeout(r, 1200));
    const after = look();
    return { flags: flags.length > 0, mills: mills.length > 0, waved: before.frames !== after.frames, turned: before.turns !== after.turns, stayed: before.feet === after.feet };
  });
for (const calm of [false, true]) {
  test(`los banderines y los molinillos ${calm ? 'se quedan quietos para quien pide menos movimiento' : 'se mueven con el viento sin salirse de su sitio'}`, async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    if (calm) await page.emulateMedia({ reducedMotion: 'reduce' });
    const errors = await enter(page, 'b');
    expect(await cloths(page)).toEqual({ flags: true, mills: true, waved: !calm, turned: !calm, stayed: true });
    expect(errors).toEqual([]);
  });
}

/** Lleva a la cuidadora a un sitio del zoo grande y espera a que esté pintado. */
const standAt = async (page: Page, x: number, y: number) => {
  await page.evaluate((to) => ((window as unknown as Lab).__GAME__.scene.getScene('World') as World).keeper.moveTo(to[0]!, to[1]!), [x, y]);
  await expect.poll(async () => { await page.waitForTimeout(400); return painted(page); }).not.toEqual([]);
};
test('zoo grande: sale con su parque, y no con el de hoy', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  const asked: string[] = [];
  page.on('request', (r) => { const f = /parque3d-[^?]+/.exec(r.url()); if (f) asked.push(f[0]); });
  const errors = await enter(page, 'b', 'grande');
  await expect.poll(async () => (await report(page))?.chunks.length).toBeGreaterThan(0);
  expect(asked.filter((f) => !f.startsWith('parque3d-grande-'))).toEqual([]);
  // Leones: su puerta se abre al llegar por el camino.
  await standAt(page, 896, 896);
  await expect.poll(async () => (await report(page))!.openGates).toEqual(['leon']);
  expect(errors).toEqual([]);
});

// Fallo del 2026-12-26: los dibujos del banderín azul caen en dos láminas; al ondear se buscaban en la primera y salía un segundo acuario.
test('zoo grande: al ondear, un banderín no se convierte en otra pieza', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  const errors = await enter(page, 'b', 'grande');
  await standAt(page, 320, 1400);
  const seen = await page.evaluate(async () => {
    const world = (window as unknown as Lab).__GAME__.scene.getScene('World');
    const flags = (world.children.list as Phaser.GameObjects.Image[]).filter((o) => o.type === 'Image' && Math.abs(o.x - 40) < 1 && Math.abs(o.y - 1302) < 1);
    const names = new Set<string>();
    for (let i = 0; i < 40; i++) {
      for (const o of flags) names.add(String(o.frame.name));
      await new Promise((r) => setTimeout(r, 40));
    }
    return { flags: flags.length, names: [...names].sort() };
  });
  expect(seen).toEqual({ flags: 1, names: [0, 1, 2, 3, 4, 5, 6, 7].map((n) => `banderin_azul${n}`) });
  expect(errors).toEqual([]);
});

test('zoo grande: el río corre a los dos lados del puente y la cascada cae', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  const errors = await enter(page, 'b', 'grande');
  const flow = () =>
    page.evaluate(() => {
      const world = (window as unknown as Lab).__GAME__.scene.getScene('World');
      return (world.children.list as Phaser.GameObjects.TileSprite[]).filter((o) => o.type === 'TileSprite' && o.visible).map((o) => ({ x: o.x, at: o.tilePositionX, left: Math.cos(o.rotation) < 0 }));
    });
  await standAt(page, 1160, 1640);
  const before = await flow();
  await page.waitForTimeout(500);
  const after = await flow();
  expect(before.some((r) => r.x < 1130) && before.some((r) => r.x > 1190)).toBe(true);
  expect(before.every((r) => r.left)).toBe(true);
  expect(after.every((r, i) => r.at < before[i]!.at)).toBe(true);
  // Nada de agua que corre por encima de las tablas.
  expect(before.filter((r) => r.x > 1134 && r.x < 1186)).toEqual([]);
  await standAt(page, 2496, 392);
  expect((await report(page))!.alive!.falls).toBe(1);
  expect(errors).toEqual([]);
});

test('zoo grande: recorriéndolo entero, en un móvil, nunca hay más de seis trozos de suelo ni queda nada sin decir si va de pie', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  const errors = await enter(page, 'b', 'grande');
  const worst = await page.evaluate(async () => {
    const lab = window as unknown as Lab;
    const world = lab.__GAME__.scene.getScene('World') as World;
    world.cameras.main.stopFollow();
    const at = { x: 200, y: 100 };
    world.events.on('postupdate', () => world.cameras.main.centerOn(at.x, at.y));
    const seen = { chunks: 0, pieces: 0, undeclared: [] as string[] };
    for (at.y = 100; at.y < 1776; at.y += 260)
      for (at.x = 200; at.x < 2944; at.x += 260) {
        await new Promise((r) => setTimeout(r, 200));
        const now = world.park!.report();
        seen.chunks = Math.max(seen.chunks, now.chunks.length);
        seen.pieces = Math.max(seen.pieces, now.pieces);
        seen.undeclared.push(...world.undeclared());
      }
    await new Promise((r) => setTimeout(r, 3000));
    return { ...seen, atRest: lab.__GAME__.textures.getTextureKeys().filter((k) => /^parque3d-\d+$/.test(k)).length };
  });
  expect(worst.chunks).toBeGreaterThan(0);
  expect(worst.chunks).toBeLessThanOrEqual(6);
  expect(worst.atRest).toBeLessThanOrEqual(6);
  expect([...new Set(worst.undeclared)]).toEqual([]);
  expect(errors).toEqual([]);
});

for (const mapa of ['hoy', 'grande'] as const) {
  test(`el mapa del botón (${mapa}) lleva las caras y los edificios nuevos, y a la cuidadora nueva`, async ({ page }) => {
    const errors = await enter(page, 'b', mapa);
    await page.evaluate(() => (window as unknown as { __ZOO__: { openPlan?(): void } } & Lab).__GAME__.scene.getScene<Phaser.Scene & { openPlan(): void }>('World').openPlan());
    await page.waitForFunction(() => window.__ZOO__!.activeScenes().includes('Plan'));
    const drawn = await page.evaluate(() =>
      ((window as unknown as Lab).__GAME__.scene.getScene('Plan').children.list as Phaser.GameObjects.Image[]).filter((o) => o.type === 'Image').map((o) => `${o.texture.key} ${o.frame.name}`),
    );
    const icons = drawn.filter((d) => /^parque3d-lamina-\d+ plano-/.test(d)).map((d) => d.split('plano-')[1]);
    expect(icons).toEqual(expect.arrayContaining(['jaula_leon', 'jaula_sabana', 'jaula_establo', 'tienda_fachada', 'clinica_fachada', 'acuario_fachada']));
    // Ningún icono de los de siempre.
    expect(drawn.filter((d) => d.startsWith('plano-'))).toEqual([]);
    expect(drawn.some((d) => d.startsWith('3d-cuidadora-parque'))).toBe(true);
    await page.screenshot({ path: test.info().outputPath('mapa.png') });
    expect(errors).toEqual([]);
  });
}
