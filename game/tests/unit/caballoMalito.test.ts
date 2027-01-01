import { afterEach, describe, expect, it, vi } from 'vitest';
import { WorldScene } from '../../src/scenes/WorldScene';
import * as sessions from '../../src/systems/session';
import { Pens } from '../../src/world/Pens';

// Arreglado en la 2.14.0 (plan 2026-12-23-arreglos-2-14.md, tarea 1). Lo que se ve, en `tests/e2e/arreglos-214.spec.ts`.
vi.mock('phaser', () => import('./phaserMock'));

/* eslint-disable @typescript-eslint/no-explicit-any */
const care = (...sick: string[]) => ({ dirty: [], sick, muddy: [] });

describe('caballos malitos', () => {
  /** Un visitante parado junto a Canela: cuántas veces se le ofrece asiento. */
  function offers(sick: string[]): number {
    const pens: any = Object.create(Pens.prototype);
    pens.held = null;
    pens.care = care(...sick);
    pens.boarding = new Set();
    let asked = 0;
    const horse = { residentId: 'canela', species: 'caballo', lent: false, rideRest: 0, walker: { x: 50, y: 50 } };
    const people = { standing: [{ x: 50, y: 50 }], seat: () => { asked += 1; return null; } };
    pens.startRides({ id: 'establo', rect: { x: 0, y: 0, width: 100, height: 100 }, animals: [horse] }, people);
    return asked;
  }

  it('un visitante no se sube a un caballo malito', () => {
    expect(offers(['canela'])).toBe(0);
  });

  it('curado (o malito otro), sí', () => {
    expect(offers([])).toBe(1);
    expect(offers(['lucero'])).toBe(1);
  });
});

describe('la lección de montar', () => {
  afterEach(() => vi.restoreAllMocks());

  /** Un tic del reloj de los cuidados con `lesson` en marcha (null: sin tutorial): quién ha enfermado y si ha corrido el reloj. */
  function tick(lesson: string | null): { sick: string[]; ticks: number } {
    const saved: string[][] = [];
    vi.spyOn(sessions, 'getSession').mockReturnValue({ care: care(), state: {}, setCare: (c: any) => { saved.push([...c.sick]); } } as any);
    let ticks = 0;
    const world: any = Object.create(WorldScene.prototype);
    world.care = { update: () => { ticks += 1; return [{ type: 'sick', residentId: 'canela' }]; } };
    world.pens = { puddleSteps: () => [] };
    world.scene = { isActive: (key: string) => key === 'Tutorial' && lesson !== null, get: () => ({ currentLesson: () => lesson }) };
    world.tickCare(16);
    return { sick: saved.at(-1) ?? [], ticks };
  }

  it('mientras dura, nadie enferma y el reloj se para', () => {
    expect(tick('montar')).toEqual({ sick: [], ticks: 0 });
  });

  it('sin tutorial, o en otra lección, sigue como siempre', () => {
    expect(tick(null)).toEqual({ sick: ['canela'], ticks: 1 });
    expect(tick('clinica')).toEqual({ sick: ['canela'], ticks: 1 });
  });
});
