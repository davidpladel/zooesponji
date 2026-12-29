import type { Vec } from './movement';

/** Lo que ocupan el tablón y su nombre, de pie (px de mapa): a cada lado de su centro y hacia arriba. */
const HALF_WIDTH = 18;
const HEIGHT = 40;
/** Por debajo de sus pies ya es el camino: solo un poco. */
const BELOW = 4;
/** Lo que mide como poco la zona, en px de pantalla: los dedos pequeños no aciertan siempre. */
const FINGER = 72;

/** ¿El dedo cae en el tablón? `at`, en las medidas del tablón (`besideStanding`); `foot`, donde pisa. */
export function boardTouched(at: Vec, foot: Vec, zoom: number): boolean {
  const half = Math.max(HALF_WIDTH, FINGER / 2 / zoom);
  const height = Math.max(HEIGHT, FINGER / zoom);
  return Math.abs(at.x - foot.x) <= half && at.y <= foot.y + BELOW && at.y >= foot.y - height;
}
