import { expect, test, type Page } from '@playwright/test';
import type * as Phaser from 'phaser';

/** Hacia dónde mira la cuidadora en 3D: solo con sus dibujos importados (GitHub no los tiene). */
const SHEET = 'cuidadora-parque';
type Sheets = Record<string, { frames: string[] }>;

async function sheets(page: Page): Promise<Sheets> {
  const manifest = await page.request.get('/art/manifest.json');
  const found = manifest.ok() ? (((await manifest.json()) as { dibujos3d?: Sheets }).dibujos3d ?? {}) : {};
  test.skip(!(SHEET in found), 'Solo con los dibujos en 3D importados');
  return found;
}

async function start(page: Page): Promise<{ x: number; y: number; width: number; height: number }> {
  await page.goto('/?mapa=antes&sin-tutorial');
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.62);
  await page.waitForFunction(() => {
    const scenes = window.__ZOO__?.activeScenes() ?? [];
    return scenes.includes('World') && scenes.includes('Hud');
  });
  return box;
}

/** La lleva a una casilla con sitio libre alrededor (tres por cada lado) y espera a que llegue. */
async function toOpenGround(page: Page): Promise<{ x: number; y: number }> {
  const tile = await page.evaluate(() => {
    const world = (window as unknown as { __GAME__: Phaser.Game }).__GAME__.scene.getScene('World');
    const { grid } = world as unknown as { grid: { width: number; height: number; cells: Uint8Array } };
    const from = window.__ZOO__!.keeperTile()!;
    const free = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < grid.width && y < grid.height && grid.cells[y * grid.width + x] === 1;
    const around = [-3, -2, -1, 0, 1, 2, 3];
    let best: { x: number; y: number } | null = null;
    const far = (t: { x: number; y: number }): number => Math.abs(t.x - from.x) + Math.abs(t.y - from.y);
    for (let y = 0; y < grid.height; y++) {
      for (let x = 0; x < grid.width; x++) {
        if (around.every((dy) => around.every((dx) => free(x + dx, y + dy))) && (!best || far({ x, y }) < far(best))) best = { x, y };
      }
    }
    if (best) window.__ZOO__!.goToTile(best.x, best.y);
    return best;
  });
  expect(tile, 'un sitio abierto en el mapa').not.toBeNull();
  await page.waitForFunction((t) => {
    const at = window.__ZOO__!.keeperTile()!;
    return at.x === t.x && at.y === t.y && !window.__ZOO__!.keeper3d()!.startsWith('anda');
  }, tile!, { timeout: 90_000 });
  return tile!;
}

/** Desde ahora apunta, imagen a imagen, lo que se ve de ella y si no cuadra con lo que se ha movido. */
const observe = (page: Page, art: Sheets): Promise<void> =>
  page.evaluate(
    ([frames, key]) => {
      const world = (window as unknown as { __GAME__: Phaser.Game }).__GAME__.scene.getScene('World');
      const log = { seen: {} as Record<string, number>, wrong: [] as string[] };
      (window as unknown as { __MIRA__: typeof log }).__MIRA__ = log;
      let last: { x: number; y: number } | null = null;
      world.events.on('postupdate', () => {
        const skin = (world.children.list as Phaser.GameObjects.Image[]).find((o) => o.texture?.key === `3d-${key}`)!;
        const name = frames[Number(skin.frame.name)]!;
        const before = last;
        last = { x: skin.x, y: skin.y };
        const [, what, view] = /^(anda|pie)-([a-z]+)/.exec(name) ?? [];
        if (!what || !view) return;
        const side = `${what} ${view}${skin.flipX ? ' derecha' : ''}`;
        const still = !before || (skin.x === before.x && skin.y === before.y);
        if (what === 'pie' || !still) log.seen[side] = (log.seen[side] ?? 0) + 1;
        if (what === 'pie' || still) return;
        const deg = (Math.atan2(skin.y - before.y, (skin.x - before.x) * (skin.flipX ? -1 : 1)) * 180) / Math.PI;
        // Ya vuelta a la izquierda: de lado, 180°; bajando, 135°; subiendo, 225°.
        const wants = { abajo: 90, arriba: 270, lado: 180, bajando: 135, subiendo: 225 }[view]!;
        const off = Math.abs(((deg - wants + 900) % 360) - 180);
        if (off > 32) log.wrong.push(`${name} ${Math.round(off)}`);
      });
    },
    [art[SHEET]!.frames, SHEET] as const,
  );
const seenAtLeast = (page: Page, side: string, times: number) =>
  page.waitForFunction(([s, n]) => ((window as unknown as { __MIRA__: { seen: Record<string, number> } }).__MIRA__.seen[s] ?? 0) >= n, [side, times] as const, { timeout: 20_000 });
const wrong = (page: Page): Promise<string[]> => page.evaluate(() => (window as unknown as { __MIRA__: { wrong: string[] } }).__MIRA__.wrong);

test('con el joystick, la cuidadora mira hacia donde anda en las ocho direcciones, y al soltar se queda así un momento', async ({ page }) => {
  const art = await sheets(page);
  const box = await start(page);
  await page.evaluate(() => window.__ZOO__!.openSettings());
  await page.waitForFunction(() => window.__ZOO__!.settingsTogglePos('joystick') !== null);
  const toggle = (await page.evaluate(() => window.__ZOO__!.settingsTogglePos('joystick')))!;
  await page.mouse.click(box.x + toggle.x, box.y + toggle.y);
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.settings().joystick)).toBe(true);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.__ZOO__!.activeScenes().includes('Settings'));
  await toOpenGround(page);
  await observe(page, art);

  const stick = { x: box.x + box.width * 0.2, y: box.y + box.height * 0.75 };
  await page.mouse.move(stick.x, stick.y);
  await page.mouse.down();
  // Cada una seguida de su contraria, para no alejarse del sitio abierto.
  for (const [dx, dy, side] of [
    [1, 0, 'anda lado derecha'], [-1, 0, 'anda lado'], [0, 1, 'anda abajo'], [0, -1, 'anda arriba'],
    [1, 1, 'anda bajando derecha'], [-1, -1, 'anda subiendo'], [-1, 1, 'anda bajando'], [1, -1, 'anda subiendo derecha'],
  ] as const) {
    await page.mouse.move(stick.x + dx * 50, stick.y + dy * 50);
    await seenAtLeast(page, side, 8);
  }
  await page.mouse.up();
  await seenAtLeast(page, 'pie subiendo derecha', 1);
  expect(await wrong(page)).toEqual([]);
});

test('tocando el suelo, la cuidadora mira hacia donde anda', async ({ page }) => {
  const art = await sheets(page);
  const box = await start(page);
  const tile = await toOpenGround(page);
  await observe(page, art);
  for (const [dx, dy, side] of [[2, 0, 'anda lado derecha'], [0, 0, 'anda lado'], [0, 2, 'anda abajo'], [0, 0, 'anda arriba']] as const) {
    const at = (await page.evaluate(([x, y]) => window.__ZOO__!.tileToScreen(x, y), [tile.x + dx, tile.y + dy] as const))!;
    await page.mouse.click(box.x + at.x, box.y + at.y);
    await seenAtLeast(page, side, 5);
    await page.waitForFunction(() => !window.__ZOO__!.keeper3d()!.startsWith('anda'));
  }
  expect(await wrong(page)).toEqual([]);
});

test('tocando el suelo en diagonal, la cuidadora va en diagonal y mira hacia allí', async ({ page }) => {
  const art = await sheets(page);
  const box = await start(page);
  const tile = await toOpenGround(page);
  await observe(page, art);
  for (const [dx, dy, side] of [
    [2, 2, 'anda bajando derecha'], [0, 0, 'anda subiendo'], [-2, 2, 'anda bajando'], [0, 0, 'anda subiendo derecha'],
  ] as const) {
    const at = (await page.evaluate(([x, y]) => window.__ZOO__!.tileToScreen(x, y), [tile.x + dx, tile.y + dy] as const))!;
    await page.mouse.click(box.x + at.x, box.y + at.y);
    await seenAtLeast(page, side, 5);
    await page.waitForFunction(([x, y]) => {
      const k = window.__ZOO__!.keeperTile()!;
      return k.x === x && k.y === y && !window.__ZOO__!.keeper3d()!.startsWith('anda');
    }, [tile.x + dx, tile.y + dy] as const);
  }
  expect(await wrong(page)).toEqual([]);
});

for (const [what, broken] of [
  ['las diagonales', (page: Page) => page.route('**/art/manifest.json*', async (route) => {
    const manifest = (await (await route.fetch()).json()) as { dibujos3d: Sheets };
    const sheet = manifest.dibujos3d[SHEET]!;
    // Los nombres se cambian sin quitarlos: los demás dibujos siguen en su sitio de la hoja.
    sheet.frames = sheet.frames.map((n) => n.replace(/bajando|subiendo/, 'falta'));
    await route.fulfill({ json: manifest });
  })],
  ['la hoja', (page: Page) => page.route(`**/art/3d-${SHEET}*`, (route) => route.abort())],
] as const) {
  test(`si falta ${what}, sale la cuidadora de siempre, anda y no hay errores`, async ({ page }) => {
    await sheets(page);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await broken(page);
    await start(page);
    expect(await page.evaluate(() => window.__ZOO__!.keeper3d())).toBeNull();
    const from = (await page.evaluate(() => window.__ZOO__!.keeperPosition()))!;
    await page.evaluate(() => {
      const { x, y } = window.__ZOO__!.keeperTile()!;
      [[3, 0], [-3, 0], [0, 3], [0, -3]].some(([dx, dy]) => window.__ZOO__!.goToTile(x + dx!, y + dy!));
    });
    await expect.poll(async () => {
      const at = (await page.evaluate(() => window.__ZOO__!.keeperPosition()))!;
      return Math.hypot(at.x - from.x, at.y - from.y);
    }).toBeGreaterThan(10);
    expect(errors).toEqual([]);
  });
}
