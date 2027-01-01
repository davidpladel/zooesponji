import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import type { PenId } from '../../src/data/pens';
import { reachesAnimal } from '../../src/core/feedReach';
import { freeSpot, penSpace } from '../../src/core/flock';
import { findPathOrNearest } from '../../src/core/pathfinding';
import { withPenInteriors } from '../../src/core/penGrid';
import { buildWalkGrid, readEnclosures, readGates, readProps, readWater, withSolidProps, type TiledMap } from '../../src/core/tiledmap';

describe('la cuidadora llega al animal que se ha tocado', () => {
  it('de camino, solo si está a su lado; parada donde acaba el camino, también con un árbol o una roca por medio', () => {
    expect(reachesAnimal(18, false)).toBe(true);
    expect(reachesAnimal(19, false)).toBe(false);
    expect(reachesAnimal(25.3, true)).toBe(true);
    expect(reachesAnimal(40, true)).toBe(false);
  });

  // La lección de limpiar al elefante (2026-12-29): estaba pegado a una palmera, ella se paraba a 25 px y no se abría nada.
  describe.each(['zoo', 'zoo-grande'])('%s', (name) => {
    const map = JSON.parse(readFileSync(`public/assets/maps/${name}.tmj`, 'utf8')) as TiledMap;
    const T = map.tilewidth;
    const props = readProps(map);
    const pens = readEnclosures(map).map((e) => ({ id: e.penId as PenId, space: penSpace(e, props, T, readWater(map)) }));
    const grid = withPenInteriors(withSolidProps(buildWalkGrid(map), props, T), pens.map((p) => p.space), T);

    it.each(pens)('$id: esté donde esté el animal, donde ella se para le llega', ({ id, space }) => {
      const gate = readGates(map).find((g) => g.penId === id)!.tile;
      const ends = new Map<string, { x: number; y: number } | null>();
      const { inner } = space;
      const far: string[] = [];
      for (let x = inner.x; x <= inner.x + inner.width; x += 2) {
        for (let y = inner.y; y <= inner.y + inner.height; y += 2) {
          if (!freeSpot({ x, y }, space, 8)) continue;
          const tile = { x: Math.floor(x / T), y: Math.floor(y / T) };
          const key = `${tile.x},${tile.y}`;
          if (!ends.has(key)) ends.set(key, findPathOrNearest(grid, gate, tile)?.at(-1) ?? null);
          const end = ends.get(key);
          if (!end || !reachesAnimal(Math.hypot((end.x + 0.5) * T - x, (end.y + 0.5) * T - y), true)) far.push(`${x},${y}`);
        }
      }
      expect(far).toEqual([]);
    });
  });
});
