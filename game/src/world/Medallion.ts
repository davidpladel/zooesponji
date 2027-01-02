import type * as Phaser from 'phaser';
import { MEDALLION, MEDALLION_COLORS } from '../core/medallion';
import { MEDALLION_HEIGHT } from '../core/penSigns';
import { ANIMALS, type AnimalId } from '../data/animals';

/**
 * Textura del cartel de un recinto: medallón (borde gris, aro de madera, fondo crema) con el animal de frente, sobre
 * un poste. Se apoya con el origen abajo en el centro.
 */
export function medallionTexture(scene: Phaser.Scene, species: AnimalId): string {
  const key = `sign-medallion-${species}`;
  if (scene.textures.exists(key)) return key;
  const size = MEDALLION.size;
  const canvas = scene.textures.createCanvas(key, size, MEDALLION_HEIGHT);
  if (!canvas) throw new Error(`No se pudo crear ${key}`);
  const ctx = canvas.getContext();
  const px = (x: number, y: number, color: string): void => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, 1, 1);
  };
  // Poste, con su contorno.
  const postLeft = (size - MEDALLION.postWidth) / 2;
  for (let y = size - 4; y < MEDALLION_HEIGHT; y++)
    for (let x = postLeft - 1; x <= postLeft + MEDALLION.postWidth; x++) {
      const edge = x === postLeft - 1 || x === postLeft + MEDALLION.postWidth || y === MEDALLION_HEIGHT - 1;
      px(x, y, edge ? MEDALLION_COLORS.outline : MEDALLION_COLORS.post);
    }
  // Medallón.
  const c = size / 2;
  const innerR = MEDALLION.inner / 2;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x + 0.5 - c, y + 0.5 - c);
      if (d > c) continue;
      px(x, y, d > c - 1 ? MEDALLION_COLORS.outline : d > innerR ? MEDALLION_COLORS.wood : MEDALLION_COLORS.cream);
    }
  ctx.font = `${MEDALLION.inner}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(ANIMALS[species].emoji, c, c, MEDALLION.inner);
  canvas.refresh();
  return key;
}
