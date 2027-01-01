import { describe, expect, it } from 'vitest';
import { nextPose, noseShift, startPose, type PoseMemory } from '../../src/core/dolphinPose';
import { EAT_MS, JUMP_MS, PUSH_MS, type Dolphin } from '../../src/core/tank';

const dolphin = (over: Partial<Dolphin> = {}): Dolphin => ({ id: 'd', x: 100, y: 100, vx: -60, vy: 0, state: 'nada', target: null, goal: null, ...over });
/** Pasa `ms` de 15 en 15 y devuelve los dibujos por los que pasa, sin repetir. */
function run(m: PoseMemory, d: Dolphin, ms: number, distance?: number) {
  const seen: string[] = [];
  let last = nextPose(m, d, 0, distance);
  for (let t = 0; t < ms; t += 15) {
    last = nextPose(last.memory, d, 15, distance);
    const now = `${last.pose.frame}${last.pose.flip ? '*' : ''}`;
    if (seen.at(-1) !== now) seen.push(now);
  }
  return { ...last, seen };
}

describe('qué dibujo le toca al delfín', () => {
  it('nada con sus ocho dibujos, mirando a la izquierda sin darle la vuelta', () => {
    const { seen } = run(startPose(dolphin()), dolphin(), 1000);
    expect(new Set(seen)).toEqual(new Set([0, 1, 2, 3, 4, 5, 6, 7].map((i) => `nada${i}`)));
  });

  it('a la derecha, del revés', () => {
    const d = dolphin({ vx: 60 });
    expect(nextPose(startPose(d), d, 15).pose.flip).toBe(true);
  });

  it.each([[-1, ['gira0', 'gira1', 'gira2', 'mira0', 'gira2*', 'gira1*', 'gira0*']], [1, ['gira0*', 'gira1*', 'gira2*', 'mira0*', 'gira2', 'gira1', 'gira0']]])('se da la vuelta pasando de frente (desde %i)', (from, steps) => {
    const { seen, pose } = run(startPose(dolphin({ vx: from * 60 })), dolphin({ vx: -from * 60 }), 500);
    expect(seen.slice(0, 7)).toEqual(steps);
    expect(pose.frame).toMatch(/^nada/);
    expect(pose.flip).toBe(from < 0);
  });

  it('subiendo casi recto no se da la vuelta', () => {
    expect(run(startPose(dolphin()), dolphin({ vx: 3 }), 300).pose.flip).toBe(false);
  });

  it('al llegar a donde lo llamó el dedo mira al niño, y luego sigue nadando', () => {
    const called = nextPose(startPose(dolphin()), dolphin({ goal: { x: 50, y: 50 } }), 15).memory;
    const { seen, pose } = run(called, dolphin(), 1000);
    expect(seen.slice(0, 3)).toEqual(['mira0', 'mira1', 'mira0']);
    expect(pose.frame).toMatch(/^nada/);
  });

  it('si mientras mira se va a por un juguete, deja de mirar', () => {
    const called = nextPose(startPose(dolphin()), dolphin({ goal: { x: 50, y: 50 } }), 15).memory;
    const looking = nextPose(called, dolphin(), 15).memory;
    expect(nextPose(looking, dolphin({ state: 'va', target: 'pelota' }), 15).pose.frame).toMatch(/^nada/);
  });

  it.each([['salta', 6, JUMP_MS], ['come', 4, EAT_MS], ['empuja', 4, PUSH_MS]] as const)('%s va por lo que le queda, no por el reloj', (state, count, total) => {
    const at = (left: number) => nextPose(startPose(dolphin()), dolphin({ state, timer: left }), 15).pose.frame;
    expect(at(total)).toBe(`${state}0`);
    expect(at(1)).toBe(`${state}${count - 1}`);
    expect(at(total / 2 - 1)).toBe(`${state}${count / 2}`);
  });

  it('se inclina hacia arriba al salir y hacia abajo al caer, más por el aro, y a cada lado el suyo', () => {
    const up = (over: Partial<Dolphin>) => run(startPose(dolphin(over)), dolphin({ state: 'salta', timer: JUMP_MS, ...over }), 900).pose.angle;
    expect(up({})).toBeCloseTo(45, 0);
    expect(up({ target: 'aro' })).toBeCloseTo(62, 0);
    expect(up({ vx: 60 })).toBeCloseTo(-45, 0);
    expect(up({ timer: 0 })).toBeCloseTo(-45, 0);
  });

  it('el morro va al pescado al acercarse y vuelve a su sitio; con el aro, no', () => {
    const go = dolphin({ state: 'va', target: 'pescado' });
    expect(run(startPose(go), go, 600, 3).pose.nose).toBe(0);
    expect(run(startPose(go), go, 600, 0.1).pose.nose).toBeGreaterThan(0.95);
    expect(run({ ...startPose(go), nose: 1 }, dolphin(), 900).pose.nose).toBeLessThan(0.05);
    expect(run(startPose(go), { ...go, target: 'aro' }, 600, 0.1).pose.nose).toBe(0);
  });

  it('el dibujo se corre hacia atrás lo justo, a los dos lados', () => {
    expect(noseShift([20, 90], 240, 160, 0.5, { flip: false, nose: 1 })).toEqual({ x: 50, y: -5 });
    expect(noseShift([20, 90], 240, 160, 0.5, { flip: true, nose: 1 })).toEqual({ x: -50, y: -5 });
  });
});
