import type * as Phaser from 'phaser';
import { aquariumKey } from '../art/art';
import { TOYS, type Toy } from '../core/tank';
import { findResident } from '../data/pens';

/** Filas de la hoja de cada delfín (4 fotogramas por fila). */
export const DOLPHIN_ROWS = { nada: 0, salta: 1, come: 2, empuja: 3 } as const;

/**
 * Texturas del acuario (2.13.0), si están cargadas: el dibujo final de David o el provisional (tarea 7). Sin
 * ellas, null y la escena usa emojis.
 */
export function dolphinTextureKey(scene: Phaser.Scene, residentId: string): string | null {
  const look = findResident(residentId)?.resident.look;
  if (!look) return null;
  const key = aquariumKey(look);
  return scene.textures.exists(key) ? key : null;
}

/** Hoja de un aspecto de delfín (`delfin`, `delfin-ola`…), para los retratos de la tienda y el libro. */
export function dolphinLookKey(scene: Phaser.Scene, look: string): string | null {
  const key = aquariumKey(look);
  return scene.textures.exists(key) ? key : null;
}

/** Textura y fotograma de un juguete (en orden: pez, pelota, aro y grano). */
export function toyTexture(scene: Phaser.Scene, toy: Toy | 'grano'): { key: string; frame: number } | null {
  const key = aquariumKey('juguetes');
  if (!scene.textures.exists(key)) return null;
  return { key, frame: toy === 'grano' ? 3 : TOYS.indexOf(toy) };
}

export function tankBackgroundKey(scene: Phaser.Scene): string | null {
  const key = aquariumKey('pecera');
  return scene.textures.exists(key) ? key : null;
}
