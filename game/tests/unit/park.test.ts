import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  MAX_SQUIRRELS,
  PEACOCK_COUNT,
  PEACOCK_GRAIN_MS,
  SQUIRREL_MAX_MS,
  SQUIRREL_MIN_MS,
  blockedAreas,
  feedingTile,
  nearestTree,
  nextSquirrelMs,
  parkGrid,
  parkTrees,
  parkTrees3d,
  peacockTap,
  squirrelRun,
} from '../../src/core/park';
import { createGrid } from '../../src/core/pathfinding';
import type { ParkSpot } from '../../src/core/park3d';
import { readProps, type PropInfo, type TiledMap } from '../../src/core/tiledmap';

const url = new URL('../../public/assets/maps/zoo.tmj', import.meta.url);
const map = JSON.parse(readFileSync(fileURLToPath(url), 'utf8')) as TiledMap;
const TILE = map.tilewidth;

const prop = (name: string, x: number, y: number): PropInfo => ({ prop: name, x, y, flat: false, z: 0, block: null, zone: null, walk: false, solid: false, flip: false });
/** Rng fijo que va dando vueltas por estos valores. */
const seq = (...values: number[]) => {
  let i = 0;
  return () => values[i++ % values.length]!;
};

describe('cuántos (revisión de David: más ardillas y un pavo más)', () => {
  it('tres pavos reales y hasta tres ardillas a la vez', () => {
    expect(PEACOCK_COUNT).toBe(3);
    expect(MAX_SQUIRRELS).toBe(3);
  });
});

describe('ardillas: cada cuánto', () => {
  it('sale entre 20 y 40 s', () => {
    expect(SQUIRREL_MIN_MS).toBe(20_000);
    expect(SQUIRREL_MAX_MS).toBe(40_000);
    expect(nextSquirrelMs(() => 0)).toBe(SQUIRREL_MIN_MS);
    expect(nextSquirrelMs(() => 0.999)).toBeLessThan(SQUIRREL_MAX_MS);
    expect(nextSquirrelMs(() => 0.999)).toBeGreaterThan(SQUIRREL_MIN_MS);
  });
});

describe('pavos: grano o solo cola', () => {
  it('la primera vez, grano', () => expect(peacockTap(null, 0)).toBe('grano'));
  it('antes de 2 minutos, solo la cola', () => expect(peacockTap(0, PEACOCK_GRAIN_MS - 1)).toBe('cola'));
  it('a los 2 minutos, otra vez grano', () => expect(peacockTap(0, PEACOCK_GRAIN_MS)).toBe('grano'));
});

describe('dónde se pone la cuidadora para darle grano', () => {
  const open = createGrid(12, 12, () => true);
  it('a su lado, a dos casillas, por donde ella viene: delante le taparía la cola abierta', () => {
    expect(feedingTile(open, { x: 6, y: 6 }, { x: 2, y: 10 })).toEqual({ x: 4, y: 6 });
    expect(feedingTile(open, { x: 6, y: 6 }, { x: 9, y: 10 })).toEqual({ x: 8, y: 6 });
    // Justo debajo: a uno de los dos lados, nunca se queda delante.
    expect(feedingTile(open, { x: 6, y: 6 }, { x: 6, y: 9 })!.y).toBe(6);
  });
  it('si por ese lado no se puede pisar, al otro; si por ninguno, null', () => {
    const wall = createGrid(12, 12, (x) => x !== 5);
    expect(feedingTile(wall, { x: 6, y: 6 }, { x: 2, y: 10 })).toEqual({ x: 8, y: 6 });
    expect(feedingTile(createGrid(12, 12, (x) => x === 6), { x: 6, y: 6 }, { x: 6, y: 9 })).toBeNull();
  });
});

describe('árboles', () => {
  it('nearestTree elige el más cercano; sin árboles, null', () => {
    expect(nearestTree([{ x: 100, y: 0 }, { x: 10, y: 5 }, { x: -50, y: 0 }], { x: 0, y: 0 })).toEqual({ x: 10, y: 5 });
    expect(nearestTree([], { x: 0, y: 0 })).toBeNull();
  });

  it('parkTrees deja fuera los de dentro de un recinto y lo que no es árbol', () => {
    const trees = parkTrees([prop('tree', 20, 20), prop('cherry-tree', 200, 40), prop('tree', 120, 120), prop('bush', 30, 30)], [{ x: 100, y: 100, width: 50, height: 50 }]);
    expect(trees).toEqual([{ x: 20, y: 19 }, { x: 200, y: 39 }]);
  });
});

describe('carreras de ardilla con el mapa del zoo', () => {
  const blocked = blockedAreas(map);
  const trees = parkTrees(readProps(map), blocked);
  const grid = parkGrid(map.width, map.height, TILE, blocked);
  const whole = { x: 0, y: 0, width: map.width * TILE, height: map.height * TILE };

  it('hay árboles del parque de sobra', () => {
    expect(trees.length).toBeGreaterThanOrEqual(10);
  });

  it('ninguna carrera pisa un recinto, un edificio, el tablón ni el agua', () => {
    let runs = 0;
    for (let i = 0; i < trees.length; i++) {
      // Vista de una sola casilla alrededor del árbol i: la carrera sale de él.
      const t = trees[i]!;
      const view = { x: t.x - 1, y: t.y - 1, width: 2, height: 2 };
      for (const r of [0, 0.3, 0.6, 0.9]) {
        const run = squirrelRun(grid, trees, view, seq(0, r), TILE);
        if (!run) continue;
        runs++;
        for (const step of run.path) {
          const cell = { x: step.x * TILE, y: step.y * TILE, width: TILE, height: TILE };
          const hit = blocked.find((b) => cell.x < b.x + b.width && b.x < cell.x + cell.width && cell.y < b.y + b.height && b.y < cell.y + cell.height);
          expect(hit, `casilla ${step.x},${step.y}`).toBeUndefined();
        }
      }
    }
    expect(runs).toBeGreaterThan(trees.length);
    expect(squirrelRun(grid, trees, whole, Math.random, TILE)).not.toBeNull();
  });

  it('sin árboles a la vista, no sale', () => {
    expect(squirrelRun(grid, trees, { x: -500, y: -500, width: 10, height: 10 }, Math.random, TILE)).toBeNull();
  });
});

describe('árboles del parque en 3D', () => {
  const spot = (p: string, x: number, y: number, e?: number) => ({ p, x, y, ...(e !== undefined && { e }) });

  it('salen de las piezas del dibujo, con el alto de su copa; ni los de dentro de una jaula ni lo que no es árbol', () => {
    const trees = parkTrees3d([spot('arbol', 20, 20), spot('arbol_alto', 60, 20, 0.5), spot('cerezo', 90, 20), spot('arbol', 120, 120), spot('banco', 30, 30)], [{ x: 100, y: 100, width: 50, height: 50 }]);
    expect(trees).toEqual([{ x: 20, y: 19, crown: 20 }, { x: 60, y: 19, crown: 11.5 }, { x: 90, y: 19, crown: 18 }]);
  });

  // GitHub no tiene los dibujos.
  const manifest = new URL('../../public/art/manifest.json', import.meta.url);
  const spots = existsSync(manifest) ? (JSON.parse(readFileSync(manifest, 'utf8')) as { parque3dGrande?: { puestos: ParkSpot[] } }).parque3dGrande?.puestos : undefined;
  it.skipIf(!spots)('zoo grande: desde cualquier árbol a la vista casi siempre sale una ardilla, no solo junto a los cerezos', () => {
    const big = JSON.parse(readFileSync(fileURLToPath(new URL('../../public/assets/maps/zoo-grande.tmj', import.meta.url)), 'utf8')) as TiledMap;
    const blocked = blockedAreas(big);
    const trees = parkTrees3d(spots!, blocked);
    const grid = parkGrid(big.width, big.height, TILE, blocked);
    expect(trees.length).toBeGreaterThan(100);
    // Lo que se ve en un móvil apaisado, con ese árbol en el centro.
    const runs = trees.filter((t) => squirrelRun(grid, trees, { x: t.x - 160, y: t.y - 100, width: 320, height: 200 }, seq(0.1, 0.5), TILE) !== null);
    expect(runs.length / trees.length).toBeGreaterThan(0.95);
  });
});
