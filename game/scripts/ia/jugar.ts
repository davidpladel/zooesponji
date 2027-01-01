// Lanza UN jugador con IA, ligero, y lo cierra todo al acabar:
//   npm run build            (una vez, si el juego ha cambiado)
//   npm run ia:jugar -- <peque|mayor|adulto> <objetivo> [haiku|sonnet]
// El jugador es un `claude -p` sin consola, sin archivos y sin las instrucciones del repo: solo ve capturas y solo
// puede tocar, arrastrar y esperar (`mando.ts`). Si ya hay otro jugando, no arranca.
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ESCENARIO_DE, HERRAMIENTAS, leerObjetivo, leerPerfil, MAX_ACTIONS } from './reglas.ts';

const MODELOS: Record<string, string> = { haiku: 'claude-haiku-5-5', sonnet: 'claude-sonnet-5-6' };
const MANDO = 'http://127.0.0.1:7801';
const JUEGO = 'http://localhost:4173/';
const TOPE_MINUTOS = 25;

const aqui = dirname(fileURLToPath(import.meta.url));
const game = resolve(aqui, '../..');
const [perfil = '', objetivo = '', modelo = 'haiku'] = process.argv.slice(2);
const md = readFileSync(join(aqui, 'perfiles.md'), 'utf8');
const textoPerfil = leerPerfil(md, perfil);
const textoObjetivo = leerObjetivo(md, objetivo);
if (!textoPerfil || !textoObjetivo || !MODELOS[modelo]) {
  console.error('Uso: npm run ia:jugar -- <peque|mayor|adulto> <comer|tienda|luna|cuidar|acuario|caballo|mapa|ahorrar|parque> [haiku|sonnet]');
  process.exit(1);
}
if (!existsSync(join(game, 'dist/index.html'))) {
  console.error('Falta la versión construida: npm run build');
  process.exit(1);
}

// Dentro de otra sesión de Claude Code, sus variables confundirían al jugador.
const entorno = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^CLAUDE(CODE$|_CODE_)/.test(k)));
// Antes de abrir nada: sin sesión, el jugador no puede jugar.
if (spawnSync('claude', ['auth', 'status'], { env: entorno }).status !== 0) {
  console.error('Falta iniciar sesión en el terminal (una sola vez): claude auth login');
  process.exit(1);
}

const abiertos: ChildProcess[] = [];
const responde = (url: string): Promise<boolean> => fetch(url).then(() => true, () => false);

async function arrancar(args: string[], url: string): Promise<ChildProcess> {
  const hijo = spawn(process.execPath, args, { cwd: game, stdio: 'ignore', env: { ...process.env, IA_GAME_URL: JUEGO } });
  abiertos.push(hijo);
  for (let i = 0; i < 60; i++) {
    if (await responde(url)) return hijo;
    if (hijo.exitCode !== null) break;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`no arranca: ${args.join(' ')}`);
}

async function mando(ruta: string, datos: Record<string, unknown>): Promise<Record<string, string>> {
  const r = await fetch(`${MANDO}${ruta}`, { method: 'POST', body: JSON.stringify(datos) });
  return (await r.json()) as Record<string, string>;
}

function jugar(encargo: string): Promise<string> {
  const args = [
    '-p', 'Empieza a jugar.',
    '--model', MODELOS[modelo]!, '--effort', 'low',
    '--system-prompt', encargo,
    '--tools', '', '--disable-slash-commands', '--setting-sources', '',
    '--strict-mcp-config', '--mcp-config', JSON.stringify({ mcpServers: { mando: { type: 'http', url: `${MANDO}/mcp` } } }),
    '--allowedTools', HERRAMIENTAS.map((h) => `mcp__mando__${String(h.name)}`).join(','),
    '--permission-mode', 'dontAsk', '--no-session-persistence', '--max-budget-usd', '1', '--output-format', 'json',
  ];
  return new Promise((ok, mal) => {
    // Desde la carpeta temporal: así no lee el CLAUDE.md del repo.
    const hijo = spawn('claude', args, { cwd: tmpdir(), env: entorno, stdio: ['ignore', 'pipe', 'pipe'] });
    abiertos.push(hijo);
    let salida = '';
    let errores = '';
    hijo.stdout.on('data', (d: Buffer) => { salida += d.toString(); });
    hijo.stderr.on('data', (d: Buffer) => { errores += d.toString(); });
    const reloj = setTimeout(() => hijo.kill(), TOPE_MINUTOS * 60_000);
    hijo.on('error', mal);
    hijo.on('close', () => {
      clearTimeout(reloj);
      if (salida) ok(salida);
      else mal(new Error(errores || `el jugador no terminó (tope: ${TOPE_MINUTOS} minutos)`));
    });
  });
}

const id = `${perfil}-${objetivo}-${modelo}`;
const inicio = Date.now();
let carpeta = '';
let elMando: ChildProcess | null = null;
try {
  if (await responde(MANDO)) throw new Error('ya hay un mando en marcha: espera a que acabe el otro jugador (van de uno en uno)');
  if (!(await responde(JUEGO))) await arrancar(['node_modules/vite/bin/vite.js', 'preview', '--port', '4173', '--strictPort'], JUEGO);
  elMando = await arrancar(['scripts/ia/mando.ts'], MANDO);
  const escenario = ESCENARIO_DE[objetivo];
  const partida = await mando('/partida', { id, sinLetras: perfil === 'peque', ...(escenario ? { escenario } : {}) });
  if (!partida.captura) throw new Error(partida.error);
  carpeta = dirname(partida.captura);
  console.log(`Jugando: ${id}…`);

  const encargo = readFileSync(join(aqui, 'instrucciones.md'), 'utf8')
    .replace('{PERFIL}', () => textoPerfil).replace('{OBJETIVO}', () => textoObjetivo).replace('{ACCIONES}', String(MAX_ACTIONS));
  const salida = await jugar(encargo);
  writeFileSync(join(carpeta, 'gasto.json'), salida);
  const r = JSON.parse(salida) as { result?: string; is_error?: boolean; num_turns: number; total_cost_usd: number };
  const { diario } = await mando('/fin', { id });
  const pasos = JSON.parse(readFileSync(diario!, 'utf8')) as { fps: number }[];
  const fps = pasos.map((p) => p.fps).sort((a, b) => a - b);
  const resumen = `${modelo}: ${pasos.length - 1} acciones, ${((Date.now() - inicio) / 60_000).toFixed(1)} min, ` +
    `${r.total_cost_usd.toFixed(3)} $ a precio de API, ${fps[Math.floor(fps.length / 2)]} fotogramas/s (mínimo ${fps[0]})`;
  writeFileSync(join(carpeta, 'informe.md'), `# ${id}\n\n_${resumen}_\n\n${r.result ?? '(sin informe)'}\n`);
  console.log(`${resumen}\nInforme: ${join(carpeta, 'informe.md')}`);
  if (r.is_error || !r.result) process.exitCode = 1;
} catch (error) {
  console.error(String(error));
  process.exitCode = 1;
} finally {
  // Pase lo que pase, no queda ningún juego abierto.
  if (elMando) {
    const cerrado = new Promise((r) => elMando!.once('exit', r));
    await mando('/cerrar', {}).catch(() => undefined);
    await Promise.race([cerrado, new Promise((r) => setTimeout(r, 10_000))]);
  }
  for (const hijo of abiertos) hijo.kill();
}
