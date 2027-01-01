import { expect, test, type Page } from '@playwright/test';
import type * as Phaser from 'phaser';
import { COSAS, MEDICINE_COSA, TOOL_COSA, TRAIL_COSA, type CosaName } from '../../src/core/cosas';

/** Comidas, medicinas, caritas y señales en 3D (`?vista=b`): cada una, la pieza de su hoja, y ningún emoji haciendo de dibujo. */
test.setTimeout(120_000);
interface Lab { __GAME__: Phaser.Game }
interface Sheet { nombres: string[]; punta?: Record<string, [number, number]> }
interface Drawn { cosa: string | null; x: number; y: number }
const EMOJI = /\p{Extended_Pictographic}/u;

/** Entra en el parque con la vista nueva. Sin los dibujos importados (GitHub) no hay nada que mirar. */
async function enter(page: Page): Promise<{ errors: string[]; sheets: string[][]; tips: Record<string, [number, number]> }> {
  const manifest = await page.request.get('/art/manifest.json');
  const sheets = manifest.ok() ? ((await manifest.json()) as { cosas?: Sheet[] }).cosas : undefined;
  test.skip(!sheets?.length, 'Solo con las cosas en 3D importadas');
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto(`/?sin-tutorial&vista=b`);
  await page.waitForFunction(() => window.__ZOO__?.activeScenes().includes('Title'));
  await page.mouse.click(422, 390 * 0.62);
  await page.waitForFunction(() => ['World', 'Hud'].every((s) => window.__ZOO__?.activeScenes().includes(s)));
  return { errors, sheets: sheets!.map((s) => s.nombres), tips: Object.assign({}, ...sheets!.map((s) => s.punta ?? {})) };
}

/** Las piezas que se ven en una escena, también dentro de los grupos, y los textos con emoji. */
async function seen(page: Page, scene: string, sheets: string[][]): Promise<{ cosas: Drawn[]; emojis: string[] }> {
  const raw = await page.evaluate((name) => {
    const cosas: { sheet: number; frame: number | 'moneda0'; x: number; y: number }[] = [];
    const texts: string[] = [];
    const walk = (list: Phaser.GameObjects.GameObject[]): void => {
      for (const o of list) {
        const image = o as Phaser.GameObjects.Image & { list?: Phaser.GameObjects.GameObject[]; text?: string };
        if (!image.visible) continue;
        if (image.list) walk(image.list);
        else if (typeof image.text === 'string') texts.push(image.text);
        else {
          // «moneda-justa» es la moneda de frente (moneda0) recortada sin margen: la que va junto a un número.
          const m = /^madera-cosas-(\d+)-(\d+|moneda-justa)-\d+/.exec(image.texture?.key ?? '');
          if (m) cosas.push({ sheet: Number(m[1]), frame: m[2] === 'moneda-justa' ? 'moneda0' : Number(m[2]), x: image.x, y: image.y });
        }
      }
    };
    walk((window as unknown as Lab).__GAME__.scene.getScene(name).children.list);
    return { cosas, texts };
  }, scene);
  return { cosas: raw.cosas.map((c) => ({ cosa: typeof c.frame === 'string' ? c.frame : (sheets[c.sheet]?.[c.frame] ?? null), x: c.x, y: c.y })), emojis: raw.texts.filter((t) => EMOJI.test(t)) };
}
const names = async (page: Page, scene: string, sheets: string[][]): Promise<(string | null)[]> => (await seen(page, scene, sheets)).cosas.map((c) => c.cosa);
const active = (page: Page, scene: string): Promise<unknown> => page.waitForFunction((s) => window.__ZOO__!.activeScenes().includes(s), scene);

test('están todas las piezas en las hojas', async ({ page }) => {
  const { sheets } = await enter(page);
  expect(COSAS.filter((name) => !sheets.flat().includes(name))).toEqual([]);
});

for (const [pen, resident] of [['cabra', 'gordi'], ['cerdos', 'rosita']] as const)
  test(`comer (${pen}): la bandeja, con la comida nueva`, async ({ page }) => {
    const { errors, sheets } = await enter(page);
    await page.evaluate(async ([p, r]) => {
      await window.__ZOO__!.addCoins(5000);
      // Las cabras vienen con el zoo; los cerdos se compran.
      if (p !== 'cabra') await window.__ZOO__!.buy(p);
      window.__ZOO__!.openFeed(r);
    }, [pen, resident] as const);
    await active(page, 'Feed');
    await expect.poll(async () => (await names(page, 'Feed', sheets)).length).toBeGreaterThanOrEqual(3);
    expect((await seen(page, 'Feed', sheets)).emojis).toEqual([]);
    expect(errors).toEqual([]);
  });

for (const lang of ['es', 'ar'])
  test.describe(`en ${lang}`, () => {
    // El juego coge el idioma del móvil.
    test.use({ locale: lang });
    test(`comer: las tres reacciones llevan su carita al lado de la frase (${lang})`, async ({ page }) => {
      const { sheets } = await enter(page);
      expect(await page.evaluate(() => window.__ZOO__!.language())).toBe(lang);
      await page.evaluate(async () => {
        await window.__ZOO__!.addCoins(5000);
        await window.__ZOO__!.buy('cerdos');
        window.__ZOO__!.openFeed('rosita');
      });
      await active(page, 'Feed');
      for (const [reaction, face] of [['come', 'relamida'], ['rechaza', 'asco'], ['especial', 'ojos_estrella']] as const) {
        await page.evaluate((r) => ((window as unknown as Lab).__GAME__.scene.getScene('Feed') as unknown as { say(t: string, r: string): void }).say('Mmm', r), reaction);
        const found = await seen(page, 'Feed', sheets);
        const drawn = found.cosas.find((c) => c.cosa === face);
        expect(drawn, face).toBeTruthy();
        // Detrás de la frase: a su derecha y, en árabe, a su izquierda.
        const speech = await page.evaluate(() => {
          const { x, width } = ((window as unknown as Lab).__GAME__.scene.getScene('Feed') as unknown as { speech: { x: number; width: number } }).speech;
          return { x, width };
        });
        if (lang === 'ar') expect(drawn!.x).toBeLessThan(speech.x - speech.width / 2);
        else expect(drawn!.x).toBeGreaterThan(speech.x + speech.width / 2);
        expect(found.emojis).toEqual([]);
      }
    });
  });

test('limpiar: las cinco herramientas y lo que suelta la primera', async ({ page }) => {
  const { errors, sheets } = await enter(page);
  await page.evaluate(async () => {
    await window.__ZOO__!.addCoins(5000);
    await window.__ZOO__!.buy('cerdos');
    await window.__ZOO__!.forceSoil('rosita');
    window.__ZOO__!.openClean('rosita');
  });
  await active(page, 'Clean');
  await expect.poll(() => names(page, 'Clean', sheets)).toEqual(expect.arrayContaining(Object.values(TOOL_COSA)));
  const animal = (await page.evaluate(() => window.__ZOO__!.cleanTargets()))!.animal;
  const tool = (await seen(page, 'Clean', sheets)).cosas.find((c) => c.cosa === TOOL_COSA.cacahuete)!;
  await page.mouse.move(tool.x, tool.y);
  await page.mouse.down();
  let crumbs = false;
  for (let i = 0; i < 12 && !crumbs; i++) {
    await page.mouse.move(animal.x + (i % 2 ? 30 : -30), animal.y, { steps: 4 });
    crumbs = (await names(page, 'Clean', sheets)).includes(TRAIL_COSA.cacahuete);
  }
  await page.mouse.up();
  expect(crumbs).toBe(true);
  expect((await seen(page, 'Clean', sheets)).emojis).toEqual([]);
  expect(errors).toEqual([]);
});

test('curar: las medicinas y la carita malita', async ({ page }) => {
  const { errors, sheets } = await enter(page);
  await page.evaluate(async () => {
    await window.__ZOO__!.addCoins(5000);
    await window.__ZOO__!.buy('cerdos');
    await window.__ZOO__!.forceSick('rosita');
    const game = (window as unknown as Lab).__GAME__;
    game.scene.pause('World');
    game.scene.start('Cure', { residentId: 'rosita' });
  });
  await active(page, 'Cure');
  await expect.poll(() => names(page, 'Cure', sheets)).toEqual(expect.arrayContaining([...Object.values(MEDICINE_COSA), 'malita']));
  expect((await seen(page, 'Cure', sheets)).emojis).toEqual([]);
  expect(errors).toEqual([]);
});

test('parque: el malito lleva su carita y ningún texto hace de dibujo', async ({ page }) => {
  const { sheets } = await enter(page);
  await page.evaluate(async () => {
    await window.__ZOO__!.addCoins(5000);
    await window.__ZOO__!.buy('cerdos');
    await window.__ZOO__!.forceSick('rosita');
  });
  await expect.poll(() => names(page, 'World', sheets)).toContain('malita');
  expect((await seen(page, 'World', sheets)).emojis).toEqual([]);
});

test('parque: al mandar a la cuidadora a un sitio, sale el aro nuevo', async ({ page }) => {
  const { sheets } = await enter(page);
  await page.mouse.click(422, 330);
  // El aro solo se ve mientras ella anda: se mira a menudo.
  await expect.poll(() => names(page, 'World', sheets), { intervals: [50] }).toContain('destino');
});

test('tutorial: la mano nueva, con la punta del dedo en su sitio también al apretar', async ({ page }) => {
  const { sheets, tips } = await enter(page);
  await page.evaluate(() => window.__ZOO__!.openTutorial(['inicio']));
  await active(page, 'Tutorial');
  await expect.poll(async () => (await names(page, 'Tutorial', sheets)).some((n) => n?.startsWith('mano'))).toBe(true);
  // Las dos manos tienen el origen en su punta: cambia el dibujo, no el sitio.
  const origins = await page.evaluate(async () => {
    const scene = (window as unknown as Lab).__GAME__.scene.getScene('Tutorial') as unknown as { hand: Phaser.GameObjects.Image };
    const out: Record<string, [number, number]> = {};
    for (let i = 0; i < 120 && Object.keys(out).length < 2; i++) {
      out[scene.hand.texture.key] = [scene.hand.originX, scene.hand.originY];
      await new Promise((r) => setTimeout(r, 50));
    }
    return Object.values(out);
  });
  // Dónde tiene la punta cada dibujo lo dice su hoja (la mano se rehízo en el bloque 3).
  const byX = (a: number[], b: number[]): number => a[0]! - b[0]!;
  expect(origins).toHaveLength(2);
  expect(origins.sort(byX)).toEqual([tips.mano!, tips.mano_aprieta!].sort(byX));
  expect((await seen(page, 'Tutorial', sheets)).emojis).toEqual([]);
});

test('libro: la comida especial y los brillos, sin emojis', async ({ page }) => {
  const { sheets } = await enter(page);
  await page.evaluate(async () => {
    await window.__ZOO__!.addCoins(5000);
    await window.__ZOO__!.buy('cerdos');
    window.__ZOO__!.openBook('rosita');
  });
  await active(page, 'Book');
  await expect.poll(() => names(page, 'Book', sheets)).toEqual(expect.arrayContaining(['manzana', 'moneda0'] satisfies CosaName[]));
  expect((await seen(page, 'Book', sheets)).emojis).toEqual([]);
});

test('tablón sin conexión: pestañas y antena', async ({ page }) => {
  await page.route('https://comunidad.test/**', (route) => route.abort('internetdisconnected'));
  const { sheets } = await enter(page);
  // Sin comunidad en marcha el tablón no se abre: se arranca contra un servidor que no contesta.
  await page.evaluate(() => window.__ZOO__!.communityStart('https://comunidad.test'));
  await page.evaluate(() => window.__ZOO__!.openBoard());
  await active(page, 'Board');
  await expect.poll(() => names(page, 'Board', sheets)).toEqual(expect.arrayContaining(['mano', 'estrella', 'bombilla', 'antena'] satisfies CosaName[]));
  expect((await seen(page, 'Board', sheets)).emojis).toEqual([]);
});
