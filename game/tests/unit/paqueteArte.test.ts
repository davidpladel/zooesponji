import { describe, expect, it, vi } from 'vitest';
import { aabProblems, MAPPING, R8_METADATA } from '../../scripts/aabRules';
import { queueArt } from '../../src/art/art';
import { parseManifest, type ArtManifest } from '../../src/art/manifest';
import { WALKING_ANIMAL_IDS } from '../../src/data/animals';

vi.mock('phaser', () => import('./phaserMock'));

const sheet = (file: string) => ({ file, frameWidth: 16, frameHeight: 16 });
const legacy = {
  version: 1,
  terrain: { file: 'terrain.png', columns: 16 },
  keeper: sheet('keeper.png'),
  shopkeeper: sheet('shopkeeper.png'),
  visitors: [sheet('visitor-0.png')],
  animals: Object.fromEntries(WALKING_ANIMAL_IDS.map((id) => [id, sheet(`animal-${id}.png`)])),
  decor: Object.fromEntries(['shop', 'tree', 'fountain', 'bush'].map((name) => [name, { file: `decor-${name}.png`, width: 16, height: 16 }])),
  props: {},
  foods: {},
  companions: {},
  vets: [],
  interior: {},
  dibujos3d: { 'cuidadora-parque': { ...sheet('3d-cuidadora-parque.webp'), frames: [] } },
  cosas: [],
};

describe('arte de la versión publicada', () => {
  it('el manifiesto de píxeles deja paso al 3D y el nuevo no admite hojas de píxeles', () => {
    expect(parseManifest(legacy)).toBeNull();
    expect(parseManifest({ version: 2, dibujos3d: legacy.dibujos3d })?.dibujos3d).toEqual(legacy.dibujos3d);
    expect(parseManifest({ version: 2, dibujos3d: { 'cuidadora-parque': { ...sheet('keeper.png'), frames: [] } } })).toBeNull();
  });

  it('la cola del cargador ignora las entradas de píxeles incluso si llegan a esa función', () => {
    vi.stubGlobal('window', { location: { search: '' } });
    try {
      const add = vi.fn();
      queueArt({ load: { image: add, spritesheet: add } } as never, legacy as unknown as ArtManifest);
      expect(add.mock.calls.map(([key]) => key)).toEqual(['3d-cuidadora-parque']);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('el AAB rechaza los dibujos antiguos y los mapas de desarrollo', () => {
    const root = 'base/assets/public/';
    const shipped = [R8_METADATA, MAPPING, `${root}art/3d-cuidadora-parque.webp`, `${root}assets/maps/zoo-grande.tmj`];
    expect(aabProblems(shipped, '')).toEqual([]);
    for (const legacy of ['art/animal-leon.png', 'art/pet-luna.png', 'art/parque3d-suelo.webp', 'assets/maps/zoo.tmj', 'assets/maps/test-map.tmj', 'assets/ui/title-bg.webp', 'assets/ui/hand.png']) {
      expect(aabProblems([...shipped, root + legacy], '')).toEqual([expect.stringContaining(legacy)]);
    }
  });
});
