import { describe, expect, it } from 'vitest';
import { initialState, purchase, type GameState } from '../../src/core/economy';
import { BACK_SLOTS, ROOM_SLOTS, roomStock, shopEntries } from '../../src/core/shopEntries';
import { PEN_IDS, PENS, penCapacity, type PenId } from '../../src/data/pens';

const start = initialState();
const state = (counts: Partial<GameState['counts']>, more: Partial<GameState> = {}): GameState => ({ ...start, coins: 0, ...more, counts: { ...start.counts, ...counts } });
/** Lo que hay en cada peana; `-`, vacía. */
const show = (s: GameState): string[] => shopEntries(s, roomStock(s)).map((e) => (e ? `${e.id}:${e.status}` : '-'));
const back = (s: GameState): string[] => show(s).slice(0, BACK_SLOTS);
const front = (s: GameState): string[] => show(s).slice(BACK_SLOTS);
const closed = (s: GameState): PenId[] => PEN_IDS.filter((id) => s.counts[id] === 0);
const full = (except: PenId[] = []): GameState['counts'] => Object.fromEntries(PEN_IDS.map((id) => [id, except.includes(id) ? 0 : penCapacity(id)])) as GameState['counts'];

/** Compra lo que sea, con las monedas justas. */
function buy(s: GameState, id: string): GameState {
  const cost = shopEntries(s, roomStock(s)).find((e) => e?.id === id)?.cost;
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

  it('siempre son siete, sin repetir; las que sobran, vacías', () => {
    const cases = [start, state({ pantera: 1 }), state(full()), state(full(['acuario'])), state(full(), { luna: true, clinic: true }), state({}, { coins: 5000 })];
    for (const s of cases) {
      const stock = roomStock(s);
      expect(stock).toHaveLength(ROOM_SLOTS);
      const filled = stock.filter((id) => id !== null);
      expect(new Set(filled).size).toBe(filled.length);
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
      const pens = shopEntries(s, roomStock(s)).flatMap((e) => (e?.kind === 'pen' ? [e] : []));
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

  it('el zoo completo: las siete, vacías', () => {
    expect(show(state(full(), { luna: true, clinic: true }))).toEqual(Array(ROOM_SLOTS).fill('-'));
  });

  it('partida vieja con más animales de los que caben: también vacías', () => {
    const s = state({ ...full(), cabra: 99, establo: 40 }, { luna: true, clinic: true });
    expect(show(s)).toEqual(Array(ROOM_SLOTS).fill('-'));
  });

  it('con poco que comprar, cada cosa en su fila: detrás lo que se abre y delante Luna y los segundos', () => {
    const s = state({ ...full(['acuario']), panda: 1 }, { lastPen: 'panda', clinic: true });
    expect(show(s)).toEqual(['acuario:buy', '-', '-', 'luna:buy', 'extra-panda:buy', '-', '-']);
  });

  it('sin nada que abrir y más de cuatro segundos, lo que no cabe delante va detrás', () => {
    const s = state({ ...full(), cabra: 1, panda: 1, ovejas: 1, cerdos: 1 }, { clinic: true, lastPen: 'panda' });
    expect(show(s)).toEqual(['extra-cerdos:buy', '-', '-', 'luna:buy', 'extra-panda:buy', 'extra-cabra:buy', 'extra-ovejas:buy']);
  });

  it('casi completo: lo que queda y, en los huecos, nada', () => {
    const s = state(full(['acuario']), { luna: true, clinic: true });
    expect(show(s).filter((l) => l.endsWith(':buy'))).toEqual(['acuario:buy']);
    expect(back(s)[0]).toBe('acuario:buy');
    expect(show(s).slice(1)).toEqual(Array(ROOM_SLOTS - 1).fill('-'));
  });

  it('dentro de la tienda, comprar no mueve nada de sitio', () => {
    const stock = roomStock(start);
    const after = purchase({ ...start, coins: 50 }, 'pantera');
    if (!after.ok) throw new Error(after.error);
    expect(shopEntries(after.state, stock).map((e) => e?.id)).toEqual(['extra-pantera', 'panda', 'estanque', 'luna', 'extra-cabra', 'ovejas', 'cerdos']);
  });

  it('al comprar lo último de una peana se queda vacía al momento, y las demás no se mueven', () => {
    const stock = roomStock(start);
    const ids = (s: GameState) => shopEntries(s, stock).map((e) => e?.id ?? '-');
    expect(ids(state({ pantera: 2 }))).toEqual(['-', 'panda', 'estanque', 'luna', 'extra-cabra', 'ovejas', 'cerdos']);
    expect(ids(state({ cabra: 5 }, { luna: true }))).toEqual(['pantera', 'panda', 'estanque', '-', '-', 'ovejas', 'cerdos']);
    expect(shopEntries(state({}, { clinic: true }), ['clinic', 'panda']).map((e) => e?.id ?? '-')).toEqual(['-', 'panda']);
  });
});
