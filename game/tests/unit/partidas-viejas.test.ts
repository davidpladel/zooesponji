import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { penSpace, spreadPositions } from '../../src/core/flock';
import { rectContains } from '../../src/core/interaction';
import { findPath, isWalkable } from '../../src/core/pathfinding';
import { loadSave, parseSave, SAVE_KEY, writeSave, type KeyValueStore, type SaveData } from '../../src/core/save';
import { buildWalkGrid, readEnclosures, readGates, readProps, readSpawn, readWater, withSolidProps, type TiledMap } from '../../src/core/tiledmap';
import { ANIMALS } from '../../src/data/animals';
import { isPenId, PENS, residentsIn } from '../../src/data/pens';

/**
 * Ningún niño pierde sus avances al cambiar el juego o el mapa (David, 2026-12-25).
 * Las partidas las escribió el código de cada versión publicada: scripts/make-partidas-viejas.mjs.
 */
const leer = (ruta: string): unknown => JSON.parse(readFileSync(fileURLToPath(new URL(ruta, import.meta.url)), 'utf8'));
const partidas = leer('./data/partidas-viejas.json') as { version: string; caso: string; guardado: Record<string, any> }[];
/** El de hoy y el grande: mientras convivan, las partidas valen para los dos. */
const mapas = (['zoo', 'zoo-grande'] as const).map((mapa) => ({ mapa, map: leer(`../../public/assets/maps/${mapa}.tmj`) as TiledMap }));

function almacen(inicial: Record<string, string>): KeyValueStore & { datos: Record<string, string> } {
  const datos = { ...inicial };
  return { datos, get: async (k) => datos[k] ?? null, set: async (k, v) => void (datos[k] = v) };
}
const abrir = (guardado: unknown): Promise<SaveData> => loadSave(almacen({ [SAVE_KEY]: JSON.stringify(guardado) }));

/** Todo lo que había en la partida vieja sigue, igual, en la abierta (la abierta puede traer campos nuevos). */
function conserva(viejo: unknown, nuevo: unknown, ruta = ''): string[] {
  if (Array.isArray(viejo)) return JSON.stringify(viejo) === JSON.stringify(nuevo) ? [] : [ruta];
  if (typeof viejo === 'object' && viejo !== null) return Object.entries(viejo).flatMap(([k, v]) => conserva(v, (nuevo as Record<string, unknown> | undefined)?.[k], `${ruta}.${k}`));
  return Object.is(viejo, nuevo) ? [] : [`${ruta}: ${String(viejo)} -> ${String(nuevo)}`];
}

describe.each(partidas)('partida de la $version, $caso', ({ guardado }) => {
  it('se abre y conserva todo lo que tenía', async () => {
    const abierta = await abrir(guardado);
    // Desde la 2.9.0 la tienda está abierta para todos: es lo único que cambia, y a mejor.
    const esperado = { ...guardado, state: { ...guardado.state, shopUnlocked: true } };
    expect(conserva(esperado, abierta)).toEqual([]);
  });

  it('las jaulas abiertas siguen abiertas, con los mismos animales', async () => {
    const abierta = await abrir(guardado);
    for (const [id, n] of Object.entries(guardado.state.counts as Record<string, number>)) {
      expect(isPenId(id), `la jaula «${id}» ya no existe`).toBe(true);
      if (isPenId(id)) expect(residentsIn(id, abierta.state.counts[id]), id).toHaveLength(n);
    }
  });

  it('guardar y volver a abrir, dos veces, no cambia nada', async () => {
    const s = almacen({ [SAVE_KEY]: JSON.stringify(guardado) });
    const primera = await loadSave(s);
    await writeSave(s, primera);
    const segunda = await loadSave(s);
    await writeSave(s, segunda);
    expect(segunda).toEqual(primera);
    expect(await loadSave(s)).toEqual(primera);
    expect(Object.keys(s.datos)).toEqual([SAVE_KEY]); // sin copia de «partida rota»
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
  });
});
