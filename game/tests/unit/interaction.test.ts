import { describe, expect, it } from 'vitest';
import { approachTile, gateAtDoorstep, isDropOnTarget, nearestWithin, rectContains, rectsDistance, rectsOverlap, tapBodyDistance, tapDistance, tappedBody } from '../../src/core/interaction';
import { gridFromAscii } from './helpers';

const gates = [
  { penId: 'leon', tile: { x: 10, y: 11 } },
  { penId: 'cabra', tile: { x: 29, y: 11 } },
];

describe('gateAtDoorstep', () => {
  it('pisando el camino justo delante de la puerta (de 2 casillas)', () => {
    expect(gateAtDoorstep({ x: 10, y: 12 }, gates)?.penId).toBe('leon');
    expect(gateAtDoorstep({ x: 11, y: 12 }, gates)?.penId).toBe('leon');
    expect(gateAtDoorstep({ x: 10, y: 10 }, gates)?.penId).toBe('leon'); // puerta de un recinto de abajo
  });

  it('null a un lado o más lejos', () => {
    expect(gateAtDoorstep({ x: 12, y: 12 }, gates)).toBeNull();
    expect(gateAtDoorstep({ x: 9, y: 12 }, gates)).toBeNull();
    expect(gateAtDoorstep({ x: 10, y: 13 }, gates)).toBeNull();
    expect(gateAtDoorstep({ x: 10, y: 11 }, gates)).toBeNull();
  });
});

describe('rectContains / isDropOnTarget', () => {
  const rect = { x: 100, y: 100, width: 50, height: 50 };

  it('punto dentro', () => {
    expect(rectContains(rect, { x: 125, y: 125 })).toBe(true);
  });

  it('bordes incluidos', () => {
    expect(rectContains(rect, { x: 150, y: 150 })).toBe(true);
  });

  it('punto fuera', () => {
    expect(rectContains(rect, { x: 90, y: 125 })).toBe(false);
  });

  it('soltar cerca cuenta gracias al margen', () => {
    expect(isDropOnTarget({ x: 90, y: 125 }, rect, 20)).toBe(true);
    expect(isDropOnTarget({ x: 60, y: 125 }, rect, 20)).toBe(false);
  });
});

describe('approachTile', () => {
  // Recinto en tiles (0..2, 0..2) = px (0,0)-(48,48); puerta en (1,2); camino debajo en (1,3).
  const grid = gridFromAscii(['xxx', 'xxx', 'x.x', 'x.x']);
  const rect = { x: 0, y: 0, width: 48, height: 48 };

  it('devuelve la casilla transitable de fuera del recinto', () => {
    expect(approachTile({ x: 1, y: 2 }, rect, 16, grid)).toEqual({ x: 1, y: 3 });
  });

  it('null si no hay salida', () => {
    expect(approachTile({ x: 1, y: 2 }, rect, 16, gridFromAscii(['xxx', 'xxx', 'x.x', 'xxx']))).toBeNull();
  });
});

describe('nearestWithin', () => {
  const items = [
    { id: 'a', x: 0, y: 0 },
    { id: 'b', x: 10, y: 0 },
  ];

  it('da el más cercano dentro del radio', () => {
    expect(nearestWithin(items, { x: 7, y: 0 }, 14)?.id).toBe('b');
  });

  it('da null si ninguno está dentro del radio', () => {
    expect(nearestWithin(items, { x: 50, y: 0 }, 14)).toBeNull();
    expect(nearestWithin([], { x: 0, y: 0 }, 14)).toBeNull();
  });
});

describe('tapDistance', () => {
  const feet = { x: 100, y: 100 };

  it('en un animal pequeño es la distancia a sus pies', () => {
    expect(tapDistance(feet, 7, { x: 103, y: 96 })).toBeCloseTo(5);
  });

  it('en uno grande se toca el cuerpo: el centro sube y el radio crece', () => {
    // Jirafa (radio 16): tocar 20 px por encima de los pies cuenta como tocarla de lleno.
    expect(tapDistance(feet, 16, { x: 100, y: 80 })).toBeLessThanOrEqual(14);
    // A un animal pequeño ese mismo toque no le llega.
    expect(tapDistance(feet, 7, { x: 100, y: 80 })).toBeGreaterThan(14);
  });
});

describe('tappedBody', () => {
  const caballo = { id: 'canela', x: 100, y: 100, radius: 11, tall: 39 };
  const gallina = { id: 'kika', x: 102, y: 108, radius: 7 };
  const id = (bodies: readonly (typeof caballo | (typeof gallina & { tall?: number }))[], x: number, y: number): string | undefined => tappedBody(bodies, { x, y }, 14)?.id;

  it('a uno alto se le toca la cara; con el dibujo de siempre, ahí no hay nadie', () => {
    expect(id([caballo], 104, 65)).toBe('canela');
    expect(id([{ ...gallina, ...{ id: 'canela', x: 100, y: 100, radius: 11 } }], 104, 65)).toBeUndefined();
    expect(tapBodyDistance({ x: 100, y: 100, radius: 11 }, { x: 100, y: 80 })).toBe(tapDistance({ x: 100, y: 100 }, 11, { x: 100, y: 80 }));
  });
  it('la gallina que tiene delante se lleva su toque; más arriba, el caballo', () => {
    for (const tall of [undefined, 13]) {
      expect(id([caballo, { ...gallina, tall }], 101, 101)).toBe('kika');
      expect(id([{ ...gallina, tall }, caballo], 101, 75)).toBe('canela');
    }
  });
  it('la que tiene detrás asoma por un lado: ahí se la toca a ella', () => {
    expect(id([caballo, { ...gallina, x: 122, y: 94 }], 124, 90)).toBe('kika');
  });
  it('fuera del alcance del dedo, nadie; entre dos, el más cercano', () => {
    expect(id([caballo], 100, 40)).toBeUndefined();
    expect(id([caballo], 130, 90)).toBeUndefined();
    expect(id([{ ...gallina, id: 'a', x: 0, y: 0 }, { ...gallina, id: 'b', x: 20, y: 0 }], 11, 0)).toBe('b');
  });
});

it('rectsDistance: 0 si se tocan; si no, en línea recta, también en diagonal', () => {
  const a = { x: 0, y: 0, width: 100, height: 50 };
  expect(rectsDistance(a, { x: 90, y: 40, width: 20, height: 20 })).toBe(0);
  expect(rectsDistance(a, { x: 130, y: 0, width: 20, height: 20 })).toBe(30);
  expect(rectsDistance({ x: 130, y: 90, width: 20, height: 20 }, a)).toBe(50);
});

describe('rectsOverlap', () => {
  const view = { x: 100, y: 100, width: 200, height: 100 };

  it('dentro, a medias y fuera', () => {
    expect(rectsOverlap(view, { x: 150, y: 120, width: 20, height: 20 })).toBe(true);
    expect(rectsOverlap(view, { x: 290, y: 190, width: 50, height: 50 })).toBe(true);
    expect(rectsOverlap(view, { x: 320, y: 100, width: 50, height: 50 })).toBe(false);
  });

  it('con margen entra lo que está cerca del borde', () => {
    expect(rectsOverlap(view, { x: 320, y: 100, width: 50, height: 50 }, 32)).toBe(true);
  });
});
