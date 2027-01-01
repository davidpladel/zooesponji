import { describe, expect, it } from 'vitest';
import { parseManifest, resolveLook } from '../../src/art/manifest';
import { ANIMAL_IDS } from '../../src/data/animals';

const sheet = (w: number, h: number) => ({ file: 'x.png', frameWidth: w, frameHeight: h });
const image = { file: 'd.png', width: 16, height: 16 };

function valid() {
  return {
    version: 1,
    terrain: { file: 'terrain.png', columns: 85 },
    keeper: sheet(16, 32),
    shopkeeper: sheet(16, 32),
    visitors: [sheet(16, 32)],
    animals: { ...Object.fromEntries(ANIMAL_IDS.map((id) => [id, sheet(16, 16)])), leon: sheet(24, 24), pantera: sheet(24, 24), panda: sheet(32, 32) },
    decor: { shop: image, fountain: image, tree: image, bush: image },
  };
}

describe('parseManifest', () => {
  it('parque (2.13.0): opcional (manifiestos de antes) y, si está, bien formado', () => {
    expect(parseManifest(valid())?.parque).toEqual({});
    const pavo = { file: 'parque-pavo.png', width: 96, height: 160 };
    expect(parseManifest({ ...valid(), parque: { pavo } })?.parque.pavo).toEqual(pavo);
    expect(parseManifest({ ...valid(), parque: { pavo: { file: 'x.png' } } })).toBeNull();
  });

  it('retratos: sin ellos, o mal hechos, el resto del arte sigue valiendo', () => {
    const retratos = { file: 'retratos.webp', width: 512, height: 256, lado: 256, pie: 250, nombres: ['leon', 'cabra'] };
    expect(parseManifest({ ...valid(), retratos })?.retratos).toEqual(retratos);
    expect(parseManifest(valid())?.retratos).toBeNull();
    for (const bad of [{ ...retratos, lado: 0 }, { ...retratos, nombres: [3] }, { file: 'x' }, 'x']) {
      const m = parseManifest({ ...valid(), retratos: bad });
      expect(m).not.toBeNull();
      expect(m!.retratos).toBeNull();
    }
  });

  it('cosas: sin ellas, o con una hoja mal hecha, ninguna, y el resto del arte sigue valiendo', () => {
    const a = { file: 'cosas-a.webp', width: 384, height: 192, lado: 192, nombres: ['manzana', 'pan'] };
    const b = { file: 'cosas-b.webp', width: 256, height: 128, lado: 128, nombres: ['mano', 'moneda0'], punta: { mano: [0.43, 0.07] } };
    expect(parseManifest({ ...valid(), cosas: [a, b] })?.cosas).toEqual([{ ...a, punta: {} }, b]);
    expect(parseManifest(valid())?.cosas).toEqual([]);
    for (const bad of ['x', [a, { ...b, lado: 0 }], [{ ...a, nombres: [3] }], [{ ...b, punta: { mano: [2, 0] } }], [{ file: 'x' }]]) {
      const m = parseManifest({ ...valid(), cosas: bad });
      expect(m).not.toBeNull();
      expect(m!.cosas).toEqual([]);
    }
  });

  it('acepta un manifiesto completo', () => {
    expect(parseManifest(valid())?.animals.panda.frameWidth).toBe(32);
  });

  it('acepta props, comidas y acompañantes opcionales', () => {
    const m = parseManifest({
      ...valid(),
      props: { acacia: image },
      foods: { zanahoria: image },
      companions: { leon: sheet(24, 24) },
    });
    expect(m?.props.acacia?.width).toBe(16);
    expect(m?.foods.zanahoria?.file).toBe('d.png');
    expect(m?.companions.leon?.frameWidth).toBe(24);
  });

  it('mascotas: opcionales (manifiestos de antes) y, si están, bien formadas', () => {
    expect(parseManifest(valid())?.pets).toEqual({});
    expect(parseManifest({ ...valid(), pets: { luna: sheet(16, 16) } })?.pets.luna?.frameWidth).toBe(16);
    expect(parseManifest({ ...valid(), pets: { luna: { file: 'luna.png' } } })).toBeNull();
  });

  it('veterinarios: opcionales (manifiestos de antes) y, si están, bien formados', () => {
    expect(parseManifest(valid())?.vets).toEqual([]);
    expect(parseManifest({ ...valid(), vets: [sheet(16, 16), sheet(16, 16)] })?.vets).toHaveLength(2);
    expect(parseManifest({ ...valid(), vets: [{ file: 'vet.png' }] })).toBeNull();
    expect(parseManifest({ ...valid(), vets: 'no' })).toBeNull();
  });

  it('sin props ni comidas sigue siendo válido', () => {
    const m = parseManifest(valid());
    expect(m?.props).toEqual({});
    expect(m?.foods).toEqual({});
  });

  it('acepta piezas animadas (fotogramas y fps)', () => {
    const m = parseManifest({ ...valid(), props: { pond: { ...image, frames: 3, fps: 4 }, rock: image } });
    expect(m?.props.pond).toEqual({ ...image, frames: 3, fps: 4 });
    expect(m?.props.rock?.frames).toBeUndefined();
  });

  it('rechaza una pieza animada con fotogramas no válidos', () => {
    expect(parseManifest({ ...valid(), props: { pond: { ...image, frames: 0, fps: 4 } } })).toBeNull();
  });

  it('rechaza un prop mal formado', () => {
    expect(parseManifest({ ...valid(), props: { roto: { file: 'x.png' } } })).toBeNull();
  });

  it.each([
    ['null', null],
    ['versión distinta', { ...valid(), version: 2 }],
    ['falta un animal', { ...valid(), animals: { leon: sheet(24, 24) } }],
    ['frame sin tamaño', { ...valid(), keeper: { file: 'k.png' } }],
    ['falta decoración', { ...valid(), decor: { shop: image } }],
    ['sin visitantes', { ...valid(), visitors: [] }],
  ])('rechaza: %s', (_label, value) => {
    expect(parseManifest(value)).toBeNull();
  });
  it('acepta piezas de interior opcionales', () => {
    const m = parseManifest({ ...valid(), interior: { counter: image } });
    expect(m?.interior.counter?.width).toBe(16);
    expect(parseManifest(valid())?.interior).toEqual({});
  });

  it('rechaza una pieza de interior mal formada', () => {
    expect(parseManifest({ ...valid(), interior: { counter: { file: 'x.png' } } })).toBeNull();
  });

  it('conserva las hojas de aspectos además de las de especie', () => {
    const m = parseManifest({ ...valid(), animals: { ...valid().animals, 'cabra-gordi': sheet(16, 16) } });
    expect(m?.animals['cabra-gordi']?.frameWidth).toBe(16);
  });

  it('sigue siendo válido sin hojas de aspectos: bastan las de especie', () => {
    expect(parseManifest(valid())).not.toBeNull();
  });

  it('rechaza una hoja de aspecto mal formada', () => {
    expect(parseManifest({ ...valid(), animals: { ...valid().animals, 'cabra-gordi': { file: 1 } } })).toBeNull();
  });
});

describe('resolveLook', () => {
  it('usa el aspecto si su hoja está en el manifiesto', () => {
    const m = parseManifest({ ...valid(), animals: { ...valid().animals, 'cabra-gordi': sheet(16, 16) } });
    expect(resolveLook(m, 'cabra-gordi', 'cabra')).toBe('cabra-gordi');
  });

  it('cae a la hoja de la especie si falta la del aspecto', () => {
    expect(resolveLook(parseManifest(valid()), 'cabra-gordi', 'cabra')).toBe('cabra');
  });

  it('sin arte devuelve la especie', () => {
    expect(resolveLook(null, 'cabra-gordi', 'cabra')).toBe('cabra');
  });
});
