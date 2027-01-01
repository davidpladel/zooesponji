import { groundRatio } from '../core/vista';

/**
 * El aspecto nuevo de los menús (madera y papel, como el parque en 3D): va con la vista tumbada, haya o no dibujos importados. Se mira
 * dentro de las piezas de `ui/`, no en cada pantalla. Spec: 2026-12-26-menus-y-libro-design.md.
 */
export const newLook = (search = window.location.search, dev = import.meta.env.DEV): boolean => groundRatio(search, dev) < 1;
