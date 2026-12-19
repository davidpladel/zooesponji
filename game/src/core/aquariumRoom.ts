/**
 * La sala del acuario (revisión de David de la 2.13.0): lógica pura de los visitantes que miran el cristal y de los
 * delfines que se ven en él. Sin Phaser: lo pinta `AquariumScene`.
 */

/** Visitantes a la vez delante del cristal. */
export const ROOM_VISITORS_MIN = 1;
export const ROOM_VISITORS_MAX = 3;
/** Cada cuánto cambia la gente (uno se va, llega otro o se cambian), en ms de juego. */
export const VISITOR_ROTATE_MS = { min: 9000, max: 16000 } as const;
/** Delfines que se ven en el cristal, como mucho. */
export const GLASS_DOLPHINS_MAX = 4;

/** Un visitante: en qué sitio del mapa (`visitante`) está y con qué aspecto de visitante del juego. */
export interface RoomVisitor {
  spot: number;
  look: number;
}

const pick = <T>(list: readonly T[], rng: () => number): T => list[Math.floor(rng() * list.length)]!;
const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

/** Al entrar: de 1 a 3 (los que quepan), en sitios distintos. */
export function initialRoomVisitors(rng: () => number, spots: number, looks: number): RoomVisitor[] {
  if (spots <= 0 || looks <= 0) return [];
  const max = Math.min(ROOM_VISITORS_MAX, spots);
  const n = ROOM_VISITORS_MIN + Math.floor(rng() * (max - ROOM_VISITORS_MIN + 1));
  const free = range(spots);
  const out: RoomVisitor[] = [];
  for (let i = 0; i < n; i++) {
    const spot = free.splice(Math.floor(rng() * free.length), 1)[0]!;
    out.push({ spot, look: Math.floor(rng() * looks) });
  }
  return out;
}

/**
 * Un cambio: se va uno, llega uno a un sitio libre o uno se cambia por otro (otro aspecto). Siempre queda de 1 a 3 y
 * siempre se nota algo.
 */
export function rotateRoomVisitors(current: readonly RoomVisitor[], rng: () => number, spots: number, looks: number): RoomVisitor[] {
  if (spots <= 0 || looks <= 0) return [];
  const max = Math.min(ROOM_VISITORS_MAX, spots);
  const taken = new Set(current.map((v) => v.spot));
  const free = range(spots).filter((s) => !taken.has(s));
  const moves: ('leave' | 'arrive' | 'swap')[] = [];
  if (current.length > ROOM_VISITORS_MIN) moves.push('leave');
  if (current.length < max && free.length > 0) moves.push('arrive');
  if (current.length > 0) moves.push('swap');
  if (current.length === 0) return initialRoomVisitors(rng, spots, looks);
  const move = pick(moves, rng);
  if (move === 'leave') {
    const gone = Math.floor(rng() * current.length);
    return current.filter((_, i) => i !== gone);
  }
  if (move === 'arrive') return [...current, { spot: pick(free, rng), look: Math.floor(rng() * looks) }];
  // Se va uno y llega otro distinto: a un sitio libre si lo hay; si no, al mismo con otro aspecto.
  const out = Math.floor(rng() * current.length);
  const old = current[out]!;
  const spot = free.length > 0 ? pick(free, rng) : old.spot;
  let look = Math.floor(rng() * looks);
  if (spot === old.spot && look === old.look) look = (look + 1) % looks;
  if (spot === old.spot && looks === 1) return current.filter((_, i) => i !== out).concat(current.length > 1 ? [] : [old]);
  return current.map((v, i) => (i === out ? { spot, look } : v));
}

/** Delfines en el cristal: tantos como se tienen (al menos 1, como mucho 4). */
export function glassDolphins(count: number): number {
  return Math.max(1, Math.min(GLASS_DOLPHINS_MAX, count));
}
