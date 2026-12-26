import { isTankSpecies } from '../data/animals';
import type { BookPage } from '../data/book';
import { look3d } from '../data/looks3d';
import { findResident, type PenId } from '../data/pens';

/** Suelo sobre el que sale cada animal en su página del libro: el de su recinto. */
export type Ground = 'hierba' | 'arena' | 'nieve' | 'roca' | 'agua';

export const PEN_GROUND: Record<PenId, Ground> = {
  leon: 'arena', pantera: 'hierba', panda: 'hierba', cabra: 'roca', estanque: 'hierba', ovejas: 'hierba', cerdos: 'hierba', establo: 'hierba',
  pinguinos: 'nieve', sabana: 'arena', 'elefantes-africanos': 'arena', 'elefantes-asiaticos': 'arena', acuario: 'agua',
};

/** El recinto de una página; null en las que no son de un animal del zoo. */
export function penOfPage(page: BookPage): PenId | null {
  return page.role || !page.unlock || 'pet' in page.unlock ? null : page.unlock.penId;
}

/** Nombre de su dibujo en la lámina de retratos. Null: no lo tiene (delfines, la cuidadora). */
export function portraitOf(page: BookPage): string | null {
  const pic = page.picture;
  if (pic.kind === 'pet') return pic.petId;
  if ((pic.kind !== 'animal' && pic.kind !== 'companion') || isTankSpecies(pic.animalId)) return null;
  const found = findResident(page.id);
  return found ? look3d(found) : pic.animalId;
}
