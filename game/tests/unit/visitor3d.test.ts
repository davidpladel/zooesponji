import { describe, expect, it } from 'vitest';
import type { Facing8 } from '../../src/core/facing';
import { HAND, HAND_FRAMES, strideOf, VISITOR_FRAMES, visitorFrameFor, visitorFramesFor, VisitorLife, type VisitorNow } from '../../src/core/visitor3d';
import { PARTIES, partiesFor, STAFF, VISITORS_MAX } from '../../src/data/visitors3d';

const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const still: VisitorNow = { walking: false, facing: 'down', px: 0, pose: 'libre' };
const run = (life: VisitorLife, ms: number, now: VisitorNow): string[] => Array.from({ length: Math.ceil(ms / 16) }, () => life.update(16, now).name);
const kinds = (names: string[]): string[] => names.map((n) => n.replace(/\d$/, '')).filter((n, i, all) => n !== all[i - 1]);

describe('fichas', () => {
  const people = PARTIES.flatMap((p) => p.rows.flat());
  it('son 33 y dos cuidadores, sin repetir', () => {
    expect(people).toHaveLength(33);
    expect(new Set([...people, ...STAFF].map((p) => p.who)).size).toBe(35);
  });
  it.each([[33, 33, 7], [30, 30, 7], [29, 29, 6], [28, 28, 6], [26, 26, 6], [17, 17, 6], [15, 15, 5], [14, 14, 5]])('con tope %i salen %i, y ningún grupo se parte', (max, total, groups) => {
    const out = partiesFor(max);
    expect(out.flatMap((p) => p.rows.flat())).toHaveLength(total);
    for (const p of out) expect(PARTIES).toContain(p);
    expect(out.filter((p) => p.rows.flat().length > 1)).toHaveLength(groups);
    expect(out[0]!.rows.flat()).toHaveLength(1);
  });
  it('solo el de la silla y el del bastón no montan', () => {
    expect(people.filter((p) => p.rides === false).map((p) => p.who).sort()).toEqual(['iker', 'wen']);
  });
  it('se dan la mano dos adultos, o los dos niños que van juntos; nunca un adulto y un niño', () => {
    for (const p of PARTIES) {
      if (p.couple === undefined) continue;
      const kids = p.rows[p.couple]!.map((c) => c.child ?? false);
      expect(kids).toEqual(p.rows.flat().some((c) => c.who === 'duo3-nino' || c.who === 'hermanos-nina') ? [true, true] : [false, false]);
    }
    expect(VISITORS_MAX).toBe(33);
  });
  it('los dos niños que van juntos: primero el más bajo, los dos montan y se sientan', () => {
    const pair = PARTIES.find((p) => p.rows.flat().some((c) => c.who === 'duo3-nino'))!;
    expect(pair.rows).toEqual([[{ who: 'duo3-nino', height: 23, child: true }, { who: 'duo3-nina', height: 29, child: true }]]);
  });
  it('los hermanos van juntos y los tres adultos nuevos pasean por separado', () => {
    const pair = PARTIES.find((p) => p.rows[0]![0]!.who === 'hermanos-nina');
    expect(pair).toMatchObject({ rows: [[{ who: 'hermanos-nina', height: 23, child: true }, { who: 'hermanos-nino', height: 30, child: true }]], couple: 0 });
    for (const who of ['mayor-amarillo', 'chica-mono', 'joven-blanco']) {
      expect(PARTIES.find((p) => p.rows[0]![0]!.who === who)?.rows).toEqual([[expect.objectContaining({ who })]]);
    }
    expect(people.find((c) => c.who === 'joven-blanco')?.height).toBe(Math.max(...people.map((c) => c.height)));
  });
});

describe('qué dibujo toca', () => {
  it.each(['mayor-amarillo', 'joven-blanco'])('conserva los accesorios de %s al girar, sentarse y montar', (who) => {
    for (const name of ['anda-lado0', 'anda-bajando3', 'pie-subiendo0', 'senala1', 'acaricia0', 'sienta-lado1']) {
      expect(visitorFrameFor(who, { name, flip: true })).toEqual({ name: `${name}-derecha`, flip: false });
      expect(visitorFramesFor(who)).toContain(`${name}-derecha`);
      expect(visitorFrameFor(who, { name, flip: false })).toEqual({ name, flip: false });
    }
    expect(visitorFrameFor('chica-mono', { name: 'anda-lado0', flip: true })).toEqual({ name: 'anda-lado0', flip: true });
  });
  it.each([
    ['down', 'abajo', false], ['up', 'arriba', false], ['left', 'lado', false], ['right', 'lado', true],
    ['down-left', 'bajando', false], ['down-right', 'bajando', true], ['up-left', 'subiendo', false], ['up-right', 'subiendo', true],
  ] as const)('anda hacia %s con su vista y sus seis pasos', (facing: Facing8, view, flip) => {
    const life = new VisitorLife(37, false, seeded(3));
    const now = { ...still, walking: true, facing, px: 0.45 };
    expect(new Set(run(life, 800, now))).toEqual(new Set([0, 1, 2, 3, 4, 5].map((i) => `anda-${view}${i}`)));
    expect(life.update(16, now).flip).toBe(flip);
  });
  it('el paso va con lo que anda, no con el reloj', () => {
    const life = new VisitorLife(37, false, seeded(3));
    expect(new Set(run(life, 2000, { ...still, walking: true, px: 0 })).size).toBe(1);
    const steps = Array.from({ length: 6 }, () => life.update(16, { ...still, walking: true, px: strideOf(37) / 6 }).name);
    expect(new Set(steps).size).toBe(6);
  });
  it('las ruedas de la silla van hacia delante, también a la derecha, y paradas no giran', () => {
    const life = new VisitorLife(26, true, seeded(3));
    for (const facing of ['left', 'right'] as const) {
      const at = Array.from({ length: 13 }, () => Number(life.update(16, { ...still, walking: true, facing, px: strideOf(26, true) / 6 + 1e-6 }).name.slice(-1)));
      for (let i = 1; i < at.length; i++) expect(at[i]).toBe((at[i - 1]! + 1) % 6);
    }
    expect(new Set(run(life, 600, { ...still, facing: 'right' }))).toEqual(new Set(['pie-lado0']));
  });
  it('al pararse mira un momento hacia donde iba, se vuelve y parpadea', () => {
    const life = new VisitorLife(37, false, () => 0.99);
    life.update(16, { ...still, walking: true, facing: 'up', px: 1 });
    expect(life.update(16, { ...still, facing: 'up' }).name).toBe('pie-arriba0');
    const names = run(life, 6000, { ...still, facing: 'up' });
    expect(kinds(names)).toEqual(expect.arrayContaining(['pie-abajo', 'parpadea']));
    expect(names.at(-1)).not.toMatch(/arriba/);
  });
  it('ante una jaula señala hacia ella y luego ríe; quien acompaña, solo ríe', () => {
    const life = new VisitorLife(37, false, seeded(3));
    const seen = Array.from({ length: 400 }, () => life.update(16, { ...still, facing: 'up', pose: 'mira', cue: 'senala', aim: true }));
    expect(kinds(seen.map((f) => f.name)).filter((n) => !n.startsWith('pie'))).toEqual(['senala', 'rie']);
    expect(seen.filter((f) => f.name.startsWith('senala')).every((f) => f.flip)).toBe(true);
    expect(seen.filter((f) => f.name.startsWith('rie')).some((f) => f.flip)).toBe(false);
    expect(seen.at(-1)!.name).toBe('pie-arriba0');
    expect(kinds(run(new VisitorLife(37, false, seeded(3)), 6000, { ...still, facing: 'up', pose: 'mira', cue: 'rie' }))).toEqual(['pie-arriba', 'rie', 'pie-arriba']);
  });
  it('acaricia hacia el animal y ríe', () => {
    const names = run(new VisitorLife(37, false, seeded(3)), 6000, { ...still, facing: 'left', pose: 'acaricia' });
    expect(kinds(names).slice(0, 4)).toEqual(['pie-lado', 'acaricia', 'rie', 'pie-lado']);
  });
  it('saluda a la cuidadora que pasa, una vez por minuto', () => {
    const life = new VisitorLife(37, false, () => 0.99);
    const near = { ...still, keeperNear: true };
    expect(kinds(run(life, 25_000, near)).filter((n) => n === 'saluda')).toHaveLength(1);
    run(life, 40_000, still);
    expect(kinds(run(life, 5000, near)).filter((n) => n === 'saluda')).toHaveLength(1);
  });
  it('echa a andar a mitad de un gesto: lo deja al instante', () => {
    const life = new VisitorLife(37, false, seeded(3));
    run(life, 900, { ...still, pose: 'mira' });
    expect(life.update(16, { ...still, pose: 'mira' }).name).toMatch(/^senala/);
    expect(life.update(16, { ...still, walking: true, px: 1 }).name).toMatch(/^anda-/);
    expect(life.update(16, still).name).toBe('pie-abajo0');
  });
  it('su gesto propio, cada 15 a 30 s y solo si le dejan', () => {
    expect(run(new VisitorLife(37, false, seeded(5)), 14_000, still).some((n) => n.startsWith('propio'))).toBe(false);
    expect(run(new VisitorLife(37, false, seeded(5)), 31_000, still).some((n) => n.startsWith('propio'))).toBe(true);
    expect(run(new VisitorLife(37, false, seeded(5), () => false), 60_000, still).some((n) => n.startsWith('propio'))).toBe(false);
  });
  it('en el tutorial solo anda y se para', () => {
    const life = new VisitorLife(37, false, seeded(3));
    for (const pose of ['libre', 'mira', 'acaricia'] as const) for (const n of run(life, 40_000, { ...still, pose, keeperNear: true, calm: true })) expect(n).toMatch(/^(pie-|parpadea)/);
  });
  it.each([['down', /^sienta-abajo/], ['left', /^sienta-lado/], ['right', /^sienta-lado/], ['up', /^sienta-arriba0$/]] as const)('sentado mirando a %s', (facing, name) => {
    const life = new VisitorLife(37, false, seeded(3));
    for (const n of run(life, 8000, { ...still, facing, pose: 'sentado', keeperNear: true })) expect(n).toMatch(name);
    expect(life.update(16, { ...still, facing, pose: 'sentado' }).flip).toBe(facing === 'right');
  });
  it('de la mano, con los dibujos de la otra hoja y el paso de los dos', () => {
    const life = new VisitorLife(37, false, seeded(3));
    const f = life.update(16, { ...still, walking: true, facing: 'right', px: 1, hand: 4 });
    expect(f).toEqual({ name: `${HAND}anda-lado4`, flip: true });
    expect(HAND_FRAMES).toContain('anda-lado4');
  });
  it('todo lo que se pide está en su hoja', () => {
    const life = new VisitorLife(37, false, seeded(9));
    const asked = new Set<string>();
    for (const pose of ['libre', 'mira', 'acaricia', 'sentado', 'espera'] as const) for (const facing of ['up', 'left', 'down'] as const) run(life, 40_000, { ...still, pose, facing, keeperNear: true }).forEach((n) => asked.add(n));
    for (const n of asked) expect(VISITOR_FRAMES).toContain(n);
    expect(new Set(VISITOR_FRAMES).size).toBe(54);
  });
});
