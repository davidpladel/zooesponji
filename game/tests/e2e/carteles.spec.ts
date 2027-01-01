import { expect, test, type Page } from '@playwright/test';
import type * as Phaser from 'phaser';

/** Los nombres, precios y candados del mapa no tapan a la cuidadora: se transparentan mientras está detrás. */
interface World extends Phaser.Scene {
  keeper: { x: number; y: number; moveTo(x: number, y: number): void };
  clinic: { info: { x: number; y: number; width: number; height: number } };
  signAlphas(): number[];
}
interface Lab { __GAME__: Phaser.Game }

async function enter(page: Page, vista: 'a' | 'b'): Promise<void> {
  await page.goto(`/?sin-tutorial&vista=${vista}`);
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.62);
  await page.waitForFunction(() => ['World', 'Hud'].every((s) => window.__ZOO__?.activeScenes().includes(s)));
}
const alphas = (page: Page) => page.evaluate(() => ((window as unknown as Lab).__GAME__.scene.getScene('World') as World).signAlphas());
/** Se pone a `down` px por debajo de la fachada de la clínica, en su centro. */
const stand = (page: Page, down: number) =>
  page.evaluate((d) => {
    const w = (window as unknown as Lab).__GAME__.scene.getScene('World') as World;
    const { x, y, width, height } = w.clinic.info;
    w.keeper.moveTo(x + width / 2, y + height + d);
  }, down);

for (const vista of ['a', 'b'] as const) {
  test(`delante del candado de la clínica se la ve, y al irse el precio vuelve a verse entero (vista ${vista})`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await enter(page, vista);
    await expect.poll(async () => (await alphas(page)).filter((a) => a < 1).length).toBe(0);
    await stand(page, 14);
    await expect.poll(async () => (await alphas(page)).filter((a) => a < 1)).toEqual([0.45]);
    await stand(page, 70);
    await expect.poll(async () => (await alphas(page)).filter((a) => a < 1).length).toBe(0);
    expect(errors).toEqual([]);
  });
}
