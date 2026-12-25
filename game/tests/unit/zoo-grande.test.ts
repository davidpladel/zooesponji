import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { ANIMALS } from '../../src/data/animals';
import { SPECIES_3D } from '../../src/data/looks3d';
import { PENS, type PenId } from '../../src/data/pens';
import { penSpace, spreadPositions, waterEdge } from '../../src/core/flock';
import { rectContains } from '../../src/core/interaction';
import { solidOverPath } from '../../src/core/mapCheck';
import { findPath, isWalkable } from '../../src/core/pathfinding';
import { landing, isAshore, isSpot, poolOf, stepSwimmer, type Swimmer } from '../../src/core/swim';
import { buildWalkGrid, readEnclosures, readGates, readProps, readSpawn, readWater, withSolidProps, type TiledMap } from '../../src/core/tiledmap';
import { zooMapFile } from '../../src/core/vista';

const load = (name: string): TiledMap => JSON.parse(readFileSync(`public/assets/maps/${name}.tmj`, 'utf8')) as TiledMap;
const today = load('zoo');
const map = load('zoo-grande');
const T = map.tilewidth;
const props = readProps(map);
const waters = readWater(map);
const grid = withSolidProps(buildWalkGrid(map), props, T);
const rngOf = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pens = readEnclosures(map).map((e) => ({ id: e.penId as PenId, e, space: penSpace(e, props, T, waters) }));
const crowd = (id: PenId): { count: number; radius: number } => ({
  count: PENS[id].residents.length + (PENS[id].companion ? 1 : 0),
  radius: Math.max(...PENS[id].residents.map((r) => ANIMALS[r.species].radius ?? 7)),
});

describe('el zoo grande', () => {
  it('tiene las mismas jaulas que el de hoy, y todas mayores por dentro', () => {
    const area = (m: TiledMap) => Object.fromEntries(readEnclosures(m).map((e) => [e.penId, e.width * e.height]));
    const [before, now] = [area(today), area(map)];
    expect(Object.keys(now).sort()).toEqual(Object.keys(before).sort());
    for (const id of Object.keys(now)) expect(now[id]!, id).toBeGreaterThan(before[id]!);
  });

  it('desde la entrada se llega andando a todas las puertas, y nada macizo pisa un camino', () => {
    const start = readSpawn(map);
    for (const g of readGates(map)) expect(findPath(grid, start, g.tile), g.penId).not.toBeNull();
    expect(solidOverPath(map)).toEqual([]);
  });

  it.each(pens)('$id: se llega a todo el suelo libre, sin rincones cerrados', ({ id, space }) => {
    const step = 4;
    const r = Math.min(crowd(id).radius, 12);
    const free = (x: number, y: number) => rectContains(space.inner, { x, y }) && !space.obstacles.some((o) => x > o.x - r && x < o.x + o.width + r && y > o.y - r && y < o.y + o.height + r);
    const cells = new Set<string>();
    for (let y = space.inner.y + r; y <= space.inner.y + space.inner.height - r; y += step) for (let x = space.inner.x + r; x <= space.inner.x + space.inner.width - r; x += step) if (free(x, y)) cells.add(`${x},${y}`);
    const total = cells.size;
    const queue = [[...cells][0]!];
    cells.delete(queue[0]!);
    for (const c of queue) {
      const [x, y] = c.split(',').map(Number) as [number, number];
      for (const n of [`${x + step},${y}`, `${x - step},${y}`, `${x},${y + step}`, `${x},${y - step}`]) if (cells.delete(n)) queue.push(n);
    }
    expect(queue.length / total).toBeGreaterThan(0.98);
  });

  const drinkers = pens.filter(({ id }) => SPECIES_3D[PENS[id].residents[0]!.species]?.drinks && waters.some((w) => rectContains(pens.find((p) => p.id === id)!.space.inner, w)));
  it.each(drinkers)('$id: quien bebe encuentra orilla casi siempre', ({ id, space }) => {
    const { reach } = SPECIES_3D[PENS[id].residents[0]!.species]!.drinks!;
    const rng = rngOf(3);
    let found = 0;
    for (let i = 0; i < 100; i++) {
      const [who, ...others] = spreadPositions(space, crowd(id).count, rng);
      if (waterEdge(space, waters, who!, others, reach)) found++;
    }
    expect(found).toBeGreaterThan(60);
  });

  const swimmers = pens.filter(({ id }) => ['pinguinos', 'estanque'].includes(id));
  it.each(swimmers)('$id: nadan todos a la vez sin pisarse, y siempre hay orilla para salir', ({ id, e, space }) => {
    const pool = poolOf(e, props, T, waters)!;
    const { count, radius } = crowd(id);
    const rng = rngOf(7);
    let all: Swimmer[] = spreadPositions(space, count, rng).map((pos) => ({ pos, target: null, rest: 0, radius }));
    let wet = 0;
    for (let i = 0; i < 6000; i++) {
      all = all.map((s, k) => stepSwimmer(s, all.filter((_, j) => j !== k), pool, 50, rng, { share: 0.6 }));
      for (const s of all) {
        expect(rectContains(space.inner, s.pos)).toBe(true);
        if (!s.target && s.rest > 100) expect(isSpot(pool, s.pos)).toBe(true);
        if (!isAshore(pool, s.pos)) wet++;
      }
    }
    expect(wet).toBeGreaterThan(6000);
    const { water } = pool;
    for (let x = water.x; x <= water.x + water.width; x += 8) {
      for (let y = water.y; y <= water.y + water.height; y += 8) {
        const out = landing(pool, { x, y });
        expect(isAshore(pool, out) && rectContains(space.inner, out), `${x},${y}`).toBe(true);
      }
    }
  });

  it('la cuidadora sale en un camino', () => {
    const start = readSpawn(map);
    expect(isWalkable(grid, start.x, start.y)).toBe(true);
  });
});

describe('qué mapa se carga', () => {
  it('el de siempre, salvo que en desarrollo se pida el grande', () => {
    expect(zooMapFile('', false)).toBe('zoo');
    expect(zooMapFile('?mapa=grande', false)).toBe('zoo');
    expect(zooMapFile('', true)).toBe('zoo');
    expect(zooMapFile('?vista=b', true)).toBe('zoo');
    expect(zooMapFile('?vista=b&mapa=grande', true)).toBe('zoo-grande');
  });
});
