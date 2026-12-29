import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { walkBy, tileCenter } from '../../src/core/movement';
import { approachTile } from '../../src/core/interaction';
import { buildWalkGrid, readEnclosures, readGates, readProps, readWater, withSolidProps, type TiledMap } from '../../src/core/tiledmap';
import { nearestStand, withLockedGates, withPenInteriors } from '../../src/core/penGrid';
import { penSpace } from '../../src/core/flock';
import { findPath, isWalkable } from '../../src/core/pathfinding';
import { gridFromAscii } from './helpers';

const T = 16;
// Recinto de 5x4 casillas en (1,0): valla '#', puerta '.' en (3,3), camino debajo.
const base = gridFromAscii([
  '#######',
  '#######',
  '#######',
  '###.###',
  '.......',
]);
// Interior: casillas (2..4, 1..2).
const space = { inner: { x: 2 * T, y: 1 * T, width: 3 * T, height: 2 * T }, obstacles: [] };

describe('withPenInteriors', () => {
  it('abre el interior del recinto y deja la valla cerrada', () => {
    const grid = withPenInteriors(base, [space], T);
    expect(isWalkable(grid, 2, 1)).toBe(true);
    expect(isWalkable(grid, 4, 2)).toBe(true);
    expect(isWalkable(grid, 1, 1)).toBe(false);
    expect(isWalkable(grid, 2, 0)).toBe(false);
    expect(isWalkable(grid, 5, 2)).toBe(false);
  });

  it('se puede entrar desde el camino por la puerta', () => {
    const grid = withPenInteriors(base, [space], T);
    expect(findPath(grid, { x: 0, y: 4 }, { x: 2, y: 1 })).not.toBeNull();
  });

  it('una roca dentro no se pisa', () => {
    const rock = { x: 3 * T, y: 1 * T, width: T, height: T };
    const grid = withPenInteriors(base, [{ ...space, obstacles: [rock] }], T);
    expect(isWalkable(grid, 3, 1)).toBe(false);
    expect(isWalkable(grid, 3, 2)).toBe(true);
  });

  it('sin recintos abiertos la rejilla no cambia', () => {
    expect(withPenInteriors(base, [], T).cells).toEqual(base.cells);
  });

  it('una roca dentro de un recinto abierto no corta el paso de la cuidadora', () => {
    // Recinto de 6x6 casillas (interior 4x4) con una roca pisable (sin block) en el centro.
    const open6 = gridFromAscii(['######', '######', '######', '######', '######', '##..##', '......']);
    const rock = { x: 3 * T, y: 3 * T, block: null };
    const s = penSpace({ x: 0, y: 0, width: 6 * T, height: 6 * T }, [rock], T);
    const grid = withPenInteriors(open6, [s], T);
    expect(isWalkable(grid, 2, 2)).toBe(true);
    expect(findPath(grid, { x: 0, y: 6 }, { x: 2, y: 2 })).not.toBeNull();
  });
});


/** David (2026-12-29): «jaulas bloqueadas pero la cuidadora puede medio entrar, aunque las puertas estén cerradas». */
describe.each(['zoo', 'zoo-grande'])('las puertas de los recintos cerrados: %s', (name) => {
  const map = JSON.parse(readFileSync(`public/assets/maps/${name}.tmj`, 'utf8')) as TiledMap;
  const props = readProps(map);
  const paths = withSolidProps(buildWalkGrid(map), props, T);
  const pens = readEnclosures(map);
  const gridWith = (open: (id: string) => boolean) => {
    const free = withLockedGates(paths, pens.filter((e) => !open(e.penId)), T);
    return withPenInteriors(free, pens.filter((e) => open(e.penId)).map((e) => penSpace(e, props, T, readWater(map))), T);
  };

  it.each(pens.map((e) => [e.penId, e] as const))('%s: cerrado no se pisa ni la puerta, ni con el dedo ni con el mando; comprado se entra', (id, pen) => {
    const gate = readGates(map).find((g) => g.penId === id)!.tile;
    const front = approachTile(gate, pen, T, paths)!;
    const into = Math.sign(gate.y - front.y);
    const locked = gridWith((p) => p !== id);
    const bought = gridWith((p) => p === id);
    for (let y = pen.y / T; y < (pen.y + pen.height) / T; y++) for (let x = pen.x / T; x < (pen.x + pen.width) / T; x++) expect(isWalkable(locked, x, y), `${x},${y}`).toBe(false);
    const inside = { x: gate.x, y: gate.y + into };
    expect(findPath(locked, front, inside)).toBeNull();
    expect(findPath(bought, front, inside)).not.toBeNull();
    for (const dx of [0, 1]) {
      const from = tileCenter({ x: front.x + dx, y: front.y }, T);
      expect(Math.floor(walkBy(locked, T, from, 0, into * 40).y / T)).toBe(front.y);
      expect(walkBy(bought, T, from, 0, into * 32).y).toBe(from.y + into * 32);
    }
  });
});

describe('nearestStand', () => {
  it('desde donde no se pisa, la casilla pisable más cercana; si se pisa, ella misma; lejos de todo, ninguna', () => {
    expect(nearestStand(base, { x: 3, y: 2 })).toEqual({ x: 3, y: 3 });
    expect(nearestStand(base, { x: 1, y: 4 })).toEqual({ x: 1, y: 4 });
    expect(nearestStand(base, { x: 3, y: 0 }, 1)).toBeNull();
  });
});
