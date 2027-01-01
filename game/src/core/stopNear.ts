import type { Vec } from './movement';

/** A esta distancia (px de mapa: 4 casillas) el animal más cercano se para a esperar a la cuidadora. Lo ajusta David jugando. */
export const STOP_NEAR_PX = 64;
/** Y a esta vuelve a andar: el margen evita que arranque y pare en el borde. */
export const STOP_LEAVE_PX = 80;
/** Lo que aguanta quieto si ella se queda ahí. */
export const STOP_MAX_MS = 8000;
/** Lo que tiene que acercarse otro para quitarle el sitio al que ya espera. */
const SWITCH_PX = 12;

export interface StopBeast extends Vec {
  id: string;
  /** Falso si nada, bebe, duerme… Nadie se para a medias de algo. */
  can: boolean;
}

export interface StopState {
  /** El que está parado esperándola. */
  id: string | null;
  /** Ms que lleva parado. */
  ms: number;
  /** Los que ya han esperado bastante: hasta que ella se aleja, no se paran otra vez. */
  tired: readonly string[];
}

export const NOBODY: StopState = { id: null, ms: 0, tired: [] };

/** Quién espera a la cuidadora: solo uno, el más cercano. */
export function stepStop(state: StopState, beasts: readonly StopBeast[], keeper: Vec, delta: number): StopState {
  const near = beasts.map((b) => ({ ...b, far: Math.hypot(b.x - keeper.x, b.y - keeper.y) })).filter((b) => b.far <= STOP_LEAVE_PX);
  const tired = state.tired.filter((id) => near.some((b) => b.id === id));
  const able = near.filter((b) => b.can).sort((a, b) => a.far - b.far);
  const now = able.find((b) => b.id === state.id);
  const first = able[0];
  if (now && first && now.far - first.far <= SWITCH_PX) {
    const ms = state.ms + delta;
    return ms < STOP_MAX_MS ? { id: now.id, ms, tired } : { id: null, ms: 0, tired: [...tired, now.id] };
  }
  const next = first && first.far <= STOP_NEAR_PX && !tired.includes(first.id) ? first.id : null;
  return { id: next, ms: 0, tired };
}
