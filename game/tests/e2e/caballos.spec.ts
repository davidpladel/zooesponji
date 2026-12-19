import { expect, test, type Page } from '@playwright/test';

// Bloque 2 de la 2.13.0: montar a caballo (spec 2026-12-19). Una prueba por caso de la spec.
test.setTimeout(180_000);

const watched = new WeakSet<Page>();

async function startGame(page: Page): Promise<void> {
  if (!watched.has(page)) {
    watched.add(page);
    page.on('pageerror', (e) => console.log('ERROR DEL JUEGO:', e.message, e.stack));
  }
  await page.goto('/?sin-tutorial');
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  const box = (await page.locator('canvas').first().boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.62);
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('World'));
}

const scenes = (page: Page) => page.evaluate(() => window.__ZOO__!.activeScenes());
const log = (page: Page) => page.evaluate(() => window.__ZOO__!.busLog());
const ride = (page: Page) => page.evaluate(() => window.__ZOO__!.ride());
const stable = (page: Page) => page.evaluate(() => window.__ZOO__!.horsesInStable());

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
