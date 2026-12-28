// Partidas guardadas DE VERDAD de cada versión publicada, para tests/unit/partidas-viejas.test.ts.
// Las escribe el propio código de cada versión (sacado de su etiqueta de git): vacía, a medias, a mitad del tutorial, con todo,
// recién comprado (con las compras de esa versión) y con páginas de verdad del libro. `animales`: quién hay en cada jaula, por orden.
//   node scripts/make-partidas-viejas.mjs        -> tests/unit/data/partidas-viejas.json
// Al publicar una versión que cambie core/save.ts, se añade su etiqueta a ETIQUETAS. Las que ya están no se tocan.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';

const ETIQUETAS = ['v2.0.0', 'v2.3.0', 'v2.4.0', 'v2.5.0', 'v2.8.0', 'v2.9.0', 'v2.10.0', 'v2.13.0'];
const aqui = dirname(fileURLToPath(import.meta.url));
const raiz = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: aqui, encoding: 'utf8' }).trim();
const temporal = mkdtempSync(join(tmpdir(), 'partidas-'));
const partidas = [];
try {
  for (const etiqueta of ETIQUETAS) {
    const base = join(temporal, etiqueta);
    mkdirSync(base, { recursive: true });
    const tar = execFileSync('git', ['archive', etiqueta, 'game/src/core', 'game/src/data', 'game/src/systems'], { cwd: raiz, maxBuffer: 1 << 28 });
    execFileSync('tar', ['-xf', '-'], { cwd: base, input: tar });
    const salida = join(base, 'dist', 'save.mjs');
    const modulos = ['core/save', 'core/saveKeeper', 'core/economy', 'data/pens'].filter((m) => existsSync(join(base, 'game/src', `${m}.ts`)));
    writeFileSync(join(base, 'entrada.ts'), modulos.map((m) => `export * from './game/src/${m}';`).join('\n'));
    await build({ configFile: false, root: base, logLevel: 'error', build: { ssr: join(base, 'entrada.ts'), outDir: join(base, 'dist'), rollupOptions: { output: { entryFileNames: 'save.mjs' } } } });
    const version = await import(pathToFileURL(salida).href);
    const { defaultSave, parseSave, purchase, PENS, SAVE_KEY } = version;
    // Desde la 2.14.0 guarda `SaveKeeper` (con su sello).
    const writeSave = version.writeSave ?? (async (store, data) => (await version.SaveKeeper.open(store)).write(data));
    const quienes = (counts) => (PENS ? Object.fromEntries(Object.entries(counts).map(([id, n]) => [id, PENS[id].residents.slice(0, n).map((r) => r.id)])) : null);
    // Compra con las reglas y los precios de esa versión; lo que aún no vendía, se salta.
    const comprando = (state, ...cosas) => cosas.reduce((s, cosa) => { const r = purchase(s, cosa); return r.ok ? r.state : s; }, state);
    const vacia = defaultSave();
    const jaulas = Object.keys(vacia.state.counts);
    const con = (n) => Object.fromEntries(jaulas.map((id, i) => [id, n(i)]));
    // Lo que una versión no conocía, su `parseSave` lo quita: queda justo lo que ella guardaba.
    const cambios = {
      vacia: {},
      'a-medias': { state: { coins: 37, counts: con((i) => (i % 2 === 0 ? 2 : 0)), shopUnlocked: true, luna: true, clinic: false }, settings: { music: false, sfx: true, joystick: true, stats: false, language: 'fr' }, book: { seen: ['cabra'], hinted: true, page: 'cabra', opened: true }, tutorial: { offered: true }, shop: { visits: 2 } },
      'mitad-del-tutorial': { state: { coins: 3, counts: vacia.state.counts, shopUnlocked: false }, tutorial: { offered: true, cleanOffered: false, clinicOffered: false, rideOffered: false } },
      'con-todo': {
        state: { coins: 1234, counts: con(() => 99), shopUnlocked: true, luna: true, clinic: true }, settings: { music: true, sfx: false, joystick: true, stats: true, language: 'ar' },
        book: { seen: jaulas, hinted: true, page: jaulas.at(-1), opened: true }, tutorial: { offered: true, cleanOffered: true, clinicOffered: true, rideOffered: true }, shop: { visits: 9 }, clinic: { visits: 4 },
        care: { dirty: ['morrito'], sick: ['kali'], muddy: ['cerdos', 'elefantes-africanos'] }, horses: { saddleHinted: true }, plan: { opened: true },
      },
    };
    cambios['recien-comprado'] = { state: comprando({ ...vacia.state, coins: 3000, shopUnlocked: true }, 'extra-cabra', 'extra-cabra', 'pantera', 'panda', 'extra-panda', 'cerdos', 'extra-cerdos', 'luna', 'clinic'), shop: { visits: 1 } };
    if (PENS) {
      const paginas = jaulas.flatMap((id) => PENS[id].residents.map((r) => r.id));
      cambios['con-paginas'] = {
        state: { ...vacia.state, coins: 77, counts: con((i) => (i % 3) + 1), shopUnlocked: true, clinic: true }, shop: { visits: 3 }, book: { seen: ['cover', ...paginas.slice(0, 20)], hinted: true, page: paginas[19], opened: true },
        settings: { ...vacia.settings, stats: false }, care: { dirty: ['rosita', 'morrito'], sick: ['gordi', 'tembo'], muddy: ['cerdos'] },
      };
    }
    for (const [caso, cambio] of Object.entries(cambios)) {
      let escrito = null;
      await writeSave({ get: async () => null, set: async (k, v) => { if (k === SAVE_KEY) escrito = v; } }, parseSave({ ...vacia, ...cambio }));
      if (escrito === null) throw new Error(`${etiqueta} ${caso}: no se ha guardado nada`);
      const guardado = JSON.parse(escrito);
      const animales = quienes(guardado.state.counts);
      partidas.push({ version: etiqueta, caso, guardado, ...(animales ? { animales } : {}) });
    }
  }
} finally {
  rmSync(temporal, { recursive: true, force: true });
}
const destino = resolve(aqui, '../tests/unit/data/partidas-viejas.json');
writeFileSync(destino, `[\n${partidas.map((p) => JSON.stringify(p)).join(',\n')}\n]\n`);
console.log(`${partidas.length} partidas en ${destino}`);
