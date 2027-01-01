import cuerpos from './cuerpos.json' with { type: 'json' };

/**
 * Dónde queda la cuidadora metida en un dibujo: detrás de una pieza maciza (rocas, montaña, fachadas), con más de medio cuerpo tapado. Lo que ocupa
 * cada pieza lo mide `medir-cuerpos.py`. Con esto el guion del mapa cierra esas casillas y la prueba `tapada.test.ts` vigila que no quede ninguna.
 * Los árboles no cuentan: por detrás de una copa se pasa, como siempre.
 */
export interface Pieza {
  p: string;
  x: number;
  y: number;
  /** Tamaño. */
  e: number;
  /** Reflejada. */
  f?: boolean;
}

/** Lo que aplasta el suelo la vista del zoo grande (`RATIO_B`). */
const VISTA = 0.68;
/** Su figura, en px de dibujo: medio ancho, y de dónde a dónde sube desde los pies. */
const ELLA = { ancho: 7, desde: 1, hasta: 32 };
/** Con más de la mitad tapada, se la ve metida en el dibujo. */
export const TAPADA = 1 / 2;

const { paso, piezas } = cuerpos as unknown as { paso: number; piezas: Record<string, { x: number; altos: number[] }>; puestos: [string, number, number, number, number][] };

/** Las piezas macizas del parque, dentro y fuera de las jaulas, donde las dibujó Blender. */
export const PUESTAS: readonly Pieza[] = (cuerpos.puestos as unknown as [string, number, number, number, number][]).map(([p, x, y, e, f]) => ({ p, x, y, e, f: f === 1 }));

/** Hasta dónde sube la pieza (px de dibujo desde su pie) en esa X del mapa. */
function tope(q: Pieza, x: number): number {
  const c = piezas[q.p]!;
  const dentro = ((x - q.x) / q.e) * (q.f ? -1 : 1);
  return (c.altos[Math.floor((dentro - c.x) / paso)] ?? 0) * q.e;
}

/** Qué parte de ella (0–1) le tapan las piezas que tiene delante, con los pies en (x, y). */
export function tapada(x: number, y: number, puestas: readonly Pieza[]): number {
  const cerca = puestas.filter((q) => q.y > y && Math.abs(q.x - x) < 140 && (q.y - y) * VISTA < 180);
  if (cerca.length === 0) return 0;
  let tapados = 0;
  let puntos = 0;
  for (let dx = -ELLA.ancho; dx <= ELLA.ancho; dx += 2)
    for (let alto = ELLA.desde; alto <= ELLA.hasta; alto += 2) {
      puntos++;
      if (cerca.some((q) => tope(q, x + dx) > (q.y - y) * VISTA + alto)) tapados++;
    }
  return tapados / puntos;
}

/** Donde puede tener los pies dentro de una casilla: en medio (así se para al tocar) o cerca de las esquinas (con el mando). */
const PIES = [[8, 8], [2, 2], [14, 2], [2, 15], [14, 15]] as const;
/** La peor postura dentro de la casilla (tx, ty). */
export const casillaTapada = (tx: number, ty: number, puestas: readonly Pieza[], lado = 16): number => {
  const cerca = puestas.filter((q) => q.y > ty * lado && Math.abs(q.x - tx * lado) < 160 && (q.y - ty * lado) * VISTA < 200);
  return cerca.length === 0 ? 0 : Math.max(...PIES.map(([x, y]) => tapada(tx * lado + x, ty * lado + y, cerca)));
};

/** Las fachadas de los edificios del mapa, que las pone el juego y no el parque. */
export const fachadas = (objetos: readonly { type?: string; x: number; y: number; width: number; height: number }[]): Pieza[] =>
  objetos.filter((o) => ['tienda', 'clinica', 'acuario'].includes(o.type ?? '')).map((o) => ({ p: `${o.type}_fachada`, x: o.x + o.width / 2, y: o.y + o.height, e: 1 }));
