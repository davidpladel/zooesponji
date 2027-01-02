import { describe, expect, it } from 'vitest';
import { parseManifest } from '../../src/art/manifest';

const valid = () => ({ version: 2 });

describe('parseManifest', () => {
  it('retratos: sin ellos, o mal hechos, el resto del arte sigue valiendo', () => {
    const retratos = { file: 'retratos.webp', width: 512, height: 256, lado: 256, pie: 250, nombres: ['leon', 'cabra'] };
    expect(parseManifest({ ...valid(), retratos })?.retratos).toEqual(retratos);
    expect(parseManifest(valid())?.retratos).toBeNull();
    for (const bad of [{ ...retratos, lado: 0 }, { ...retratos, nombres: [3] }, { file: 'retratos.webp' }, 'x']) {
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
    for (const bad of ['x', [a, { ...b, lado: 0 }], [{ ...a, nombres: [3] }], [{ ...b, punta: { mano: [2, 0] } }], [{ file: 'retratos.webp' }]]) {
      const m = parseManifest({ ...valid(), cosas: bad });
      expect(m).not.toBeNull();
      expect(m!.cosas).toEqual([]);
    }
  });
});
