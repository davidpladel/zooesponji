import { describe, expect, it } from 'vitest';
import { callDolphin, createTank, dolphinToCall, dropToy, nearestDolphin, stepTank, toysBackToTray, type TankEvent, type TankState } from '../../src/core/tank';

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

  it('qué delfín viene (para la estadística): el libre más cercano, o ninguno si todos van a por algo', () => {
    const s = createTank(['burbuja', 'ola'], W, H, fixed());
    const [a, b] = s.dolphins;
    const near = Math.hypot(a!.x - 100, a!.y - 350) < Math.hypot(b!.x - 100, b!.y - 350) ? a! : b!;
    expect(dolphinToCall(s, 100, 350)).toBe(near.id);
    const busy = dropToy(dropToy(s, 'pescado', a!.x, a!.y).state, 'pelota', b!.x, b!.y).state;
    expect(busy.dolphins.every((d) => d.state !== 'nada')).toBe(true);
    expect(dolphinToCall(busy, 100, 350)).toBeNull();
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

describe('los delfines no se tapan (revisión de David, 2026-12-19)', () => {
  /** Azar con semilla (mulberry32): siempre la misma partida, pero con saltos y vaivenes de verdad. */
  function seeded(seed: number): () => number {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const busy = (st: string) => st === 'salta' || st === 'come';

  for (const [w, h, dh] of [[568, 244, 51], [800, 280, 58], [1280, 620, 110]] as const) {
    for (const seed of [1, 7, 42]) {
      it(`4 delfines, 3000 pasos (${w}×${h}, semilla ${seed}): nunca dos a la vez a menos de su alto de separación`, () => {
        const rand = seeded(seed);
        let s = createTank(['burbuja', 'ola', 'perla', 'salpicon'], w, h, rand, dh);
        expect(s.dolphinW).toBeCloseTo(dh * 1.5);
        expect(s.minGapY).toBeCloseTo(dh * 0.6);
        let jumps = 0;
        for (let i = 0; i < 3000; i++) {
          // De vez en cuando el dedo llama a uno (los delfines se cruzan más).
          if (i % 400 === 200) s = callDolphin(s, rand() * w, s.surfaceY + rand() * (h - s.surfaceY));
          const r = stepTank(s, 33, rand);
          s = r.state;
          jumps += r.events.filter((e) => e.kind === 'salta').length;
          for (let a = 0; a < s.dolphins.length; a++) {
            for (let b = a + 1; b < s.dolphins.length; b++) {
              const da = s.dolphins[a]!;
              const db = s.dolphins[b]!;
              if (busy(da.state) || busy(db.state)) continue;
              const tapa = Math.abs(da.x - db.x) < s.dolphinW * 0.8 && Math.abs(da.y - db.y) < s.minGapY - 0.5;
              if (tapa) throw new Error(`paso ${i}: ${da.id} (${da.x.toFixed(0)},${da.y.toFixed(0)}) tapa a ${db.id} (${db.x.toFixed(0)},${db.y.toFixed(0)})`);
            }
          }
        }
        expect(jumps).toBeGreaterThan(0);
      });
    }
  }

  it('sin tirones: ningún delfín que nada se mueve más de lo que nada en un paso', () => {
    const rand = seeded(3);
    let s = createTank(['burbuja', 'ola', 'perla', 'salpicon'], 800, 280, rand, 58);
    for (let i = 0; i < 3000; i++) {
      const before = new Map(s.dolphins.map((d) => [d.id, { ...d }]));
      s = stepTank(s, 33, rand).state;
      for (const d of s.dolphins) {
        const was = before.get(d.id)!;
        if (was.state !== 'nada' || d.state !== 'nada') continue;
        // Nadando, a lo sumo ~200 px/s (lo más rápido, el dedo) más la separación (~120 px/s).
        expect(Math.hypot(d.x - was.x, d.y - was.y)).toBeLessThan((340 * 33) / 1000);
      }
    }
  });
});

describe('el salto empieza donde está el delfín (retoques del 2026-12-22)', () => {
  function seeded(seed: number): () => number {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const NAMES = ['burbuja', 'ola', 'perla', 'salpicon'];
  const SIZES = [[568, 244, 51], [800, 280, 58], [915, 313, 64], [1280, 620, 110]] as const;
  const STEP = 33;

  /**
   * Un paso, mirando que nadie se mueva de golpe ni tape a otro (el que salta también cuenta; el que come, no). Con
   * `onlyJumper`, solo lo del que sube o salta: los tirones y roces de los demás por la pelota, el pescado o el dedo ya
   * estaban y no son del salto (spec, «Retoques»).
   */
  function checked(s: TankState, rand: () => number, label: string, onlyJumper = false): { state: TankState; events: TankEvent[] } {
    const r = stepTank(s, STEP, rand);
    // Lo más deprisa que se mueve algo: el arco del salto (depende del alto del aire) o ir a por un juguete, más apartarse.
    const arc = ((s.surfaceY * 0.85 + 30) * Math.PI) / 1.1;
    const max = ((Math.max(arc, 200) + 150) * STEP) / 1000;
    for (const d of r.state.dolphins) {
      const was = s.dolphins.find((x) => x.id === d.id)!;
      if (onlyJumper && was.state !== 'salta' && d.state !== 'salta') continue;
      const moved = Math.hypot(d.x - was.x, d.y - was.y);
      if (moved > max) throw new Error(`${label}: ${d.id} (${was.state}→${d.state}) da un tirón de ${moved.toFixed(0)} px`);
    }
    const ds = r.state.dolphins.filter((d) => d.state !== 'come');
    for (let a = 0; a < ds.length; a++) {
      for (let b = a + 1; b < ds.length; b++) {
        const p = ds[a]!;
        const q = ds[b]!;
        if (onlyJumper && ((p.state !== 'salta' && q.state !== 'salta') || p.state === 'empuja' || q.state === 'empuja')) continue;
        if (Math.abs(p.x - q.x) < s.dolphinW * 0.8 && Math.abs(p.y - q.y) < s.minGapY - 0.5) {
          throw new Error(`${label}: ${p.id} (${p.state} ${p.x.toFixed(0)},${p.y.toFixed(0)}) tapa a ${q.id} (${q.state} ${q.x.toFixed(0)},${q.y.toFixed(0)})`);
        }
      }
    }
    return r;
  }

  it('un delfín en el fondo sube nadando hasta la superficie y entonces salta', () => {
    const s0 = createTank(['burbuja'], 800, 280, fixed(), 58);
    s0.dolphins[0]!.y = 256;
    let s = s0;
    let highest = Infinity;
    let first = true;
    for (let i = 0; i < 300 && !(s.dolphins[0]!.state === 'nada' && highest < s.surfaceY); i++) {
      const r = checked(s, () => (first ? 0 : 0.99), `paso ${i}`);
      first = false;
      s = r.state;
      highest = Math.min(highest, s.dolphins[0]!.y);
    }
    expect(highest).toBeLessThan(s.surfaceY);
    expect(s.dolphins[0]!.state).toBe('nada');
  });

  for (const [w, h, dh] of SIZES) {
    it(`los cuatro, el que salta desde cualquier profundidad y sitio (${w}×${h}): ni tirones ni taparse, y siempre salta`, () => {
      for (let jumper = 0; jumper < 4; jumper++) {
        for (const depth of [0, 0.25, 0.5, 0.75, 1]) {
          for (const at of [0, 0.3, 0.7, 1]) {
            const label = `${NAMES[jumper]} a ${depth} de fondo y ${at} de ancho`;
            const rand = seeded(jumper * 100 + depth * 40 + at * 10);
            const base = createTank(NAMES, w, h, rand, dh);
            const y0 = base.surfaceY + 20;
            base.dolphins[jumper]!.y = y0 + (h - 24 - y0) * depth;
            base.dolphins[jumper]!.x = 24 + (w - 48) * at;
            // Primero se colocan (al ponerlo a mano puede caer encima de otro), sin que nadie salte.
            let s = run(base, 1500, () => 0.99).state;
            const id = s.dolphins[jumper]!.id;
            // Salta ese: se le da el turno a él solo (los de antes en la lista sacan un número alto).
            let turn = 0;
            const pick = () => (turn++ === jumper ? 0 : 0.99);
            let r = checked(s, pick, label);
            s = r.state;
            let jumped = r.events.some((e) => e.kind === 'salta' && e.dolphinId === id);
            for (let i = 0; i < 600; i++) {
              r = checked(s, () => 0.99, `${label}, paso ${i}`);
              s = r.state;
              jumped ||= r.events.some((e) => e.kind === 'salta' && e.dolphinId === id);
            }
            if (!jumped) throw new Error(`${label}: no llega a saltar en 20 s`);
          }
        }
      }
    });

    it(`una partida larga con juguetes y dedo (${w}×${h}): el que salta ni da tirones ni tapa, y ningún juguete se queda en el agua`, () => {
      for (const seed of [2, 5, 11, 23, 77]) {
        const rand = seeded(seed);
        let s = createTank(NAMES, w, h, rand, dh);
        s = run(s, 1000, () => 0.99).state;
        const since = new Map<string, number>();
        const seen: Record<string, number> = {};
        for (let i = 0; i < 6000; i++) {
          if (i % 170 === 60) s = callDolphin(s, rand() * w, s.surfaceY + rand() * (h - s.surfaceY));
          if (i % 300 === 100) s = dropToy(s, 'aro', rand() * w, h / 2).state;
          if (i % 420 === 150) s = dropToy(s, 'pescado', rand() * w, s.surfaceY + rand() * (h - s.surfaceY)).state;
          if (i % 510 === 190) s = dropToy(s, 'pelota', rand() * w, s.surfaceY + rand() * (h - s.surfaceY)).state;
          const r = checked(s, rand, `semilla ${seed}, paso ${i}`, true);
          s = r.state;
          for (const e of r.events) seen[e.kind] = (seen[e.kind] ?? 0) + 1;
          for (const t of ['aro', 'pescado', 'pelota']) {
            if (!s.toys.some((x) => x.toy === t)) since.delete(t);
            else if (!since.has(t)) since.set(t, i);
            else if (i - since.get(t)! > 900) throw new Error(`semilla ${seed}: ${t} lleva 30 s en el agua`);
          }
        }
        expect(seen.aro).toBeGreaterThan(5);
        expect(seen.salta).toBeGreaterThan(0);
      }
    });
  }

  it('tocar el agua o soltar un juguete mientras sube: el delfín hace caso', () => {
    const s = createTank(['burbuja'], 800, 280, fixed(), 58);
    s.dolphins[0]!.y = 250;
    const up = stepTank(stepTank(s, 33, () => 0).state, 33, () => 0.99).state;
    expect(up.dolphins[0]!.y).toBeLessThan(250);
    expect(dolphinToCall(up, 100, 200)).toBe('burbuja');
    expect(callDolphin(up, 100, 200).dolphins[0]!).toMatchObject({ state: 'nada', goal: { x: 100, y: 200 } });
    expect(dropToy(up, 'pescado', 100, 200).state.dolphins[0]!).toMatchObject({ state: 'va', target: 'pescado' });
  });
});
