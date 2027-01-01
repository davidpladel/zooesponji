import { freeSpot, penSpace, ROAM_SPEED, stepRoamer, tooClose, type PenSpace, type Roamer } from './flock';
import { rectContains, type Rect } from './interaction';
import type { Vec } from './movement';
import { MIN_GAP, pickWanderTarget, segmentHitsRects } from './obstacles';
import type { PropInfo, WaterInfo } from './tiledmap';
import type { Rng } from './wander';

/** El agua de un recinto cuyos animales nadan (`swims` de la especie). Los que no nadan siguen con `PenSpace`: ahí el agua no se pisa. */
export interface Pool {
  /** El recinto con el agua libre. */
  open: PenSpace;
  /** El agua del mapa, con la tierra de la orilla que lleva pintada por dentro. */
  water: Rect;
  /** Donde cabe el cuerpo entero sin tocar esa tierra: aquí se nada. */
  deep: Rect;
  /** Nenúfares: sus puntos de apoyo. */
  pads: readonly Vec[];
}

/** Lo que mide la tierra pintada, más medio cuerpo (px). */
const BANK = { side: 13, top: 8, bottom: 10 };
/** A cuánto del agua se queda al salir: el centro de la primera casilla que pisa la cuidadora. */
const LANDING_OUT = 8;
const LANDING_STEP = 8;
/** El que sigue a otro echa a andar cuando se le aleja `far`, y se queda a `keep`. */
const FOLLOW = { far: 30, keep: 20 };
/** Cuánto se aparta para rodear a quien le corta el paso. */
const DETOUR = 22;
/** El dibujo del nenúfar: su centro queda por encima de su punto de apoyo, y mide medio ancho. */
const PAD = { up: 9, half: 8 };
/** Lo que baja el suelo del dibujo 3D respecto al punto del animal, y medio cuerpo. */
const FEET = 4;
const HALF_BODY = 6;

/** ¿Es una catarata? Su dibujo cae justo hasta el borde de abajo de esa agua: por ahí no se nada. */
const isWaterfall = (w: WaterInfo, props: readonly PropInfo[]): boolean =>
  props.some((p) => p.prop.includes('waterfall') && p.x >= w.x && p.x <= w.x + w.width && p.y === w.y + w.height);

export function poolOf(enclosure: Rect, props: readonly PropInfo[], tile: number, waters: readonly WaterInfo[]): Pool | null {
  const { inner } = penSpace(enclosure, props, tile);
  const inside = waters.filter((o) => o.kind === 'agua' && rectContains(inner, { x: o.x + o.width / 2, y: o.y + o.height / 2 }));
  const falls = inside.filter((o) => isWaterfall(o, props));
  const w = inside.find((o) => !falls.includes(o));
  if (!w) return null;
  const open = penSpace(enclosure, props, tile, falls);
  const water = { x: w.x, y: w.y, width: w.width, height: w.height };
  const deep = { x: w.x + BANK.side, y: w.y + BANK.top, width: w.width - 2 * BANK.side, height: w.height - BANK.top - BANK.bottom };
  return { open, water, deep, pads: props.filter((p) => p.flat && p.walk && rectContains(water, p)).map(({ x, y }) => ({ x, y })) };
}

export const isAfloat = (pool: Pool, p: Vec): boolean => rectContains(pool.deep, p);
export const isAshore = (pool: Pool, p: Vec): boolean => !rectContains(pool.water, p);
/** ¿Se puede parar ahí? En el agua o en la hierba, no en la tierra de la orilla. */
export const isSpot = (pool: Pool, p: Vec): boolean => isAfloat(pool, p) || isAshore(pool, p);

/** ¿Pasa por detrás de un nenúfar? Entonces el nenúfar se ve por delante de él. */
export const padInFront = (pool: Pool, p: Vec): boolean => pool.pads.some((pad) => Math.abs(pad.x - p.x) < PAD.half + HALF_BODY && p.y + FEET < pad.y - PAD.up);

export interface SwimStyle {
  /** De 0 a 1: cuántas veces elige ir al agua. */
  share: number;
  /** Cuántas veces más rápido que los demás nada (`speed`) y anda (`walk`). */
  speed?: number;
  walk?: number;
  /** Dónde está el animal al que sigue a todas partes. */
  leader?: Vec | null;
  /** Ms de más que descansa cada vez que llega a un sitio. */
  extraRest?: number;
  /** Cuántos caben en el agua a la vez (charcas pequeñas): los demás esperan fuera y no la cruzan. */
  atMost?: number;
}
export interface Swimmer extends Roamer {
  /** Va dando un rodeo para llegar a quien sigue. */
  detour?: boolean;
}

/** ¿Ya no cabe nadie más en el agua? Cuentan los que están dentro y los que van para allá. */
export const isFull = (pool: Pool, others: readonly Roamer[], atMost: number): boolean => others.filter((o) => !isAshore(pool, o.pos) || (o.target && !isAshore(pool, o.target))).length >= atMost;

/** Al ir de un sitio a otro, ¿se tira de barriga? Solo en trechos largos y en seco. */
export function slidesTo(pool: Pool, from: Vec, to: Vec, slides: { share: number; far: number }, rng: Rng): boolean {
  if (Math.hypot(to.x - from.x, to.y - from.y) < slides.far || !isAshore(pool, from) || !isAshore(pool, to) || segmentHitsRects(from, to, [pool.water])) return false;
  return rng() < slides.share;
}

function swimTarget(pool: Pool, from: Vec, wet: boolean, rng: Rng, occupied: readonly Vec[], margin: number, around = false): Vec | null {
  if (wet) return pickWanderTarget(pool.deep, from, pool.open.obstacles, rng, 1, 12, occupied);
  for (let i = 0; i < 24; i++) {
    const p = pickWanderTarget(pool.open.inner, from, pool.open.obstacles, rng, margin, 1, occupied);
    if (p && isAshore(pool, p) && !(around && isAshore(pool, from) && segmentHitsRects(from, p, [pool.water]))) return p;
  }
  return null;
}

/** Un sitio a `keep` px de `leader`, por el lado por el que se llega; si cae en la orilla o en la valla, girando alrededor. */
export function followSpot(pool: Pool, pos: Vec, leader: Vec, margin = 8): Vec | null {
  const from = Math.atan2(pos.y - leader.y, pos.x - leader.x);
  for (const keep of [FOLLOW.keep, FOLLOW.keep + 6, FOLLOW.keep - 5]) {
    for (let i = 0; i <= 12; i++) {
      for (const side of i === 0 ? [0] : [1, -1]) {
        const a = from + (side * i * Math.PI) / 12;
        const p = { x: leader.x + Math.cos(a) * keep, y: leader.y + Math.sin(a) * keep };
        if (isSpot(pool, p) && freeSpot(p, pool.open, margin)) return p;
      }
    }
  }
  return null;
}

/** Se aparta a un lado de por donde iba. */
function aside(pool: Pool, pos: Vec, target: Vec, others: readonly Roamer[], rng: Rng): Vec | null {
  const angle = Math.atan2(target.y - pos.y, target.x - pos.x);
  const first = rng() < 0.5 ? 1 : -1;
  for (const side of [first, -first]) {
    const p = { x: pos.x + Math.cos(angle + (side * Math.PI) / 2) * DETOUR, y: pos.y + Math.sin(angle + (side * Math.PI) / 2) * DETOUR };
    if (isSpot(pool, p) && freeSpot(p, pool.open, 8) && !tooClose(p, others.map((o) => o.pos))) return p;
  }
  return null;
}

/** Un paso de un animal que nada: va y viene entre el agua y la hierba, o detrás de `leader`. Como `stepRoamer`, no pisa a nadie. */
export function stepSwimmer(swimmer: Swimmer, others: readonly Roamer[], pool: Pool, delta: number, rng: Rng, style: SwimStyle): Swimmer {
  const { pos, target } = swimmer;
  const speed = ROAM_SPEED * ((isAfloat(pool, pos) ? style.speed : style.walk) ?? 1);
  const go = (to: Vec): Roamer => stepRoamer({ ...swimmer, target: to, rest: 0 }, others, pool.open, delta, rng, speed);
  const occupied = others.flatMap((o) => (o.target ? [o.pos, o.target] : [o.pos]));

  if (style.leader && !(swimmer.detour && target)) {
    const away = Math.hypot(style.leader.x - pos.x, style.leader.y - pos.y);
    if (!target && away <= FOLLOW.far && isSpot(pool, pos)) return { ...swimmer, rest: 0, detour: false };
    const spot = followSpot(pool, pos, style.leader);
    if (!spot) return { ...swimmer, target: null, detour: false };
    const next = go(spot);
    if (next.target || next.pos === spot) return { ...next, rest: 0, detour: false };
    // Alguien le corta el paso: lo rodea.
    return { ...swimmer, target: aside(pool, pos, spot, others, rng) ?? swimTarget(pool, pos, isAfloat(pool, pos), rng, occupied, 8), rest: 0, detour: true };
  }

  if (!target) {
    const rest = swimmer.rest - delta;
    if (rest > 0) return { ...swimmer, rest };
    const wet = rng() < style.share && !(style.atMost !== undefined && isFull(pool, others, style.atMost));
    const to = swimTarget(pool, pos, wet, rng, occupied, Math.max(8, swimmer.radius ?? 0), style.atMost !== undefined);
    return { ...swimmer, target: to, rest: to ? 0 : 500 };
  }
  const next = go(target);
  if (next.target) return { ...next, detour: swimmer.detour };
  // Parado: a descansar; en la tierra de la orilla no, que sigue enseguida.
  return { ...next, rest: swimmer.detour || !isSpot(pool, next.pos) ? 0 : next.rest + (style.extraRest ?? 0), detour: false };
}

/** Por dónde sale del agua: la orilla más cercana sin nadie (o la más cercana, si están todas ocupadas). */
export function landing(pool: Pool, from: Vec, taken: readonly Vec[] = []): Vec {
  const { x, y, width, height } = pool.water;
  const spots: Vec[] = [];
  for (let d = LANDING_STEP; d < height; d += LANDING_STEP) spots.push({ x: x - LANDING_OUT, y: y + d }, { x: x + width + LANDING_OUT, y: y + d });
  for (let d = LANDING_STEP; d < width; d += LANDING_STEP) spots.push({ x: x + d, y: y - LANDING_OUT }, { x: x + d, y: y + height + LANDING_OUT });
  const dry = spots.filter((p) => freeSpot(p, pool.open, 8));
  const free = dry.filter((p) => !tooClose(p, taken, MIN_GAP));
  const away = (p: Vec): number => Math.hypot(p.x - from.x, p.y - from.y);
  return (free.length > 0 ? free : dry).reduce((best, p) => (away(p) < away(best) ? p : best), (free.length > 0 ? free : dry)[0] ?? from);
}
