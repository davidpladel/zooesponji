import { ANIMAL_IDS, WALKING_ANIMAL_IDS, type AnimalId } from '../data/animals';
import { FOOD_IDS, type FoodId } from '../data/foods';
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

/** Pieza de decoración; si es animada, `file` es una hoja horizontal de `frames` fotogramas de `width`. */
export interface PropImage extends ImageInfo {
  frames?: number;
  fps?: number;
}

export const DECOR_KINDS = ['shop', 'fountain', 'tree', 'bush'] as const;
export type DecorKind = (typeof DECOR_KINDS)[number];

export interface ArtManifest {
  version: 1;
  terrain: { file: string; columns: number };
  keeper: SheetInfo;
  shopkeeper: SheetInfo;
  visitors: SheetInfo[];
  /** Hojas de animal por aspecto (`cabra`, `cabra-gordi`…). Las de especie están siempre. */
  animals: Record<string, SheetInfo>;
  decor: Record<DecorKind, ImageInfo>;
  /** Piezas de decoración por nombre (opcional en manifiestos antiguos). */
  props: Record<string, PropImage>;
  /** Iconos de comida; la que falte se dibuja con emoji. */
  foods: Partial<Record<FoodId, ImageInfo>>;
  /** Animales decorativos que pasean con el principal (p. ej. la leona). */
  companions: Partial<Record<AnimalId, SheetInfo>>;
  /** Mascotas de la cuidadora (`luna`); vacío en manifiestos de antes. */
  pets: Record<string, SheetInfo>;
  /** Veterinario y veterinaria de la clínica; vacío en manifiestos de antes. */
  vets: SheetInfo[];
  /** Piezas del interior de la tienda (suelo, pared, muebles); vacío = tienda con colores. */
  interior: Record<string, ImageInfo>;
  /** Acuario (2.13.0): fachada, pecera, hojas de los delfines (por aspecto) y juguetes; vacío = por código y emojis. */
  acuario: Record<string, ImageInfo>;
  /** Montar a caballo (2.13.0): la silla (2 fotogramas de 16×16); vacío = se pinta por código. */
  caballos: Record<string, ImageInfo>;
  /** Parque (2.13.0): el pavo real (3×5 de 32×32) y las ardillas del pack (3×4 de 16×16); vacío = emojis. */
  parque: Record<string, ImageInfo>;
  /** Animales y cuidadora en 3D (`leon-paseo`, `cabra-gordi-comida`, `cuidadora-parque`…); vacío = los del pack. */
  dibujos3d: Record<string, Sheet3d>;
  /** El exterior del parque dibujado en Blender; `null` = el de siempre. */
  parque3d: Park3dArt | null;
  /** El del zoo grande (`zoo-grande.tmj`). */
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
  if (!isObject(value) || value.version !== 1) return null;
  const terrain = value.terrain;
  if (!isObject(terrain) || typeof terrain.file !== 'string' || !isPositive(terrain.columns)) return null;
  const keeper = asSheet(value.keeper);
  const shopkeeper = asSheet(value.shopkeeper);
  if (!keeper || !shopkeeper) return null;
  if (!Array.isArray(value.visitors) || value.visitors.length === 0) return null;
  const visitors = value.visitors.map(asSheet);
  if (visitors.some((v) => v === null)) return null;

  if (!isObject(value.animals)) return null;
  const animals: Record<string, SheetInfo> = {};
  for (const [look, raw] of Object.entries(value.animals)) {
    const s = asSheet(raw);
    if (!s) return null;
    animals[look] = s;
  }
  // La hoja de cada especie es obligatoria; las de aspectos concretos, no (ver `resolveLook`).
  if (WALKING_ANIMAL_IDS.some((id) => !animals[id])) return null;

  if (!isObject(value.decor)) return null;
  const decor = {} as Record<DecorKind, ImageInfo>;
  for (const kind of DECOR_KINDS) {
    const img = asImage(value.decor[kind]);
    if (!img) return null;
    decor[kind] = img;
  }

  const props: Record<string, PropImage> = {};
  if (value.props !== undefined) {
    if (!isObject(value.props)) return null;
    for (const [name, raw] of Object.entries(value.props)) {
      const img = asImage(raw);
      if (!img || !isObject(raw)) return null;
      if (raw.frames === undefined) {
        props[name] = img;
        continue;
      }
      if (!isPositive(raw.frames) || !isPositive(raw.fps)) return null;
      props[name] = { ...img, frames: raw.frames, fps: raw.fps };
    }
  }
  const foods: Partial<Record<FoodId, ImageInfo>> = {};
  if (isObject(value.foods)) {
    for (const id of FOOD_IDS) {
      if (value.foods[id] === undefined) continue;
      const img = asImage(value.foods[id]);
      if (!img) return null;
      foods[id] = img;
    }
  }
  const companions: Partial<Record<AnimalId, SheetInfo>> = {};
  if (isObject(value.companions)) {
    for (const id of ANIMAL_IDS) {
      if (value.companions[id] === undefined) continue;
      const s = asSheet(value.companions[id]);
      if (!s) return null;
      companions[id] = s;
    }
  }

  const vets: SheetInfo[] = [];
  if (value.vets !== undefined) {
    if (!Array.isArray(value.vets)) return null;
    for (const raw of value.vets) {
      const s = asSheet(raw);
      if (!s) return null;
      vets.push(s);
    }
  }
  const pets: Record<string, SheetInfo> = {};
  if (value.pets !== undefined) {
    if (!isObject(value.pets)) return null;
    for (const [id, raw] of Object.entries(value.pets)) {
      const s = asSheet(raw);
      if (!s) return null;
      pets[id] = s;
    }
  }

  const interior: Record<string, ImageInfo> = {};
  if (value.interior !== undefined) {
    if (!isObject(value.interior)) return null;
    for (const [name, raw] of Object.entries(value.interior)) {
      const img = asImage(raw);
      if (!img) return null;
      interior[name] = img;
    }
  }

  const acuario: Record<string, ImageInfo> = {};
  if (value.acuario !== undefined) {
    if (!isObject(value.acuario)) return null;
    for (const [name, raw] of Object.entries(value.acuario)) {
      const img = asImage(raw);
      if (!img) return null;
      acuario[name] = img;
    }
  }

  const caballos: Record<string, ImageInfo> = {};
  if (value.caballos !== undefined) {
    if (!isObject(value.caballos)) return null;
    for (const [name, raw] of Object.entries(value.caballos)) {
      const img = asImage(raw);
      if (!img) return null;
      caballos[name] = img;
    }
  }

  const parque: Record<string, ImageInfo> = {};
  if (value.parque !== undefined) {
    if (!isObject(value.parque)) return null;
    for (const [name, raw] of Object.entries(value.parque)) {
      const img = asImage(raw);
      if (!img) return null;
      parque[name] = img;
    }
  }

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
    parque3d: parsePark3d(value.parque3d),
    parque3dGrande: parsePark3d(value.parque3dGrande),
    retratos: parsePortraits(value.retratos),
    cosas: parseCosas(value.cosas),
    salas: parseRooms(value.salas),
    pecera: parseTank(value.pecera),
    props,
    interior,
    acuario,
    caballos,
    parque,
    foods,
    companions,
    pets,
    vets,
    version: 1,
    terrain: { file: terrain.file, columns: terrain.columns },
    keeper,
    shopkeeper,
    visitors: visitors as SheetInfo[],
    animals,
    decor,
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

/** El aspecto si su hoja está en el manifiesto; si no, el de su especie (arte importado antes de añadirlo). */
export function resolveLook(m: ArtManifest | null, look: string, species: AnimalId): string {
  return m?.animals[look] ? look : species;
}
