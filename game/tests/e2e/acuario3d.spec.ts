import { expect, test, type Page } from '@playwright/test';

/** El acuario por dentro en 3D (`?vista=b`): con uno y con cuatro delfines, y los tres juguetes. */
test.setTimeout(120_000);

/** Compra el acuario con `extra` delfines más y entra. Sin la sala importada (GitHub no tiene los dibujos) no hay nada que mirar. */
async function enter(page: Page, extra: number): Promise<string[]> {
  const manifest = await page.request.get('/art/manifest.json');
  const art = manifest.ok() ? ((await manifest.json()) as { salas?: { acuario?: unknown }; pecera?: unknown }) : {};
  test.skip(!art.salas?.acuario || !art.pecera, 'Solo con el acuario en 3D importado');
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const { width, height } = page.viewportSize()!;
  await page.goto('/?sin-tutorial&vista=b');
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  await page.mouse.click(width / 2, height * 0.62);
  await page.waitForFunction(() => ['World', 'Hud'].every((s) => window.__ZOO__?.activeScenes().includes(s)));
  await page.evaluate(async (n) => {
    await window.__ZOO__!.addCoins(5000);
    await window.__ZOO__!.buy('acuario');
    for (let i = 0; i < n; i++) await window.__ZOO__!.buy('extra-acuario');
    window.__ZOO__!.openAquarium();
  }, extra);
  await page.waitForFunction(() => window.__ZOO__!.aquariumGlassPos() !== null, undefined, { timeout: 20_000 });
  return errors;
}
async function openTank(page: Page): Promise<void> {
  await page.waitForTimeout(800);
  const glass = (await page.evaluate(() => window.__ZOO__!.aquariumGlassPos()))!;
  await page.mouse.click(glass.x, glass.y);
  await page.waitForFunction(() => window.__ZOO__!.tankDolphins() !== null, undefined, { timeout: 20_000 });
}
const frames = (page: Page) => page.evaluate(() => window.__ZOO__!.tankDolphins()!.map((id) => window.__ZOO__!.tankDolphinFrame(id)));
const room = (page: Page) => page.evaluate(() => window.__ZOO__!.aquariumRoom());

test('con un delfín, en pantalla baja: la sala nueva, y al tocar el cristal se abre su pecera en 3D', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  const errors = await enter(page, 0);
  const seen = (await room(page))!;
  expect(seen.pieces).toEqual(expect.arrayContaining(['marco', 'banco_ola', 'roca_coral']));
  expect(await page.evaluate(() => window.__ZOO__!.aquariumGlassAnimations())).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.__ZOO__!.aquariumGlassDolphins())).toHaveLength(1);
  await openTank(page);
  // El mar vivo: los peces de fondo.
  expect(await page.evaluate(() => window.__ZOO__!.tankFish())).toBe(8);
  const [only, ...rest] = await frames(page);
  expect(rest).toEqual([]);
  expect(only).toMatch(/^(nada|gira|salta)\d$/);
  expect(errors).toEqual([]);
});

test('con cuatro, todos en 3D; al cerrar se vuelve a la sala, también al cambiar de tamaño', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 460 });
  const errors = await enter(page, 3);
  await openTank(page);
  const seen = await frames(page);
  expect(seen).toHaveLength(4);
  for (const frame of seen) expect(frame).toMatch(/^(nada|gira|salta)\d$/);
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(1500);
  expect((await frames(page)).every((f) => f !== null)).toBe(true);
  const close = (await page.evaluate(() => window.__ZOO__!.tankClosePos()))!;
  await page.mouse.click(close.x, close.y);
  await page.waitForFunction(() => window.__ZOO__!.aquariumRoom() !== null, undefined, { timeout: 20_000 });
  expect((await room(page))!.pieces).toContain('marco');
  expect(errors).toEqual([]);
});

test('los tres juguetes: se usan, dan lo suyo y vuelven a la bandeja', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 460 });
  const errors = await enter(page, 1);
  await openTank(page);
  for (const toy of ['aro', 'pelota', 'pescado'] as const) {
    const from = (await page.evaluate((t) => window.__ZOO__!.tankToyPos(t), toy))!;
    const to = (await page.evaluate(() => window.__ZOO__!.tankWaterPos()))!;
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 10 });
    await page.mouse.up();
    await page.waitForFunction((t) => window.__ZOO__!.tankToysInWater()!.includes(t), toy);
    await page.waitForFunction((t) => window.__ZOO__!.tankToyOnTray(t), toy, { timeout: 30_000 });
  }
  const log = await page.evaluate(() => window.__ZOO__!.busLog());
  expect(log.filter((e) => e === 'dolphin-played').length).toBeGreaterThanOrEqual(2);
  expect(log).toContain('dolphin-ate');
  expect(errors).toEqual([]);
});
