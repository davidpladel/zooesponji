import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { penSpace, spreadPositions } from '../../src/core/flock';
import { rectContains } from '../../src/core/interaction';
import { findPath, isWalkable } from '../../src/core/pathfinding';
import { parseSave, readSave, SAVE_KEY, type KeyValueStore, type SaveData } from '../../src/core/save';
import { COPY_KEY, SaveKeeper } from '../../src/core/saveKeeper';
import { bookStartPage } from '../../src/core/book';
import { BOOK_PAGES } from '../../src/data/book';
import { buildWalkGrid, readAquarium, readClinic, readEnclosures, readGates, readProps, readShop, readSpawn, readWater, withSolidProps, type TiledMap } from '../../src/core/tiledmap';
import { ANIMALS } from '../../src/data/animals';
import { isPenId, PEN_IDS, penCapacity, PENS, residentsIn } from '../../src/data/pens';

/**
 * Ningún niño pierde sus avances al cambiar el juego o el mapa (David, 2026-12-25).
 * Las partidas las escribió el código de cada versión publicada: scripts/make-partidas-viejas.mjs.
 */
const leer = (ruta: string): unknown => JSON.parse(readFileSync(fileURLToPath(new URL(ruta, import.meta.url)), 'utf8'));
const partidas = leer('./data/partidas-viejas.json') as { version: string; caso: string; guardado: Record<string, any>; animales?: Record<string, string[]> }[];
/** El de hoy y el grande: mientras convivan, las partidas valen para los dos. */
const mapas = (['zoo', 'zoo-grande'] as const).map((mapa) => ({ mapa, map: leer(`../../public/assets/maps/${mapa}.tmj`) as TiledMap }));

function almacen(inicial: Record<string, string>): KeyValueStore & { datos: Record<string, string> } {
  const datos = { ...inicial };
  return { datos, get: async (k) => datos[k] ?? null, set: async (k, v) => void (datos[k] = v) };
}
const loadSave = async (store: KeyValueStore): Promise<SaveData> => (await SaveKeeper.open(store)).data;
const writeSave = async (store: KeyValueStore, data: SaveData): Promise<void> => (await SaveKeeper.open(store)).write(data);
const abrir = (guardado: unknown): Promise<SaveData> => loadSave(almacen({ [SAVE_KEY]: JSON.stringify(guardado) }));

/** Todo lo que había en la partida vieja sigue, igual, en la abierta (la abierta puede traer campos nuevos). */
function conserva(viejo: unknown, nuevo: unknown, ruta = ''): string[] {
  if (Array.isArray(viejo)) return JSON.stringify(viejo) === JSON.stringify(nuevo) ? [] : [ruta];
  if (typeof viejo === 'object' && viejo !== null) return Object.entries(viejo).flatMap(([k, v]) => conserva(v, (nuevo as Record<string, unknown> | undefined)?.[k], `${ruta}.${k}`));
  return Object.is(viejo, nuevo) ? [] : [`${ruta}: ${String(viejo)} -> ${String(nuevo)}`];
}

describe.each(partidas)('partida de la $version, $caso', ({ guardado, animales }) => {
  it('se abre y conserva todo lo que tenía', async () => {
    const abierta = await abrir(guardado);
    // Desde la 2.9.0 la tienda está abierta para todos: es lo único que cambia, y a mejor.
    const esperado = { ...guardado, state: { ...guardado.state, shopUnlocked: true } };
    expect(conserva(esperado, abierta)).toEqual([]);
    expect(readSave(guardado)?.bad).toEqual([]);
  });

  it('las jaulas abiertas siguen abiertas, con los mismos animales', async () => {
    const abierta = await abrir(guardado);
    for (const [id, n] of Object.entries(guardado.state.counts as Record<string, number>)) {
      expect(isPenId(id), `la jaula «${id}» ya no existe`).toBe(true);
      if (isPenId(id)) expect(residentsIn(id, abierta.state.counts[id]), id).toHaveLength(n);
    }
  });

  it('son los mismos animales, con su nombre y en su orden', async () => {
    const { state } = await abrir(guardado);
    for (const [id, nombres] of Object.entries(animales ?? {})) if (isPenId(id)) expect(residentsIn(id, state.counts[id]).map((r) => r.id), id).toEqual(nombres);
  });

  it('el libro se abre por la página en la que se quedó', async () => {
    const { book } = await abrir(guardado);
    // En los casos «a medias» y «con todo» la página es el nombre de una jaula: no vale para esto.
    if (!BOOK_PAGES.some((p) => p.id === guardado.book?.page)) return;
    expect(bookStartPage(book)).toBe(guardado.book.page);
    for (const id of book.seen) expect(BOOK_PAGES.some((p) => p.id === id), id).toBe(true);
  });

  it('guardar y volver a abrir, dos veces, no cambia nada', async () => {
    const s = almacen({ [SAVE_KEY]: JSON.stringify(guardado) });
    const primera = await loadSave(s);
    await writeSave(s, primera);
    const segunda = await loadSave(s);
    await writeSave(s, segunda);
    expect(segunda).toEqual(primera);
    expect(await loadSave(s)).toEqual(primera);
    expect(Object.keys(s.datos)).toEqual([SAVE_KEY, COPY_KEY]); // la principal y su copia, y ninguna «partida rota»
  });

  it.each(mapas)('se puede jugar en $mapa: cada animal cae dentro de su jaula, fuera del agua y de las rocas', async ({ map }) => {
    const abierta = await abrir(guardado);
    const props = readProps(map);
    const waters = readWater(map);
    for (const e of readEnclosures(map)) {
      if (!isPenId(e.penId)) throw new Error(e.penId);
      const n = abierta.state.counts[e.penId];
      if (n === 0) continue;
      const space = penSpace(e, props, map.tilewidth, waters);
      const mayor = Math.max(...residentsIn(e.penId, n).map((r) => ANIMALS[r.species].radius ?? 0));
      let semilla = 7;
      const rng = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
      const sitios = spreadPositions(space, n + (PENS[e.penId].companion ? 1 : 0), rng, Math.max(8, mayor));
      for (const p of sitios) {
        expect(rectContains(space.inner, p), `${e.penId}: fuera de la jaula`).toBe(true);
        expect(space.obstacles.some((o) => rectContains(o, p)), `${e.penId}: en el agua o en una roca`).toBe(false);
      }
    }
  });
});

describe('partidas de antes de la 2.0 y sitio de salida', () => {
  it('la de la 1.1 (monedas y compras sueltas) se abre, se guarda y se vuelve a abrir igual', async () => {
    const s = almacen({ zooesponji_coins: '58', zooesponji_purchases: '{"panda":true,"pantera":true}' });
    const abierta = await loadSave(s);
    expect(abierta.state.coins).toBe(58);
    expect(abierta.state.counts.panda).toBeGreaterThan(0);
    expect(abierta.state.counts.pantera).toBeGreaterThan(0);
    await writeSave(s, abierta);
    // Al reabrirla, sus compras cuentan como una visita a la tienda (suma, no quita); desde ahí ya no cambia.
    const reabierta = await loadSave(s);
    expect(reabierta).toEqual({ ...abierta, shop: { visits: 1 } });
    await writeSave(s, reabierta);
    expect(await loadSave(s)).toEqual(reabierta);
  });

  it('nada de lo guardado es un sitio del mapa: la cuidadora sale siempre de la entrada', () => {
    const claves = (v: unknown): string[] => (typeof v === 'object' && v !== null && !Array.isArray(v) ? Object.entries(v).flatMap(([k, w]) => [k, ...claves(w)]) : []);
    for (const { guardado } of partidas) {
      expect(claves(guardado).filter((k) => /^(x|y|tx|ty|pos|position|tile|map)$/i.test(k))).toEqual([]);
      expect(claves(parseSave(guardado)).filter((k) => /^(x|y|tx|ty|pos|position|tile|map)$/i.test(k))).toEqual([]);
    }
  });

  it.each(mapas)('en $mapa, desde la entrada se llega a la puerta de todas las jaulas', ({ map }) => {
    const grid = withSolidProps(buildWalkGrid(map), readProps(map), map.tilewidth);
    const inicio = readSpawn(map);
    expect(isWalkable(grid, inicio.x, inicio.y)).toBe(true);
    for (const g of readGates(map)) expect(findPath(grid, inicio, g.tile), g.penId).not.toBeNull();
    for (const [sitio, edificio] of Object.entries({ tienda: readShop(map), clinica: readClinic(map), acuario: readAquarium(map) })) {
      expect(edificio, sitio).not.toBeNull();
      expect(findPath(grid, inicio, edificio!.door), sitio).not.toBeNull();
    }
  });
});

describe('cada cosa que se puede tener, una a una', () => {
  const base = partidas.find((p) => p.version === 'v2.13.0' && p.caso === 'vacia')!.guardado;
  /** Abrir, guardar y volver a abrir solo con la copia y solo con la principal: las dos valen por sí solas. */
  async function tresVeces(guardado: unknown): Promise<SaveData[]> {
    const s = almacen({ [SAVE_KEY]: JSON.stringify(guardado) });
    const guardian = await SaveKeeper.open(s);
    await guardian.write(guardian.data);
    return [guardian.data, await loadSave(almacen({ [SAVE_KEY]: s.datos[SAVE_KEY]! })), await loadSave(almacen({ [COPY_KEY]: s.datos[COPY_KEY]! }))];
  }

  /** Los animales de la 2.13.0, por orden de llegada. Cambiarlo le cambia los suyos a quien ya los compró. */
  const LLEGADA: Record<string, string[]> = {
    leon: ['bills'], cabra: ['gordi', 'nube', 'galleta', 'tolon', 'chispa'], pantera: ['noche', 'sombra'], panda: ['mochi', 'pompon', 'jose'],
    estanque: ['cuac', 'charco', 'pluma', 'remo', 'pio'], ovejas: ['lana', 'bolita', 'trueno', 'algodon', 'rizos'], cerdos: ['rosita', 'morrito', 'trufa', 'bellota', 'churro'],
    establo: ['canela', 'pepa', 'lucero', 'kiko', 'clo', 'tizon', 'miga', 'mancha'], pinguinos: ['pingu', 'copito', 'frac', 'tobogan', 'hielo'],
    sabana: ['lola', 'raya', 'brisa', 'pecas', 'zigzag', 'salto', 'miel', 'pipa'], 'elefantes-africanos': ['tembo', 'kali'], 'elefantes-asiaticos': ['raja', 'mali'],
    acuario: ['burbuja', 'ola', 'perla', 'salpicon'],
  };

  it.each(PEN_IDS)('%s: con cada cantidad de animales, siguen los mismos', async (id) => {
    for (let n = PENS[id].cost === undefined ? 1 : 0; n <= penCapacity(id); n++) {
      for (const { state } of await tresVeces({ ...base, state: { ...base.state, coins: 50 + n, counts: { ...base.state.counts, [id]: n } } })) {
        expect(state).toMatchObject({ coins: 50 + n, counts: { ...base.state.counts, [id]: n } });
        expect(residentsIn(id, state.counts[id]).map((r) => r.id)).toEqual(LLEGADA[id]!.slice(0, n));
      }
    }
  });

  it('todas las combinaciones de lecciones, y de Luna y clínica', async () => {
    for (let i = 0; i < 64; i++) {
      const si = (bit: number): boolean => (i & (1 << bit)) !== 0;
      const guardado: Record<string, any> = { ...base, state: { ...base.state, luna: si(4), clinic: si(5) }, tutorial: { offered: si(0), cleanOffered: si(1), clinicOffered: si(2), rideOffered: si(3) } };
      for (const abierta of await tresVeces(guardado)) expect({ ...abierta, shop: guardado.shop }).toEqual(guardado);
    }
  });

  it('dos malitos (Sasha entre ellos), sucios y charcos', async () => {
    const lleno = partidas.find((p) => p.version === 'v2.13.0' && p.caso === 'con-todo')!.guardado;
    const care = { dirty: ['rosita', 'churro', 'raja'], sick: ['sasha', 'kali'], muddy: ['cerdos', 'elefantes-asiaticos'] };
    for (const abierta of await tresVeces({ ...lleno, care })) expect(abierta.care).toEqual(care);
  });
});
