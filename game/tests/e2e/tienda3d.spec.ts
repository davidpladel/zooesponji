import { expect, test, type Page } from '@playwright/test';

/** La tienda por dentro en 3D (`?vista=b`): las siete peanas, los peluches, partida vieja en árabe y sala lisa si no llegan los dibujos. */
test.setTimeout(120_000);

/** Entra en el parque. Sin la sala importada (GitHub no tiene los dibujos) no hay nada que mirar. */
async function enter(page: Page): Promise<string[]> {
  const manifest = await page.request.get('/art/manifest.json');
  const salas = manifest.ok() ? ((await manifest.json()) as { salas?: { tienda?: unknown } }).salas : undefined;
  test.skip(!salas?.tienda, 'Solo con la tienda en 3D importada');
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const { width, height } = page.viewportSize()!;
  await page.goto('/?sin-tutorial&vista=b');
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  await page.mouse.click(width / 2, height * 0.62);
  await page.waitForFunction(() => ['World', 'Hud'].every((s) => window.__ZOO__?.activeScenes().includes(s)));
  return errors;
}
async function openShop(page: Page): Promise<void> {
  await page.evaluate(() => window.__ZOO__!.openShop());
  await page.waitForFunction(() => window.__ZOO__!.activeScenes().includes('Shop') && window.__ZOO__!.shopDoorScreenPos() !== null, undefined, { timeout: 20_000 });
}
/** Va hasta una peana y toca su bocadillo de comprar. */
async function buy(page: Page, item: string): Promise<void> {
  const card = (await page.evaluate((id) => window.__ZOO__!.shopCardScreenPos(id), item))!;
  await page.mouse.click(card.x, card.y);
  await page.waitForFunction((id) => window.__ZOO__!.shopActiveItem() === id && window.__ZOO__!.shopBuyBubblePos() !== null, item, { timeout: 15_000 });
  await page.waitForTimeout(300);
  const bubble = (await page.evaluate(() => window.__ZOO__!.shopBuyBubblePos()))!;
  await page.mouse.click(bubble.x, bubble.y);
}
const room = (page: Page) => page.evaluate(() => window.__ZOO__!.shopRoom());

const FIRST = ['pantera', 'panda', 'estanque', 'luna', 'extra-cabra', 'ovejas', 'cerdos'];
/** Lo que hay en cada peana, por orden; null, vacía. */
const pedestals = (page: Page) => page.evaluate(() => window.__ZOO__!.shopPedestals().map((p) => p.item));
const cards = (page: Page, ids: string[]) => page.evaluate((list) => list.map((id) => window.__ZOO__!.shopCardScreenPos(id)), ids);

test('la primera visita: siete peanas, tres detrás y cuatro delante; al comprar nada cambia de sitio y sale su peluche', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  const errors = await enter(page);
  await page.evaluate(() => window.__ZOO__!.addCoins(500));
  // Con 510 monedas, el premio es el establo.
  await openShop(page);
  const withPrize = ['pantera', 'panda', 'establo', 'luna', 'extra-cabra', 'estanque', 'ovejas'];
  const before = await cards(page, withPrize);
  expect(before.every((c) => c !== null)).toBe(true);
  expect(Math.max(...before.slice(0, 3).map((c) => c!.y))).toBeLessThan(Math.min(...before.slice(3).map((c) => c!.y)));
  expect((await room(page))!.shelves).not.toContain('peluche-pantera');
  await buy(page, 'pantera');
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.shopCardStatus('extra-pantera'))).toBe('buy');
  // Con el bocadillo de comprar abierto, las luces y los adornos están quietos.
  expect((await room(page))!.moving).toBe(false);
  expect(await cards(page, ['extra-pantera', ...withPrize.slice(1)])).toEqual(before);
  await expect.poll(async () => (await room(page))!.shelves, { timeout: 15_000 }).toContain('peluche-pantera');

  await buy(page, 'extra-pantera');
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.counts().pantera)).toBe(2);
  // Completa: su peana se vacía en el momento y las demás no se mueven.
  await expect.poll(async () => (await pedestals(page))[0]).toBeNull();
  expect(await pedestals(page)).toEqual([null, ...withPrize.slice(1)]);
  expect(await cards(page, ['extra-pantera', ...withPrize.slice(1)])).toEqual([null, ...before.slice(1)]);
  // Junto a la vacía no se ofrece nada, tampoco lo de al lado.
  expect(await page.evaluate(() => window.__ZOO__!.shopActiveItem())).toBeNull();
  expect(await page.evaluate(() => window.__ZOO__!.shopBuyBubblePos())).toBeNull();
  // Al cambiar el tamaño sigue vacía; al volver a entrar, la ocupa otra cosa.
  await page.setViewportSize({ width: 780, height: 360 });
  await expect.poll(() => pedestals(page)).toEqual([null, ...withPrize.slice(1)]);
  expect(errors).toEqual([]);
});

test('sin monedas para nada también se ven las dos jaulas más baratas, y Luna; comprada, no vuelve', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  const errors = await enter(page);
  await openShop(page);
  expect((await cards(page, FIRST)).every((c) => c !== null)).toBe(true);
  await page.evaluate(() => window.__ZOO__!.addCoins(67));
  await buy(page, 'luna');
  await expect.poll(async () => (await room(page))!.shelves, { timeout: 15_000 }).toContain('peluche-luna');
  await openShop(page);
  await expect.poll(async () => (await cards(page, ['luna']))[0]).toBeNull();
  expect((await cards(page, ['pantera', 'panda', 'extra-cabra'])).every((c) => c !== null)).toBe(true);
  expect(errors).toEqual([]);
});

test('las siete peanas se pueden tocar, y la cuidadora llega a todas', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  const errors = await enter(page);
  await openShop(page);
  await page.waitForTimeout(2500);
  for (const [i, id] of FIRST.entries()) {
    const at = (await cards(page, [id]))[0]!;
    await page.mouse.click(at.x, at.y);
    await page.waitForFunction((item) => window.__ZOO__!.shopActiveItem() === item, id, { timeout: 15_000 });
    expect(i).toBeLessThan(7);
  }
  expect(errors).toEqual([]);
});

for (const [width, height] of [[568, 320], [844, 390]] as const) {
  test(`al entrar se ven las siete, sin bocadillo; el de una de delante deja tocar a las de detrás (${width}×${height})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const errors = await enter(page);
    await openShop(page);
    await page.waitForTimeout(2500);
    expect(await page.evaluate(() => window.__ZOO__!.shopActiveItem())).toBeNull();
    // Las huellitas de delante, enteras dentro de la pantalla.
    const paws = (await page.evaluate(() => window.__ZOO__!.shopPaws('extra-cabra')))!.rect;
    expect(paws.y + paws.height).toBeLessThanOrEqual(height);
    const back = (await cards(page, FIRST.slice(0, 3))).map((c) => c!);
    for (const id of FIRST.slice(3)) {
      const at = (await cards(page, [id]))[0]!;
      await page.mouse.click(at.x, at.y);
      await page.waitForFunction((item) => window.__ZOO__!.shopActiveItem() === item && window.__ZOO__!.shopBuyBubbleRect() !== null, id, { timeout: 15_000 });
      const { x, y, w, h } = (await page.evaluate(() => window.__ZOO__!.shopBuyBubbleRect()))!;
      for (const c of back) expect(Math.abs(c.x - x) < w / 2 && Math.abs(c.y - y) < h / 2, `${id} tapa a la de detrás`).toBe(false);
    }
    expect(errors).toEqual([]);
  });
}

for (const locale of ['es-ES', 'de-DE', 'ru-RU', 'ar-SA']) {
  test.describe(`en ${locale}, pantalla baja`, () => {
    test.use({ locale, viewport: { width: 568, height: 320 } });
    test('con los elefantes detrás, el globo del tendero no tapa a ningún animal ni se sale', async ({ page }) => {
      const errors = await enter(page);
      await page.evaluate(() => window.__ZOO__!.setCounts({ leon: 1, cabra: 4, pantera: 1, panda: 2, estanque: 3, ovejas: 2, cerdos: 3, establo: 6, pinguinos: 3, sabana: 5 }));
      await openShop(page);
      await page.waitForFunction(() => window.__ZOO__!.shopBubbleRect() !== null, undefined, { timeout: 15_000 });
      for (const line of [null, 'shop.bookHint', 'shop.needCoinsHow', 'shop.thanks', 'shop.about.luna']) {
        if (line) await page.evaluate((key) => window.__ZOO__!.shopSay(key, { n: 1290 }), line);
        const { bubble, animals } = await page.evaluate(() => ({ bubble: window.__ZOO__!.shopBubbleRect()!, animals: window.__ZOO__!.shopAnimalRects() }));
        expect(animals).toHaveLength(7);
        for (const a of animals) expect(Math.abs(a.x - bubble.x) >= (a.w + bubble.w) / 2 || Math.abs(a.y - bubble.y) >= (a.h + bubble.h) / 2, `${line ?? 'saludo'}`).toBe(true);
        expect(bubble.y - bubble.h / 2).toBeGreaterThanOrEqual(0);
        expect(bubble.x + bubble.w / 2).toBeLessThanOrEqual(568);
      }
      expect(errors).toEqual([]);
    });
  });
}

test.describe('en árabe y pantalla baja', () => {
  test.use({ locale: 'ar-SA', viewport: { width: 568, height: 320 } });
  test('zoo completo de una partida vieja: todo puesto; la pared no se toca', async ({ page }) => {
    const errors = await enter(page);
    await page.evaluate(() =>
      window.__ZOO__!.setCounts({ leon: 1, cabra: 5, pantera: 2, panda: 3, estanque: 5, ovejas: 5, cerdos: 5, establo: 8, pinguinos: 5, sabana: 8, 'elefantes-africanos': 2, 'elefantes-asiaticos': 2, acuario: 4 }),
    );
    await openShop(page);
    const all = (await room(page))!;
    expect(all.shelves.filter((s) => s.startsWith('peluche-'))).toHaveLength(13);
    expect(all.pieces).toEqual(expect.arrayContaining(['perchero', 'cesto', 'globos']));
    // El centro de la pared: no abre nada ni compra.
    await page.mouse.click(284, 65);
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => window.__ZOO__!.activeScenes())).not.toContain('Book');
    expect(await page.evaluate(() => window.__ZOO__!.activeScenes())).toContain('Shop');
    expect(errors).toEqual([]);
  });
});

test('si no llegan los dibujos: sala lisa, se encuentra el libro secreto y se puede comprar', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.route('**/art/sala-tienda*', (route) => route.abort());
  const errors = await enter(page);
  await page.evaluate(() => window.__ZOO__!.addCoins(500));
  await openShop(page);
  expect(await room(page)).toBeNull();
  const shelf = (await page.evaluate(() => window.__ZOO__!.shopBookPos()))!;
  await page.mouse.click(shelf.x, shelf.y);
  await page.waitForFunction(() => window.__ZOO__!.shopBookOut(), undefined, { timeout: 15_000 });
  await buy(page, 'pantera');
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.shopCardStatus('extra-pantera'))).toBe('buy');
  expect(errors).toEqual([]);
});

/** Espera a que la cuidadora llegue y se pare: el tiempo que tarda depende de lo cargado que esté el PC. */
async function keeperStill(page: Page): Promise<void> {
  let last = '';
  await expect.poll(async () => {
    const now = JSON.stringify(await page.evaluate(() => window.__ZOO__!.shopKeeperScreenPos()));
    const still = now === last;
    last = now;
    return still;
  }, { timeout: 60_000, intervals: [500] }).toBe(true);
}

const FULL = { leon: 1, cabra: 5, pantera: 2, panda: 3, estanque: 5, ovejas: 5, cerdos: 5, establo: 8, pinguinos: 5, sabana: 8, 'elefantes-africanos': 2, 'elefantes-asiaticos': 2, acuario: 4 };

for (const [width, height] of [[780, 360], [568, 320]] as const) {
  test(`casi todo comprado: solo sale lo que queda; al comprarlo, todas vacías (${width}×${height})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const errors = await enter(page);
    await page.evaluate(async (counts) => {
      await window.__ZOO__!.addCoins(5000);
      await window.__ZOO__!.setCounts({ ...counts, panda: 2 });
    }, FULL);
    await openShop(page);
    // Detrás, la clínica; delante, Luna y el panda que falta.
    expect(await pedestals(page)).toEqual(['clinic', null, null, 'luna', 'extra-panda', null, null]);
    expect(await page.evaluate(() => window.__ZOO__!.shopAnimalRects().length)).toBe(3);
    // Tocar una vacía no abre nada ni compra.
    const coins = await page.evaluate(() => window.__ZOO__!.hudCoinsText());
    const empty = (await page.evaluate(() => window.__ZOO__!.shopPedestals()))[1]!.at;
    await page.mouse.click(empty.x, empty.y);
    await keeperStill(page);
    expect(await page.evaluate(() => window.__ZOO__!.shopActiveItem())).toBeNull();
    expect(await page.evaluate(() => window.__ZOO__!.hudCoinsText())).toBe(coins);

    await buy(page, 'extra-panda');
    await expect.poll(() => pedestals(page)).toEqual(['clinic', null, null, 'luna', null, null, null]);
    await buy(page, 'luna');
    await expect.poll(() => pedestals(page)).toEqual(['clinic', null, null, null, null, null, null]);
    await buy(page, 'clinic');
    await expect.poll(() => pedestals(page)).toEqual(Array(7).fill(null));
    // Luna pasea por la tienda y el libro secreto sigue ahí.
    await expect.poll(() => page.evaluate(() => window.__ZOO__!.shopBookPos())).not.toBeNull();
    expect(await page.evaluate(() => window.__ZOO__!.shopAnimalRects().length)).toBe(0);
    expect(errors).toEqual([]);
  });
}
