import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WorldScene } from '../../src/scenes/WorldScene';
import { EventBus, type GameEvents } from '../../src/systems/events';
import { SpaceGuard } from '../../src/systems/spaceGuard';
import { keepPortraits } from '../../src/ui/bookArt';
import * as look from '../../src/ui/look';
import * as animal3d from '../../src/world/Animal3d';
import { Pens } from '../../src/world/Pens';

// Los fallos de la segunda revisión de la 2.14.0 (2026-12-29).
vi.mock('phaser', () => import('./phaserMock'));
vi.mock('../../src/world/Mount', () => ({ Mount: class {} }));

/* eslint-disable @typescript-eslint/no-explicit-any */
afterEach(() => vi.restoreAllMocks());

describe('un visitante espera a los dibujos para subirse a un caballo', () => {
  /** `meanwhile`: lo que pasa mientras llegan. */
  async function board(meanwhile: (pens: any) => void) {
    let arrive!: (ok: boolean) => void;
    vi.spyOn(animal3d, 'hold3d').mockReturnValue(new Promise((resolve) => (arrive = resolve)));
    vi.spyOn(animal3d, 'drop3d').mockImplementation(() => {});
    const horse: any = { residentId: 'canela', lent: false, walker: { x: 50, y: 50, object: { visible: true } } };
    const pens: any = Object.create(Pens.prototype);
    Object.assign(pens, { held: null, care: { dirty: [], sick: [], muddy: [] }, boarding: new Set(), scene: {}, lend: vi.fn(() => ({ x: 50, y: 50 })), setOff: vi.fn() });
    const release = vi.fn();
    pens.board({}, horse, 'caballo', { walker: { x: 40, y: 50, object: { scene: {} } }, release }, 'abuelo');
    meanwhile(pens);
    arrive(true);
    await vi.waitFor(() => expect(animal3d.drop3d).toHaveBeenCalled());
    return { rides: pens.setOff.mock.calls.length, stays: release.mock.calls, waiting: pens.boarding.size };
  }

  it('si nadie lo toca, se sube', async () => {
    expect(await board(() => {})).toEqual({ rides: 1, stays: [], waiting: 0 });
  });
  it('si el niño lo toca mientras tanto, el caballo se queda y el visitante sigue a pie', async () => {
    expect(await board((pens) => (pens.held = 'canela'))).toEqual({ rides: 0, stays: [[{ x: 40, y: 50 }]], waiting: 0 });
  });
  it('si se pone malito mientras tanto, tampoco', async () => {
    expect((await board((pens) => (pens.care = { dirty: [], sick: ['canela'], muddy: [] }))).rides).toBe(0);
  });
  it('si el niño toca otro, se sube', async () => {
    expect((await board((pens) => (pens.held = 'lucero'))).rides).toBe(1);
  });
});

describe('la cuidadora espera a los dibujos para montar', () => {
  function waiting(waited: number | null, push = { x: 1, y: 0 }): any {
    const world: any = Object.create(WorldScene.prototype);
    Object.assign(world, { mounting: true, sheetsSince: waited === null ? null : 10_000 - waited, time: { now: 10_000 }, ride: {}, inputDirection: () => push, sendHorseHome: vi.fn() });
    return world;
  }

  it('si tardan y el niño quiere andar, el caballo se va y ella queda libre', () => {
    const world = waiting(3000);
    world.moveKeeper(16);
    expect(world.sendHorseHome).toHaveBeenCalledTimes(1);
  });
  it('recién empezada la espera, o sin tocar el mando, sigue esperando', () => {
    for (const world of [waiting(2999), waiting(15_000, { x: 0, y: 0 })]) {
      world.moveKeeper(16);
      expect(world.sendHorseHome).not.toHaveBeenCalled();
    }
  });
  it('mientras el caballo llega o ella salta, no se corta', () => {
    const world = waiting(null);
    world.moveKeeper(16);
    expect(world.sendHorseHome).not.toHaveBeenCalled();
  });
  it('un toque en la pantalla vale lo mismo que el mando', () => {
    for (const [waited, times] of [[3000, 1], [1000, 0], [null, 0]] as const) {
      const world = waiting(waited);
      // Después de soltar el caballo, el toque sigue su curso: aquí se corta en el HUD.
      Object.assign(world, { ownTouch: () => true, dropPeacockTarget: () => {}, scene: { isActive: () => true, get: () => ({ coversPoint: () => true }) } });
      world.onPointerUp({ getDistance: () => 0, downX: 1, downY: 1 });
      expect(world.sendHorseHome).toHaveBeenCalledTimes(times);
    }
  });
});

describe('el mapa tras comprar, con una lección por ofrecer', () => {
  function back(offered: boolean) {
    vi.spyOn(look, 'newLook').mockReturnValue(true);
    const later: (() => void)[] = [];
    const world: any = Object.create(WorldScene.prototype);
    Object.assign(world, {
      showNews: false, news: { add: () => {} }, time: { delayedCall: (_ms: number, f: () => void) => void later.push(f) },
      leaveShop: () => {}, refresh: () => {}, remount: () => {}, lessonOffersPending: () => true, maybeLessonOffer: () => offered,
      scene: { isActive: (key?: string) => key === undefined }, openPlan: vi.fn(),
    });
    world.onResume({}, { from: 'shop', bought: ['ovejas'] });
    later.forEach((f) => f());
    return world;
  }

  it('si la lección no llega a salir, el mapa sale entonces y no más tarde', () => {
    const world = back(false);
    expect(world.openPlan).toHaveBeenCalledTimes(1);
    expect(world.showNews).toBe(false);
  });
  it('si sale, el mapa espera a que la salten', () => {
    const world = back(true);
    expect(world.openPlan).not.toHaveBeenCalled();
    expect(world.showNews).toBe(true);
  });
});

describe('el aviso de móvil lleno', () => {
  it('sigue puesto si se mira justo cuando la portada se vuelve a montar', async () => {
    const world = { title: true, shown: 0, closed: 0, free: 0 };
    const guard = new SpaceGuard({ free: async () => world.free, events: new EventBus<GameEvents>(), onTitle: () => world.title, show: () => void world.shown++, close: () => void world.closed++ });
    await guard.check();
    world.title = false;
    expect(await guard.check()).toBe(false);
    expect([world.shown, world.closed]).toEqual([1, 0]);
    world.free = 1e9;
    expect(await guard.check()).toBe(true);
    expect(world.closed).toBe(1);
  });
});

describe('los retratos, cerca de la puerta de la tienda', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('por muchas veces que se acerque, un solo aviso al cerrarse el parque, y otro si se vuelve a abrir', () => {
    const waiting: (() => void)[] = [];
    const scene: any = { textures: { exists: () => true }, events: { once: (_e: string, f: () => void) => void waiting.push(f) } };
    for (let i = 0; i < 5; i++) {
      keepPortraits(scene, true);
      keepPortraits(scene, false);
    }
    keepPortraits(scene, true);
    expect(waiting).toHaveLength(1);
    waiting.shift()!();
    keepPortraits(scene, true);
    expect(waiting).toHaveLength(1);
  });
});
