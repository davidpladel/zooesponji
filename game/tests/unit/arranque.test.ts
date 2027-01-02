import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ArtManifest } from '../../src/art/manifest';
import { heavyArt, queueArt } from '../../src/art/art';
import { AudioSystem, MUSIC_KEY, loadMusic, queueAudio } from '../../src/systems/audio';

/** Lo que se carga antes de la portada: en el Redmi tardaba unos 6 s en salir el botón de jugar (David, 2026-12-30). */
vi.mock('phaser', () => import('./phaserMock'));

const sheet = (file: string) => ({ file, frameWidth: 16, frameHeight: 16 });
const image = (file: string) => ({ file, width: 48, height: 64 });
const art = (over: object = {}): ArtManifest =>
  ({
    version: 2,
    cosas: [], pecera: null, retratos: null,
    dibujos3d: Object.fromEntries(['leon-paseo', 'leona-paseo', 'leon-comida', 'leona-comida', 'cuidadora-parque', 'monta-cuidadora'].map((n) => [n, { ...sheet(`3d-${n}.webp`), frames: [] }])),
    parque3dGrande: { suelo: { lejos: image('parque3d-grande-lejos.webp') }, laminas: [image('parque3d-grande-lamina-0.webp')], piezas: {}, quita: ['banco'], quitaDentro: true },
    salas: {},
    ...over,
  }) as unknown as ArtManifest;

/** Los ficheros que pediría el cargador. */
function asked(m: ArtManifest): string[] {
  const files: string[] = [];
  const add = (_key: string, url: string): void => void files.push(url.replace(/^art\//, '').replace(/\?.*$/, ''));
  queueArt({ load: { image: add, spritesheet: add } } as never, m);
  return files;
}
const at = (search: string): void => void vi.stubGlobal('window', { location: { search } });
beforeEach(() => at('?vista=b&mapa=grande'));
afterEach(() => void vi.unstubAllGlobals());

describe('dibujos antes de la portada, con la vista nueva', () => {
  it('no se carga lo que no se pinta: comida de los leones, muebles y veterinarios de siempre, jinetes y decorado de siempre', () => {
    const files = asked(art());
    for (const old of ['3d-leon-comida.webp', '3d-leona-comida.webp', 'interior-floor.png', 'vet-0.png', 'montada.png', 'visitante-1.png', 'prop-banco.png', 'prop-viejo.png']) expect(files).not.toContain(old);
  });

  it('sí lo que hace falta: la cuidadora y el suelo del parque', () => {
    const files = asked(art());
    expect(files).toEqual(['3d-cuidadora-parque.webp', 'parque3d-grande-lejos.webp']);
  });

  it('las láminas del parque y los leones andando van aparte, una sola vez', () => {
    const heavy = heavyArt(art()).map(({ url }) => url.replace(/^art\//, '').replace(/\?.*$/, ''));
    expect(heavy.sort()).toEqual(['3d-leon-paseo.webp', '3d-leona-paseo.webp', 'parque3d-grande-lamina-0.webp']);
    expect(asked(art()).filter((file) => heavy.includes(file))).toEqual([]);
  });

  it('sin parque 3D, sigue cargando la cuidadora', () => {
    expect(asked(art({ parque3dGrande: null }))).toEqual(['3d-cuidadora-parque.webp']);
  });
});

it('con el mapa pequeño se omite el suelo del zoo grande', () => {
  at('?vista=a&mapa=antes');
  expect(asked(art())).toEqual(['3d-cuidadora-parque.webp']);
});

describe('la música llega con la portada ya puesta', () => {
  const setup = (decodeAudio: boolean) => {
    const heard: ((key: string) => void)[] = [];
    const music = { isPlaying: false, isPaused: false, play: vi.fn(), pause: vi.fn(), resume: vi.fn() };
    const cached = new Set<string>();
    const sound = {
      on: (_: string, fn: (key: string) => void) => void heard.push(fn), off: vi.fn(), add: () => music, play: vi.fn(),
      ...(decodeAudio && { decodeAudio: vi.fn((key: string) => { cached.add(key); heard.forEach((fn) => fn(key)); }) }),
    };
    const game = { sound, cache: { audio: { exists: (key: string) => cached.has(key) } }, device: { audio: { ogg: true } } };
    return { game: game as never, sound, music, audio: new AudioSystem(() => null) };
  };

  it('no va en la cola del arranque, y suena al llegar si ya se ha tocado la pantalla', async () => {
    const { game, sound, music, audio } = setup(true);
    const keys: string[] = [];
    queueAudio({ sound, load: { audio: (key: string) => void keys.push(key) } } as never);
    expect(keys.length).toBeGreaterThan(10);
    expect(keys).not.toContain(MUSIC_KEY);
    vi.stubGlobal('fetch', async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) }));
    audio.unlock();
    await loadMusic(game, audio);
    expect(music.play).toHaveBeenCalledTimes(1);
  });

  it('si no llega, se juega sin ella', async () => {
    const { game, music, audio } = setup(true);
    vi.stubGlobal('fetch', async () => { throw new Error('sin fichero'); });
    audio.unlock();
    await expect(loadMusic(game, audio)).resolves.toBeUndefined();
    expect(music.play).not.toHaveBeenCalled();
  });

  it('sin Web Audio sigue en la cola, como antes', () => {
    const keys: string[] = [];
    queueAudio({ sound: setup(false).sound, load: { audio: (key: string) => void keys.push(key) } } as never);
    expect(keys).toContain(MUSIC_KEY);
  });
});
