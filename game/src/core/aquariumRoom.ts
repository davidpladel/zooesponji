/**
 * La sala del acuario (revisión de David de la 2.13.0): lógica pura de los visitantes que miran el cristal y de los
 * delfines que se ven en él. Sin Phaser: lo pinta `AquariumScene`.
 */

/** Visitantes a la vez delante del cristal. */
export const ROOM_VISITORS_MIN = 1;
export const ROOM_VISITORS_MAX = 3;
/** Cada cuánto cambia la gente (uno se va o entra otro), en ms de juego. */
export const VISITOR_ROTATE_MS = { min: 9000, max: 16000 } as const;
/** Delfines que se ven en el cristal, como mucho. */
export const GLASS_DOLPHINS_MAX = 4;

/**
 * Un visitante: en qué sitio del mapa (`visitante`) se para a mirar, con qué aspecto de visitante del juego y qué
 * hace (segunda prueba de David, 2026-12-20): entra por la puerta y anda hasta su sitio, mira el cristal o sale.
 */
export type RoomPhase = 'entra' | 'mira' | 'sale';

export interface RoomVisitor {
  id: number;
  spot: number;
  look: number;
  phase: RoomPhase;
}

const pick = <T>(list: readonly T[], rng: () => number): T => list[Math.floor(rng() * list.length)]!;
const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

/** Un aspecto que no lleve nadie de los que están; si no quedan, cualquiera. */
function newLook(people: readonly RoomVisitor[], rng: () => number, looks: number): number {
  const unused = range(looks).filter((l) => !people.some((v) => v.look === l));
  return pick(unused.length > 0 ? unused : range(looks), rng);
}

/** Al entrar ella: de 1 a 3 (los que quepan), ya mirando, en sitios distintos. */
export function initialRoomVisitors(rng: () => number, spots: number, looks: number): RoomVisitor[] {
  if (spots <= 0 || looks <= 0) return [];
  const max = Math.min(ROOM_VISITORS_MAX, spots);
  const n = ROOM_VISITORS_MIN + Math.floor(rng() * (max - ROOM_VISITORS_MIN + 1));
  const free = range(spots);
  const out: RoomVisitor[] = [];
  for (let i = 0; i < n; i++) {
    const spot = free.splice(Math.floor(rng() * free.length), 1)[0]!;
    out.push({ id: i + 1, spot, look: newLook(out, rng, looks), phase: 'mira' });
  }
  return out;
}

/**
 * Un cambio cada poco: uno de los que miran se va (si queda alguien mirando o entrando) o entra otro por la puerta a
 * un sitio libre (si caben). Nunca menos de 1 dentro sin contar los que salen, ni más de 3 en la sala.
 */
export function roomChange(current: readonly RoomVisitor[], rng: () => number, spots: number, looks: number, nextId: number): RoomVisitor[] {
  if (spots <= 0 || looks <= 0) return [...current];
  const max = Math.min(ROOM_VISITORS_MAX, spots);
  const staying = current.filter((v) => v.phase !== 'sale');
  const watching = current.filter((v) => v.phase === 'mira');
  const taken = new Set(current.map((v) => v.spot));
  const free = range(spots).filter((s) => !taken.has(s));
  const moves: ('leave' | 'arrive')[] = [];
  if (staying.length > ROOM_VISITORS_MIN && watching.length > 0) moves.push('leave');
  if (current.length < max && free.length > 0) moves.push('arrive');
  if (moves.length === 0) return [...current];
  if (pick(moves, rng) === 'leave') {
    const gone = pick(watching, rng).id;
    return current.map((v) => (v.id === gone ? { ...v, phase: 'sale' } : v));
  }
  return [...current, { id: nextId, spot: pick(free, rng), look: newLook(current, rng, looks), phase: 'entra' }];
}

/** Ha llegado a su sitio: se queda mirando el cristal. */
export function roomArrived(current: readonly RoomVisitor[], id: number): RoomVisitor[] {
  return current.map((v) => (v.id === id && v.phase === 'entra' ? { ...v, phase: 'mira' } : v));
}

/** Ha salido por la puerta. */
export function roomLeft(current: readonly RoomVisitor[], id: number): RoomVisitor[] {
  return current.filter((v) => !(v.id === id && v.phase === 'sale'));
}

/** Delfines en el cristal: tantos como se tienen (al menos 1, como mucho 4). */
export function glassDolphins(count: number): number {
  return Math.max(1, Math.min(GLASS_DOLPHINS_MAX, count));
}
