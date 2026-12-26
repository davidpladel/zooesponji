import { expect, test, type Page } from '@playwright/test';

/** La tienda por dentro en 3D (`?vista=b`): pósters que se desenrollan, partida vieja en árabe y sala lisa si no llegan los dibujos. */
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

test('comprar un recinto desenrolla su póster; otro animal no lo repite, y al volver ya está puesto', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  const errors = await enter(page);
  await page.evaluate(() => window.__ZOO__!.addCoins(500));
  await openShop(page);
  expect((await room(page))!.posters.pantera).toBe('silueta');
  await buy(page, 'pantera');
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.shopCardStatus('extra-pantera'))).toBe('buy');
  // Con el bocadillo de comprar abierto, las luces y los adornos están quietos.
  expect((await room(page))!.moving).toBe(false);
  // Se aparta: el bocadillo ya no tapa su sitio.
  const mat = (await page.evaluate(() => window.__ZOO__!.shopDoorScreenPos()))!;
  await page.mouse.click(mat.x + 120, mat.y - 20);
  await expect.poll(async () => (await room(page))!.unrolled, { timeout: 15_000 }).toEqual(['pantera']);
  const now = (await room(page))!;
  expect(now.posters.pantera).toBe('madera');
  expect(now.shelves).toContain('peluche-pantera');
  expect(now.moving).toBe(true);

  await buy(page, 'extra-pantera');
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.shopCardStatus('extra-pantera'))).toBe('full');
  await expect.poll(async () => (await room(page))!.posters.pantera, { timeout: 15_000 }).toBe('dorado');
  expect((await room(page))!.unrolled).toEqual(['pantera']);

  await openShop(page);
  await expect.poll(async () => (await room(page))?.unrolled).toEqual([]);
  expect((await room(page))!.posters.pantera).toBe('dorado');
  expect(errors).toEqual([]);
});

test.describe('en árabe y pantalla baja', () => {
  test.use({ locale: 'ar-SA', viewport: { width: 568, height: 320 } });
  test('zoo completo de una partida vieja: todo puesto y sin animación; los pósters no se tocan', async ({ page }) => {
    const errors = await enter(page);
    await page.evaluate(() =>
      window.__ZOO__!.setCounts({ leon: 1, cabra: 5, pantera: 2, panda: 3, estanque: 5, ovejas: 5, cerdos: 5, establo: 8, pinguinos: 5, sabana: 8, 'elefantes-africanos': 2, 'elefantes-asiaticos': 2, acuario: 4 }),
    );
    await openShop(page);
    const all = (await room(page))!;
    expect(new Set(Object.values(all.posters))).toEqual(new Set(['dorado']));
    expect(all.unrolled).toEqual([]);
    expect(all.pieces).toEqual(expect.arrayContaining(['perchero', 'cesto', 'bombillas', 'globos']));
    // El centro de la fila de pósters: no abre nada ni compra.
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
