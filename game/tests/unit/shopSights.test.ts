import { describe, expect, it } from 'vitest';
import { initialState, type GameState } from '../../src/core/economy';
import { onPedestal, shopEntries, type ShopEntry } from '../../src/core/shopEntries';
import { FILLERS, onShelves, shopSights } from '../../src/core/shopSights';
import { PEN_IDS, PENS, penCapacity, type PenId } from '../../src/data/pens';

const withCounts = (counts: Partial<Record<PenId, number>>, more: Partial<GameState> = {}): GameState => ({
  ...initialState(),
  counts: { ...initialState().counts, ...counts },
  ...more,
});
const all = Object.fromEntries(PEN_IDS.map((id) => [id, penCapacity(id)])) as Record<PenId, number>;

describe('qué se ve en la tienda', () => {
  it('partida nueva: los peluches del león y de la cabra', () => {
    const { plushes, open } = shopSights(initialState());
    expect(open).toBe(2);
    expect([...plushes].sort()).toEqual(['cabra', 'leon']);
  });
  it('cada recinto abierto pone el peluche de su primer animal, y los demás no traen otro', () => {
    for (const id of PEN_IDS) {
      const first = PENS[id].residents[0]!.species;
      expect([...shopSights(withCounts({ [id]: 1 })).plushes].sort(), id).toEqual([...new Set(['cabra', 'leon', first])].sort());
      expect(shopSights(withCounts({ [id]: penCapacity(id) })).plushes, id).toEqual(shopSights(withCounts({ [id]: 1 })).plushes);
    }
  });
  it('cuenta los recintos abiertos: 6 con cuatro comprados, 13 con todos', () => {
    expect(shopSights(withCounts({ pantera: 1, panda: 1, estanque: 1 })).open).toBe(5);
    expect(shopSights(withCounts({ pantera: 1, panda: 1, estanque: 1, ovejas: 1 })).open).toBe(6);
    expect(shopSights(withCounts({ ...all, acuario: 0 })).open).toBe(12);
    expect(shopSights(withCounts(all)).open).toBe(13);
  });
  it('con todo: catorce peluches con Luna, uno por recinto', () => {
    expect(shopSights(withCounts(all, { luna: true })).plushes.size).toBe(PEN_IDS.length + 1);
  });
  it('Luna solo pone su peluche, y la clínica nada', () => {
    const now = shopSights(withCounts({}, { luna: true, clinic: true }));
    expect([...now.plushes].sort()).toEqual(['cabra', 'leon', 'luna']);
    expect(now.open).toBe(2);
  });
  it('partida vieja sin algún recinto, a cero o pasada de cuenta: no falla', () => {
    const counts = { leon: 0, cabra: 99 } as unknown as GameState['counts'];
    const { plushes, open } = shopSights({ ...initialState(), counts });
    expect([open, ...[...plushes].sort()]).toEqual([2, 'cabra', 'leon']);
  });
  it('en los huecos sin peluche hay relleno, y al llegar uno no cambian los demás', () => {
    const slots = ['leon', 'cabra', 'panda', 'libre1'];
    const first = onShelves(slots, new Set(['leon']));
    expect(first.leon).toBe('peluche-leon');
    expect(FILLERS).toContain(first.libre1);
    expect(onShelves(slots, new Set(['leon', 'panda']))).toEqual({ ...first, panda: 'peluche-panda' });
  });
  it('en la peana va el animal que llegaría, o el último si no cabe más', () => {
    const extra = shopEntries(withCounts({}), ['cabra']).find((e) => e?.id === 'extra-cabra')!;
    expect(onPedestal(extra)?.look).toBe(extra.look);
    // Completo ya no tiene peana; si se pregunta por él, el último del recinto.
    expect(shopEntries(withCounts({ cabra: 5 }), ['cabra'])).toEqual([null]);
    expect(onPedestal({ ...extra, status: 'full', count: 5 } as ShopEntry)?.look).toBe(PENS.cabra.residents[4]!.look);
    expect(onPedestal({ kind: 'pet', id: 'luna', look: 'luna', cost: 1, status: 'buy' })).toBeNull();
  });
});
