import { describe, expect, it } from 'vitest';
import { initialState, type GameState } from '../../src/core/economy';
import { isCountPage, signName, signPages, ZONE_IDS, type CountPage, type SignRef } from '../../src/core/signPages';
import { BOOK_PAGES } from '../../src/data/book';
import { PEN_IDS, PENS, type PenId } from '../../src/data/pens';

const withCounts = (counts: Partial<GameState['counts']>): GameState => ({ ...initialState(), counts: { ...initialState().counts, ...counts } });
const full: GameState = { ...withCounts(Object.fromEntries(PEN_IDS.map((id) => [id, PENS[id].residents.length]))), luna: true };
const ids = (ref: SignRef, state = initialState()): string[] => signPages(ref, state).map((p) => p.id);
const counts = (ref: SignRef, state = initialState()): CountPage[] => signPages(ref, state).filter(isCountPage);
const pen = (id: PenId): SignRef => ({ kind: 'pen', id });
const every: SignRef[] = [...PEN_IDS.map(pen), ...ZONE_IDS.map((id): SignRef => ({ kind: 'zone', id }))];

describe('el cartel de una jaula', () => {
  it('las cabras: las cinco, se tengan o no, y cuántas se tienen', () => {
    expect(ids(pen('cabra'))).toEqual(['gordi', 'nube', 'galleta', 'tolon', 'chispa', 'count-cabra']);
    const [count] = counts(pen('cabra'), withCounts({ cabra: 3 }));
    expect(count!.animals.map((a) => a.owned)).toEqual([true, true, true, false, false]);
    expect(ids(pen('cabra'), withCounts({ cabra: 3 }))).toEqual(ids(pen('cabra')));
  });
  it('el establo: juntos los de cada tipo, con su recuento detrás', () => {
    expect(ids(pen('establo'))).toEqual(['canela', 'lucero', 'tizon', 'mancha', 'count-caballo', 'pepa', 'clo', 'miga', 'count-gallina', 'kiko', 'count-gallo']);
  });
  it('en el establo a medias se cuenta bien cada tipo', () => {
    // Canela, Pepa y Lucero.
    expect(counts(pen('establo'), withCounts({ establo: 3 })).map((c) => c.animals.filter((a) => a.owned).length)).toEqual([2, 1, 0]);
  });
  it('la sabana: jirafas, cebras y gacelas', () => {
    expect(counts(pen('sabana')).map((c) => [c.species, c.animals.length])).toEqual([['jirafa', 2], ['cebra', 2], ['gacela', 4]]);
  });
  it('los leones: Bills y Sasha, 2 de 2 desde el principio', () => {
    expect(ids(pen('leon'))).toEqual(['bills', 'sasha', 'count-leon']);
    expect(counts(pen('leon'))[0]!.animals.map((a) => a.owned)).toEqual([true, true]);
  });
  it('el acuario sin comprar: los cuatro y ninguno', () => {
    expect(ids(pen('acuario'))).toEqual(['burbuja', 'ola', 'perla', 'salpicon', 'count-delfin']);
    expect(counts(pen('acuario'))[0]!.animals.some((a) => a.owned)).toBe(false);
  });
});

describe('el cartel de una zona', () => {
  it.each(ZONE_IDS)('%s: su portadilla y su capítulo, en el orden del libro, y cada recuento detrás del último de su tipo', (id) => {
    const pages = signPages({ kind: 'zone', id }, initialState());
    expect(pages[0]!.id).toBe(`chapter-${id}`);
    expect(pages.filter((p) => !isCountPage(p))).toEqual(BOOK_PAGES.filter((p) => p.chapter === id));
    pages.forEach((p, i) => { if (isCountPage(p)) expect(p.animals.at(-1)!.page.id).toBe(pages[i - 1]!.id); });
  });
  it('la granja: todas sus jaulas y sus especies', () => {
    expect(counts({ kind: 'zone', id: 'granja' }).map((c) => c.species).sort()).toEqual(['caballo', 'cerdo', 'gallina', 'gallo', 'oveja', 'pato']);
    expect(new Set(counts({ kind: 'zone', id: 'granja' }).map((c) => c.penId))).toEqual(new Set(['estanque', 'ovejas', 'cerdos', 'establo']));
  });
  it('la sabana lleva también los elefantes', () => {
    expect(ids({ kind: 'zone', id: 'sabana' })).toEqual(expect.arrayContaining(['lola', 'tembo', 'raja', 'count-elefante-africano', 'count-elefante-asiatico']));
  });
});

describe('en todos los carteles', () => {
  it.each([['partida nueva', initialState()], ['zoo completo', full]] as const)('%s: ni Luna, ni cuidadora, ni portada, índice o contraportada; y cada animal se cuenta una vez', (_name, state) => {
    for (const ref of every) {
      const pages = signPages(ref, state);
      for (const id of ['cover', 'index', 'story', 'mary', 'luna', 'back']) expect(pages.map((p) => p.id), signName(ref)).not.toContain(id);
      const animals = pages.filter((p) => !p.role).map((p) => p.id).sort();
      expect(counts(ref, state).flatMap((c) => c.animals.map((a) => a.page.id)).sort()).toEqual(animals);
      expect(new Set(pages.map((p) => p.id)).size).toBe(pages.length);
      // Caben en una fila.
      for (const c of counts(ref, state)) expect(c.animals.length).toBeLessThanOrEqual(5);
      if (state === full) expect(counts(ref, state).every((c) => c.animals.every((a) => a.owned))).toBe(true);
    }
  });
  it('su nombre en las estadísticas', () => {
    expect(signName(pen('cabra'))).toBe('recinto/cabra');
    expect(signName({ kind: 'zone', id: 'granja' })).toBe('zona/granja');
  });
});
