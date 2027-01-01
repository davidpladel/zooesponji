import { rectContains, type Rect } from './interaction';
import type { Vec } from './movement';
import { MIN_GAP, pickWanderTarget, segmentHitsRects } from './obstacles';
import type { EnclosureInfo, PropInfo, WaterInfo } from './tiledmap';
import type { Rng } from './wander';

/** Interior de un recinto (sin la valla) y zonas que no se pueden pisar. */
export interface PenSpace {
  inner: Rect;
  obstacles: Rect[];
}

/** Un animal que pasea: posición, destino (o null si descansa) y ms de descanso restantes. */
export interface Roamer {
  pos: Vec;
  target: Vec | null;
  rest: number;
  /** Radio del cuerpo (px). Sin él, `BODY_RADIUS`. */
  radius?: number;
}

/** Radio de un animal de 16 px: dos de ellos se separan MIN_GAP. */
export const BODY_RADIUS = MIN_GAP / 2;

/** Distancia mínima entre dos animales: la suma de sus radios. */
export function gapBetween(a: Pick<Roamer, 'radius'>, b: Pick<Roamer, 'radius'>): number {
  return (a.radius ?? BODY_RADIUS) + (b.radius ?? BODY_RADIUS);
}

export const ROAM_SPEED = 14;

/** Lo que se queda de la charca (px) un animal que bebe, si su especie no dice otra cosa (`drinks.reach`). */
const SHORE_REACH = 7;
/** Cada cuántos px de orilla se mira si se puede beber. */
const SHORE_STEP = 8;
/** Separación (px) entre dos que beben, o entre quien bebe y quien está al lado. */
const SHORE_GAP = 24;

/** Interior del recinto y lo que no se pisa dentro: la base de los props que bloquean y el agua. */
export function penSpace(
  enclosure: Rect,
  props: readonly PropInfo[] | readonly Pick<PropInfo, 'x' | 'y' | 'block'>[],
  tile: number,
  waters: readonly WaterInfo[] = [],
): PenSpace {
  const inner = {
    x: enclosure.x + tile,
    y: enclosure.y + tile,
    width: enclosure.width - 2 * tile,
    height: enclosure.height - 2 * tile,
  };
  const obstacles = props
    .filter((p) => p.block !== null && rectContains(inner, { x: p.x, y: p.y - 1 }))
    .map((p) => p.block!);
  for (const w of waters) {
    if (rectContains(inner, { x: w.x + w.width / 2, y: w.y + w.height / 2 })) obstacles.push({ x: w.x, y: w.y, width: w.width, height: w.height });
  }
  return { inner, obstacles };
}

export function tooClose(p: Vec, others: readonly Vec[], gap = MIN_GAP): boolean {
  return others.some((o) => Math.hypot(o.x - p.x, o.y - p.y) < gap);
}

/** `n` puntos del recinto separados entre sí y fuera de los obstáculos (si no caben, se relaja la separación). */
export function spreadPositions(space: PenSpace, n: number, rng: Rng, margin = 8, gap = MIN_GAP * 1.5): Vec[] {
  const { inner, obstacles } = space;
  const points: Vec[] = [];
  for (let g = gap; points.length < n && g > 0; g -= 2) {
    for (let attempt = 0; attempt < 200 && points.length < n; attempt++) {
      const p = {
        x: inner.x + margin + rng() * (inner.width - margin * 2),
        y: inner.y + margin + rng() * (inner.height - margin * 2),
      };
      if (obstacles.some((r) => rectContains(r, p, 2)) || tooClose(p, points, g)) continue;
      points.push(p);
    }
  }
  return points;
}

/**
 * Un paso de paseo. Si el siguiente punto se acerca a menos de MIN_GAP de otro animal, se detiene,
 * descansa un poco y luego elige otro destino (alejarse de alguien que ya está cerca sí se permite).
 */
export function stepRoamer(
  roamer: Roamer,
  others: readonly Roamer[],
  space: PenSpace,
  delta: number,
  rng: Rng,
  speed = ROAM_SPEED,
): Roamer {
  const { pos } = roamer;
  if (!roamer.target) {
    const rest = roamer.rest - delta;
    if (rest > 0) return { ...roamer, rest };
    const occupied = others.flatMap((o) => (o.target ? [o.pos, o.target] : [o.pos]));
    const margin = Math.max(8, roamer.radius ?? 0);
    const target = pickWanderTarget(space.inner, pos, space.obstacles, rng, margin, 12, occupied);
    return { ...roamer, target, rest: target ? 0 : 1000 };
  }

  const dx = roamer.target.x - pos.x;
  const dy = roamer.target.y - pos.y;
  const distance = Math.hypot(dx, dy);
  const step = (speed * delta) / 1000;
  const next = distance <= step ? roamer.target : { x: pos.x + (dx / distance) * step, y: pos.y + (dy / distance) * step };

  const blocked = others.some((o) => {
    const after = Math.hypot(o.pos.x - next.x, o.pos.y - next.y);
    return after < gapBetween(roamer, o) && after < Math.hypot(o.pos.x - pos.x, o.pos.y - pos.y);
  });
  if (blocked) return { ...roamer, target: null, rest: 400 + rng() * 800 };
  if (next === roamer.target) return { ...roamer, pos: next, target: null, rest: 1000 + rng() * 2000 };
  return { ...roamer, pos: next };
}

/** ¿Se puede estar en `p`? Dentro del recinto, a `margin` de la valla y fuera de los obstáculos. */
export function freeSpot(p: Vec, space: PenSpace, margin: number): boolean {
  const { inner, obstacles } = space;
  return (
    p.x >= inner.x + margin &&
    p.x <= inner.x + inner.width - margin &&
    p.y >= inner.y + margin &&
    p.y <= inner.y + inner.height - margin &&
    !obstacles.some((r) => rectContains(r, p))
  );
}

export function reachable(pos: Vec, p: Vec, space: PenSpace, margin: number): Vec | null {
  return freeSpot(p, space, margin) && !segmentHitsRects(pos, p, space.obstacles) ? p : null;
}

/** Destino para apartarse de `from`: `distance` px en dirección contraria. Null si ahí no se puede estar. */
export function fleeTarget(pos: Vec, from: Vec, space: PenSpace, distance = 20, margin = 8): Vec | null {
  const dx = pos.x - from.x;
  const dy = pos.y - from.y;
  const d = Math.hypot(dx, dy);
  if (d === 0) return null;
  return reachable(pos, { x: pos.x + (dx / d) * distance, y: pos.y + (dy / d) * distance }, space, margin);
}

/** Destino para acercarse a `to` quedándose a `keep` px. Null si ya está al lado o no hay paso. */
export function followTarget(pos: Vec, to: Vec, space: PenSpace, keep = 20, margin = 8): Vec | null {
  const dx = to.x - pos.x;
  const dy = to.y - pos.y;
  const d = Math.hypot(dx, dy);
  if (d <= keep) return null;
  return reachable(pos, { x: pos.x + (dx / d) * (d - keep), y: pos.y + (dy / d) * (d - keep) }, space, margin);
}

/** Lo cerca (px) que se queda de otra la que va detrás de ella. */
const HERD_NEAR = 22;
const HERD_FAR = 36;

/**
 * Ir en rebaño: un sitio libre junto a la más cercana de las que andan (a donde va) o, si no anda ninguna, junto a la más
 * cercana. Null si está sola o no cabe.
 */
export function herdTarget(pos: Vec, others: readonly Roamer[], space: PenSpace, rng: Rng, margin = 8): Vec | null {
  const walking = others.filter((o) => o.target !== null);
  const group = walking.length > 0 ? walking : others;
  const lead = [...group].sort((a, b) => Math.hypot(a.pos.x - pos.x, a.pos.y - pos.y) - Math.hypot(b.pos.x - pos.x, b.pos.y - pos.y))[0];
  if (!lead) return null;
  const to = lead.target ?? lead.pos;
  const occupied = others.flatMap((o) => (o.target ? [o.pos, o.target] : [o.pos]));
  for (let i = 0; i < 12; i++) {
    const angle = rng() * Math.PI * 2;
    const far = HERD_NEAR + rng() * (HERD_FAR - HERD_NEAR);
    const p = { x: to.x + Math.cos(angle) * far, y: to.y + Math.sin(angle) * far };
    if (!tooClose(p, occupied) && reachable(pos, p, space, margin)) return p;
  }
  return null;
}

/** Dónde se pone quien va detrás de otro mucho más alto: a un lado y algo por detrás, para que no lo tape entero ni le quite el toque. */
const BEHIND: readonly Vec[] = [{ x: 23, y: -15 }, { x: 26, y: -10 }, { x: 28, y: -3 }];
/** Hasta aquí (px) sigue estando con él. */
const BEHIND_NEAR = 42;
/** Más cerca que esto (px) la tapa: se tiene que apartar. */
const BEHIND_CLOSE = 22;

/** ¿Está ya con `leader`: cerca, sin meterse debajo, y no por delante? */
export function isBehind(pos: Vec, leader: Vec): boolean {
  const away = Math.hypot(leader.x - pos.x, leader.y - pos.y);
  return away >= BEHIND_CLOSE && away <= BEHIND_NEAR && pos.y <= leader.y;
}

/** Lo que se puede alejar de él (px) al dar un rodeo. */
const DETOUR_SLACK = 20;
/** Sin sitio detrás de `leader`, ¿vale ir a `target`? Solo si lo acerca o es un rodeo corto: no se va a la otra punta. */
export const keepsNear = (pos: Vec, target: Vec, leader: Vec): boolean =>
  Math.hypot(leader.x - target.x, leader.y - target.y) < Math.hypot(leader.x - pos.x, leader.y - pos.y) + DETOUR_SLACK;

/** El sitio libre más cercano detrás de `leader` (de donde va, si anda). Null si no cabe o no hay paso. `others`, sin él. */
export function behindTarget(pos: Vec, leader: Roamer, others: readonly Roamer[], space: PenSpace, margin = 8): Vec | null {
  const to = leader.target ?? leader.pos;
  const occupied = others.flatMap((o) => (o.target ? [o.pos, o.target] : [o.pos]));
  const spots = BEHIND.flatMap(({ x, y }) => [{ x: to.x + x, y: to.y + y }, { x: to.x - x, y: to.y + y }]);
  const far = (p: Vec): number => Math.hypot(p.x - pos.x, p.y - pos.y);
  return spots.sort((a, b) => far(a) - far(b)).find((p) => !tooClose(p, occupied) && reachable(pos, p, space, margin) !== null) ?? null;
}

/** Un sitio para beber: dónde se pone el animal y hacia qué lado tiene el agua. */
export interface WaterEdge {
  at: Vec;
  side: 'left' | 'right';
}

/**
 * La orilla libre más cercana con paso, a la izquierda o a la derecha del agua (se bebe de lado). Null si no hay agua en el
 * recinto o no se llega. `taken`: donde ya hay alguien, y cuánto hay que apartarse de él si es más de lo normal (`gap`: los grandes, bebiendo).
 */
export function waterEdge(space: PenSpace, waters: readonly WaterInfo[], from: Vec, taken: readonly (Vec & { gap?: number })[] = [], reach = SHORE_REACH, margin = 8): WaterEdge | null {
  let best: WaterEdge | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const w of waters) {
    if (!rectContains(space.inner, { x: w.x + w.width / 2, y: w.y + w.height / 2 })) continue;
    for (const side of ['right', 'left'] as const) {
      const shore = side === 'right' ? w.x : w.x + w.width;
      const out = side === 'right' ? -1 : 1;
      for (let y = w.y + SHORE_STEP; y <= w.y + w.height - SHORE_STEP; y += SHORE_STEP) {
        const at = { x: shore + out * reach, y };
        const distance = Math.hypot(at.x - from.x, at.y - from.y);
        if (distance >= bestDistance || taken.some((o) => Math.hypot(o.x - at.x, o.y - at.y) < Math.max(SHORE_GAP, o.gap ?? 0))) continue;
        // Que no haya nada entre él y el agua, ni por el camino.
        if (!reachable(from, at, space, margin) || segmentHitsRects(at, { x: shore + out, y }, space.obstacles)) continue;
        best = { at, side };
        bestDistance = distance;
      }
    }
  }
  return best;
}
