import { expect, test, type Page, type Route } from '@playwright/test';
import { LANGUAGES } from '../../src/systems/language';
import { findTextProblems, type TextProblem } from '../../src/ui/textCheck';

// Spec 2026-12-09-siete-idiomas-nuevos: ningún texto se sale, se pisa o queda pequeño, en ningún idioma ni
// pantalla. Recorre todas las pantallas con el medidor (`textReport` + `findTextProblems`) y junta los fallos
// para que el informe los enseñe todos a la vez.

const BASE = 'https://comunidad.test';
const SIZES = { vertical: { width: 360, height: 740 }, apaisada: { width: 568, height: 320 } } as const;
/** Idioma del juego → idioma del móvil que lo elige. */
const LOCALE: Record<string, string> = { zh: 'zh-CN', 'zh-TW': 'zh-TW' };

/** Título largo para el tablón: el mismo en todos los idiomas, para que no quepa por poco. */
const LONG_TITLE = 'Hipopótamos pigmeos del río';
const titles = (text: string) => Object.fromEntries(LANGUAGES.map((l) => [l, text]));
const poll = (open: boolean) => ({
  hoy: '2026-11-03', ideas: 127,
  votacion: {
    id: '2026-11-a', abre: '2026-11-01', cierra: '2026-11-15', ganadora: open ? null : 'hipos', abierta: open,
    opciones: [
      { id: 'hipos', titulo: titles(LONG_TITLE), dibujo: 'hipos.png', ideaDe: 'Lucía' },
      { id: 'koalas', titulo: titles('Koalas'), dibujo: 'koalas.png' },
    ],
    reparto: { hipos: 50, koalas: 50 },
  },
  muro: [],
});

async function fakeServer(page: Page, status: { current: unknown }): Promise<void> {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type' };
  await page.route(`${BASE}/**`, async (route: Route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    if (path === '/estado.php') return route.fulfill({ status: 200, headers: cors, json: status.current });
    if (path === '/voto.php') return route.fulfill({ status: 200, headers: cors, json: { ok: true, reparto: { hipos: 65, koalas: 35 } } });
    return route.fulfill({ status: 404, headers: cors, body: '' });
  });
}

async function canvasBox(page: Page) {
  const box = await page.locator('canvas').first().boundingBox();
  if (!box) throw new Error('No hay canvas');
  return box;
}

async function click(page: Page, pos: { x: number; y: number } | null): Promise<void> {
  if (!pos) throw new Error('No hay dónde tocar');
  const box = await canvasBox(page);
  await page.mouse.click(box.x + pos.x, box.y + pos.y);
}

const scenes = (page: Page) => page.evaluate(() => window.__ZOO__!.activeScenes());

async function waitScene(page: Page, key: string): Promise<void> {
  await page.waitForFunction((k) => window.__ZOO__!.activeScenes().includes(k), key, { timeout: 15_000 });
}

/** Vuelve al zoo (solo World + Hud) con el botón atrás. */
async function home(page: Page): Promise<void> {
  for (let i = 0; i < 6; i++) {
    const s = await scenes(page);
    if (s.every((k) => k === 'World' || k === 'Hud')) return;
    await page.evaluate(() => window.__ZOO__!.back());
    await page.waitForTimeout(400);
  }
}

async function play(page: Page): Promise<void> {
  await page.waitForFunction(() => window.__ZOO__!.titlePlayPos() !== null);
  await page.waitForTimeout(400); // que el botón termine de entrar
  await click(page, await page.evaluate(() => window.__ZOO__!.titlePlayPos()));
  await page.waitForFunction(() => {
    const s = window.__ZOO__?.activeScenes() ?? [];
    return s.includes('World') && s.includes('Hud');
  });
}

/** Mide los textos de lo que se ve ahora y apunta los problemas con el nombre de la pantalla. */
async function measure(page: Page, screen: string, out: string[]): Promise<TextProblem[]> {
  await page.waitForTimeout(700); // que terminen las animaciones de entrada
  const { infos, w, h } = await page.evaluate(() => ({
    infos: window.__ZOO__!.textReport(),
    w: window.__GAME__!.scale.width,
    h: window.__GAME__!.scale.height,
  }));
  const problems = findTextProblems(infos, { w, h });
  for (const p of problems) out.push(`${screen} › ${p.scene} › ${p.kind}: «${p.text.replace(/\s+/g, ' ')}» (${p.detail})`);
  return problems;
}

for (const lang of LANGUAGES) {
  for (const [sizeName, viewport] of Object.entries(SIZES)) {
    test.describe(`${lang} ${sizeName}`, () => {
      test.use({ locale: LOCALE[lang] ?? lang, viewport });
      // Si una pantalla no se abre, que falle en seguida diciendo cuál, en vez de esperar al final.
      test.beforeEach(({ page }) => page.setDefaultTimeout(20_000));

      test(`los textos caben en todas las pantallas (${lang}, ${sizeName})`, async ({ page }) => {
        test.setTimeout(240_000);
        const problems: string[] = [];
        const status = { current: poll(true) as unknown };
        await fakeServer(page, status);

        // Portada.
        await page.goto('/?sin-tutorial');
        await waitScene(page, 'Title');
        expect(await page.evaluate(() => window.__ZOO__!.language())).toBe(lang);
        await measure(page, 'portada', problems);

        // Mundo + HUD, y el aviso de votación al montar el tablón.
        await play(page);
        await measure(page, 'mundo', problems);
        await page.evaluate((b) => window.__ZOO__!.communityStart(b), BASE);
        await page.waitForFunction(() => window.__ZOO__!.pollNoticePos('no') !== null, null, { timeout: 15_000 });
        await measure(page, 'aviso de votación', problems);
        await click(page, await page.evaluate(() => window.__ZOO__!.pollNoticePos('no')));
        await home(page);

        // Ajustes, su lista de idiomas y «¿Salir?».
        await page.evaluate(() => window.__ZOO__!.openSettings());
        await page.waitForFunction(() => window.__ZOO__!.settingsLanguagePos() !== null);
        await measure(page, 'ajustes', problems);
        await click(page, await page.evaluate(() => window.__ZOO__!.settingsLanguagePos()));
        await page.waitForFunction((l) => window.__ZOO__!.settingsLanguageOptionPos(l) !== null, lang);
        await measure(page, 'lista de idiomas', problems);
        await page.evaluate(() => window.__ZOO__!.back());
        await page.waitForTimeout(300);
        await home(page);
        await page.evaluate(() => window.__ZOO__!.openSettings());
        await page.waitForFunction(() => window.__ZOO__!.settingsButtonPos('quit') !== null);
        await click(page, await page.evaluate(() => window.__ZOO__!.settingsButtonPos('quit')));
        await page.waitForFunction(() => window.__ZOO__!.quitStayPos() !== null);
        await measure(page, 'salir', problems);
        await click(page, await page.evaluate(() => window.__ZOO__!.quitStayPos()));
        await home(page);

        // Tienda sin monedas que gastar y con monedas.
        await page.evaluate(() => window.__ZOO__!.openShop());
        await waitScene(page, 'Shop');
        await measure(page, 'tienda (pocas monedas)', problems);
        await home(page);
        await page.evaluate(() => window.__ZOO__!.addCoins(5000));
        await page.evaluate(() => window.__ZOO__!.openShop());
        await waitScene(page, 'Shop');
        await measure(page, 'tienda (con monedas)', problems);
        await home(page);

        // Libro: índice y todas las páginas.
        await page.evaluate(() => window.__ZOO__!.openBook());
        await waitScene(page, 'Book');
        await measure(page, 'libro (índice)', problems);
        const seen = new Set<string>();
        await page.evaluate(() => window.__ZOO__!.bookNext());
        for (let i = 0; i < 80; i++) {
          await page.waitForTimeout(250);
          const id = await page.evaluate(() => window.__ZOO__!.bookPage());
          if (!id || seen.has(id)) break;
          seen.add(id);
          await measure(page, `libro (${id})`, problems);
          await page.evaluate(() => window.__ZOO__!.bookNext());
        }
        await home(page);

        // Comida, limpieza, cura y clínica.
        await page.evaluate(() => window.__ZOO__!.openFeed('bills'));
        await waitScene(page, 'Feed');
        await measure(page, 'comida', problems);
        await home(page);
        await page.evaluate(async () => {
          await window.__ZOO__!.buy('cerdos');
          await window.__ZOO__!.forceSoil('rosita');
          window.__ZOO__!.openClean('rosita');
        });
        await page.waitForFunction(() => window.__ZOO__!.cleanState() !== null);
        await measure(page, 'limpieza', problems);
        await home(page);
        await page.evaluate(() => window.__ZOO__!.forceSick('tembo'));
        await page.evaluate(() => window.__ZOO__!.openFeed('tembo'));
        await page.waitForTimeout(800);
        await measure(page, 'cura', problems);
        await home(page);
        await page.evaluate(() => window.__ZOO__!.giveClinic());
        await page.evaluate(() => window.__ZOO__!.openClinic());
        await waitScene(page, 'Clinic');
        await measure(page, 'clínica', problems);
        await home(page);

        // Tablón: votar, resultado y votación cerrada.
        await page.evaluate(() => window.__ZOO__!.openBoard());
        await page.waitForFunction(() => window.__ZOO__!.boardOptionPos('hipos') !== null, null, { timeout: 15_000 });
        await measure(page, 'tablón (votar)', problems);
        await click(page, await page.evaluate(() => window.__ZOO__!.boardOptionPos('hipos')));
        await page.waitForFunction(() => window.__ZOO__!.boardConfirmPos() !== null);
        await measure(page, 'tablón (confirmar)', problems);
        await click(page, await page.evaluate(() => window.__ZOO__!.boardConfirmPos()));
        await page.waitForFunction(() => window.__ZOO__!.boardChangePos() !== null, null, { timeout: 15_000 });
        await measure(page, 'tablón (resultado)', problems);
        await home(page);
        status.current = poll(false);
        await page.evaluate(() => window.__ZOO__!.communityRefresh());
        await page.evaluate(() => window.__ZOO__!.openBoard());
        await waitScene(page, 'Board');
        await page.waitForTimeout(800);
        await measure(page, 'tablón (cerrada)', problems);
        await home(page);

        // Oferta de anuncio al entrar en la tienda.
        await page.evaluate(() => window.__ZOO__!.adsFake('visto'));
        await page.evaluate(() => window.__ZOO__!.adsAdvance(300));
        await page.evaluate(() => window.__ZOO__!.openShop());
        await page.waitForFunction(() => window.__ZOO__!.adOfferPos('no') !== null, null, { timeout: 15_000 });
        await measure(page, 'oferta de anuncio', problems);
        await click(page, await page.evaluate(() => window.__ZOO__!.adOfferPos('no')));
        await home(page);

        // Tutorial: el primer paso de cada lección.
        for (const lesson of ['inicio', 'limpieza', 'clinica'] as const) {
          await page.evaluate((l) => window.__ZOO__!.openTutorial([l]), lesson);
          await page.waitForFunction(() => window.__ZOO__!.tutorialStep() !== null, null, { timeout: 15_000 });
          const step = await page.evaluate(() => window.__ZOO__!.tutorialStep());
          await measure(page, `tutorial (${lesson}: ${step})`, problems);
          await home(page);
        }

        expect(problems).toEqual([]);
      });

      test(`oferta de tutorial y aviso de actualizar (${lang}, ${sizeName})`, async ({ page }) => {
        test.setTimeout(120_000);
        const problems: string[] = [];

        // Oferta del tutorial (partida nueva, sin `?sin-tutorial`).
        await page.goto('/');
        await waitScene(page, 'Title');
        await play(page);
        await page.waitForFunction(() => window.__ZOO__!.tutorialOfferPos('skip') !== null, null, { timeout: 20_000 });
        await measure(page, 'oferta de tutorial', problems);

        // Aviso de actualizar: suave y bloqueo.
        for (const [name, key] of [
          ['suave', { minima: 10, ultima: 14, grande: false }],
          ['bloqueo', { minima: 13, ultima: 14, grande: false }],
        ] as const) {
          await page.unrouteAll();
          await fakeServer(page, { current: { hoy: '2026-11-20', ideas: 3, votacion: null, muro: [], actualizacion: key } });
          await page.goto('/?sin-tutorial');
          await waitScene(page, 'Title');
          await page.evaluate(() => window.__ZOO__!.updateFake({}));
          await page.evaluate((b) => window.__ZOO__!.communityStart(b), BASE);
          await expect.poll(() => page.evaluate(() => window.__ZOO__!.updateState().mode), { timeout: 15_000 }).toBe(name);
          await measure(page, `aviso de actualizar (${name})`, problems);
        }

        expect(problems).toEqual([]);
      });
    });
  }
}

test('el medidor encuentra fallos', async ({ page }) => {
  await page.setViewportSize(SIZES.apaisada);
  await page.goto('/?sin-tutorial&textos-largos');
  await waitScene(page, 'Title');
  await play(page);
  await page.evaluate(() => window.__ZOO__!.openSettings());
  await page.waitForFunction(() => window.__ZOO__!.settingsLanguagePos() !== null);
  const problems: string[] = [];
  await measure(page, 'ajustes con textos largos', problems);
  expect(problems.length).toBeGreaterThan(0);
});
