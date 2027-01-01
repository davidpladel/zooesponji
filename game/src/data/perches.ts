import type { PerchPiece } from '../core/perch';
import type { PenId } from './pens';

/**
 * A qué se suben los animales en el zoo grande. Las repisas salen de `repisas.json` (repo privado), que lo escriben las piezas de Blender: si se
 * rehace una pieza, se copian otra vez. Las entradas, a mano: en suelo libre, al lado de la pieza (lo vigila `perch.test.ts`).
 */
const montana: PerchPiece = {
  ledges: [[-55, -10, 10], [-27, -3, 21], [5, 5, 34], [34, -3, 23], [57, -11, 11], [15, 24, 50]],
  ways: [
    { from: { x: -66, y: 12 }, steps: [[0, 'salta'], [1, 'salta'], [2, 'salta'], [5, 'salta']] },
    { from: { x: 66, y: 12 }, steps: [[4, 'salta'], [3, 'salta']] },
  ],
  atMost: 3,
};
/** El suelo de la cueva es llano: se entra andando hasta la paja. */
const cueva: PerchPiece = { ledges: [[0, 0, 1]], ways: [{ from: { x: 0, y: 14 }, steps: [[0, 'anda']] }], atMost: 1 };
const trunk = (gait: 'salta' | 'anda'): PerchPiece => ({
  ledges: [[-22, 0, 18], [0, 0, 19], [22, 0, 20]],
  ways: [
    { from: { x: -48, y: 4 }, steps: [[0, gait], [1, 'anda'], [2, 'anda']], to: { x: 48, y: 4 }, rests: [1] },
    { from: { x: 48, y: 4 }, steps: [[2, gait], [1, 'anda'], [0, 'anda']], to: { x: -48, y: 4 }, rests: [1] },
  ],
  atMost: 1,
});
const tarimas: PerchPiece = {
  ledges: [[-19, 0, 17], [17, 4, 30]],
  ways: [{ from: { x: -58, y: -2 }, steps: [[0, 'anda'], [1, 'anda']] }],
  atMost: 2,
};
/** La roca de los leones: la peña de al lado y la losa de arriba. */
const roca: PerchPiece = { ledges: [[4, 0, 36], [-31, 2, 21]], ways: [{ from: { x: -46, y: 10 }, steps: [[1, 'salta'], [0, 'salta']] }], atMost: 2 };

/** El asiento del columpio: sube de un salto y se sienta. Lo que se mece lo pone `world/PandaToys.ts`. */
const columpio: PerchPiece = {
  ledges: [[0, 0, 12]],
  ways: [{ from: { x: -38, y: 6 }, steps: [[0, 'salta']] }, { from: { x: 38, y: 6 }, steps: [[0, 'salta']] }],
  atMost: 1,
};

/** Por los escalones de piedra: primero el peldaño de abajo y luego lo alto. */
const loma: PerchPiece = { ledges: [[-13, 5, 21], [24, 2, 10]], ways: [{ from: { x: 50, y: 22 }, steps: [[1, 'salta'], [0, 'salta']] }], atMost: 2 };
/** De fardo en fardo, del bajo al alto. */
const fardos: PerchPiece = {
  ledges: [[-20, -3, 8], [0, 0, 17], [18, 1, 25]],
  ways: [{ from: { x: -42, y: 4 }, steps: [[0, 'salta'], [1, 'salta'], [2, 'salta']] }],
  atMost: 1,
};

/** Por jaula: el tamaño de cada pieza es el del mapa (`recintos_grandes.py`). */
export const PERCHES: Partial<Record<PenId, Readonly<Record<string, { size: number; piece: PerchPiece }>>>> = {
  cabra: { montana_cabras: { size: 1, piece: montana }, cueva_honda: { size: 1, piece: cueva }, tronco_puente: { size: 0.9, piece: trunk('salta') } },
  panda: { plataforma_panda: { size: 1, piece: tarimas }, columpio_panda: { size: 1, piece: columpio }, tronco_puente: { size: 0.75, piece: trunk('salta') } },
  ovejas: { loma_ovejas: { size: 1, piece: loma }, fardos: { size: 1, piece: fardos } },
  leon: { roca_leones: { size: 1.05, piece: roca } },
};
