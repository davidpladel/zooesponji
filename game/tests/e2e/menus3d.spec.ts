import { expect, test, type Page } from '@playwright/test';
import type * as Phaser from 'phaser';

/** Los menús de madera y papel (`?vista=b`). Son código: salen también sin los dibujos importados. */
interface Box { x: number; y: number; w: number; h: number }
interface World extends Phaser.Scene { keeperOnScreen(): Box }
interface Lab { __GAME__: Phaser.Game }

const wooden = (page: Page): Promise<string[]> => page.evaluate(() => (window as unknown as Lab).__GAME__.textures.getTextureKeys().filter((k) => k.startsWith('madera-')));
const apart = (a: Box, b: Box): boolean => Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2;

async function enter(page: Page, vista: 'a' | 'b', size: [number, number] = [844, 390], extra = ''): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: size[0], height: size[1] });
  await page.goto(`/?sin-tutorial&vista=${vista}${extra}`);
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  await page.mouse.click(size[0] / 2, size[1] * 0.62);
  await page.waitForFunction(() => ['World', 'Hud'].every((s) => window.__ZOO__?.activeScenes().includes(s)));
  return errors;
}

test('con la vista de siempre no se cuela ni una pieza de madera', async ({ page }) => {
  const errors = await enter(page, 'a');
  await page.evaluate(() => window.__ZOO__!.toastAquariumLocked());
  await page.mouse.click(44, 390 - 44);
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.activeScenes())).toContain('Settings');
  expect(await wooden(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test('los botones de madera están en su sitio y se tocan', async ({ page }) => {
  const errors = await enter(page, 'b');
  expect((await wooden(page)).some((k) => k.startsWith('madera-disco-papel'))).toBe(true);
  expect(await page.evaluate(() => window.__ZOO__!.hudShopButtonPos())).toEqual({ x: 38, y: 100 });
  await page.mouse.click(110, 100);
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.activeScenes())).toContain('Plan');
  expect(errors).toEqual([]);
});

for (const size of [[568, 320], [1280, 800]] as [number, number][])
  test(`el aviso no tapa a la cuidadora ni las monedas (${size.join('×')})`, async ({ page }) => {
    await enter(page, 'b', size);
    await page.evaluate(() => window.__ZOO__!.toastAquariumLocked());
    // Ya crecido del todo.
    await page.waitForTimeout(400);
    const toast = (await page.evaluate(() => window.__ZOO__!.hudToastRect()))!;
    const keeper = await page.evaluate(() => ((window as unknown as Lab).__GAME__.scene.getScene('World') as World).keeperOnScreen());
    expect(apart(toast, keeper)).toBe(true);
    expect(apart(toast, { x: 66, y: 38, w: 100, h: 48 })).toBe(true);
    expect(toast.x - toast.w / 2).toBeGreaterThanOrEqual(0);
    expect(toast.x + toast.w / 2).toBeLessThanOrEqual(size[0]);
  });
