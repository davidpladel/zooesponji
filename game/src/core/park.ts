import type { Rect } from './interaction';
import type { Vec } from './movement';
import { createGrid, findPath, isWalkable, type Point, type WalkGrid } from './pathfinding';
import { readAquarium, readBoard, readClinic, readEnclosures, readShop, readWater, type PropInfo, type TiledMap } from './tiledmap';
import type { ParkSpot } from './park3d';
import type { Rng } from './wander';

/**
 * Vida en el parque (2.13.0, bloque 3): ardillas que cruzan de un árbol a otro y pavos reales que comen grano.
 * Lógica sin dibujo; el mundo la usa en `world/ParkLife.ts`. Nada de esto se guarda.
 */

/** Cada cuánto sale una ardilla (ms de juego): entre 20 y 40 s (revisión de David: más ardillas). */
export const SQUIRREL_MIN_MS = 20_000;
export const SQUIRREL_MAX_MS = 40_000;
/** Como mucho, a la vez. */
export const MAX_SQUIRRELS = 3;
/** Una de cada cuatro ardillas es roja; las demás, la del bosque templado. [decisión mía] */
export const RED_SQUIRREL_CHANCE = 0.25;
/** px/s: corre mucho más que la cuidadora (64). */
export const SQUIRREL_SPEED = 90;
/** Revisión de David: un pavo más. */
export const PEACOCK_COUNT = 3;
/** px/s: más despacio que los visitantes (28). [decisión mía] */
export const PEACOCK_SPEED = 18;
/** A cada pavo se le puede dar grano una vez cada 2 minutos; antes, solo abre la cola. */
export const PEACOCK_GRAIN_MS = 120_000;
export const PEACOCK_COINS = 1;
/** Los árboles a los que suben las ardillas (los del parque, no los de los recintos). */
export const TREE_PROPS: readonly string[] = ['tree', 'cherry-tree'];

/** Un árbol al que sube una ardilla: su base y, en los del parque en 3D, a cuántos px del suelo le empieza la copa. */
export interface Tree extends Vec {
  crown?: number;
}
/** Los árboles del parque en 3D a los que suben, con el alto (px, a tamaño 1) al que empieza su copa: medido en los dibujos. */
export const CROWN_AT: Readonly<Record<string, number>> = { arbol: 20, cerezo: 18, arbol_alto: 23 };

/** Distancia (en casillas) de una carrera de ardilla: ni un salto ni medio zoo. */
const RUN_MIN_TILES = 3;
const RUN_MAX_TILES = 12;

export function nextSquirrelMs(rng: Rng): number {
  return SQUIRREL_MIN_MS + rng() * (SQUIRREL_MAX_MS - SQUIRREL_MIN_MS);
}

/** Lo que una ardilla no pisa: recintos, edificios, el tablón y el agua. */
export function blockedAreas(map: TiledMap): Rect[] {
  const areas: Rect[] = [];
  for (const e of readEnclosures(map)) areas.push({ x: e.x, y: e.y, width: e.width, height: e.height });
  for (const b of [readShop(map), readClinic(map), readAquarium(map)]) if (b) areas.push({ x: b.x, y: b.y, width: b.width, height: b.height });
  const board = readBoard(map);
  if (board) areas.push({ x: board.standTile.x * map.tilewidth, y: board.standTile.y * map.tileheight, width: map.tilewidth, height: map.tileheight * 2 });
  for (const w of readWater(map)) areas.push({ x: w.x, y: w.y, width: w.width, height: w.height });
  return areas;
}

const inside = (r: Rect, p: Vec): boolean => p.x >= r.x && p.x < r.x + r.width && p.y >= r.y && p.y < r.y + r.height;
const overlaps = (a: Rect, b: Rect): boolean => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** La base de cada árbol del parque (fuera de recintos, edificios y agua). */
export function parkTrees(props: readonly PropInfo[], blocked: readonly Rect[]): Vec[] {
  return props
    .filter((p) => TREE_PROPS.includes(p.prop))
    .map((p) => ({ x: p.x, y: p.y - 1 }))
    .filter((base) => !blocked.some((r) => inside(r, base)));
}

/** Lo mismo con el parque en 3D: allí casi todos los árboles son piezas del dibujo y el mapa no los trae (solo los cerezos). */
export function parkTrees3d(spots: readonly ParkSpot[], blocked: readonly Rect[]): Tree[] {
  return spots.flatMap((s) => {
    const crown = CROWN_AT[s.p];
    const base = { x: s.x, y: s.y - 1 };
    return crown === undefined || blocked.some((r) => inside(r, base)) ? [] : [{ ...base, crown: crown * (s.e ?? 1) }];
  });
}

/** Rejilla de la ardilla: todas las casillas menos las que tocan algo de `blocked`. */
export function parkGrid(width: number, height: number, tile: number, blocked: readonly Rect[]): WalkGrid {
  return createGrid(width, height, (x, y) => !blocked.some((r) => overlaps(r, { x: x * tile, y: y * tile, width: tile, height: tile })));
}

const toTile = (p: Vec, tile: number): Point => ({ x: Math.floor(p.x / tile), y: Math.floor(p.y / tile) });

/**
 * Una carrera: de un árbol a la vista (`view`, en px del mundo) a otro a 3–12 casillas, por la rejilla del parque.
 * `tile` en px. Null si no hay árbol a la vista o ningún otro al que llegar.
 */
export function squirrelRun<T extends Vec>(grid: WalkGrid, trees: readonly T[], view: Rect, rng: Rng, tile = 16): { from: T; to: T; path: Point[] } | null {
  const visible = trees.filter((t) => inside(view, t));
  if (visible.length === 0) return null;
  const start = Math.floor(rng() * visible.length);
  for (let i = 0; i < visible.length; i++) {
    const from = visible[(start + i) % visible.length]!;
    const a = toTile(from, tile);
    const targets = trees.filter((t) => {
      const b = toTile(t, tile);
      const d = Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
      return d >= RUN_MIN_TILES && d <= RUN_MAX_TILES;
    });
    if (targets.length === 0) continue;
    const offset = Math.floor(rng() * targets.length);
    for (let j = 0; j < targets.length; j++) {
      const to = targets[(offset + j) % targets.length]!;
      const path = findPath(grid, a, toTile(to, tile));
      if (path && path.length > 1) return { from, to, path };
    }
  }
  return null;
}

export function nearestTree<T extends Vec>(trees: readonly T[], from: Vec): T | null {
  let best: T | null = null;
  let bestD = Infinity;
  for (const t of trees) {
    const d = Math.hypot(t.x - from.x, t.y - from.y);
    if (d < bestD) {
      bestD = d;
      best = t;
    }
  }
  return best;
}

/** Dónde se pone la cuidadora para echarle grano a un pavo: a dos casillas, a su lado (delante le taparía la cola abierta), mejor por donde viene. Null si a ningún lado se puede. */
export function feedingTile(grid: WalkGrid, peacock: Point, keeper: Point): Point | null {
  const near = keeper.x < peacock.x ? -1 : 1;
  const side = [near, -near].find((s) => isWalkable(grid, peacock.x + s, peacock.y) && isWalkable(grid, peacock.x + 2 * s, peacock.y));
  return side === undefined ? null : { x: peacock.x + 2 * side, y: peacock.y };
}

/** Al tocar un pavo: grano (y moneda) si hace 2 minutos o más del último, o nunca; si no, solo la cola. */
export function peacockTap(lastFedMs: number | null, nowMs: number): 'grano' | 'cola' {
  return lastFedMs === null || nowMs - lastFedMs >= PEACOCK_GRAIN_MS ? 'grano' : 'cola';
}
