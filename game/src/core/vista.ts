import type { Vec } from './movement';

/**
 * La vista del parque: cuánto se ve de alto el suelo (1, visto desde arriba como siempre; 0,68, la vista B, más tumbada). Lo que está
 * de pie no se aplasta. El mapa, las rutas y el guardado no saben nada de esto. Spec: 2026-12-25-parque-3d-design.md.
 */
export const GROUND_RATIO = 1;
export const RATIO_B = 0.68;

export interface TrialViewEnv {
  VITE_ADMOB_TESTING?: string;
  VITE_VISTA_PRUEBA?: string;
}

/**
 * La copia de prueba para el móvil (`npm run apk:prueba`) lleva encendidos la vista B y el zoo grande. Como el regalo de `testGift.ts`,
 * solo vale con los anuncios de prueba: en la de Play no se enciende aunque la variable se quede puesta.
 */
export const trialView = (env: TrialViewEnv): boolean => env.VITE_ADMOB_TESTING === '1' && env.VITE_VISTA_PRUEBA === '1';

// `?.`: las herramientas de `scripts/` y las pruebas leen este archivo sin Vite, y ahí `import.meta.env` no existe.
const TRIAL = trialView({ VITE_ADMOB_TESTING: import.meta.env?.VITE_ADMOB_TESTING, VITE_VISTA_PRUEBA: import.meta.env?.VITE_VISTA_PRUEBA });

/** El valor de esta partida. En desarrollo se puede probar con `?vista=a` o `?vista=b`. */
export function groundRatio(search: string, dev: boolean, trial = TRIAL): number {
  const asked = dev ? new URLSearchParams(search).get('vista') : null;
  return asked === 'b' ? RATIO_B : asked === 'a' ? 1 : trial ? RATIO_B : GROUND_RATIO;
}

/**
 * El mapa de esta partida. El zoo grande lleva dentro piezas que solo existen dibujadas en Blender: mientras el parque en 3D esté
 * apagado se prueba en desarrollo con `?vista=b&mapa=grande`. Nada de lo guardado depende de cuál sea.
 */
export function zooMapFile(search: string, dev: boolean, trial = TRIAL): 'zoo' | 'zoo-grande' {
  return trial || (dev && new URLSearchParams(search).get('mapa') === 'grande') ? 'zoo-grande' : 'zoo';
}

export interface MapView {
  x: number;
  y: number;
  zoomX: number;
  zoomY: number;
}

/** Un punto del suelo, en pantalla. `view`: esquina de lo que se ve y aumentos de la cámara. */
export function mapToScreen(at: Vec, view: MapView): Vec {
  return { x: (at.x - view.x) * view.zoomX, y: (at.y - view.y) * view.zoomY };
}

/**
 * El dedo da un punto del suelo; para saber si cae encima de algo que está de pie en `footY`, lo pasa a las medidas de esa cosa:
 * 30 px por encima de sus pies es 30, aunque en el suelo de detrás sean más.
 */
export function besideStanding(at: Vec, footY: number, ratio: number): Vec {
  return { x: at.x, y: footY + (at.y - footY) * ratio };
}

/**
 * Matriz (a, b, c, d, e, f) que endereza lo que está de pie en `footY` cuando la cámara aplasta el suelo a `ratio`: la raya donde
 * pisa no se mueve, y lo de encima vuelve a medir lo suyo.
 */
export function uprightMatrix(footY: number, ratio: number): [number, number, number, number, number, number] {
  return [1, 0, 0, 1 / ratio, 0, footY - footY / ratio];
}

/** Lo que hay entre dos puntos, tal como se ve: lo que va hacia el fondo parece más corto. */
export const seenDistance = (dx: number, dy: number, ratio: number): number => Math.hypot(dx, dy * ratio);

/** Un paso de `distance` px de pantalla hacia donde apunta el dedo, en px del mapa. */
export function stepOnMap(direction: Vec, distance: number, ratio: number): Vec {
  const length = Math.hypot(direction.x, direction.y);
  if (length === 0) return { x: 0, y: 0 };
  return { x: (direction.x / length) * distance, y: ((direction.y / length) * distance) / ratio };
}
