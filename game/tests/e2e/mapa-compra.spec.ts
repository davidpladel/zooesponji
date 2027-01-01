import { expect, test, type Page } from '@playwright/test';
import type * as Phaser from 'phaser';

/** Al salir de la tienda con animales nuevos se abre el mapa y parpadean sus recintos (solo con los menús nuevos, `?vista=b`). */
interface Lab { __GAME__: Phaser.Game }
interface Shop extends Phaser.Scene { onBuy(entry: unknown): Promise<void> }

test.setTimeout(240_000);

async function start(page: Page, { vista = 'b', size = [844, 390], extra = '' }: { vista?: 'a' | 'b'; size?: [number, number]; extra?: string } = {}): Promise<void> {
  await page.setViewportSize({ width: size[0], height: size[1] });
  await page.goto(`/?sin-tutorial&vista=${vista}${extra}`);
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  await page.mouse.click(size[0] / 2, size[1] * 0.62);
  await page.waitForFunction(() => ['World', 'Hud'].every((s) => window.__ZOO__?.activeScenes().includes(s)));
  await page.evaluate(() => window.__ZOO__!.addCoins(5000));
}

const scenes = (page: Page) => page.evaluate(() => window.__ZOO__!.activeScenes());
const blinking = (page: Page) => page.evaluate(() => window.__ZOO__!.planBlinking());
const newPens = (page: Page) => page.evaluate(() => (window as unknown as Lab).__GAME__.scene.getScene<Phaser.Scene & { newPens(): string[] }>('World').newPens());
const log = (page: Page) => page.evaluate(() => window.__ZOO__!.busLog());

async function enterShop(page: Page): Promise<void> {
  await page.evaluate(() => window.__ZOO__!.openShop());
  await expect.poll(() => scenes(page)).toContain('Shop');
}

/** Compra como al tocar el bocadillo, sin andar hasta la peana (andar y tocar, en `shop.spec.ts`). */
const buy = (page: Page, id: string) =>
  page.evaluate((item) => (window as unknown as Lab).__GAME__.scene.getScene<Shop>('Shop').onBuy({ id: item, kind: 'pen', status: 'buy' }), id);

async function leaveShop(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await expect.poll(() => scenes(page)).not.toContain('Shop');
}

const planOpen = (page: Page) => expect.poll(() => scenes(page), { timeout: 20_000 }).toContain('Plan');
async function openPlan(page: Page): Promise<void> {
  await page.mouse.click(110, 100);
  await planOpen(page);
}

/** Con la ✕, sin elegir sitio. */
async function closePlan(page: Page): Promise<void> {
  const at = (await page.evaluate(() => window.__ZOO__!.planClosePos()))!;
  await page.mouse.click(at.x, at.y);
  await expect.poll(() => scenes(page)).not.toContain('Plan');
}

async function goTo(page: Page, place: string): Promise<void> {
  const at = (await page.evaluate((p) => window.__ZOO__!.planPlacePos(p), place))!;
  await page.mouse.click(at.x, at.y);
  await expect.poll(() => scenes(page)).not.toContain('Plan');
}

/** Llega a la puerta y se queda lo que dura una visita (2 s): es cuando el recinto deja de ser nuevo. */
async function arrives(page: Page, pen: string): Promise<void> {
  const door = (await page.evaluate((p) => window.__ZOO__!.gateApproachTile(p), pen))!;
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.keeperTile()), { timeout: 90_000 }).toEqual(door);
  await expect.poll(() => newPens(page), { timeout: 30_000 }).not.toContain(pen);
}

test('se compra el panda: parpadea solo el panda, tocarlo lleva a su puerta y ya no es nuevo', async ({ page }) => {
  await start(page);
  await enterShop(page);
  await buy(page, 'panda');
  await leaveShop(page);
  await planOpen(page);
  expect(await blinking(page)).toEqual(['panda']);
  // Que se abra solo no es haber descubierto el botón, que sigue latiendo.
  expect(await page.evaluate(() => window.__ZOO__!.planOpened())).toBe(false);
  expect(await log(page)).toContain('plan-bought');
  expect(await log(page)).not.toContain('plan-opened');
  await goTo(page, 'panda');
  expect(await log(page)).toEqual(expect.arrayContaining(['plan-go', 'plan-bought-go']));
  await arrives(page, 'panda');
  await openPlan(page);
  expect(await blinking(page)).toEqual([]);
  expect(await log(page)).toContain('plan-opened');
});

test('dos recintos en pantalla baja, girando el móvil: parpadean los dos, la ✕ no mueve a la cuidadora y queda el que no se visita', async ({ page }) => {
  await start(page, { size: [568, 320] });
  await enterShop(page);
  await buy(page, 'panda');
  await page.setViewportSize({ width: 640, height: 340 });
  await page.waitForTimeout(800);
  await buy(page, 'ovejas');
  await leaveShop(page);
  await planOpen(page);
  expect((await blinking(page)).sort()).toEqual(['ovejas', 'panda']);
  await page.setViewportSize({ width: 568, height: 320 });
  await page.waitForTimeout(800);
  expect((await blinking(page)).sort()).toEqual(['ovejas', 'panda']);
  expect((await log(page)).filter((e) => e === 'plan-bought')).toHaveLength(1);
  await closePlan(page);
  const before = await page.evaluate(() => window.__ZOO__!.keeperTile());
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => window.__ZOO__!.keeperTile())).toEqual(before);
  await openPlan(page);
  await goTo(page, 'panda');
  await arrives(page, 'panda');
  await openPlan(page);
  expect(await blinking(page)).toEqual(['ovejas']);
});

test('el acuario parpadea como un recinto más, y al entrar deja de ser nuevo', async ({ page }) => {
  await start(page);
  await enterShop(page);
  await buy(page, 'acuario');
  await leaveShop(page);
  await planOpen(page);
  expect(await blinking(page)).toEqual(['acuario']);
  await goTo(page, 'acuario');
  await expect.poll(() => scenes(page), { timeout: 90_000 }).toContain('Aquarium');
  expect(await newPens(page)).toEqual([]);
});

test('sin comprar, o con solo Luna o la clínica, el mapa no se abre', async ({ page }) => {
  await start(page);
  for (const item of [null, 'luna', 'clinic']) {
    await enterShop(page);
    if (item) await buy(page, item);
    await leaveShop(page);
    await page.waitForTimeout(3000);
    expect(await scenes(page), String(item)).not.toContain('Plan');
  }
});

test('con la vista de siempre no se abre', async ({ page }) => {
  await start(page, { vista: 'a' });
  await enterShop(page);
  await buy(page, 'panda');
  await leaveShop(page);
  await page.waitForTimeout(3000);
  expect(await scenes(page)).not.toContain('Plan');
});

for (const which of ['skip', 'learn'] as const)
  test(`con el aviso de una lección, primero el aviso; ${which === 'skip' ? 'saltado, el mapa' : 'aceptado, el mapa no se abre solo'}`, async ({ page }) => {
    await start(page, { extra: '&lecciones' });
    await enterShop(page);
    await buy(page, 'cerdos');
    await leaveShop(page);
    await expect.poll(() => scenes(page), { timeout: 20_000 }).toContain('TutorialOffer');
    expect(await scenes(page)).not.toContain('Plan');
    await page.waitForFunction((w) => window.__ZOO__!.tutorialOfferPos(w) !== null, which);
    const at = (await page.evaluate((w) => window.__ZOO__!.tutorialOfferPos(w), which))!;
    await page.mouse.click(at.x, at.y);
    if (which === 'skip') {
      await planOpen(page);
      expect(await blinking(page)).toEqual(['cerdos']);
      // Y una sola vez.
      await closePlan(page);
      await page.waitForTimeout(3000);
      expect(await scenes(page)).not.toContain('Plan');
    } else {
      await expect.poll(() => scenes(page)).toContain('Tutorial');
      await page.waitForTimeout(3000);
      expect(await scenes(page)).not.toContain('Plan');
    }
  });
