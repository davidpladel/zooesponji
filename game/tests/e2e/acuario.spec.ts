import { expect, test, type Page } from '@playwright/test';

// Bloque 1 de la 2.13.0: el acuario con delfines (spec 2026-12-19). Una prueba por caso de la spec.
test.setTimeout(180_000);

const watched = new WeakSet<Page>();

async function startGame(page: Page): Promise<void> {
  // Un error del juego sale en la consola de la prueba (si no, solo se ve la pantalla «¡Ups!»).
  if (!watched.has(page)) {
    watched.add(page);
    page.on('pageerror', (e) => console.log('ERROR DEL JUEGO:', e.message, e.stack));
  }
  await page.goto('/?mapa=antes&sin-tutorial');
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  const box = (await page.locator('canvas').first().boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.62);
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('World'));
}

const scenes = (page: Page) => page.evaluate(() => window.__ZOO__!.activeScenes());
const log = (page: Page) => page.evaluate(() => window.__ZOO__!.busLog());
const coins = (page: Page) => page.evaluate(() => Number(window.__ZOO__!.hudCoinsText()));

async function tap(page: Page, pos: { x: number; y: number } | null): Promise<void> {
  expect(pos).not.toBeNull();
  const box = (await page.locator('canvas').first().boundingBox())!;
  await page.mouse.click(box.x + pos!.x, box.y + pos!.y);
}

/** Arrastra con el ratón de `from` a `to` en pasos, como un dedo. */
async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }, steps = 12): Promise<void> {
  const box = (await page.locator('canvas').first().boundingBox())!;
  await page.mouse.move(box.x + from.x, box.y + from.y);
  await page.mouse.down();
  for (let i = 1; i <= steps; i++) await page.mouse.move(box.x + from.x + ((to.x - from.x) * i) / steps, box.y + from.y + ((to.y - from.y) * i) / steps);
  await page.mouse.up();
}

async function buyAquarium(page: Page, extra = 0): Promise<void> {
  await page.evaluate(async (n) => {
    await window.__ZOO__!.addCoins(2000 + 250 * n);
    await window.__ZOO__!.buy('acuario');
    for (let i = 0; i < n; i++) await window.__ZOO__!.buy('extra-acuario');
  }, extra);
}

async function walkIn(page: Page): Promise<void> {
  const door = (await page.evaluate(() => window.__ZOO__!.aquariumDoorTile()))!;
  await page.evaluate(([x, y]) => window.__ZOO__!.goToTile(x, y), [door.x, door.y] as const);
  await page.waitForFunction(() => window.__ZOO__!.activeScenes().includes('Aquarium'), undefined, { timeout: 90_000 });
}

async function openTank(page: Page): Promise<void> {
  await page.waitForTimeout(600);
  await tap(page, await page.evaluate(() => window.__ZOO__!.aquariumGlassPos()));
  await page.waitForFunction(() => window.__ZOO__!.activeScenes().includes('Tank'), undefined, { timeout: 30_000 });
  await page.waitForTimeout(500);
}

test('cerrado: pisar la puerta sin tenerlo avisa (sin entrar) y no se puede comprar sin monedas', async ({ page }) => {
  await startGame(page);
  expect(await page.evaluate(() => window.__ZOO__!.aquariumLocked())).toBe(true);
  expect(await page.evaluate(() => window.__ZOO__!.buy('acuario'))).toBe(false);
  const door = (await page.evaluate(() => window.__ZOO__!.aquariumDoorTile()))!;
  await page.evaluate(([x, y]) => window.__ZOO__!.goToTile(x, y), [door.x, door.y] as const);
  await expect.poll(() => log(page), { timeout: 90_000 }).toContain('aquarium-locked');
  expect(await scenes(page)).not.toContain('Aquarium');
});

test('comprado: se entra andando, el cristal abre la pecera y atrás vuelve paso a paso al zoo', async ({ page }) => {
  await startGame(page);
  await buyAquarium(page);
  expect(await page.evaluate(() => window.__ZOO__!.counts().acuario)).toBe(1);
  // Las 10 del principio: el acuario se llevó justo las 2000 que se le dieron.
  expect(await coins(page)).toBe(10);
  expect(await page.evaluate(() => window.__ZOO__!.aquariumLocked())).toBe(false);
  await walkIn(page);
  expect(await log(page)).toContain('aquarium-opened');
  await openTank(page);
  expect(await log(page)).toContain('tank-opened');
  expect(await page.evaluate(() => window.__ZOO__!.tankDolphins())).toEqual(['burbuja']);
  // Atrás cierra la pecera y se queda en el acuario; otra vez, sale al zoo delante de la puerta.
  await page.evaluate(() => window.__ZOO__!.back());
  await page.waitForFunction(() => !window.__ZOO__!.activeScenes().includes('Tank'));
  expect(await scenes(page)).toContain('Aquarium');
  expect(await log(page)).toContain('tank-closed');
  await page.waitForTimeout(400);
  await page.evaluate(() => window.__ZOO__!.back());
  await page.waitForFunction(() => !window.__ZOO__!.activeScenes().includes('Aquarium'));
  await page.waitForFunction(() => window.__ZOO__!.activeScenes().includes('World'));
  // Sale delante de la puerta (de 2 casillas), mirando hacia abajo, como de la clínica.
  const door = (await page.evaluate(() => window.__ZOO__!.aquariumDoorTile()))!;
  const out = (await page.evaluate(() => window.__ZOO__!.keeperTile()))!;
  expect(out.y).toBe(door.y + 1);
  expect([door.x, door.x + 1]).toContain(out.x);
  expect(await log(page)).toContain('aquarium-closed');
});

test('con la X: se cierra la pecera y luego, por la puerta de dentro, el acuario', async ({ page }) => {
  await startGame(page);
  await buyAquarium(page);
  await walkIn(page);
  await openTank(page);
  await tap(page, await page.evaluate(() => window.__ZOO__!.tankClosePos()));
  await page.waitForFunction(() => !window.__ZOO__!.activeScenes().includes('Tank'));
  await page.waitForTimeout(400);
  await tap(page, await page.evaluate(() => window.__ZOO__!.aquariumDoorPos()));
  await page.waitForFunction(() => window.__ZOO__!.activeScenes().includes('World') && !window.__ZOO__!.activeScenes().includes('Aquarium'), undefined, { timeout: 30_000 });
});

test('pescado: en el agua un delfín lo atrapa y da 12; fuera del agua vuelve a la bandeja sin monedas', async ({ page }) => {
  await startGame(page);
  await buyAquarium(page);
  await walkIn(page);
  await openTank(page);
  const start = await coins(page);
  // Fuera del agua (por encima de la superficie): vuelve, sin monedas.
  const fish = (await page.evaluate(() => window.__ZOO__!.tankToyPos('pescado')))!;
  const air = (await page.evaluate(() => window.__ZOO__!.tankAirPos()))!;
  await drag(page, fish, air);
  await page.waitForTimeout(800);
  expect(await coins(page)).toBe(start);
  expect(await page.evaluate(() => window.__ZOO__!.tankToysInWater())).toEqual([]);
  // En el agua: un delfín va, lo atrapa y da sus monedas.
  const water = (await page.evaluate(() => window.__ZOO__!.tankWaterPos()))!;
  await drag(page, fish, water);
  await expect.poll(() => log(page), { timeout: 20_000 }).toContain('dolphin-ate');
  await expect.poll(() => coins(page), { timeout: 10_000 }).toBe(start + 12);
});

// Revisión de la 2.13.0: tocar el agua (un delfín se acerca) lleva su estadística, `acuario | agua-toca`.
test('tocar el agua de la pecera: un delfín se acerca y sale su aviso para las estadísticas', async ({ page }) => {
  await startGame(page);
  await buyAquarium(page);
  await walkIn(page);
  await openTank(page);
  expect(await log(page)).not.toContain('tank-water-tapped');
  await tap(page, await page.evaluate(() => window.__ZOO__!.tankWaterPos()));
  await expect.poll(() => log(page)).toContain('tank-water-tapped');
});

test('pescado soltado justo encima de un delfín: se lo come y el pescado vuelve a la bandeja para dar otro', async ({ page }) => {
  await startGame(page);
  await buyAquarium(page);
  await walkIn(page);
  await openTank(page);
  const start = await coins(page);
  const box = (await page.locator('canvas').first().boundingBox())!;
  const fish = (await page.evaluate(() => window.__ZOO__!.tankToyPos('pescado')))!;
  const water = (await page.evaluate(() => window.__ZOO__!.tankWaterPos()))!;
  // Se arrastra hacia el agua y se suelta justo encima del delfín (donde está en ese momento).
  await page.mouse.move(box.x + fish.x, box.y + fish.y);
  await page.mouse.down();
  for (let i = 1; i <= 6; i++) await page.mouse.move(box.x + fish.x + ((water.x - fish.x) * i) / 6, box.y + fish.y + ((water.y - fish.y) * i) / 6);
  const d = (await page.evaluate(() => window.__ZOO__!.tankDolphinPos('burbuja')))!;
  await page.mouse.move(box.x + d.x, box.y + d.y);
  await page.mouse.up();
  await expect.poll(() => coins(page), { timeout: 10_000 }).toBe(start + 12);
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.tankToyOnTray('pescado')), { timeout: 5000 }).toBe(true);
  // Y se puede dar otro.
  await drag(page, fish, water);
  await expect.poll(() => coins(page), { timeout: 20_000 }).toBe(start + 24);
});

test('pelota y aro: un delfín juega con cada uno (sin monedas) y vuelven a la bandeja', async ({ page }) => {
  await startGame(page);
  await buyAquarium(page);
  await walkIn(page);
  await openTank(page);
  const start = await coins(page);
  const water = (await page.evaluate(() => window.__ZOO__!.tankWaterPos()))!;
  for (const toy of ['pelota', 'aro'] as const) {
    const from = (await page.evaluate((t) => window.__ZOO__!.tankToyPos(t), toy))!;
    await drag(page, from, water);
    await expect.poll(() => page.evaluate(() => window.__ZOO__!.tankToysInWater()), { timeout: 3000 }).toContain(toy);
    await expect.poll(() => page.evaluate(() => window.__ZOO__!.tankToysInWater()), { timeout: 20_000 }).not.toContain(toy);
  }
  expect((await log(page)).filter((e) => e === 'dolphin-played')).toHaveLength(2);
  expect(await coins(page)).toBe(start);
});

test('con los 3 extra comprados se ven los 4 delfines en la pecera', async ({ page }) => {
  await startGame(page);
  await buyAquarium(page, 3);
  expect(await page.evaluate(() => window.__ZOO__!.counts().acuario)).toBe(4);
  expect(await page.evaluate(() => window.__ZOO__!.buy('extra-acuario'))).toBe(false);
  await walkIn(page);
  await openTank(page);
  expect(await page.evaluate(() => window.__ZOO__!.tankDolphins())).toEqual(['burbuja', 'ola', 'perla', 'salpicon']);
  // Con el dibujo de más detalle, todos igual de altos y ampliados un número entero de veces.
  const art = (await page.evaluate(() => window.__ZOO__!.tankDolphinArt()))!;
  if (await artHas(page, 'acuario', 'delfin-grande')) {
    expect(art.map((a) => a.key)).toEqual(['acuario-delfin-grande', 'acuario-delfin-ola-grande', 'acuario-delfin-perla-grande', 'acuario-delfin-salpicon-grande']);
  }
  expect(new Set(art.map((a) => a.height)).size).toBe(1);
  for (const a of art) expect(Number.isInteger(a.scale)).toBe(true);
});

test('pantalla baja apaisada (568x320): el cristal y la pecera caben y se juega', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await startGame(page);
  await buyAquarium(page);
  await walkIn(page);
  await openTank(page);
  for (const toy of ['pescado', 'pelota', 'aro'] as const) {
    const p = (await page.evaluate((t) => window.__ZOO__!.tankToyPos(t), toy))!;
    expect(p.x).toBeGreaterThan(0);
    expect(p.x).toBeLessThan(568);
    expect(p.y).toBeLessThan(320);
  }
  const close = (await page.evaluate(() => window.__ZOO__!.tankClosePos()))!;
  expect(close.x).toBeLessThan(568);
  expect(close.y).toBeGreaterThan(0);
  const start = await coins(page);
  const fish = (await page.evaluate(() => window.__ZOO__!.tankToyPos('pescado')))!;
  await drag(page, fish, (await page.evaluate(() => window.__ZOO__!.tankWaterPos()))!);
  await expect.poll(() => coins(page), { timeout: 20_000 }).toBe(start + 12);
});

test('libro: capítulo del acuario con sus 4 páginas, bloqueadas hasta comprar cada delfín', async ({ page }) => {
  await startGame(page);
  const before = await page.evaluate(() => window.__ZOO__!.bookPageState('burbuja'));
  expect(before).toBe('locked');
  await buyAquarium(page);
  expect(await page.evaluate(() => window.__ZOO__!.bookPageState('burbuja'))).toBe('unlocked');
  expect(await page.evaluate(() => window.__ZOO__!.bookPageState('salpicon'))).toBe('locked');
});

test('partida de la 2.12.0 (sin acuario guardado): carga sin él y con el edificio cerrado', async ({ page }) => {
  await startGame(page);
  await page.evaluate(() => window.__ZOO__!.addCoins(321));
  // El guardado, como lo dejaba la 2.12.0: sin `acuario` en los recintos.
  const edited = await page.evaluate(() => {
    const key = 'zooesponji_v3_save';
    const data = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (!data?.state?.counts) return false;
    delete data.state.counts.acuario;
    delete data.stamp; // la 2.12.0 no llevaba sello
    localStorage.setItem(key, JSON.stringify(data));
    return true;
  });
  expect(edited).toBe(true);
  await startGame(page);
  expect(await page.evaluate(() => window.__ZOO__!.counts().acuario)).toBe(0);
  expect(await coins(page)).toBe(331);
  expect(await page.evaluate(() => window.__ZOO__!.aquariumLocked())).toBe(true);
});

/** ¿Tiene el arte importado esta pieza? (en GitHub no hay arte: las pruebas de dibujos se saltan) */
const artHas = (page: Page, section: string, piece: string) =>
  page.evaluate(
    async ([s, p]) => {
      try {
        const m = (await (await fetch('/art/manifest.json')).json()) as Record<string, Record<string, unknown> | undefined>;
        return Boolean(m[s]?.[p]);
      } catch {
        return false;
      }
    },
    [section, piece] as const,
  );

// Revisión de David (fase B): la sala con visitantes del juego que rotan y reaccionan, y los delfines del cristal.
test('la sala: de 1 a 3 visitantes que cambian con el tiempo y saltan con carita cuando salta un delfín del cristal', async ({ page }) => {
  await startGame(page);
  await buyAquarium(page);
  await walkIn(page);
  // Con un delfín, uno en el cristal, con su dibujo (o el emoji sin arte).
  const withArt = await artHas(page, 'acuario', 'delfin');
  expect(await page.evaluate(() => window.__ZOO__!.aquariumGlassDolphins())).toEqual([withArt ? 'acuario-delfin' : null]);
  const visitors = () => page.evaluate(() => window.__ZOO__!.aquariumVisitors());
  const first = (await visitors())!;
  expect(first.length).toBeGreaterThanOrEqual(1);
  expect(first.length).toBeLessThanOrEqual(3);
  // Con el tiempo cambian: cada vez de 1 a 3 y alguna vez distintos de los primeros.
  const seen = new Set<string>([JSON.stringify(first)]);
  for (let i = 0; i < 6; i++) {
    await page.evaluate(() => window.__ZOO__!.aquariumAdvanceRoom(20_000));
    const now = (await visitors())!;
    expect(now.length).toBeGreaterThanOrEqual(1);
    expect(now.length).toBeLessThanOrEqual(3);
    seen.add(JSON.stringify(now));
  }
  expect(seen.size).toBeGreaterThan(1);
  // Salta un delfín del cristal: los que están mirando saltan con su carita (los que andan, no).
  await expect.poll(async () => (await visitors())!.some((v) => v.phase === 'mira'), { timeout: 30_000 }).toBe(true);
  const before = await page.evaluate(() => window.__ZOO__!.aquariumReactions());
  expect(await page.evaluate(() => window.__ZOO__!.aquariumGlassJump())).toBe(true);
  expect(await page.evaluate(() => window.__ZOO__!.aquariumReactions())).toBe(before + 1);
  // Y el cristal sigue abriendo la pecera.
  await openTank(page);
});

// Segunda prueba de David (2026-12-20): los visitantes entran por la puerta, pasean hasta el cristal, miran y salen.
test('la sala: los visitantes entran por la puerta, se paran a mirar y salen; siempre hay alguno dentro', async ({ page }) => {
  test.setTimeout(240_000);
  await startGame(page);
  await buyAquarium(page);
  await walkIn(page);
  const visitors = async () => (await page.evaluate(() => window.__ZOO__!.aquariumVisitors()))! as { id: number; phase: string }[];
  const phases = new Map<number, string[]>();
  for (let i = 0; i < 40; i++) {
    if (i % 4 === 0) await page.evaluate(() => window.__ZOO__!.aquariumAdvanceRoom(20_000));
    await page.waitForTimeout(700);
    const now = await visitors();
    expect(now.filter((v) => v.phase !== 'sale').length).toBeGreaterThanOrEqual(1);
    expect(now.length).toBeLessThanOrEqual(3);
    for (const v of now) {
      const seen = phases.get(v.id) ?? [];
      if (seen[seen.length - 1] !== v.phase) seen.push(v.phase);
      phases.set(v.id, seen);
    }
  }
  const all = [...phases.values()];
  // Alguno ha entrado andando y se ha parado a mirar, y alguno se ha ido.
  expect(all.some((p) => p[0] === 'entra' && p.includes('mira'))).toBe(true);
  expect(all.some((p) => p.includes('sale'))).toBe(true);
  const gone = [...phases.keys()].filter((id) => phases.get(id)!.includes('sale'));
  const last = (await visitors()).map((v) => v.id);
  expect(gone.some((id) => !last.includes(id))).toBe(true);
});

// Segunda prueba de David (2026-12-20): con el fondo de David volvió a faltar el agua animada.
test('el agua se mueve: luz, brillos, burbujas y algas en la pecera y, más suave, en el cristal de la sala', async ({ page }) => {
  await startGame(page);
  await buyAquarium(page);
  await walkIn(page);
  expect(await page.evaluate(() => window.__ZOO__!.aquariumGlassAnimations())).toBeGreaterThanOrEqual(5);
  // Con el dibujo de David, los corales y las algas se mecen (el fotograma cambia), en la sala y en la pecera.
  const withPlants = await artHas(page, 'acuario', 'pecera-viva');
  const plants = (scene: string) =>
    page.evaluate((k) => {
      type Obj = { texture?: { key: string }; frame?: { name: string | number } };
      const game = (window as unknown as { __GAME__: { scene: { getScene(s: string): { children: { list: Obj[] } } } } }).__GAME__;
      const o = game.scene.getScene(k).children.list.find((c) => c.texture?.key === 'acuario-pecera-viva');
      return o ? String(o.frame!.name) : null;
    }, scene);
  const sways = async (scene: string) => {
    const first = await plants(scene);
    expect(first).not.toBeNull();
    await expect.poll(() => plants(scene), { timeout: 5_000 }).not.toBe(first);
  };
  if (withPlants) await sways('Aquarium');
  await openTank(page);
  if (withPlants) await sways('Tank');
  expect(await page.evaluate(() => window.__ZOO__!.tankWaterAnimations())).toBeGreaterThanOrEqual(15);
});

test('el cristal: con los 4 delfines comprados se ven los 4, de lado con su dibujo, también en pantalla baja', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await startGame(page);
  await buyAquarium(page, 3);
  await walkIn(page);
  const looks = ['acuario-delfin', 'acuario-delfin-ola', 'acuario-delfin-perla', 'acuario-delfin-salpicon'];
  const withArt = await artHas(page, 'acuario', 'delfin');
  expect(await page.evaluate(() => window.__ZOO__!.aquariumGlassDolphins())).toEqual(withArt ? looks : [null, null, null, null]);
  const v = (await page.evaluate(() => window.__ZOO__!.aquariumVisitors()))!;
  expect(v.length).toBeGreaterThanOrEqual(1);
});
