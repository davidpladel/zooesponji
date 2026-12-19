import { describe, expect, it } from 'vitest';
import { callDolphin, createTank, dropToy, nearestDolphin, stepTank, toysBackToTray, type TankEvent, type TankState } from '../../src/core/tank';

/** Azar fijo: siempre lo mismo, para que las pruebas no cambien. */
const fixed = (v = 0.5) => () => v;
const W = 800;
const H = 400;

/** Avanza la pecera `ms` en pasos de 50 y junta los eventos. */
function run(state: TankState, ms: number, rand = fixed()): { state: TankState; events: TankEvent[] } {
  const events: TankEvent[] = [];
  let s = state;
  for (let t = 0; t < ms; t += 50) {
    const r = stepTank(s, 50, rand);
    s = r.state;
    events.push(...r.events);
  }
  return { state: s, events };
}

const inside = (s: TankState) =>
  s.dolphins.every((d) => d.x >= 0 && d.x <= s.width && d.y >= 0 && d.y <= s.height);

describe('createTank', () => {
  it('pone un delfín dentro del agua', () => {
    const s = createTank(['burbuja'], W, H, fixed());
    expect(s.dolphins).toHaveLength(1);
    const d = s.dolphins[0]!;
    expect(d.id).toBe('burbuja');
    expect(d.y).toBeGreaterThan(s.surfaceY);
    expect(d.y).toBeLessThan(H);
    expect(d.state).toBe('nada');
  });
});

describe('dropToy', () => {
  it('el pescado por encima de la superficie no se acepta; en el agua sí, y el delfín más cercano va a por él', () => {
    const s = createTank(['burbuja'], W, H, fixed());
    expect(dropToy(s, 'pescado', 100, s.surfaceY - 10).accepted).toBe(false);
    expect(dropToy(s, 'pescado', -5, 200).accepted).toBe(false);
    const r = dropToy(s, 'pescado', 100, 300);
    expect(r.accepted).toBe(true);
    expect(r.state.dolphins[0]).toMatchObject({ state: 'va', target: 'pescado' });
    expect(r.state.toys.map((t) => t.toy)).toEqual(['pescado']);
  });

  it('un juguete del mismo tipo que ya está en el agua no se acepta', () => {
    const s = dropToy(createTank(['burbuja'], W, H, fixed()), 'pelota', 100, 300).state;
    expect(dropToy(s, 'pelota', 600, 300).accepted).toBe(false);
    expect(dropToy(s, 'pescado', 600, 300).accepted).toBe(true);
  });

  it('con 4 delfines solo uno va a por cada juguete; los demás siguen nadando', () => {
    const s = createTank(['burbuja', 'ola', 'perla', 'salpicon'], W, H, fixed());
    const r = dropToy(s, 'pescado', 100, 300);
    expect(r.state.dolphins.filter((d) => d.target === 'pescado')).toHaveLength(1);
    expect(r.state.dolphins.filter((d) => d.state === 'nada')).toHaveLength(3);
    const near = nearestDolphin(s, 100, 300);
    expect(r.state.dolphins.find((d) => d.target === 'pescado')!.id).toBe(near);
  });

  it('sin delfines no se acepta nada', () => {
    expect(dropToy(createTank([], W, H, fixed()), 'pescado', 100, 300).accepted).toBe(false);
  });
});

describe('stepTank', () => {
  it('el pescado: el delfín lo atrapa (evento come) y el pescado desaparece', () => {
    const s = dropToy(createTank(['burbuja'], W, H, fixed()), 'pescado', 100, 300).state;
    const r = run(s, 6000);
    expect(r.events).toContainEqual({ kind: 'come', dolphinId: 'burbuja' });
    expect(r.events.filter((e) => e.kind === 'come')).toHaveLength(1);
    expect(r.state.toys).toEqual([]);
    expect(r.state.dolphins[0]!.state).toBe('nada');
  });

  it('la pelota: el delfín la lanza por encima de la superficie y después vuelve a la bandeja', () => {
    let s = dropToy(createTank(['burbuja'], W, H, fixed()), 'pelota', 650, 320).state;
    let thrown = false;
    const events: TankEvent[] = [];
    for (let t = 0; t < 8000; t += 50) {
      const r = stepTank(s, 50, fixed());
      s = r.state;
      events.push(...r.events);
      const ball = s.toys.find((x) => x.toy === 'pelota');
      if (ball && ball.y < s.surfaceY) thrown = true;
    }
    expect(events).toContainEqual({ kind: 'pelota', dolphinId: 'burbuja' });
    expect(thrown).toBe(true);
    expect(s.toys).toEqual([]);
  });

  it('el aro flota sobre el agua y un delfín salta por él; luego vuelve a la bandeja', () => {
    const dropped = dropToy(createTank(['burbuja'], W, H, fixed()), 'aro', 200, 300).state;
    expect(dropped.toys[0]!.y).toBeLessThanOrEqual(dropped.surfaceY);
    const r = run(dropped, 8000);
    expect(r.events).toContainEqual({ kind: 'aro', dolphinId: 'burbuja' });
    expect(r.state.toys).toEqual([]);
  });

  it('dos juguetes a la vez: cada uno lo atiende un delfín y ninguno se queda bloqueado', () => {
    let s = createTank(['burbuja', 'ola'], W, H, fixed());
    s = dropToy(s, 'pescado', 100, 300).state;
    s = dropToy(s, 'pelota', 700, 300).state;
    const r = run(s, 10000);
    expect(r.events.map((e) => e.kind)).toEqual(expect.arrayContaining(['come', 'pelota']));
    expect(r.state.toys).toEqual([]);
    expect(r.state.dolphins.every((d) => d.state === 'nada' || d.state === 'salta')).toBe(true);
  });

  it('con un solo delfín y dos juguetes, el segundo espera y también lo recoge', () => {
    let s = createTank(['burbuja'], W, H, fixed());
    s = dropToy(s, 'pescado', 100, 300).state;
    s = dropToy(s, 'aro', 700, 300).state;
    const r = run(s, 15000);
    expect(r.events.map((e) => e.kind)).toEqual(expect.arrayContaining(['come', 'aro']));
    expect(r.state.toys).toEqual([]);
  });

  it('sin juguetes, de vez en cuando un delfín salta solo, y nunca dos a la vez', () => {
    let s = createTank(['burbuja', 'ola', 'perla', 'salpicon'], W, H, fixed());
    let jumps = 0;
    for (let t = 0; t < 60000; t += 50) {
      const r = stepTank(s, 50, fixed(0.001));
      s = r.state;
      jumps += r.events.filter((e) => e.kind === 'salta').length;
      expect(s.dolphins.filter((d) => d.state === 'salta').length).toBeLessThanOrEqual(1);
    }
    expect(jumps).toBeGreaterThan(0);
  });

  it('ningún delfín sale de los bordes, ni con un paso enorme (vuelta de segundo plano)', () => {
    let s = createTank(['burbuja', 'ola', 'perla', 'salpicon'], W, H, fixed(0.9));
    s = dropToy(s, 'pelota', 790, 395).state;
    for (const dt of [50, 600_000, 50, 1e9, 16]) {
      s = stepTank(s, dt, fixed(0.9)).state;
      expect(inside(s)).toBe(true);
    }
    expect(inside(run(s, 20000, fixed(0.2)).state)).toBe(true);
  });
});

describe('callDolphin', () => {
  it('tocar el agua acerca al delfín más cercano al dedo', () => {
    const s = createTank(['burbuja'], W, H, fixed());
    const target = { x: 100, y: 350 };
    const before = Math.hypot(s.dolphins[0]!.x - target.x, s.dolphins[0]!.y - target.y);
    const r = run(callDolphin(s, target.x, target.y), 600);
    const after = Math.hypot(r.state.dolphins[0]!.x - target.x, r.state.dolphins[0]!.y - target.y);
    expect(after).toBeLessThan(before);
  });
});

describe('pescado encima de un delfín (revisión de David, 2026-12-19)', () => {
  for (const toy of ['pescado', 'pelota'] as const) {
    it(`${toy}: soltado justo encima, se usa en el primer paso y se puede dar otro`, () => {
      const s0 = createTank(['burbuja'], W, H, fixed());
      const d = s0.dolphins[0]!;
      let s = dropToy(s0, toy, d.x, d.y).state;
      // En el primer paso ya lo alcanza: la escena nunca llega a pintarlo en el agua.
      const first = stepTank(s, 16, fixed());
      expect(first.events.length).toBe(1);
      s = run(first.state, 4000).state;
      expect(s.toys.map((t) => t.toy)).not.toContain(toy);
      expect(dropToy(s, toy, 400, 300).accepted).toBe(true);
    });
  }

  it('toysBackToTray: lo que salió de la bandeja y ya no está en el agua vuelve, aunque nunca se pintara en el agua', () => {
    const s0 = createTank(['burbuja'], W, H, fixed());
    const d = s0.dolphins[0]!;
    const dropped = dropToy(s0, 'pescado', d.x, d.y).state;
    expect(toysBackToTray(new Set(['pescado']), dropped)).toEqual([]);
    const eaten = stepTank(dropped, 16, fixed()).state;
    expect(toysBackToTray(new Set(['pescado']), eaten)).toEqual(['pescado']);
    expect(toysBackToTray(new Set(), eaten)).toEqual([]);
  });
});
