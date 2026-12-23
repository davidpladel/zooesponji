import { findResident, residentsIn } from '../data/pens';
import { isSick, type CareState } from './care';
import { isPenOpen, type GameState } from './economy';
import type { Vec } from './movement';
import type { HorseProgress } from './save';

/** Montar a caballo (2.13.0): lo que dura la montura y lo deprisa que va, sin dibujo. */

/** Diez minutos de juego (el segundo plano no cuenta). */
export const RIDE_MS = 600_000;
/** Montada va 1,6 veces más deprisa que andando. */
export const RIDE_SPEED = 1.6;
/** Un fotograma no puede sumar más de esto: una vuelta de segundo plano no adelanta el reloj. */
export const MAX_RIDE_TICK_MS = 1000;
/** Recinto de los caballos. */
/**
 * La cuidadora montada (dibujo de David, revisión de la 2.13.0): una hoja por caballo, `caballos.<pieza>` del arte.
 * Canela (`caballo`) lleva `montada`; los demás, `montada-<nombre>`.
 */
export function mountedPiece(look: string): string {
  return look === 'caballo' ? 'montada' : `montada-${look.replace(/^caballo-/, '')}`;
}

/**
 * Un visitante montado (dibujos de David, prompt 8): una hoja por visitante y caballo, `caballos.<pieza>` del arte.
 * `visitor` es el número de su dibujo de andar (0–7, el orden de `visitors` en `art.config.json`); la pieza lleva el
 * número de su dibujo montado (1–8). Canela, sin nombre; los demás, con él.
 */
export function visitorMountedPiece(visitor: number, look: string): string {
  const horse = look === 'caballo' ? '' : `-${look.replace(/^caballo-/, '')}`;
  return `visitante-${visitor + 1}${horse}`;
}

/**
 * Punto de la hoja montada (fotogramas de 32×48, el caballo en los 32 px de abajo): el mismo sitio del caballo que el
 * del caballo suelto (0,75 de 32 px), para que no salte al subirse ni al bajarse.
 */
export const MOUNTED_ORIGIN_Y = (48 - 32 + 32 * 0.75) / 48;

export const HORSE_PEN = 'establo' as const;

/** Por dónde se subió: la silla de la pantalla de comida o la de la valla. */
export type RideVia = 'comida' | 'valla';
/** Por qué se bajó: se acabó el tiempo, el botón de la silla o se subió a otro caballo. */
export type RideEnd = 'tiempo' | 'boton' | 'cambio';

export interface Ride {
  residentId: string;
  via: RideVia;
  /** Rato de juego montada (ms). */
  elapsedMs: number;
  /** El caballo ya va de vuelta al establo. */
  returning: boolean;
}

export function startRide(residentId: string, via: RideVia): Ride {
  return { residentId, via, elapsedMs: 0, returning: false };
}

export function tickRide(ride: Ride, deltaMs: number): Ride {
  const step = Math.min(Math.max(0, deltaMs), MAX_RIDE_TICK_MS);
  return step === 0 ? ride : { ...ride, elapsedMs: ride.elapsedMs + step };
}

export function rideExpired(ride: Ride): boolean {
  return ride.elapsedMs >= RIDE_MS;
}

/** Minutos montada, con un decimal (para las estadísticas). */
export function rideMinutes(ride: Ride): number {
  return Math.round(ride.elapsedMs / 6000) / 10;
}

export function isHorse(residentId: string): boolean {
  return findResident(residentId)?.resident.species === 'caballo';
}

export function canRide(state: GameState): boolean {
  return isPenOpen(state, HORSE_PEN);
}

/** Un caballo malito no se monta, ni desde su comida ni desde la silla del establo. */
export function isRideable(care: CareState, residentId: string): boolean {
  return isHorse(residentId) && !isSick(care, residentId);
}

/** ¿Hay silla en el establo? Como en la comida: si no queda ningún caballo sano, no está. */
export function hasRideableHorse(state: GameState, care: CareState): boolean {
  return canRide(state) && residentsIn(HORSE_PEN, state.counts[HORSE_PEN]).some((r) => isRideable(care, r.id));
}

/** El caballo más cercano a `from` (sin `exclude`), o null si no hay ninguno. */
export function nearestHorse(horses: readonly { id: string; pos: Vec }[], from: Vec, exclude: string | null = null): string | null {
  let best: string | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const horse of horses) {
    if (horse.id === exclude) continue;
    const d = Math.hypot(horse.pos.x - from.x, horse.pos.y - from.y);
    if (d < bestDistance) {
      best = horse.id;
      bestDistance = d;
    }
  }
  return best;
}

/** La primera vez que se abre la comida de un caballo, la mano señala la silla. */
export function saddleHintDue(horses: HorseProgress, residentId: string): boolean {
  return !horses.saddleHinted && isHorse(residentId);
}

/**
 * Segunda prueba de David (2026-12-20): el caballo, como Luna, no entra en los recintos (salvo su establo) ni en la
 * puerta de la tienda, la clínica o el acuario. Ella se baja ahí y sigue a pie; el caballo la espera.
 */
export function horseMayStep(at: { onPath: boolean; inStable: boolean; onDoor: boolean }): boolean {
  return (at.onPath || at.inStable) && !at.onDoor;
}

/** A esta distancia (px) del caballo que la espera, al volver a un camino, se sube. */
export const HORSE_REACH = 24;
/** Al salir de un edificio aparece delante de la puerta: hasta aquí (px) se sube sin andar. Más lejos, sigue a pie. */
export const HORSE_REACH_AT_DOOR = 48;

/** Se vuelve a subir si ya entró (no justo al bajarse), está donde el caballo puede ir y cerca de él. */
export function shouldRemount(at: { wentIn: boolean; mayStep: boolean; distance: number }): boolean {
  return at.wentIn && at.mayStep && at.distance <= HORSE_REACH;
}
