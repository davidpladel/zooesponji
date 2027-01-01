import { PEN_IDS, PENS } from '../data/pens';
import { initialCounts, penCount, type GameState } from './economy';

/**
 * Qué se ve en la tienda según lo que ya hay en el zoo (sin Phaser). Dónde va cada cosa lo dicen los dibujos importados
 * (`interiores-3d/tienda/sala.json`); esto dice cuáles.
 */

export interface ShopSights {
  /** Recintos abiertos: con 6 salen el perchero y el cesto; con los 13, los globos. */
  open: number;
  /** El primer animal de cada recinto abierto, que es el que tiene peluche (y `luna`). */
  plushes: ReadonlySet<string>;
}

/** Lo que hay en un hueco de estantería mientras falta su peluche. */
export const FILLERS = ['caja_lazo', 'taza', 'gorra'] as const;

export function shopSights(state: GameState): ShopSights {
  // El león y la cabra vienen de serie: se ven aunque una partida vieja no los cuente.
  const initial = initialCounts();
  const open = PEN_IDS.filter((id) => Math.max(penCount(state, id), initial[id]) > 0);
  const plushes = new Set<string>(open.map((id) => PENS[id].residents[0]!.species));
  if (state.luna) plushes.add('luna');
  return { open: open.length, plushes };
}

/** El dibujo de cada hueco: su peluche o, si falta, un relleno (siempre el mismo en el mismo hueco). */
export function onShelves(slots: readonly string[], plushes: ReadonlySet<string>): Record<string, string> {
  return Object.fromEntries(slots.map((slot, i) => [slot, plushes.has(slot) ? `peluche-${slot}` : FILLERS[i % FILLERS.length]!]));
}
