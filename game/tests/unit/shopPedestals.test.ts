import { afterEach, describe, expect, it, vi } from 'vitest';
import { initialState, type GameState } from '../../src/core/economy';
import { roomStock } from '../../src/core/shopEntries';
import { PEN_IDS, penCapacity } from '../../src/data/pens';
import { ShopScene } from '../../src/scenes/ShopScene';
import * as sessions from '../../src/systems/session';

// Peanas vacías cuando ya no queda nada que comprar (David, 2026-12-30). Lo que se ve, en `tests/e2e/tienda3d.spec.ts`.
vi.mock('phaser', () => import('./phaserMock'));

/* eslint-disable @typescript-eslint/no-explicit-any */
const counts = (over: Partial<GameState['counts']> = {}): GameState['counts'] => ({ ...initialState().counts, ...over });
const all = Object.fromEntries(PEN_IDS.map((id) => [id, penCapacity(id)])) as GameState['counts'];
const stands = Array.from({ length: 7 }, (_, i) => ({ x: 100 + i * 20, y: 100, foot: { x: 100 + i * 20, y: 96 } }));

/** La tienda con sus siete peanas, sin pintar: `drawn`, las peanas dibujadas; `added`, lo que se ha puesto encima. */
function shop(state: GameState): any {
  let now = state;
  vi.spyOn(sessions, 'getSession').mockImplementation(() => ({ state: now }) as any);
  const s: any = Object.create(ShopScene.prototype);
  s.drawn = 0;
  Object.assign(s, {
    products: new Map(), paws: new Map(), pedestals: [], bases: [], stock: roomStock(state), activeId: null, buyBubble: null, baseGrid: {}, pet: null,
    interior: { stands, bookShelf: { x: 10, y: 10 }, spots: { shopkeeper: { x: 50, y: 50 } }, drawPedestal: () => { s.drawn += 1; return []; }, screen: (p: any) => p },
    addProduct: (entry: any, index: number) => s.products.set(entry.id, { entry, base: s.bases[index], parts: [] }),
    greet: () => {}, shopkeeper: { say: () => {} }, showBuyBubble: vi.fn(),
  });
  s.become = (next: GameState) => { now = next; s.renderProducts(); };
  s.renderProducts();
  return s;
}
const items = (s: any) => s.pedestalsSeen().map((p: any) => p.item);

describe('peanas vacías en la tienda', () => {
  afterEach(() => vi.restoreAllMocks());

  it('las siete se dibujan siempre; con todo comprado, sin nada encima', () => {
    const s = shop({ ...initialState(), luna: true, clinic: true, counts: all });
    expect(s.drawn).toBe(7);
    expect(items(s)).toEqual(Array(7).fill(null));
    expect(s.products.size).toBe(0);
  });

  it('al completar la pantera su peana se vacía y las demás siguen en su sitio', () => {
    const s = shop(initialState());
    expect(items(s)).toEqual(['pantera', 'panda', 'estanque', 'luna', 'extra-cabra', 'ovejas', 'cerdos']);
    s.become({ ...initialState(), counts: counts({ pantera: 1 }) });
    expect(items(s)[0]).toBe('extra-pantera');
    s.become({ ...initialState(), counts: counts({ pantera: 2 }) });
    expect(items(s)).toEqual([null, 'panda', 'estanque', 'luna', 'extra-cabra', 'ovejas', 'cerdos']);
  });

  it('junto a una vacía no se ofrece lo de la peana de al lado; junto a la de al lado, sí', () => {
    const s = shop(initialState());
    s.become({ ...initialState(), counts: counts({ pantera: 2 }) });
    s.updateReach({ x: 102, y: 110 });
    expect(s.activeId).toBeNull();
    expect(s.showBuyBubble).not.toHaveBeenCalled();
    s.updateReach({ x: 120, y: 110 });
    expect(s.activeId).toBe('panda');
    expect(s.showBuyBubble).toHaveBeenCalledTimes(1);
  });

  it('a Luna no le llaman la atención las vacías: solo la estantería y el tendero', () => {
    const s = shop({ ...initialState(), luna: true, clinic: true, counts: all });
    expect(s.petInterests()).toEqual([{ x: 10, y: 22 }, { x: 50, y: 50 }]);
  });
});
