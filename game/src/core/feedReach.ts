/** Distancia (px) a la que la cuidadora ya puede atender a un animal. */
export const FEED_REACH = 18;
/**
 * Lo mismo cuando ya se ha acabado su camino: si el animal está pegado a un árbol o a una roca, ella se para en la
 * casilla libre más cercana, que puede quedar a algo más de 25 px.
 */
const ARRIVED_REACH = 28;

/** ¿Llega ya al animal que se ha tocado? `arrived`: no puede acercarse más. */
export const reachesAnimal = (distance: number, arrived: boolean): boolean => distance <= (arrived ? ARRIVED_REACH : FEED_REACH);
