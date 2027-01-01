import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import type * as Phaser from 'phaser';

/**
 * Lo que vio David jugando la 2.14.0 de prueba en un S25 (2026-12-29), con la vista nueva y el zoo grande. Solo con los dibujos importados.
 * Con `CAPTURAS=<carpeta>` guarda cómo se ve cada cosa; con `SOLO_FOTOS=1` no comprueba nada (para las de antes del arreglo).
 */
interface Vec { x: number; y: number }
interface World extends Phaser.Scene {
  keeper: Vec & { moveTo(x: number, y: number): void };
  goToTile(x: number, y: number): boolean;
  stopWalking(): void;
  gateApproachTile(pen: string): Vec;
}
interface Lab { __GAME__: Phaser.Game }
interface Old { version: string; caso: string; guardado: { state: { coins: number; counts: Record<string, number> }; settings: Record<string, unknown> } }

const saves = JSON.parse(readFileSync(new URL('../unit/data/partidas-viejas.json', import.meta.url), 'utf8')) as Old[];
const tmj = JSON.parse(readFileSync(new URL('../../public/assets/maps/zoo-grande.tmj', import.meta.url), 'utf8')) as {
  width: number;
  layers: [{ data: number[] }, { objects: { type: string; x: number; y: number; width: number; height: number; properties?: { name: string; value: unknown }[] }[] }];
};
const S25 = { width: 780, height: 360 };
const LOW = { width: 568, height: 320 };
const photos = process.env.CAPTURAS;
/** Con `PANTALLA=baja`, las que no dicen tamaño también van en pantalla baja. */
const USUAL = process.env.PANTALLA === 'baja' ? LOW : S25;

/** `counts`: lo comprado (sin él, como quedó la partida). */
async function enter(page: Page, caso: string, counts?: Record<string, number>, size = USUAL): Promise<string[]> {
  const manifest = await page.request.get('/art/manifest.json');
  test.skip(!manifest.ok() || !('parque3dGrande' in (await manifest.json())), 'Solo con los dibujos en 3D importados');
  await page.setViewportSize(size);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const save = structuredClone(saves.find((s) => s.version === 'v2.13.0' && s.caso === caso)!.guardado);
  save.settings = { ...save.settings, language: 'es', joystick: false, stats: false };
  save.state.coins = 20_000;
  if (counts) save.state.counts = counts;
  await page.addInitScript((data) => localStorage.setItem('zooesponji_v3_save', JSON.stringify(data)), save);
  await page.goto('/?sin-tutorial&vista=b&mapa=grande');
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  const box = (await page.locator('canvas').first().boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.62);
  await page.waitForFunction(() => ['World', 'Hud'].every((s) => window.__ZOO__?.activeScenes().includes(s)));
  await page.waitForTimeout(600);
  return errors;
}
/** Las cabras también están desde el principio. */
const AT_START = { leon: 1, cabra: 1 };
const photo = async (page: Page, name: string): Promise<void> => {
  if (photos) await page.screenshot({ path: `${photos}/${name}${process.env.PANTALLA ? '-baja' : ''}.png` });
};
const stand = (page: Page, tx: number, ty: number) =>
  page.evaluate(([x, y]) => {
    const world = (window as unknown as Lab).__GAME__.scene.getScene('World') as World;
    world.stopWalking();
    world.keeper.moveTo(x! * 16 + 8, y! * 16 + 8);
  }, [tx, ty]);
const tile = (page: Page) => page.evaluate(() => window.__ZOO__!.keeperTile()!);
const go = (page: Page, x: number, y: number) => page.evaluate(([tx, ty]) => window.__ZOO__!.goToTile(tx!, ty!), [x, y]);
async function settle(page: Page): Promise<Vec> {
  let last = '';
  await expect.poll(async () => {
    const now = JSON.stringify(await page.evaluate(() => window.__ZOO__!.keeperPosition()));
    const still = now === last;
    last = now;
    return still;
  }, { timeout: 60_000, intervals: [400] }).toBe(true);
  return tile(page);
}
const pens = tmj.layers[1].objects
  .filter((o) => o.type === 'recinto')
  .map((o) => {
    const id = String(o.properties!.find((p) => p.name === 'penId')!.value);
    const gate = tmj.layers[1].objects.find((g) => g.type === 'puerta' && g.properties!.some((p) => p.value === id))!;
    return { id, x0: o.x / 16, y0: o.y / 16, x1: (o.x + o.width) / 16, y1: (o.y + o.height) / 16, gate: { x: Math.floor(gate.x / 16), y: Math.floor(gate.y / 16) } };
  });
const within = (p: (typeof pens)[number], at: Vec): boolean => at.x >= p.x0 && at.x < p.x1 && at.y >= p.y0 && at.y < p.y1;
/** Hacia dentro desde la puerta: 1 si la puerta está arriba. */
const inwards = (p: (typeof pens)[number]): 1 | -1 => (p.gate.y === p.y0 ? 1 : -1);

test('con el candado puesto no pasa de la puerta en ningún recinto, ni tocando ni con las teclas; al comprarlo, entra', async ({ page }) => {
  test.setTimeout(400_000);
  const errors = await enter(page, 'vacia', AT_START);
  for (const pen of pens.filter((p) => !(p.id in AT_START))) {
    const into = inwards(pen);
    await stand(page, pen.gate.x, pen.gate.y - into);
    await go(page, pen.gate.x, pen.gate.y + into);
    const touched = await settle(page);
    await page.keyboard.down(into === 1 ? 's' : 'w');
    await page.waitForTimeout(700);
    await page.keyboard.up(into === 1 ? 's' : 'w');
    const pushed = await settle(page);
    if (pen.id === 'ovejas') await photo(page, '1-puerta-ovejas');
    if (process.env.SOLO_FOTOS) continue;
    expect(within(pen, touched), `${pen.id} tocando`).toBe(false);
    expect(within(pen, pushed), `${pen.id} con las teclas`).toBe(false);
  }
  if (process.env.SOLO_FOTOS) return;
  const sheep = pens.find((p) => p.id === 'ovejas')!;
  await stand(page, sheep.gate.x, sheep.gate.y - inwards(sheep));
  expect(await page.evaluate(() => window.__ZOO__!.buy('ovejas'))).toBe(true);
  await page.evaluate(() => ((window as unknown as Lab).__GAME__.scene.getScene('World') as unknown as { refresh(): void }).refresh());
  await go(page, sheep.gate.x, sheep.gate.y + inwards(sheep) * 2);
  expect(within(sheep, await settle(page))).toBe(true);
  expect(errors).toEqual([]);
});

test('a caballo tampoco se mete en la puerta de uno cerrado; y si algo la deja dentro, sale sola y puede andar', async ({ page }) => {
  test.skip(!!process.env.SOLO_FOTOS);
  const errors = await enter(page, 'vacia', { ...AT_START, establo: 4 });
  const sheep = pens.find((p) => p.id === 'ovejas')!;
  await stand(page, sheep.gate.x, sheep.gate.y);
  await page.evaluate(() => ((window as unknown as Lab).__GAME__.scene.getScene('World') as unknown as { refresh(): void }).refresh());
  expect(within(sheep, await tile(page))).toBe(false);
  expect(await go(page, sheep.gate.x + 6, sheep.gate.y - inwards(sheep))).toBe(true);
  await settle(page);

  const horse = (await page.evaluate(() => window.__ZOO__!.horsesInStable()))[0]!;
  expect(await page.evaluate((id) => window.__ZOO__!.mount(id, 'comida'), horse)).toBe(true);
  await page.waitForFunction(() => window.__ZOO__!.riderSeated(), undefined, { timeout: 60_000 });
  await go(page, sheep.gate.x, sheep.gate.y + inwards(sheep));
  await settle(page);
  expect(within(sheep, await tile(page))).toBe(false);
  expect(await page.evaluate(() => window.__ZOO__!.riderSeated())).toBe(true);
  expect(await page.evaluate(() => window.__ZOO__!.rideHorse()!.waiting)).toBe(false);
  expect(errors).toEqual([]);
});

test('detrás de la roca de los leones, del refugio y de la fuente no se mete: se queda donde se la ve', async ({ page }) => {
  const errors = await enter(page, 'con-todo');
  for (const [name, from, to] of [['leon', [50, 48], [50, 45]], ['establo', [122, 78], [122, 75]], ['fuente', [72, 62], [72, 64]]] as const) {
    await stand(page, from[0], from[1]);
    await go(page, to[0], to[1]);
    const at = await settle(page);
    await page.waitForTimeout(300);
    await photo(page, `3-${name}`);
    if (!process.env.SOLO_FOTOS) expect(at, name).not.toEqual({ x: to[0], y: to[1] });
  }
  expect(errors).toEqual([]);
});

/** Cuánto cambia el color del suelo donde hay una huella (0–441). */
async function pawContrast(page: Page): Promise<number[]> {
  // El mismo trozo de pantalla con la huella y sin ella: cuánto cambia el color en la planta de la pata.
  const spots = await page.evaluate(() => {
    const world = (window as unknown as Lab).__GAME__.scene.getScene('World') as unknown as { trail: { prints: Phaser.GameObjects.Image[] }; worldToScreen(v: Vec): Vec };
    return world.trail.prints.map((p) => world.worldToScreen(p)).filter((s) => s.x > 200 && s.x < 640 && s.y > 60 && s.y < 300);
  });
  expect(spots.length).toBeGreaterThan(0);
  const shown = (await page.screenshot()).toString('base64');
  await page.evaluate(() => {
    const world = (window as unknown as Lab).__GAME__.scene.getScene('World') as unknown as { trail: { prints: Phaser.GameObjects.Image[] } };
    for (const p of world.trail.prints) p.setVisible(false);
  });
  await page.waitForTimeout(100);
  const bare = (await page.screenshot()).toString('base64');
  const contrast = await page.evaluate(async ([a, b, at]) => {
    const read = async (png: string): Promise<CanvasRenderingContext2D> => {
      const img = new Image();
      img.src = `data:image/png;base64,${png}`;
      await img.decode();
      const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height });
      const ctx = c.getContext('2d')!;
      ctx.drawImage(img, 0, 0);
      return ctx;
    };
    const [on, off] = [await read(a), await read(b)];
    // En la caja de la huella, la media de la mitad que más cambia: el resto es suelo entre los dedos.
    return at.map((s) => {
      const box = [Math.round(s.x - 8), Math.round(s.y - 5), 16, 10] as const;
      const [x, y] = [on.getImageData(...box).data, off.getImageData(...box).data];
      const change = Array.from({ length: x.length / 4 }, (_, i) => Math.hypot(x[4 * i]! - y[4 * i]!, x[4 * i + 1]! - y[4 * i + 1]!, x[4 * i + 2]! - y[4 * i + 2]!));
      const most = change.sort((m, n) => n - m).slice(0, change.length / 2);
      return Math.round(most.reduce((sum, v) => sum + v, 0) / most.length);
    });
  }, [shown, bare, spots] as const);
  return contrast;
}

test('las huellas se distinguen del suelo: en la tierra hasta la tienda, en la hierba y en la arena', async ({ page }) => {
  const errors = await enter(page, 'vacia', AT_START);
  await page.evaluate(() => ((window as unknown as Lab).__GAME__.scene.getScene('World') as unknown as { guideToShop(): string }).guideToShop());
  await page.waitForTimeout(2500);
  await photo(page, '2-huellas-tierra');
  const seen: Record<string, number[]> = { tierra: await pawContrast(page) };
  for (const [ground, x, y] of [['hierba', 134, 58], ['arena', 52, 50]] as const) {
    await stand(page, x, y);
    await page.evaluate(([tx, ty]) => {
      const world = (window as unknown as Lab).__GAME__.scene.getScene('World') as unknown as { trail: { show(path: Vec[], ms: number): void } };
      world.trail.show(Array.from({ length: 9 }, (_, i) => ({ x: tx! + i, y: ty! })), 60_000);
    }, [x, y]);
    await page.waitForTimeout(1500);
    await photo(page, `2-huellas-${ground}`);
    seen[ground] = await pawContrast(page);
  }
  test.info().annotations.push({ type: 'contraste', description: JSON.stringify(seen) });
  if (process.env.SOLO_FOTOS) return;
  for (const [ground, contrast] of Object.entries(seen)) expect(Math.max(...contrast), `${ground}: ${contrast.join(' ')}`).toBeGreaterThan(90);
  expect(errors).toEqual([]);
});

for (const size of [S25, LOW])
  test(`${size.width}×${size.height}: los cuatro tableros con el mapa lo abren al tocarlos`, async ({ page }) => {
    const errors = await enter(page, 'con-todo', undefined, size);
    const boards = process.env.SOLO_FOTOS ? [{ id: 'entrada', x: 1234, y: 1526 }] : await page.evaluate(() => window.__ZOO__!.mapBoards());
    if (!process.env.SOLO_FOTOS) expect(boards.map((b) => b.id).sort()).toEqual(['cascada', 'entrada', 'granja', 'mar']);
    for (const board of boards) {
      const near = await page.evaluate(({ x, y }) => {
        const { grid } = (window as unknown as Lab).__GAME__.scene.getScene('World') as unknown as { grid: { width: number; cells: Uint8Array } };
        let best = { x: 0, y: 0, d: Infinity };
        grid.cells.forEach((c, i) => {
          const [tx, ty] = [i % grid.width, Math.floor(i / grid.width)];
          const d = Math.hypot(tx * 16 + 8 - x, ty * 16 + 8 - y);
          if (c === 1 && d < best.d && ty * 16 > y - 20) best = { x: tx, y: ty, d };
        });
        return best;
      }, board);
      await stand(page, near.x, near.y);
      await page.waitForTimeout(500);
      await photo(page, `4-tablero-${board.id}-${size.width}`);
      if (process.env.SOLO_FOTOS) continue;
      const at = await page.evaluate((id) => window.__ZOO__!.mapBoards().find((b) => b.id === id)!.screen, board.id);
      await page.mouse.click(at.x, at.y);
      await page.waitForFunction(() => window.__ZOO__!.activeScenes().includes('Plan'));
      if (board.id === 'entrada') await photo(page, `4-abierto-${size.width}`);
      const cross = (await page.evaluate(() => window.__ZOO__!.planClosePos()))!;
      await page.mouse.click(cross.x, cross.y);
      await page.waitForFunction(() => !window.__ZOO__!.activeScenes().includes('Plan'), undefined, { timeout: 15_000 });
      expect(await tile(page)).toEqual({ x: near.x, y: near.y });
    }
    expect(errors).toEqual([]);
  });

for (const size of [S25, LOW])
  test(`${size.width}×${size.height}: en el mapa se puede tocar un camino, cerca de él o el césped y ella va; las jaulas, enteras, como siempre`, async ({ page }) => {
    test.skip(!!process.env.SOLO_FOTOS);
    test.setTimeout(400_000);
    const errors = await enter(page, 'con-todo', undefined, size);
    const open = async (): Promise<void> => {
      await page.evaluate(() => window.__ZOO__!.openPlan());
      await page.waitForFunction(() => window.__ZOO__!.activeScenes().includes('Plan'));
    };
    const aim = () => page.evaluate(() => ((window as unknown as Lab).__GAME__.scene.getScene('World') as unknown as { route: Vec[] }).route.at(-1) ?? null);
    await stand(page, 72, 97);
    await open();
    await photo(page, `5-mapa-${size.width}`);
    const path = (await page.evaluate(() => window.__ZOO__!.planPathPos()))!;
    const grass = (await page.evaluate(() => window.__ZOO__!.planGrassPos()))!;
    // En el camino, y a 6 px: menos de lo que falla un dedo.
    for (const at of [path.pos, { x: path.pos.x + 6, y: path.pos.y - 6 }, grass]) {
      if (!(await page.evaluate(() => window.__ZOO__!.activeScenes().includes('Plan')))) await open();
      await stand(page, 72, 97);
      await page.mouse.click(at.x, at.y);
      await page.waitForFunction(() => !window.__ZOO__!.activeScenes().includes('Plan'));
      const to = await aim();
      expect(to, JSON.stringify(at)).not.toBeNull();
      expect([2, 4]).toContain(tmj.layers[0].data[Math.floor(to!.y / 16) * tmj.width + Math.floor(to!.x / 16)]);
    }
    await stand(page, 72, 97);
    await open();
    const corner = (await page.evaluate(() => window.__ZOO__!.planPlaceCornerPos('sabana')))!;
    await page.mouse.click(corner.x, corner.y);
    await page.waitForFunction(() => !window.__ZOO__!.activeScenes().includes('Plan'));
    const door = await page.evaluate(() => ((window as unknown as Lab).__GAME__.scene.getScene('World') as World).gateApproachTile('sabana'));
    expect(await aim()).toEqual({ x: door.x * 16 + 8, y: door.y * 16 + 8 });
    expect(errors).toEqual([]);
  });

for (const size of [S25, LOW])
  test(`${size.width}×${size.height}: el precio de una jaula que pasa por debajo del contador de monedas no asoma; al salir, se vuelve a ver`, async ({ page }) => {
    const errors = await enter(page, 'vacia', AT_START, size);
    // La cámara, quieta, con el cartel asomando por la derecha del contador; y después, apartada.
    const aim = (dx: number) =>
      page.evaluate(async (away) => {
        const { scene } = (window as unknown as Lab).__GAME__;
        const world = scene.getScene('World');
        const box = (scene.getScene('Hud') as unknown as { coins: { container: Phaser.GameObjects.Container } }).coins.container.getBounds();
        // El candado con su precio: el primero que se ve.
        const sign = world.children.list.find((o) => o.type === 'Container' && (o as Phaser.GameObjects.Container).depth === 10000 && (o as Phaser.GameObjects.Container).visible) as Phaser.GameObjects.Container;
        const camera = world.cameras.main;
        camera.stopFollow();
        camera.removeBounds();
        const [cx, cy] = [camera.width / 2, camera.height / 2];
        const of = sign.getBounds();
        camera.centerOn(of.centerX + (cx - box.centerX - away) / camera.zoomX, of.centerY + (cy - box.centerY) / camera.zoomY);
        await new Promise((done) => world.time.delayedCall(300, done));
        const { worldView: v } = camera;
        return { alpha: sign.alpha, visible: sign.visible, x: (sign.getBounds().centerX - v.x) * camera.zoomX, wants: box.centerX + away, half: box.width / 2 };
      }, dx);
    const under = await aim(70);
    await photo(page, `6-precio-debajo-${size.width}`);
    const aside = await aim(size.width / 2);
    await photo(page, `6-precio-fuera-${size.width}`);
    if (process.env.SOLO_FOTOS) return;
    expect(under.x).toBeCloseTo(under.wants, 0);
    expect(under.alpha).toBe(0);
    expect(aside).toMatchObject({ alpha: 1, visible: true });
    expect(errors).toEqual([]);
  });

for (const size of [S25, LOW])
  test(`${size.width}×${size.height}: el nombre de una jaula no queda a trozos detrás del contador ni de un botón redondo; al salir, se vuelve a ver`, async ({ page }) => {
    const errors = await enter(page, 'con-todo', undefined, size);
    /** La cámara, quieta, con el nombre a `dx` px del centro del contador (`coins`) o del botón de la tienda (`shopButton`). */
    const aim = (over: 'coins' | 'shopButton', dx: number, dy = 0) =>
      page.evaluate(async ([part, awayX, awayY]) => {
        const { scene } = (window as unknown as Lab).__GAME__;
        const world = scene.getScene('World') as Phaser.Scene & { park: { cells: Phaser.GameObjects.GameObject[][] } };
        const hud = scene.getScene('Hud') as unknown as { coins: { container: Phaser.GameObjects.Container }; shopButton: Phaser.GameObjects.Container };
        const box = (part === 'coins' ? hud.coins.container : hud.shopButton).getBounds();
        const all = world.park.cells.flat();
        const at = all.findIndex((o) => o.type === 'Text' && (o as Phaser.GameObjects.Text).text === 'Estanque');
        const name = all[at] as Phaser.GameObjects.Text;
        const camera = world.cameras.main;
        camera.stopFollow();
        camera.removeBounds();
        const of = name.getBounds();
        const [toX, toY] = [box.centerX + awayX, box.centerY + awayY];
        // De pie donde su cartel (la pieza de antes): lo que sube desde ahí no se aplasta con la vista tumbada.
        const foot = (all[at - 1] as Phaser.GameObjects.Image).y;
        camera.centerOn(of.centerX + (camera.width / 2 - toX) / camera.zoomX, foot + (of.centerY - foot) * (camera.zoomX / camera.zoomY) + (camera.height / 2 - toY) / camera.zoomY);
        await new Promise((done) => world.time.delayedCall(700, done));
        return name.alpha;
      }, [over, dx, dy] as const);
    const seen: Record<string, number> = {};
    seen.contador = await aim('coins', 60);
    await photo(page, `7-nombre-contador-${size.width}`);
    seen.boton = await aim('shopButton', 45);
    await photo(page, `7-nombre-boton-${size.width}`);
    seen.fuera = await aim('shopButton', 180, 30);
    await photo(page, `7-nombre-fuera-${size.width}`);
    if (process.env.SOLO_FOTOS) return;
    expect(seen).toEqual({ contador: 0, boton: 0, fuera: 1 });
    expect(errors).toEqual([]);
  });

for (const calm of [false, true])
  test(calm ? 'con «reducir movimiento», el tablero con el mapa no salta' : 'el tablero con el mapa da saltitos cuando ella está cerca; lejos, quieto', async ({ page }) => {
    test.skip(!!process.env.SOLO_FOTOS);
    if (calm) await page.emulateMedia({ reducedMotion: 'reduce' });
    const errors = await enter(page, 'con-todo');
    const board = (await page.evaluate(() => window.__ZOO__!.mapBoards())).find((b) => b.id === 'entrada')!;
    /** Lo más que se levanta en 4,5 s: más de una vuelta del saltito. */
    const lift = () =>
      page.evaluate(
        ({ x, y }) =>
          new Promise<number>((done) => {
            const world = (window as unknown as Lab).__GAME__.scene.getScene('World') as Phaser.Scene & { park: { cells: Phaser.GameObjects.Image[][] } };
            const image = world.park.cells.flat().find((o) => o.type === 'Image' && o.frame.name === 'tablero_mapa' && o.x === x && Math.abs(o.y - y) < 5)!;
            let top = 0;
            const look = (): void => void (top = Math.max(top, y - image.y));
            world.events.on('postupdate', look);
            world.time.delayedCall(4500, () => (world.events.off('postupdate', look), done(top)));
          }),
        board,
      );
    const [tx, ty] = [Math.floor(board.x / 16), Math.floor(board.y / 16) + 2];
    await stand(page, tx, ty);
    await page.waitForTimeout(500);
    if (calm) expect(await lift()).toBe(0);
    else expect(await lift()).toBeGreaterThan(1);
    await stand(page, tx, ty - 9);
    await page.waitForTimeout(500);
    expect(await lift()).toBe(0);
    expect(errors).toEqual([]);
  });
