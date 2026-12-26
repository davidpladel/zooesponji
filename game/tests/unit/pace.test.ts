import { describe, expect, it } from 'vitest';
import { KEEPER_SPEED } from '../../src/config';
import { PET_GAP, PET_SPEED, followTrail, recordTrail } from '../../src/core/petFollow';
import { easeSpeed, isFar, petPace, RUN_SPEED, RUN_STRIDE, STICK_GRACE_MS, STICK_RUN_AFTER_MS, StickRun, Stride, TROT_SPEED, type Seen } from '../../src/core/pace';
import type { Vec } from '../../src/core/movement';

/** Lo que se ve en cada pantalla (px del mapa), con ella en el centro en (1000, 1000). */
const around = (width: number, height: number): Seen => ({ x: 1000 - width / 2, y: 1000 - height / 2, width, height });
const SCREENS: [string, Seen, number][] = [
  ['móvil', around(422, 195), 1],
  ['móvil, vista tumbada', around(422, 195 / 0.68), 0.68],
  ['tableta', around(256, 160), 1],
  ['pantalla baja', around(284, 160), 1],
];
const here = { x: 1000, y: 1000 };
/** Un camino recto de casilla en casilla. */
const line = (dx: number, dy: number): Vec[] => {
  const n = Math.max(1, Math.round(Math.hypot(dx, dy) / 16));
  return Array.from({ length: n }, (_, i) => ({ x: here.x + (dx * (i + 1)) / n, y: here.y + (dy * (i + 1)) / n }));
};

describe('correr cuando va lejos', () => {
  it.each(SCREENS)('%s: cerca anda; en la franja del borde o fuera de la pantalla, corre', (_name, seen, ratio) => {
    expect(isFar(here, line(seen.width * 0.25, 0), seen, ratio)).toBe(false);
    expect(isFar(here, line(0, seen.height * 0.25), seen, ratio)).toBe(false);
    for (const [dx, dy] of [[0.35, 0], [-0.35, 0], [0, 0.35], [0, -0.35], [0.3, 0.32]] as const) expect(isFar(here, line(seen.width * dx, seen.height * dy), seen, ratio), `${dx},${dy}`).toBe(true);
    expect(isFar(here, line(seen.width * 3, 0), seen, ratio)).toBe(true);
  });

  it('toca cerca, pero hay que dar un rodeo que se sale de la pantalla: corre', () => {
    const seen = around(422, 195);
    expect(isFar(here, [...line(0, 150), { x: 1040, y: 1150 }, { x: 1040, y: 1000 }], seen)).toBe(true);
  });

  it('en la esquina del zoo, con todo en la franja, dos casillas se andan', () => {
    const corner = { x: 990, y: 990, width: 422, height: 195 };
    expect(isFar(here, line(32, 0), corner)).toBe(false);
    expect(isFar(here, line(90, 0), corner)).toBe(true);
  });
});

describe('correr con el mando', () => {
  const run = (stick: StickRun, ms: number, moved = true, power = 1): boolean => {
    let running = false;
    for (let t = 0; t < ms; t += 10) running = stick.update(10, moved, power);
    return running;
  };

  it('a los 4,9 segundos anda; a los 5,1, corre', () => {
    expect(STICK_RUN_AFTER_MS).toBe(5000);
    expect(run(new StickRun(), 4900)).toBe(false);
    expect(run(new StickRun(), 5100)).toBe(true);
  });

  it('un dedo que se levanta un instante no pone la cuenta a cero, y ese rato no suma', () => {
    const stick = new StickRun();
    run(stick, 4900);
    expect(run(stick, STICK_GRACE_MS - 100, false, 0)).toBe(false);
    expect(run(stick, 90)).toBe(false);
    expect(run(stick, 20)).toBe(true);
    run(stick, STICK_GRACE_MS - 100, false, 0);
    expect(run(stick, 10)).toBe(true);
  });

  it('soltar un rato o quedarse contra una valla la pone a cero', () => {
    for (const power of [0, 1]) {
      const stick = new StickRun();
      run(stick, 6000);
      expect(run(stick, STICK_GRACE_MS + 100, false, power)).toBe(false);
      expect(run(stick, 4900)).toBe(false);
      expect(run(stick, 200)).toBe(true);
    }
  });

  it('con el mando a medias anda, pero la cuenta sigue', () => {
    const stick = new StickRun();
    expect(run(stick, 6000, true, 0.5)).toBe(false);
    expect(run(stick, 10, true, 1)).toBe(true);
  });

  it('al abrir una pantalla, subir al caballo o tocar un sitio, a contar de nuevo', () => {
    const stick = new StickRun();
    run(stick, 6000);
    stick.reset();
    expect(run(stick, 4900)).toBe(false);
  });
});

describe('velocidad y pasos', () => {
  it('pasa de andar a correr y se para en 0,2 segundos; echa a andar de golpe', () => {
    expect(easeSpeed(0, KEEPER_SPEED, 16, KEEPER_SPEED)).toBe(KEEPER_SPEED);
    const steps = (from: number, to: number): number => {
      let v = from;
      let ms = 0;
      while (v !== to && ms < 1000) {
        v = easeSpeed(v, to, 10, KEEPER_SPEED);
        ms += 10;
      }
      return ms;
    };
    for (const [from, to] of [[KEEPER_SPEED, RUN_SPEED], [RUN_SPEED, KEEPER_SPEED], [RUN_SPEED, 0]] as const) expect(steps(from, to)).toBeCloseTo(200, -1.5);
  });

  it('el dibujo avanza con la distancia: una vuelta de ocho por zancada, y parada no cambia', () => {
    const stride = new Stride(RUN_STRIDE);
    const seen: number[] = [];
    for (let px = 0; px < RUN_STRIDE; px += 0.5) seen.push(stride.advance(0.5));
    expect([...new Set(seen)].sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    const now = stride.advance(0);
    expect(stride.advance(0)).toBe(now);
  });
});

describe('Luna no se queda atrás', () => {
  it.each([['corriendo', RUN_SPEED], ['al trote', TROT_SPEED]])('un minuto %s, y luego la alcanza andando', (_name, speed) => {
    let keeper = { x: 0, y: 0 };
    let pet = { x: -PET_GAP, y: 0 };
    let trail: Vec[] = [{ ...pet }, { ...keeper }];
    let pace = PET_SPEED;
    let worst = 0;
    const live = (now: number, ms: number): void => {
      for (let t = 0; t < ms; t += 16) {
        keeper = { x: keeper.x + (now * 16) / 1000, y: 0 };
        trail = recordTrail(trail, keeper, true);
        const step = followTrail(pet, trail, 16, pace);
        pace = petPace(pace, now, step.moving, PET_SPEED);
        ({ pos: pet, trail } = step);
        worst = Math.max(worst, keeper.x - pet.x);
      }
    };
    live(speed, 60_000);
    expect(worst).toBeLessThan(PET_GAP * 2);
    live(KEEPER_SPEED, 3000);
    expect(keeper.x - pet.x).toBeLessThan(PET_GAP + 6);
    live(0, 1000);
    expect(pace).toBe(PET_SPEED);
  });
});
