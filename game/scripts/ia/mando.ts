// Mando para jugadores con IA: un servidor HTTP local que abre el juego en un navegador sin ventana, como un
// móvil apaisado (640x360), y deja jugar solo como un niño: tocar, arrastrar y esperar. Cada acción devuelve
// una captura. El jugador no ve nada más del juego (ni escenas ni estado): solo las capturas.
// Una sola partida abierta a la vez: varias saturan el PC. Lo normal es lanzarlo con `npm run ia:jugar`.
//
// Uso: npm run build && npm run preview (en otra ventana) y npm run ia:mando
//   POST /partida   { id, escenario? }      → { captura }   partida nueva: limpia, o la preparada de `escenarios.ts`
//                   sinLetras: true → las letras salen como cuadraditos (el niño que no lee); acciones: el límite
//   POST /tocar     { id, x, y }            → { captura }
//   POST /arrastrar { id, x0, y0, x1, y1, veces? } → { captura }   `veces` repite el gesto (10 como mucho)
//   POST /esperar   { id, ms }  (máx. 5000) → { captura }
//   POST /fin       { id }                  → { diario }
//   POST /cerrar    {}                      cierra el navegador y el mando (en Windows, matarlo deja Chrome abierto)
//   POST /mcp       las mismas tres acciones para el jugador, con la captura dentro de la respuesta
// Capturas y diario en zooesponji-private/docs/jugadores-ia/AAAA-MM-DD/<id>/. Máximo `MAX_ACTIONS` acciones.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { ESCENARIOS } from './escenarios.ts';
import { enteroHasta, MAX_ACTIONS, MAX_VECES, motivoParaNoAbrir, responderMcp, taparLetras, TOPE_ACCIONES } from './reglas.ts';

const PORT = 7801;
const GAME_URL = process.env.IA_GAME_URL ?? 'http://localhost:4173/';
const MAX_WAIT = 5000;
const SIZE = { width: 640, height: 360 };

const game = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const now = new Date();
// Fecha local (no UTC): la carpeta de la pasada lleva el día en que se juega.
const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
const outRoot = resolve(game, '../../zooesponji-private/docs/jugadores-ia', today);

interface Entry {
  n: number;
  hora: string;
  accion: string;
  datos: Record<string, unknown>;
  captura: string;
  /**
   * Escenas activas: solo para el diario (lo lee quien revisa), nunca se le devuelve al jugador. Solo se
   * conocen si el juego tiene los ganchos de prueba (`npm run dev`); con `npm run preview` queda vacío.
   */
  escenas: string[];
  /** Fotogramas por segundo al hacer la captura: si son pocos, un «va lento» es del PC y no del juego. */
  fps: number;
}

interface Game {
  id: string;
  dir: string;
  context: BrowserContext;
  page: Page;
  log: Entry[];
  acciones: number;
}

let browser: Browser | null = null;
const games = new Map<string, Game>();

const safeId = (id: unknown): string | null => (typeof id === 'string' && /^[a-z0-9-]{1,40}$/i.test(id) ? id : null);

async function scenes(page: Page): Promise<string[]> {
  return page.evaluate(() => (window as unknown as { __ZOO__?: { activeScenes(): string[] } }).__ZOO__?.activeScenes() ?? []).catch(() => []);
}

/**
 * La IA tarda segundos entre mirar y tocar, y un niño no: mientras piensa, el juego se queda parado en lo que enseña la
 * captura. Se paran los fotogramas (`requestAnimationFrame`) y se sueltan al hacer la acción siguiente.
 */
const CONGELABLE = `(() => {
  const original = window.requestAnimationFrame.bind(window);
  let parado = false;
  let cola = [];
  window.requestAnimationFrame = (cb) => original((t) => { if (parado) cola.push(cb); else cb(t); });
  window.__congelar = (si) => {
    parado = si;
    if (!si) { const pendientes = cola; cola = []; for (const cb of pendientes) original(cb); }
  };
})()`;
async function congelar(page: Page, si: boolean): Promise<void> {
  await page.evaluate((v) => (window as unknown as { __congelar?: (si: boolean) => void }).__congelar?.(v), si).catch(() => undefined);
}

async function measureFps(page: Page): Promise<number> {
  return page.evaluate(() => new Promise<number>((done) => {
    let frames = 0;
    const start = performance.now();
    const tick = (now: number): void => {
      if (now - start >= 300) done(Math.round((frames * 1000) / (now - start)));
      else { frames++; requestAnimationFrame(tick); }
    };
    requestAnimationFrame(tick);
  })).catch(() => 0);
}

async function snap(g: Game, accion: string, datos: Record<string, unknown>): Promise<string> {
  const n = g.log.length;
  const file = join(g.dir, `${String(n).padStart(2, '0')}-${accion}.png`);
  const fps = await measureFps(g.page);
  await congelar(g.page, true);
  await g.page.screenshot({ path: file });
  g.log.push({ n, hora: new Date().toISOString(), accion, datos, captura: file, escenas: await scenes(g.page), fps });
  return file;
}

async function openGame(id: string, escenario: string | null, abrir: string | null = null, sinLetras = false, acciones = MAX_ACTIONS): Promise<Game> {
  browser ??= await chromium.launch({ channel: process.env.CI ? undefined : 'chrome' });
  const old = games.get(id);
  if (old) await old.context.close();
  const dir = join(outRoot, id);
  mkdirSync(dir, { recursive: true });
  // Contexto nuevo = partida limpia (sin guardado ni preferencias).
  const context = await browser.newContext({ viewport: SIZE, deviceScaleFactor: 1, locale: 'es-ES', hasTouch: true, isMobile: true });
  // Con escenario, la partida preparada se deja guardada antes de que arranque el juego.
  const prepared = escenario ? ESCENARIOS[escenario] : undefined;
  if (prepared) {
    await context.addInitScript(([key, value]) => {
      if (!window.localStorage.getItem(key!)) window.localStorage.setItem(key!, value!);
    }, [prepared.key, JSON.stringify(prepared.save)]);
  }
  await context.addInitScript(CONGELABLE);
  if (sinLetras) {
    // El juego pinta sus textos con Canvas 2D: se tapan justo al pintarlos, sin tocar el juego.
    await context.addInitScript(`(() => {
      const tapar = ${taparLetras.toString()};
      const p = CanvasRenderingContext2D.prototype;
      for (const nombre of ['fillText', 'strokeText', 'measureText']) {
        const original = p[nombre];
        p[nombre] = function (texto, ...resto) { return original.call(this, tapar(String(texto)), ...resto); };
      }
    })()`);
  }
  const page = await context.newPage();
  // `domcontentloaded`: en modo desarrollo el evento `load` tarda más de 30 s (cientos de módulos).
  await page.goto(GAME_URL, { waitUntil: 'domcontentloaded', timeout: 90_000 });
  // En la versión construida no hay ganchos de prueba: se espera al lienzo y a que pase la carga.
  await page.waitForSelector('canvas', { timeout: 60_000 });
  await page.waitForTimeout(5000);
  if (abrir === 'comida-malito') {
    // Solo con el juego en modo desarrollo (IA_GAME_URL=http://localhost:5173/): usa los ganchos de prueba para
    // dejar al niño ya en la pantalla de comida del cerdito malito (con el escenario `cuidados`), sin gastar sus
    // 30 acciones en cruzar el zoo.
    await page.waitForFunction(() => (window as unknown as { __ZOO__?: unknown }).__ZOO__ !== undefined, null, { timeout: 60_000 });
    await page.waitForFunction(() => (window as unknown as { __ZOO__: { activeScenes(): string[] } }).__ZOO__.activeScenes().includes('Title'));
    await page.mouse.click(SIZE.width / 2, SIZE.height * 0.62);
    await page.waitForFunction(() => (window as unknown as { __ZOO__: { activeScenes(): string[] } }).__ZOO__.activeScenes().includes('World'));
    await page.evaluate(() => (window as unknown as { __ZOO__: { openFeed(id: string): void } }).__ZOO__.openFeed('morrito'));
    await page.waitForFunction(() => (window as unknown as { __ZOO__: { feedFoodsHome(): boolean } }).__ZOO__.feedFoodsHome());
  }
  const g: Game = { id, dir, context, page, log: [], acciones };
  games.set(id, g);
  return g;
}

const num = (v: unknown, max: number): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max ? v : null);

async function act(g: Game, path: string, body: Record<string, unknown>): Promise<Record<string, unknown>> {
  if (g.log.length > g.acciones) return { error: 'límite' };
  const { page } = g;
  await congelar(page, false);
  switch (path) {
    case '/tocar': {
      const x = num(body.x, SIZE.width);
      const y = num(body.y, SIZE.height);
      if (x === null || y === null) return { error: 'x e y dentro de la pantalla (640x360)' };
      await page.mouse.click(x, y);
      await page.waitForTimeout(400);
      return { captura: await snap(g, 'tocar', { x, y }) };
    }
    case '/arrastrar': {
      const [x0, y0, x1, y1] = [num(body.x0, SIZE.width), num(body.y0, SIZE.height), num(body.x1, SIZE.width), num(body.y1, SIZE.height)];
      if (x0 === null || y0 === null || x1 === null || y1 === null) return { error: 'x0, y0, x1, y1 dentro de la pantalla (640x360)' };
      const veces = enteroHasta(body.veces, MAX_VECES, 1);
      if (veces === null) return { error: `veces: de 1 a ${MAX_VECES}` };
      for (let i = 0; i < veces; i++) {
        // Lo que tarda el animal en comer (1,9 s la comida especial): antes de eso no acepta otra.
        if (i > 0) await page.waitForTimeout(1800);
        await page.mouse.move(x0, y0);
        await page.mouse.down();
        await page.mouse.move(x1, y1, { steps: 15 });
        await page.mouse.up();
        await page.waitForTimeout(400);
      }
      return { captura: await snap(g, 'arrastrar', { x0, y0, x1, y1, ...(veces > 1 ? { veces } : {}) }) };
    }
    case '/esperar': {
      const ms = Math.min(MAX_WAIT, num(body.ms, 1e9) ?? 1000);
      await page.waitForTimeout(ms);
      return { captura: await snap(g, 'esperar', { ms }) };
    }
    default:
      return { error: 'acción desconocida' };
  }
}

async function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 10_000) break;
  }
  try {
    const parsed = JSON.parse(raw || '{}') as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function send(res: ServerResponse, status: number, data: unknown): void {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

// Una sola cola para todo: ni dos acciones ni dos partidas a la vez.
let queue: Promise<unknown> = Promise.resolve();
function enCola<T>(run: () => Promise<T>): Promise<T> {
  const next = queue.then(run);
  queue = next.catch(() => undefined);
  return next;
}

/** Acción del jugador (MCP) en la única partida abierta: devuelve la captura en vez de su ruta. */
async function actuar(accion: string, datos: Record<string, unknown>): Promise<{ png?: string; texto: string; error?: boolean }> {
  const g = [...games.values()][0];
  if (!g) return { texto: 'no hay partida abierta', error: true };
  const r = await act(g, `/${accion}`, datos);
  if ('error' in r) return { texto: r.error === 'límite' ? 'Se acabaron las acciones: escribe ya tu informe.' : String(r.error), error: true };
  return { png: readFileSync(String(r.captura)).toString('base64'), texto: `captura ${String(g.log.length - 1).padStart(2, '0')}` };
}

const server = createServer(async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { error: 'solo POST' });
  const body = await readBody(req);
  if ((req.url ?? '').split('?')[0] === '/mcp') {
    try {
      const answer = await enCola(() => responderMcp(body, actuar));
      if (answer) return send(res, 200, answer);
    } catch (error) {
      return send(res, 200, { jsonrpc: '2.0', id: body.id ?? null, error: { code: -32603, message: String(error) } });
    }
    res.writeHead(202);
    return void res.end();
  }
  if ((req.url ?? '').split('?')[0] === '/cerrar') {
    send(res, 200, { cerrado: true });
    return void stop();
  }
  const id = safeId(body.id);
  if (!id) return send(res, 400, { error: 'id: letras, números y guiones' });
  const path = (req.url ?? '').split('?')[0]!;
  const run = async (): Promise<Record<string, unknown>> => {
    if (path === '/partida') {
      const motivo = motivoParaNoAbrir(games.keys(), id);
      if (motivo) return { error: motivo };
      const escenario = body.escenario === undefined ? null : String(body.escenario);
      if (escenario !== null && !ESCENARIOS[escenario]) return { error: `escenario desconocido; hay: ${Object.keys(ESCENARIOS).join(', ')}` };
      const abrir = body.abrir === undefined ? null : String(body.abrir);
      if (abrir !== null && abrir !== 'comida-malito') return { error: 'abrir desconocido; hay: comida-malito' };
      const acciones = enteroHasta(body.acciones, TOPE_ACCIONES, MAX_ACTIONS);
      if (acciones === null) return { error: `acciones: de 1 a ${TOPE_ACCIONES}` };
      const g = await openGame(id, escenario, abrir, body.sinLetras === true, acciones);
      return { captura: await snap(g, 'partida', {}) };
    }
    const g = games.get(id);
    if (!g) return { error: 'primero POST /partida' };
    if (path === '/fin') {
      const diario = join(g.dir, 'diario.json');
      writeFileSync(diario, JSON.stringify(g.log, null, 2));
      await g.context.close();
      games.delete(id);
      return { diario };
    }
    return act(g, path, body);
  };
  try {
    const result = await enCola(run);
    send(res, 'error' in result ? 400 : 200, result);
  } catch (error) {
    send(res, 500, { error: String(error) });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Mando listo en http://127.0.0.1:${PORT} (juego: ${GAME_URL}; salida: ${outRoot})`);
});

const stop = async (): Promise<void> => {
  for (const g of games.values()) await g.context.close().catch(() => undefined);
  await browser?.close();
  process.exit(0);
};
process.on('SIGINT', () => void stop());
process.on('SIGTERM', () => void stop());
