import { describe, expect, it } from 'vitest';
import { initialState, type GameState } from '../../src/core/economy';
import { SHOP_SLOTS, shopEntries, shopStock } from '../../src/core/shopEntries';
import { PENS } from '../../src/data/pens';

/** Con Luna y la clínica ya compradas: así las pruebas de recintos no las tienen en medio (las suyas van al final). */
const withCounts = (counts: Partial<GameState['counts']>): GameState => ({
  ...initialState(),
  shopUnlocked: true,
  luna: true,
  clinic: true,
  counts: { ...initialState().counts, ...counts },
});

/** Lo que hay en cada peana; `-`, vacía. */
const shown = (entries: ReturnType<typeof shopEntries>) => entries.map((e) => (e ? `${e.id}:${e.status}` : '-'));
const summary = (state: GameState) => shown(shopEntries(state));
const summary2 = (state: GameState, stock: ReturnType<typeof shopStock>) => shown(shopEntries(state, stock));

describe('shopEntries', () => {
  it('al principio: los cinco más baratos, de menor a mayor precio', () => {
    expect(shopEntries(withCounts({})).map((e) => `${e?.id}:${e?.cost}`)).toEqual([
      'extra-cabra:10', 'pantera:50', 'panda:100', 'estanque:120', 'ovejas:120',
    ]);
  });

  it('nunca hay más de 5 artículos', () => {
    const all = { pantera: 1, panda: 1, estanque: 1, ovejas: 1, establo: 1, pinguinos: 1, sabana: 1, 'elefantes-africanos': 1, 'elefantes-asiaticos': 1 };
    expect(shopEntries(withCounts(all))).toHaveLength(SHOP_SLOTS);
  });

  it('al comprar un recinto, su "otro animal" entra por su precio y lo caro espera', () => {
    expect(summary(withCounts({ pantera: 1 }))).toEqual(['extra-cabra:buy', 'extra-pantera:buy', 'panda:buy', 'estanque:buy', 'ovejas:buy']);
  });

  it('a igual precio manda el orden de los recintos', () => {
    // Otro pato (30) y otra gallina del establo (30): primero el estanque.
    const ids = shopEntries(withCounts({ cabra: 5, pantera: 2, panda: 3, estanque: 1, establo: 1 })).map((e) => e?.id);
    expect(ids.slice(0, 2)).toEqual(['extra-estanque', 'extra-establo']);
  });

  it('lo completo no ocupa sitio mientras haya 5 cosas que comprar', () => {
    expect(summary(withCounts({ cabra: 5, pantera: 2 }))).not.toContain('extra-cabra:full');
  });

  it('cuando quedan menos de 5 cosas que comprar, las demás peanas se quedan vacías', () => {
    const done = { cabra: 5, pantera: 2, panda: 3, estanque: 5, ovejas: 5, cerdos: 5, establo: 8, pinguinos: 5, sabana: 8, 'elefantes-africanos': 2, 'elefantes-asiaticos': 1, acuario: 4 };
    expect(summary(withCounts(done))).toEqual(['extra-elefantes-asiaticos:buy', '-', '-', '-', '-']);
    // La última cabra que cabe se vende; completas, ya no salen.
    const cabra = shopEntries(withCounts({ ...done, cabra: 4 })).find((e) => e?.id === 'extra-cabra');
    expect(cabra).toMatchObject({ status: 'buy', count: 4, max: 5, cost: 10 });
    expect(summary(withCounts({ ...done, 'elefantes-asiaticos': 2 }))).toEqual(['-', '-', '-', '-', '-']);
  });

  it('mientras se está dentro, las peanas no cambian: lo comprado sigue en su sitio', () => {
    const stock = shopStock(withCounts({}));
    expect(stock).toEqual(['cabra', 'pantera', 'panda', 'estanque', 'ovejas']);
    // Se compra la pantera: en su peana queda "otra pantera", no entra nada nuevo.
    expect(summary2(withCounts({ pantera: 1 }), stock)).toEqual(['extra-cabra:buy', 'extra-pantera:buy', 'panda:buy', 'estanque:buy', 'ovejas:buy']);
  });

  it('al completarse un animal, su peana se queda vacía hasta la próxima visita', () => {
    const stock = shopStock(withCounts({ pantera: 1 }));
    const after = withCounts({ pantera: 2 });
    expect(summary2(after, stock)).toEqual(['extra-cabra:buy', '-', 'panda:buy', 'estanque:buy', 'ovejas:buy']);
    // Al volver a entrar, la pantera completa ya no ocupa peana y sale lo siguiente.
    expect(summary(after)).toEqual(['extra-cabra:buy', 'panda:buy', 'estanque:buy', 'ovejas:buy', 'cerdos:buy']);
  });

  it('el "otro animal" de un recinto mixto es el siguiente de su lista, con el precio de su especie', () => {
    const next = (count: number) =>
      shopEntries(withCounts({ cabra: 5, pantera: 2, panda: 3, establo: count })).find((e) => e?.id === 'extra-establo');
    expect(next(1)).toMatchObject({ species: 'gallina', look: 'gallina', cost: 30, count: 1, max: 8 });
    expect(next(2)).toMatchObject({ species: 'caballo', look: 'caballo-lucero', cost: 60 });
  });

  it('cada artículo dice su recinto y la especie que hay que dibujar', () => {
    const entries = shopEntries(withCounts({}));
    expect(entries.find((e) => e?.id === 'pantera')).toMatchObject({ kind: 'pen', penId: 'pantera', species: 'pantera' });
    expect(entries.find((e) => e?.id === 'extra-cabra')).toMatchObject({ kind: 'extra', penId: 'cabra', species: 'cabra', count: 1, max: 5 });
  });

  it('cada artículo dice qué aspecto dibujar: el del animal que llegaría', () => {
    const entries = shopEntries(withCounts({}));
    expect(entries.find((e) => e?.id === 'pantera')?.look).toBe(PENS.pantera.residents[0]!.look);
    expect(entries.find((e) => e?.id === 'extra-cabra')?.look).toBe(PENS.cabra.residents[1]!.look);
  });
});

describe('Luna en la tienda', () => {
  it('va en una peana con los demás, por su precio', () => {
    const entries = shopEntries({ ...withCounts({ cabra: 5, pantera: 1 }), luna: false });
    expect(entries.map((e) => `${e?.id}:${e?.cost}`)).toEqual(['extra-pantera:20', 'luna:67', 'panda:100', 'estanque:120', 'ovejas:120']);
    expect(entries.find((e) => e?.id === 'luna')).toMatchObject({ kind: 'pet', look: 'luna', status: 'buy' });
  });

  it('ya comprada no ocupa peana, ni siquiera cuando sobran', () => {
    const done = { cabra: 5, pantera: 2, panda: 3, estanque: 5, ovejas: 5, cerdos: 5, establo: 8, pinguinos: 5, sabana: 8, 'elefantes-africanos': 2, 'elefantes-asiaticos': 1 };
    expect(shopStock(withCounts(done))).not.toContain('luna');
    expect(summary({ ...withCounts(done), luna: false }).slice(0, 2)).toEqual(['luna:buy', 'extra-elefantes-asiaticos:buy']);
  });
});

describe('la clínica en la tienda', () => {
  // Todo lo que cuesta menos de 650 ya está comprado: la clínica entra en las peanas por su precio.
  const cheapDone = { cabra: 5, pantera: 2, panda: 3, estanque: 5, ovejas: 5, cerdos: 5, establo: 8 };

  it('va en una peana con los demás, por su precio, entre los pingüinos y la sabana', () => {
    const entries = shopEntries({ ...withCounts(cheapDone), clinic: false });
    expect(entries.map((e) => `${e?.id}:${e?.cost}`).slice(0, 3)).toEqual(['pinguinos:600', 'clinic:650', 'sabana:900']);
    expect(entries.find((e) => e?.id === 'clinic')).toMatchObject({ kind: 'clinic', look: 'clinic', cost: 650, status: 'buy' });
  });

  it('ya comprada no ocupa peana, ni siquiera cuando sobran', () => {
    const done = { ...cheapDone, pinguinos: 5, sabana: 8, 'elefantes-africanos': 2, 'elefantes-asiaticos': 2 };
    expect(shopStock(withCounts(done))).not.toContain('clinic');
    expect(shopStock({ ...withCounts(done), clinic: false })[0]).toBe('clinic');
  });
});
