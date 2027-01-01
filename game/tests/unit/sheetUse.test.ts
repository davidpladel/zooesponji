import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GRACE_MS, SheetUse } from '../../src/core/sheetUse';
import { FAR_BUDGET_MB, wantedSheets, type Candidate } from '../../src/core/nearSheets';

/** Un almacén de mentira: las hojas que hay cargadas y cuándo acaba cada carga. */
function store() {
  const loaded = new Set<string>();
  const asked: string[] = [];
  const waits = new Map<string, (ok: boolean) => void>();
  const use = new SheetUse(
    (name) => {
      if (loaded.has(name)) return Promise.resolve(true);
      asked.push(name);
      return new Promise<boolean>((resolve) => waits.set(name, (ok) => (ok && loaded.add(name), resolve(ok))));
    },
    (name) => void loaded.delete(name),
  );
  const arrive = async (name: string, ok = true): Promise<void> => {
    waits.get(name)!(ok);
    await vi.advanceTimersByTimeAsync(0);
  };
  const wait = (ms: number): Promise<unknown> => vi.advanceTimersByTimeAsync(ms);
  return { use, loaded, asked, arrive, wait };
}

describe('hojas en uso: se sueltan solo cuando nadie las usa', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  const feed = {};
  const clinic = {};

  it('mientras alguien la usa no se suelta, por mucho que pase; al dejarla, sí, tras el margen', async () => {
    const { use, loaded, arrive, wait } = store();
    void use.hold(feed, ['a']);
    await arrive('a');
    await wait(GRACE_MS * 100);
    expect([...loaded]).toEqual(['a']);
    use.drop(feed);
    await wait(GRACE_MS - 1);
    expect([...loaded]).toEqual(['a']);
    await wait(1);
    expect([...loaded]).toEqual([]);
  });

  it('dos que usan la misma: se carga una vez y no se suelta hasta que la deja el segundo', async () => {
    const { use, loaded, asked, arrive, wait } = store();
    const both = Promise.all([use.hold(feed, ['a']), use.hold(clinic, ['a'])]);
    await arrive('a');
    expect(await both).toEqual([true, true]);
    expect(asked).toEqual(['a']);
    use.drop(feed);
    use.drop(feed);
    await wait(GRACE_MS * 2);
    expect([...loaded]).toEqual(['a']);
    use.drop(clinic);
    await wait(GRACE_MS);
    expect([...loaded]).toEqual([]);
  });

  it('cerrar a mitad de carga: cuando llega, se suelta', async () => {
    const { use, loaded, arrive, wait } = store();
    void use.hold(feed, ['a']);
    use.drop(feed);
    await wait(GRACE_MS * 2);
    await arrive('a');
    await wait(GRACE_MS);
    expect([...loaded]).toEqual([]);
  });

  it('volver enseguida: sigue ahí, sin cargarla otra vez, y ya no se suelta', async () => {
    const { use, loaded, asked, arrive, wait } = store();
    void use.hold(feed, ['a']);
    await arrive('a');
    use.drop(feed);
    await wait(GRACE_MS - 1);
    expect(await use.hold(clinic, ['a'])).toBe(true);
    await wait(GRACE_MS * 10);
    expect([...loaded]).toEqual(['a']);
    expect(asked).toEqual(['a']);
  });

  it('volver cuando ya se había soltado: se carga de nuevo', async () => {
    const { use, asked, arrive, wait } = store();
    void use.hold(feed, ['a']);
    await arrive('a');
    use.drop(feed);
    await wait(GRACE_MS);
    void use.hold(feed, ['a']);
    await arrive('a');
    expect(asked).toEqual(['a', 'a']);
  });

  it('dejar solo una de las suyas: la otra se queda', async () => {
    const { use, loaded, arrive, wait } = store();
    void use.hold(feed, ['a', 'b']);
    await arrive('a');
    await arrive('b');
    use.drop(feed, ['a']);
    await wait(GRACE_MS);
    expect([...loaded]).toEqual(['b']);
  });

  it('si no se puede cargar: false, y no intenta soltar lo que no hay', async () => {
    const { use, arrive, wait } = store();
    const got = use.hold(feed, ['a']);
    await arrive('a', false);
    expect(await got).toBe(false);
    use.drop(feed);
    await wait(GRACE_MS);
  });
});

describe('qué hojas de paseo se quieren', () => {
  const one = (name: string, distance: number, more: Partial<Candidate> = {}): Candidate => ({ name, distance, mb: 10, loaded: false, fresh: false, ...more });
  const sorted = (list: Candidate[], near = 100, budget = 30): string[] => [...wantedSheets(list, near, budget)].sort();

  it('las de cerca, siempre, aunque se pasen del tope', () => {
    expect(sorted(['a', 'b', 'c', 'd', 'e'].map((n) => one(n, 0)))).toEqual(['a', 'b', 'c', 'd', 'e']);
  });
  it('con lo que sobre, las siguientes más próximas; las lejanas, no', () => {
    expect(sorted([one('lejos', 900), one('cerca', 0), one('media', 300), one('otra', 200)])).toEqual(['cerca', 'media', 'otra']);
  });
  it('los recién llegados van antes que los demás de lejos, para estar listos al ir a verlos', () => {
    expect(sorted([one('nuevo', 900, { fresh: true }), one('cerca', 0), one('m1', 200), one('m2', 300)])).toEqual(['cerca', 'm1', 'nuevo']);
  });
  it('en el límite no se cambia una por otra a cada paso: la que ya está cargada tiene ventaja', () => {
    expect(sorted([one('puesta', 210, { loaded: true }), one('otra', 200)], 100, 10)).toEqual(['puesta']);
    expect(sorted([one('puesta', 500, { loaded: true }), one('otra', 200)], 100, 10)).toEqual(['otra']);
  });
  it('dos animales con la misma hoja la cuentan una vez, por el más cercano', () => {
    expect(sorted([one('x', 900), one('x', 0), one('y', 200), one('z', 300)], 100, 30)).toEqual(['x', 'y', 'z']);
  });
  it('una que no cabe no impide que entre otra más pequeña', () => {
    expect(sorted([one('cerca', 0), one('enorme', 200, { mb: 25 }), one('chica', 300)])).toEqual(['cerca', 'chica']);
  });
  it('el tope da para los animales de cualquier recinto recién comprado', () => {
    expect(FAR_BUDGET_MB).toBeGreaterThanOrEqual(85);
  });
});
