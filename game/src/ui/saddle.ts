import type * as Phaser from 'phaser';
import { SADDLE_ALONE, SADDLE_ON_FENCE, SADDLE_PALETTE } from '../art/saddlePixels';

/**
 * La silla de montar (2.13.0): la sola (comida y botón de bajarse) o la apoyada en la valla. Con arte cargado, la de
 * `art:import` (provisional o el dibujo de David); si no, se pinta aquí desde los mismos píxeles.
 */
export function saddleImage(scene: Phaser.Scene, x: number, y: number, onFence: boolean): Phaser.GameObjects.Image {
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

/** Madera del tronco provisional (mientras no llega el dibujo de David, prompt 13): gris envejecida, para que la silla marrón se distinga. */
const STAND_PALETTE = { o: '414040', l: 'cdbb98', m: 'a39274', d: '766a55', r: 'e6d8b4' } as const;
/** Tronco horizontal de 32×24 sobre dos caballetes; la silla se pone encima. */
const STAND_ROWS = [
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '..oooooooooooooooooooooooooooo..',
  '.orrollllllllllllllllllllllllo..',
  '.orrommmmmmmmmmmmmmmmmmmmmmmmmo.',
  '.orrommmmmdmmmmmmmmmmmmdmmmmmmo.',
  '.orrommmmmmmmmmmmmmmmmmmmmmmmmo.',
  '..oooddddddddddddddddddddddddo..',
  '...oooooooooooooooooooooooooo...',
  '....omo.omo..........omo.omo....',
  '....omo.omo..........omo.omo....',
  '...omo...omo........omo...omo...',
  '...omo...omo........omo...omo...',
  '..omo.....omo......omo.....omo..',
  '..omo.....omo......omo.....omo..',
  '.omo.......omo....omo.......omo.',
  '.ooo.......ooo....ooo.......ooo.',
];

/**
 * La silla sobre su tronco, dentro del establo (segunda prueba de David, 2026-12-20). Con el dibujo de David
 * (`caballos.silla-tronco`, prompt 13), ese; si no, el tronco por código con la silla sola encima.
 */
export function saddleStandImage(scene: Phaser.Scene, x: number, y: number): Phaser.GameObjects.Image {
  const key = 'saddle-stand';
  if (!scene.textures.exists(key)) {
    const canvas = scene.textures.createCanvas(key, 32, 24)!;
    const ctx = canvas.getContext();
    STAND_ROWS.forEach((row, py) =>
      [...row].forEach((ch, px) => {
        const hex = STAND_PALETTE[ch as keyof typeof STAND_PALETTE];
        if (!hex) return;
        ctx.fillStyle = `#${hex}`;
        ctx.fillRect(px, py, 1, 1);
      }),
    );
    // La silla sola (16×16) apoyada en el tronco, con el estribo colgando por delante.
    const saddle = scene.textures.get(drawnSaddle(scene, false)).getSourceImage() as CanvasImageSource;
    ctx.drawImage(saddle, 0, 0, 16, 16, 8, 1, 16, 16);
    canvas.refresh();
  }
  return scene.add.image(x, y, key);
}

/** Textura provisional del botón de bajarse. */
export const saddleIconTexture = (scene: Phaser.Scene): string => drawnSaddle(scene, false);
