import type * as Phaser from 'phaser';
import { atStart3d } from '../data/looks3d';
import { withVersion } from '../core/cacheBust';
import type { Park3dArt } from '../core/park3d';
import { groundRatio, zooMapFile } from '../core/vista';
import type { ArtManifest, SheetInfo } from './manifest';

let current: ArtManifest | null = null;

export function getArt(): ArtManifest | null {
  return current;
}

export function setArt(manifest: ArtManifest | null): void {
  current = manifest;
}

export const artUrl = (file: string): string => withVersion(`art/${file}`);

/** Textura de una hoja de dibujos en 3D (prueba): `leon-paseo`, `cuidadora-parque`… */
export const key3d = (sheetName: string): string => `3d-${sheetName}`;

/** Textura de una hoja de cosas en 3D (comidas, medicinas, caritas, señales). */
export const cosasKey = (index: number): string => `cosas-${index}`;

/** Texturas del parque en 3D: las láminas de piezas, el suelo en pequeño y sus trozos. */
export const park3dKey = (name: string | number): string => `parque3d-${name}`;

/** El parque en 3D del mapa que se juega, si está importado y se ve con la vista tumbada: sus dibujos están hechos para ella. Null, el de siempre. */
export function park3d(m: ArtManifest | null = current): Park3dArt | null {
  const { search } = window.location;
  if (groundRatio(search, import.meta.env.DEV) >= 1) return null;
  return zooMapFile(search, import.meta.env.DEV) === 'zoo-grande' ? m?.parque3dGrande ?? null : null;
}

/** Lo más pesado, que se abre fuera del hilo del juego (`openImage`) mientras el cargador trae lo demás: las láminas del parque y los leones. */
export function heavyArt(m: ArtManifest): { key: string; url: string; sheet?: SheetInfo }[] {
  const lions = Object.entries(m.dibujos3d).filter(([name]) => atStart3d(name) && name !== 'cuidadora-parque');
  return [
    ...(park3d(m)?.laminas ?? []).map((page, i) => ({ key: park3dKey(`lamina-${i}`), url: artUrl(page.file) })),
    ...lions.map(([name, sheet]) => ({ key: key3d(name), url: artUrl(sheet.file), sheet })),
  ];
}

/** Encola en el loader las imágenes del manifiesto que hacen falta para entrar al zoo, menos las de `heavyArt`. */
export function queueArt(scene: Phaser.Scene, m: ArtManifest): void {
  const heavy = new Set(heavyArt(m).map(({ key }) => key));
  const sheet = (key: string, s: SheetInfo) =>
    scene.load.spritesheet(key, artUrl(s.file), { frameWidth: s.frameWidth, frameHeight: s.frameHeight });
  for (const [name, s] of Object.entries(m.dibujos3d)) if (atStart3d(name) && !heavy.has(key3d(name))) sheet(key3d(name), s);
  const park = park3d(m);
  if (park) {
    scene.load.image(park3dKey('lejos'), artUrl(park.suelo.lejos.file));
    for (const [name, w] of Object.entries(park.vivo?.agua ?? {}))
      if (w.frames) scene.load.spritesheet(park3dKey(name), artUrl(w.file), { frameWidth: w.width, frameHeight: w.height });
      else scene.load.image(park3dKey(name), artUrl(w.file));
    if (park.plano) scene.load.image(park3dKey('plano'), artUrl(park.plano.file));
  }
  if (groundRatio(window.location.search, import.meta.env.DEV) < 1) m.cosas.forEach((s, i) => sheet(cosasKey(i), { file: s.file, frameWidth: s.lado, frameHeight: s.lado }));
}
