import { expect, test, type Page } from '@playwright/test';

// Bloque 3 de la 2.13.0: ardillas y pavos reales (spec 2026-12-19). Una prueba por caso de la spec.
test.setTimeout(150_000);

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

const park = (page: Page) => page.evaluate(() => window.__ZOO__!.park());
const log = (page: Page) => page.evaluate(() => window.__ZOO__!.busLog());
const coins = (page: Page) => page.evaluate(() => window.__ZOO__!.coins());
const sounds = (page: Page) => page.evaluate(() => window.__ZOO__!.soundsPlayed());
const count = (list: string[], name: string) => list.filter((n) => n === name).length;

async function tap(page: Page, pos: { x: number; y: number } | null): Promise<void> {
  expect(pos).not.toBeNull();
  const box = (await page.locator('canvas').first().boundingBox())!;
  await page.mouse.click(box.x + pos!.x, box.y + pos!.y);
}

/** La cuidadora sube por la avenida hasta los primeros árboles del parque (desde la entrada no se ve ninguno). */
async function walkToTrees(page: Page): Promise<void> {
  await page.evaluate(() => window.__ZOO__!.goToTile(50, 57));
  await expect.poll(async () => (await page.evaluate(() => window.__ZOO__!.keeperTile()))?.y ?? 99, { timeout: 20_000 }).toBeLessThanOrEqual(58);
}

/** Toca el pavo `i`, que se ha traído cerca de la cuidadora (anda despacio: se lee su sitio justo antes). */
async function tapPeacock(page: Page, i: number): Promise<void> {
  await tap(page, await page.evaluate((n) => window.__ZOO__!.peacockScreenPos(n), i));
}

/** Espera a que el pavo `i` vuelva a pasear (acabó de comer o de enseñar la cola). */
async function peacockFree(page: Page, i: number): Promise<void> {
  await expect.poll(async () => (await park(page)).peacocks[i]!.state, { timeout: 30_000 }).toMatch(/anda|quieto/);
}

test('ardillas: salen, corren de un árbol a otro, trepan y desaparecen; como mucho tres a la vez; siempre tres pavos', async ({ page }) => {
  await startGame(page);
  expect((await park(page)).peacocks).toHaveLength(3);
  // Desde la entrada no se ve ningún árbol: no sale.
  expect(await page.evaluate(() => window.__ZOO__!.spawnSquirrel())).toBe(false);
  await walkToTrees(page);
  expect(await page.evaluate(() => window.__ZOO__!.spawnSquirrel())).toBe(true);
  expect((await park(page)).squirrels).toHaveLength(1);
  // Mientras corre puede salir otra, hasta tres; la cuarta no.
  expect(await page.evaluate(() => window.__ZOO__!.spawnSquirrel())).toBe(true);
  expect(await page.evaluate(() => window.__ZOO__!.spawnSquirrel())).toBe(true);
  expect((await park(page)).squirrels).toHaveLength(3);
  expect(await page.evaluate(() => window.__ZOO__!.spawnSquirrel())).toBe(false);
  expect((await park(page)).squirrels).toHaveLength(3);
  await expect.poll(async () => (await park(page)).squirrels.map((s) => s.state), { timeout: 30_000, intervals: [100] }).toContain('trepa');
  await expect.poll(async () => (await park(page)).squirrels, { timeout: 30_000 }).toHaveLength(0);
  expect((await park(page)).peacocks).toHaveLength(3);
  expect(await log(page)).not.toContain('squirrel-tapped');
});

test('ardillas: al tocarla se asusta, corre al árbol más cercano y desaparece', async ({ page }) => {
  await startGame(page);
  await walkToTrees(page);
  expect(await page.evaluate(() => window.__ZOO__!.spawnSquirrel())).toBe(true);
  // Se mira dónde está y se toca en el mismo instante: corre, y en una máquina lenta ya no estaría allí.
  await page.evaluate(() => {
    const at = window.__ZOO__!.squirrelScreenPos()!;
    const canvas = document.querySelector('canvas')!;
    const box = canvas.getBoundingClientRect();
    const where = { clientX: box.x + at.x, clientY: box.y + at.y, button: 0, bubbles: true, cancelable: true };
    canvas.dispatchEvent(new MouseEvent('mousemove', { ...where, buttons: 0 }));
    canvas.dispatchEvent(new MouseEvent('mousedown', { ...where, buttons: 1 }));
    canvas.dispatchEvent(new MouseEvent('mouseup', { ...where, buttons: 0 }));
  });
  await expect.poll(() => log(page), { timeout: 5_000 }).toContain('squirrel-tapped');
  expect((await park(page)).squirrels[0]?.state).toMatch(/huye|trepa/);
  await expect.poll(async () => (await park(page)).squirrels, { timeout: 15_000 }).toHaveLength(0);
});

test('pavo real: la cuidadora le echa grano, picotea, abre la cola con su sonido y da 1 moneda; antes de 2 minutos, solo la cola', async ({ page }) => {
  await startGame(page);
  await page.evaluate(() => window.__ZOO__!.bringPeacock(0));
  const before = await coins(page);
  await tapPeacock(page, 0);
  await expect.poll(async () => (await park(page)).peacocks[0]!.state, { timeout: 30_000 }).toBe('come');
  await expect.poll(() => coins(page), { timeout: 15_000 }).toBe(before + 1);
  expect(await log(page)).toContain('peacock-tapped');
  expect(await sounds(page)).toContain('pavo');
  await peacockFree(page, 0);

  // Otra vez enseguida: solo abre la cola, sin grano ni monedas.
  await page.evaluate(() => window.__ZOO__!.bringPeacock(0));
  const pavoSounds = count(await sounds(page), 'pavo');
  await tapPeacock(page, 0);
  await expect.poll(async () => (await park(page)).peacocks[0]!.state, { timeout: 5_000 }).toBe('cola');
  expect(count(await sounds(page), 'pavo')).toBe(pavoSounds + 1);
  expect(count(await log(page), 'peacock-tapped')).toBe(2);
  await peacockFree(page, 0);
  expect(await coins(page)).toBe(before + 1);

  // Pasados los 2 minutos, otra vez grano.
  await page.evaluate(() => window.__ZOO__!.advancePark(120_000));
  await page.evaluate(() => window.__ZOO__!.bringPeacock(0));
  await tapPeacock(page, 0);
  await expect.poll(() => coins(page), { timeout: 30_000 }).toBe(before + 2);
});

test('pavo real: montada a caballo, también le echa grano', async ({ page }) => {
  await startGame(page);
  await page.evaluate(async () => {
    await window.__ZOO__!.addCoins(400);
    await window.__ZOO__!.buy('establo');
  });
  expect(await page.evaluate(() => window.__ZOO__!.mount('canela', 'comida'))).toBe(true);
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.riderSeated()), { timeout: 10_000 }).toBe(true);
  await page.evaluate(() => window.__ZOO__!.bringPeacock(1));
  const before = await coins(page);
  await tapPeacock(page, 1);
  await expect.poll(() => coins(page), { timeout: 30_000 }).toBe(before + 1);
  expect(await page.evaluate(() => window.__ZOO__!.ride())).not.toBeNull();
});

test('pantalla baja apaisada (568×320): tocar un pavo da la moneda', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await startGame(page);
  await page.evaluate(() => window.__ZOO__!.bringPeacock(0));
  const before = await coins(page);
  await tapPeacock(page, 0);
  await expect.poll(() => coins(page), { timeout: 30_000 }).toBe(before + 1);
});

// Segunda prueba de David (2026-12-20): «el pavo va por encima de la cuidadora y de las cosas». Por capas, como Luna:
// lo que está más arriba en pantalla, detrás; lo de más abajo, delante. Andando, quieto y con la cola abierta.
test('pavo real: va por capas según su altura (detrás o delante de la cuidadora y de un árbol)', async ({ page }) => {
  await startGame(page);
  const order = (dy: number, target: 'keeper' | 'tree', fan = false) =>
    page.evaluate(
      ([dy, target, fan]) => {
        type Obj = { x: number; y: number; depth: number; visible: boolean; texture?: { key: string } };
        const game = (window as unknown as { __GAME__: { scene: { getScene(k: string): unknown } } }).__GAME__;
        const world = game.scene.getScene('World') as {
          parkLife: { peacocks: { walker: { moveTo(x: number, y: number): void; object: Obj } }[]; trees: { x: number; y: number }[]; fanPeacock(i: number): void };
          keeperPosition(): { x: number; y: number };
          children: { list: Obj[] };
        };
        const life = world.parkLife;
        const at = target === 'keeper' ? world.keeperPosition() : life.trees[0]!;
        const other = world.children.list.find(
          (o) => o.visible && o.texture && (target === 'keeper' ? /keeper|montada/ : /tree/).test(o.texture.key) && Math.abs(o.x - at.x) < 2 && Math.abs(o.y - at.y) < 3,
        );
        const p = life.peacocks[0]!;
        p.walker.moveTo(at.x + 3, at.y + (dy as number));
        if (fan) life.fanPeacock(0);
        p.walker.moveTo(at.x + 2, at.y + (dy as number));
        return other ? Math.sign(p.walker.object.depth - other.depth) : null;
      },
      [dy, target, fan] as const,
    );
  expect(await order(-6, 'keeper')).toBe(-1);
  expect(await order(6, 'keeper')).toBe(1);
  // En la misma fila (los dos andan por el centro de las casillas), la persona delante: el pavo se dibuja detrás.
  expect(await order(0, 'keeper')).toBe(-1);
  expect(await order(-6, 'keeper', true)).toBe(-1);
  test.skip(!(await page.evaluate(() => window.__ZOO__!.artMode())), 'Sin los dibujos importados (GitHub) el mapa no tiene árboles con textura');
  await walkToTrees(page);
  expect(await order(-4, 'tree')).toBe(-1);
  expect(await order(4, 'tree')).toBe(1);
});
