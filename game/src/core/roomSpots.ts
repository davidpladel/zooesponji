import { tileCenter } from './movement';
import { createGrid, type Point, type WalkGrid } from './pathfinding';
import type { RoomPlan, XY } from './roomPlan';
import type { AquariumInterior } from './tiledmap';

/** Los sitios de cada sala en 3D, sacados de su plano (sin Phaser). Todo en px de la sala. */

const T = 16;
type Loose = Record<string, unknown>;
const isObject = (v: unknown): v is Loose => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isList = (v: unknown, n: number): v is number[] => Array.isArray(v) && v.length === n && v.every(isNumber);
const point = ([x, y]: readonly number[]): Point => ({ x: x!, y: y! });

/** Una peana o una camilla: su base y dónde pisa el animal. */
export interface Stand extends Point {
  foot: Point;
}

const stands = (v: unknown): Stand[] | null =>
  Array.isArray(v) && v.length > 0 && v.every((p) => isObject(p) && isNumber(p.x) && isNumber(p.y) && isList(p.pie, 2))
    ? v.map((p: { x: number; y: number; pie: XY }) => ({ x: p.x, y: p.y, foot: point(p.pie) }))
    : null;

export interface ShopSpots {
  /** Las siete: tres detrás y cuatro delante. */
  stands: Stand[];
  /** De la base de la peana al borde de abajo de su dibujo. */
  drop: number;
  shopkeeper: Point;
  /** La estantería donde se esconde el libro. */
  book: Point;
  /** Los rellenos de las estanterías: el hueco de cada peluche y lo que se le suma. */
  holes: Record<string, XY>;
  fillers: Record<string, XY>;
}

export function shopSpots({ datos, grupos }: RoomPlan): ShopSpots | null {
  const at = stands(datos.peanas);
  const { peana, tendero, libro } = datos;
  if (!at || !isObject(peana) || !isNumber(peana.caida) || !isList(tendero, 2) || !isList(libro, 2) || !grupos.peluches || !grupos.huecos || !grupos.rellenos) return null;
  return { stands: at, drop: peana.caida, shopkeeper: point(tendero), book: point(libro), holes: grupos.huecos, fillers: grupos.rellenos };
}

export interface ClinicSpots {
  stands: Stand[];
  /** De la base de la cama al centro del lado de abajo de su dibujo. */
  bed: Point;
  vets: { at: Point; height: number }[];
  /** El centro de giro de la aguja: en la sala y dentro de su dibujo (de 0 a 1). */
  needle: { at: Point; origin: Point };
}

export function clinicSpots({ datos }: RoomPlan): ClinicSpots | null {
  const at = stands(datos.camas);
  const { camilla, veterinarios, pivote, giro_aguja } = datos;
  if (!at || !isObject(camilla) || !isNumber(camilla.dx) || !isNumber(camilla.dy) || !isObject(veterinarios) || !isList(pivote, 2) || !isList(giro_aguja, 2)) return null;
  const vets = ['vet-hombre', 'vet-mujer'].flatMap((name) => {
    const v = veterinarios[name];
    return isObject(v) && isNumber(v.x) && isNumber(v.y) && isNumber(v.alto) ? [{ at: { x: v.x, y: v.y }, height: v.alto }] : [];
  });
  if (vets.length < 2) return null;
  return { stands: at, bed: { x: camilla.dx, y: camilla.dy }, vets, needle: { at: point(pivote), origin: point(giro_aguja) } };
}

export interface AquariumSpots {
  glass: { x: number; y: number; w: number; h: number };
  /** Delante del cristal: desde ahí se abre la pecera. */
  look: Point;
  visitors: Point[];
}

export function aquariumSpots({ datos }: RoomPlan): AquariumSpots | null {
  const { cristal, mira, visitantes } = datos;
  if (!isList(cristal, 4) || !isList(mira, 2) || !Array.isArray(visitantes) || visitantes.length === 0 || !visitantes.every((v) => isList(v, 2))) return null;
  const [x, y, w, h] = cristal as [number, number, number, number];
  return { glass: { x, y, w, h }, look: point(mira), visitors: visitantes.map(point) };
}

/** El acuario, como lo lee su escena. */
export function aquariumInterior(plan: RoomPlan, spots: AquariumSpots): AquariumInterior {
  return { door: plan.puerta, doorTile: tileOf(plan.puerta), windows: [{ ...spots.look, tile: tileOf(spots.look), tank: 'delfines' }], benches: [], visitors: spots.visitors };
}

/** ¿Está en el plano todo lo que esa sala necesita? */
export function roomComplete(name: string, plan: RoomPlan): boolean {
  const read = new Map<string, (p: RoomPlan) => object | null>([['tienda', shopSpots], ['clinica', clinicSpots], ['acuario', aquariumSpots]]).get(name);
  return Boolean(read?.(plan));
}

export const tileOf = (p: Point): Point => ({ x: Math.floor(p.x / T), y: Math.floor(p.y / T) });

/** Donde acaba el paseo de entrada: justo pasado el felpudo, y sin llegar a tener una peana a mano. */
export const entryOf = (door: Point): Point => ({ x: door.x, y: door.y - 13 });

/** Aire que se deja con la pared, y lo que ocupa hacia el fondo un mueble que se apoya en el suelo. */
const WALL_GAP = 8;
const DEEP = 11;
const FRONT = 5;

/**
 * Por dónde se anda: el suelo entre las paredes, que se abren hacia delante, menos los muebles. `stands`, las peanas o las camillas, que
 * miden `standWidth`. Una casilla se pisa si su centro queda libre. Lo que llega con los recintos cuenta desde el principio.
 */
export function roomGrid(plan: RoomPlan, blocks: readonly Point[], standWidth: number): WalkGrid {
  const { tam: [w, h], pared, lados: [[ax, ay], [bx, by]] } = plan;
  const boxes = blocks.map((p) => ({ x: p.x, half: standWidth / 2 - 1, top: p.y - DEEP, bottom: p.y + FRONT + 3 }));
  for (const { pieza, x, y } of plan.sitios) {
    if (y <= pared + WALL_GAP + 3 || plan.tumbadas.includes(pieza)) continue;
    // Detrás del mostrador no se entra: es el sitio de quien atiende.
    boxes.push({ x, half: plan.medidas[pieza]![0] / 2 - 2, top: pieza === 'mostrador' ? 0 : y - DEEP, bottom: y + FRONT });
  }
  return createGrid(Math.floor(w / T), Math.floor(h / T), (tx, ty) => {
    const c = tileCenter({ x: tx, y: ty }, T);
    const side = ax + ((c.y - ay) * (bx - ax)) / (by - ay) + WALL_GAP;
    if (c.y < pared + WALL_GAP || c.x < side || c.x > w - side) return false;
    return !boxes.some((b) => Math.abs(c.x - b.x) < b.half && c.y > b.top && c.y < b.bottom);
  });
}
