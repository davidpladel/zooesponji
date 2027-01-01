import { reachable, type PenSpace, type WaterEdge } from './flock';
import type { Rect } from './interaction';
import type { Vec } from './movement';
import type { PropInfo } from './tiledmap';

/** Comer de lo alto de los árboles de la jaula (las jirafas), sin Phaser. Qué árboles y dónde les cuelgan las ramas, en `data/branches.ts`. */

/** La punta de una rama: a cuántos px del tronco (negativo, a su izquierda). */
export interface Branch {
  tree: Vec;
  x: number;
}

/** Se ponen un poco por delante del árbol: así su cabeza se pinta encima de las hojas. */
const IN_FRONT = 3;
/** Un árbol, una jirafa: quien come a menos de esto del tronco lo tiene ocupado. */
const TREE_GAP = 70;
/** Y nadie parado justo en ese sitio. */
const SPOT_GAP = 20;

export function branchesIn(inside: Rect, props: readonly PropInfo[], known: Readonly<Record<string, readonly number[]>>): Branch[] {
  return props.flatMap((p) => {
    if (p.x < inside.x || p.x > inside.x + inside.width || p.y < inside.y || p.y > inside.y + inside.height) return [];
    return (known[p.prop] ?? []).map((x) => ({ tree: { x: p.x, y: p.y }, x: p.x + x }));
  });
}

/**
 * Dónde ponerse para comer de la rama más cercana a la que se llega andando, y a qué lado le queda; null si no hay ninguna libre.
 * `reach`: lo que asoma el morro por delante de su centro con el cuello estirado. `eating`: los sitios de los que ya comen; `near`: dónde está el resto.
 */
export function branchSpot(space: PenSpace, branches: readonly Branch[], from: Vec, eating: readonly Vec[], near: readonly Vec[], reach: number, margin = 8): WaterEdge | null {
  let best: WaterEdge | null = null;
  let nearest = Number.POSITIVE_INFINITY;
  for (const b of branches) {
    // Por fuera, mirando al tronco.
    const side = b.x < b.tree.x ? 'right' : 'left';
    const at = { x: b.x + (side === 'right' ? -reach : reach), y: b.tree.y + IN_FRONT };
    const far = Math.hypot(at.x - from.x, at.y - from.y);
    if (far >= nearest || eating.some((o) => Math.hypot(o.x - b.tree.x, o.y - b.tree.y) < TREE_GAP) || near.some((o) => Math.hypot(o.x - at.x, o.y - at.y) < SPOT_GAP)) continue;
    if (!reachable(from, at, space, margin)) continue;
    best = { at, side };
    nearest = far;
  }
  return best;
}
