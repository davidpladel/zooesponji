import { describe, expect, it } from 'vitest';
import { GESTURES, LION_FRAMES, LionLife, LionMeal, REACTIONS, smoothOnce } from '../../src/core/leon3d';
import { parseManifest } from '../../src/art/manifest';
import { ANIMAL_IDS } from '../../src/data/animals';

/** Azar repetible. */
const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const run = (ms: number, step: (delta: number) => { name: string }): string[] => Array.from({ length: Math.ceil(ms / 16) }, () => step(16).name);

describe('león en 3D: en el recinto', () => {
  it('anda hacia donde va, con los 8 pasos; a la derecha, el perfil del revés', () => {
    const life = new LionLife(seeded(7));
    expect(new Set(run(700, (d) => life.update(d, true, 'left')))).toEqual(new Set([0, 1, 2, 3, 4, 5, 6, 7].map((i) => `anda-lado${i}`)));
    expect(life.update(16, true, 'left').flip).toBe(false);
    expect(life.update(16, true, 'right')).toMatchObject({ flip: true });
    expect(life.update(16, true, 'down').name).toMatch(/^anda-abajo/);
    expect(life.update(16, true, 'up').name).toMatch(/^anda-arriba/);
  });

  it('en diagonal, de medio lado; hacia la derecha, el mismo dibujo del revés, y al pararse también', () => {
    const life = new LionLife(seeded(7));
    expect(new Set(run(900, (d) => life.update(d, true, 'down-left')))).toEqual(new Set([0, 1, 2, 3, 4, 5, 6, 7].map((i) => `anda-bajando${i}`)));
    expect(life.update(16, true, 'down-left').flip).toBe(false);
    expect(life.update(16, true, 'down-right')).toMatchObject({ flip: true, name: expect.stringMatching(/^anda-bajando/) });
    expect(life.update(16, true, 'up-left')).toMatchObject({ flip: false, name: expect.stringMatching(/^anda-subiendo/) });
    expect(life.update(16, true, 'up-right')).toMatchObject({ flip: true, name: expect.stringMatching(/^anda-subiendo/) });
    expect(life.update(16, false, 'up-right')).toMatchObject({ flip: true, name: expect.stringMatching(/^pie-subiendo/) });
  });

  it('al pararse se queda de pie un momento y luego se sienta', () => {
    const life = new LionLife(seeded(7));
    life.update(16, true, 'right');
    expect(life.update(16, false, 'right')).toMatchObject({ flip: true, name: expect.stringMatching(/^pie-lado/) });
    run(500, (d) => life.update(d, false, 'right'));
    expect(life.update(16, false, 'right')).toMatchObject({ flip: false, name: expect.stringMatching(/^quieto/) });
  });

  it('quieto un rato, hace todos los gestos: parpadea, guiña, se acaricia y se rasca', () => {
    const life = new LionLife(seeded(7));
    const seen = new Set(run(40_000, (d) => life.update(d, false, 'down')));
    for (const steps of Object.values(GESTURES)) for (const [name] of steps) expect(seen).toContain(name);
  });

  it('si echa a andar en mitad de un gesto, anda sin esperar', () => {
    const life = new LionLife(seeded(7));
    run(1600, (d) => life.update(d, false, 'down'));
    expect(life.update(16, true, 'down').name).toMatch(/^anda-/);
  });
});

describe('león en 3D: comiendo', () => {
  it('sigue la comida con la mirada y abre la boca cuando está cerca', () => {
    const meal = new LionMeal(seeded(7));
    meal.look({ side: -1, near: false });
    expect(meal.update(16).name).toBe('mira-izq');
    meal.look({ side: 1, near: false });
    expect(meal.update(16).name).toBe('mira-der');
    meal.look({ side: 0, near: true });
    expect(meal.update(16).name).toBe('abre-cen');
    meal.look(null);
    expect(meal.update(16).name).toMatch(/^quieto/);
  });

  it.each([
    ['come', ['mastica0', 'relame2', 'feliz2'], ['asco0']],
    ['especial', ['mastica0', 'feliz2', 'relame0'], ['asco0']],
    ['rechaza', ['asco0', 'asco2'], ['mastica0', 'feliz0', 'relame0']],
  ] as const)('%s: su cara, y después vuelve a esperar', (reaction, yes, no) => {
    const meal = new LionMeal(seeded(7));
    meal.react(reaction);
    const seen = run(REACTIONS[reaction].reduce((sum, [, ms]) => sum + ms, 0), (d) => meal.update(d));
    for (const name of yes) expect(seen).toContain(name);
    for (const name of no) expect(seen).not.toContain(name);
    expect(meal.update(16).name).toMatch(/^quieto/);
  });

  it('esperando la comida también hace gestos', () => {
    const meal = new LionMeal(seeded(3));
    expect(run(30_000, (d) => meal.update(d)).some((n) => n.startsWith('rasca'))).toBe(true);
  });
});

describe('león en 3D: las hojas', () => {
  it('todo dibujo que se pide está en su hoja', () => {
    for (const steps of Object.values(GESTURES)) for (const [name] of steps) for (const sheet of Object.values(LION_FRAMES)) expect(sheet).toContain(name);
    for (const steps of Object.values(REACTIONS)) for (const [name] of steps) expect(LION_FRAMES.comida).toContain(name);
  });

  it('opcionales en el manifiesto (sin ellas, el león de siempre) y, si están, bien formadas', () => {
    const sheet = { file: 'x.png', frameWidth: 16, frameHeight: 16 };
    const image = { file: 'd.png', width: 16, height: 16 };
    const base = { version: 1, terrain: { file: 't.png', columns: 85 }, keeper: sheet, shopkeeper: sheet, visitors: [sheet], animals: Object.fromEntries(ANIMAL_IDS.map((id) => [id, sheet])), decor: { shop: image, fountain: image, tree: image, bush: image } };
    expect(parseManifest(base)?.dibujos3d).toEqual({});
    expect(parseManifest({ ...base, dibujos3d: { 'leon-paseo': { ...sheet, frames: ['quieto0'] } } })?.dibujos3d['leon-paseo']?.frames).toEqual(['quieto0']);
    expect(parseManifest({ ...base, dibujos3d: { 'leon-paseo': sheet } })).toBeNull();
  });
});

describe('el suavizado de las hojas', () => {
  it('se pide una sola vez por hoja, aunque tenga cien dibujos: cada vez congela el juego en las gráficas flojas', () => {
    const LINEAR = 0;
    const NEAREST = 1;
    let asked = 0;
    const sheet = { source: [{ scaleMode: NEAREST }], setFilter: (mode: number) => { asked++; sheet.source[0]!.scaleMode = mode; } };
    for (let i = 0; i < 100; i++) smoothOnce(sheet, LINEAR);
    expect(asked).toBe(1);
    expect(sheet.source[0]!.scaleMode).toBe(LINEAR);
  });
});
