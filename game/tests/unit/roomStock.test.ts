import { describe, expect, it } from 'vitest';
import { initialState, purchase, type GameState } from '../../src/core/economy';
import { BACK_SLOTS, ROOM_SLOTS, roomStock, shopEntries } from '../../src/core/shopEntries';
import { PEN_IDS, PENS, penCapacity, type PenId } from '../../src/data/pens';

const start = initialState();
const state = (counts: Partial<GameState['counts']>, more: Partial<GameState> = {}): GameState => ({ ...start, coins: 0, ...more, counts: { ...start.counts, ...counts } });
const show = (s: GameState): string[] => shopEntries(s, roomStock(s)).map((e) => `${e.id}:${e.status}`);
const back = (s: GameState): string[] => show(s).slice(0, BACK_SLOTS);
const front = (s: GameState): string[] => show(s).slice(BACK_SLOTS);
const closed = (s: GameState): PenId[] => PEN_IDS.filter((id) => s.counts[id] === 0);
const full = (except: PenId[] = []): GameState['counts'] => Object.fromEntries(PEN_IDS.map((id) => [id, except.includes(id) ? 0 : penCapacity(id)])) as GameState['counts'];

/** Compra lo que sea, con las monedas justas. */
function buy(s: GameState, id: string): GameState {
  const cost = shopEntries(s, roomStock(s)).find((e) => e.id === id)?.cost;
  if (cost === undefined) throw new Error(`${id} no está en ninguna peana`);
  const result = purchase({ ...s, coins: cost }, id);
  if (!result.ok) throw new Error(result.error);
  return result.state;
}

describe('las siete peanas', () => {
  it('la primera visita: Luna, las dos jaulas más baratas, otra cabra y lo más barato de lo demás', () => {
    expect(back(start)).toEqual(['pantera:buy', 'panda:buy', 'estanque:buy']);
    expect(front(start)).toEqual(['luna:buy', 'extra-cabra:buy', 'ovejas:buy', 'cerdos:buy']);
  });

  it('siempre son siete, sin repetir', () => {
    const cases = [start, state({ pantera: 1 }), state(full()), state(full(['acuario'])), state(full(), { luna: true, clinic: true }), state({}, { coins: 5000 })];
    for (const s of cases) {
      const stock = roomStock(s);
      expect(stock).toHaveLength(ROOM_SLOTS);
      expect(new Set(stock).size).toBe(ROOM_SLOTS);
    }
  });

  it('Luna está hasta que se compra; después no vuelve', () => {
    expect(roomStock(state(full()))).toContain('luna');
    expect(roomStock(state({}, { luna: true }))).not.toContain('luna');
    expect(roomStock(state(full(), { luna: true }))).not.toContain('luna');
  });

  it('quien solo compra jaulas nuevas ve siempre dos, hasta que queda una', () => {
    let s = start;
    while (closed(s).length > 0) {
      const pens = shopEntries(s, roomStock(s)).filter((e) => e.kind === 'pen');
      expect(pens.length).toBeGreaterThanOrEqual(Math.min(2, closed(s).length));
      // Detrás, juntas.
      expect(back(s).slice(0, Math.min(2, closed(s).length))).toEqual(pens.slice(0, 2).map((e) => `${e.id}:buy`));
      s = buy(s, pens[0]!.id);
    }
    expect(roomStock(s)).toHaveLength(ROOM_SLOTS);
  });

  it('quien completa cada jaula tiene siempre delante otro animal de la última', () => {
    let s = start;
    for (const id of PEN_IDS.filter((p) => PENS[p].cost !== undefined).sort((a, b) => PENS[a].cost! - PENS[b].cost!)) {
      s = buy(s, id);
      while (s.counts[id] < penCapacity(id)) {
        expect(front(s)).toContain(`extra-${id}:buy`);
        s = buy(s, `extra-${id}`);
      }
    }
    expect(closed(s)).toEqual([]);
  });

  it('la última jaula completa deja su peana a lo siguiente más barato', () => {
    const s = state({ cabra: 5, pantera: 2 }, { lastPen: 'pantera', luna: true });
    expect(show(s)).toEqual(['panda:buy', 'estanque:buy', 'ovejas:buy', 'cerdos:buy', 'establo:buy', 'pinguinos:buy', 'clinic:buy']);
  });

  it('partida de antes: otro animal de la jaula abierta más cara que tenga sitio', () => {
    expect(roomStock(state({ pantera: 1, estanque: 2, sabana: 8, 'elefantes-africanos': 1 }))).toContain('elefantes-africanos');
    // La más cara está completa: la siguiente.
    expect(roomStock(state({ cabra: 2, pantera: 1, estanque: 1, establo: 1, pinguinos: 1, sabana: 1, 'elefantes-africanos': 2 }))).toContain('sabana');
  });

  it('el que ahorra encuentra lo más caro que ya puede pagar', () => {
    expect(roomStock(state({}, { coins: 1999 }))).not.toContain('acuario');
    expect(roomStock(state({}, { coins: 1999 }))).toContain('elefantes-asiaticos');
    expect(back(state({}, { coins: 2000 }))).toEqual(['pantera:buy', 'panda:buy', 'acuario:buy']);
    // También la clínica, si es lo más caro a lo que llega.
    expect(back(state({}, { coins: 700 }))[2]).toBe('clinic:buy');
    expect(back(state({}, { coins: 700, clinic: true }))[2]).toBe('pinguinos:buy');
  });

  it('el zoo completo: todo AGOTADO', () => {
    const lines = show(state(full(), { luna: true, clinic: true }));
    expect(lines.every((l) => l.endsWith(':full'))).toBe(true);
  });

  it('casi completo: lo que queda y, en los huecos, lo completo', () => {
    const s = state(full(['acuario']), { luna: true, clinic: true });
    expect(show(s).filter((l) => l.endsWith(':buy'))).toEqual(['acuario:buy']);
    expect(back(s)[0]).toBe('acuario:buy');
  });

  it('dentro de la tienda, comprar no mueve nada de sitio', () => {
    const stock = roomStock(start);
    const after = purchase({ ...start, coins: 50 }, 'pantera');
    if (!after.ok) throw new Error(after.error);
    expect(shopEntries(after.state, stock).map((e) => e.id)).toEqual(['extra-pantera', 'panda', 'estanque', 'luna', 'extra-cabra', 'ovejas', 'cerdos']);
  });
});
