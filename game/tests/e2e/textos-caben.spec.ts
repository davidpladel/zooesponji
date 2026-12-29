import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page, type Route } from '@playwright/test';
import { LANGUAGES } from '../../src/systems/language';
import { findTextProblems } from '../../src/core/textCheck';
import { findCoveredButtons } from '../../src/core/touchCheck';

// Spec 2026-12-09-siete-idiomas-nuevos, 6.2: ningún texto se sale, se pisa o queda pequeño, en ningún idioma ni
// pantalla. El juego solo va en apaisado: se prueba en tres medidas apaisadas.
//
// Cada pantalla va en su propio paso. Si una no se abre, se apunta «no se pudo abrir» y se sigue con las demás
// (recargando el juego), así una tanda enseña todos los fallos juntos. Cada paso se comprobó antes a mano en el
// navegador.
//
// Informe: cada prueba escribe sus fallos en un archivo, `test-results/textos-caben/<idioma>-<medida>.txt` (UTF-8,
// una línea por fallo; «sin fallos» si no hay). En la consola solo sale cuántos hay y dónde está el archivo, para que
// la tanda entera no inunde la pantalla. Playwright borra `test-results` al empezar cada tanda.

const BASE = 'https://comunidad.test';
const SIZES = {
  baja: { width: 568, height: 320 },
  alargada: { width: 800, height: 360 },
  tableta: { width: 1280, height: 800 },
} as const;
/** Idioma del juego → idioma del móvil que lo elige. */
const LOCALE: Record<string, string> = { zh: 'zh-CN', 'zh-TW': 'zh-TW' };

/** Título largo para el tablón, el mismo en todos los idiomas. */
const LONG_TITLE = 'Hipopótamos pigmeos del río';
const titles = (text: string) => Object.fromEntries(LANGUAGES.map((l) => [l, text]));
const SOFT = { minima: 10, ultima: 14, grande: false };
const BLOCK = { minima: 13, ultima: 14, grande: false };

type Status = Record<string, unknown>;
const status = (o: { update?: typeof SOFT | null; open?: boolean } = {}): Status => ({
  hoy: '2026-11-20', ideas: 127,
  actualizacion: o.update ?? undefined,
  votacion: o.open === undefined ? null : {
    id: '2026-11-a', abre: '2026-11-01', cierra: '2026-11-30', ganadora: o.open ? null : 'hipos', abierta: o.open,
    opciones: [
      { id: 'hipos', titulo: titles(LONG_TITLE), dibujo: 'hipos.png', ideaDe: 'Lucía' },
      { id: 'koalas', titulo: titles('Koalas'), dibujo: 'koalas.png' },
    ],
    reparto: { hipos: 50, koalas: 50 },
  },
  muro: [],
});

/** Servidor de la comunidad falso; `server.status` se puede cambiar sobre la marcha. */
async function fakeServer(page: Page, initial: Status): Promise<{ status: Status }> {
  const server = { status: initial };
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type' };
  await page.route(`${BASE}/**`, async (route: Route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    if (path === '/estado.php') return route.fulfill({ status: 200, headers: cors, json: server.status });
    if (path === '/voto.php') return route.fulfill({ status: 200, headers: cors, json: { ok: true, reparto: { hipos: 65, koalas: 35 } } });
    return route.fulfill({ status: 404, headers: cors, body: '' });
  });
  return server;
}

const zoo = <T>(page: Page, fn: () => T | Promise<T>) => page.evaluate(fn);

async function click(page: Page, pos: { x: number; y: number } | null): Promise<void> {
  if (!pos) throw new Error('no hay dónde tocar');
  const box = await page.locator('canvas').first().boundingBox();
  if (!box) throw new Error('no hay canvas');
  await page.mouse.click(box.x + pos.x, box.y + pos.y);
}

async function until(page: Page, fn: () => unknown, what: string, timeout = 20_000): Promise<void> {
  try {
    await page.waitForFunction(fn, null, { timeout });
  } catch {
    // Qué había en pantalla: sin eso no se sabe por qué no llegó.
    const scenes = await page.evaluate(() => window.__ZOO__?.activeScenes().join(', ') ?? '¿sin juego?').catch(() => '¿?');
    throw new Error(`no llegó: ${what} (en pantalla: ${scenes})`);
  }
}

const atHome = () => window.__ZOO__!.activeScenes().every((k) => k === 'World' || k === 'Hud');

/** Vuelve al zoo con el botón atrás (las salidas de la tienda y la clínica tardan un poco). */
async function home(page: Page): Promise<void> {
  for (let i = 0; i < 5; i++) {
    if (await page.evaluate(atHome)) return;
    await zoo(page, () => window.__ZOO__!.back());
    await page.waitForFunction(atHome, null, { timeout: 8_000 }).catch(() => undefined);
  }
  if (!(await page.evaluate(atHome))) throw new Error('no se pudo volver al zoo');
}

/** Abre el juego en la portada. `url`: `/?sin-tutorial` o `/` (partida nueva, con oferta de tutorial). */
async function boot(page: Page, url = '/?sin-tutorial'): Promise<void> {
  await page.goto(url);
  await until(page, () => window.__ZOO__?.titlePlayPos() != null, 'la portada', 60_000);
}

async function play(page: Page): Promise<void> {
  await page.waitForTimeout(400); // el botón entra creciendo
  await click(page, await zoo(page, () => window.__ZOO__!.titlePlayPos()));
  await until(page, () => window.__ZOO__!.activeScenes().includes('Hud'), 'el zoo');
}

/**
 * Capturas para revisar a ojo (`npm run capturas-idiomas`): con `ZOO_CAPTURAS=<carpeta>`, cada pantalla medida se
 * guarda también como `<carpeta>/<idioma>/<medida>-<nn>-<pantalla>.png`. Sin la variable no se guarda nada.
 */
const CAPTURAS = process.env.ZOO_CAPTURAS;
let shot: { dir: string; prefix: string; n: number } | null = null;

/**
 * Botones con otro botón encima, en las mismas pantallas (2026-12-29). De momento **avisan y no hacen fallar la prueba**: salen al final del
 * informe. Cuando se haya mirado la primera tanda y no queden avisos falsos, se pasan a `out` como los textos.
 */
const covered: string[] = [];

/** Mide lo que se ve ahora (cuando acaban las animaciones de entrada) y apunta los problemas. */
async function measure(page: Page, screen: string, out: string[]): Promise<void> {
  await page.waitForFunction(() => !window.__ZOO__!.animating(), null, { timeout: 5_000 }).catch(() => undefined);
  await page.waitForTimeout(200);
  if (shot) {
    shot.n += 1;
    const name = `${shot.prefix}-${String(shot.n).padStart(2, '0')}-${screen.replace(/[\\/:*?"<>|]/g, '_')}.png`;
    await page.screenshot({ path: join(shot.dir, name) });
  }
  const { infos, touch, w, h } = await page.evaluate(() => ({
    infos: window.__ZOO__!.textReport(),
    touch: window.__ZOO__!.touchReport(),
    w: window.__GAME__!.scale.width,
    h: window.__GAME__!.scale.height,
  }));
  for (const p of findTextProblems(infos, { w, h })) {
    out.push(`${screen} › ${p.kind}: «${p.text.replace(/\s+/g, ' ')}» (${p.detail})`);
  }
  for (const p of findCoveredButtons(touch)) covered.push(`${screen} › «${p.name.replace(/\s+/g, ' ')}» queda debajo de «${p.by.replace(/\s+/g, ' ')}» (${p.scene}, ${p.detail})`);
}

for (const lang of LANGUAGES) {
  for (const [sizeName, viewport] of Object.entries(SIZES)) {
    test.describe(`${lang} ${sizeName}`, () => {
      test.use({ locale: LOCALE[lang] ?? lang, viewport });

      test(`los textos caben (${lang}, ${sizeName})`, async ({ page }, testInfo) => {
        test.setTimeout(600_000);
        page.setDefaultTimeout(20_000);
        const problems: string[] = [];
        covered.length = 0;
        if (CAPTURAS) {
          shot = { dir: join(CAPTURAS, lang), prefix: sizeName, n: 0 };
          mkdirSync(shot.dir, { recursive: true });
        }
        let server = await fakeServer(page, status({ update: SOFT, open: true }));

        /** Un paso: si falla, se apunta y el juego se vuelve a abrir en el zoo para seguir. */
        const step = async (name: string, fn: () => Promise<void>): Promise<void> => {
          await test.step(name, async () => {
            try {
              await fn();
            } catch (error) {
              problems.push(`${name} › no se pudo abrir (${(error as Error).message.split('\n')[0]})`);
              await page.unrouteAll({ behavior: 'ignoreErrors' });
              server = await fakeServer(page, status());
              await boot(page);
              await play(page);
            }
          });
        };

        // --- Portada, aviso de actualizar suave, zoo y aviso de votación ---
        await step('portada', async () => {
          await boot(page);
          expect(await zoo(page, () => window.__ZOO__!.language())).toBe(lang);
          await measure(page, 'portada', problems);
        });
        await step('aviso de actualizar (suave)', async () => {
          await zoo(page, () => window.__ZOO__!.updateFake({}));
          await page.evaluate((b) => window.__ZOO__!.communityStart(b), BASE);
          await until(page, () => window.__ZOO__!.updateState().mode === 'suave', 'el aviso');
          await measure(page, 'aviso de actualizar (suave)', problems);
          await click(page, await zoo(page, () => window.__ZOO__!.updatePos('no')));
          await until(page, () => window.__ZOO__!.updateState().mode === null, 'cerrar el aviso');
        });
        await step('zoo', async () => {
          await play(page);
          await measure(page, 'zoo', problems);
        });
        await step('aviso de votación', async () => {
          await until(page, () => window.__ZOO__!.pollNoticePos('no') !== null, 'el aviso', 30_000);
          await measure(page, 'aviso de votación', problems);
          await click(page, await zoo(page, () => window.__ZOO__!.pollNoticePos('no')));
          await home(page);
        });

        // --- Ajustes, lista de idiomas y «¿Salir?» ---
        await step('ajustes', async () => {
          await zoo(page, () => window.__ZOO__!.openSettings());
          await until(page, () => window.__ZOO__!.settingsLanguagePos() !== null, 'ajustes');
          await measure(page, 'ajustes', problems);
        });
        await step('lista de idiomas', async () => {
          await click(page, await zoo(page, () => window.__ZOO__!.settingsLanguagePos()));
          await until(page, () => window.__ZOO__!.settingsLanguageOptionPos('es') !== null, 'la lista');
          await measure(page, 'lista de idiomas', problems);
          await home(page);
        });
        await step('salir', async () => {
          await zoo(page, () => window.__ZOO__!.back());
          await until(page, () => window.__ZOO__!.quitStayPos() !== null, '«¿Salir?»');
          await measure(page, 'salir', problems);
          await click(page, await zoo(page, () => window.__ZOO__!.quitStayPos()));
          await home(page);
        });

        // --- Oferta de anuncio y tienda ---
        await step('oferta de anuncio', async () => {
          await zoo(page, async () => {
            await window.__ZOO__!.adsFake('visto');
            await window.__ZOO__!.adsAdvance(300);
            window.__ZOO__!.openShop();
          });
          await until(page, () => window.__ZOO__!.adOfferPos('no') !== null, 'el panel del anuncio');
          await measure(page, 'oferta de anuncio', problems);
          await click(page, await zoo(page, () => window.__ZOO__!.adOfferPos('no')));
          await until(page, () => !window.__ZOO__!.activeScenes().includes('AdOffer'), 'cerrar el panel');
        });
        await step('tienda (pocas monedas)', async () => {
          if (!(await zoo(page, () => window.__ZOO__!.activeScenes().includes('Shop')))) {
            await zoo(page, () => window.__ZOO__!.openShop());
          }
          await until(page, () => window.__ZOO__!.activeScenes().includes('Shop'), 'la tienda');
          await measure(page, 'tienda (pocas monedas)', problems);
          await home(page);
        });
        await step('tienda (con monedas)', async () => {
          await zoo(page, async () => {
            await window.__ZOO__!.addCoins(5000);
            window.__ZOO__!.openShop();
          });
          await until(page, () => window.__ZOO__!.activeScenes().includes('Shop'), 'la tienda');
          await measure(page, 'tienda (con monedas)', problems);
          await home(page);
        });
        // --- Acuario (2.13.0): en la tienda (con todo lo demás lleno), el aviso de cerrado, dentro y la pecera ---
        await step('tienda (acuario)', async () => {
          await zoo(page, async () => {
            await window.__ZOO__!.setCounts({ cabra: 5, pantera: 2, panda: 3, estanque: 5, ovejas: 5, cerdos: 5, establo: 8, pinguinos: 5, sabana: 8, 'elefantes-africanos': 2 });
            await window.__ZOO__!.addCoins(5000);
            window.__ZOO__!.openShop();
          });
          await until(page, () => window.__ZOO__!.activeScenes().includes('Shop'), 'la tienda');
          await measure(page, 'tienda (acuario)', problems);
          await home(page);
        });
        await step('aviso de acuario cerrado', async () => {
          // Con la cámara en la puerta del acuario, donde sale el aviso (y no junto a las cabras, al salir de la tienda).
          await zoo(page, () => {
            const door = window.__ZOO__!.aquariumDoorTile()!;
            window.__ZOO__!.lookAtTile(door.x, door.y - 2);
            window.__ZOO__!.toastAquariumLocked();
          });
          await until(page, () => window.__ZOO__!.hudToast() !== null, 'el aviso');
          await measure(page, 'aviso de acuario cerrado', problems);
        });
        await step('acuario y pecera', async () => {
          await zoo(page, async () => {
            await window.__ZOO__!.setCounts({ acuario: 4 });
            window.__ZOO__!.openAquarium();
          });
          await until(page, () => window.__ZOO__!.aquariumGlassPos() !== null, 'el acuario');
          await measure(page, 'acuario', problems);
          await click(page, await zoo(page, () => window.__ZOO__!.aquariumGlassPos()));
          await until(page, () => window.__ZOO__!.tankDolphins() !== null, 'la pecera', 40_000);
          await measure(page, 'pecera', problems);
          await home(page);
        });

        // --- Libro ---
        await step('libro', async () => {
          await zoo(page, () => window.__ZOO__!.openBook());
          await until(page, () => window.__ZOO__!.activeScenes().includes('Book'), 'el libro');
          await measure(page, 'libro (primera página)', problems);
          const seen = new Set<string>();
          for (let i = 0; i < 80; i++) {
            await zoo(page, () => window.__ZOO__!.bookNext());
            await page.waitForTimeout(300);
            const id = await zoo(page, () => window.__ZOO__!.bookPage());
            if (!id || seen.has(id)) break;
            seen.add(id);
            await measure(page, `libro (${id})`, problems);
          }
          await home(page);
          // `openBook` abre el libro sin pasar por la tienda y deja el zoo en pausa: al cerrarlo hay que reanudarlo.
          await page.evaluate(() => window.__GAME__!.scene.resume('World'));
          await until(page, () => window.__ZOO__!.activeScenes().includes('World'), 'el zoo');
        });

        // --- Carteles: el recuento de un recinto y la portadilla de una zona (las demás hojas son las del libro) ---
        await step('carteles', async () => {
          for (const [kind, id] of [['pen', 'cabra'], ['pen', 'establo'], ['zone', 'granja']] as const) {
            await page.evaluate(([k, i]) => window.__ZOO__!.openSign(k as 'pen' | 'zone', i!), [kind, id]);
            await until(page, () => window.__ZOO__!.signPage() !== null, 'el cartel');
            await measure(page, `cartel ${id} (primera hoja)`, problems);
            const pages = await zoo(page, () => window.__ZOO__!.signPages());
            for (let i = 1; i < pages.length; i++) {
              await zoo(page, () => window.__ZOO__!.signNext());
              await page.waitForTimeout(300);
              if (pages[i]!.startsWith('count-')) await measure(page, `cartel ${id} (${pages[i]})`, problems);
            }
            await home(page);
          }
        });

        // --- Comida, limpieza, clínica y cura ---
        await step('comida', async () => {
          await zoo(page, () => window.__ZOO__!.openFeed('bills'));
          await until(page, () => window.__ZOO__!.activeScenes().includes('Feed'), 'comer');
          await measure(page, 'comida', problems);
          await home(page);
        });
        await step('limpieza', async () => {
          await zoo(page, async () => {
            await window.__ZOO__!.addCoins(500);
            await window.__ZOO__!.buy('cerdos');
            await window.__ZOO__!.forceSoil('rosita');
            window.__ZOO__!.openClean('rosita');
          });
          await until(page, () => window.__ZOO__!.cleanState() !== null, 'la limpieza');
          await measure(page, 'limpieza', problems);
          await home(page);
        });
        await step('clínica', async () => {
          await zoo(page, async () => {
            await window.__ZOO__!.giveClinic();
            await window.__ZOO__!.forceSick('tembo');
            window.__ZOO__!.openClinic();
          });
          await until(page, () => window.__ZOO__!.clinicBeds()?.includes('tembo') ?? false, 'la clínica');
          await measure(page, 'clínica', problems);
        });
        await step('cura', async () => {
          await zoo(page, () => window.__ZOO__!.openCure('tembo'));
          await until(page, () => window.__ZOO__!.cureDoses() !== null, 'la cura');
          await measure(page, 'cura', problems);
          await home(page);
        });

        // --- Tablón: votar, confirmar, resultado y votación cerrada ---
        await step('tablón (votar)', async () => {
          await zoo(page, () => window.__ZOO__!.openBoard());
          await until(page, () => window.__ZOO__!.boardOptionPos('hipos') !== null, 'el tablón');
          await measure(page, 'tablón (votar)', problems);
        });
        await step('tablón (confirmar)', async () => {
          await click(page, await zoo(page, () => window.__ZOO__!.boardOptionPos('hipos')));
          await until(page, () => window.__ZOO__!.boardConfirmPos() !== null, 'el botón de confirmar');
          await measure(page, 'tablón (confirmar)', problems);
        });
        await step('tablón (resultado)', async () => {
          await click(page, await zoo(page, () => window.__ZOO__!.boardConfirmPos()));
          await until(page, () => window.__ZOO__!.boardChangePos() !== null, 'el resultado');
          await measure(page, 'tablón (resultado)', problems);
          await home(page);
        });
        await step('tablón (cerrada)', async () => {
          server.status = status({ open: false });
          await zoo(page, () => window.__ZOO__!.communityRefresh());
          await until(page, () => window.__ZOO__!.communityPhase() === 'closed', 'la votación cerrada');
          // Con ganadora sale el aviso de «¡ha ganado!» (pausa el zoo): se mide y se cierra antes de abrir el tablón.
          const winner = await page
            .waitForFunction(() => window.__ZOO__!.pollNoticePos('no') !== null, null, { timeout: 15_000 })
            .then(() => true)
            .catch(() => false);
          if (winner) {
            await measure(page, 'aviso de ganadora', problems);
            await click(page, await zoo(page, () => window.__ZOO__!.pollNoticePos('no')));
            await until(page, () => !window.__ZOO__!.activeScenes().includes('PollNotice'), 'cerrar el aviso');
            await home(page);
          }
          await zoo(page, () => window.__ZOO__!.openBoard());
          await until(page, () => window.__ZOO__!.activeScenes().includes('Board'), 'el tablón');
          await page.waitForTimeout(800); // el tablón pinta la ganadora al llegar el estado
          await measure(page, 'tablón (cerrada)', problems);
          await home(page);
        });

        // --- Aviso de actualizar que bloquea (juego recién abierto) ---
        await step('aviso de actualizar (bloqueo)', async () => {
          server.status = status({ update: BLOCK });
          await boot(page);
          await zoo(page, () => window.__ZOO__!.updateFake({}));
          await page.evaluate((b) => window.__ZOO__!.communityStart(b), BASE);
          await until(page, () => window.__ZOO__!.updateState().mode === 'bloqueo', 'el aviso');
          await measure(page, 'aviso de actualizar (bloqueo)', problems);
        });

        // --- Móvil sin sitio para guardar (juego recién abierto) ---
        await step('móvil sin sitio', async () => {
          server.status = status();
          await boot(page);
          await zoo(page, () => window.__ZOO__!.spaceFake(0));
          await until(page, () => window.__ZOO__!.spacePos('retry') !== null, 'la pantalla');
          await measure(page, 'móvil sin sitio', problems);
        });

        // --- Partida nueva: oferta de tutorial; después, el primer paso de cada lección ---
        await step('oferta de tutorial', async () => {
          server.status = status();
          await boot(page, '/');
          await play(page);
          await until(page, () => window.__ZOO__!.tutorialOfferPos('skip') !== null, 'la oferta', 30_000);
          await measure(page, 'oferta de tutorial', problems);
        });
        for (const lesson of ['inicio', 'limpieza', 'clinica'] as const) {
          await step(`tutorial (${lesson})`, async () => {
            await boot(page);
            await play(page);
            await page.evaluate((l) => window.__ZOO__!.openTutorial([l]), lesson);
            await until(page, () => window.__ZOO__!.tutorialStep() !== null, 'el tutorial');
            await page.waitForTimeout(800);
            await measure(page, `tutorial (${lesson})`, problems);
          });
        }

        const dir = join(testInfo.project.outputDir, 'textos-caben');
        mkdirSync(dir, { recursive: true });
        const file = join(dir, `${lang}-${sizeName}.txt`);
        writeFileSync(file, `${lang} ${sizeName} (${viewport.width}×${viewport.height})\n${problems.length ? problems.join('\n') : 'sin fallos'}\n\nBotones tapados (avisa, no falla): ${covered.length ? `\n${covered.join('\n')}` : 'ninguno'}\n`, 'utf8');
        expect(problems.length, `fallos de textos: ver ${file}`).toBe(0);
      });
    });
  }
}

test('el medidor encuentra fallos', async ({ page }) => {
  shot = null;
  await page.setViewportSize(SIZES.baja);
  await boot(page, '/?sin-tutorial&textos-largos');
  const problems: string[] = [];
  await measure(page, 'portada con textos largos', problems);
  expect(problems.some((p) => p.includes('fuera-pantalla'))).toBe(true);
});
