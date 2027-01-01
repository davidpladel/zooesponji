import type { Rect } from './interaction';
import type { Vec } from './movement';
import { segmentHitsRects } from './obstacles';
import type { PropInfo } from './tiledmap';
import type { Rng } from './wander';

/** Subirse a las piezas de la jaula (montaña, roca, tronco, tarimas), sin Phaser. Las medidas de cada pieza, en `data/perches.ts`. */

/** De un sitio al siguiente: de un salto o andando. */
export type Gait = 'salta' | 'anda';
/** Lo que se dice de una pieza: px del mapa desde su pie, a tamaño 1. */
export interface PerchPiece {
  /** Dónde se posan: a los lados, hacia el fondo y hacia arriba. */
  ledges: readonly (readonly [x: number, back: number, height: number])[];
  ways: readonly { from: Vec; steps: readonly (readonly [ledge: number, gait: Gait])[]; /** Se baja por aquí, por el otro lado; sin él, por donde se subió. */ to?: Vec; /** En cuáles descansa; sin él, en cualquiera. */ rests?: readonly number[] }[];
  /** Cuántos caben a la vez. */
  atMost: number;
}

/** Un sitio de una pieza ya colocada en el mapa. */
export interface Ledge {
  x: number;
  /** El pie de la pieza: por ahí se ordena lo que se ve delante. */
  y: number;
  /** Cuánto se ve por encima de ese pie (px de lo que está de pie, que la vista no aplasta). */
  up: number;
  /** Quien está más al fondo se pinta antes. */
  back: number;
}
export interface Way {
  from: Vec;
  to: Vec;
  crosses: boolean;
  steps: readonly { ledge: number; gait: Gait }[];
  rests: readonly number[];
}
export interface Climb {
  piece: string;
  ledges: readonly Ledge[];
  ways: readonly Way[];
  atMost: number;
}

/** Las piezas se dibujan con la cámara a 24° del suelo. */
const TILT = (24 * Math.PI) / 180;

/** Las piezas de una jaula a las que se puede subir. `inside`: su rectángulo; `pieces`: qué piezas, con su tamaño en esa jaula. */
export function climbsIn(inside: Rect, props: readonly PropInfo[], pieces: Readonly<Record<string, { size: number; piece: PerchPiece }>>): Climb[] {
  return props.flatMap((p) => {
    const known = pieces[p.prop];
    if (!known || p.x < inside.x || p.x > inside.x + inside.width || p.y < inside.y || p.y > inside.y + inside.height) return [];
    const { size, piece } = known;
    const ground = (v: Vec): Vec => ({ x: p.x + v.x * size, y: p.y + v.y * size });
    return [{
      piece: p.prop,
      atMost: piece.atMost,
      ledges: piece.ledges.map(([x, back, height]) => ({ x: p.x + x * size, y: p.y, up: (height * Math.cos(TILT) + back * Math.sin(TILT)) * size, back })),
      ways: piece.ways.map((w) => ({
        from: ground(w.from),
        to: ground(w.to ?? w.from),
        crosses: w.to !== undefined,
        steps: w.steps.map(([ledge, gait]) => ({ ledge, gait })),
        rests: w.rests ?? w.steps.map(([ledge]) => ledge),
      })),
    }];
  });
}

const HOP_MS = 350;
/** Lo que se eleva a mitad de un salto (px). */
const HOP_ARC = 9;
/** Px por segundo andando por una rampa o un tronco. */
const WALK_SPEED = 16;
/** Lo que se para en cada repisa de paso; con prisa, nada. */
const PAUSE_MS = 260;
const REST_MS = { least: 8000, more: 12_000 };
/** Pase lo que pase, a los tantos ms baja sin esperar a nadie. */
export const TOO_LONG_MS = 40_000;
/** Con prisa (viene la cuidadora, está malito): cuántas veces más rápido. */
const HURRY = 2.2;

/** Cómo hay que pintarlo ahora. `leap`: por dónde va del salto, de 0 a 1; null si no salta. */
export interface Pose extends Ledge {
  moving: boolean;
  leap: number | null;
}

/** Un animal subido a algo, desde que despega hasta que vuelve al suelo. */
export class Climber {
  /** Por dónde va: -1, el suelo de la entrada; `steps.length`, el de la salida. */
  private at = -1;
  private going: number | null = null;
  private clock = 0;
  private aloft = 0;
  private rest: number;
  private leaving = false;
  private rushed = false;
  /** Tras descansar: 1, sigue hacia delante; -1, vuelve por donde vino. */
  private heading: 1 | -1;

  constructor(
    readonly climb: Climb,
    readonly way: Way,
    /** En cuál de los pasos del camino va a descansar. */
    private goal: number,
    rng: Rng,
  ) {
    this.rest = REST_MS.least + rng() * REST_MS.more;
    this.heading = way.crosses ? 1 : -1;
  }

  /** Dónde va a pisar el suelo al bajar. */
  get landing(): Vec {
    if (this.at < 0 && this.going === null) return this.way.from;
    return this.heading === 1 ? this.way.to : this.way.from;
  }

  /** Las repisas que no puede pisar otro: donde está y a la que va. */
  holds(): number[] {
    return [this.at, this.going].flatMap((i) => (i === null ? [] : (this.way.steps[i]?.ledge ?? [])));
  }
  /** Está posado, sin ir a ningún sitio. */
  get resting(): boolean {
    return this.going === null && this.at >= 0;
  }
  /** La repisa en la que piensa descansar. */
  aims(): number | null {
    return this.leaving ? null : this.way.steps[this.goal]!.ledge;
  }

  /** Que baje ya: deja el descanso. Con `rush`, corriendo, por el lado más corto y sin esperar a que le hagan sitio. */
  leave(rush = false): void {
    if (rush && !this.rushed) {
      this.rushed = true;
      const from = this.going ?? this.at;
      if (this.way.crosses) this.heading = from < this.way.steps.length / 2 - 0.5 ? -1 : 1;
      else this.heading = -1;
      // A mitad de una rampa se da la vuelta; de un salto, no.
      if (this.going !== null && Math.sign(this.going - this.at) !== this.heading && this.gait(this.at, this.going) === 'anda') {
        this.clock = this.lasts(this.at, this.going) - this.clock;
        [this.at, this.going] = [this.going, this.at];
      }
    }
    this.leaving = true;
  }

  /**
   * Un paso. `others`: los demás subidos a la misma pieza. `busy`: a mitad de un gesto, que se le deja acabar. Null: ya está en el suelo,
   * en `landing`.
   */
  step(delta: number, others: readonly Climber[], busy = false): Pose | null {
    this.aloft += delta;
    if (this.aloft > TOO_LONG_MS && !this.rushed) this.leave(true);
    this.clock += delta * (this.rushed ? HURRY : 1);
    if (this.going === null) {
      const next = this.next(others, busy);
      // Le han quitado el sitio antes de despegar: sigue en el suelo, a otra cosa.
      if (next === null) return this.at < 0 ? null : this.pose();
      this.going = next;
      this.clock = 0;
    }
    if (this.clock < this.lasts(this.at, this.going)) return this.pose();
    this.at = this.going;
    this.going = null;
    this.clock = 0;
    return this.at < 0 || this.at >= this.way.steps.length ? null : this.pose();
  }

  /** A dónde va ahora; null si se queda donde está. */
  private next(others: readonly Climber[], busy: boolean): number | null {
    const grounded = this.at < 0;
    if (grounded && this.leaving) return null;
    if (!this.leaving && !grounded && this.at === this.goal) {
      this.rest -= this.clock;
      this.clock = 0;
      if (this.rest > 0) return null;
      this.leave();
    }
    if (busy && !this.rushed) return null;
    if (!grounded && !this.rushed && !this.leaving && this.clock < PAUSE_MS) return null;
    const to = this.at + (this.leaving ? this.heading : 1);
    const ledge = this.way.steps[to]?.ledge;
    if (ledge === undefined || this.rushed) return to;
    const inTheWay = others.filter((o) => o.holds().includes(ledge));
    if (inTheWay.length === 0) return to;
    // Subiendo, se conforma con donde está; bajando, el que estorba le deja paso.
    if (!this.leaving && !grounded) this.goal = this.at;
    else if (this.leaving) for (const o of inTheWay) o.leave();
    return null;
  }

  private ends(i: number): Ledge {
    const ledge = this.way.steps[i]?.ledge;
    if (ledge !== undefined) return this.climb.ledges[ledge]!;
    const at = i < 0 ? this.way.from : this.way.to;
    return { ...at, up: 0, back: 0 };
  }
  private gait(a: number, b: number): Gait {
    return this.way.steps[Math.max(a, b)]?.gait ?? this.way.steps[Math.min(a, b)]!.gait;
  }
  private lasts(a: number, b: number): number {
    if (this.gait(a, b) === 'salta') return HOP_MS;
    const [p, q] = [this.ends(a), this.ends(b)];
    return (Math.hypot(q.x - p.x, q.y - p.y, q.up - p.up) / WALK_SPEED) * 1000;
  }

  private pose(): Pose {
    const from = this.ends(this.at);
    if (this.going === null) return { ...from, moving: false, leap: null };
    const to = this.ends(this.going);
    const t = Math.min(1, this.clock / this.lasts(this.at, this.going));
    const mix = (a: number, b: number): number => a + (b - a) * t;
    const leaps = this.gait(this.at, this.going) === 'salta';
    return { x: mix(from.x, to.x), y: mix(from.y, to.y), up: mix(from.up, to.up) + (leaps ? 4 * t * (1 - t) * HOP_ARC : 0), back: mix(from.back, to.back), moving: true, leap: leaps ? t : null };
  }
}

/** Elige a qué subirse, si hay sitio y se llega andando en línea recta. Null si ahora no puede. */
export function pickClimb(climbs: readonly Climb[], pos: Vec, up: readonly Climber[], obstacles: readonly Rect[], rng: Rng): { climb: Climb; way: Way; goal: number } | null {
  const all = climbs.flatMap((climb) => {
    const on = up.filter((c) => c.climb === climb);
    if (on.length >= climb.atMost) return [];
    const taken = new Set(on.flatMap((c) => [...c.holds(), ...(c.aims() === null ? [] : [c.aims()!])]));
    return climb.ways.flatMap((way) => {
      // Por un tronco que se cruza pasa uno solo: dos de frente no caben.
      if (segmentHitsRects(pos, way.from, obstacles) || (way.crosses && on.length > 0)) return [];
      const clear = way.steps.findIndex((s) => taken.has(s.ledge));
      return way.steps.slice(0, clear < 0 ? undefined : clear).flatMap((s, goal) => (way.rests.includes(s.ledge) ? [{ climb, way, goal }] : []));
    });
  });
  return all[Math.min(all.length - 1, Math.floor(rng() * all.length))] ?? null;
}
