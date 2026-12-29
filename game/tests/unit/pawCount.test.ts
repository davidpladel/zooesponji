import { describe, expect, it } from 'vitest';
import { pawCount, pawLayout, pawRoom } from '../../src/core/pawCount';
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

  it('en la sala en 3D no llegan a las de al lado (peanas cada 56) ni se salen por abajo, tampoco con dos filas', () => {
    // 1,65 es la escala de 568×320: del cartel del precio de las peanas de delante al borde quedan unos 18 px de la sala.
    for (const s of [1.65, 2, 3, 4]) {
      for (const max of new Set(PEN_IDS.map(penCapacity))) {
        const { size, gap, width } = pawLayout(max, pawRoom(max, true) * s);
        const rows = pawCount(0, max, false).length;
        expect(width, `${max} a ${s}`).toBeLessThanOrEqual(42 * s);
        expect(rows * size + (rows - 1) * gap, `${max} a ${s}`).toBeLessThanOrEqual(17 * s);
        expect(size, `${max} a ${s}`).toBeGreaterThanOrEqual(10);
      }
    }
  });

  it('caben en su sitio, sin tocarse, para cualquier recinto y también en 568×320', () => {
    for (const s of [1.4, 2, 3, 4]) {
      for (const max of new Set(PEN_IDS.map(penCapacity))) {
        const room = pawRoom(max, false) * s;
        const { size, gap, width } = pawLayout(max, room);
        expect(width, `${max} a ${s}`).toBeLessThanOrEqual(room);
        expect(size, `${max} a ${s}`).toBeGreaterThanOrEqual(9);
        expect(gap).toBeGreaterThanOrEqual(1);
      }
    }
  });
});
