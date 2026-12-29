import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { penSpace } from '../../src/core/flock';
import { isWalkable } from '../../src/core/pathfinding';
import { withPenInteriors } from '../../src/core/penGrid';
import { buildWalkGrid, objectsOf, readEnclosures, readGates, readProps, readWater, withSolidProps, type TiledMap } from '../../src/core/tiledmap';
import { PUESTAS, TAPADA, casillaTapada, fachadas, tapada, type Pieza } from '../../scripts/tapada';

const map = JSON.parse(readFileSync('public/assets/maps/zoo-grande.tmj', 'utf8')) as TiledMap;
const T = map.tilewidth;
const props = readProps(map);
const pens = readEnclosures(map);
const paths = withSolidProps(buildWalkGrid(map), props, T);
const grid = withPenInteriors(paths, pens.map((e) => penSpace(e, props, T, readWater(map))), T);
const pieces = [...PUESTAS, ...fachadas(objectsOf(map))];

/** David (2026-12-29): «en algunos puntos como las rocas de los leones la cuidadora se pone como en medio de la textura». */
describe('la cuidadora no se mete en los dibujos', () => {
  it('en ninguna casilla que se pisa, de las jaulas y del parque, la tapa más de media roca o caseta', () => {
    const bad: string[] = [];
    for (let y = 0; y < grid.height; y++)
      for (let x = 0; x < grid.width; x++) {
        if (!isWalkable(grid, x, y)) continue;
        const share = casillaTapada(x, y, pieces);
        if (share > TAPADA) bad.push(`${pens.find((e) => x * T > e.x && x * T < e.x + e.width && y * T > e.y && y * T < e.y + e.height)?.penId ?? 'camino'} ${x},${y} (${Math.round(share * 100)} %)`);
      }
    expect(bad).toEqual([]);
  });

  it('todo lo que se pisa en cada jaula se alcanza desde su puerta', () => {
    for (const pen of pens) {
      const gate = readGates(map).find((g) => g.penId === pen.penId)!.tile;
      const inside = (x: number, y: number): boolean => x * T > pen.x && x * T < pen.x + pen.width - T && y * T > pen.y && y * T < pen.y + pen.height - T;
      const seen = new Set([`${gate.x},${gate.y}`]);
      const queue = [gate];
      for (const p of queue)
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const [x, y] = [p.x + dx, p.y + dy];
          if (seen.has(`${x},${y}`) || !isWalkable(grid, x, y) || !inside(x, y)) continue;
          seen.add(`${x},${y}`);
          queue.push({ x, y });
        }
      const lost: string[] = [];
      for (let y = 0; y < grid.height; y++) for (let x = 0; x < grid.width; x++) if (inside(x, y) && isWalkable(grid, x, y) && !seen.has(`${x},${y}`)) lost.push(`${x},${y}`);
      expect(lost, pen.penId).toEqual([]);
    }
  });

  it('por delante o lejos no la tapa nada, y los árboles no cuentan: detrás de su copa se sigue pasando', () => {
    const rock: Pieza = { p: 'roca_leones', x: 100, y: 100, e: 1 };
    expect(tapada(100, 104, [rock])).toBe(0);
    expect(tapada(100, 20, [rock])).toBe(0);
    expect(tapada(100, 92, [rock])).toBeGreaterThan(0.9);
    expect(PUESTAS.filter((q) => /^(arbol|acacia|pino|palmera|cerezo|bambu|frutal)/.test(q.p))).toEqual([]);
  });
});
