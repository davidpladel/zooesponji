import { describe, expect, it } from 'vitest';
import { ANTICS, KEEPER_FRAMES, KeeperLife } from '../../src/core/cuidadora3d';

const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const run = (ms: number, step: (delta: number) => { name: string }): string[] => Array.from({ length: Math.ceil(ms / 16) }, () => step(16).name);
const calmName = /^(quieta|parpadeo)/;

describe('cuidadora en 3D', () => {
  it('todo dibujo que se pide está en su hoja, y no hay repetidos', () => {
    for (const steps of Object.values(ANTICS)) for (const [name] of steps) expect(KEEPER_FRAMES).toContain(name);
    expect(new Set(KEEPER_FRAMES).size).toBe(KEEPER_FRAMES.length);
  });

  it('anda hacia donde va; a la derecha, el perfil del revés', () => {
    const life = new KeeperLife(seeded(7));
    expect(new Set(run(650, (d) => life.update(d, true, 'up'))).size).toBe(8);
    expect(life.update(16, true, 'right')).toMatchObject({ flip: true, name: expect.stringMatching(/^anda-lado/) });
    expect(life.update(16, true, 'left')).toMatchObject({ flip: false, name: expect.stringMatching(/^anda-lado/) });
  });

  it.each([
    ['down-left', 'bajando', false],
    ['down-right', 'bajando', true],
    ['up-left', 'subiendo', false],
    ['up-right', 'subiendo', true],
  ] as const)('en diagonal (%s) anda y se para con su vista, y a la derecha, del revés', (facing, view, flip) => {
    const life = new KeeperLife(seeded(7));
    const walked = new Set(run(650, (d) => life.update(d, true, facing)));
    expect([...walked].sort()).toEqual(Array.from({ length: 8 }, (_, i) => `anda-${view}${i}`));
    expect(life.update(16, true, facing).flip).toBe(flip);
    const stood = life.update(16, false, facing);
    expect(stood).toMatchObject({ flip, name: expect.stringMatching(new RegExp(`^pie-${view}`)) });
    expect(KEEPER_FRAMES).toEqual(expect.arrayContaining([...walked, stood.name]));
    // Luego se vuelve hacia el jugador, sin quedarse del revés.
    run(700, (d) => life.update(d, false, facing));
    expect(life.update(16, false, facing)).toMatchObject({ flip: false, name: expect.stringMatching(calmName) });
  });

  it('al pararse mira un momento hacia donde iba, se vuelve y parpadea antes de hacer nada', () => {
    const life = new KeeperLife(seeded(7));
    life.update(16, true, 'right');
    expect(life.update(16, false, 'right')).toMatchObject({ flip: true, name: expect.stringMatching(/^pie-lado/) });
    run(700, (d) => life.update(d, false, 'right'));
    const seen = run(2700, (d) => life.update(d, false, 'right'));
    expect(seen.every((n) => calmName.test(n))).toBe(true);
    expect(seen).toContain('parpadeo1');
  });

  it('si la saludan parada, lo devuelve enseguida; andando o con el tutorial, no', () => {
    const life = new KeeperLife(seeded(7));
    run(1000, (d) => life.update(d, false, 'down'));
    life.greet();
    expect(life.update(16, false, 'down').name).toMatch(/^saluda/);
    life.greet();
    expect(life.update(16, true, 'down').name).toMatch(/^anda-/);
    expect(life.update(16, false, 'down').name).not.toMatch(/^saluda/);
    life.greet();
    expect(life.update(16, false, 'down', true).name).not.toMatch(/^saluda/);
  });

  it('si nadie la toca, hace todas las travesuras', () => {
    const life = new KeeperLife(seeded(7));
    const seen = new Set(run(400_000, (d) => life.update(d, false, 'down')));
    for (const steps of Object.values(ANTICS)) for (const [name] of steps) expect(seen).toContain(name);
  });

  it('entre una travesura y otra descansa un buen rato (al menos 10 s)', () => {
    const life = new KeeperLife(seeded(7));
    const seen = run(200_000, (d) => life.update(d, false, 'down')).map((n) => calmName.test(n));
    const rests: number[] = [];
    let rest = 0;
    for (const calm of seen.slice(seen.indexOf(false))) {
      if (calm) rest += 16;
      else if (rest > 0) {
        rests.push(rest);
        rest = 0;
      }
    }
    expect(rests.length).toBeGreaterThan(4);
    expect(Math.min(...rests)).toBeGreaterThanOrEqual(9_900);
    expect(Math.max(...rests)).toBeLessThanOrEqual(20_100);
  });

  const untilAntic = (life: KeeperLife): void => {
    for (let i = 0; i < 2000; i++) if (!calmName.test(life.update(16, false, 'down').name)) return;
    throw new Error('No ha hecho ninguna travesura');
  };

  it('si el jugador la mueve en mitad de una, anda al momento', () => {
    const life = new KeeperLife(seeded(7));
    untilAntic(life);
    expect(life.update(16, true, 'left').name).toMatch(/^anda-/);
    expect(life.update(16, false, 'down').name).toMatch(calmName);
  });

  it('si el jugador toca la pantalla, la deja y vuelve a esperar', () => {
    const life = new KeeperLife(seeded(7));
    untilAntic(life);
    life.interrupt();
    expect(run(3400, (d) => life.update(d, false, 'down')).every((n) => calmName.test(n))).toBe(true);
  });

  it('durante el tutorial no hace travesuras', () => {
    const life = new KeeperLife(seeded(7));
    expect(run(30_000, (d) => life.update(d, false, 'down', true)).every((n) => calmName.test(n))).toBe(true);
  });
});
