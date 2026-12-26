import { PEN_IDS, penCapacity, residentsIn, type PenId } from '../data/pens';
import { initialCounts, penCount, type GameState } from './economy';

/**
 * Qué se ve en la tienda según lo que ya hay en el zoo (sin Phaser). Dónde va cada cosa lo dicen los dibujos importados
 * (`interiores-3d/tienda/sala.json`); esto dice cuáles.
 */

/** `silueta`: aún no se tiene; `madera`: abierto; `dorado`: con todos sus animales. */
export type PosterLook = 'silueta' | 'madera' | 'dorado';

export interface ShopSights {
  /** Recintos abiertos: con 6 salen el perchero y el cesto; con los 13, las bombillas y los globos. */
  open: number;
  posters: Record<PenId, PosterLook>;
  /** Especies con peluche en las estanterías (y `luna`). */
  plushes: ReadonlySet<string>;
}

/** Lo que hay en un hueco de estantería mientras falta su peluche. */
export const FILLERS = ['caja_lazo', 'taza', 'gorra'] as const;

export function shopSights(state: GameState): ShopSights {
  // El león y la cabra vienen de serie: se ven aunque una partida vieja no los cuente.
  const initial = initialCounts();
  const has = (id: PenId): number => Math.min(penCapacity(id), Math.max(penCount(state, id), initial[id]));
  const posters = {} as Record<PenId, PosterLook>;
  const plushes = new Set<string>(state.luna ? ['luna'] : []);
  for (const id of PEN_IDS) {
    const n = has(id);
    posters[id] = n === 0 ? 'silueta' : n === penCapacity(id) ? 'dorado' : 'madera';
    for (const resident of residentsIn(id, n)) plushes.add(resident.species);
  }
  return { open: PEN_IDS.filter((id) => posters[id] !== 'silueta').length, posters, plushes };
}

/** El dibujo de cada hueco: su peluche o, si falta, un relleno (siempre el mismo en el mismo hueco). */
export function onShelves(slots: readonly string[], plushes: ReadonlySet<string>): Record<string, string> {
  return Object.fromEntries(slots.map((slot, i) => [slot, plushes.has(slot) ? `peluche-${slot}` : FILLERS[i % FILLERS.length]!]));
}

/** Los pósters que se desenrollan al comprar: los de recintos recién abiertos. */
export const freshPosters = (before: ShopSights, now: ShopSights): PenId[] => PEN_IDS.filter((id) => before.posters[id] === 'silueta' && now.posters[id] !== 'silueta');
