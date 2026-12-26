import type { PenId } from './pens';

/**
 * Los árboles altos de cada jaula y a cuántos px del tronco les cuelgan las ramas de fuera (`RAMAS`, en `piezas_grandes.py` del repo privado), a
 * su tamaño en el mapa. De `acacia_alta` hay dos, a 1 y a 0,92: va la media, que no se equivoca ni en 2 px. El morro les llega a todas.
 */
export const BRANCHES: Partial<Record<PenId, Readonly<Record<string, readonly number[]>>>> = {
  sabana: { acacia_alta: [-34, 39], acacia_alta2: [-40, 21] },
};
