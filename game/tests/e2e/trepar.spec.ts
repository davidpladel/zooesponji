import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import type * as Phaser from 'phaser';

/** Cabras en la montaña, león en su roca, pandas en las tarimas y jugando, la silla y los charcos: solo en el zoo grande y con los dibujos en 3D (GitHub no los tiene). */
interface Vec { x: number; y: number }
interface Beast { residentId: string | null; whim: number; climber: { climb: { piece: string }; leave(rush: boolean): void } | null; push: unknown; roam: { rest: number; target: Vec | null; pos: Vec }; walker: { object: Phaser.GameObjects.Sprite } }
interface World extends Phaser.Scene {
  keeper: Vec & { moveTo(x: number, y: number): void };
  pens: { pens: { id: string; animals: Beast[]; companion: Beast | null; toys: { ball: { pos: Vec; home: Vec; rolling: boolean }; image: Phaser.GameObjects.Image; seat: Phaser.GameObjects.Image } | null; rect: Vec & { width: number; height: number } }[] };
}
interface Lab { __GAME__: Phaser.Game }
const saves = JSON.parse(readFileSync(new URL('../unit/data/partidas-viejas.json', import.meta.url), 'utf8')) as { version: string; caso: string; guardado: unknown }[];

async function enter(page: Page, beside: Vec): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const manifest = await page.request.get('/art/manifest.json');
  test.skip(!manifest.ok() || !('cabra-paseo' in ((await manifest.json()).dibujos3d ?? {})), 'Solo con los dibujos en 3D importados');
  await page.addInitScript((data) => localStorage.setItem('zooesponji_v3_save', JSON.stringify(data)), saves.find((s) => s.version === 'v2.13.0' && s.caso === 'con-todo')!.guardado);
  await page.goto('/?sin-tutorial&vista=b&mapa=grande');
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  const box = (await page.locator('canvas').first().boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.62);
  await page.waitForFunction(() => ['World', 'Hud'].every((s) => window.__ZOO__?.activeScenes().includes(s)));
  await page.evaluate(({ x, y }) => ((window as unknown as Lab).__GAME__.scene.getScene('World') as World).keeper.moveTo(x * 16 + 8, y * 16 + 8), beside);
  return errors;
}
/** Les entran ganas a todos los de la jaula, y espera a que uno esté descansando subido a `piece`, a más de `up` px. */
const waitUp = (page: Page, pen: string, piece: string, up: number): Promise<string> =>
  page.waitForFunction(
    ([id, wanted, least]) => {
      const world = (window as unknown as Lab).__GAME__.scene.getScene('World') as World;
      const home = world.pens.pens.find((p) => p.id === id)!;
      const all = [...home.animals, ...(home.companion ? [home.companion] : [])];
      const found = all.find((w) => w.climber?.climb.piece === wanted && ((w.walker.object.getData('subido') as number | null) ?? 0) > least && w.walker.object.getData('salto') === null && !w.walker.object.anims.isPlaying);
      if (found) return found.residentId;
      // Eligen al azar entre todo lo de la jaula: a quien va a otra cosa se le hace bajar, y vuelve a elegir.
      for (const w of all)
        if (!w.climber) w.whim = Math.min(w.whim, 0);
        else if (w.climber.climb.piece !== wanted) w.climber.leave(true);
      return null;
    },
    [pen, piece, up] as const,
    { timeout: 150_000, polling: 50 },
  ).then((h) => h.jsonValue()) as Promise<string>;
const heightOf = (page: Page, id: string): Promise<number> =>
  page.evaluate((who) => {
    const world = (window as unknown as Lab).__GAME__.scene.getScene('World') as World;
    const w = world.pens.pens.flatMap((p) => [...p.animals, ...(p.companion ? [p.companion] : [])]).find((a) => a.residentId === who)!;
    return (w.walker.object.getData('subido') as number | null) ?? 0;
  }, id);

test('una cabra sube a la cima; se la llama, baja enseguida y come', async ({ page }) => {
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 844, height: 390 });
  const errors = await enter(page, { x: 93, y: 48 });
  const id = await waitUp(page, 'cabra', 'montana_cabras', 45);
  await page.screenshot({ path: test.info().outputPath('cima.png') });
  await page.evaluate((who) => ((window as unknown as Lab).__GAME__.scene.getScene('World') as unknown as { feedResident(id: string): boolean }).feedResident(who), id);
  await expect.poll(() => heightOf(page, id), { timeout: 10_000 }).toBe(0);
  await page.waitForFunction(() => window.__ZOO__!.activeScenes().includes('Feed'), undefined, { timeout: 60_000 });
  expect(errors).toEqual([]);
});

test('el león o la leona suben a su roca', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = await enter(page, { x: 54, y: 49 });
  await waitUp(page, 'leon', 'roca_leones', 30);
  await page.screenshot({ path: test.info().outputPath('roca.png') });
  expect(errors).toEqual([]);
});

test('un panda sube por la rampa a la tarima de arriba', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = await enter(page, { x: 92, y: 90 });
  await waitUp(page, 'panda', 'plataforma_panda', 24);
  await page.screenshot({ path: test.info().outputPath('tarima.png') });
  expect(errors).toEqual([]);
});

for (const [piece, up] of [['loma_ovejas', 18], ['fardos', 20]] as const)
  test(`una oveja sube a lo alto de ${piece}, las demás siguen a lo suyo; se la llama y baja`, async ({ page }) => {
    test.setTimeout(300_000);
    const errors = await enter(page, { x: 124, y: 66 });
    const id = await waitUp(page, 'ovejas', piece, up);
    await page.screenshot({ path: test.info().outputPath(`${piece}.png`) });
    const below = await page.evaluate(() => {
      const world = (window as unknown as Lab).__GAME__.scene.getScene('World') as World;
      return world.pens.pens.find((p) => p.id === 'ovejas')!.animals.filter((w) => !w.climber).length;
    });
    expect(below).toBeGreaterThan(0);
    await page.evaluate((who) => ((window as unknown as Lab).__GAME__.scene.getScene('World') as unknown as { feedResident(id: string): boolean }).feedResident(who), id);
    await expect.poll(() => heightOf(page, id), { timeout: 10_000 }).toBe(0);
    expect(errors).toEqual([]);
  });

test('una jirafa come de las ramas altas; se la llama y lo deja', async ({ page }) => {
  test.setTimeout(300_000);
  const manifest = await page.request.get('/art/manifest.json');
  const frames = manifest.ok() ? ((await manifest.json()) as { dibujos3d?: Record<string, { frames: string[] }> }).dibujos3d?.['jirafa-paseo']?.frames : undefined;
  test.skip(!frames?.includes('alto0'), 'Hasta que salgan de Blender sus dibujos de comer de lo alto');
  const errors = await enter(page, { x: 34, y: 26 });
  const eater = await page.waitForFunction(() => {
    const world = (window as unknown as Lab).__GAME__.scene.getScene('World') as World;
    const all = world.pens.pens.find((p) => p.id === 'sabana')!.animals as unknown as { species: string; residentId: string; hunger: number; thirst: number; walker: { object: Phaser.GameObjects.Sprite } }[];
    const giraffes = all.filter((w) => w.species === 'jirafa');
    for (const g of giraffes) Object.assign(g, { hunger: Math.min(g.hunger, 0), thirst: 60_000 });
    return giraffes.find((g) => g.walker.object.getData('dibujo3d') === 'alto2')?.residentId ?? null;
  }, undefined, { timeout: 150_000, polling: 50 }).then((h) => h.jsonValue());
  await page.screenshot({ path: test.info().outputPath('rama.png') });
  await page.evaluate((who) => ((window as unknown as Lab).__GAME__.scene.getScene('World') as unknown as { feedResident(id: string): boolean }).feedResident(who!), eater);
  await page.waitForTimeout(500);
  const frame = await page.evaluate((who) => {
    const world = (window as unknown as Lab).__GAME__.scene.getScene('World') as World;
    return String(world.pens.pens.find((p) => p.id === 'sabana')!.animals.find((w) => w.residentId === who)!.walker.object.getData('dibujo3d'));
  }, eater);
  expect(frame).not.toMatch(/^alto/);
  expect(errors).toEqual([]);
});

test('un panda se columpia: el asiento y él van a la vez; se le llama y baja enseguida', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = await enter(page, { x: 97, y: 87 });
  const id = await waitUp(page, 'panda', 'columpio_panda', 8);
  const swings = await page.evaluate(async (who) => {
    const world = (window as unknown as Lab).__GAME__.scene.getScene('World') as World;
    const home = world.pens.pens.find((p) => p.id === 'panda')!;
    const rider = home.animals.concat(home.companion ?? []).find((w) => w.residentId === who)!;
    const seen: { lean: number; x: number }[] = [];
    for (let i = 0; i < 60 && rider.climber; i++) {
      await new Promise((r) => setTimeout(r, 50));
      if (!rider.climber || rider.walker.object.getData('salto') !== null) break;
      if (rider.walker.object.anims.isPlaying) throw new Error('va andando en el columpio');
      seen.push({ lean: home.toys!.seat.rotation, x: rider.walker.object.x - home.toys!.seat.x });
    }
    return seen;
  }, id);
  await page.screenshot({ path: test.info().outputPath('columpio.png') });
  expect(Math.max(...swings.map((s) => Math.abs(s.lean)))).toBeGreaterThan(0.08);
  for (const s of swings.filter((v) => Math.abs(v.lean) > 0.03)) expect(Math.sign(s.x)).toBe(-Math.sign(s.lean));
  await page.evaluate((who) => ((window as unknown as Lab).__GAME__.scene.getScene('World') as unknown as { feedResident(id: string): boolean }).feedResident(who), id);
  await expect.poll(() => heightOf(page, id), { timeout: 10_000 }).toBe(0);
  expect(errors).toEqual([]);
});

test('un panda empuja la pelota, que rueda y se para; en móvil apaisado', async ({ page }) => {
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 844, height: 390 });
  const errors = await enter(page, { x: 92, y: 90 });
  const run = await page.evaluate(async () => {
    const world = (window as unknown as Lab).__GAME__.scene.getScene('World') as World;
    const home = world.pens.pens.find((p) => p.id === 'panda')!;
    const { ball, image } = home.toys!;
    const from = { ...ball.pos };
    const first = image.frame.name;
    const frames = new Set<string>();
    const all = [...home.animals, ...(home.companion ? [home.companion] : [])];
    for (let i = 0; i < 2400 && !ball.rolling; i++) {
      for (const w of all) if (!w.climber && !w.push) w.whim = Math.min(w.whim, 0);
      await new Promise((r) => setTimeout(r, 50));
    }
    const near = Math.min(...all.map((w) => Math.hypot(w.roam.pos.x - ball.pos.x, w.roam.pos.y - ball.pos.y)));
    for (let i = 0; i < 60 && ball.rolling; i++) {
      frames.add(image.frame.name);
      await new Promise((r) => setTimeout(r, 40));
    }
    return { gone: Math.hypot(ball.pos.x - from.x, ball.pos.y - from.y), near, first, frames: frames.size, rolling: ball.rolling, at: { x: image.x - ball.pos.x, y: image.y - ball.pos.y } };
  });
  await page.screenshot({ path: test.info().outputPath('pelota.png') });
  expect(run).toMatchObject({ first: 'pelota_bambu', rolling: false, at: { x: 0, y: 0 } });
  expect(run.gone).toBeGreaterThan(30);
  expect(run.near).toBeLessThan(26);
  expect(run.frames).toBeGreaterThan(3);
  expect(errors).toEqual([]);
});

test('con «reducir movimiento» la pelota no rueda y el columpio está quieto', async ({ page }) => {
  test.setTimeout(300_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors = await enter(page, { x: 92, y: 90 });
  await waitUp(page, 'panda', 'columpio_panda', 8);
  await page.waitForTimeout(2500);
  const toys = await page.evaluate(() => {
    const world = (window as unknown as Lab).__GAME__.scene.getScene('World') as World;
    const { ball, seat } = world.pens.pens.find((p) => p.id === 'panda')!.toys!;
    return { lean: Math.abs(seat.rotation), moved: ball.pos.x !== ball.home.x };
  });
  expect(toys).toEqual({ lean: 0, moved: false });
  expect(errors).toEqual([]);
});

test('la silla nueva está junto a la entrada del establo; se toca y la cuidadora monta', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = await enter(page, { x: 131, y: 77 });
  const saddle = await page.evaluate(() => {
    const world = (window as unknown as Lab).__GAME__.scene.getScene('World') as unknown as { fenceSaddle: Phaser.GameObjects.Image };
    return { frame: world.fenceSaddle.frame.name, x: world.fenceSaddle.x, y: world.fenceSaddle.y };
  });
  expect(saddle).toEqual({ frame: 'silla_caballete', x: 2072, y: 1184 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: test.info().outputPath('silla.png') });
  const at = (await page.evaluate(() => window.__ZOO__!.fenceSaddlePos()))!;
  const box = (await page.locator('canvas').first().boundingBox())!;
  const size = await page.evaluate(() => { const { width, height } = (window as unknown as Lab).__GAME__.scale; return { width, height }; });
  await page.mouse.click(box.x + (at.x * box.width) / size.width, box.y + (at.y * box.height) / size.height);
  await page.waitForFunction(() => ((window as unknown as Lab).__GAME__.scene.getScene('World') as unknown as { riding(): unknown }).riding(), undefined, { timeout: 60_000 });
  expect(errors).toEqual([]);
});

test('los charcos de elefantes y cerdos van en su hoyo, con agua o con barro, y no sale ninguno a píxeles', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = await enter(page, { x: 93, y: 19 });
  type Pool = { penId: string; x: number; y: number; sprite: unknown; gfx: unknown; pool?: { water: Phaser.GameObjects.Image; mud: Phaser.GameObjects.Image | null } };
  const look = (): Promise<Record<string, unknown>[]> =>
    page.evaluate(() => {
      const { puddles } = ((window as unknown as Lab).__GAME__.scene.getScene('World') as unknown as { pens: { puddles: Pool[] } }).pens;
      return puddles.map((p) => ({ pen: p.penId, old: p.sprite !== null || p.gfx !== null, water: p.pool?.water.visible, mud: p.pool?.mud?.visible ?? null }));
    });
  for (const pen of ['cerdos', 'elefantes-africanos', 'elefantes-asiaticos'] as const) {
    await page.evaluate((id) => window.__ZOO__!.forceMuddy(id), pen);
    await expect.poll(async () => (await look()).find((p) => p.pen === pen)).toEqual({ pen, old: false, water: false, mud: pen === 'cerdos' ? null : true });
  }
  await page.waitForTimeout(1500);
  await page.screenshot({ path: test.info().outputPath('barro.png') });
  expect(errors).toEqual([]);
});
