import { afterEach, describe, expect, it, vi } from 'vitest';
import { boardTouched } from '../../src/core/boardZone';
import { HUD_CORNER, dodgeHudCorner, edgeHint } from '../../src/core/guideArt';
import { nextPrint } from '../../src/core/pawTrail';
import { HudScene } from '../../src/scenes/HudScene';
import { CLOSE_AT, TutorialScene, closeY } from '../../src/scenes/TutorialScene';
import { WorldScene } from '../../src/scenes/WorldScene';
import { joystickState } from '../../src/systems/joystickState';
import * as sessions from '../../src/systems/session';
import { addClinicCross, addClinicCrossButton } from '../../src/ui/clinicCross';
import { PawTrail } from '../../src/world/PawTrail';

// Bloque 6 de la 2.14.0: para quien no lee. Lo que se ve, en `tests/e2e/sin-leer.spec.ts`.
vi.mock('phaser', () => import('./phaserMock'));

/* eslint-disable @typescript-eslint/no-explicit-any */
afterEach(() => {
  vi.restoreAllMocks();
  joystickState.pushed = false;
});

describe('la zona de toque del tablón', () => {
  const foot = { x: 100, y: 200 };
  it('mide al menos 64 px de pantalla de lado, con cualquier zoom', () => {
    for (const zoom of [1, 1.5, 2, 3, 4]) {
      const reach = 32 / zoom;
      for (const [dx, up] of [[-reach, 20], [reach, 20], [0, 0], [0, 64 / zoom]] as const) {
        expect(boardTouched({ x: foot.x + dx, y: foot.y - up }, foot, zoom), `${dx},${up} a ${zoom}`).toBe(true);
      }
    }
  });
  it('coge el dibujo y su nombre, y no el camino de delante', () => {
    expect(boardTouched({ x: 100, y: 168 }, foot, 3)).toBe(true);
    expect(boardTouched({ x: 100, y: 212 }, foot, 3)).toBe(false);
    expect(boardTouched({ x: 130, y: 190 }, foot, 3)).toBe(false);
  });
});

describe('el tablón se abre solo al tocarlo', () => {
  function world(o: { joystick?: boolean; hit?: boolean; learning?: boolean } = {}): any {
    vi.spyOn(sessions, 'getSession').mockReturnValue({ settings: { joystick: o.joystick ?? false }, state: {} } as any);
    const w: any = Object.create(WorldScene.prototype);
    Object.assign(w, {
      board: { hit: () => o.hit ?? true }, signs: [], opened: 0, went: 0,
      ownTouch: () => true, busyRiding: () => false, dropPeacockTarget: () => {}, usedControl: () => {}, cancelFeedTarget: () => {},
      buildingAt: () => null, tutorialRunning: () => o.learning ?? false,
      scale: { width: 640, height: 360 }, scene: { isActive: () => false },
      cameras: { main: { zoomX: 1, zoomY: 1, getWorldPoint: (x: number, y: number) => ({ x, y }) } },
      pens: { residentAt: () => null, lockedPenAt: () => null },
      parkLife: { squirrelAt: () => null, peacockAt: () => null },
    });
    w.openBoard = () => { w.opened += 1; };
    w.goTo = () => { w.went += 1; return true; };
    w.goToTile = w.goTo;
    return w;
  }
  const tap = (w: any, x: number, y: number): void => w.onPointerUp({ x, y, downX: x, downY: y, getDistance: () => 0 });

  it('al tocarlo se abre, sin tener que llegar andando', () => {
    const w = world();
    tap(w, 500, 100);
    expect([w.opened, w.went]).toEqual([1, 0]);
  });

  it('al lado, no: ella va andando', () => {
    const w = world({ hit: false });
    tap(w, 500, 100);
    expect([w.opened, w.went]).toEqual([0, 1]);
  });

  it('con joystick también se toca con el dedo, en su zona, si ese dedo no la llevaba andando', () => {
    const w = world({ joystick: true });
    tap(w, 60, 300);
    expect([w.opened, w.went]).toEqual([1, 0]);
    joystickState.pushed = true;
    tap(w, 60, 300);
    expect([w.opened, w.went]).toEqual([1, 0]);
  });

  it('mientras se aprende a jugar no se abre: ella va hacia allí', () => {
    const w = world({ learning: true });
    tap(w, 500, 100);
    expect([w.opened, w.went]).toEqual([0, 1]);
  });
});

describe('el bocadillo del borde es un botón más', () => {
  const box = (x: number, visible = true): any => ({ visible, getBounds: () => ({ contains: (px: number) => Math.abs(px - x) < 20 }) });
  it('el mapa no toma ese toque como «ve ahí», y escondido no molesta', () => {
    const hud: any = Object.create(HudScene.prototype);
    Object.assign(hud, { shopButton: box(0), clinicButton: box(0), planButton: box(0), dismountButton: box(0), gear: box(0), shopEdge: box(500) });
    expect(hud.coversPoint(500, 40)).toBe(true);
    hud.shopEdge.visible = false;
    expect(hud.coversPoint(500, 40)).toBe(false);
  });
});

describe('el globito no tapa las monedas ni los botones', () => {
  it('esquiva la esquina y no se sale, en las cuatro pantallas de prueba', () => {
    for (const [w, h] of [[568, 320], [640, 360], [844, 390], [1280, 720]] as const) {
      for (const at of [{ x: -200, y: 60 }, { x: 60, y: -200 }, { x: -50, y: -60 }, { x: -60, y: -50 }]) {
        const hint = dodgeHudCorner(edgeHint(at, w, h, 44)!);
        expect(hint.x < HUD_CORNER.x && hint.y < HUD_CORNER.y, `${w}×${h}`).toBe(false);
        expect(hint.x <= w - 44 && hint.y <= h - 44, `${w}×${h}`).toBe(true);
      }
    }
  });
  it('no queda debajo de la ✕ del tutorial, tampoco en pantalla baja (visto el 2026-12-29)', () => {
    for (const [w, h] of [[568, 320], [1280, 720]] as const) {
      for (let y = -100; y <= h + 100; y += 10) {
        const edge = edgeHint({ x: -300, y }, w, h, 44)!;
        const hint = dodgeHudCorner(edge);
        expect(Math.hypot(hint.x - CLOSE_AT.x, hint.y - CLOSE_AT.y), `${w}×${h}, ${y}`).toBeGreaterThanOrEqual(52);
        expect(hint.y <= h - 44, `${w}×${h}, ${y}`).toBe(true);
      }
    }
  });
  it('ni el bocadillo ni la ✕ del tutorial rozan el engranaje (visto el 2026-12-29)', () => {
    for (const [w, h] of [[568, 320], [640, 360], [900, 420], [1280, 720]] as const) {
      const gear = { x: 44, y: h - 44 };
      // El engranaje mide 28 de radio; la ✕, 22; el botón de la clínica, 28.
      expect(gear.y - closeY(h), `${w}×${h}`).toBeGreaterThan(50);
      expect(closeY(h) - 172, `${w}×${h}`).toBeGreaterThan(50);
      for (const x of [-300, 20, 60, 90]) {
        for (let y = -100; y <= h + 300; y += 10) {
          const edge = edgeHint({ x, y }, w, h, 44);
          if (!edge) continue;
          const hint = dodgeHudCorner(edge, h);
          expect(Math.hypot(hint.x - gear.x, hint.y - gear.y), `${w}×${h}, ${x},${y}`).toBeGreaterThanOrEqual(60);
          expect(Math.hypot(hint.x - 38, hint.y - closeY(h)), `${w}×${h}, ${x},${y}`).toBeGreaterThanOrEqual(52);
        }
      }
    }
  });
  it('fuera de la esquina se queda donde estaba', () => {
    const hint = { side: 'right' as const, x: 500, y: 60 };
    expect(dodgeHudCorner(hint)).toEqual(hint);
  });
});

describe('la siguiente huella', () => {
  const prints = [40, 100, 160, 220, 280].map((x) => ({ x, y: 0 }));
  const all = (): boolean => true;
  it('la primera que se ve por delante, no la que tiene debajo', () => {
    expect(nextPrint(prints, { x: 0, y: 0 }, all)).toEqual(prints[1]);
    expect(nextPrint(prints, { x: 150, y: 0 }, all)).toEqual(prints[3]);
  });
  it('si esa no se ve, la siguiente; al final, la de la puerta', () => {
    expect(nextPrint(prints, { x: 0, y: 0 }, (p) => p.x > 200)).toEqual(prints[3]);
    expect(nextPrint(prints, { x: 270, y: 0 }, all)).toEqual(prints[4]);
  });
  it('ninguna a la vista, o ninguna huella: nada', () => {
    expect(nextPrint(prints, { x: 0, y: 0 }, () => false)).toBeNull();
    expect(nextPrint([], { x: 0, y: 0 }, all)).toBeNull();
  });
});

describe('pisar una huella', () => {
  function trail(): any {
    const t: any = Object.create(PawTrail.prototype);
    const print = (x: number): any => ({ getData: () => ({ x, y: 0 }), destroy: () => {} });
    Object.assign(t, { prints: [2, 4, 6, 8].map(print), timer: null, scene: { tweens: { killTweensOf: () => {}, add: () => {} } } });
    return t;
  }
  it('apaga también las que se ha saltado: la mano no la manda hacia atrás (visto el 2026-12-29)', () => {
    const t = trail();
    t.stepOn({ x: 6, y: 0 });
    expect(t.tiles()).toEqual([{ x: 8, y: 0 }]);
  });
  it('en una casilla sin huella no apaga nada; en la última, todas', () => {
    const t = trail();
    t.stepOn({ x: 3, y: 0 });
    expect(t.tiles()).toHaveLength(4);
    t.stepOn({ x: 8, y: 0 });
    expect(t.tiles()).toEqual([]);
  });
});

describe('la mano en el paso de la tienda', () => {
  const button = { x: 38, y: 100 };
  function hand(ahead: { x: number; y: number } | null): any {
    const t: any = Object.create(TutorialScene.prototype);
    const hud = { shopButtonVisible: () => true, shopButtonPos: () => button, coversPoint: () => false };
    Object.assign(t, { lesson: 'inicio', step: 'shop', world: () => ({ shopTrailAhead: (free: any) => (ahead && free(ahead) ? ahead : null) }), scene: { isActive: () => true, get: () => hud } });
    return t.currentGesture();
  }
  it('sin huellas, el botón; con huellas, la siguiente', () => {
    expect(hand(null)).toEqual({ kind: 'tap', at: button, ui: true });
    expect(hand({ x: 400, y: 200 })).toEqual({ kind: 'tap', at: { x: 400, y: 200 }, ui: true });
  });
  it('una huella debajo de la ✕ del tutorial no se señala: se cerraría', () => {
    expect(hand({ x: 40, y: 236 }).at).toEqual(button);
  });
});

describe('otro toque en el botón de la tienda con las huellas puestas', () => {
  function guide(learning: boolean): { mode: string | null; shown: number; faded: number } {
    vi.spyOn(sessions, 'getSession').mockReturnValue({ shop: { visits: 0 } } as any);
    const out = { mode: null as string | null, shown: 0, faded: 0 };
    const w: any = Object.create(WorldScene.prototype);
    Object.assign(w, {
      shopDoorTile: () => ({ x: 9, y: 0 }), busyRiding: () => false, pathTo: () => [{ x: 0, y: 0 }, { x: 1, y: 0 }], tutorialRunning: () => learning,
      trail: { active: true, show: () => { out.shown += 1; }, fadeOut: () => { out.faded += 1; } }, trailFor: 'shop',
    });
    out.mode = w.guideToShop();
    return out;
  }
  it('en el tutorial las vuelve a sacar desde donde está', () => {
    expect(guide(true)).toEqual({ mode: 'otra-vez', shown: 1, faded: 0 });
  });
  it('fuera del tutorial las apaga, como siempre', () => {
    expect(guide(false)).toEqual({ mode: 'apagar', shown: 0, faded: 1 });
  });
});

describe('la cruz de la clínica', () => {
  function stage(): { scene: any; filters: Map<string, unknown>; graphics: number } {
    const filters = new Map<string, unknown>();
    const out = { filters, graphics: 0, scene: null as any };
    const ctx: any = new Proxy({}, { get: (_t, k) => (k === 'canvas' ? null : () => {}), set: () => true });
    const thing = (o: object): any => {
      const t: any = { ...o };
      for (const k of ['setScale', 'setSize', 'setAlpha', 'setOrigin']) t[k] = (...a: number[]) => { t[k.slice(3).toLowerCase()] = a; return t; };
      return t;
    };
    out.scene = {
      textures: {
        exists: (k: string) => filters.has(k),
        createCanvas: (k: string) => { filters.set(k, null); return { context: ctx, refresh: () => {} }; },
        get: (k: string) => ({ setFilter: (f: unknown) => filters.set(k, f) }),
      },
      add: {
        image: (x: number, y: number, key: string) => thing({ x, y, key }),
        container: (x: number, y: number, list: unknown[]) => thing({ x, y, list }),
        graphics: () => { out.graphics += 1; return {}; },
        circle: () => { out.graphics += 1; return {}; },
      },
    };
    return out;
  }
  it('sale de un dibujo suavizado, no de líneas, y se aprovecha', () => {
    const s = stage();
    addClinicCross(s.scene, 5, 6, 40);
    addClinicCross(s.scene, 50, 60, 40);
    expect(s.graphics).toBe(0);
    expect([...s.filters.values()]).toEqual(['LINEAR']);
  });
  it('también el botón redondo de comer, que mide lo mismo que su zona de toque', () => {
    const s = stage();
    const { button, radius } = addClinicCrossButton(s.scene, 0, 0, 80);
    expect(s.graphics).toBe(0);
    expect([...s.filters.values()].every((f) => f === 'LINEAR')).toBe(true);
    expect((button as any).size).toEqual([radius * 2, radius * 2]);
  });
});
