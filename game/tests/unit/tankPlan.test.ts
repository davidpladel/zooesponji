import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseManifest } from '../../src/art/manifest';
import { frameSize, LAYERS, parseTank, placeFish, placeTank, swimFish, type TankArt } from '../../src/core/tankPlan';
import { AQUARIUM_PEN, PENS } from '../../src/data/pens';

const image = (width: number, height: number) => ({ file: 'x.webp', width, height });
const sheet = { file: 'd.webp', frameWidth: 240, frameHeight: 160, frames: ['nada0'] };
const valid = () => ({
  delfines: { delfin: { ...sheet, mini: { ...sheet, frameWidth: 96, frameHeight: 64 }, morro: { nada0: [21, 90] } } },
  capas: { ...Object.fromEntries(LAYERS.map((l) => [l, image(96, 256)])), aire: image(1024, 256), fondo: image(1024, 576), coral_izq: image(480, 320), coral_der: image(480, 320) },
  juguetes: { ...image(512, 128), lado: 128, orden: ['pescado', 'pelota', 'aro_detras', 'aro_delante'] },
  cristal: image(768, 324),
  corales: { alto: 0.46, ancho_max: 0.34 },
  corales_der: { alto: 0.6, ancho_max: 0.3 },
  peces: { file: 'p.webp', frameWidth: 128, frameHeight: 96, frames: ['payaso', 'amarillo', 'rosa', 'azul', 'menta', 'tortuga'], ancho: { payaso: 0.04, amarillo: 0.042, rosa: 0.034, azul: 0.047, menta: 0.03, tortuga: 0.075 } },
  algas: [{ pieza: 'alga1', x: 0.01, alto: 0.68 }, { pieza: 'alga2', x: 0.99, alto: 0.62 }],
});

describe('los dibujos de la pecera en 3D', () => {
  it('completos valen; si falta o está mal algo, ninguno', () => {
    expect(parseTank(valid())).not.toBeNull();
    const v = valid();
    const bad: unknown[] = [
      undefined, null, 'x', [], {},
      { ...v, delfines: {} },
      { ...v, delfines: { delfin: sheet } },
      { ...v, delfines: { delfin: { ...v.delfines.delfin, morro: { nada0: [1] } } } },
      { ...v, delfines: { delfin: { ...v.delfines.delfin, frames: [] } } },
      { ...v, capas: { ...v.capas, alga3: undefined } },
      { ...v, juguetes: { ...v.juguetes, lado: 0 } },
      { ...v, cristal: null },
      { ...v, corales: { alto: 0.4 } },
      { ...v, corales_der: undefined },
      { ...v, peces: undefined },
      { ...v, peces: { ...v.peces, ancho: { payaso: 0.04 } } },
      { ...v, algas: [{ pieza: 'otra', x: 0.1, alto: 0.4 }] },
    ];
    for (const b of bad) expect(parseTank(b), JSON.stringify(b)?.slice(0, 80)).toBeNull();
  });

  it.each([[1280, 600], [568, 250], [390, 700]])('en %i x %i cubre todo, sin deformar nada, con los corales en las esquinas', (w, h) => {
    const art = parseTank(valid()) as TankArt;
    const surface = h * 0.18;
    const placed = placeTank(art, w, h, surface);
    for (const p of placed) expect(p.w / p.h, p.layer).toBeCloseTo(art.capas[p.layer].width / art.capas[p.layer].height, 5);
    const of = (l: string) => placed.find((p) => p.layer === l)!;
    for (const [l, tall] of [['aire', surface], ['fondo', h - surface]] as const) {
      expect(of(l).w).toBeGreaterThanOrEqual(w - 1e-6);
      expect(of(l).h).toBeGreaterThanOrEqual(tall - 1e-6);
    }
    expect(of('coral_izq').x - of('coral_izq').w / 2).toBeCloseTo(0);
    expect(of('coral_der').x + of('coral_der').w / 2).toBeCloseTo(w);
    // De pie tampoco se juntan: queda sitio en medio para nadar.
    expect(of('coral_izq').w + of('coral_der').w).toBeLessThan(w * 0.7);
    for (const p of placed.filter((one) => one.layer.startsWith('alga'))) {
      expect(p.x - p.w / 2).toBeGreaterThanOrEqual(-1e-6);
      expect(p.x + p.w / 2).toBeLessThanOrEqual(w + 1e-6);
    }
  });

  it.each([[1280, 600], [568, 250], [390, 700]])('en %i x %i los peces de fondo nadan dentro del agua, y al llegar al borde se dan la vuelta', (w, h) => {
    const surface = h * 0.18;
    const shoal = placeFish(parseTank(valid()) as TankArt, w, h, surface);
    expect(shoal).toHaveLength(8);
    for (let fish of shoal) {
      expect(fish.y - fish.w * 0.375, fish.name).toBeGreaterThan(surface);
      expect(fish.y + fish.w * 0.375, fish.name).toBeLessThan(h);
      const seen = new Set<number>();
      for (let i = 0; i < 3000; i++) {
        fish = swimFish(fish, w, 100);
        seen.add(fish.dir);
        expect(fish.x).toBeGreaterThanOrEqual(fish.w / 2);
        expect(fish.x).toBeLessThanOrEqual(w - fish.w / 2);
      }
      expect(seen.size, fish.name).toBe(2);
    }
  });

  it('con el móvil de pie, las algas se quedan a los lados: no tapan el centro', () => {
    const art = parseTank({ ...valid(), algas: [{ pieza: 'alga1', x: 0.03, alto: 0.8 }, { pieza: 'alga3', x: 0.14, alto: 0.5 }, { pieza: 'alga1', x: 0.975, alto: 0.82 }, { pieza: 'alga3', x: 0.865, alto: 0.47 }] }) as TankArt;
    for (const [w, h] of [[360, 780], [390, 700]] as const)
      for (const p of placeTank(art, w, h, h * 0.18).filter((one) => one.layer.startsWith('alga'))) {
        const inner = p.x < w / 2 ? p.x + p.w / 2 : w - (p.x - p.w / 2);
        expect(inner, `${w}x${h} ${p.layer}`).toBeLessThan(w * 0.33);
      }
  });

  it('un cuadro encogido guarda su forma y nunca se queda en nada', () => {
    expect(frameSize(sheet, 120)).toEqual([120, 80]);
    expect(frameSize(sheet, 0.2)).toEqual([1, 1]);
  });

  it('los importados tienen a los cuatro delfines', () => {
    const file = 'public/art/manifest.json';
    if (!existsSync(file)) return; // GitHub no tiene los dibujos.
    const art = parseManifest(JSON.parse(readFileSync(file, 'utf8')))?.pecera;
    if (!art) return;
    for (const r of PENS[AQUARIUM_PEN].residents) expect(art.delfines[r.look], r.id).toBeDefined();
    expect(art.juguetes.orden).toEqual(expect.arrayContaining(['pelota', 'aro_detras', 'aro_delante']));
  });
});
