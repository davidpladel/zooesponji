/** Sitio que tiene que quedar en el móvil para dejar jugar. La partida ocupa muy poco; el resto es margen. */
export const MIN_FREE_BYTES = 10 * 1024 * 1024;

/** ¿No queda sitio para guardar? Lo que no se sabe (`null` o un número raro) nunca es «lleno»: por no saber no se bloquea. */
export function isFull(free: number | null): boolean {
  return free !== null && Number.isFinite(free) && free >= 0 && free < MIN_FREE_BYTES;
}
