/**
 * Mapa del zoo (2.13.0, bloque 4): lo que se ve y dónde, sin dibujo. El dibujo sale del propio `zoo.tmj` al
 * abrirlo: un recinto nuevo en el mapa sale solo.
 */
import { isPenOpen, type GameState } from './economy';
import type { Vec } from './movement';
import { buildWalkGrid, readAquarium, readBoard, readClinic, readEnclosures, readShop, readWater, type TiledMap } from './tiledmap';
import type { MapBoard } from './penSigns';
import { PEN_IDS, isBuildingPen, type PenId } from '../data/pens';

/** A dónde se puede ir desde el mapa (el acuario es el recinto `acuario`). */
/** Los sitios del mapa; `camino` es tocar cualquier casilla de camino (segunda prueba de David, 2026-12-20). */
export type PlanPlace = PenId | 'tienda' | 'clinica' | 'tablon' | 'camino';

/** Por dónde se abre el mapa: el botón de arriba o un tablero del parque (inventario del parque en 3D, 2026-12-25). */
export type PlanFrom = 'boton' | `tablero/${MapBoard['id']}`;

export type PlanCell = 'hierba' | 'camino' | 'agua' | 'recinto' | 'edificio';

/** Lado mínimo de un icono en pantalla (px): se toca bien con el dedo. */
export const PLAN_MIN_ICON = 36;
/** Lado máximo de un icono en pantalla (px). */
const PLAN_MAX_ICON = 64;
/** Aire alrededor del zoo (px). */
export const PLAN_MARGIN = 12;
/** Franja de la derecha para la X de cerrar (px). */
export const PLAN_SIDE = 56;

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** De qué color va cada casilla, fila a fila. Edificio > agua > recinto > camino > hierba. */
export function planCells(map: TiledMap): PlanCell[] {
  const { width, height } = map;
  const tile = map.tilewidth;
  const cells: PlanCell[] = new Array<PlanCell>(width * height).fill('hierba');
  const walk = buildWalkGrid(map);
  for (let i = 0; i < cells.length; i++) if (walk.cells[i]) cells[i] = 'camino';
  const paint = (box: Box, kind: PlanCell) => {
    const x0 = Math.max(0, Math.floor(box.x / tile));
    const y0 = Math.max(0, Math.floor(box.y / tile));
    const x1 = Math.min(width, Math.ceil((box.x + box.width) / tile));
    const y1 = Math.min(height, Math.ceil((box.y + box.height) / tile));
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) cells[y * width + x] = kind;
  };
  for (const pen of readEnclosures(map)) paint(pen, 'recinto');
  for (const water of readWater(map)) if (water.kind === 'agua') paint(water, 'agua');
  for (const building of [readShop(map), readClinic(map), readAquarium(map)]) if (building) paint(building, 'edificio');
  return cells;
}

const centerTile = (box: Box, tile: number): Vec => ({ x: (box.x + box.width / 2) / tile, y: (box.y + box.height / 2) / tile });

/** Un rectángulo, en casillas (con decimales) o en px de pantalla. */
export interface PlanRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PlanPlaceInfo {
  place: PlanPlace;
  /** El centro, en casillas (con decimales). */
  tile: Vec;
  /** Todo el recinto o el edificio, en casillas: se toca en cualquier parte (revisión de David). */
  rect: PlanRect;
  locked: boolean;
}

const tileRect = (box: Box, tile: number): PlanRect => ({ x: box.x / tile, y: box.y / tile, width: box.width / tile, height: box.height / tile });

/** Los sitios con icono: cada recinto, la tienda y la clínica. */
export function planPlaces(map: TiledMap, state: GameState): PlanPlaceInfo[] {
  const tile = map.tilewidth;
  const enclosures = readEnclosures(map);
  const aquarium = readAquarium(map);
  const result: PlanPlaceInfo[] = [];
  const add = (place: PlanPlace, box: Box, locked: boolean) => result.push({ place, tile: centerTile(box, tile), rect: tileRect(box, tile), locked });
  for (const id of PEN_IDS) {
    const box = isBuildingPen(id) ? aquarium : enclosures.find((e) => e.penId === id);
    if (box) add(id, box, !isPenOpen(state, id));
  }
  const shop = readShop(map);
  if (shop) add('tienda', shop, false);
  const clinic = readClinic(map);
  if (clinic) add('clinica', clinic, !state.clinic);
  // El tablón de la comunidad (segunda prueba de David): su casilla.
  const board = readBoard(map);
  if (board) add('tablon', { x: board.tile.x * tile, y: board.tile.y * tile, width: tile, height: tile }, false);
  return result;
}

/** Tocar el mapa fuera de los sitios: una casilla de camino lleva allí; el césped, el agua o fuera, a ninguna parte. */
export function planDestination(cells: readonly PlanCell[], mapW: number, tile: Vec): { place: 'camino'; tile: Vec } | null {
  if (tile.x < 0 || tile.y < 0 || tile.x >= mapW) return null;
  return cells[tile.y * mapW + tile.x] === 'camino' ? { place: 'camino', tile: { x: tile.x, y: tile.y } } : null;
}

/**
 * Lo mismo con margen para el dedo: en el zoo grande un camino mide 9 px en el móvil. En el césped o el agua, a la casilla de camino más cercana
 * (David, 2026-12-29). `at` va en casillas, con decimales. Null fuera del mapa.
 */
export function planNearestPath(cells: readonly PlanCell[], mapW: number, at: Vec): { place: 'camino'; tile: Vec } | null {
  if (at.x < 0 || at.y < 0 || at.x >= mapW || at.y >= cells.length / mapW) return null;
  let best: Vec | null = null;
  let least = Infinity;
  cells.forEach((cell, i) => {
    if (cell !== 'camino') return;
    const tile = { x: i % mapW, y: Math.floor(i / mapW) };
    const away = Math.hypot(tile.x + 0.5 - at.x, tile.y + 0.5 - at.y);
    if (away >= least) return;
    best = tile;
    least = away;
  });
  return best && { place: 'camino', tile: best };
}

/** La casilla bajo un punto de la pantalla del mapa. */
export function planTileAt(layout: { scale: number; x: number; y: number }, at: Vec): Vec {
  return { x: Math.floor((at.x - layout.x) / layout.scale), y: Math.floor((at.y - layout.y) / layout.scale) };
}

/** El recinto o edificio entero de un sitio, en la pantalla del mapa. */
export function planPlaceRect(rect: PlanRect, layout: { scale: number; x: number; y: number }): PlanRect {
  const at = planToScreen(layout, rect);
  return { x: at.x, y: at.y, width: rect.width * layout.scale, height: rect.height * layout.scale };
}

/** El sitio cuyo recinto o edificio cae en ese punto de la pantalla; en el césped o un camino, ninguno. */
export function planPlaceAt<T extends Pick<PlanPlaceInfo, 'place' | 'rect'>>(places: readonly T[], layout: { scale: number; x: number; y: number }, at: Vec): T | null {
  for (const p of places) {
    const r = planPlaceRect(p.rect, layout);
    if (at.x >= r.x && at.x <= r.x + r.width && at.y >= r.y && at.y <= r.y + r.height) return p;
  }
  return null;
}

/** Escala (px por casilla) y esquina del zoo para que quepa entero, centrado, dejando la franja de la X. */
export function planLayout(mapW: number, mapH: number, screenW: number, screenH: number): { scale: number; x: number; y: number } {
  const availW = screenW - PLAN_MARGIN * 2 - PLAN_SIDE;
  const availH = screenH - PLAN_MARGIN * 2;
  const scale = Math.min(availW / mapW, availH / mapH);
  return { scale, x: PLAN_MARGIN + (availW - mapW * scale) / 2, y: PLAN_MARGIN + (availH - mapH * scale) / 2 };
}

/** Lado de un icono en pantalla: crece con el mapa, pero nunca por debajo del dedo. */
export function planIconSize(scale: number): number {
  return Math.min(PLAN_MAX_ICON, Math.max(PLAN_MIN_ICON, Math.round(scale * 8)));
}

/** Una casilla (con decimales) en la pantalla del mapa. */
export function planToScreen(layout: { scale: number; x: number; y: number }, tile: Vec): Vec {
  return { x: layout.x + tile.x * layout.scale, y: layout.y + tile.y * layout.scale };
}

/** El nombre de `plano | plano-va`: el sitio, con `/cerrado` si no se tiene. */
export function planPlaceName(place: PlanPlace, locked: boolean): string {
  return locked ? `${place}/cerrado` : place;
}

/**
 * Centros de los iconos en pantalla. Si dos se pisarían (en pantalla baja, la clínica y las cabras), se apartan lo
 * justo, sin salirse de la pantalla.
 */
export function planIconCenters(tiles: readonly Vec[], layout: { scale: number; x: number; y: number }, size: number, screenW: number, screenH: number): Vec[] {
  const centers = tiles.map((t) => planToScreen(layout, t));
  const clamp = (c: Vec) => {
    c.x = Math.min(screenW - size / 2, Math.max(size / 2, c.x));
    c.y = Math.min(screenH - size / 2, Math.max(size / 2, c.y));
  };
  centers.forEach(clamp);
  for (let round = 0; round < 60; round++) {
    let moved = false;
    for (let i = 0; i < centers.length; i++)
      for (let j = i + 1; j < centers.length; j++) {
        const a = centers[i]!;
        const b = centers[j]!;
        const ox = size - Math.abs(a.x - b.x);
        const oy = size - Math.abs(a.y - b.y);
        if (ox <= 0 || oy <= 0) continue;
        moved = true;
        // Por el lado que menos se pisan, medio cada uno (y una pizca más para no quedarse en el borde).
        if (ox < oy) {
          const push = (ox + 0.5) / 2 * (a.x <= b.x ? 1 : -1);
          a.x -= push;
          b.x += push;
        } else {
          const push = (oy + 0.5) / 2 * (a.y <= b.y ? 1 : -1);
          a.y -= push;
          b.y += push;
        }
        clamp(a);
        clamp(b);
      }
    if (!moved) break;
  }
  return centers;
}
