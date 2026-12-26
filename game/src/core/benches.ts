import type { Facing } from './facing';
import type { Vec } from './movement';
import { seenDistance } from './vista';

/** Los bancos del parque nuevo y quién ha reservado cada sitio (sin Phaser). */
export interface Bench {
  /** Pie del banco, en px del mapa. */
  x: number;
  y: number;
  /** Hacia dónde mira: siempre a su camino. */
  faces: Facing;
  seats: readonly [Vec, Vec];
}
/** Px del centro del banco a cada sitio, y lo que quedan por delante (`parque-3d/mirar.py`). La altura del asiento ya va en los dibujos de sentado. */
const SEAT_APART = 8;
const SEAT_AHEAD = 1.5;
/** Un banco a más de esto del camino no se usa. */
export const BENCH_REACH = 32;

/** El banco de una pieza del parque, por su nombre: `banco_leon`, `banco_leon-espalda` o `banco_leon-perfil` (`f`, reflejado). Null si no lo es. */
export function benchOf(spot: { p: string; x: number; y: number; f?: 1 }): Bench | null {
  if (!/^banco_/.test(spot.p)) return null;
  const faces: Facing = spot.p.endsWith('-espalda') ? 'up' : spot.p.endsWith('-perfil') ? (spot.f ? 'left' : 'right') : 'down';
  const fx = faces === 'right' ? 1 : faces === 'left' ? -1 : 0;
  const fy = faces === 'down' ? 1 : faces === 'up' ? -1 : 0;
  const seat = (s: number): Vec => ({ x: Math.round(spot.x + SEAT_AHEAD * fx + s * SEAT_APART * fy), y: Math.round(spot.y + SEAT_AHEAD * fy - s * SEAT_APART * fx) });
  return { x: spot.x, y: spot.y, faces, seats: [seat(-1), seat(1)] };
}

/** Quien se sienta va por delante del banco, menos si está de espaldas: entonces el respaldo lo tapa. Lo que se suma a su orden. */
export const seatDepth = (bench: Bench, at: Vec): number => (bench.faces === 'up' ? bench.y - 0.5 : bench.y + 0.5 + (at.y - bench.y + SEAT_APART + 2) / 100) - at.y;

export class Benches {
  private readonly taken = new Map<Bench, (object | null)[]>();

  constructor(readonly all: readonly Bench[]) {}

  /** ¿Quedan `n` sitios? Con gente, como mucho la mitad de los bancos. */
  free(bench: Bench, n: number): boolean {
    const seats = this.taken.get(bench);
    if (!seats) return (this.taken.size + 1) * 2 <= this.all.length || this.all.length === 1;
    return seats.filter((s) => s === null).length >= n;
  }

  /** Reserva `n` sitios desde que echa a andar hacia ellos; null si no los hay. */
  take(bench: Bench, who: object, n: number): Vec[] | null {
    if (!this.free(bench, n)) return null;
    const seats = this.taken.get(bench) ?? [null, null];
    this.taken.set(bench, seats);
    const mine = seats.flatMap((s, i) => (s === null ? [i] : [])).slice(0, n);
    for (const i of mine) seats[i] = who;
    return mine.map((i) => bench.seats[i]!);
  }

  leave(who: object): void {
    for (const [bench, seats] of this.taken) {
      const left = seats.map((s) => (s === who ? null : s));
      if (left.every((s) => s === null)) this.taken.delete(bench);
      else this.taken.set(bench, left);
    }
  }
}

/** La casilla de paseo más cercana al banco, si está a mano y nada estorba entre ella y los asientos. */
export function benchDoorstep(bench: Bench, tiles: readonly Vec[], blocked: (at: Vec) => boolean): Vec | null {
  let best: Vec | null = null;
  let reach = BENCH_REACH;
  for (const t of tiles) {
    const d = seenDistance(t.x - bench.x, t.y - bench.y, 1);
    if (d > reach || (d === reach && best)) continue;
    if (bench.seats.some((s) => [0.25, 0.5, 0.75, 1].some((k) => blocked({ x: t.x + (s.x - t.x) * k, y: t.y + (s.y - t.y) * k })))) continue;
    best = t;
    reach = d;
  }
  return best;
}
