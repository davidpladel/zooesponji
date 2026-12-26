import { overlaps, type Rect } from './bubbleLayout';

/** Aire con el borde de la pantalla y con lo que esquiva. */
const EDGE = 12;
const GAP = 10;

/**
 * Dónde va el aviso (su centro) con los menús nuevos: arriba en el centro; si pisa el contador o los botones (`hud`), a su derecha; y si
 * tapa a la cuidadora (David), abajo. `keeper`: null si no se la ve.
 */
export function toastPlace(size: { w: number; h: number }, screen: { width: number; height: number }, keeper: Rect | null, hud: readonly Rect[]): { x: number; y: number } {
  const top = EDGE + size.h / 2;
  const free = (c: { x: number; y: number }, what: readonly Rect[]): boolean => what.every((r) => !overlaps({ ...c, ...size }, r));
  const beside = Math.max(...hud.map((r) => r.x + r.w / 2), 0) + GAP + size.w / 2;
  const last = screen.width - EDGE - size.w / 2;
  let at = { x: screen.width / 2, y: top };
  if (!free(at, hud) && beside <= last) at = { x: beside, y: top };
  if (free(at, hud) && (!keeper || free(at, [keeper]))) return at;
  return { x: screen.width / 2, y: screen.height - top };
}
