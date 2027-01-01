import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { readMapBoards, readSigns, signAt, signBox, SIGN_MARGIN, type SignSpot } from '../../src/core/penSigns';
import type { TiledMap } from '../../src/core/tiledmap';
import { PEN_IDS } from '../../src/data/pens';
import { WorldScene } from '../../src/scenes/WorldScene';
import * as sessions from '../../src/systems/session';

vi.mock('phaser', () => import('./phaserMock'));
const load = (name: string): TiledMap => JSON.parse(readFileSync(`public/assets/maps/${name}.tmj`, 'utf8')) as TiledMap;
const spot = (x: number, y: number, id: 'cabra' | 'panda' = 'cabra'): SignSpot => ({ ref: { kind: 'pen', id }, x, y, width: 24, height: 32 });

describe('de quién es cada cartel', () => {
  it('en el zoo de hoy, los doce de siempre: cada uno de su jaula', () => {
    const pens = readSigns(load('zoo')).filter((s) => s.ref.kind === 'pen').map((s) => s.ref.id);
    expect(pens.sort()).toEqual(PEN_IDS.filter((id) => id !== 'acuario').sort());
  });
  it('con el parque en 3D, donde lo ha puesto Blender y con su tamaño; el que él no trae, donde diga el mapa', () => {
    const park = { porPx: 4, piezas: { z: { l: 0, x: 0, y: 0, w: 112, h: 130, px: 56, py: 116 } }, puestos: [{ p: 'z', x: 1000, y: 900, rol: 'zona' as const, de: 'granja' }] };
    const signs = readSigns(load('zoo-grande'), park);
    expect(signs.find((s) => s.ref.id === 'granja')).toMatchObject({ x: 1000, y: 900, width: 28, height: 29 });
    expect(signs).toEqual(expect.arrayContaining(readSigns(load('zoo-grande')).filter((s) => s.ref.id !== 'granja')));
  });
});

describe('dónde se toca', () => {
  it('dentro, sí; a 3 px, solo con margen; más lejos, no', () => {
    const signs = [spot(100, 100)];
    expect(signAt(signs, { x: 100, y: 80 }, 1)).toBe(signs[0]);
    expect(signAt(signs, { x: 115, y: 80 }, 1)).toBeNull();
    expect(signAt(signs, { x: 115, y: 80 }, 1, SIGN_MARGIN)).toBe(signs[0]);
    expect(signAt(signs, { x: 100 + 12 + SIGN_MARGIN + 1, y: 80 }, 1, SIGN_MARGIN)).toBeNull();
    expect(signAt(signs, { x: 100, y: 106 }, 1, SIGN_MARGIN)).toBeNull();
  });
  it('entre dos, el más cercano', () => {
    const signs = [spot(100, 100), spot(120, 100, 'panda')];
    expect(signAt(signs, { x: 111, y: 80 }, 1)).toBe(signs[1]);
  });
  it('con la vista tumbada, el cartel llega más arriba en el suelo de detrás', () => {
    const signs = [spot(100, 100)];
    expect(signAt(signs, { x: 100, y: 100 - 30 / 0.68 }, 0.68)).toBe(signs[0]);
    expect(signAt(signs, { x: 100, y: 100 - 30 / 0.68 }, 1)).toBeNull();
  });
  it('en pantalla baja (zoom 2) el dedo tiene al menos 48 px', () => {
    for (const s of readSigns(load('zoo-grande'))) expect(signBox(s).width * 2).toBeGreaterThanOrEqual(48);
  });
});

/* eslint-disable @typescript-eslint/no-explicit-any */
describe('tocar en el zoo', () => {
  afterEach(() => vi.restoreAllMocks());

  /** Un toque en el suelo, en (x, y) del mapa: qué ha hecho el juego. */
  function tap(x: number, y: number, opts: { animal?: boolean; lesson?: boolean; returning?: boolean; open?: string[] } = {}): string[] {
    const did: string[] = [];
    vi.spyOn(sessions, 'getSession').mockReturnValue({ state: {}, settings: { joystick: false } } as any);
    const world: any = Object.create(WorldScene.prototype);
    Object.assign(world, {
      signs: [spot(100, 100)],
      ride: opts.returning ? { returning: true } : null,
      cameras: { main: { zoomX: 2, zoomY: 2, getWorldPoint: () => ({ x, y }) } },
      scale: { width: 800, height: 400 },
      scene: {
        isActive: (key: string) => (opts.open ?? []).includes(key) || (key === 'Tutorial' && !!opts.lesson),
        pause: () => did.push('pausa'),
        launch: (key: string, data: any) => did.push(`${key} ${data.sign.kind}/${data.sign.id}`),
      },
      pens: { residentAt: () => (opts.animal ? { residentId: 'gordi', footY: 100 } : null), lockedPenAt: () => 'panda' },
      parkLife: { squirrelAt: () => null, peacockAt: () => null },
      ownTouch: () => true, usedControl: () => {}, dropPeacockTarget: () => {}, buildingAt: () => null, cancelFeedTarget: () => {}, stopWalking: () => did.push('se para'),
      goTo: () => did.push('anda'), feedResident: () => did.push('comer'),
    });
    world.onPointerUp({ getDistance: () => 0, downX: 400, downY: 200, x: 400, y: 200 });
    return did;
  }

  it('el cartel abre sus hojas desde donde esté, también con la jaula cerrada: ni anda ni sale «Cómpralo»', () => {
    expect(tap(100, 80)).toEqual(['se para', 'pausa', 'Sign pen/cabra']);
  });
  it('justo al lado, también; pero ahí gana el animal, y encima del cartel gana el cartel', () => {
    expect(tap(115, 80)).toContain('Sign pen/cabra');
    expect(tap(115, 80, { animal: true })).toEqual(['comer']);
    expect(tap(100, 80, { animal: true })).toContain('Sign pen/cabra');
  });
  it('en otro sitio, anda como siempre', () => expect(tap(300, 300)).toEqual(['anda']));
  it('mientras se aprende a jugar no se abre: ella va hacia allí', () => expect(tap(100, 80, { lesson: true })).toEqual(['anda']));
  it('con el caballo volviendo solo al establo, nada', () => expect(tap(100, 80, { returning: true })).toEqual([]));
  it('ya abierto, no se abre dos veces', () => expect(tap(100, 80, { open: ['Sign'] })).toEqual([]));

  it('al cerrar un cartel no salen anuncios, avisos ni valoración; al volver de comer, sí', () => {
    const back = (from: string): number => {
      let later = 0;
      const world: any = Object.create(WorldScene.prototype);
      Object.assign(world, { refresh: () => {}, remount: () => {}, lessonOffersPending: () => false, showNews: false, time: { delayedCall: () => { later += 1; } } });
      world.onResume({}, { from });
      return later;
    };
    expect(back('sign')).toBe(0);
    expect(back('feed')).toBeGreaterThan(0);
  });
});

/** David (2026-12-29): «los tablones con mapa no funcionan en el parque, los pinchas y no se muestra el mapa». */
describe('los tableros con el mapa', () => {
  afterEach(() => vi.restoreAllMocks());
  const piece = { l: 1, x: 0, y: 0, w: 203, h: 184, px: 101.4, py: 170.5 };
  const park = {
    porPx: 4,
    piezas: { tablero_mapa: piece, tablon: piece },
    puestos: [[1234, 1526], [2298, 396.4], [382, 1502], [2246, 1510]].map(([x, y]) => ({ p: 'tablero_mapa', x: x!, y: y! })).concat([{ p: 'tablon', x: 1100, y: 1000 }]),
  };
  const boards = readMapBoards(park, 2944, 1776);

  it('son los cuatro del zoo grande, cada uno con su nombre; el tablón de la comunidad no, y sin el parque nuevo no hay', () => {
    expect(boards.map((b) => b.id)).toEqual(['entrada', 'cascada', 'mar', 'granja']);
    expect(readMapBoards(null, 2944, 1776)).toEqual([]);
    expect(readMapBoards({ porPx: 4, piezas: {}, puestos: [] }, 2944, 1776)).toEqual([]);
  });

  function tap(x: number, y: number, opts: { animal?: boolean; lesson?: boolean; returning?: boolean; open?: string[] } = {}): string[] {
    const did: string[] = [];
    vi.spyOn(sessions, 'getSession').mockReturnValue({ state: {}, settings: { joystick: false } } as any);
    const world: any = Object.create(WorldScene.prototype);
    Object.assign(world, {
      signs: [],
      mapBoards: boards,
      ride: opts.returning ? { returning: true } : null,
      cameras: { main: { zoomX: 2, zoomY: 2, getWorldPoint: () => ({ x, y }) } },
      scale: { width: 800, height: 400 },
      scene: {
        isActive: (key: string) => (opts.open ?? []).includes(key) || (key === 'Tutorial' && !!opts.lesson),
        pause: () => did.push('pausa'),
        launch: (key: string, data: any) => did.push(`${key} ${data.from}`),
      },
      pens: { residentAt: () => (opts.animal ? { residentId: 'gordi', footY: 100 } : null), lockedPenAt: () => null },
      parkLife: { squirrelAt: () => null, peacockAt: () => null },
      ownTouch: () => true, usedControl: () => {}, dropPeacockTarget: () => {}, buildingAt: () => null, cancelFeedTarget: () => {}, stopWalking: () => did.push('se para'),
      goTo: () => did.push('anda'), feedResident: () => did.push('comer'),
    });
    world.onPointerUp({ getDistance: () => 0, downX: 400, downY: 200, x: 400, y: 200 });
    return did;
  }

  it.each(boards.map((b) => [b.id, b] as const))('%s: tocarlo abre el mapa desde donde esté, y dice cuál es', (id, b) => {
    expect(tap(b.x, b.y - 20)).toEqual(['se para', 'pausa', `Plan tablero/${id}`]);
  });
  it('justo al lado también, si ahí no hay un animal; más lejos, anda', () => {
    const { x, y, width } = boards[0]!;
    expect(tap(x + width / 2 + SIGN_MARGIN - 1, y - 10)).toContain('Plan tablero/entrada');
    expect(tap(x + width / 2 + SIGN_MARGIN - 1, y - 10, { animal: true })).toEqual(['comer']);
    expect(tap(x + width / 2 + 30, y - 10)).toEqual(['anda']);
  });
  it('en el tutorial, anda; con el caballo volviendo solo o ya abierto, no se abre', () => {
    const { x, y } = boards[1]!;
    expect(tap(x, y - 20, { lesson: true })).toEqual(['anda']);
    expect(tap(x, y - 20, { returning: true })).toEqual([]);
    expect(tap(x, y - 20, { open: ['Plan'] })).toEqual([]);
  });
});
