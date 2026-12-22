import { expect, test, type Page } from '@playwright/test';

test.setTimeout(180_000);

/**
 * Tutorial de montar a caballo (2.13.0, revisión de David del 2026-12-19: a su hijo le costó saber bajarse). Sin
 * palabras: la mano señala la silla de la valla del establo y, ya montada, el botón de la silla para bajarse.
 * Partida nueva sin el aviso de inicio (`?sin-tutorial`), con los avisos de las lecciones (`&lecciones`).
 */
async function startGame(page: Page, query = '/?sin-tutorial&lecciones'): Promise<void> {
  await page.goto(query);
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  const box = (await page.locator('canvas').first().boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.62);
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('World'));
}

async function tap(page: Page, pos: { x: number; y: number } | null): Promise<void> {
  expect(pos).not.toBeNull();
  const box = (await page.locator('canvas').first().boundingBox())!;
  await page.mouse.click(box.x + pos!.x, box.y + pos!.y);
}

async function buy(page: Page, ...items: string[]): Promise<void> {
  await page.evaluate(async (list) => {
    await window.__ZOO__!.addCoins(5000);
    for (const item of list) await window.__ZOO__!.buy(item);
  }, items);
}

/** Entra en la tienda y sale con ESC, sin comprar nada en ella. */
async function visitShop(page: Page): Promise<void> {
  await page.evaluate(() => window.__ZOO__!.openShop());
  await page.waitForFunction(() => window.__ZOO__!.shopCardScreenPos('pantera') !== null);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.__ZOO__?.activeScenes().includes('Shop'));
}

const offerLesson = (page: Page) => page.evaluate(() => window.__ZOO__!.tutorialOfferLesson());
const step = (page: Page) => page.evaluate(() => window.__ZOO__!.tutorialStep());
const log = (page: Page) => page.evaluate(() => window.__ZOO__!.busLog());
const ride = (page: Page) => page.evaluate(() => window.__ZOO__!.ride());

async function tapOffer(page: Page, which: 'learn' | 'skip'): Promise<void> {
  await page.waitForFunction((w) => window.__ZOO__!.tutorialOfferPos(w) !== null, which);
  await tap(page, await page.evaluate((w) => window.__ZOO__!.tutorialOfferPos(w), which));
}

/** La lección entera: la mano en la silla, se toca, sube; la mano en el botón, se toca, baja y se acaba. */
async function doLesson(page: Page): Promise<void> {
  await page.waitForFunction(() => window.__ZOO__!.tutorialLesson() === 'montar');
  expect(await step(page)).toBe('saddle');
  // Las huellas marcan el camino hasta la silla, como hasta un animal o la tienda (David, 2026-12-21).
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.tutorialTrailTiles().length), { timeout: 10_000 }).toBeGreaterThan(3);
  // Se mira la valla de cerca: la mano está en la silla.
  const tile = (await page.evaluate(() => window.__ZOO__!.fenceSaddleTile()))!;
  await page.evaluate(([x, y]) => window.__ZOO__!.lookAtTile(x, y), [tile.x, tile.y] as const);
  await page.waitForTimeout(400);
  const saddle = (await page.evaluate(() => window.__ZOO__!.fenceSaddlePos()))!;
  await expect.poll(async () => {
    const hand = await page.evaluate(() => window.__ZOO__!.tutorialHand());
    return hand ? Math.abs(hand.x - saddle.x) + Math.abs(hand.y - saddle.y) < 40 : false;
  }).toBe(true);
  await tap(page, saddle);
  await expect.poll(() => ride(page), { timeout: 90_000 }).toMatchObject({ via: 'valla' });
  // Ya montada, sin huellas.
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.tutorialTrailTiles().length)).toBe(0);
  // Ya montada: la mano en el botón de bajarse.
  await expect.poll(() => step(page)).toBe('dismount');
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.dismountButtonPos())).not.toBeNull();
  const button = (await page.evaluate(() => window.__ZOO__!.dismountButtonPos()))!;
  await expect.poll(async () => {
    const hand = await page.evaluate(() => window.__ZOO__!.tutorialHand());
    return hand ? Math.abs(hand.x - button.x) + Math.abs(hand.y - button.y) < 40 : false;
  }).toBe(true);
  await page.waitForTimeout(800);
  await tap(page, button);
  // El caballo la lleva al establo, se baja y se acaba la lección.
  await expect.poll(() => ride(page), { timeout: 90_000 }).toBeNull();
  await page.waitForFunction(() => window.__ZOO__!.tutorialLesson() === null);
}

test('el caso normal: al salir de la tienda con el establo, el aviso sin palabras; silla, sube, botón, baja y se acaba', async ({ page }) => {
  await startGame(page);
  await buy(page, 'establo');
  await visitShop(page);
  await page.waitForFunction(() => window.__ZOO__!.tutorialOfferLesson() === 'montar', null, { timeout: 10_000 });
  // Segunda prueba de David (2026-12-20): el dibujo es el caballo con la silla en el lomo (el de David o, mientras
  // no llega, compuesto con el caballo del juego), no un emoji con la silla en la cabeza.
  // Sin los dibujos importados (GitHub) no hay dibujo que componer y sale el emoji.
  const picture = await page.evaluate(() => window.__ZOO__!.tutorialOfferPicture());
  if (await page.evaluate(() => window.__ZOO__!.artMode())) expect(picture).toMatch(/^(caballos-aviso-montar|ride-offer-icon)$/);
  else expect(picture).toBeNull();
  await tapOffer(page, 'learn');
  await doLesson(page);
  const events = await log(page);
  for (const e of ['tutorial-offered', 'tutorial-answered', 'tutorial-started', 'tutorial-step', 'ride-started', 'ride-ended', 'tutorial-ended']) expect(events).toContain(e);
  // Ya salió: no vuelve.
  await visitShop(page);
  await page.waitForTimeout(2000);
  expect(await offerLesson(page)).toBeNull();
});

test('saltarse el aviso: no empieza la lección y no vuelve a salir', async ({ page }) => {
  await startGame(page);
  await buy(page, 'establo');
  await visitShop(page);
  await page.waitForFunction(() => window.__ZOO__!.tutorialOfferLesson() === 'montar', null, { timeout: 10_000 });
  await tapOffer(page, 'skip');
  await page.waitForFunction(() => window.__ZOO__!.tutorialOfferLesson() === null);
  expect(await page.evaluate(() => window.__ZOO__!.tutorialLesson())).toBeNull();
  // Otra partida otro día: tampoco.
  await startGame(page, '/?sin-tutorial&lecciones=rapido');
  await page.waitForTimeout(4000);
  expect(await offerLesson(page)).toBeNull();
});

test('partida vieja con el establo y sin otras lecciones pendientes: el aviso sale al empezar a jugar', async ({ page }) => {
  await startGame(page);
  await buy(page, 'establo');
  // Sin pasar por la tienda no sale.
  await page.waitForTimeout(1500);
  expect(await offerLesson(page)).toBeNull();
  // Otra partida otro día (`lecciones=rapido`: espera 1 s en vez de 20).
  await startGame(page, '/?sin-tutorial&lecciones=rapido');
  await page.waitForFunction(() => window.__ZOO__!.tutorialOfferLesson() === 'montar', null, { timeout: 15_000 });
  await tapOffer(page, 'learn');
  await doLesson(page);
});

test('no sale justo después de otro aviso: tras el de la clínica espera su rato', async ({ page }) => {
  await startGame(page);
  await buy(page, 'clinic', 'establo');
  await visitShop(page);
  await page.waitForFunction(() => window.__ZOO__!.tutorialOfferLesson() === 'clinica', null, { timeout: 10_000 });
  await tapOffer(page, 'skip');
  await page.waitForFunction(() => window.__ZOO__!.tutorialOfferLesson() === null);
  // Al rato que tardaba el de la clínica tras la limpieza (menos de 1 s), aún no.
  await page.waitForTimeout(5000);
  expect(await offerLesson(page)).toBeNull();
  // Pasados unos 20 s de juego, sí.
  await page.waitForFunction(() => window.__ZOO__!.tutorialOfferLesson() === 'montar', null, { timeout: 40_000 });
});

test('pantalla baja apaisada (568×320): el aviso cabe y la lección se hace', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await startGame(page);
  await buy(page, 'establo');
  await visitShop(page);
  await page.waitForFunction(() => window.__ZOO__!.tutorialOfferLesson() === 'montar', null, { timeout: 10_000 });
  for (const which of ['learn', 'skip'] as const) {
    const at = (await page.evaluate((w) => window.__ZOO__!.tutorialOfferPos(w), which))!;
    expect(at.x).toBeGreaterThan(0);
    expect(at.x).toBeLessThan(568);
    expect(at.y).toBeGreaterThan(0);
    expect(at.y).toBeLessThan(320);
  }
  await tapOffer(page, 'learn');
  await doLesson(page);
});
