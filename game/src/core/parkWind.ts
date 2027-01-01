/**
 * El viento del parque: rachas que cruzan de izquierda a derecha. Cada planta se dobla al llegarle la suya, siempre hacia la derecha,
 * y vuelve a su sitio; nunca al contrario.
 */
const GUST_MS = 5200;
/** Px del mapa entre una racha y la siguiente. */
const GUST_PX = 620;
/** Lo más fuerte que sopla. */
export const WIND_MAX = 1.35;

const wrap = (v: number): number => v - Math.floor(v);

/** Cuánto sopla ahí y ahora: nunca menos de 0 (sería viento al revés) ni más de `WIND_MAX`. */
export function windAt(x: number, y: number, time: number): number {
  const u = wrap(time / GUST_MS - x / GUST_PX);
  const gust = Math.exp(-(((u - 0.32) / (u < 0.32 ? 0.2 : 0.1)) ** 2));
  return 0.2 + 0.12 * Math.sin(time / 420 - x * 0.045 + y * 0.03) + gust;
}

/** El punto que queda a `s` (de 0 a 1) del principio de una línea quebrada, contando cada tramo igual. */
export function alongLine(line: readonly (readonly [number, number])[], s: number): [number, number] {
  const at = Math.min(Math.max(s, 0), 1) * (line.length - 1);
  const i = Math.min(Math.floor(at), line.length - 2);
  const [a, b] = [line[i]!, line[i + 1]!];
  return [a[0] + (b[0] - a[0]) * (at - i), a[1] + (b[1] - a[1]) * (at - i)];
}

/** Ida y vuelta nadando por un óvalo: dónde está y si mira a la izquierda. */
export function swimAt(path: { x: number; y: number; rx: number; ry: number; vuelta: number; fase: number }, time: number): { x: number; y: number; left: boolean } {
  const a = (time / path.vuelta + path.fase) * Math.PI * 2;
  return { x: path.x + path.rx * Math.cos(a), y: path.y + path.ry * Math.sin(a), left: Math.sin(a) > 0 };
}
