import { expect, test, type Page } from '@playwright/test';
import type * as Phaser from 'phaser';

/** La cuidadora montada en 3D, al trote: solo con los dibujos importados (GitHub no los tiene). */
interface Animal { rideRest: number }
interface Lab { __GAME__: Phaser.Game; __VISTO__: string[] }

async function start(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?mapa=antes&sin-tutorial');
  const manifest = await page.request.get('/art/manifest.json');
  test.skip(!manifest.ok() || !('monta-cuidadora' in ((await manifest.json()).dibujos3d ?? {})), 'Solo con los dibujos en 3D importados');
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.62);
  await page.waitForFunction(() => ['World', 'Hud'].every((s) => window.__ZOO__?.activeScenes().includes(s)));
  await page.evaluate(async () => {
    const world = (window as unknown as Lab).__GAME__.scene.getScene('World') as unknown as { pens: { pens: { id: string; animals: Animal[] }[] } };
    await window.__ZOO__!.addCoins(5000);
    if (!(await window.__ZOO__!.buy('establo'))) throw new Error('No se ha podido comprar el establo');
    for (let i = 0; i < 7; i++) if (!(await window.__ZOO__!.buy('extra-establo'))) throw new Error('No se ha podido comprar el animal');
    for (const a of world.pens.pens.find((p) => p.id === 'establo')!.animals) a.rideRest = 1e9;
  });
  return errors;
}
async function mount(page: Page, horse: string): Promise<void> {
  expect(await page.evaluate((id) => window.__ZOO__!.mount(id, 'comida'), horse)).toBe(true);
  await page.waitForFunction(() => window.__ZOO__!.riderSeated(), undefined, { timeout: 30_000 });
}
const look = (page: Page) => page.evaluate(() => window.__ZOO__!.riderLook()!);
const sheets = (page: Page): Promise<string[]> =>
  page.evaluate(() => (window as unknown as Lab).__GAME__.textures.getTextureKeys().filter((k) => /trote$|^3d-monta-/.test(k)).sort());

test('va en 3D y al trote en los cuatro caballos, siempre con el mismo dibujo que su caballo; al bajarse se sueltan las hojas', async ({ page }) => {
  const errors = await start(page);
  for (const horse of ['canela', 'lucero', 'tizon', 'mancha']) {
    await mount(page, horse);
    await expect.poll(async () => (await look(page)).rider3d).toMatch(/^(pie|trota)-/);
    expect(await look(page)).toMatchObject({ piece: null, riderVisible: false, horseVisible: true });
    expect(await page.evaluate(() => window.__ZOO__!.keeperSpeed())).toBe(144);
    await page.evaluate(() => {
      const w = window as unknown as Lab;
      const world = w.__GAME__.scene.getScene('World');
      w.__VISTO__ = [];
      const from = window.__ZOO__!.keeperTile()!;
      const { grid } = world as unknown as { grid: { width: number; height: number; cells: Uint8Array } };
      const free: [number, number][] = [];
      grid.cells.forEach((c, i) => c === 1 && free.push([i % grid.width, Math.floor(i / grid.width)]));
      const to = free.sort((a, b) => Math.abs(Math.hypot(a[0] - from.x, a[1] - from.y) - 14) - Math.abs(Math.hypot(b[0] - from.x, b[1] - from.y) - 14))[0]!;
      const watch = (): void => {
        const now = window.__ZOO__!.riderLook();
        // Si el camino acaba en una jaula se baja en la puerta, y ahí el caballo espera con la silla vacía.
        if (now?.rider3d && window.__ZOO__!.riderSeated()) w.__VISTO__.push(`${now.horse3d} ${now.rider3d}`);
      };
      world.events.on('postupdate', watch);
      setTimeout(() => world.events.off('postupdate', watch), 1500);
      window.__ZOO__!.goToTile(to[0], to[1]);
    });
    await page.waitForTimeout(1600);
    const seen = await page.evaluate(() => (window as unknown as Lab).__VISTO__);
    expect(seen.some((s) => s.startsWith('trota-')), seen[0]).toBe(true);
    expect(seen.filter((s) => s.split(' ')[0] !== s.split(' ')[1])).toEqual([]);
  }
  await page.evaluate(() => window.__ZOO__!.advanceRide(600_000));
  await page.waitForFunction(() => window.__ZOO__!.ride() === null, undefined, { timeout: 90_000 });
  expect(await page.evaluate(() => window.__ZOO__!.keeperVisible())).toBe(true);
  await expect.poll(() => sheets(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test('al entrar a dar de comer se baja y el caballo espera con la silla puesta; al salir vuelve a subirse', async ({ page }) => {
  const errors = await start(page);
  await mount(page, 'canela');
  await page.evaluate(() => window.__ZOO__!.feedResident('lucero'));
  await page.waitForFunction(() => window.__ZOO__!.activeScenes().includes('Feed'), undefined, { timeout: 90_000 });
  expect(await look(page)).toMatchObject({ riderVisible: true, horseVisible: true, rider3d: expect.stringMatching(/^silla-/) });
  await page.waitForTimeout(400);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__ZOO__!.riderSeated(), undefined, { timeout: 30_000 });
  await expect.poll(async () => (await look(page)).rider3d).toMatch(/^(pie|trota)-/);
  expect((await look(page)).riderVisible).toBe(false);
  expect(errors).toEqual([]);
});

test('si una hoja no llega, no hay paseo: nunca se ve el caballo de siempre, ella sigue a pie y puede andar', async ({ page }) => {
  await page.route('**/3d-monta-cuidadora.webp*', (route) => route.abort());
  const errors = await start(page);
  await page.evaluate(() => {
    const w = window as unknown as Lab;
    w.__VISTO__ = [];
    w.__GAME__.scene.getScene('World').events.on('postupdate', () => {
      if (window.__ZOO__!.riderLook()?.classic) w.__VISTO__.push('el de siempre');
      if (window.__ZOO__!.riderSeated()) w.__VISTO__.push('subida');
    });
  });
  expect(await page.evaluate(() => window.__ZOO__!.mount('canela', 'comida'))).toBe(true);
  await page.waitForFunction(() => window.__ZOO__!.ride() === null, undefined, { timeout: 30_000 });
  expect(await page.evaluate(() => (window as unknown as Lab).__VISTO__)).toEqual([]);
  expect(await page.evaluate(() => window.__ZOO__!.keeperVisible())).toBe(true);
  expect(await page.evaluate(() => window.__ZOO__!.keeperSpeed())).toBe(64);
  const gate = (await page.evaluate(() => window.__ZOO__!.gateApproachTile('leon')))!;
  expect(await page.evaluate(([x, y]) => window.__ZOO__!.goToTile(x!, y!), [gate.x, gate.y])).toBe(true);
  await expect.poll(() => sheets(page)).toEqual([]);
  expect(errors).toEqual([]);
});
