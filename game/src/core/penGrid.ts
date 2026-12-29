import type { PenSpace } from './flock';
import { rectContains } from './interaction';
import { createGrid, isWalkable, type Point, type WalkGrid } from './pathfinding';
import type { Rect } from './interaction';

/**
 * Los caminos con las puertas de los recintos cerrados sin paso: en el mapa la puerta es camino siempre, y con el candado puesto la cuidadora se
 * metía en ella y quedaba detrás de la madera (David, 2026-12-29).
 */
export function withLockedGates(paths: WalkGrid, locked: readonly Rect[], tile: number): WalkGrid {
  return createGrid(paths.width, paths.height, (x, y) => isWalkable(paths, x, y) && !locked.some((r) => rectContains(r, { x: x * tile + tile / 2, y: y * tile + tile / 2 })));
}

/** La casilla pisable más cercana a `from` (ella misma si se pisa). Null si no hay ninguna a menos de `reach`. */
export function nearestStand(grid: WalkGrid, from: Point, reach = 12): Point | null {
  let best: Point | null = null;
  let least = Infinity;
  for (let y = from.y - reach; y <= from.y + reach; y++)
    for (let x = from.x - reach; x <= from.x + reach; x++) {
      const away = Math.hypot(x - from.x, y - from.y);
      if (away >= least || !isWalkable(grid, x, y)) continue;
      best = { x, y };
      least = away;
    }
  return best;
}

/**
 * Rejilla de la cuidadora: los caminos de siempre más el interior de los recintos abiertos.
 * La valla sigue cerrada (se entra por la puerta, que ya es camino) y las rocas, árboles y agua
 * del recinto no se pisan. Los visitantes siguen usando la rejilla original.
 */
export function withPenInteriors(grid: WalkGrid, spaces: readonly PenSpace[], tile: number): WalkGrid {
  const inside = (x: number, y: number): boolean => {
    const center = { x: x * tile + tile / 2, y: y * tile + tile / 2 };
    return spaces.some((s) => rectContains(s.inner, center) && !s.obstacles.some((o) => rectContains(o, center)));
  };
  return createGrid(grid.width, grid.height, (x, y) => isWalkable(grid, x, y) || inside(x, y));
}
