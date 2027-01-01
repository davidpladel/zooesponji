import type * as Phaser from 'phaser';
import { park3d, park3dKey } from '../art/art';
import { smooth } from './paint';

export interface Cut {
  texture: string;
  frame: string;
}

/** Una pieza del parque en 3D, como recorte de su lámina, para ponerla en un menú. De los carteles de jaula, solo la cara: el poste va debajo. */
export function parkCut(scene: Phaser.Scene, name: string): Cut | null {
  const piece = park3d()?.piezas[name];
  const key = park3dKey(`lamina-${piece?.l}`);
  if (!piece || !scene.textures.exists(key)) return null;
  const texture = scene.textures.get(key);
  const frame = `plano-${name}`;
  if (!texture.has(frame)) texture.add(frame, 0, piece.x, piece.y, piece.w, name.startsWith('jaula_') ? Math.min(piece.w, piece.h) : piece.h);
  return { texture: key, frame };
}

/** Un dibujo llevado de una vez a `box` px de lado mayor, suavizado: encogido por la gráfica saldría con dientes. Con `gray`, sin color. */
export function fitted(scene: Phaser.Scene, cut: { texture: string; frame?: string | number }, box: number, gray = false): string {
  const side = Math.round(box);
  const key = `madera-${cut.texture}-${cut.frame ?? ''}-${side}${gray ? '-gris' : ''}`;
  if (scene.textures.exists(key)) return key;
  const f = scene.textures.getFrame(cut.texture, cut.frame);
  const k = side / Math.max(f.cutWidth, f.cutHeight);
  const w = Math.max(1, Math.round(f.cutWidth * k));
  const h = Math.max(1, Math.round(f.cutHeight * k));
  const canvas = scene.textures.createCanvas(key, w, h)!;
  const ctx = canvas.getContext();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const image = f.source.image as CanvasImageSource;
  if (typeof ImageBitmap === 'function' && image instanceof ImageBitmap) {
    // Las que abre `openImage` vienen ya del revés, como las quiere la gráfica.
    ctx.translate(0, h);
    ctx.scale(1, -1);
    ctx.drawImage(image, f.cutX, image.height - f.cutY - f.cutHeight, f.cutWidth, f.cutHeight, 0, 0, w, h);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  } else ctx.drawImage(image, f.cutX, f.cutY, f.cutWidth, f.cutHeight, 0, 0, w, h);
  if (gray) {
    // A mano y no con `ctx.filter`, que no está en todos los WebView.
    const image = ctx.getImageData(0, 0, w, h);
    for (let i = 0; i < image.data.length; i += 4) {
      const l = 0.3 * image.data[i]! + 0.59 * image.data[i + 1]! + 0.11 * image.data[i + 2]!;
      image.data.fill(Math.round(90 + l * 0.6), i, i + 3);
    }
    ctx.putImageData(image, 0, 0);
  }
  canvas.refresh();
  smooth(scene, key);
  return key;
}
