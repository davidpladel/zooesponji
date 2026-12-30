import { describe, expect, it } from 'vitest';
import { parseManifest } from '../../src/art/manifest';
import { boardHop, cellsNear, gateOpen, parsePark3d } from '../../src/core/park3d';
import { alongLine, swimAt, windAt, WIND_MAX } from '../../src/core/parkWind';
import { ANIMAL_IDS } from '../../src/data/animals';

const image = (file: string) => ({ file, width: 940, height: 547 });
const park = () => ({
  suelo: { columnas: 4, filas: 3, ancho: 468, alto: 400, solape: 2, trozos: Array.from({ length: 12 }, (_, i) => image(`suelo-${i}.webp`)), lejos: image('lejos.webp') },
  laminas: [image('piezas-0.webp')],
  porPx: 4,
  piezas: { puerta: { l: 0, x: 2, y: 2, w: 130, h: 80, px: 65, py: 70 }, puerta_abierta: { l: 0, x: 140, y: 2, w: 130, h: 80, px: 65, py: 70 } },
  puestos: [{ p: 'puerta', x: 608, y: 568, rol: 'puerta', de: 'leon', abierta: 'puerta_abierta' }],
  quita: ['tree'],
});

describe('parque en 3D: o entero, o el de siempre', () => {
  it('lo acepta entero', () => expect(parsePark3d(park())?.puestos).toHaveLength(1));

  it.each([
    ['no está', undefined],
    ['falta un trozo de suelo', { ...park(), suelo: { ...park().suelo, trozos: park().suelo.trozos.slice(1) } }],
    ['falta el suelo en pequeño', { ...park(), suelo: { ...park().suelo, lejos: undefined } }],
    ['se coloca una pieza que no hay', { ...park(), puestos: [{ p: 'arco', x: 1, y: 1 }] }],
    ['la puerta no tiene dibujo abierta', { ...park(), puestos: [{ ...park().puestos[0], abierta: 'otra' }] }],
    ['una pieza dice una lámina que no hay', { ...park(), piezas: { ...park().piezas, puerta: { ...park().piezas.puerta, l: 3 } } }],
  ])('%s: sale el de siempre', (_name, value) => expect(parsePark3d(value)).toBeNull());

  it('si viene mal, el resto del arte se sigue usando', () => {
    const sheet = { file: 'x.png', frameWidth: 16, frameHeight: 16 };
    const small = { file: 'd.png', width: 16, height: 16 };
    const manifest = {
      version: 1,
      terrain: { file: 'terrain.png', columns: 85 },
      keeper: sheet,
      shopkeeper: sheet,
      visitors: [sheet],
      animals: Object.fromEntries(ANIMAL_IDS.map((id) => [id, sheet])),
      decor: { shop: small, fountain: small, tree: small, bush: small },
    };
    expect(parseManifest(manifest)?.parque3d).toBeNull();
    expect(parseManifest({ ...manifest, parque3d: { suelo: 1 } })?.parque3d).toBeNull();
    expect(parseManifest({ ...manifest, parque3d: park() })?.parque3d?.quita).toEqual(['tree']);
    // El del zoo grande va aparte: que falte uno no quita el otro.
    expect(parseManifest({ ...manifest, parque3d: park() })?.parque3dGrande).toBeNull();
    const big = parseManifest({ ...manifest, parque3dGrande: { ...park(), quita: ['lamp'] } });
    expect([big?.parque3d, big?.parque3dGrande?.quita]).toEqual([null, ['lamp']]);
  });
});

describe('lo que se mueve', () => {
  const vivo = () => ({
    agua: { 'rio-1': image('r1.webp'), 'rio-2': image('r2.webp'), cascada: { ...image('c.webp'), frames: 16, fps: 11 } },
    porPx: 2,
    dobla: { arbol: 1.7 },
    rios: [{ x: 380, y: 1128, ancho: 760, alto: 32 }],
    cascadas: [{ agua: 'cascada', x: 1640, y: 126, ancho: 48 }],
    patos: [{ p: ['puerta'], x: 1, y: 1, rx: 1, ry: 1, vuelta: 8000, fase: 0 }],
    mariposas: [],
    hojas: [],
    flota: ['barquita'],
    gira: { molino_aspas: 24 },
    ondea: { puerta: { p: ['puerta'], ms: 90 } },
    fuentes: [{ x: 792, y: 696, d: 716, ancho: 1, chorros: [[[0, 48], [18, 3]]] }],
  });
  it('entero, se usa', () => expect(parsePark3d({ ...park(), vivo: vivo() })?.vivo?.flota).toEqual(['barquita']));
  it('los tramos de un río con curvas y una cascada más pequeña también valen', () => {
    const curvo = { ...vivo(), rios: [{ x: 5, y: 5, ancho: 60, alto: 60, giro: 3.1, desde: 120 }], cascadas: [{ ...vivo().cascadas[0]!, e: 0.9 }] };
    expect(parsePark3d({ ...park(), vivo: curvo })?.vivo?.rios[0]?.giro).toBe(3.1);
  });
  it.each([
    ['falta una tira del río', { ...vivo(), agua: { 'rio-1': image('r1.webp') } }],
    ['una cascada sin sus dibujos', { ...vivo(), cascadas: [{ agua: 'otra', x: 1, y: 1, ancho: 1 }] }],
    ['una tela sin dibujos', { ...vivo(), ondea: { puerta: { p: ['tela'], ms: 90 } } }],
    ['un pato sin dibujos', { ...vivo(), patos: [{ ...vivo().patos[0]!, p: ['pato'] }] }],
  ])('%s: el parque sale, pero quieto', (_name, live) => {
    const parsed = parsePark3d({ ...park(), vivo: live });
    expect(parsed?.puestos).toHaveLength(1);
    expect(parsed?.vivo).toBeUndefined();
  });

  it('el dibujo del mapa es aparte: sin él, el parque sale igual', () => {
    expect(parsePark3d({ ...park(), plano: image('plano.webp') })?.plano?.file).toBe('plano.webp');
    const without = parsePark3d({ ...park(), plano: { file: 3 } });
    expect(without?.puestos).toHaveLength(1);
    expect(without).not.toHaveProperty('plano');
  });

  it('el agua de la fuente baja por su chorro, del caño al agua', () => {
    const jet = [[0, 48], [7, 52], [18, 3]] as const;
    expect([0, 0.25, 0.5, 1, 1.4].map((s) => alongLine(jet, s))).toEqual([[0, 48], [3.5, 50], [7, 52], [18, 3], [18, 3]]);
  });

  it('el viento nunca sopla al revés, y todo vuelve a su sitio', () => {
    for (let x = 0; x < 1872; x += 97) {
      const day = Array.from({ length: 200 }, (_, i) => windAt(x, 300, i * 60));
      expect(Math.min(...day)).toBeGreaterThan(0);
      expect(Math.max(...day)).toBeLessThanOrEqual(WIND_MAX);
      expect(Math.min(...day)).toBeLessThan(0.3);
    }
  });
  it('la racha llega antes a la izquierda que a la derecha', () => {
    const peak = (x: number): number => Array.from({ length: 520 }, (_, i) => i * 10).reduce((best, t) => (windAt(x, 0, t) > windAt(x, 0, best) ? t : best), 0);
    expect(peak(300)).toBeGreaterThan(peak(100));
  });
  it('un pato mira hacia donde nada', () => {
    const path = { x: 600, y: 1129, rx: 50, ry: 6, vuelta: 8000, fase: 0 };
    for (let t = 100; t < 8000; t += 370) {
      const [now, next] = [swimAt(path, t), swimAt(path, t + 5)];
      if (Math.abs(next.x - now.x) > 0.01) expect(now.left).toBe(next.x < now.x);
    }
  });
});

describe('solo lo que está cerca de la pantalla', () => {
  const { suelo } = park();
  it('en una esquina, un trozo', () => expect(cellsNear({ x: 0, y: 0, width: 300, height: 200 }, suelo)).toEqual([0]));
  it('en un cruce, los cuatro que se tocan', () => expect(cellsNear({ x: 400, y: 350, width: 200, height: 150 }, suelo)).toEqual([0, 1, 4, 5]));
  it('pide el de al lado antes de verlo', () => expect(cellsNear({ x: 140, y: 0, width: 300, height: 200 }, suelo)).toEqual([0, 1]));
  it('fuera del mapa, el del borde', () => expect(cellsNear({ x: 1900, y: 1250, width: 100, height: 100 }, suelo)).toEqual([11]));
  it('con la vista tumbada, en un móvil (390×303 px de mapa), nunca pasa de seis', () => {
    for (let x = 0; x <= 1872 - 390; x += 30) for (let y = 0; y <= 1200 - 303; y += 30) expect(cellsNear({ x, y, width: 390, height: 303 }, suelo).length).toBeLessThanOrEqual(6);
  });
});

describe('la puerta se abre a quien la cruza', () => {
  const gate = { x: 608, y: 568 };
  it('en la puerta y al salir, abierta', () => {
    expect(gateOpen(gate, [{ x: 600, y: 560 }])).toBe(true);
    expect(gateOpen(gate, [{ x: 610, y: 590 }])).toBe(true);
  });
  it('lejos, por dentro o por el camino, cerrada', () => {
    expect(gateOpen(gate, [{ x: 608, y: 500 }])).toBe(false);
    expect(gateOpen(gate, [{ x: 650, y: 568 }])).toBe(false);
    expect(gateOpen(gate, [])).toBe(false);
  });
});

describe('el tablero con el mapa da un saltito para llamarla', () => {
  const heights = (away: number) => Array.from({ length: 700 }, (_, i) => boardHop(i * 10, away));

  it('cerca, salta un poco cada pocos segundos y casi todo el rato está quieto', () => {
    const near = heights(40);
    expect(Math.max(...near)).toBeGreaterThan(3);
    expect(Math.max(...near)).toBeLessThanOrEqual(4);
    expect(Math.min(...near)).toBeGreaterThanOrEqual(0);
    expect(near.filter((h) => h === 0).length).toBeGreaterThan(near.length * 0.8);
  });

  it('lejos, quieto', () => {
    expect(Math.max(...heights(200))).toBe(0);
  });
});
