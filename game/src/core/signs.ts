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
