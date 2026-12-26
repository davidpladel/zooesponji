import { describe, expect, it } from 'vitest';
import { initialState, type GameState } from '../../src/core/economy';
import { onPedestal, shopEntries } from '../../src/core/shopEntries';
import { FILLERS, freshPosters, onShelves, shopSights, type PosterLook } from '../../src/core/shopSights';
import { PEN_IDS, penCapacity, type PenId } from '../../src/data/pens';

const withCounts = (counts: Partial<Record<PenId, number>>, more: Partial<GameState> = {}): GameState => ({
  ...initialState(),
  counts: { ...initialState().counts, ...counts },
  ...more,
});
const all = Object.fromEntries(PEN_IDS.map((id) => [id, penCapacity(id)])) as Record<PenId, number>;
const count = (state: GameState, look: PosterLook): number => Object.values(shopSights(state).posters).filter((l) => l === look).length;

describe('qué se ve en la tienda', () => {
  it('partida nueva: el león completo, la cabra puesta y once siluetas', () => {
    const { posters, plushes, open } = shopSights(initialState());
    expect([posters.leon, posters.cabra, open]).toEqual(['dorado', 'madera', 2]);
    expect(count(initialState(), 'silueta')).toBe(11);
    expect([...plushes].sort()).toEqual(['cabra', 'leon']);
  });
  it('cada recinto abierto pone su póster, y el marco dorado cuando está completo', () => {
    for (const id of PEN_IDS) {
      expect(shopSights(withCounts({ [id]: 1 })).posters[id], id).toBe(penCapacity(id) === 1 ? 'dorado' : 'madera');
      expect(shopSights(withCounts({ [id]: penCapacity(id) })).posters[id], id).toBe('dorado');
    }
  });
  it('en el establo y la sabana, los peluches salen según van llegando', () => {
    const plushes = (counts: Partial<Record<PenId, number>>): string[] => [...shopSights(withCounts(counts)).plushes];
    expect(plushes({ establo: 1 })).toContain('caballo');
    expect(plushes({ establo: 1 })).not.toContain('gallo');
    expect(plushes({ establo: 4 })).toContain('gallo');
    expect(plushes({ sabana: 1 })).not.toContain('gacela');
    expect(plushes({ sabana: 3 })).toContain('gacela');
  });
  it('cuenta los recintos abiertos: 6 con cuatro comprados, 13 con todos', () => {
    expect(shopSights(withCounts({ pantera: 1, panda: 1, estanque: 1 })).open).toBe(5);
    expect(shopSights(withCounts({ pantera: 1, panda: 1, estanque: 1, ovejas: 1 })).open).toBe(6);
    expect(shopSights(withCounts({ ...all, acuario: 0 })).open).toBe(12);
    expect(shopSights(withCounts(all)).open).toBe(13);
  });
  it('con todo: trece dorados y dieciocho peluches con Luna', () => {
    expect(count(withCounts(all), 'dorado')).toBe(13);
    expect(shopSights(withCounts(all, { luna: true })).plushes.size).toBe(18);
  });
  it('Luna solo pone su peluche, y la clínica nada', () => {
    const now = shopSights(withCounts({}, { luna: true, clinic: true }));
    expect(now.plushes.has('luna')).toBe(true);
    expect({ open: now.open, posters: now.posters }).toEqual({ open: 2, posters: shopSights(initialState()).posters });
  });
  it('partida vieja sin algún recinto, a cero o pasada de cuenta: no falla', () => {
    const counts = { leon: 0, cabra: 99 } as unknown as GameState['counts'];
    const { posters } = shopSights({ ...initialState(), counts });
    expect([posters.leon, posters.cabra, posters.acuario]).toEqual(['dorado', 'dorado', 'silueta']);
  });
  it('se desenrolla solo el del recinto recién abierto', () => {
    const before = shopSights(withCounts({ panda: 1 }));
    expect(freshPosters(before, shopSights(withCounts({ panda: 1, pantera: 1 })))).toEqual(['pantera']);
    expect(freshPosters(before, shopSights(withCounts({ panda: 2 })))).toEqual([]);
    expect(freshPosters(before, before)).toEqual([]);
  });
  it('en los huecos sin peluche hay relleno, y al llegar uno no cambian los demás', () => {
    const slots = ['leon', 'cabra', 'panda', 'libre1'];
    const first = onShelves(slots, new Set(['leon']));
    expect(first.leon).toBe('peluche-leon');
    expect(FILLERS).toContain(first.libre1);
    expect(onShelves(slots, new Set(['leon', 'panda']))).toEqual({ ...first, panda: 'peluche-panda' });
  });
  it('en la peana va el animal que llegaría, o el último si no cabe más', () => {
    const extra = shopEntries(withCounts({}), ['cabra']).find((e) => e.id === 'extra-cabra')!;
    expect(onPedestal(extra)?.look).toBe(extra.look);
    const full = shopEntries(withCounts({ cabra: 5 }), ['cabra'])[0]!;
    expect(full.status).toBe('full');
    expect(onPedestal(full)?.look).toBe(full.look);
    expect(onPedestal({ kind: 'pet', id: 'luna', look: 'luna', cost: 1, status: 'buy' })).toBeNull();
  });
});
