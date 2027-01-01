import { expect, test, type Page } from '@playwright/test';

/**
 * Los carteles del zoo abren las hojas de sus animales y cuántos se tienen (spec 2026-12-25-carteles-recintos-design.md). Con la vista nueva y el
 * zoo grande; sin los dibujos importados (GitHub) salen los de siempre y vale igual, menos lo que diga cada prueba.
 */
test.setTimeout(150_000);

type Kind = 'pen' | 'zone';
const NEW = 'vista=b&mapa=grande';

async function start(page: Page, query = `sin-tutorial&${NEW}`): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`/?${query}`);
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'), undefined, { timeout: 120_000 });
  const box = (await page.locator('canvas').first().boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.62);
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('World'));
  return errors;
}
const scenes = (page: Page) => page.evaluate(() => window.__ZOO__!.activeScenes());
const log = (page: Page) => page.evaluate(() => window.__ZOO__!.busLog());
const sheet = (page: Page) => page.evaluate(() => window.__ZOO__!.signPage());
const count = (page: Page) => page.evaluate(() => window.__ZOO__!.signCount());
const times = (events: string[], name: string): number => events.filter((e) => e === name).length;
const book = (page: Page) => page.evaluate(() => JSON.stringify(window.__ZOO__!.bookState()));

async function open(page: Page, kind: Kind, id: string): Promise<void> {
  await page.evaluate(([k, i]) => window.__ZOO__!.openSign(k as 'pen' | 'zone', i!), [kind, id]);
  await page.waitForFunction(() => window.__ZOO__!.signPage() !== null);
}
/** Pasa hojas hasta esa. */
async function goTo(page: Page, id: string): Promise<void> {
  const all = await page.evaluate(() => window.__ZOO__!.signPages());
  for (let i = all.indexOf((await sheet(page))!); i < all.indexOf(id); i++) await page.evaluate(() => window.__ZOO__!.signNext());
  expect(await sheet(page)).toBe(id);
}
async function closed(page: Page): Promise<void> {
  await page.waitForFunction(() => !window.__ZOO__!.activeScenes().includes('Sign') && window.__ZOO__!.activeScenes().includes('World'));
}
/** Lleva la cámara (y a ella) a `tiles` casillas del cartel y lo toca. */
async function tapSign(page: Page, kind: Kind, id: string): Promise<void> {
  const canvas = (await page.locator('canvas').first().boundingBox())!;
  const at = await page.evaluate(([k, i]) => window.__ZOO__!.signPos(k as 'pen' | 'zone', i!), [kind, id]);
  expect(at).not.toBeNull();
  await page.mouse.click(canvas.x + at!.x, canvas.y + at!.y);
}
/** Pone a la cuidadora en una casilla, sin andar. */
async function putKeeper(page: Page, x: number, y: number): Promise<void> {
  await page.evaluate(([tx, ty]) => {
    const world = window.__GAME__!.scene.getScene('World') as unknown as { keeper: { moveTo(x: number, y: number): void }; cameras: { main: { centerOn(x: number, y: number): void } } };
    world.keeper.moveTo(tx! * 16 + 8, ty! * 16 + 8);
    world.cameras.main.centerOn(tx! * 16 + 8, ty! * 16 + 8);
  }, [x, y]);
  await page.waitForTimeout(400);
}
const position = (page: Page) => page.evaluate(() => window.__ZOO__!.keeperPosition());

test('las cabras, con 3 de 5: solo ellas, y el recuento con tres en color y dos en silueta', async ({ page }) => {
  const errors = await start(page);
  await page.evaluate(() => window.__ZOO__!.setCounts({ cabra: 3 }));
  await open(page, 'pen', 'cabra');
  expect(await page.evaluate(() => window.__ZOO__!.signPages())).toEqual(['gordi', 'nube', 'galleta', 'tolon', 'chispa', 'count-cabra']);
  expect(await sheet(page)).toBe('gordi');
  await goTo(page, 'count-cabra');
  expect((await count(page))!.drawings.map((d) => d.owned)).toEqual([true, true, true, false, false]);
  expect(await page.evaluate(() => window.__ZOO__!.signText())).toContain('3 de 5');
  // En la última ya no hay más.
  await page.evaluate(() => window.__ZOO__!.signNext());
  expect(await sheet(page)).toBe('count-cabra');
  expect(errors).toEqual([]);
});

test('una jaula sin comprar se abre igual: todo en silueta y ninguno', async ({ page }) => {
  await start(page);
  await open(page, 'pen', 'panda');
  await goTo(page, 'count-panda');
  expect((await count(page))!.drawings.every((d) => !d.owned)).toBe(true);
  expect(await page.evaluate(() => window.__ZOO__!.signText())).toContain('0 de 3');
});

test('la granja: desde su portadilla, todas sus especies, y no se pasa a otra zona', async ({ page }) => {
  await start(page);
  await open(page, 'zone', 'granja');
  expect(await sheet(page)).toBe('chapter-granja');
  const all = await page.evaluate(() => window.__ZOO__!.signPages());
  expect(all.filter((id) => id.startsWith('count-')).sort()).toEqual(['count-caballo', 'count-cerdo', 'count-gallina', 'count-gallo', 'count-oveja', 'count-pato']);
  expect(all.filter((id) => id.startsWith('chapter-'))).toEqual(['chapter-granja']);
});

for (const [how, close] of [
  ['Escape', (page: Page) => page.keyboard.press('Escape')],
  ['el botón atrás', (page: Page) => page.evaluate(() => window.__ZOO__!.back())],
] as const) {
  test(`se cierra con ${how} y se vuelve al zoo, sin avisos ni anuncios`, async ({ page }) => {
    await start(page);
    await page.evaluate(() => window.__ZOO__!.adsFake('visto'));
    await page.evaluate(() => window.__ZOO__!.adsAdvance(3600));
    await open(page, 'pen', 'leon');
    await close(page);
    await closed(page);
    await page.waitForTimeout(2500);
    expect((await scenes(page)).filter((s) => ['AdOffer', 'PollNotice', 'Quit'].includes(s))).toEqual([]);
    expect(times(await log(page), 'sign-closed')).toBe(1);
  });
}

test('al cambiar el tamaño sigue en la misma hoja y no cuenta como abrirlo otra vez', async ({ page }) => {
  await start(page);
  await open(page, 'pen', 'cabra');
  await goTo(page, 'galleta');
  await page.setViewportSize({ width: 915, height: 412 });
  await page.waitForTimeout(1000);
  await expect.poll(() => sheet(page)).toBe('galleta');
  expect(times(await log(page), 'sign-opened')).toBe(1);
});

test('no toca nada del libro: ni por dónde iba, ni lo leído, ni sus avisos', async ({ page }) => {
  await start(page);
  const before = await book(page);
  await open(page, 'pen', 'cabra');
  await goTo(page, 'count-cabra');
  await page.keyboard.press('Escape');
  await closed(page);
  expect(await book(page)).toBe(before);
  expect((await log(page)).filter((e) => e.startsWith('book-'))).toEqual([]);
  // El de siempre se abre entero, por su primera hoja.
  await page.evaluate(() => window.__ZOO__!.openBook());
  await expect.poll(() => page.evaluate(() => window.__ZOO__!.bookPage())).toBe('cover');
});

test('se abre tocándolo de lejos y, al cerrar, ella sigue donde estaba; dos toques seguidos, una ventana', async ({ page }) => {
  await start(page);
  // Cerca de la puerta del acuario: su cartel queda en pantalla.
  await putKeeper(page, 20, 91);
  const before = await position(page);
  await tapSign(page, 'pen', 'acuario');
  await page.waitForFunction(() => window.__ZOO__!.signPage() === 'burbuja');
  await page.keyboard.press('Escape');
  await closed(page);
  await page.waitForTimeout(800);
  expect(await position(page)).toEqual(before);
  await page.evaluate(() => { window.__ZOO__!.openSign('pen', 'acuario'); window.__ZOO__!.openSign('pen', 'acuario'); });
  await page.waitForFunction(() => window.__ZOO__!.signPage() !== null);
  expect(await page.evaluate(() => window.__GAME__!.scene.isPaused('World'))).toBe(true);
});

test('una jaula cerrada: tocar su cartel no dice «Cómpralo en la tienda»', async ({ page }) => {
  await start(page);
  await putKeeper(page, 93, 78);
  await tapSign(page, 'pen', 'panda');
  await page.waitForFunction(() => window.__ZOO__!.signPage() === 'mochi');
  expect(await log(page)).not.toContain('locked-tap');
});

test('mientras se aprende a jugar no se abre: ella va hacia allí', async ({ page }) => {
  await start(page);
  await page.evaluate(() => window.__ZOO__!.openTutorial(['inicio']));
  await page.waitForFunction(() => window.__ZOO__!.activeScenes().includes('Tutorial'));
  await putKeeper(page, 20, 91);
  await tapSign(page, 'pen', 'acuario');
  await page.waitForTimeout(800);
  expect(await scenes(page)).not.toContain('Sign');
});

for (const locale of ['es-ES', 'ar'] as const) {
  test.describe(`pantalla baja apaisada (${locale})`, () => {
    test.use({ viewport: { width: 568, height: 320 }, locale });
    test('los cinco dibujos caben en fila sin pisarse; en árabe, de derecha a izquierda', async ({ page }) => {
      await start(page);
      await page.evaluate(() => window.__ZOO__!.setCounts({ cabra: 5 }));
      await open(page, 'pen', 'cabra');
      await goTo(page, 'count-cabra');
      const { drawings } = (await count(page))!;
      expect(drawings).toHaveLength(5);
      const xs = drawings.map((d) => d.x);
      expect(xs).toEqual([...xs].sort((a, b) => (locale === 'ar' ? b - a : a - b)));
      const row = [...drawings].sort((a, b) => a.x - b.x);
      row.slice(1).forEach((d, i) => expect(d.x - d.width / 2).toBeGreaterThanOrEqual(row[i]!.x + row[i]!.width / 2));
      expect(row[0]!.x - row[0]!.width / 2).toBeGreaterThan(0);
      expect(row[4]!.x + row[4]!.width / 2).toBeLessThan(568);
    });
  });
}
