import { describe, expect, it } from 'vitest';
import { pawCount, pawLayout } from '../../src/core/pawCount';
import { PEN_IDS, penCapacity } from '../../src/data/pens';

const drawn = (rows: boolean[][]): string[] => rows.map((r) => r.map((on) => (on ? '●' : '○')).join(''));

describe('huellitas de la tienda', () => {
  it('rellenas las que se tienen y vacías las que faltan', () => {
    expect(drawn(pawCount(1, 5, false))).toEqual(['●○○○○']);
    expect(drawn(pawCount(5, 5, false))).toEqual(['●●●●●']);
    expect(drawn(pawCount(1, 2, false))).toEqual(['●○']);
  });

  it('con ocho, dos filas de cuatro', () => {
    expect(drawn(pawCount(3, 8, false))).toEqual(['●●●○', '○○○○']);
    expect(drawn(pawCount(6, 8, false))).toEqual(['●●●●', '●●○○']);
  });

  it('en árabe se rellenan de derecha a izquierda', () => {
    expect(drawn(pawCount(1, 5, true))).toEqual(['○○○○●']);
    expect(drawn(pawCount(6, 8, true))).toEqual(['●●●●', '○○●●']);
  });

  it('caben en su sitio, sin tocarse, para cualquier recinto y también en 568×320', () => {
    for (const s of [1.4, 2, 3, 4]) {
      for (const max of new Set(PEN_IDS.map(penCapacity))) {
        const room = 36 * s;
        const { size, gap, width } = pawLayout(max, room);
        expect(width, `${max} a ${s}`).toBeLessThanOrEqual(room);
        expect(size, `${max} a ${s}`).toBeGreaterThanOrEqual(9);
        expect(gap).toBeGreaterThanOrEqual(1);
      }
    }
  });
});
