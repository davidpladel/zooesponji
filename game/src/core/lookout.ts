import { objectsOf, objectKind, getProperty, type TiledMap } from './tiledmap';

/** Un sitio que se mira desde el camino (la cascada grande): la cámara se aleja y sube lo justo para que quepa entero, y vuelve sola. */
export interface Lookout {
  /** Pie del dibujo, en px del mapa. */
  x: number;
  y: number;
  /** Lo que ocupa el dibujo desde el pie, en px de dibujo de pie (no se aplastan con el suelo). */
  left: number;
  right: number;
  up: number;
}
export interface LookoutView {
  zoom: number;
  /** Centro de la cámara, en px del mapa. */
  x: number;
  y: number;
}
/** Aire por encima y a los lados del dibujo, y por debajo de los pies. */
const ABOVE = 4;
const BELOW = 24;
/** Lejos de su frente (a los lados y hacia abajo) hasta donde se ve entero, y lo que tarda en volver a lo normal. */
const REACH_X = 96;
const REACH_Y = 120;
const FADE = 128;

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/** `ratio`: lo que aplasta el suelo la vista. `null`: lejos, la cámara de siempre. */
export function lookoutView(
  feet: { x: number; y: number }, spot: Lookout, view: { width: number; height: number }, zoom: number, ratio: number,
): LookoutView | null {
  const dy = feet.y - spot.y;
  if (dy < 0) return null; // por detrás no se mira
  const away = Math.hypot(Math.max(0, Math.abs(feet.x - spot.x) - REACH_X), Math.max(0, dy - REACH_Y));
  const near = clamp01(1 - away / FADE);
  if (near === 0) return null;
  const k = near * near * (3 - 2 * near);
  const top = spot.y * ratio - spot.up - ABOVE;
  const bottom = feet.y * ratio + BELOW;
  const fit = Math.min(zoom, view.height / (bottom - top), view.width / (spot.left + spot.right + 2 * ABOVE));
  const now = zoom + (fit - zoom) * k;
  const half = view.width / fit / 2;
  const cx = Math.min(Math.max(feet.x, spot.x + spot.right + ABOVE - half), spot.x - spot.left - ABOVE + half);
  // Con sitio de sobra (tableta), sube solo lo que haga falta.
  const cy = Math.min(feet.y * ratio, top + view.height / fit / 2);
  return { zoom: now, x: feet.x + (cx - feet.x) * k, y: feet.y + (cy / ratio - feet.y) * k };
}

/** Lo que el mapa dice que se mira desde el camino (objetos `mirador`). */
export function readLookouts(map: TiledMap): Lookout[] {
  return objectsOf(map)
    .filter((o) => objectKind(o) === 'mirador')
    .map((o) => {
      const px = (name: string): number => Number(getProperty(o.properties, name) ?? 0);
      return { x: o.x, y: o.y, left: px('left'), right: px('right'), up: px('up') };
    });
}
