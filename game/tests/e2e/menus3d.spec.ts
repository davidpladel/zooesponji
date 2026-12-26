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

interface Drawn { key: string; frame: string; filled: boolean }
/** Lo que hay pintado en el libro (también dentro de las fichas): textura, recorte y si es una silueta. */
const inBook = (page: Page): Promise<Drawn[]> =>
  page.evaluate(() => {
    const out: { key: string; frame: string; filled: boolean }[] = [];
    const walk = (list: Phaser.GameObjects.GameObject[]): void => {
      for (const o of list) {
        const image = o as Phaser.GameObjects.Image & { list?: Phaser.GameObjects.GameObject[] };
        if (image.list) walk(image.list);
        // 1: el modo de tinte que tapa el dibujo con un solo color.
        else if (image.texture && image.visible) out.push({ key: image.texture.key, frame: String(image.frame.name), filled: image.tintMode === 1 });
      }
    };
    walk((window as unknown as Lab).__GAME__.scene.getScene('Book').children.list);
    return out;
  });
const portraitsIn = (page: Page): Promise<boolean> => page.evaluate(() => (window as unknown as Lab).__GAME__.textures.exists('madera-retratos'));
async function needsArt(page: Page): Promise<void> {
  const manifest = await page.request.get('/art/manifest.json');
  test.skip(!manifest.ok() || !(await manifest.json()).retratos, 'Solo con los dibujos importados');
}
async function openBook(page: Page, id: string): Promise<void> {
  await page.evaluate((p) => window.__ZOO__!.openBook(p), id);
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.bookPage())).toBe(id);
}

test('libro: el animal sale con su retrato en 3D, el que falta en silueta con la tiendita, y al cerrar se sueltan', async ({ page }) => {
  await needsArt(page);
  const errors = await enter(page, 'b', [844, 390], '&mapa=grande');
  await openBook(page, 'gordi');
  await expect.poll(async () => (await inBook(page)).filter((d) => d.key === 'madera-retratos')).toEqual([{ key: 'madera-retratos', frame: 'cabra-gordi', filled: false }]);
  // Al llegar los retratos se repinta, pero la página se cuenta una vez.
  expect((await page.evaluate(() => window.__ZOO__!.busLog())).filter((e) => e === 'book-page-shown')).toHaveLength(1);
  await page.evaluate(() => window.__ZOO__!.bookNext());
  await expect.poll(async () => (await inBook(page)).filter((d) => d.key === 'madera-retratos')).toEqual([{ key: 'madera-retratos', frame: 'cabra', filled: true }]);
  expect((await inBook(page)).some((d) => d.key.includes('tienda_fachada'))).toBe(true);
  await page.keyboard.press('Escape');
  await expect.poll(() => portraitsIn(page)).toBe(false);
  expect(errors).toEqual([]);
});

test('libro: tocar la ficha de la granja lleva a su portadilla, y al cambiar de tamaño sigue en su página', async ({ page }) => {
  await needsArt(page);
  const errors = await enter(page, 'b', [568, 320], '&mapa=grande');
  await openBook(page, 'index');
  const card = (await page.evaluate(() => window.__ZOO__!.bookIndexPos('granja')))!;
  await page.mouse.click(card.x, card.y);
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.bookPage())).toBe('chapter-granja');
  expect((await inBook(page)).filter((d) => d.key.includes('jaula_'))).toHaveLength(4);
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(800);
  expect(await page.evaluate(() => window.__ZOO__!.bookPage())).toBe('chapter-granja');
  expect(errors).toEqual([]);
});

test('mapa: la cabeza de la cuidadora está donde ella, y tocar los pandas la lleva a su puerta', async ({ page }) => {
  await needsArt(page);
  const errors = await enter(page, 'b', [844, 390], '&mapa=grande');
  await page.evaluate(() => window.__ZOO__!.setCounts({ panda: 1 }));
  const door = (await page.evaluate(() => window.__ZOO__!.gateApproachTile('panda')))!;
  await page.mouse.click(110, 100);
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.plan())).not.toBeNull();
  const { keeper } = (await page.evaluate(() => window.__ZOO__!.plan()))!;
  const head = await page.evaluate(() =>
    ((window as unknown as Lab).__GAME__.scene.getScene('Plan').children.list as Phaser.GameObjects.Image[]).filter((o) => o.texture?.key.startsWith('3d-cuidadora-parque-cabeza')).map(({ x, y }) => ({ x, y })),
  );
  expect(head).toEqual([{ x: keeper.x, y: keeper.y }]);
  const panda = (await page.evaluate(() => window.__ZOO__!.planPlacePos('panda')))!;
  await page.mouse.click(panda.x, panda.y);
  await expect
    .poll(async () => {
      const at = await page.evaluate(() => window.__ZOO__!.keeperTile());
      return at ? Math.abs(at.x - door.x) + Math.abs(at.y - door.y) : 99;
    }, { timeout: 90_000 })
    .toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});

for (const size of [[568, 320], [1280, 800], [1024, 768]] as [number, number][])
  test(`portada: el arco se ve entero, ▶ entra y su fondo se suelta (${size.join('×')})`, async ({ page }) => {
    await needsArt(page);
    await page.setViewportSize({ width: size[0], height: size[1] });
    await page.goto('/?sin-tutorial&vista=b');
    await page.waitForFunction(() => window.__ZOO__?.titlePlayPos());
    const bg = await page.evaluate(() => {
      const image = ((window as unknown as Lab).__GAME__.scene.getScene('Title').children.list as Phaser.GameObjects.Image[]).find((o) => o.texture?.key === 'title-bg-3d')!;
      return { left: image.x - image.displayWidth / 2, top: image.y, w: image.displayWidth, h: image.displayHeight };
    });
    // El arco ocupa ese trozo del dibujo (`portada_fondo.py`).
    expect(bg.left + bg.w * 0.365).toBeGreaterThanOrEqual(0);
    expect(bg.left + bg.w * 0.635).toBeLessThanOrEqual(size[0]);
    expect(bg.top + bg.h * 0.17).toBeGreaterThanOrEqual(0);
    expect(bg.top + bg.h * 0.63).toBeLessThanOrEqual(size[1]);
    const play = (await page.evaluate(() => window.__ZOO__!.titlePlayPos()))!;
    await page.mouse.click(play.x, play.y);
    await expect.poll(() => page.evaluate(() => window.__ZOO__!.activeScenes())).toContain('World');
    expect(await page.evaluate(() => (window as unknown as Lab).__GAME__.textures.exists('title-bg-3d'))).toBe(false);
  });

test('ajustes: la música apagada queda en gris y tachada; al encenderla, no', async ({ page }) => {
  await enter(page, 'b');
  await page.mouse.click(44, 390 - 44);
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.activeScenes())).toContain('Settings');
  const look = () =>
    page.evaluate(() => {
      const scene = (window as unknown as Lab).__GAME__.scene.getScene<Phaser.Scene & { toggles: Map<string, Phaser.GameObjects.Container> }>('Settings');
      const chip = scene.toggles.get('music')!;
      return { on: chip.getData('on') as boolean, slashed: chip.list.some((o) => o.type === 'Graphics') };
    });
  const at = await page.evaluate(() => (window as unknown as Lab).__GAME__.scene.getScene<Phaser.Scene & { togglePos(k: string): { x: number; y: number } }>('Settings').togglePos('music'));
  const first = await look();
  expect(first.slashed).toBe(!first.on);
  await page.mouse.click(at.x, at.y);
  await expect.poll(look).toEqual({ on: !first.on, slashed: first.on });
});

for (const lesson of ['inicio', 'limpieza', 'clinica', 'montar'])
  test(`el aviso de aprender (${lesson}) no lleva letras, y ✕ vuelve al parque`, async ({ page }) => {
    await needsArt(page);
    const errors = await enter(page, 'b');
    await page.evaluate((l) => {
      const world = (window as unknown as Lab).__GAME__.scene.getScene('World');
      world.scene.pause();
      world.scene.launch('TutorialOffer', { lesson: l });
    }, lesson);
    await page.waitForFunction(() => window.__ZOO__!.tutorialOfferPos('skip') !== null);
    const parts = () => page.evaluate(() => {
      const list: { type: string; texture?: { key: string }; list?: { type: string }[] }[] = (window as unknown as Lab).__GAME__.scene.getScene('TutorialOffer').children.list as never;
      return { texts: list.flatMap((o) => [o, ...(o.list ?? [])]).filter((o) => o.type === 'Text').length, animal: list.some((o) => o.texture?.key === 'madera-retratos') };
    });
    await expect.poll(parts).toEqual({ texts: 0, animal: true });
    const skip = (await page.evaluate(() => window.__ZOO__!.tutorialOfferPos('skip')))!;
    await page.mouse.click(skip.x, skip.y);
    await expect.poll(() => page.evaluate(() => window.__ZOO__!.activeScenes())).not.toContain('TutorialOffer');
    expect(await page.evaluate(() => window.__ZOO__!.activeScenes())).toContain('World');
    expect(errors).toEqual([]);
  });
