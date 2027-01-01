import type { Rect } from './interaction';
import type { Vec } from './movement';
import { segmentHitsRects } from './obstacles';
import type { Rng } from './wander';

/** Los juguetes de los pandas en el zoo grande, sin Phaser: la pelota de bambú y el columpio. */

/** Radio de la pelota (px del mapa). */
export const BALL_RADIUS = 7;
/** Lo que rueda con cada empujón. */
export const BALL_ROLL = 38;
const ROLL_MS = 900;
/** A cuánto de la pelota se pone quien la empuja. */
const REACH = 15;
/** Cuánto tapa hacia atrás una pieza alta: ahí la pelota no se vería. */
const HIDDEN = 28;
/** Empuja casi de lado: los dibujos de andar de lado son los que mejor lo cuentan. */
const ANGLES = [0, 0.4, -0.4, 0.8, -0.8];
const DRAWN_TURNS = 8;

export interface Push {
  /** Desde dónde se empuja. */
  stand: Vec;
  /** Hacia dónde sale. */
  dir: Vec;
}

const grow = (r: Rect, by: number, up = 0): Rect => ({ x: r.x - by, y: r.y - by - up, width: r.width + by * 2, height: r.height + by * 2 + up });
const holds = (r: Rect, p: Vec): boolean => p.x >= r.x && p.x <= r.x + r.width && p.y >= r.y && p.y <= r.y + r.height;

/** La pelota: dónde está y cuánto ha girado. */
export class Ball {
  pos: Vec;
  private rolled = 0;
  private run: { from: Vec; dir: Vec; clock: number; turned: number } | null = null;

  constructor(readonly home: Vec) {
    this.pos = { ...home };
  }

  get rolling(): boolean {
    return this.run !== null;
  }
  /** Cuál de sus ocho dibujos toca: gira hacia el lado por el que rueda. */
  get turn(): number {
    const i = Math.round((this.rolled / (2 * Math.PI * BALL_RADIUS)) * DRAWN_TURNS) % DRAWN_TURNS;
    return (i + DRAWN_TURNS) % DRAWN_TURNS;
  }

  push(dir: Vec): void {
    this.run = { from: { ...this.pos }, dir, clock: 0, turned: this.rolled };
  }
  /** Vuelve a su sitio. Solo cuando no se ve. */
  reset(): void {
    this.run = null;
    this.pos = { ...this.home };
  }

  /** Rueda cada vez más despacio hasta pararse. */
  step(delta: number): void {
    if (!this.run) return;
    const { from, dir, turned } = this.run;
    this.run.clock += delta;
    const t = Math.min(1, this.run.clock / ROLL_MS);
    const gone = BALL_ROLL * t * (2 - t);
    this.pos = { x: from.x + dir.x * gone, y: from.y + dir.y * gone };
    this.rolled = turned + gone * (dir.x < 0 ? -1 : 1);
    if (t === 1) this.run = null;
  }
}

/**
 * Cómo empujarla desde donde está `from`: por el lado que le pilla más cerca, si puede ponerse ahí y la pelota rueda entera por suelo libre y a la
 * vista. Null si no hay por dónde. `keepOff`: sitios que no debe pisar (la puerta).
 */
export function planPush(ball: Vec, from: Vec, space: { inner: Rect; obstacles: readonly Rect[] }, keepOff: readonly Rect[], bodyRadius: number, rng: Rng): Push | null {
  const inside = grow(space.inner, -BALL_RADIUS);
  const walls = [...space.obstacles.map((o) => grow(o, BALL_RADIUS, HIDDEN)), ...keepOff.map((o) => grow(o, BALL_RADIUS))];
  const room = grow(space.inner, -bodyRadius);
  const side = from.x <= ball.x ? 1 : -1;
  for (const way of [side, -side]) {
    const good = ANGLES.flatMap((a) => {
      const dir = { x: way * Math.cos(a), y: Math.sin(a) };
      const end = { x: ball.x + dir.x * BALL_ROLL, y: ball.y + dir.y * BALL_ROLL };
      const stand = { x: ball.x - dir.x * REACH, y: ball.y - dir.y * REACH };
      const rolls = holds(inside, end) && !segmentHitsRects(ball, end, walls);
      const fits = holds(room, stand) && !segmentHitsRects(from, stand, space.obstacles);
      return rolls && fits ? [{ stand, dir }] : [];
    });
    if (good.length > 0) return good[Math.min(good.length - 1, Math.floor(rng() * good.length))]!;
  }
  return null;
}

/** Del travesaño al asiento (px de lo que está de pie). */
export const SWING_ROPE = 32;
const SWING_MS = 1900;
const SWING_LEAN = (9 * Math.PI) / 180;
/** Lo que tarda en coger vuelo, y en pararse solo. */
const SWING_EASE = 1400;

/** El columpio: se mece con alguien sentado y se va parando solo. */
export class Swing {
  private force = 0;
  private clock = 0;

  /** Un paso. `still`: con «reducir movimiento», quieto. */
  step(delta: number, ridden: boolean, still = false): void {
    if (still) this.force = 0;
    else this.force = Math.max(0, Math.min(1, this.force + (ridden ? delta : -delta) / SWING_EASE));
    // Parado del todo, el siguiente vaivén empieza desde el centro.
    this.clock = this.force === 0 ? 0 : this.clock + delta;
  }
  /** Lo que se inclina (radianes): positivo, el asiento hacia la derecha. */
  get lean(): number {
    return SWING_LEAN * this.force * Math.sin((this.clock / SWING_MS) * 2 * Math.PI);
  }
  /** Cuánto se mueve quien va sentado, a `up` px del suelo; el travesaño está a `top`. */
  carry(up: number, top: number): Vec {
    const rope = top - up;
    return { x: rope * Math.sin(this.lean), y: rope * (1 - Math.cos(this.lean)) };
  }
}
