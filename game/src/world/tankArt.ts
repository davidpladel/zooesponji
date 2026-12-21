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
  return bigDolphinKey(scene, look) ?? dolphinLookKey(scene, look);
}

/**
 * La hoja con el doble de detalle (fotogramas de 96×64) de un aspecto, para donde el delfín sale grande: la pecera y el
 * libro. En el cristal y la tienda sale pequeño y va la normal. Null si no la hay (Perla) o no está cargada.
 */
export function bigDolphinKey(scene: Phaser.Scene, look: string): string | null {
  const key = aquariumKey(`${look}-grande`);
  return scene.textures.exists(key) ? key : null;
}

/**
 * Alto (px) de un delfín en la pecera: un 16 % de la pantalla, ajustado para que la hoja se amplíe un número entero de
 * veces (si no, unos puntos del dibujo salen más gordos que otros). Con hojas grandes, múltiplos de 64; sin ellas, de 32.
 */
export function tankDolphinHeight(screenH: number, big: boolean): number {
  const size = Math.min(110, Math.max(44, screenH * 0.16));
  const unit = big ? 64 : 32;
  return unit * Math.max(1, Math.round(size / unit));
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

/**
 * El fondo de la pecera (origen, arriba a la izquierda): con los corales y las algas meciéndose si está
 * `acuario.pecera-viva` (la saca `scripts/make-pecera-viva.py` del dibujo de David); si no, el dibujo quieto. Null sin él.
 */
export function addTankBackground(scene: Phaser.Scene): Phaser.GameObjects.Image | Phaser.GameObjects.Sprite | null {
  const still = tankBackgroundKey(scene);
  if (!still) return null;
  const key = aquariumKey('pecera-viva');
  if (!scene.textures.exists(key)) return scene.add.image(0, 0, still).setOrigin(0);
  const anim = `${key}-mece`;
  if (!scene.anims.exists(anim)) scene.anims.create({ key: anim, frames: scene.anims.generateFrameNumbers(key), frameRate: 4, repeat: -1 });
  return scene.add.sprite(0, 0, key, 0).setOrigin(0).play(anim);
}

export function tankBackgroundKey(scene: Phaser.Scene): string | null {
  const key = aquariumKey('pecera');
  return scene.textures.exists(key) ? key : null;
}
