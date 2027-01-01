import { expect, test, type Page } from '@playwright/test';
import type * as Phaser from 'phaser';

/** Un animal pegado a un árbol o a una roca: ella se para lo más cerca que puede y la ventana se abre igual. */
test.setTimeout(120_000);
interface Vec { x: number; y: number }
interface Guts { pens: { pens: { id: string; animals: { residentId: string; roam: { pos: Vec; target: Vec | null; rest: number }; walker: { moveTo(x: number, y: number): void } }[] }[] } }

async function enter(page: Page): Promise<void> {
  await page.goto('/?mapa=antes&sin-tutorial');
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.62);
  await page.waitForFunction(() => ['World', 'Hud'].every((s) => window.__ZOO__?.activeScenes().includes(s)));
  await page.evaluate(async () => {
    await window.__ZOO__!.addCoins(3000);
    if (!(await window.__ZOO__!.buy('elefantes-asiaticos'))) throw new Error('No se han podido comprar los elefantes');
  });
}
/** Raja, donde el árbol no deja llegar a menos de 25 px, y se le toca. */
const tapBehindTree = (page: Page): Promise<boolean> =>
  page.evaluate(() => {
    const world = (window as unknown as { __GAME__: Phaser.Game }).__GAME__.scene.getScene('World') as unknown as Guts;
    const raja = world.pens.pens.find((p) => p.id === 'elefantes-asiaticos')!.animals.find((a) => a.residentId === 'raja')!;
    const at = { x: 1168, y: 128 };
    raja.walker.moveTo(at.x, at.y);
    raja.roam = { ...raja.roam, pos: at, target: null, rest: 1e9 };
    return window.__ZOO__!.feedResident('raja');
  });

test('sucio y pegado a un árbol: se abre la limpieza', async ({ page }) => {
  await enter(page);
  await page.evaluate(() => window.__ZOO__!.forceSoil('raja'));
  expect(await tapBehindTree(page)).toBe(true);
  await page.waitForFunction(() => window.__ZOO__!.activeScenes().includes('Clean'), null, { timeout: 60_000 });
});

test('limpio y pegado a un árbol: se abre la comida', async ({ page }) => {
  await enter(page);
  expect(await tapBehindTree(page)).toBe(true);
  await page.waitForFunction(() => window.__ZOO__!.activeScenes().includes('Feed'), null, { timeout: 60_000 });
});
