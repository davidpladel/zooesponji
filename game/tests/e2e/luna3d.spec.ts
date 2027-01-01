import { existsSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

// Escrita el 2026-12-26 y aún sin pasar: va en la tanda final de la 2.14.0.
test.skip(!existsSync('public/art/3d-luna-paseo.webp'), 'GitHub no tiene los dibujos');
test.setTimeout(150_000);

const luna = (page: Page) => page.evaluate(() => window.__ZOO__!.luna3d());

async function start(page: Page, query = '/?mapa=antes&sin-tutorial'): Promise<void> {
  await page.goto(query);
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.62);
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('World'));
}

async function buyLuna(page: Page): Promise<void> {
  await page.evaluate(() => window.__ZOO__!.addCoins(5000));
  expect(await page.evaluate(() => window.__ZOO__!.buy('luna'))).toBe(true);
}

for (const query of ['/?mapa=antes&sin-tutorial', '/?mapa=antes&sin-tutorial&vista=b']) {
  test(`en el parque sale en 3D, anda detrás de la cuidadora y, parada, se sienta (${query})`, async ({ page }) => {
    await start(page, query);
    expect(await luna(page)).toBeNull();
    await buyLuna(page);
    await expect.poll(() => luna(page), { timeout: 15_000 }).toMatch(/^contenta/);
    expect(await page.evaluate(() => window.__ZOO__!.goToTile(47, 40))).toBe(true);
    await expect.poll(() => luna(page), { timeout: 20_000, intervals: [100] }).toMatch(/^(anda|corre)-/);
    await expect.poll(() => luna(page), { timeout: 60_000 }).toMatch(/^sentada/);
  });
}

test('tocarla en el parque la pone contenta y no mueve a la cuidadora; tocar al lado, sí la mueve', async ({ page }) => {
  await start(page);
  await buyLuna(page);
  // Que se le pase la alegría de llegar.
  await expect.poll(() => luna(page), { timeout: 20_000 }).toMatch(/^sentada/);
  const before = await page.evaluate(() => window.__ZOO__!.keeperPosition());
  const at = await page.evaluate(() => {
    const pet = window.__ZOO__!.petPosition()!;
    const corner = window.__ZOO__!.tileToScreen(Math.floor(pet.x / 16), Math.floor(pet.y / 16))!;
    const next = window.__ZOO__!.tileToScreen(Math.floor(pet.x / 16) + 1, Math.floor(pet.y / 16))!;
    return { x: corner.x + ((pet.x % 16) / 16 - 0.5) * (next.x - corner.x), y: corner.y };
  });
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + at.x, box.y + at.y);
  await expect.poll(() => luna(page), { timeout: 5_000, intervals: [100] }).toMatch(/^contenta/);
  expect(await page.evaluate(() => window.__ZOO__!.keeperPosition())).toEqual(before);
  await page.mouse.click(box.x + at.x + 160, box.y + at.y);
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.keeperPosition())).not.toEqual(before);
});

test('en la tienda y en la clínica entra en 3D y curiosea', async ({ page }) => {
  await start(page);
  await buyLuna(page);
  await page.evaluate(() => window.__ZOO__!.openShop());
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Shop'));
  await expect.poll(() => luna(page), { timeout: 20_000, intervals: [100] }).toMatch(/^anda-/);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.__ZOO__?.activeScenes().includes('Shop'));
  await expect.poll(() => luna(page)).not.toBeNull();
  await page.evaluate(() => window.__ZOO__!.giveClinic());
  await page.evaluate(() => window.__ZOO__!.openClinic());
  await page.waitForFunction(() => window.__ZOO__!.clinicBeds() !== null);
  await expect.poll(() => luna(page), { timeout: 20_000, intervals: [100] }).toMatch(/^anda-/);
});

test('si su hoja no llega, no se ve nada en su sitio, y el juego sigue', async ({ page }) => {
  await page.route('**/3d-luna-*', (route) => route.abort());
  await start(page);
  await buyLuna(page);
  await page.waitForTimeout(3000);
  expect(await luna(page)).toBeNull();
  expect(await page.evaluate(() => window.__ZOO__!.petPosition())).not.toBeNull();
});
