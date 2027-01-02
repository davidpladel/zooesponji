import { currentArtManifest } from './publicFiles';
import { parsePark3d, type Park3dArt } from '../core/park3d';
import { parsePlan, type RoomPlan } from '../core/roomPlan';
import { roomComplete } from '../core/roomSpots';
import { parseTank, type TankArt } from '../core/tankPlan';

export interface SheetInfo {
  file: string;
  frameWidth: number;
  frameHeight: number;
}

export interface ImageInfo {
  file: string;
  width: number;
  height: number;
}

/** Hoja de un personaje en 3D (prueba): qué dibujo hay en cada fotograma. */
export interface Sheet3d extends SheetInfo {
  frames: string[];
  /** Parte del cuadro que ocupa el animal de pie, y altura de las patas (0 arriba, 1 abajo). Los leones no las traen. */
  alto?: number;
  suelo?: number;
}

export interface ArtManifest {
  version: 2;
  /** Animales y cuidadora en 3D (`leon-paseo`, `cabra-gordi-comida`, `cuidadora-parque`…); vacío = los del pack. */
  dibujos3d: Record<string, Sheet3d>;
  /** El exterior del parque dibujado en Blender; `null` = el de siempre. */
  parque3dGrande: Park3dArt | null;
  /** Un dibujo quieto de cada animal en 3D, todos en una lámina: el libro y los avisos. */
  retratos: Portraits | null;
  /** Interiores en 3D (`tienda`, `clinica`, `acuario`): cada uno se carga al entrar y se suelta al salir. */
  salas: Record<string, RoomArt>;
  /** La pecera en 3D, sus juguetes y los delfines; `null` = los de siempre. */
  pecera: TankArt | null;
  /** Comidas, medicinas, caritas, monedas y señales en 3D (`core/cosas.ts`); vacío = emojis y dibujos de siempre. */
  cosas: CosaSheet[];
}

type Loose = Record<string, unknown>;
const isObject = (v: unknown): v is Loose => typeof v === 'object' && v !== null && !Array.isArray(v);
/** Una parte del cuadro: más que 0 y, como mucho, 1. */
const isShare = (v: unknown): v is number => typeof v === 'number' && v > 0 && v <= 1;
const isPositive = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v > 0;

function asSheet(v: unknown): SheetInfo | null {
  if (!isObject(v) || typeof v.file !== 'string' || !isPositive(v.frameWidth) || !isPositive(v.frameHeight)) return null;
  return { file: v.file, frameWidth: v.frameWidth, frameHeight: v.frameHeight };
}

function asImage(v: unknown): ImageInfo | null {
  if (!isObject(v) || typeof v.file !== 'string' || !isPositive(v.width) || !isPositive(v.height)) return null;
  return { file: v.file, width: v.width, height: v.height };
}

export function parseManifest(value: unknown): ArtManifest | null {
  if (!isObject(value) || !currentArtManifest(value)) return null;

  const dibujos3d: Record<string, Sheet3d> = {};
  if (value.dibujos3d !== undefined) {
    if (!isObject(value.dibujos3d)) return null;
    for (const [name, raw] of Object.entries(value.dibujos3d)) {
      const s = asSheet(raw);
      const frames = isObject(raw) ? raw.frames : null;
      if (!s || !Array.isArray(frames) || frames.some((f) => typeof f !== 'string')) return null;
      const sheet: Sheet3d = { ...s, frames: frames as string[] };
      for (const key of ['alto', 'suelo'] as const) {
        const share = (raw as Loose)[key];
        if (share === undefined) continue;
        if (!isShare(share)) return null;
        sheet[key] = share;
      }
      dibujos3d[name] = sheet;
    }
  }

  return {
    dibujos3d,
    parque3dGrande: parsePark3d(value.parque3dGrande),
    retratos: parsePortraits(value.retratos),
    cosas: parseCosas(value.cosas),
    salas: parseRooms(value.salas),
    pecera: parseTank(value.pecera),
    version: 2,
  };
}

export interface Portraits extends ImageInfo {
  /** Lado de cada retrato, que van por filas en el orden de `nombres`. */
  lado: number;
  /** A qué altura pisan, dentro de su cuadro. */
  pie: number;
  nombres: string[];
}

/** Los retratos, o null si faltan o están mal: entonces salen los dibujos de siempre. */
function parsePortraits(value: unknown): Portraits | null {
  const image = asImage(value);
  if (!image || !isObject(value)) return null;
  const { lado, pie, nombres } = value;
  if (typeof lado !== 'number' || !(lado > 0) || typeof pie !== 'number' || !(pie > 0) || !Array.isArray(nombres) || nombres.some((n) => typeof n !== 'string')) return null;
  return { ...image, lado, pie, nombres: nombres as string[] };
}

export interface CosaSheet extends ImageInfo {
  /** Lado de cada casilla, que van por filas en el orden de `nombres`. */
  lado: number;
  nombres: string[];
  /** Dónde acaba el dedo de cada mano, en partes de su casilla. */
  punta: Record<string, [number, number]>;
}

/** Las hojas de cosas; si alguna está mal, ninguna: no se mezclan dibujos nuevos y viejos. */
function parseCosas(value: unknown): CosaSheet[] {
  if (!Array.isArray(value)) return [];
  const out: CosaSheet[] = [];
  for (const raw of value) {
    const image = asImage(raw);
    if (!image || !isObject(raw)) return [];
    const { lado, nombres, punta = {} } = raw;
    if (!isPositive(lado) || !Array.isArray(nombres) || nombres.some((n) => typeof n !== 'string') || !isObject(punta)) return [];
    if (Object.values(punta).some((p) => !Array.isArray(p) || p.length !== 2 || !p.every(isShare))) return [];
    out.push({ ...image, lado, nombres: nombres as string[], punta: punta as CosaSheet['punta'] });
  }
  return out;
}

export interface RoomArt extends ImageInfo {
  /** Dónde está cada dibujo en la lámina: x, y, ancho y alto. */
  recortes: Record<string, [number, number, number, number]>;
  fondo: ImageInfo;
  plano: RoomPlan;
}

/** Las salas; la que esté mal hecha no entra, y sale lisa. */
function parseRooms(value: unknown): Record<string, RoomArt> {
  const out: Record<string, RoomArt> = {};
  if (!isObject(value)) return out;
  for (const [name, raw] of Object.entries(value)) {
    const image = asImage(raw);
    if (!image || !isObject(raw)) continue;
    const fondo = asImage(raw.fondo);
    const { recortes } = raw;
    if (!fondo || !isObject(recortes) || Object.values(recortes).some((r) => !Array.isArray(r) || r.length !== 4 || r.some((n) => typeof n !== 'number'))) continue;
    const plano = parsePlan(raw.plano, new Set(Object.keys(recortes)));
    if (plano && roomComplete(name, plano)) out[name] = { ...image, recortes: recortes as RoomArt['recortes'], fondo, plano };
  }
  return out;
}
