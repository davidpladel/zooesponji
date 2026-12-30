import { rectsOverlap, type Rect } from './interaction';

/** Lo que se ve de un cartel cuando hay alguien detrás: a ella se la ve y lo escrito se sigue leyendo. */
export const SIGN_SEE_THROUGH = 0.45;
/** Aire a los lados de los dibujos de la cuidadora y los animales: rozarlo no es tapar. */
const AIR = 0.2;

/** La caja de algo que está de pie en `foot`, en medidas del suelo: con la vista tumbada (`ratio` < 1) llega más arriba. */
export function uprightBox(box: Rect, foot: number, ratio: number): Rect {
  return { x: box.x, y: foot + (box.y - foot) / ratio, width: box.width, height: box.height / ratio };
}

/**
 * Cuánto se ve un cartel. Si cae debajo del contador de monedas (`counter`), nada: a medias parece un precio suelto pegado al contador
 * (David, 2026-12-29).
 */
export function signAlpha(sign: Rect, bodies: readonly Rect[], counter: Rect | null): number {
  if (counter && rectsOverlap(sign, counter)) return 0;
  return bodies.some((b) => covers(sign, b)) ? SIGN_SEE_THROUGH : 1;
}

/** Un botón redondo de la pantalla: centro y radio. */
export interface Disc {
  x: number;
  y: number;
  r: number;
}

/** Lo que tarda un nombre en irse o en volver, en milisegundos. */
const NAME_FADE = 140;

/**
 * ¿Algo de la pantalla (el contador o un botón) tapa un trozo de este nombre? Con los redondos cuenta el círculo, no su cuadrado: un nombre que
 * pasa rozando la esquina se lee entero y se queda.
 */
export function nameCut(name: Rect, over: readonly (Rect | Disc)[]): boolean {
  return over.some((o) => {
    if (!('r' in o)) return rectsOverlap(name, o);
    const x = Math.max(name.x, Math.min(o.x, name.x + name.width));
    const y = Math.max(name.y, Math.min(o.y, name.y + name.height));
    return Math.hypot(o.x - x, o.y - y) < o.r;
  });
}

/** Cuánto se ve un nombre un momento después: se va y vuelve poco a poco, nunca de golpe. */
export function nameAlpha(now: number, cut: boolean, delta: number): number {
  const step = delta / NAME_FADE;
  return cut ? Math.max(0, now - step) : Math.min(1, now + step);
}

/** ¿El cartel tapa a ese personaje? */
export function covers(sign: Rect, body: Rect): boolean {
  const airX = body.width * AIR;
  const airY = body.height * AIR * 0.5;
  return (
    sign.x < body.x + body.width - airX &&
    sign.x + sign.width > body.x + airX &&
    sign.y < body.y + body.height - airY &&
    sign.y + sign.height > body.y + airY
  );
}
