import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setArt } from '../../src/art/art';
import { SPECIES_FRAMES } from './nadaAntiguoArte';
import { animalPortrait, createAnimal, createCompanion } from '../../src/world/Actors';
import { dressCareAnimal, dressCleanAnimal, dressMealAnimal, stock3d } from '../../src/world/Animal3d';
import { dressMealLion, frame3d } from '../../src/world/Leon3d';
import { STANDS } from '../../src/world/standIn';

/**
 * David, 2026-12-28: con la vista nueva, los animales de píxeles no se ven nunca. Aquí, caso a caso, sin navegador: qué se pintaría en cada
 * momento. Lo que se ve de verdad, en `tests/e2e/nada-antiguo.spec.ts`.
 */
vi.mock('phaser', () => import('./phaserMock'));
const net = vi.hoisted(() => ({ ok: true, asked: [] as string[], waiting: [] as (() => void)[], hold: false }));
vi.mock('../../src/world/openImage', () => ({
  openImage: async (url: string) => {
    net.asked.push(url);
    if (net.hold) await new Promise<void>((resolve) => net.waiting.push(resolve));
    if (!net.ok) throw new Error(url);
    return {};
  },
  closeTexture: () => {},
}));

/* eslint-disable @typescript-eslint/no-explicit-any */
class Emitter {
  private all = new Map<string, { fn: (...a: any[]) => void; ctx: unknown; once: boolean }[]>();
  on(name: string, fn: any, ctx?: unknown): this { this.all.set(name, [...(this.all.get(name) ?? []), { fn, ctx, once: false }]); return this; }
  once(name: string, fn: any, ctx?: unknown): this { this.all.set(name, [...(this.all.get(name) ?? []), { fn, ctx, once: true }]); return this; }
  off(name: string, fn: any): this { this.all.set(name, (this.all.get(name) ?? []).filter((l) => l.fn !== fn)); return this; }
  emit(name: string, ...args: any[]): void {
    for (const l of [...(this.all.get(name) ?? [])]) { if (l.once) this.off(name, l.fn); l.fn.apply(l.ctx, args); }
  }
}
/** Un dibujo de mentira: lo justo que toca el juego, y si se pintaría. */
class Thing extends Emitter {
  visible = true; alpha = 1; angle = 0; depth = 0; originX = 0.5; originY = 0.5; scaleX = 1; scaleY = 1; flipX = false; width = 32; height = 32;
  anims = { isPlaying: false }; frame: any; texture: any; data = new Map<string, unknown>();
  constructor(public scene: any, public x: number, public y: number, key: string, frame: any = 0) { super(); this.setTexture(key, frame); }
  get displayHeight(): number { return this.height * this.scaleY; }
  get displayWidth(): number { return this.width * this.scaleX; }
  setTexture(key: string, frame: any = 0): this { this.texture = this.scene.textures.get(key); this.frame = { name: frame };
    const size = this.texture?.frames?.get(frame);
    if (size) [this.width, this.height] = size;
    return this;
  }
  getBottomCenter(): { x: number; y: number } {
    return { x: this.x, y: this.y + (1 - this.originY) * this.displayHeight };
  }
  setResolution(): this { return this; }
  setFrame(f: any): this { this.frame = { name: f }; return this; }
  setOrigin(x: number, y = x): this { this.originX = x; this.originY = y; return this; }
  setScale(x: number, y = x): this { this.scaleX = x; this.scaleY = y; return this; }
  setPosition(x: number, y: number): this { this.x = x; this.y = y; return this; }
  setDepth(v: number): this { this.depth = v; return this; }
  setVisible(v: boolean): this { this.visible = v; return this; }
  setAlpha(v: number): this { this.alpha = v; return this; }
  setAngle(v: number): this { this.angle = v; return this; }
  setFlipX(v: boolean): this { this.flipX = v; return this; }
  setData(k: string, v: unknown): this { this.data.set(k, v); return this; }
  getData(k: string): unknown { return this.data.get(k); }
  play(): this { return this; }
  stop(): this { return this; }
  willRender(_camera: unknown): boolean { return this.visible && this.alpha > 0; }
  renderWebGLStep(): void {}
  destroy(): void { this.emit('DESTROY'); this.scene.things.delete(this); this.scene = undefined; }
}
function newScene(): any {
  const textures = new Map<string, any>();
  const texture = (key: string): any => ({ key, source: [{ scaleMode: 'LINEAR' }], customData: {}, setFilter: () => {}, has: () => true });
  for (const key of ['__DEFAULT', 'art-animal-jirafa', 'art-animal-leon', 'art-companion-leon', 'art-animal-elefante-africano']) textures.set(key, texture(key));
  const scene: any = {
    things: new Set<Thing>(),
    events: new Emitter(),
    time: { now: 0 },
    scene: { isActive: () => false },
    cameras: { main: { zoomX: 1, zoomY: 0.68 } },
    textures: {
      exists: (key: string) => textures.has(key),
      get: (key: string) => textures.get(key),
      createCanvas: (key: string) => {
        const frames = new Map<string, [number, number]>();
        const value = { ...texture(key), frames, has: (name: string) => frames.has(name), add: (name: string, _source: number, _x: number, _y: number, w: number, h: number) => frames.set(name, [w, h]) };
        textures.set(key, value);
        return value;
      },
      addSpriteSheet: (key: string) => textures.set(key, texture(key)),
      remove: (key: string) => textures.delete(key),
    },
    putStands(): void {
      const t = texture(STANDS);
      t.customData = { boxes: Object.fromEntries(['jirafa', 'leon', 'leona', 'elefante-africano'].map((l) => [l, { top: 4, foot: 92 }])) };
      textures.set(STANDS, t);
    },
  };
  const put = (x: number, y: number, key: string, frame?: any): Thing => { const t = new Thing(scene, x, y, key, frame); scene.things.add(t); return t; };
  scene.add = { sprite: put, image: put, text: (x: number, y: number) => put(x, y, '__DEFAULT') };
  return scene;
}
const tick = (scene: any, ms = 16): void => { scene.time.now += ms; scene.events.emit('POST_UPDATE', scene.time.now, ms); };
/** Lo que se pintaría ahora mismo: de los de siempre, de las figuritas y de los de las hojas nuevas. */
const seen = (scene: any): { old: number; stand: number; sheet: number } => {
  const keys = [...scene.things].filter((t: Thing) => t.willRender({})).map((t: any) => t.texture.key as string);
  return { old: keys.filter((k) => k.startsWith('art-')).length, stand: keys.filter((k) => k === STANDS).length, sheet: keys.filter((k) => k.startsWith('3d-')).length };
};
const settle = (ms = 200): Promise<unknown> => vi.advanceTimersByTimeAsync(ms);
const art = (): any => ({
  animals: { jirafa: { frameHeight: 32 }, leon: { frameHeight: 32 }, 'elefante-africano': { frameHeight: 32 } },
  companions: { leon: { frameHeight: 32 } },
  dibujos3d: Object.fromEntries(Object.entries(SPECIES_FRAMES()).map(([name, frames]) => [name, { file: `${name}.webp`, frameWidth: 128, frameHeight: 128, frames, alto: 0.8, suelo: 0.9 }])),
});
const NEW = { old: 0, stand: 1, sheet: 0 };
const READY = { old: 0, stand: 0, sheet: 1 };

beforeEach(() => {
  vi.useFakeTimers();
  Object.assign(net, { ok: true, asked: [], waiting: [], hold: false });
  vi.stubGlobal('window', { location: { search: '?vista=b' } });
  setArt(art());
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); setArt(null); });

describe('en la jaula', () => {
  const near = (scene: any, base: any, distance = 0): void => stock3d(scene, [{ base, distance }]);

  it('conserva caja, origen, escala y orden del animal sin usar la hoja anterior', () => {
    const scene = newScene();
    const walker = createAnimal(scene, 'jirafa', 10, 20);
    const base = walker.object;
    expect([base.width, base.height, base.originX, base.originY]).toEqual([48, 48, 0.5, 0.75]);
    expect([base.getBottomCenter().x, base.getBottomCenter().y]).toEqual([10, 32]);
    const depth = base.depth;
    walker.moveTo(12, 24);
    expect(base.depth).toBeGreaterThan(depth);
    const portrait = animalPortrait(scene, 'jirafa', 100, 100, 200);
    expect([portrait.displayWidth, portrait.displayHeight]).toEqual([192, 192]);
  });

  it('al llegar de golpe, mientras carga: la figurita, nunca el de píxeles; al llegar la hoja, el bueno', async () => {
    const scene = newScene();
    scene.putStands();
    net.hold = true;
    const base = createAnimal(scene, 'jirafa', 10, 10).object;
    expect(seen(scene).old).toBe(0);
    near(scene, base);
    tick(scene);
    expect(seen(scene)).toEqual(NEW);
    net.waiting.forEach((go) => go());
    await settle();
    tick(scene);
    expect(seen(scene)).toEqual(READY);
  });

  it('si la hoja falla: sigue la figurita, y al reintentar llega el bueno', async () => {
    const scene = newScene();
    scene.putStands();
    net.ok = false;
    const base = createAnimal(scene, 'jirafa', 10, 10).object;
    near(scene, base);
    await settle();
    tick(scene);
    expect(seen(scene)).toEqual(NEW);
    net.ok = true;
    tick(scene, 11_000);
    near(scene, base);
    await settle();
    tick(scene);
    expect(seen(scene)).toEqual(READY);
  });

  it('al volver a una jaula cuya hoja se soltó: la figurita desde el primer instante, sin un hueco', async () => {
    const scene = newScene();
    scene.putStands();
    const full = art();
    full.dibujos3d['elefante-africano-paseo'].frameWidth = 5000;
    setArt(full);
    const base = createAnimal(scene, 'jirafa', 10, 10).object;
    near(scene, base);
    await settle();
    tick(scene);
    expect(seen(scene)).toEqual(READY);
    // Lejos y con el tope de memoria gastado por otro: se suelta.
    const other = createAnimal(scene, 'elefante-africano', 0, 0).object;
    stock3d(scene, [{ base: other, distance: 0 }, { base, distance: 1e5 }]);
    await settle(5000);
    (other as any).destroy();
    if (scene.textures.exists('3d-jirafa-paseo')) throw new Error('la prueba no ha soltado la hoja');
    expect(seen(scene)).toEqual(NEW);
    tick(scene);
    expect(seen(scene)).toEqual(NEW);
  });

  it('sin figuritas (también han fallado): nada, pero nunca el de píxeles', () => {
    const scene = newScene();
    createAnimal(scene, 'jirafa', 10, 10);
    tick(scene);
    expect(seen(scene)).toEqual({ old: 0, stand: 0, sheet: 0 });
  });

  it('las figuritas llegan tarde: salen en cuanto están', () => {
    const scene = newScene();
    createAnimal(scene, 'jirafa', 10, 10);
    tick(scene);
    scene.putStands();
    tick(scene);
    expect(seen(scene)).toEqual(NEW);
  });

  it('la figurita va con el animal: sitio, transparencia, y no se ve si él no se ve (lo monta alguien)', () => {
    const scene = newScene();
    scene.putStands();
    const base = createAnimal(scene, 'jirafa', 10, 10).object as any;
    base.setPosition(50, 60).setAlpha(0.25);
    tick(scene);
    const figure = [...scene.things].find((t: any) => t.texture.key === STANDS) as Thing;
    expect([figure.x, figure.alpha]).toEqual([50, 0.25]);
    expect(figure.y).toBeGreaterThan(60);
    base.setVisible(false);
    tick(scene);
    expect(seen(scene)).toEqual({ old: 0, stand: 0, sheet: 0 });
  });

  it.each(['leon', 'leona'])('%s, si su hoja falló al arrancar: la figurita, y la vuelve a pedir sola', async (who) => {
    const scene = newScene();
    scene.putStands();
    net.ok = false;
    if (who === 'leon') createAnimal(scene, 'leon', 10, 10);
    else createCompanion(scene, 'leon', 10, 10);
    await settle();
    tick(scene);
    expect(seen(scene)).toEqual(NEW);
    net.ok = true;
    await settle(15_000);
    tick(scene);
    expect(seen(scene)).toEqual(READY);
  });
});

describe('al comer, en el baño, en la camilla y al curarlo', () => {
  const portrait = (scene: any, species: any): any => animalPortrait(scene, species, 100, 100, 200);
  const windows: [string, (scene: any) => void][] = [
    ['comer', (scene) => void dressMealAnimal(scene, portrait(scene, 'jirafa'), 'jirafa', 'jirafa', false)],
    ['comer, el león', (scene) => void dressMealLion(scene, portrait(scene, 'leon'), 'leon', () => false)],
    ['curar', (scene) => void dressCareAnimal(scene, portrait(scene, 'jirafa'), 'jirafa', 'jirafa')],
    ['el baño', (scene) => void dressCleanAnimal(scene, portrait(scene, 'elefante-africano'), 'elefante-africano', 'elefante-africano', () => ({ step: 'cepillo', progress: 0, face: 'frente' }) as any, () => {})],
  ];
  it.each(windows)('%s: mientras carga y si falla, la figurita; después, el bueno', async (_name, open) => {
    const scene = newScene();
    scene.putStands();
    net.ok = false;
    open(scene);
    expect(seen(scene).old).toBe(0);
    await settle();
    tick(scene);
    expect(seen(scene)).toEqual(NEW);
    net.ok = true;
    await settle(15_000);
    tick(scene);
    expect(seen(scene).old).toBe(0);
    expect(seen(scene).stand).toBe(0);
    expect(seen(scene).sheet).toBeGreaterThan(0);
  });

  it('la hoja de comer del león se suelta al cerrar la ventana; si se abre otra enseguida, no se le va de debajo', async () => {
    const scene = newScene();
    scene.putStands();
    const open = (): any => { const base = portrait(scene, 'leon'); dressMealLion(scene, base, 'leon', () => false); return base; };
    const first = open();
    await settle();
    tick(scene);
    expect(seen(scene)).toEqual(READY);
    first.destroy();
    const second = open();
    await settle(5000);
    tick(scene);
    expect(scene.textures.exists('3d-leon-comida')).toBe(true);
    second.destroy();
    await settle(5000);
    expect(scene.textures.exists('3d-leon-comida')).toBe(false);
  });

  it('al cerrar la ventana a medias deja de pedir', async () => {
    const scene = newScene();
    net.ok = false;
    const base = portrait(scene, 'jirafa');
    dressCareAnimal(scene, base, 'jirafa', 'jirafa');
    await settle();
    base.destroy();
    const before = net.asked.length;
    await settle(60_000);
    expect(net.asked.length).toBeLessThanOrEqual(before + 1);
  });
});

describe('lo que no cambia', () => {
  it.each([
    ['con la vista de siempre', '?vista=a', (): any => art()],
    ['con la vista nueva y sin dibujos importados (GitHub)', '?vista=b', (): any => ({ ...art(), dibujos3d: {} })],
  ])('%s se usa el personaje provisional', (_name, search, manifest) => {
    vi.stubGlobal('window', { location: { search } });
    setArt(manifest());
    const scene = newScene();
    const base = createAnimal(scene, 'jirafa', 10, 10).object;
    tick(scene);
    expect(seen(scene)).toEqual({ old: 0, stand: 0, sheet: 0 });
    expect((base as any).texture.key).toBe('__DEFAULT');
    expect(frame3d(base)).toBeNull();
  });
});

describe('lo que acompaña a un animal que aún carga', () => {
  it('si deja de estar malito mientras falla su hoja, ya no la pide más', async () => {
    const scene = newScene();
    scene.putStands();
    const base = createAnimal(scene, 'jirafa', 10, 10).object as any;
    stock3d(scene, [{ base, distance: 0 }]);
    await settle();
    tick(scene);
    net.ok = false;
    base.setData('malito', true);
    tick(scene);
    await settle();
    expect(net.asked.at(-1)).toContain('jirafa-cuidado');
    base.setData('malito', false);
    tick(scene);
    const before = net.asked.length;
    await settle(60_000);
    expect(net.asked.length).toBe(before);
    expect(seen(scene)).toEqual(READY);
  });

  it('si su hoja de malito falla, la vuelve a pedir; mientras, sigue con el dibujo nuevo de sano', async () => {
    const scene = newScene();
    scene.putStands();
    const base = createAnimal(scene, 'jirafa', 10, 10).object as any;
    stock3d(scene, [{ base, distance: 0 }]);
    await settle();
    net.ok = false;
    base.setData('malito', true);
    tick(scene);
    await settle();
    tick(scene);
    expect(seen(scene)).toEqual(READY);
    net.ok = true;
    await settle(4000);
    tick(scene);
    expect(frame3d(base)).toMatch(/^(enfermo|estornuda)/);
  });
});
