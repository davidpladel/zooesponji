import type { Vec } from './movement';
import { isWalkable, type Point, type WalkGrid } from './pathfinding';
import { besideStanding } from './vista';

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface GateRef {
  penId: string;
  tile: Point;
}

/**
 * Puerta de recinto (2 casillas de ancho) justo delante de la que está la cuidadora: en la casilla de
 * arriba o de abajo de cualquiera de sus dos casillas. Ahí se abre la ventana de dar de comer.
 */
export function gateAtDoorstep<T extends GateRef>(keeperTile: Point, gates: readonly T[]): T | null {
  return (
    gates.find(
      (g) =>
        Math.abs(keeperTile.y - g.tile.y) === 1 && (keeperTile.x === g.tile.x || keeperTile.x === g.tile.x + 1),
    ) ?? null
  );
}

export function rectContains(rect: Rect, point: Vec, margin = 0): boolean {
  return (
    point.x >= rect.x - margin &&
    point.x <= rect.x + rect.width + margin &&
    point.y >= rect.y - margin &&
    point.y <= rect.y + rect.height + margin
  );
}

export function isDropOnTarget(drop: Vec, target: Rect, margin: number): boolean {
  return rectContains(target, drop, margin);
}

const NEIGHBOURS: readonly (readonly [number, number])[] = [
  [0, 1],
  [0, -1],
  [1, 0],
  [-1, 0],
];

/** Casilla transitable junto a la puerta y fuera del recinto: donde se para la cuidadora para dar de comer. */
export function approachTile(gate: Point, enclosure: Rect, tileSize: number, grid: WalkGrid): Point | null {
  for (const [dx, dy] of NEIGHBOURS) {
    const x = gate.x + dx;
    const y = gate.y + dy;
    if (!isWalkable(grid, x, y)) continue;
    const center = { x: x * tileSize + tileSize / 2, y: y * tileSize + tileSize / 2 };
    if (!rectContains(enclosure, center)) return { x, y };
  }
  return null;
}

/** El elemento más cercano a `point` a no más de `radius`, o null. */
export function nearestWithin<T extends Vec>(items: readonly T[], point: Vec, radius: number): T | null {
  let best: T | null = null;
  let bestDistance = radius;
  for (const item of items) {
    const distance = Math.hypot(item.x - point.x, item.y - point.y);
    if (distance <= bestDistance) {
      best = item;
      bestDistance = distance;
    }
  }
  return best;
}

/**
 * Distancia de un toque a un animal. A los grandes se les toca el cuerpo, no los pies: el centro
 * sube y la distancia se descuenta en lo que su radio pasa de `base` (el de un animal de 16 px).
 */
export function tapDistance(feet: Vec, radius: number, point: Vec, base = 7): number {
  const extra = Math.max(0, radius - base);
  return Math.hypot(feet.x - point.x, feet.y - extra - point.y) - extra;
}

/** Lo que se puede tocar de un animal: dónde pisa, su radio y, si su dibujo es alto (3D), cuánto mide. */
export interface TapBody extends Vec {
  radius: number;
  tall?: number;
  /** Subido a algo: cuánto se le ve por encima de sus pies (px). */
  up?: number;
}
/** De la cabeza hacia abajo, lo que ya cubre el margen del dedo (px). */
const TAP_HEAD = 12;

/** Distancia de un toque a un animal, contando todo su alto: a uno en 3D también se le toca la cara. */
export function tapBodyDistance(body: TapBody, point: Vec): number {
  const usual = tapDistance(body, body.radius, point);
  if (body.tall === undefined) return usual;
  const up = Math.min(Math.max(0, body.y - point.y), Math.max(0, body.tall - TAP_HEAD));
  return Math.min(usual, Math.hypot(body.x - point.x, body.y - up - point.y));
}

/**
 * A quién se ha tocado, a no más de `reach`. Si el dedo cae encima de varios, el de delante: un caballo alto no le quita el toque
 * a la gallina que tiene delante. Si no cae encima de ninguno, el más cercano. `ratio`: con la vista tumbada, `finger` es un punto
 * del suelo, y los animales están de pie.
 */
export function tappedBody<T extends TapBody>(bodies: readonly T[], finger: Vec, reach: number, ratio = 1): T | null {
  const beside = (b: T): Vec => {
    const point = besideStanding(finger, b.y, ratio);
    return { x: point.x, y: point.y + (b.up ?? 0) };
  };
  const covers = (b: T): boolean => {
    const point = beside(b);
    return Math.abs(b.x - point.x) <= b.radius && point.y <= b.y + 4 && point.y >= b.y - (b.tall ?? b.radius * 2);
  };
  const tall = bodies.some((b) => b.tall !== undefined);
  const under = tall ? bodies.filter(covers) : [];
  if (under.length > 0) return under.reduce((front, b) => (b.y > front.y ? b : front));
  let best: T | null = null;
  let bestDistance = reach;
  for (const body of bodies) {
    const distance = tapBodyDistance(body, beside(body));
    if (distance <= bestDistance) {
      best = body;
      bestDistance = distance;
    }
  }
  return best;
}

/** Lo que separa dos rectángulos en línea recta; 0 si se tocan. */
export function rectsDistance(a: Rect, b: Rect): number {
  return Math.hypot(Math.max(0, b.x - a.x - a.width, a.x - b.x - b.width), Math.max(0, b.y - a.y - a.height, a.y - b.y - b.height));
}

export function rectsOverlap(a: Rect, b: Rect, margin = 0): boolean {
  return (
    a.x - margin < b.x + b.width && a.x + a.width + margin > b.x && a.y - margin < b.y + b.height && a.y + a.height + margin > b.y
  );
}
