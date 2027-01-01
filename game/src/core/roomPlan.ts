import type { Point } from './pathfinding';

/** Cómo se monta una sala en 3D: tienda, clínica o acuario (sin Phaser). Lo escribe cada sala en su `sala.json`, en px de la sala. */

export type XY = [number, number];

/** Una pieza en su sitio: el centro de su base o, si va tumbada, su centro. */
export interface RoomSpot {
  pieza: string;
  x: number;
  y: number;
  /** Con cuántos recintos abiertos sale (0: siempre). */
  desde?: number;
  /** Cuánto sube (o baja) el dibujo, sin cambiar a quién tapa. */
  z?: number;
  /** Ya está en el fondo, con su sombra: suelta, solo tapa a quien pase por detrás. */
  pintada?: boolean;
  espejo?: boolean;
}

/** Una luz que respira entre dos transparencias. (x, y): su centro. */
export interface RoomLight {
  imagen: string;
  x: number;
  y: number;
  tam: number;
  /** `pared`: detrás de todos los muebles; `encima`: en su `orden`. */
  capa: 'pared' | 'encima';
  orden: number;
  de: number;
  a: number;
  /** Lo que tarda en ir y volver, y en qué punto empieza (0 a 1). */
  ms: number;
  fase: number;
  desde: number;
}

export interface RoomPlan {
  /** Lo que mide la sala, dónde acaba la pared del fondo y dos puntos de la pared de la izquierda (la derecha, en espejo). */
  tam: XY;
  pared: number;
  lados: [XY, XY];
  /** Lo que abarca el fondo: x, y, ancho y alto. Por fuera de la sala hay césped. */
  campo: [number, number, number, number];
  /** El felpudo. */
  puerta: Point;
  /** Ancho y alto de cada pieza y de cada luz. */
  medidas: Record<string, XY>;
  /** Las que llevan varios dibujos (`movil0`, `movil1`…). */
  dibujos: Record<string, number>;
  tumbadas: string[];
  sitios: RoomSpot[];
  luces: RoomLight[];
  /** Otros sitios de cada sala, por grupos (`peluches`, `huecos`…). */
  grupos: Record<string, Record<string, XY>>;
  /** Lo demás de cada sala, tal cual: lo lee `core/roomSpots.ts`. */
  datos: Record<string, unknown>;
}

type Loose = Record<string, unknown>;
const isObject = (v: unknown): v is Loose => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isXY = (v: unknown): v is XY => Array.isArray(v) && v.length === 2 && v.every(isNumber);
const isPoints = (v: unknown): v is Record<string, XY> => isObject(v) && Object.values(v).every(isXY);

/** El plano, o null si le falta algo: entonces la sala sale lisa. Todo lo que nombra tiene que estar en `drawings`. */
export function parsePlan(value: unknown, drawings: ReadonlySet<string>): RoomPlan | null {
  if (!isObject(value)) return null;
  const { medidas, medidasLuz = {}, dibujos = {}, tumbadas = [], sitios, luces = [], tam, pared, lados, campo, puerta } = value;
  if (!isXY(tam) || !isNumber(pared) || !isXY(puerta) || !Array.isArray(campo) || campo.length !== 4 || !campo.every(isNumber)) return null;
  if (!Array.isArray(lados) || lados.length !== 2 || !lados.every(isXY)) return null;
  if (!isPoints(medidas) || !isPoints(medidasLuz) || !isObject(dibujos) || !Object.values(dibujos).every(isNumber)) return null;
  if (!Array.isArray(tumbadas) || !Array.isArray(sitios) || !Array.isArray(luces)) return null;
  const base = { tam, pared, lados: lados as [XY, XY], campo: campo as RoomPlan['campo'], puerta: { x: puerta[0], y: puerta[1] }, datos: value };
  const plan: RoomPlan = { ...base, medidas: { ...medidas, ...medidasLuz }, dibujos: dibujos as Record<string, number>, tumbadas: tumbadas as string[], sitios: [], luces: [], grupos: {} };
  for (const raw of sitios as unknown[]) {
    if (!isObject(raw) || typeof raw.pieza !== 'string' || !isNumber(raw.x) || !isNumber(raw.y)) return null;
    // Las que van pintadas en el fondo (la alfombra) no tienen dibujo suelto.
    if (!drawings.has(frameOf(plan, raw.pieza))) continue;
    if (!plan.medidas[raw.pieza]) return null;
    plan.sitios.push(raw as unknown as RoomSpot);
  }
  for (const raw of luces as unknown[]) {
    if (!isObject(raw) || typeof raw.imagen !== 'string' || !drawings.has(raw.imagen) || !plan.medidas[raw.imagen]) return null;
    if (![raw.x, raw.y, raw.tam, raw.orden, raw.de, raw.a, raw.ms, raw.fase, raw.desde].every(isNumber)) return null;
    plan.luces.push(raw as unknown as RoomLight);
  }
  for (const [name, group] of Object.entries(value)) if (!['medidas', 'medidasLuz'].includes(name) && isPoints(group)) plan.grupos[name] = group;
  return plan;
}

/** El nombre del dibujo de una pieza; `i`, si tiene varios. */
export const frameOf = (plan: Pick<RoomPlan, 'dibujos'>, piece: string, i = 0): string => {
  const n = plan.dibujos[piece] ?? 1;
  return n > 1 ? `${piece}${i % n}` : piece;
};

/** Cuánto se ve una luz a los `ms`. Quieta, en el punto medio. */
export function breath(light: Pick<RoomLight, 'de' | 'a' | 'ms' | 'fase'>, ms: number | null): number {
  const k = ms === null ? 0.5 : (1 - Math.cos((ms / light.ms + light.fase) * Math.PI * 2)) / 2;
  return light.de + (light.a - light.de) * k;
}
