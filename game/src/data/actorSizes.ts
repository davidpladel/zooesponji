import type { AnimalId } from './animals';

/** Caja de la cuidadora y los visitantes. El origen se aplica al colocar cada figura. */
export const PERSON_SIZE = [16, 32] as const;

/** Lados de las cajas de interacción de la 2.14.0. Todos los aspectos de cada especie medían lo mismo. */
const SIDES: Partial<Record<AnimalId, number>> = {
  leon: 24,
  pantera: 24,
  panda: 32,
  cebra: 32,
  caballo: 32,
  jirafa: 48,
  'elefante-africano': 48,
  'elefante-asiatico': 48,
};

export const animalSide = (species: AnimalId): number => SIDES[species] ?? 16;
