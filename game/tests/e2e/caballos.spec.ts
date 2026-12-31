import { expect, test, type Page } from '@playwright/test';

// Bloque 2 de la 2.13.0: montar a caballo (spec 2026-12-19). Una prueba por caso de la spec.
test.setTimeout(180_000);

const watched = new WeakSet<Page>();

async function startGame(page: Page): Promise<void> {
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
const ride = (page: Page) => page.evaluate(() => window.__ZOO__!.ride());
const stable = (page: Page) => page.evaluate(() => window.__ZOO__!.horsesInStable());
const seated = (page: Page) => page.evaluate(() => window.__ZOO__!.riderSeated());
/** El caballo de la montura: dónde está, si la espera y si pisa un recinto o la puerta de un edificio. */
const horse = (page: Page) => page.evaluate(() => window.__ZOO__!.rideHorse());

async function tap(page: Page, pos: { x: number; y: number } | null): Promise<void> {
  expect(pos).not.toBeNull();
  const box = (await page.locator('canvas').first().boundingBox())!;
  await page.mouse.click(box.x + pos!.x, box.y + pos!.y);
}

/** El establo con `extra` caballos más (y las gallinas de por medio). */
async function buyStable(page: Page, extra = 0): Promise<void> {
  await page.evaluate(async (n) => {
    await window.__ZOO__!.addCoins(400 + 60 * 8);
    await window.__ZOO__!.buy('establo');
    for (let i = 0; i < n; i++) await window.__ZOO__!.buy('extra-establo');
  }, extra);
}

test('montada: va más deprisa, el caballo sale del establo y a los 10 minutos la devuelve', async ({ page }) => {
  await startGame(page);
  await buyStable(page);
  const walking = await page.evaluate(() => window.__ZOO__!.keeperSpeed());
  expect(await stable(page)).toContain('canela');
  expect(await page.evaluate(() => window.__ZOO__!.mount('canela', 'comida'))).toBe(true);
  expect((await ride(page))?.residentId).toBe('canela');
  expect(await log(page)).toContain('ride-started');
  expect(await stable(page)).not.toContain('canela');
  expect(await page.evaluate(() => window.__ZOO__!.keeperSpeed())).toBeCloseTo(walking * 1.6, 5);
  // Reloj falso: pasan los 10 minutos.
  await page.evaluate(() => window.__ZOO__!.advanceRide(600_000));
  await expect.poll(() => ride(page), { timeout: 90_000 }).toBeNull();
  expect(await log(page)).toContain('ride-ended');
  await expect.poll(() => stable(page)).toContain('canela');
  expect(await page.evaluate(() => window.__ZOO__!.keeperSpeed())).toBe(walking);
});

/** Abre la comida de un animal (la cuidadora va andando hasta él). */
async function openFeed(page: Page, residentId: string): Promise<void> {
  await page.evaluate((id) => window.__ZOO__!.feedResident(id), residentId);
  await page.waitForFunction(() => window.__ZOO__!.activeScenes().includes('Feed'), undefined, { timeout: 90_000 });
  await page.waitForTimeout(400);
}

async function closeFeed(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.__ZOO__!.activeScenes().includes('Feed'));
  await page.waitForTimeout(300);
}

test('silla en la comida: solo en los caballos, la mano la primera vez y no la segunda; tocarla sube a ese caballo', async ({ page }) => {
  await startGame(page);
  await buyStable(page, 1);
  // Pepa es una gallina: sin silla.
  await openFeed(page, 'pepa');
  expect(await page.evaluate(() => window.__ZOO__!.feedSaddlePos())).toBeNull();
  await closeFeed(page);
  await openFeed(page, 'canela');
  expect(await page.evaluate(() => window.__ZOO__!.feedSaddlePos())).not.toBeNull();
  await expect.poll(() => log(page)).toContain('saddle-hint');
  expect(await page.evaluate(() => window.__ZOO__!.feedSaddleHint())).toBe(true);
  await closeFeed(page);
  await openFeed(page, 'canela');
  expect(await page.evaluate(() => window.__ZOO__!.feedSaddleHint())).toBe(false);
  expect((await log(page)).filter((e) => e === 'saddle-hint')).toHaveLength(1);
  await tap(page, await page.evaluate(() => window.__ZOO__!.feedSaddlePos()));
  await expect.poll(() => scenes(page)).not.toContain('Feed');
  await expect.poll(() => ride(page)).toMatchObject({ residentId: 'canela', via: 'comida' });
});

test('sin el establo no hay silla en la valla; con él, tocarla sube al caballo más cercano', async ({ page }) => {
  await startGame(page);
  expect(await page.evaluate(() => window.__ZOO__!.fenceSaddlePos())).toBeNull();
  await buyStable(page, 2);
  const tile = (await page.evaluate(() => window.__ZOO__!.fenceSaddleTile()))!;
  expect(tile).not.toBeNull();
  // Segunda prueba de David (2026-12-20): la silla, sobre un tronco dentro del establo, cerca de la entrada y sin
  // tapar la puerta (por donde entran los visitantes).
  expect(await page.evaluate(([x, y]) => window.__ZOO__!.tileInPen('establo', x, y), [tile.x, tile.y] as const)).toBe(true);
  const door = (await page.evaluate(() => window.__ZOO__!.gateApproachTile('establo')))!;
  expect(Math.abs(tile.x - door.x) + Math.abs(tile.y - door.y)).toBeLessThanOrEqual(6);
  // Dos casillas más adentro que la primera fila (David, 2026-12-21): pegada a la valla, la silla la pisaba.
  expect(Math.max(Math.abs(tile.x - door.x), Math.abs(tile.y - door.y))).toBe(4);
  expect(tile.x === door.x || tile.x === door.x + 1 || tile.y === door.y || tile.y === door.y + 1).toBe(false);
  // Se mira la silla de cerca y se toca.
  await page.evaluate(([x, y]) => window.__ZOO__!.lookAtTile(x, y), [tile.x, tile.y] as const);
  await page.waitForTimeout(300);
  await tap(page, await page.evaluate(() => window.__ZOO__!.fenceSaddlePos()));
  await expect.poll(() => ride(page), { timeout: 90_000 }).toMatchObject({ via: 'valla' });
  expect(['canela', 'lucero']).toContain((await ride(page))!.residentId);
});

test('el botón de la silla baja: el caballo vuelve al establo; subirse a otro ya montada cambia de caballo', async ({ page }) => {
  await startGame(page);
  await buyStable(page, 2);
  expect(await page.evaluate(() => window.__ZOO__!.dismountButtonPos())).toBeNull();
  expect(await page.evaluate(() => window.__ZOO__!.mount('canela', 'comida'))).toBe(true);
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.dismountButtonPos())).not.toBeNull();
  await expect.poll(() => seated(page)).toBe(true);
  // Montada, la comida de otro caballo: su silla cambia de caballo.
  await openFeed(page, 'lucero');
  await tap(page, await page.evaluate(() => window.__ZOO__!.feedSaddlePos()));
  await expect.poll(() => ride(page)).toMatchObject({ residentId: 'lucero' });
  expect(await log(page)).toContain('ride-ended');
  await expect.poll(() => stable(page)).toContain('canela');
  await page.waitForTimeout(800);
  await tap(page, await page.evaluate(() => window.__ZOO__!.dismountButtonPos()));
  await expect.poll(() => ride(page), { timeout: 90_000 }).toBeNull();
  await expect.poll(() => stable(page)).toContain('lucero');
  expect(await page.evaluate(() => window.__ZOO__!.dismountButtonPos())).toBeNull();
});


/** Montada, va andando hasta la puerta de `door`, entra en `scene`, sale con atrás y vuelve a subir. */
async function visitMounted(page: Page, door: { x: number; y: number }, scene: string): Promise<void> {
  await page.evaluate(([x, y]) => window.__ZOO__!.goToTile(x, y), [door.x, door.y] as const);
  await page.waitForFunction((s) => window.__ZOO__!.activeScenes().includes(s), scene, { timeout: 120_000 });
  // Dentro, el caballo la espera fuera y ella está de pie; el tiempo sigue contando.
  expect(await ride(page)).not.toBeNull();
  expect(await seated(page)).toBe(false);
  // El caballo se queda fuera, no en la puerta del edificio.
  expect((await horse(page))?.onDoor).toBe(false);
  await page.waitForTimeout(600);
  await page.evaluate(() => window.__ZOO__!.back());
  await page.waitForFunction((s) => !window.__ZOO__!.activeScenes().includes(s) && window.__ZOO__!.activeScenes().includes('World'), scene);
  await expect.poll(() => seated(page)).toBe(true);
  expect(await ride(page)).not.toBeNull();
}

test('montada entra en la tienda, la clínica y el acuario, y al salir vuelve a subir', async ({ page }) => {
  test.setTimeout(420_000);
  await startGame(page);
  await buyStable(page);
  await page.evaluate(async () => {
    await window.__ZOO__!.addCoins(2600);
    await window.__ZOO__!.buy('clinic');
    await window.__ZOO__!.buy('acuario');
  });
  expect(await page.evaluate(() => window.__ZOO__!.mount('canela', 'comida'))).toBe(true);
  await expect.poll(() => seated(page)).toBe(true);
  await visitMounted(page, (await page.evaluate(() => window.__ZOO__!.shopDoorTile()))!, 'Shop');
  await visitMounted(page, (await page.evaluate(() => window.__ZOO__!.clinicDoorTile()))!, 'Clinic');
  await visitMounted(page, (await page.evaluate(() => window.__ZOO__!.aquariumDoorTile()))!, 'Aquarium');
});

/** Segunda prueba de David (2026-12-20): el caballo, como Luna, no entra en los recintos; la espera en la puerta. */
test('montada entra en un recinto: se baja en la puerta, el caballo espera fuera y al salir vuelve a subir', async ({ page }) => {
  await startGame(page);
  await buyStable(page);
  expect(await page.evaluate(() => window.__ZOO__!.mount('canela', 'comida'))).toBe(true);
  await expect.poll(() => seated(page)).toBe(true);
  await openFeed(page, 'bills');
  expect(await page.evaluate(() => window.__ZOO__!.keeperInPen('leon'))).toBe(true);
  expect(await seated(page)).toBe(false);
  expect((await horse(page))?.waiting).toBe(true);
  expect((await horse(page))?.inPen).toBe(false);
  await closeFeed(page);
  // Dentro sigue a pie: el caballo no entra a buscarla.
  await page.waitForTimeout(800);
  expect(await seated(page)).toBe(false);
  expect((await horse(page))?.inPen).toBe(false);
  // En el mapa sale a pie (el caballo se queda en la puerta).
  await page.evaluate(() => window.__ZOO__!.openPlan());
  await page.waitForFunction(() => window.__ZOO__!.activeScenes().includes('Plan'));
  expect((await page.evaluate(() => window.__ZOO__!.plan()))!.keeper.riding).toBe(false);
  await page.evaluate(() => window.__ZOO__!.back());
  await page.waitForFunction(() => !window.__ZOO__!.activeScenes().includes('Plan'));
  // Sale por la puerta: vuelve a subir.
  const out = (await page.evaluate(() => window.__ZOO__!.gateApproachTile('leon')))!;
  await page.evaluate(([x, y]) => window.__ZOO__!.goToTile(x, y), [out.x, out.y] as const);
  await expect.poll(() => seated(page), { timeout: 30_000 }).toBe(true);
  expect((await ride(page))?.residentId).toBe('canela');
});

test('se acaba el tiempo con ella dentro de un recinto: el caballo vuelve solo al establo y ella sigue a pie', async ({ page }) => {
  await startGame(page);
  await buyStable(page);
  expect(await page.evaluate(() => window.__ZOO__!.mount('canela', 'comida'))).toBe(true);
  await expect.poll(() => seated(page)).toBe(true);
  await openFeed(page, 'bills');
  await closeFeed(page);
  await page.evaluate(() => window.__ZOO__!.advanceRide(600_000));
  await expect.poll(() => ride(page), { timeout: 30_000 }).toBeNull();
  expect(await log(page)).toContain('ride-ended');
  expect(await page.evaluate(() => window.__ZOO__!.keeperInPen('leon'))).toBe(true);
  expect(await page.evaluate(() => window.__ZOO__!.keeperVisible())).toBe(true);
  await expect.poll(() => stable(page), { timeout: 60_000 }).toContain('canela');
});

test('el reloj sigue con la tienda abierta: al salir, el caballo la lleva al establo', async ({ page }) => {
  await startGame(page);
  await buyStable(page);
  expect(await page.evaluate(() => window.__ZOO__!.mount('canela', 'comida'))).toBe(true);
  const door = (await page.evaluate(() => window.__ZOO__!.shopDoorTile()))!;
  await page.evaluate(([x, y]) => window.__ZOO__!.goToTile(x, y), [door.x, door.y] as const);
  await page.waitForFunction(() => window.__ZOO__!.activeScenes().includes('Shop'), undefined, { timeout: 120_000 });
  const before = (await ride(page))!.elapsedMs;
  await page.waitForTimeout(1500);
  expect((await ride(page))!.elapsedMs).toBeGreaterThan(before + 1000);
  await page.evaluate(() => window.__ZOO__!.advanceRide(600_000));
  await page.evaluate(() => window.__ZOO__!.back());
  await expect.poll(() => ride(page), { timeout: 120_000 }).toBeNull();
  expect(await log(page)).toContain('ride-ended');
  await expect.poll(() => stable(page)).toContain('canela');
});

test('cerrar el juego montada: la próxima vez empieza andando y el caballo está en su establo', async ({ page }) => {
  await startGame(page);
  await buyStable(page);
  expect(await page.evaluate(() => window.__ZOO__!.mount('canela', 'comida'))).toBe(true);
  await page.waitForTimeout(1000);
  await startGame(page);
  expect(await ride(page)).toBeNull();
  expect(await stable(page)).toContain('canela');
});

test('los visitantes entran en el establo y montan un caballo, con caritas, y se bajan', async ({ page }) => {
  await startGame(page);
  test.skip(!(await page.evaluate(() => window.__ZOO__!.artMode())), 'Sin los dibujos importados (GitHub) los visitantes no montan');
  await buyStable(page);
  expect(await page.evaluate(() => window.__ZOO__!.sendVisitorInside('establo'))).toBe(true);
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.visitorRideHorses()), { timeout: 60_000 }).toContain('canela');
  // Mientras monta, el caballo no está suelto en el establo; al acabar, vuelve.
  expect(await page.evaluate(() => window.__ZOO__!.visitorRidesNow())).toBe(1);
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.visitorRidesNow()), { timeout: 30_000 }).toBe(0);
  await expect.poll(() => stable(page)).toContain('canela');
  expect(await page.evaluate(() => window.__ZOO__!.visitorsInPen('establo'))).toBeLessThanOrEqual(3);
});

test('ningún visitante monta el caballo que lleva la cuidadora', async ({ page }) => {
  await startGame(page);
  test.skip(!(await page.evaluate(() => window.__ZOO__!.artMode())), 'Sin los dibujos importados (GitHub) los visitantes no montan');
  await buyStable(page, 2);
  expect(await page.evaluate(() => window.__ZOO__!.mount('canela', 'comida'))).toBe(true);
  await expect.poll(() => seated(page)).toBe(true);
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => window.__ZOO__!.sendVisitorInside('establo'));
    await page.waitForTimeout(8000);
  }
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.visitorRideHorses()), { timeout: 60_000 }).toContain('lucero');
  expect(await page.evaluate(() => window.__ZOO__!.visitorRideHorses())).not.toContain('canela');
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

// David, 2026-12-26: con los dibujos en 3D no se ve nunca el caballo de siempre, tampoco mientras llegan las hojas.
test('la cuidadora montada en 3D: espera a pie a que lleguen sus hojas y el caballo de siempre no se ve en ningún fotograma', async ({ page }) => {
  await startGame(page);
  test.skip(!(await artHas(page, 'dibujos3d', 'monta-cuidadora')), 'Solo con los dibujos en 3D importados');
  await page.evaluate(() => window.__ZOO__!.addCoins(3000));
  await buyStable(page, 7);
  await expect.poll(() => stable(page), { timeout: 60_000 }).toEqual(expect.arrayContaining(['canela', 'lucero', 'tizon', 'mancha']));
  // La hoja de la jinete tarda: hasta que llega, nadie se sube.
  await page.route('**/art/3d-monta-cuidadora*', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 2500));
    await route.continue();
  });
  // En cada fotograma, y con el dibujo de la jinete donde el del caballo: sin saltos al subirse ni al bajarse.
  await page.evaluate(async () => {
    const w = window as any;
    const world = w.__GAME__.scene.getScene('World');
    const { dibujos3d } = await (await fetch('/art/manifest.json')).json();
    // El nombre del dibujo que de verdad hay en pantalla.
    const name = (o: any): string => dibujos3d[o.texture.key.slice(3)].frames[Number(o.frame.name)];
    w.__MAL__ = [];
    w.__PASOS__ = [];
    // Justo antes de pintar, con todo ya en su sitio.
    w.__GAME__.events.on('prerender', () => {
      const l = window.__ZOO__!.riderLook();
      if (!l) return;
      if (l.classic) w.__MAL__.push('el de siempre');
      if (window.__ZOO__!.riderSeated() && !l.rider3d) w.__MAL__.push('subida sin hoja');
      if (!window.__ZOO__!.riderSeated()) return;
      const seen = (key: RegExp): any => world.children.list.find((o: any) => o.visible && key.test(o.texture?.key ?? '') && Math.abs(o.x - l.x) < 0.01);
      const [horse, rider] = [seen(/^3d-caballo.*-(paseo|trote)$/), seen(/^3d-monta-cuidadora$/)];
      if (!horse || !rider) return w.__MAL__.push('falta uno de los dos');
      w.__PASOS__.push(name(rider));
      if (horse.y !== rider.y || horse.flipX !== rider.flipX || name(horse) !== name(rider)) w.__MAL__.push(`${name(horse)} y ${name(rider)}, separados`);
    });
  });
  const wrong = () => page.evaluate(() => [...new Set((window as any).__MAL__ as string[])]);
  for (const horse of ['canela', 'lucero', 'tizon', 'mancha']) {
    await expect.poll(() => stable(page), { timeout: 60_000 }).toContain(horse);
    expect(await page.evaluate((h) => window.__ZOO__!.mount(h, 'comida'), horse)).toBe(true);
    if (horse === 'canela') {
      await page.waitForTimeout(1200);
      expect(await seated(page)).toBe(false);
      expect(await page.evaluate(() => window.__ZOO__!.keeperVisible())).toBe(true);
    }
    await expect.poll(() => seated(page)).toBe(true);
    const l = (await page.evaluate(() => window.__ZOO__!.riderLook()))!;
    expect(l).toMatchObject({ piece: null, classic: false, riderVisible: false });
    expect(l.rider3d).toBe(l.horse3d);
  }
  // Andando, el dibujo cambia (no va quieto).
  await page.evaluate(() => ((window as any).__PASOS__ = []));
  const start = (await page.evaluate(() => window.__ZOO__!.keeperPosition()))!;
  const tile = { x: Math.floor(start.x / 16), y: Math.floor(start.y / 16) };
  let going = false;
  for (const [dx, dy] of [[0, 6], [6, 0], [-6, 0], [0, -6], [0, 3], [3, 0]]) {
    going = await page.evaluate(([x, y]) => window.__ZOO__!.goToTile(x, y), [tile.x + dx, tile.y + dy] as const);
    if (going) break;
  }
  expect(going).toBe(true);
  await expect.poll(() => page.evaluate(() => new Set(((window as any).__PASOS__ as string[]).filter((n) => n.startsWith('trota'))).size)).toBeGreaterThan(1);
  // Al bajarse con el botón, ella vuelve a verse entera.
  await tap(page, await page.evaluate(() => window.__ZOO__!.dismountButtonPos()));
  await expect.poll(() => ride(page), { timeout: 90_000 }).toBeNull();
  expect(await page.evaluate(() => window.__ZOO__!.riderLook())).toBeNull();
  expect(await page.evaluate(() => window.__ZOO__!.keeperVisible())).toBe(true);
  expect(await wrong()).toEqual([]);
});

// Revisión de David (fase B): la cuidadora montada es el dibujo de David de cada caballo, no la mitad de arriba de ella.
test('la cuidadora montada: el dibujo de su caballo, en el sitio del caballo y al paso de él', async ({ page }) => {
  await startGame(page);
  test.skip(!(await artHas(page, 'caballos', 'montada-mancha')), 'Solo con los dibujos de David importados');
  test.skip(await artHas(page, 'dibujos3d', 'monta-cuidadora'), 'Con los dibujos en 3D no sale nunca: lo mira la prueba de arriba');
  await page.evaluate(() => window.__ZOO__!.addCoins(3000));
  // Los 4 caballos (con las gallinas y el gallo de por medio: 7 compras tras Canela).
  await buyStable(page, 7);
  // (Un caballo que lleva un visitante no está suelto: se espera a que vuelva.)
  await expect.poll(() => stable(page), { timeout: 60_000 }).toEqual(expect.arrayContaining(['canela', 'lucero', 'tizon', 'mancha']));
  const look = () => page.evaluate(() => window.__ZOO__!.riderLook());
  const pieces: Record<string, string> = {
    canela: 'caballos-montada',
    lucero: 'caballos-montada-lucero',
    tizon: 'caballos-montada-tizon',
    mancha: 'caballos-montada-mancha',
  };
  for (const [horse, piece] of Object.entries(pieces)) {
    await expect.poll(() => stable(page), { timeout: 60_000 }).toContain(horse);
    expect(await page.evaluate((h) => window.__ZOO__!.mount(h, 'comida'), horse)).toBe(true);
    await expect.poll(() => seated(page)).toBe(true);
    await expect.poll(async () => (await look())?.piece).toBe(piece);
    const l = (await look())!;
    // Se ve solo el dibujo: ni el caballo suelto ni ella por separado.
    expect(l.horseVisible).toBe(false);
    expect(l.riderVisible).toBe(false);
    // El caballo del dibujo pisa donde pisaría el caballo solo: sin saltos al subirse ni al bajarse.
    expect(l.drawnX).toBe(l.x);
    expect(l.drawnBottom).toBeCloseTo(l.horseBottom, 5);
  }
  // Andando, cada paso del dibujo es el del caballo y cambia (no va quieto).
  const start = (await page.evaluate(() => window.__ZOO__!.keeperPosition()))!;
  const tile = { x: Math.floor(start.x / 16), y: Math.floor(start.y / 16) };
  let going = false;
  for (const [dx, dy] of [[0, 6], [6, 0], [-6, 0], [0, -6], [0, 3], [3, 0]]) {
    going = await page.evaluate(([x, y]) => window.__ZOO__!.goToTile(x, y), [tile.x + dx, tile.y + dy] as const);
    if (going) break;
  }
  expect(going).toBe(true);
  const frames = new Set<string>();
  for (let i = 0; i < 12; i++) {
    const l = (await look())!;
    expect(l.drawnFrame).toBe(l.horseFrame);
    frames.add(l.drawnFrame!);
    await page.waitForTimeout(90);
  }
  expect(frames.size).toBeGreaterThan(1);
  // Al bajarse con el botón, ella vuelve a verse entera y el caballo también.
  await tap(page, await page.evaluate(() => window.__ZOO__!.dismountButtonPos()));
  await expect.poll(() => ride(page), { timeout: 90_000 }).toBeNull();
  expect(await look()).toBeNull();
  expect(await page.evaluate(() => window.__ZOO__!.keeperVisible())).toBe(true);
});

// Revisión de David (prompt 8): cada visitante montado es su dibujo sobre el caballo que lleva, no la mitad de arriba.
test('los visitantes montados: su dibujo sobre su caballo, en el sitio del caballo y al paso de él; al bajarse, enteros', async ({ page }) => {
  await startGame(page);
  test.skip(!(await artHas(page, 'caballos', 'visitante-8-mancha')), 'Solo con los dibujos de David importados');
  await buyStable(page);
  expect(await page.evaluate(() => window.__ZOO__!.sendVisitorInside('establo'))).toBe(true);
  const looks = () => page.evaluate(() => window.__ZOO__!.visitorRideLooks());
  await expect.poll(async () => (await looks()).length, { timeout: 60_000 }).toBe(1);
  // El dibujo es el de un visitante (1 a 8) en Canela, el único caballo del establo.
  await expect.poll(async () => (await looks())[0]?.piece ?? null).toMatch(/^caballos-visitante-[1-8]$/);
  const seen = new Set<string>();
  for (let i = 0; i < 10; i++) {
    const [l] = await looks();
    if (!l || !l.piece) break;
    // Se ve solo el dibujo: ni el caballo suelto ni el visitante por separado; en el sitio del caballo y a su paso.
    expect(l.horseVisible).toBe(false);
    expect(l.riderVisible).toBe(false);
    expect(l.drawnX).toBe(l.x);
    expect(l.drawnBottom).toBeCloseTo(l.horseBottom, 5);
    expect(l.drawnFrame).toBe(l.horseFrame);
    seen.add(l.drawnFrame!);
    await page.waitForTimeout(150);
  }
  expect(seen.size).toBeGreaterThan(0);
  // Al acabar el paseo se baja: ya no hay dibujo montado y Canela vuelve al establo.
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.visitorRidesNow()), { timeout: 30_000 }).toBe(0);
  await expect.poll(() => stable(page)).toContain('canela');
});
