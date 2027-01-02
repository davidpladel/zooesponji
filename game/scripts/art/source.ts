// Lectura de la configuración de arte y de las hojas dentro de los zips del repo privado.
import AdmZip from 'adm-zip';
import { PNG } from 'pngjs';
import { crop, type Animate, type Compose, type Refill, type SheetEdit } from './pngTools.ts';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface Source {
  zip: string;
  file: string;
}
export interface CropRect {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Zonas del recorte (relativas a él) que se dejan transparentes: restos de piezas vecinas. */
  erase?: [number, number, number, number][];
}
/** Un aspecto de animal: hoja del pack, retoques encima y, si existe, el dibujo de los niños. */
export type LookSource = Source & {
  recolor?: 'panther';
  edits?: SheetEdit[];
  /** Lado (px) al que se reduce cada fotograma: un animal más pequeño que los de su especie. */
  shrink?: number;
  /** Archivo en `art-work/terminados/` que sustituye a todo lo demás. */
  override?: string;
  overrideRows?: number[];
  /** También se aplican `edits` y `shrink` encima del dibujo terminado (Jose: el panda de los niños, pequeño y gris). */
  retouchOverride?: boolean;
};
export interface ArtConfig {
  privateRepo: string;
  zips: Record<string, string>;
  terrain: Source & { columns: number };
  decor: Record<string, Source & CropRect>;
  keeper: Source & { character: number };
  shopkeeper: Source & { character: number };
  visitors: (Source & { character: number })[];
  /** Veterinario y veterinaria de la clínica. */
  vets?: (Source & { character: number })[];
  /** Por aspecto: el de la especie (`cabra`) y los de cada animal distinto (`cabra-gordi`). */
  animals: Record<string, LookSource>;
  props?: Record<string, Source & CropRect & { animate?: Animate; compose?: Compose; refill?: Refill; overlay?: Overlay[]; edits?: SheetEdit[] }>;
  foods?: Record<string, (Source & CropRect) | { override: string }>;
  companions?: Record<string, Source>;
  /** Mascotas dibujadas en este repo (`game/art/`), no en el privado. */
  pets?: Record<string, { file: string }>;
  interior?: Record<string, Source & CropRect>;
  /**
   * Acuario (2.13.0): `file` es el provisional dibujado por programa en `game/art/acuario/` (sin él, se pinta
   * por código); `override`, el dibujo final de David en `art-work/terminados/` del repo privado, que manda si
   * existe y mide `w`×`h`.
   */
  acuario?: Record<string, { file?: string; w: number; h: number; override: string }>;
  /** Montar a caballo (2.13.0): la silla (`game/art/caballos/silla.png`, o el dibujo de David con `override`). */
  caballos?: Record<string, { file?: string; w: number; h: number; override: string }>;
  /**
   * Parque (2.13.0): el pavo real (`game/art/parque/pavo.png`, o el dibujo de David con `override`) y las ardillas,
   * hojas enteras del pack (`zip` + `file`), que solo se copian a `public/art/` (ignorado por git).
   */
  parque?: Record<string, { file?: string; w?: number; h?: number; override?: string; zip?: string }>;
}

/** Carpeta `game/`. */
export const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const config = JSON.parse(readFileSync(join(root, 'art/art-pixeles.config.json'), 'utf8')) as ArtConfig;
/** Repo privado del arte: junto a este, o donde diga `ZOO_PRIVATE_REPO` (desde un worktree no está al lado). */
export const privateRepo = process.env.ZOO_PRIVATE_REPO ? resolve(process.env.ZOO_PRIVATE_REPO) : resolve(root, config.privateRepo);

export function assertPrivateRepo(): void {
  if (!existsSync(join(privateRepo, 'packs'))) {
    console.error(`No encuentro ${join(privateRepo, 'packs')}. Clona zooesponji-private junto a zooesponji.`);
    process.exit(1);
  }
}

/** Pieza que se pega encima de una animada: un recorte del pack o un dibujo propio de `game/art/` (`art`). */
export type Overlay = ((Source & CropRect) | { art: string }) & { dx: number; dy: number };

export function readOverlay(o: Overlay): PNG {
  if ('art' in o) return PNG.sync.read(readFileSync(join(root, 'art', o.art)));
  return crop(readSource(o), o.x, o.y, o.w, o.h);
}

const zipCache = new Map<string, AdmZip>();

export function readSource(source: Source): PNG {
  const zipName = config.zips[source.zip];
  if (!zipName) throw new Error(`Zip desconocido en la configuración: ${source.zip}`);
  let zip = zipCache.get(zipName);
  if (!zip) {
    zip = new AdmZip(join(privateRepo, 'packs', zipName));
    zipCache.set(zipName, zip);
  }
  const entry = zip.getEntry(source.file);
  if (!entry) throw new Error(`No está "${source.file}" en ${zipName}`);
  return PNG.sync.read(entry.getData());
}
