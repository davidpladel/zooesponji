import { expect, test, type Page } from '@playwright/test';

// Fallos encontrados en el repaso de la 2.13.0 antes de publicarla (spec 2026-12-19, «Repaso antes de publicar»).
// Comparten página para no cargar el juego en cada una: cada prueba empieza rehaciendo el mundo, junto al establo.
test.setTimeout(120_000);

let page: Page;
/** Avisos de Phaser por fotogramas que no existen. */
const missing: string[] = [];
/* eslint-disable @typescript-eslint/no-explicit-any */
const run = <T>(f: () => Promise<T>): Promise<T> => page.evaluate(f);

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ viewport: { width: 915, height: 412 } });
  page.on('pageerror', (e) => console.log('ERROR DEL JUEGO:', e.message, e.stack));
  page.on('console', (m) => {
    if (m.text().includes('not found in texture')) missing.push(m.text());
  });
  await page.goto('/?mapa=antes&sin-tutorial');
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  await run(async () => {
    const w = window as any;
    w.G = w.__GAME__;
    w.Z = w.__ZOO__;
    w.sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
    w.until = async (f: () => boolean, ms = 40_000) => {
      const t = Date.now();
      while (!f() && Date.now() - t < ms) await w.sleep(40);
      return f();
    };
    w.G.scene.getScene('Title').scene.start('World');
    await w.until(() => w.Z.activeScenes().includes('World'));
    w.W = w.G.scene.getScene('World');
    await w.Z.addCoins(9000);
    for (const id of ['establo', 'clinic', 'acuario']) await w.Z.buy(id);
  });
});
test.afterAll(() => page.close());
test.beforeEach(async () => {
  await run(async () => {
    const { W, Z, sleep, until } = window as any;
    W.scene.restart();
    await sleep(300);
    await until(() => Z.activeScenes().includes('World') && Z.horsesInStable().includes('canela'));
    const { approach } = W.stableSpots();
    W.onFoot.moveTo(approach.x * 16 + 8, approach.y * 16 + 8);
  });
});

test('al arrancar no se piden fotogramas que no existen (el icono del mapa no es un personaje que anda)', () => {
  expect(missing).toEqual([]);
});

test('con el caballo esperando lejos, cerrar una ventana no la lleva de golpe hasta él', async () => {
  const r = await run(async () => {
    const { W, Z, sleep, until } = window as any;
    Z.mount('canela', 'valla');
    await until(() => Z.riderSeated());
    W.leaveHorseAtDoor(W.mounted);
    const horse = { x: W.mounted.x, y: W.mounted.y };
    const far = Z.gateApproachTile('leon');
    W.onFoot.moveTo(far.x * 16 + 8, far.y * 16 + 8);
    const before = { ...Z.keeperPosition() };
    W.scene.pause();
    W.scene.resume();
    await sleep(600);
    return { apart: Math.hypot(horse.x - before.x, horse.y - before.y), moved: Math.hypot(Z.keeperPosition().x - before.x, Z.keeperPosition().y - before.y), waiting: Z.rideHorse()?.waiting };
  });
  expect(r.apart).toBeGreaterThan(100);
  expect(r.moved).toBeLessThan(5);
  expect(r.waiting).toBe(true);
});

test('se acaba el tiempo dando de comer junto a la valla: se baja donde puede seguir andando', async () => {
  const r = await run(async () => {
    const { W, Z, sleep, until } = window as any;
    Z.mount('canela', 'valla');
    await until(() => Z.riderSeated());
    // La casilla del establo pegada a la valla de la derecha.
    const { rect } = W.pens.pens.find((p: any) => p.id === 'establo');
    const y = Math.floor(rect.y / 16) + 2;
    let x = Math.floor((rect.x + rect.width) / 16);
    while (!W.grid.cells[y * W.grid.width + x]) x--;
    W.mounted.moveTo(x * 16 + 12, y * 16 + 8);
    W.parkHorse();
    Z.advanceRide(600_000);
    W.scene.pause();
    W.scene.resume();
    await sleep(400);
    const out = W.stableSpots().approach;
    return { ride: Z.ride(), canGo: Z.goToTile(out.x, out.y) };
  });
  expect(r).toEqual({ ride: null, canGo: true });
});

test('la silla del establo responde aunque el único caballo vuelva solo, y aunque lo pasee un visitante', async () => {
  test.skip(!(await page.evaluate(() => window.__ZOO__!.artMode())), 'Sin los dibujos importados (GitHub) los visitantes no montan');
  const r = await run(async () => {
    const { W, Z, sleep, until } = window as any;
    const toSaddle = async () => {
      const { stand } = W.stableSpots();
      W.onFoot.moveTo(stand.x * 16 + 8, stand.y * 16 + 8);
      W.walkToSaddle();
      await sleep(300);
      return Z.ride()?.residentId ?? null;
    };
    // 1. Vuelve solo desde lejos.
    W.pens.lend('canela');
    W.pens.giveBack('canela', { x: 600, y: 600 });
    await sleep(200);
    const returning = await toSaddle();
    await until(() => Z.riderSeated());
    W.leaveHorse();
    await until(() => Z.horsesInStable().includes('canela'));
    // 2. Lo lleva un visitante.
    // Un visitante parado junto a ella (sin esperar a que pase uno por allí).
    await until(() => W.visitors.visitors.length > 0);
    await until(() => {
      const horse = W.pens.positionOf('canela');
      const v = W.visitors.visitors[0];
      if (horse && v && !v.seated) {
        Object.assign(v, { route: [], goal: null, wait: 5000, rested: 0 });
        v.walker.moveTo(horse.x + 4, horse.y);
      }
      return Z.visitorRidesNow() > 0;
    });
    const riding = Z.visitorRidesNow();
    const taken = await toSaddle();
    await until(() => Z.riderSeated());
    return { returning, riding, taken, left: Z.visitorRidesNow(), seated: Z.riderSeated() };
  });
  expect(r).toEqual({ returning: 'canela', riding: 1, taken: 'canela', left: 0, seated: true });
});

test('montar y bajarse muchas veces no deja avisos acumulados en la escena', async () => {
  const r = await run(async () => {
    const { W, Z, until } = window as any;
    const before = W.events.listenerCount('shutdown');
    for (let i = 0; i < 3; i++) {
      Z.mount('canela', 'valla');
      await until(() => Z.riderSeated());
      W.leaveHorse();
      await until(() => Z.horsesInStable().includes('canela'));
    }
    return W.events.listenerCount('shutdown') - before;
  });
  expect(r).toBe(0);
});

test('bajarse a mitad del saltito la deja donde se bajó', async () => {
  const r = await run(async () => {
    const { W, Z, sleep, until } = window as any;
    Z.mount('canela', 'valla');
    await until(() => Z.riderSeated());
    W.parkHorse();
    W.remount();
    await sleep(60);
    W.leaveHorse();
    const at = { ...Z.keeperPosition() };
    await sleep(600);
    return Math.hypot(Z.keeperPosition().x - at.x, Z.keeperPosition().y - at.y);
  });
  expect(r).toBeLessThan(1);
});

test('cambiar de idioma con el caballo esperando: la montura siguiente va a su velocidad', async () => {
  const r = await run(async () => {
    const { W, Z, sleep, until } = window as any;
    const walking = Z.keeperSpeed();
    Z.mount('canela', 'valla');
    await until(() => Z.riderSeated());
    W.leaveHorseAtDoor(W.mounted);
    W.wentIn = true;
    W.scene.restart();
    await sleep(300);
    await until(() => Z.horsesInStable().includes('canela'));
    Z.mount('canela', 'valla');
    await until(() => Z.riderSeated());
    const art = await fetch('/art/manifest.json').then((m) => m.json()).catch(() => ({}));
    return { times: Z.keeperSpeed() / walking, trots: 'monta-cuidadora' in (art.dibujos3d ?? {}) };
  });
  // Con los dibujos en 3D, al trote; sin ellos (GitHub), como siempre.
  expect(r.times).toBeCloseTo(r.trots ? 2.25 : 1.6, 5);
});

test('pecera: un aviso con el mismo tamaño no la rehace; con otro, sí, y el acuario sigue en pausa debajo', async () => {
  const opened = () => run(async () => (window as any).Z.busLog().filter((e: string) => e === 'tank-opened').length);
  const r = await run(async () => {
    const { G, Z, sleep, until } = window as any;
    Z.openAquarium();
    await until(() => Z.activeScenes().includes('Aquarium'));
    G.scene.getScene('Aquarium').openTank();
    await until(() => Z.activeScenes().includes('Tank'));
    await sleep(400);
    const T = G.scene.getScene('Tank');
    let made = 0;
    T.events.on('create', () => made++);
    G.scale.emit('resize', G.scale.gameSize, G.scale.baseSize, G.scale.displaySize);
    await sleep(400);
    return made;
  });
  expect(r).toBe(0);
  const before = await opened();
  await page.setViewportSize({ width: 800, height: 360 });
  await page.waitForTimeout(1200);
  const scenes = await run(async () => (window as any).Z.activeScenes());
  await page.setViewportSize({ width: 915, height: 412 });
  await page.waitForTimeout(800);
  expect(scenes).toContain('Tank');
  expect(scenes).not.toContain('Aquarium');
  expect(await opened()).toBe(before);
  // Un juguete cogido mientras reaparece en la bandeja se ve entero.
  const alpha = await run(async () => {
    const T = (window as any).G.scene.getScene('Tank');
    const toy = T.trayToys.get('pelota');
    toy.setAlpha(0.2);
    T.onDragStart(null, toy);
    return toy.alpha;
  });
  expect(alpha).toBe(1);
  await run(async () => {
    const { G, Z, until } = window as any;
    G.scene.getScene('Tank').close();
    await until(() => Z.activeScenes().includes('Aquarium'));
    G.scene.getScene('Aquarium').close();
    await until(() => Z.activeScenes().includes('World'));
  });
});
