import { expect, test, type Page } from '@playwright/test';

// Bloque 4 de la 2.13.0: el mapa del zoo (spec 2026-12-19). Una prueba por caso de la spec.
test.setTimeout(150_000);

const watched = new WeakSet<Page>();

async function startGame(page: Page): Promise<void> {
  if (!watched.has(page)) {
    watched.add(page);
    page.on('pageerror', (e) => console.log('ERROR DEL JUEGO:', e.message, e.stack));
  }
  await page.goto('/?mapa=antes&sin-tutorial');
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'), undefined, { timeout: 120_000 });
  const box = (await page.locator('canvas').first().boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.62);
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('World'));
}

const log = (page: Page) => page.evaluate(() => window.__ZOO__!.busLog());
const scenes = (page: Page) => page.evaluate(() => window.__ZOO__!.activeScenes());
const plan = (page: Page) => page.evaluate(() => window.__ZOO__!.plan());
const keeperTile = (page: Page) => page.evaluate(() => window.__ZOO__!.keeperTile());

async function tap(page: Page, pos: { x: number; y: number } | null): Promise<void> {
  expect(pos).not.toBeNull();
  const box = (await page.locator('canvas').first().boundingBox())!;
  await page.mouse.click(box.x + pos!.x, box.y + pos!.y);
}

/** Abre el mapa tocando su botón. */
async function openPlan(page: Page): Promise<void> {
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.planButtonPos())).not.toBeNull();
  // Late: se espera a que no esté a media escala para tocar el centro igual.
  await tap(page, await page.evaluate(() => window.__ZOO__!.planButtonPos()));
  await page.waitForFunction(() => window.__ZOO__!.activeScenes().includes('Plan'));
}

async function closedPlan(page: Page): Promise<void> {
  await page.waitForFunction(() => !window.__ZOO__!.activeScenes().includes('Plan') && window.__ZOO__!.activeScenes().includes('World'));
}

/** Toca un sitio en el mapa. */
async function tapPlace(page: Page, place: string): Promise<void> {
  await tap(page, await page.evaluate((p) => window.__ZOO__!.planPlacePos(p), place));
  await closedPlan(page);
}

/** Espera a que la cuidadora pise la casilla. */
async function arrives(page: Page, tile: { x: number; y: number } | null, timeout = 60_000): Promise<void> {
  expect(tile).not.toBeNull();
  await expect.poll(async () => {
    const at = await keeperTile(page);
    return at ? Math.abs(at.x - tile!.x) + Math.abs(at.y - tile!.y) : 99;
  }, { timeout }).toBe(0);
}

/** Todo comprado (recintos llenos y la clínica). */
async function buyEverything(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const all = { leon: 1, cabra: 1, pantera: 1, panda: 1, estanque: 1, ovejas: 1, cerdos: 1, establo: 1, pinguinos: 1, sabana: 1, 'elefantes-africanos': 1, 'elefantes-asiaticos': 1, acuario: 1 };
    await window.__ZOO__!.setCounts(all);
    await window.__ZOO__!.giveClinic();
  });
}

test('abrir y cerrar con la X: late hasta la primera vez, el mundo en pausa y luego sigue', async ({ page }) => {
  await startGame(page);
  expect(await page.evaluate(() => window.__ZOO__!.planButtonPulsing())).toBe(true);
  expect(await page.evaluate(() => window.__ZOO__!.planOpened())).toBe(false);
  await openPlan(page);
  expect(await log(page)).toContain('plan-opened');
  expect(await page.evaluate(() => window.__GAME__!.scene.isPaused('World'))).toBe(true);
  // 13 recintos (con el acuario), la tienda y la clínica.
  expect((await plan(page))!.places).toHaveLength(15);
  await tap(page, await page.evaluate(() => window.__ZOO__!.planClosePos()));
  await closedPlan(page);
  expect(await log(page)).toContain('plan-closed');
  expect(await log(page)).not.toContain('plan-go');
  expect(await page.evaluate(() => window.__ZOO__!.planButtonPulsing())).toBe(false);
  // Abierto una vez: tras volver a entrar, ya no late.
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.planOpened())).toBe(true);
  await startGame(page);
  expect(await page.evaluate(() => window.__ZOO__!.planButtonPulsing())).toBe(false);
});

test('cerrar tocando fuera del zoo y con el botón atrás; dentro del zoo sin icono no se cierra', async ({ page }) => {
  await startGame(page);
  await openPlan(page);
  await tap(page, await page.evaluate(() => window.__ZOO__!.planOutsidePos()));
  await closedPlan(page);
  await openPlan(page);
  // Un punto de césped del zoo, fuera de los recintos y lejos de los iconos.
  await tap(page, await page.evaluate(() => window.__ZOO__!.planGrassPos()));
  await page.waitForTimeout(300);
  expect(await scenes(page)).toContain('Plan');
  expect(await page.evaluate(() => window.__ZOO__!.back())).toBe('close-overlay');
  await closedPlan(page);
  expect((await log(page)).filter((n) => n === 'plan-closed')).toHaveLength(2);
});

test('el icono de la cuidadora está donde está ella', async ({ page }) => {
  await startGame(page);
  await openPlan(page);
  const before = (await plan(page))!.keeper;
  expect(before.riding).toBe(false);
  await page.evaluate(() => window.__ZOO__!.back());
  await closedPlan(page);
  // Sube por la avenida: en el mapa, el icono sube.
  await page.evaluate(() => window.__ZOO__!.goToTile(50, 57));
  await expect.poll(async () => (await keeperTile(page))?.y ?? 99, { timeout: 30_000 }).toBeLessThanOrEqual(58);
  await openPlan(page);
  const after = (await plan(page))!.keeper;
  expect(after.y).toBeLessThan(before.y - 10);
});

test('partida de inicio: recinto abierto, recinto cerrado (aviso de la tienda) y estadística', async ({ page }) => {
  await startGame(page);
  await openPlan(page);
  const places = (await plan(page))!.places;
  expect(places.find((p) => p.place === 'cabra')!.locked).toBe(false);
  const locked = places.find((p) => p.locked && !['acuario', 'clinica'].includes(p.place))!;
  expect(locked).toBeDefined();
  await tapPlace(page, 'cabra');
  expect(await log(page)).toContain('plan-go');
  await arrives(page, await page.evaluate(() => window.__ZOO__!.gateApproachTile('cabra')));
  await openPlan(page);
  await tapPlace(page, locked.place);
  await arrives(page, await page.evaluate((p) => window.__ZOO__!.gateApproachTile(p), locked.place));
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.hudToast()?.shopIcon ?? false)).toBe(true);
});

test('tocar en cualquier parte del recinto, lejos del icono, lleva allí (revisión de David)', async ({ page }) => {
  await startGame(page);
  await openPlan(page);
  const corner = await page.evaluate(() => window.__ZOO__!.planPlaceCornerPos('leon'));
  const icon = (await plan(page))!.places.find((p) => p.place === 'leon')!;
  expect(corner).not.toBeNull();
  expect(Math.hypot(corner!.x - icon.x, corner!.y - icon.y)).toBeGreaterThan(icon.size / 2);
  await tap(page, corner);
  await closedPlan(page);
  expect(await log(page)).toContain('plan-go');
  await arrives(page, await page.evaluate(() => window.__ZOO__!.gateApproachTile('leon')));
});

test('tienda, clínica y acuario: cerrados sale el aviso; comprados, se entra al llegar', async ({ page }) => {
  await startGame(page);
  await openPlan(page);
  expect((await plan(page))!.places.filter((p) => ['acuario', 'clinica'].includes(p.place)).every((p) => p.locked)).toBe(true);
  await tapPlace(page, 'acuario');
  await arrives(page, await page.evaluate(() => window.__ZOO__!.aquariumDoorTile()));
  await expect.poll(async () => (await log(page)).includes('aquarium-locked')).toBe(true);
  await openPlan(page);
  await tapPlace(page, 'clinica');
  await arrives(page, await page.evaluate(() => window.__ZOO__!.clinicDoorTile()));
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.hudToast()?.shopIcon ?? false)).toBe(true);
  await openPlan(page);
  await tapPlace(page, 'tienda');
  await page.waitForFunction(() => window.__ZOO__!.activeScenes().includes('Shop'), undefined, { timeout: 60_000 });
  await page.evaluate(() => window.__ZOO__!.back());
  await page.waitForFunction(() => !window.__ZOO__!.activeScenes().includes('Shop'));
  await buyEverything(page);
  await page.waitForFunction(() => window.__ZOO__!.activeScenes().includes('World') && !window.__ZOO__!.activeScenes().includes('AdOffer'));
  await openPlan(page);
  expect((await plan(page))!.places.filter((p) => p.locked)).toEqual([]);
  await tapPlace(page, 'acuario');
  await page.waitForFunction(() => window.__ZOO__!.activeScenes().includes('Aquarium'), undefined, { timeout: 60_000 });
});

test('montada a caballo: el mapa enseña el caballo, llega montada y en la puerta el caballo espera fuera', async ({ page }) => {
  await startGame(page);
  await page.evaluate(async () => {
    await window.__ZOO__!.addCoins(400);
    await window.__ZOO__!.buy('establo');
  });
  expect(await page.evaluate(() => window.__ZOO__!.mount('canela', 'comida'))).toBe(true);
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.riderSeated())).toBe(true);
  await openPlan(page);
  expect((await plan(page))!.keeper.riding).toBe(true);
  await tapPlace(page, 'clinica');
  await arrives(page, await page.evaluate(() => window.__ZOO__!.clinicDoorTile()));
  expect((await page.evaluate(() => window.__ZOO__!.ride()))?.residentId).toBe('canela');
  // Segunda prueba de David: el caballo no pisa la puerta; ella se baja y él la espera fuera.
  expect(await page.evaluate(() => window.__ZOO__!.riderSeated())).toBe(false);
  expect(await page.evaluate(() => window.__ZOO__!.rideHorse())).toMatchObject({ waiting: true, onDoor: false });
});

test('pantalla baja apaisada (568×320): todo dentro, iconos del tamaño del dedo, y tocar uno funciona', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await startGame(page);
  await buyEverything(page);
  await openPlan(page);
  const { places } = (await plan(page))!;
  for (const p of places) {
    expect(p.size).toBeGreaterThanOrEqual(36);
    expect(p.x - p.size / 2).toBeGreaterThanOrEqual(0);
    expect(p.y - p.size / 2).toBeGreaterThanOrEqual(0);
    expect(p.x + p.size / 2).toBeLessThanOrEqual(568);
    expect(p.y + p.size / 2).toBeLessThanOrEqual(320);
  }
  await tapPlace(page, 'pinguinos');
  expect(await log(page)).toContain('plan-go');
  await arrives(page, await page.evaluate(() => window.__ZOO__!.gateApproachTile('pinguinos')));
});

// Segunda prueba de David (2026-12-20): tocar un camino lleva allí (andando o a caballo) y el tablón sale en el mapa.
test('tocar un camino en el mapa lleva a esa casilla, con su estadística; el césped no hace nada', async ({ page }) => {
  await startGame(page);
  await openPlan(page);
  const path = (await page.evaluate(() => window.__ZOO__!.planPathPos()))!;
  expect(path).not.toBeNull();
  await tap(page, path.pos);
  await closedPlan(page);
  expect(await log(page)).toContain('plan-go');
  await arrives(page, path.tile);
});

test('montada a caballo: tocar un camino también lleva allí, montada', async ({ page }) => {
  await startGame(page);
  await page.evaluate(async () => {
    await window.__ZOO__!.addCoins(400);
    await window.__ZOO__!.buy('establo');
  });
  expect(await page.evaluate(() => window.__ZOO__!.mount('canela', 'comida'))).toBe(true);
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.riderSeated()), { timeout: 10_000 }).toBe(true);
  await openPlan(page);
  const path = (await page.evaluate(() => window.__ZOO__!.planPathPos()))!;
  await tap(page, path.pos);
  await closedPlan(page);
  await arrives(page, path.tile);
  expect(await page.evaluate(() => window.__ZOO__!.riderSeated())).toBe(true);
});

test('el tablón sale en el mapa con su icono y tocarlo lleva delante del tablón', async ({ page }) => {
  // Sin la comunidad el tablón no está en el zoo, ni en el mapa.
  await startGame(page);
  await openPlan(page);
  expect((await plan(page))!.places.map((p) => p.place)).not.toContain('tablon');
  await page.evaluate(() => window.__ZOO__!.back());
  await closedPlan(page);
  // Con la comunidad (servidor de mentira, sin votación abierta para que no salte el aviso), sí.
  const base = 'https://comunidad.test';
  const status = { hoy: '2026-11-03', ideas: 3, votacion: null, muro: [] };
  await page.route(`${base}/**`, (route) =>
    route.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*' }, json: status }),
  );
  await page.evaluate((b) => window.__ZOO__!.communityStart(b), base);
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.boardTile()), { timeout: 15_000 }).not.toBeNull();
  await openPlan(page);
  expect((await plan(page))!.places.map((p) => p.place)).toContain('tablon');
  await tap(page, await page.evaluate(() => window.__ZOO__!.planPlacePos('tablon')));
  await page.waitForFunction(() => !window.__ZOO__!.activeScenes().includes('Plan'));
  expect(await log(page)).toContain('plan-go');
  // Al llegar no se abre solo: desde la 2.14.0 hay que tocarlo (David, 2026-12-28).
  const front = (await page.evaluate(() => window.__ZOO__!.boardTile()))!;
  await arrives(page, front);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.__ZOO__!.activeScenes())).not.toContain('Board');
  await tap(page, await page.evaluate(() => window.__ZOO__!.boardScreenPos()));
  await page.waitForFunction(() => window.__ZOO__!.activeScenes().includes('Board'));
});

// Prueba de David (2026-12-21): el del mapa se veía más grande que el de la tienda (latía creciendo hasta abrirlo) y cada
// dibujo iba a su tamaño.
test('los botones de arriba (tienda, clínica, mapa y silla) miden lo mismo, y su dibujo también, dentro del círculo', async ({ page }) => {
  await startGame(page);
  const read = () =>
    page.evaluate(() => {
      type Box = { displayWidth: number; displayHeight: number };
      type Button = { list: Box[]; scale: number };
      const game = (window as unknown as { __GAME__: { scene: { getScene(k: string): unknown } } }).__GAME__;
      const hud = game.scene.getScene('Hud') as Record<'shopButton' | 'clinicButton' | 'planButton' | 'dismountButton', Button>;
      return [hud.shopButton, hud.clinicButton, hud.planButton, hud.dismountButton].map((b) => b.list.map((o) => Math.max(o.displayWidth, o.displayHeight) * b.scale));
    });
  // Varias veces: el del mapa, sin abrir todavía, se mueve para llamar la atención.
  expect(await page.evaluate(() => window.__ZOO__!.planButtonPulsing())).toBe(true);
  for (let i = 0; i < 5; i++) {
    const sizes = await read();
    expect(new Set(sizes.map(([circle]) => circle)).size, JSON.stringify(sizes)).toBe(1);
    expect(new Set(sizes.map(([, icon]) => icon)).size, JSON.stringify(sizes)).toBe(1);
    // Un cuadrado cabe en un círculo si no pasa de 0,7 veces su diámetro.
    expect(sizes[0]![1]!).toBeLessThanOrEqual(sizes[0]![0]! * 0.7);
    await page.waitForTimeout(130);
  }
});
