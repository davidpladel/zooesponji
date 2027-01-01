import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MIN_FREE_BYTES, isFull } from '../../src/core/space';
import { STRINGS } from '../../src/data/strings';
import { EventBus, type GameEvents } from '../../src/systems/events';
import { createFreeSpace, type FreeSpaceLike } from '../../src/systems/freeSpace';
import { LANGUAGES } from '../../src/systems/language';
import { SpaceGuard } from '../../src/systems/spaceGuard';

// El móvil sin sitio (spec 2026-12-29-guardado-seguro): sin sitio para guardar no se juega; sin saberlo, sí.

const MB = 1024 * 1024;

describe('isFull', () => {
  it('por debajo de 10 MB, lleno; con 10 justos, no', () => {
    expect(MIN_FREE_BYTES).toBe(10 * MB);
    expect(isFull(0)).toBe(true);
    expect(isFull(10 * MB - 1)).toBe(true);
    expect(isFull(10 * MB)).toBe(false);
    expect(isFull(64_000 * MB)).toBe(false);
  });

  it.each([null, Number.NaN, -1, Number.POSITIVE_INFINITY])('una respuesta que no se entiende (%s) nunca es «lleno»', (free) => {
    expect(isFull(free)).toBe(false);
  });
});

describe('preguntar el sitio a Android', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('da los bytes libres y dice cuántos hacen falta', async () => {
    const free = vi.fn(async () => ({ bytes: 5 * MB }));
    expect(await createFreeSpace({ free })()).toBe(5 * MB);
    expect(free).toHaveBeenCalledWith({ need: MIN_FREE_BYTES });
  });

  it.each([
    ['falla', async () => Promise.reject(new Error('no'))],
    ['falla al llamarlo', () => { throw new Error('no está'); }],
    ['contesta otra cosa', async () => ({}) as { bytes: number }],
    ['contesta un texto', async () => ({ bytes: '5' }) as unknown as { bytes: number }],
  ])('si %s, no se sabe', async (_name, free) => {
    expect(await createFreeSpace({ free: free as FreeSpaceLike['free'] })()).toBeNull();
  });

  it('si no contesta, no se espera más de segundo y medio; la siguiente vez, casi nada', async () => {
    const ask = createFreeSpace({ free: () => new Promise(() => {}) });
    let answer: number | null | undefined;
    void ask().then((value) => (answer = value));
    await vi.advanceTimersByTimeAsync(1499);
    expect(answer).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1);
    expect(answer).toBeNull();
    answer = undefined;
    void ask().then((value) => (answer = value));
    await vi.advanceTimersByTimeAsync(300);
    expect(answer).toBeNull();
  });
});

function setup(first: number | null) {
  const events = new EventBus<GameEvents>();
  const log: string[] = [];
  for (const name of ['space-full', 'space-retry', 'space-freed'] as const) events.on(name, () => log.push(name));
  const world = { free: first, title: true, shown: 0, closed: 0, asked: 0 };
  const guard = new SpaceGuard({
    free: async () => (world.asked++, world.free),
    events,
    onTitle: () => world.title,
    show: () => void world.shown++,
    close: () => void world.closed++,
  });
  return { guard, world, log };
}

describe('SpaceGuard', () => {
  it('con sitio se juega y no sale nada', async () => {
    const t = setup(500 * MB);
    expect(await t.guard.check()).toBe(true);
    expect(t.world.shown).toBe(0);
    expect(t.log).toEqual([]);
  });

  it('sin sitio no se juega: sale la pantalla, una sola vez aunque se vuelva a mirar', async () => {
    const t = setup(MB);
    expect(await t.guard.check()).toBe(false);
    expect(await t.guard.check()).toBe(false);
    expect(t.world.shown).toBe(1);
    expect(t.log).toEqual(['space-full']);
  });

  it('si no se sabe, se juega', async () => {
    const t = setup(null);
    expect(await t.guard.check()).toBe(true);
    expect(t.world.shown).toBe(0);
  });

  it('bloqueado, si el móvil deja de contestar se quita y se juega: nunca se bloquea por no saber', async () => {
    const t = setup(MB);
    await t.guard.check();
    t.world.free = null;
    expect(await t.guard.retry()).toBe(true);
    expect(t.world.closed).toBe(1);
    // No se cuenta como «ya hay sitio»: no se sabe.
    expect(t.log).toEqual(['space-full', 'space-retry']);
  });

  it('«mirar otra vez» sin haber borrado nada: sigue la pantalla', async () => {
    const t = setup(MB);
    await t.guard.check();
    expect(await t.guard.retry()).toBe(false);
    expect(t.world.closed).toBe(0);
    expect(t.log).toEqual(['space-full', 'space-retry']);
  });

  it('«mirar otra vez» con sitio: se quita y se puede jugar', async () => {
    const t = setup(MB);
    await t.guard.check();
    t.world.free = 200 * MB;
    expect(await t.guard.retry()).toBe(true);
    expect(t.world.closed).toBe(1);
    expect(t.log).toEqual(['space-full', 'space-retry', 'space-freed']);
    expect(await t.guard.check()).toBe(true);
  });

  it('al volver al juego se mira solo: si ya hay sitio, se quita', async () => {
    const t = setup(MB);
    await t.guard.check();
    t.world.free = 200 * MB;
    await t.guard.back();
    expect(t.world.closed).toBe(1);
    expect(t.log).toEqual(['space-full', 'space-freed']);
  });

  it('al volver a la portada con el móvil recién llenado, sale', async () => {
    const t = setup(200 * MB);
    await t.guard.check();
    t.world.free = 0;
    await t.guard.back();
    expect(t.world.shown).toBe(1);
  });

  it('en mitad de la partida no se mira ni sale', async () => {
    const t = setup(0);
    t.world.title = false;
    await t.guard.back();
    expect(t.world.asked).toBe(0);
    expect(t.world.shown).toBe(0);
  });

  it('si la portada se cierra mientras contesta, la pantalla no sale encima del parque', async () => {
    const t = setup(0);
    const answer = t.guard.check();
    t.world.title = false;
    expect(await answer).toBe(true);
    expect(t.world.shown).toBe(0);
    expect(t.log).toEqual([]);
  });

  it('dos preguntas a la vez son una', async () => {
    const t = setup(0);
    await Promise.all([t.guard.check(), t.guard.check()]);
    expect(t.world.asked).toBe(1);
    expect(t.world.shown).toBe(1);
  });

  it('se llena, se libera y se vuelve a llenar: sale otra vez', async () => {
    const t = setup(0);
    await t.guard.check();
    t.world.free = 200 * MB;
    await t.guard.retry();
    t.world.free = 0;
    expect(await t.guard.check()).toBe(false);
    expect(t.world.shown).toBe(2);
  });
});

describe('textos del móvil sin sitio', () => {
  it.each(LANGUAGES)('%s: título corto y un texto que cabe en tres líneas', (lang) => {
    expect(Array.from(STRINGS[lang]['space.title']).length).toBeLessThanOrEqual(34);
    expect(Array.from(STRINGS[lang]['space.text']).length).toBeLessThanOrEqual(190);
  });

  it('ningún idioma lleva el texto de otro', () => {
    for (const key of ['space.title', 'space.text'] as const) {
      // El portugués de Brasil y el de Portugal pueden coincidir en el título.
      const texts = LANGUAGES.filter((lang) => lang !== 'pt-PT').map((lang) => STRINGS[lang][key]);
      expect(new Set(texts).size).toBe(texts.length);
    }
  });
});
