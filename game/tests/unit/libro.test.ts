import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setArt } from '../../src/art/art';
import { BOOK_PAGES } from '../../src/data/book';
import { BookScene } from '../../src/scenes/BookScene';
import { STANDS } from '../../src/world/standIn';

/**
 * El libro sin navegador: qué dibujos y qué textos pondría en cada página. David, 2026-12-28: sin números de página en ningún sitio, y con la
 * vista nueva nunca un animal de píxeles, tampoco mientras llegan los retratos o si fallan.
 */
vi.mock('phaser', () => import('./phaserMock'));
const now = vi.hoisted(() => ({ texts: [] as string[], full: false }));
vi.mock('../../src/ui/text', () => ({ addUiText: (scene: any, x: number, y: number, text: string) => { now.texts.push(text); return scene.put('texto', x, y); } }));
vi.mock('../../src/ui/widgets', () => {
  const image = (scene: any): unknown => scene.put('menu', 0, 0);
  return { addCloseBadge: image, addPanel: image, addPillButton: image, addRibbonTitle: image, addVeil: image, coinImage: image, pillImage: image, tileImage: image, restartOnResize: () => {}, setRibbonText: () => {} };
});
vi.mock('../../src/ui/cosas', () => ({ cosa: (scene: any, name: string) => scene.put(`cosa-${name}`, 0, 0), cosaTexture: (_s: unknown, name: string) => `cosa-${name}` }));
vi.mock('../../src/systems/session', async () => {
  const { initialState: start } = await import('../../src/core/economy');
  const { PEN_IDS: ids, PENS: pens } = await import('../../src/data/pens');
  const all = Object.fromEntries(ids.map((id) => [id, pens[id].residents.length]));
  return { getSession: () => ({ state: now.full ? { ...start(), luna: true, counts: all } : start(), book: { page: null, seen: [], opened: true } }) };
});

/* eslint-disable @typescript-eslint/no-explicit-any */
const RETRATOS = 'madera-retratos';
const LOOKS = ['leon', 'leona', 'luna', 'delfin', 'delfin-ola', 'pantera', 'cabra-gordi'];
/** Un dibujo de mentira: acepta todo lo que le pidan y recuerda de qué textura es. */
function thing(key: string, x: number, y: number): any {
  const own: any = { key, x, y, width: 32, height: 32, displayWidth: 32, displayHeight: 32, originX: 0.5, scaleY: 1, depth: 0, tint: null, gone: false };
  own.getTopRight = () => ({ x: 0, y: 0 });
  own.getData = () => undefined;
  own.setTint = (c: number) => { own.tint = c; return proxy; };
  own.destroy = () => { own.gone = true; };
  const proxy: any = new Proxy(own, { get: (t, k) => (k in t ? t[k] : typeof k === 'string' && k !== 'then' ? () => proxy : undefined), set: (t, k, v) => { t[k] = v; return true; } });
  return proxy;
}
function newBook(ready: { portraits?: boolean; stands?: boolean } = {}): any {
  const scene: any = new (BookScene as any)();
  const things: any[] = [];
  const has = (key: string): boolean => (key === RETRATOS ? !!ready.portraits : key === STANDS ? !!ready.stands : /^(art-|madera-suelo|cosa-|logo)/.test(key));
  const put = (key: string, x: number, y: number): any => { const t = thing(key, x, y); things.push(t); return t; };
  Object.assign(scene, {
    put, things,
    add: { image: (x: number, y: number, key: string) => put(key, x, y), sprite: (x: number, y: number, key: string) => put(key, x, y), text: (x: number, y: number, s: string) => put(`emoji-${s}`, x, y), rectangle: (x: number, y: number) => put('raya', x, y), graphics: () => put('puntos', 0, 0) },
    tweens: { add: () => {}, killTweensOf: () => {} },
    scale: { width: 800, height: 400 },
    children: { moveBelow: () => {} },
    textures: {
      exists: has,
      get: () => ({ has: (look: string) => LOOKS.includes(look), customData: { boxes: Object.fromEntries(LOOKS.map((l) => [l, { top: 4, foot: 92 }])) } }),
      getFrame: () => null,
    },
    panel: { x: 50, y: 40, width: 700, height: 340, centerX: 400, centerY: 210, right: 750, bottom: 380 },
    ribbon: thing('cartel', 0, 0),
    arrows: [thing('flecha', 0, 0), thing('flecha', 0, 0)],
    pages: [...BOOK_PAGES],
    content: [],
  });
  return scene;
}
/** Abre la página `id` y dice de qué son los dibujos que quedan a la vista. */
function open(id: string, ready?: Parameters<typeof newBook>[0]): any[] {
  const scene = newBook(ready);
  scene.index = scene.pages.findIndex((p: { id: string }) => p.id === id);
  scene.paintPage();
  return scene.things.filter((t: any) => !t.gone);
}
const pixels = (things: any[]): string[] => things.map((t) => t.key as string).filter((k) => /^(art-(animal|companion|keeper|prop)|emoji-)/.test(k));
const manifest = (extra: object = {}): any => ({
  animals: Object.fromEntries(['leon', 'cabra-gordi', 'cabra', 'pantera'].map((l) => [l, { frameHeight: 32 }])),
  companions: { leon: { frameHeight: 32 } }, props: { 'park-gate': {} }, foods: {}, dibujos3d: { 'leon-paseo': {} },
  retratos: { file: 'r.webp', width: 1024, height: 1024, lado: 256, pie: 230, nombres: LOOKS }, ...extra,
});

beforeEach(() => {
  now.texts = [];
  now.full = false;
  vi.stubGlobal('window', { location: { search: '?vista=b' } });
  setArt(manifest());
});
afterEach(() => { vi.unstubAllGlobals(); setArt(null); });

describe('con la vista nueva, en el libro no sale nunca un animal de píxeles', () => {
  // Bills (animal), Sasha (su compañera), Noche (sin conseguir), un delfín, Luna y la cuidadora.
  const who = [['bills', 'leon'], ['sasha', 'leona'], ['noche', 'pantera'], ['burbuja', 'delfin'], ['luna', 'luna']] as const;

  it.each(who)('%s, mientras llegan los retratos o si fallan: su figurita', (id) => {
    const seen = open(id, { stands: true });
    expect(pixels(seen)).toEqual([]);
    expect(seen.filter((t) => t.key === STANDS)).toHaveLength(1);
  });
  it.each(who)('%s, si tampoco hay figuritas: solo el suelo', (id) => {
    const seen = open(id);
    expect(pixels(seen)).toEqual([]);
    expect(seen.some((t) => t.key.startsWith('madera-suelo'))).toBe(true);
  });
  it.each(who)('%s, con los retratos: el retrato y ninguna figurita', (id) => {
    const seen = open(id, { portraits: true, stands: true });
    expect(pixels(seen)).toEqual([]);
    expect(seen.filter((t) => t.key === RETRATOS)).toHaveLength(1);
    expect(seen.filter((t) => t.key === STANDS)).toHaveLength(0);
  });
  it('la figurita del que falta va en silueta', () => {
    expect(open('noche', { stands: true }).find((t) => t.key === STANDS).tint).not.toBeNull();
    expect(open('bills', { stands: true }).find((t) => t.key === STANDS).tint).toBeNull();
  });
  it('ni la cuidadora ni la entrada de píxeles, si faltan sus dibujos', () => {
    for (const id of ['mary', 'story']) expect(pixels(open(id, { stands: true })), id).toEqual([]);
  });
  it('la portadilla de un capítulo, sin medallones: tampoco', () => {
    expect(pixels(open('chapter-centro', { stands: true }))).toEqual([]);
  });
});

describe('lo que no cambia', () => {
  it.each([['la vista de siempre', '?vista=a', {}], ['la vista nueva sin dibujos importados (GitHub)', '?vista=b', { dibujos3d: {} }]])('%s: el animal se reconoce por su emoji', (_name, search, extra) => {
    vi.stubGlobal('window', { location: { search } });
    setArt(manifest(extra));
    expect(pixels(open('bills', { stands: true }))).toEqual(['emoji-🦁']);
  });
});

describe('el libro no lleva números de página (David, 2026-12-28)', () => {
  it.each([['?vista=a', false], ['?vista=a', true], ['?vista=b', false], ['?vista=b', true]] as const)('en ninguna página (vista «%s», todo comprado: %s)', (search, full) => {
    vi.stubGlobal('window', { location: { search } });
    now.full = full;
    for (const page of BOOK_PAGES) {
      if (page.role) continue; // El índice y las portadillas cuentan animales, no páginas.
      now.texts = [];
      open(page.id, { stands: true });
      expect(now.texts.filter((s) => /^\d+\D+\d+$/.test(s)), page.id).toEqual([]);
    }
  });
  it('los puntitos se quedan', () => {
    expect(open('gordi', { portraits: true }).some((t) => t.key === 'puntos')).toBe(true);
  });
});

