import type { Rect } from './interaction';
import type { ImageInfo } from '../art/manifest';

/**
 * El exterior del parque dibujado en Blender: el suelo del mapa entero, en trozos, y las piezas de pie (vallas, carteles, árboles,
 * bancos…) con su sitio. Todo sale del repo privado (`parque.py` y, el del zoo grande, `parque_grande.py`), a partir de su mapa. Es solo dibujo: por dónde se anda, qué
 * bloquea y qué se toca lo sigue diciendo el mapa.
 */
export interface ParkGround {
  columnas: number;
  filas: number;
  /** Lo que ocupa cada trozo, en px del mapa. */
  ancho: number;
  alto: number;
  /** Px del mapa que pisa al trozo de al lado, para que no se vea la junta. */
  solape: number;
  /** Por filas, de izquierda a derecha. */
  trozos: ImageInfo[];
  /** El suelo entero en pequeño: lo que se ve mientras llega un trozo, o si no llega. */
  lejos: ImageInfo;
}

/** Una pieza dentro de su lámina. `px`, `py`: dónde pisa, en px del dibujo. */
export interface ParkPiece {
  l: number;
  x: number;
  y: number;
  w: number;
  h: number;
  px: number;
  py: number;
}

/** Dónde va cada copia de una pieza, en px del mapa. */
export interface ParkSpot {
  p: string;
  x: number;
  y: number;
  /** Por qué Y se ordena (quién va delante), si no es la suya. */
  d?: number;
  /** Reflejada. */
  f?: 1;
  /** Tumbada en el suelo. */
  t?: 1;
  /** Tamaño, si no es el suyo. */
  e?: number;
  /** Px que cuelga por encima de su pie: el asiento del columpio, las aspas del molino. */
  z?: number;
  /** Qué es, si el juego hace algo con ella. */
  rol?: 'puerta' | 'cartel' | 'arco' | 'zona';
  /** Recinto de la puerta o del cartel; zona del cartel de zona. */
  de?: string;
  /** Puerta: su dibujo abierta. */
  abierta?: string;
}

/** Agua que se mueve: una tira que se repite a lo ancho o, con `frames`, los dibujos de una cascada (de 4 en 4, por filas). */
export interface ParkWater extends ImageInfo {
  frames?: number;
  fps?: number;
  px?: number;
  py?: number;
}

/** El tablero con el mapa llama la atención con un saltito cada pocos segundos, solo si ella está cerca: es el único mueble que se mueve así. */
const HOP = { every: 3500, ms: 450, px: 4, near: 90 };
/** Cuánto se levanta ahora (px). `away`: a cuánto está la cuidadora. */
export function boardHop(time: number, away: number): number {
  const t = time % HOP.every;
  return away > HOP.near || t > HOP.ms ? 0 : HOP.px * Math.sin((t / HOP.ms) * Math.PI);
}

/** Una tela al viento: sus dibujos, que se repiten sin salto, y cuánto dura cada uno. */
export interface ParkWave {
  p: string[];
  ms: number;
}

/** Lo que se mueve en el parque. Todo es adorno: no se toca ni da nada. */
export interface ParkLiveArt {
  agua: Record<string, ParkWater>;
  /** Px del dibujo del agua por px del mapa. */
  porPx: number;
  /** Grados que se dobla cada planta con el viento. */
  dobla: Record<string, number>;
  /** Tramos de río (`x`, `y`: su centro), que corren hacia la derecha o hacia donde diga `giro` (radianes). `desde`: a cuánto del nacimiento empieza, para que el dibujo siga de un tramo al otro. */
  rios: { x: number; y: number; ancho: number; alto: number; giro?: number; desde?: number }[];
  /** `e`: tamaño, si no es el suyo. */
  cascadas: { agua: string; x: number; y: number; ancho: number; e?: number }[];
  /** Los que nadan dando vueltas; `vuelta`, en ms. */
  patos: { p: string[]; x: number; y: number; rx: number; ry: number; vuelta: number; fase: number }[];
  mariposas: { p: string[]; x: number; y: number; z: number }[];
  /** Hojas y pétalos que se sueltan de un árbol; `z`, desde qué alto. */
  hojas: { p: string; x: number; y: number; z: number; tinte?: number }[];
  /** Fuentes: por dónde baja el agua de cada chorro (px desde el pie: hacia la derecha y hacia arriba, del caño al agua). `d`: orden de pintado; `pinta`: el chorro no está en el dibujo. */
  fuentes: { x: number; y: number; d: number; ancho: number; pinta?: boolean; chorros: [number, number][][] }[];
  /** Piezas que flotan. */
  flota: string[];
  /** Piezas que ondean. */
  ondea: Record<string, ParkWave>;
  /** Grados por segundo de las que dan vueltas. */
  gira: Record<string, number>;
}

export interface Park3dArt {
  suelo: ParkGround;
  laminas: ImageInfo[];
  /** Px del dibujo por px del mapa. */
  porPx: number;
  piezas: Record<string, ParkPiece>;
  puestos: ParkSpot[];
  /** Adornos de siempre (fuera de las jaulas) que ya no se pintan: tienen pieza nueva. */
  quita: string[];
  /** Tampoco se pintan los de dentro de las jaulas: el parque trae los suyos. */
  quitaDentro?: boolean;
  /** El zoo entero dibujado, para el mapa del botón; sin él, el de colores planos. */
  plano?: ImageInfo;
  /** Sin esto, el parque sale igual pero quieto. */
  vivo?: ParkLiveArt;
}

type Loose = Record<string, unknown>;
const isObject = (v: unknown): v is Loose => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isSize = (v: unknown): v is number => isNumber(v) && v > 0;
const isImage = (v: unknown): v is ImageInfo => isObject(v) && typeof v.file === 'string' && isSize(v.width) && isSize(v.height);

/** El parque nuevo, o `null` si no está o le falta algo: entonces sale entero el de siempre, nunca a medias. */
export function parsePark3d(value: unknown): Park3dArt | null {
  if (!isObject(value) || !isObject(value.suelo) || !isObject(value.piezas) || !isSize(value.porPx)) return null;
  const { suelo, laminas, piezas, puestos, quita } = value;
  if (![suelo.columnas, suelo.filas, suelo.ancho, suelo.alto].every(isSize) || !isNumber(suelo.solape) || !isImage(suelo.lejos)) return null;
  if (!Array.isArray(suelo.trozos) || suelo.trozos.length !== Number(suelo.columnas) * Number(suelo.filas) || !suelo.trozos.every(isImage)) return null;
  if (!Array.isArray(laminas) || !laminas.every(isImage) || !Array.isArray(puestos) || !Array.isArray(quita)) return null;
  const known = piezas as Record<string, unknown>;
  const whole = Object.values(known).every(
    (p) => isObject(p) && [p.x, p.y, p.px, p.py].every(isNumber) && isSize(p.w) && isSize(p.h) && isNumber(p.l) && laminas[p.l] !== undefined,
  );
  const placed = puestos.every(
    (s) => isObject(s) && typeof s.p === 'string' && s.p in known && isNumber(s.x) && isNumber(s.y) && (s.abierta === undefined || String(s.abierta) in known),
  );
  if (!whole || !placed) return null;
  const { vivo, plano, ...base } = value as unknown as Park3dArt;
  return { ...base, ...(isImage(plano) && { plano }), ...(isLive(vivo, known) && { vivo }) };
}

/** Lo que se mueve está entero: cada cascada con su agua y cada bichito con sus dibujos. */
function isLive(v: unknown, pieces: Record<string, unknown>): v is ParkLiveArt {
  if (!isObject(v) || !isObject(v.agua) || !isObject(v.dobla) || !isObject(v.gira) || !isObject(v.ondea) || !isSize(v.porPx) || !Object.values(v.agua).every(isImage)) return false;
  const lists = [v.rios, v.cascadas, v.patos, v.mariposas, v.hojas, v.flota, v.fuentes];
  if (!lists.every(Array.isArray)) return false;
  const { agua, cascadas, patos, mariposas, hojas, fuentes, ondea } = v as unknown as ParkLiveArt;
  return (
    ['rio-1', 'rio-2'].every((n) => n in agua) &&
    cascadas.every((c) => isSize(agua[c.agua]?.frames) && isSize(agua[c.agua]?.fps)) &&
    [...patos, ...mariposas, ...Object.values(ondea)].every((b) => b.p.length > 0 && b.p.every((p) => p in pieces)) &&
    hojas.every((h) => h.p in pieces) &&
    fuentes.every((f) => f.chorros.every((c) => c.length > 1))
  );
}

/** A cuánto de la pantalla (px del mapa) se pide un trozo. Con más, en un móvil habría nueve cargados en vez de seis; si tarda, debajo está el suelo en pequeño. */
export const PARK_NEAR = 36;

/** Cuadros de una rejilla que tocan `view` o están a menos de `margin`. */
export function cellsNear(view: Rect, grid: { columnas: number; filas: number; ancho: number; alto: number }, margin = PARK_NEAR): number[] {
  const clamp = (v: number, last: number): number => Math.max(0, Math.min(last, v));
  const x0 = clamp(Math.floor((view.x - margin) / grid.ancho), grid.columnas - 1);
  const x1 = clamp(Math.floor((view.x + view.width + margin) / grid.ancho), grid.columnas - 1);
  const y0 = clamp(Math.floor((view.y - margin) / grid.alto), grid.filas - 1);
  const y1 = clamp(Math.floor((view.y + view.height + margin) / grid.alto), grid.filas - 1);
  const cells: number[] = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) cells.push(y * grid.columnas + x);
  return cells;
}

/** Hasta dónde se abre una puerta para quien se acerca, en px del mapa. */
const GATE_REACH = { x: 22, y: 30 };

/** ¿Hay alguien cruzando esa puerta, o a punto? */
export function gateOpen(gate: { x: number; y: number }, people: readonly { x: number; y: number }[]): boolean {
  return people.some((p) => Math.abs(p.x - gate.x) <= GATE_REACH.x && Math.abs(p.y - gate.y) <= GATE_REACH.y);
}
