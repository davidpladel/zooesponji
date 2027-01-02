import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseManifest } from '../../src/art/manifest';
import { ATTENDANT_FRAMES, AttendantLife } from '../../src/core/attendant';
import { breath, frameOf, parsePlan } from '../../src/core/roomPlan';
import { shopSpots } from '../../src/core/roomSpots';
import { ROOM_SLOTS } from '../../src/core/shopEntries';
import { FILLERS } from '../../src/core/shopSights';
import { PEN_IDS, PENS } from '../../src/data/pens';

const light = { imagen: 'luz', x: 1, y: 2, tam: 1, capa: 'pared', orden: 0, de: 0.4, a: 0.8, ms: 4000, fase: 0, desde: 0 };
const plan = {
  tam: [320, 192], pared: 64, lados: [[38, 62], [0, 212]], campo: [-60, -60, 440, 312], puerta: [100, 184], medidas: { mesa: [48, 32], movil: [20, 22] }, medidasLuz: { luz: [64, 64] }, dibujos: { movil: 2 }, tumbadas: [],
  sitios: [{ pieza: 'mesa', x: 10, y: 90 }, { pieza: 'movil', x: 5, y: 20, desde: 6 }, { pieza: 'alfombra', x: 1, y: 1 }], luces: [light],
  peluches: { leon: [1, 2] }, tendero: { sitio: [48, 92], alto: 46 },
};
const drawings = new Set(['mesa', 'movil0', 'movil1', 'luz']);

describe('el plano de una sala', () => {
  it('se lee, y lo que va pintado en el fondo no se pone suelto', () => {
    const read = parsePlan(plan, drawings)!;
    expect(read.sitios.map((s) => s.pieza)).toEqual(['mesa', 'movil']);
    expect(read.medidas.luz).toEqual([64, 64]);
    expect(read.grupos).toEqual({ peluches: { leon: [1, 2] } });
    expect(read.puerta).toEqual({ x: 100, y: 184 });
    expect([frameOf(read, 'mesa', 3), frameOf(read, 'movil', 3)]).toEqual(['mesa', 'movil1']);
  });
  it('mal hecho o sin sus luces, no vale: la sala sale lisa', () => {
    for (const bad of [null, 'x', { ...plan, campo: [1] }, { ...plan, lados: [[1, 2]] }, { ...plan, puerta: undefined }, { ...plan, tam: 3 }, { ...plan, medidas: { mesa: [1] } }, { ...plan, sitios: [{ pieza: 'mesa' }] }, { ...plan, luces: [{ ...light, ms: 'x' }] }, { ...plan, luces: [{ ...light, imagen: 'otra' }] }]) {
      expect(parsePlan(bad, drawings)).toBeNull();
    }
  });
  it('las luces van y vuelven entre sus dos puntos, y quietas se quedan en medio', () => {
    const l = { de: 0.4, a: 0.8, ms: 4000, fase: 0 };
    expect(breath(l, 0)).toBeCloseTo(0.4);
    expect(breath(l, 2000)).toBeCloseTo(0.8);
    expect(breath(l, 4000)).toBeCloseTo(0.4);
    expect(breath({ ...l, fase: 0.5 }, 0)).toBeCloseTo(0.8);
    expect(breath(l, null)).toBeCloseTo(0.6);
  });
});

describe('las salas del manifiesto', () => {
  const base = { file: 'a.png', frameWidth: 24, frameHeight: 24 };
  it('la que está mal no entra; las demás, sí', () => {
    const image = { file: 'sala-prueba.webp', width: 10, height: 10 };
    const good = { ...image, fondo: image, recortes: Object.fromEntries([...drawings].map((d) => [d, [0, 0, 1, 1]])), plano: { ...plan, cristal: [84, 6, 176, 43], mira: [180, 120], visitantes: [[116, 100]] } };
    const file = 'public/art/manifest.json';
    if (!existsSync(file)) return; // Hace falta un manifiesto entero: GitHub no tiene los dibujos.
    const whole = JSON.parse(readFileSync(file, 'utf8')) as object;
    const read = (salas: unknown): string[] => Object.keys(parseManifest({ ...whole, salas })!.salas);
    expect(base.file && read({ acuario: good, clinica: { ...good, plano: 3 } })).toEqual(['acuario']);
    expect(read({ acuario: { ...good, recortes: { mesa: [1] } }, tienda: good })).toEqual([]); // A la tienda le faltan sus peanas.
    expect([read(undefined), read('x')]).toEqual([[], []]);
  });
  it('la tienda importada lleva todo lo que el juego pide', () => {
    const file = 'public/art/manifest.json';
    const tienda = existsSync(file) ? parseManifest(JSON.parse(readFileSync(file, 'utf8')))?.salas.tienda : null;
    if (!tienda) return;
    const names = Object.keys(tienda.recortes);
    const slots = Object.keys(tienda.plano.grupos.peluches!);
    expect(names).toEqual(expect.arrayContaining([
      'peana', 'luz_peana', 'estanteria_libro', 'estanteria_hueco', ...FILLERS,
      ...slots.map((s) => `peluche-${s}`), ...ATTENDANT_FRAMES.map((f) => `tendero-${f}`), 'tendero-pie-bajando0',
    ]));
    expect([...slots].sort()).toEqual([...PEN_IDS.map((id) => PENS[id].residents[0]!.species), 'luna'].sort());
    expect(shopSpots(tienda.plano)!.stands).toHaveLength(ROOM_SLOTS);
  });
  it('la clínica importada lleva todo lo que el juego pide', () => {
    const file = 'public/art/manifest.json';
    const clinica = existsSync(file) ? parseManifest(JSON.parse(readFileSync(file, 'utf8')))?.salas.clinica : null;
    if (!clinica) return;
    const vets = ['vet-hombre-', 'vet-mujer-'].flatMap((v) => [...ATTENDANT_FRAMES, 'pie-bajando0'].map((f) => v + f));
    expect(Object.keys(clinica.recortes)).toEqual(expect.arrayContaining(['camilla', 'aguja', 'pez0', 'pez1', 'pez2', 'pez3', ...vets]));
    const placed = clinica.plano.sitios.map((s) => s.pieza);
    expect(placed).toEqual(expect.arrayContaining(['bascula', 'aguja', 'pez', 'mostrador', 'rincon']));
    // Las camillas las pone la escena, con su animal encima.
    expect(placed).not.toContain('camilla');
  });
});

describe('quien atiende', () => {
  it('respira y parpadea; saluda tres veces y vuelve', () => {
    const life = new AttendantLife(true);
    const seen = new Set<string>();
    for (let t = 0; t < 4000; t += 20) seen.add(life.update(20).name);
    expect([...seen].sort()).toEqual(['parpadea0', 'quieto0', 'quieto1', 'quieto2', 'quieto3']);
    life.wave();
    expect(life.update(20).name).toBe('saluda0');
    for (let t = 0; t < 1700; t += 20) life.update(20);
    expect(life.update(20).name).toMatch(/^(quieto|parpadea)/);
  });
  it('se vuelve hacia la cuidadora un rato, y si no tiene ese dibujo se queda de frente', () => {
    const life = new AttendantLife(true);
    life.lookAt('right');
    expect(life.update(20)).toEqual({ name: 'pie-bajando0', flip: true });
    expect(life.update(2000).name).not.toBe('pie-bajando0');
    const still = new AttendantLife(false);
    still.lookAt('left');
    expect(still.update(20).name).not.toBe('pie-bajando0');
  });
});
