import type * as Phaser from 'phaser';
import { horseArtKey } from '../art/art';
import { SADDLE_ALONE, SADDLE_ON_FENCE, SADDLE_PALETTE } from '../art/saddlePixels';

/**
 * La silla de montar (2.13.0): la sola (comida y botón de bajarse) o la apoyada en la valla. Con arte cargado, la de
 * `art:import` (provisional o el dibujo de David); si no, se pinta aquí desde los mismos píxeles.
 */
export function saddleImage(scene: Phaser.Scene, x: number, y: number, onFence: boolean): Phaser.GameObjects.Image {
  const loaded = horseArtKey('silla');
  if (scene.textures.exists(loaded)) return scene.add.image(x, y, loaded, onFence ? 1 : 0);
  return scene.add.image(x, y, drawnSaddle(scene, onFence));
}

function drawnSaddle(scene: Phaser.Scene, onFence: boolean): string {
  const key = onFence ? 'saddle-fence' : 'saddle-alone';
  if (scene.textures.exists(key)) return key;
  const rows = onFence ? SADDLE_ON_FENCE : SADDLE_ALONE;
  const canvas = scene.textures.createCanvas(key, 16, 16)!;
  const ctx = canvas.getContext();
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      const hex = SADDLE_PALETTE[ch];
      if (!hex) return;
      ctx.fillStyle = `#${hex}`;
      ctx.fillRect(x, y, 1, 1);
    }),
  );
  canvas.refresh();
  return key;
}

/** Textura de la silla sola, entera (para el botón de bajarse): la del arte cargado o la pintada aquí. */
export function saddleIconTexture(scene: Phaser.Scene): string {
  const loaded = horseArtKey('silla');
  if (!scene.textures.exists(loaded)) return drawnSaddle(scene, false);
  const key = 'saddle-icon';
  if (scene.textures.exists(key)) return key;
  const canvas = scene.textures.createCanvas(key, 16, 16)!;
  const source = scene.textures.get(loaded).getSourceImage() as CanvasImageSource;
  canvas.getContext().drawImage(source, 0, 0, 16, 16, 0, 0, 16, 16);
  canvas.refresh();
  return key;
}
