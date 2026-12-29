import { describe, expect, it } from 'vitest';
import { tileCenter, type Vec } from '../../src/core/movement';
import { findPath, isWalkable, type Point, type WalkGrid } from '../../src/core/pathfinding';
import { parsePlan, type RoomPlan } from '../../src/core/roomPlan';
import { aquariumInterior, aquariumSpots, clinicSpots, entryOf, roomComplete, roomGrid, shopSpots, tileOf } from '../../src/core/roomSpots';
import { BACK_SLOTS, ROOM_SLOTS } from '../../src/core/shopEntries';
import { PEDESTAL_REACH, approachPoint, onDoorMat, productInReach } from '../../src/core/shopWalk';

/** Los sitios de verdad de las salas (`art-work/interiores-3d/salas`), con medidas redondas: GitHub no tiene los dibujos. */
const base = { tam: [344, 192], pared: 62, lados: [[38, 62], [0, 212]], campo: [-60, -60, 464, 312], luces: [] };
const stand = (x: number, y: number) => ({ x, y, pie: [x, y - 5] });
const piece = (pieza: string, x: number, y: number) => ({ pieza, x, y, pintada: true });
const read = (raw: { medidas: Record<string, number[]> }): RoomPlan => parsePlan(raw, new Set(Object.keys(raw.medidas)))!;

const shop = {
  ...base,
  medidas: { mostrador: [84, 40], gorrero: [22, 50], postales: [18, 40], jirafa_grande: [26, 50], barril: [18, 24], cajas: [34, 26], perchero: [20, 40], cesto: [26, 24], globos: [22, 60], estanteria_libro: [34, 40], peana: [50, 30] },
  sitios: [
    piece('mostrador', 60, 112), piece('gorrero', 304, 112), piece('postales', 100, 120), piece('jirafa_grande', 34, 142), piece('barril', 313, 127), piece('cajas', 50, 182),
    { ...piece('perchero', 288, 74), desde: 6 }, { ...piece('cesto', 318, 178), desde: 6 }, { ...piece('globos', 22, 170), desde: 13 }, piece('estanteria_libro', 202, 66),
  ],
  peanas: [[152, 100], [207, 100], [262, 100], [124, 150], [180, 150], [236, 150], [292, 150]].map(([x, y]) => stand(x!, y!)),
  peana: { caida: 6 }, tendero: [58, 96], libro: [202, 66], puerta: [204, 185], peluches: { leon: [98, 30] }, huecos: { leon: [98, 32] }, rellenos: { taza: [0, 1] },
};
const clinic = {
  ...base,
  medidas: { mostrador: [80, 40], camilla: [74, 40], bascula: [64, 90], rincon: [40, 40], maceta_panda: [24, 30], maceta_leon: [24, 30] },
  sitios: [piece('mostrador', 60, 109), piece('bascula', 281, 112), piece('rincon', 312, 160), piece('maceta_panda', 24, 186), piece('maceta_leon', 318, 188)],
  camas: [stand(98, 148), stand(208, 148)], camilla: { dx: 3, dy: 8 }, pivote: [281, 40], giro_aguja: [0.5, 0.8], puerta: [172, 184],
  veterinarios: { 'vet-hombre': { x: 49, y: 91, alto: 46 }, 'vet-mujer': { x: 72, y: 94, alto: 43 } },
};
const aquarium = {
  ...base,
  medidas: { marco: [190, 60], roca_coral: [40, 36], alga_maceta: [22, 40], banco_ola: [56, 24], boya: [26, 30], ancla: [26, 30] },
  sitios: [piece('marco', 172, 63), piece('roca_coral', 66, 78), piece('roca_coral', 278, 78), piece('alga_maceta', 40, 84), piece('alga_maceta', 304, 84), piece('banco_ola', 108, 160), piece('banco_ola', 236, 160), piece('boya', 24, 178), piece('ancla', 318, 178)],
  cristal: [84, 6, 176, 43], visitantes: [[116, 100], [142, 106], [220, 100], [246, 108]], mira: [180, 120], puerta: [172, 184],
};

const reaches = (grid: WalkGrid, from: Point, to: Vec): boolean => findPath(grid, tileOf(from), tileOf(to)) !== null;

describe('los sitios de las salas en 3D', () => {
  it('se leen del plano; sin alguno, la sala no vale', () => {
    const plans = { tienda: shop, clinica: clinic, acuario: aquarium };
    for (const [name, raw] of Object.entries(plans)) expect(roomComplete(name, read(raw)), name).toBe(true);
    for (const key of ['peanas', 'peana', 'tendero', 'libro', 'peluches', 'huecos', 'rellenos']) expect(roomComplete('tienda', read({ ...shop, [key]: undefined })), key).toBe(false);
    for (const key of ['camas', 'camilla', 'veterinarios', 'pivote', 'giro_aguja']) expect(roomComplete('clinica', read({ ...clinic, [key]: undefined })), key).toBe(false);
    for (const key of ['cristal', 'visitantes', 'mira']) expect(roomComplete('acuario', read({ ...aquarium, [key]: undefined })), key).toBe(false);
    expect(roomComplete('otra', read(shop))).toBe(false);
  });

  it('la tienda: siete peanas, las tres primeras detrás, y a todas se llega desde la puerta', () => {
    const plan = read(shop);
    const { stands, book, shopkeeper } = shopSpots(plan)!;
    expect(stands).toHaveLength(ROOM_SLOTS);
    const [back, front] = [stands.slice(0, BACK_SLOTS), stands.slice(BACK_SLOTS)];
    expect(Math.max(...back.map((p) => p.y))).toBeLessThan(Math.min(...front.map((p) => p.y)));
    const grid = roomGrid(plan, stands, plan.medidas.peana![0]);
    const entry = entryOf(plan.puerta);
    expect(isWalkable(grid, tileOf(plan.puerta).x, tileOf(plan.puerta).y)).toBe(true);
    expect(isWalkable(grid, tileOf(entry).x, tileOf(entry).y)).toBe(true);
    // Al acabar de entrar no se está ya encima del felpudo: si no, saldría sola.
    expect(onDoorMat(entry, plan.puerta)).toBe(false);
    // Ni al lado de una peana: se abriría «¡Comprar!» sin haber tocado nada, tapando los animales de detrás.
    expect(productInReach(entry, stands)).toBeNull();
    stands.forEach((p, i) => {
      const at = approachPoint(grid, p)!;
      expect(Math.hypot(at.x - p.x, at.y - p.y), `peana ${i}`).toBeLessThanOrEqual(PEDESTAL_REACH);
      expect(productInReach(at, stands), `peana ${i}`).toBe(i);
      expect(reaches(grid, plan.puerta, at), `peana ${i}`).toBe(true);
    });
    // Y a la estantería del libro; detrás del mostrador, no.
    expect(reaches(grid, plan.puerta, { x: book.x, y: book.y + 12 })).toBe(true);
    expect(isWalkable(grid, tileOf(shopkeeper).x, tileOf(shopkeeper).y)).toBe(false);
  });

  it('la clínica: se llega a las dos camas y a la báscula', () => {
    const plan = read(clinic);
    const { stands, vets } = clinicSpots(plan)!;
    const grid = roomGrid(plan, stands, plan.medidas.camilla![0]);
    stands.forEach((p, i) => {
      const at = approachPoint(grid, p)!;
      expect(productInReach(at, stands)).toBe(i);
      expect(reaches(grid, plan.puerta, at), `cama ${i}`).toBe(true);
    });
    expect(reaches(grid, plan.puerta, { x: 264, y: 136 })).toBe(true);
    expect(vets.map((v) => v.height)).toEqual([46, 43]);
  });

  it('el acuario: se llega al cristal, y los visitantes a su sitio', () => {
    const plan = read(aquarium);
    const inside = aquariumInterior(plan, aquariumSpots(plan)!);
    const grid = roomGrid(plan, [], 0);
    expect(inside.windows[0]).toMatchObject({ x: 180, y: 120, tank: 'delfines' });
    for (const to of [...inside.windows, ...inside.visitors]) expect(reaches(grid, plan.puerta, to), `${to.x},${to.y}`).toBe(true);
  });

  it('no se anda por la pared ni por fuera de los lados, que se abren hacia delante', () => {
    const grid = roomGrid(read(aquarium), [], 0);
    for (let y = 0; y < grid.height; y++)
      for (let x = 0; x < grid.width; x++) {
        const c = tileCenter({ x, y }, 16);
        const side = 38 - ((c.y - 62) * 38) / 150;
        if (c.y < 62 || c.x < side || c.x > 344 - side) expect(isWalkable(grid, x, y), `${x},${y}`).toBe(false);
      }
  });
});
