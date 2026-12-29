import { ANIMALS, type AnimalId } from '../data/animals';
import { BOOK_PAGES, type BookPage } from '../data/book';
import { penOfPage } from './bookGround';
import type { PenId } from '../data/pens';
import type { StringKey } from '../data/strings';
import { isContentPage, isPageUnlocked } from './book';
import type { GameState } from './economy';

/**
 * Las hojas que abre cada cartel del zoo: el de una jaula, solo sus animales; el de una zona («Granja»), su capítulo del libro. Detrás del
 * último animal de cada tipo, cuántos se tienen. Spec: 2026-12-25-carteles-recintos-design.md.
 */
export const ZONE_IDS = ['granja', 'polo', 'sabana'] as const;
export type ZoneId = (typeof ZONE_IDS)[number];
export type SignRef = { kind: 'pen'; id: PenId } | { kind: 'zone'; id: ZoneId };

/** La hoja del recuento: un dibujo por animal, en color o en silueta, y «3 de 5». */
export interface CountPage extends BookPage {
  role: 'count';
  penId: PenId;
  species: AnimalId;
  animals: { page: BookPage; owned: boolean }[];
}

export const isCountPage = (page: BookPage): page is CountPage => page.role === 'count';
export const isZoneId = (value: string): value is ZoneId => (ZONE_IDS as readonly string[]).includes(value);

/** Cómo se llama en las estadísticas: `recinto/cabra`, `zona/granja`. */
export const signName = (ref: SignRef): string => `${ref.kind === 'pen' ? 'recinto' : 'zona'}/${ref.id}`;

/** De qué especie es la página de un animal (Sasha es una leona: cuenta con los leones). */
function speciesOf(page: BookPage): AnimalId | null {
  return isContentPage(page) && (page.picture.kind === 'animal' || page.picture.kind === 'companion') ? page.picture.animalId : null;
}

function countPage(species: AnimalId, animals: BookPage[], state: GameState): CountPage {
  const first = animals[0]!;
  return {
    id: `count-${species}`, chapter: first.chapter, role: 'count', picture: { kind: 'animal', animalId: species }, penId: penOfPage(first)!, species,
    animals: animals.map((page) => ({ page, owned: isPageUnlocked(state, page) })),
  };
}

export function signPages(ref: SignRef, state: GameState): BookPage[] {
  const chapter = BOOK_PAGES.filter((p) => (ref.kind === 'zone' ? p.chapter === ref.id : penOfPage(p) === ref.id));
  const kinds = new Map<AnimalId, BookPage[]>();
  for (const page of chapter) {
    const species = speciesOf(page);
    if (species) kinds.set(species, [...(kinds.get(species) ?? []), page]);
  }
  // En una jaula, juntos los de cada tipo; en una zona, en el orden del libro.
  const pages = ref.kind === 'pen' ? [...kinds.values()].flat() : chapter;
  return pages.flatMap((page) => {
    const species = speciesOf(page);
    const all = species && kinds.get(species)!;
    return all && all[all.length - 1] === page ? [page, countPage(species, all, state)] : [page];
  });
}

export const speciesNameKey = (species: AnimalId): StringKey => ANIMALS[species].nameKey;

