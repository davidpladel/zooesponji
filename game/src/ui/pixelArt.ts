import type * as Phaser from 'phaser';
import { parkKey } from '../art/art';
import { cosa, cosaTexture } from './cosas';
import { newLook } from './look';
import { fitted, parkCut } from './parkCut';
import { smooth } from './paint';
import { discTexture } from './wood';
import { BUTTON_SIZE, CLINIC_ICON, MAP_ICON, PAW, SHOP_ICON, bubbleRows, buttonRows, pixelsOf, type BubbleSide } from '../core/guideArt';

/** Textura hecha con un dibujo en filas (un píxel por letra). Se crea una sola vez por clave. */
export function pixelTexture(scene: Phaser.Scene, key: string, rows: readonly string[]): string {
  if (scene.textures.exists(key)) return key;
  const width = Math.max(...rows.map((r) => r.length));
  const canvas = scene.textures.createCanvas(key, width, rows.length);
  if (!canvas) throw new Error(`No se pudo crear la textura ${key}`);
  const ctx = canvas.getContext();
  for (const p of pixelsOf(rows)) {
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, 1, 1);
  }
  canvas.refresh();
  return key;
}

export const shopIconTexture = (scene: Phaser.Scene): string => pixelTexture(scene, 'guide-shop-icon', SHOP_ICON);
export const clinicIconTexture = (scene: Phaser.Scene): string => pixelTexture(scene, 'guide-clinic-icon', CLINIC_ICON);
/** El botón del mapa: el dibujo de David (prompt 10, `parque.icono-mapa`) o, sin él, el de píxeles de siempre. */
export const mapIconTexture = (scene: Phaser.Scene): string =>
  scene.textures.exists(parkKey('icono-mapa')) ? parkKey('icono-mapa') : pixelTexture(scene, 'guide-map-icon', MAP_ICON);
export const pawTexture = (scene: Phaser.Scene): string => pixelTexture(scene, 'guide-paw', PAW);
export const bubbleTexture = (scene: Phaser.Scene, tail: BubbleSide | null): string =>
  pixelTexture(scene, `guide-bubble-${tail ?? 'none'}`, bubbleRows(tail));

/**
 * Bocadillo crema con la tiendita o la huella dentro, a escala entera `scale`. (x, y) es el
 * centro del círculo; la colita, si la hay, sale hacia `tail`.
 */
export function addShopBubble(scene: Phaser.Scene, scale: number, tail: BubbleSide | null, content: 'tienda' | 'huella' = 'tienda'): Phaser.GameObjects.Container {
  const disc = cosaTexture(scene, 'bocadillo', BUBBLE_ROUND * scale);
  if (disc) {
    const shop = content === 'tienda' ? parkCut(scene, 'tienda_fachada') : null;
    const inside = shop ? scene.add.image(0, 0, fitted(scene, shop, BUBBLE_ROUND * scale * 0.62)) : cosa(scene, content === 'huella' ? 'huella_color' : 'bolsa', 0, 0, BUBBLE_ROUND * scale * 0.56);
    const point = scene.add.graphics();
    const r = (BUBBLE_ROUND * scale) / 2;
    point.fillStyle(0x5b3a22).fillTriangle(-r * 0.36, -r * 0.94, r * 0.36, -r * 0.94, 0, -r * 1.42);
    point.fillStyle(0xc9945c).fillTriangle(-r * 0.24, -r * 0.92, r * 0.24, -r * 0.92, 0, -r * 1.26);
    const container = scene.add.container(0, 0, [scene.add.image(0, 0, disc), inside, point]);
    setBubbleTail(container, tail);
    return container;
  }
  const bubble = scene.add.image(0, 0, bubbleTexture(scene, tail)).setScale(scale);
  const icon = scene.add.image(0, 0, content === 'huella' ? pawTexture(scene) : shopIconTexture(scene));
  if (content === 'huella') icon.setTint(0x8d5a3b);
  // Un dibujo más grande que los de píxeles (el mapa de David, 24×24) se ajusta para no tapar el círculo (que ocupa unos 2/3 de su imagen).
  icon.setScale(Math.min(scale, (bubble.displayWidth * 0.5) / Math.max(icon.width, icon.height)));
  return scene.add.container(0, 0, [bubble, icon]);
}

/** Diámetro del bocadillo nuevo, en las mismas unidades que el de píxeles. */
const BUBBLE_ROUND = 27;
/** Hacia dónde mira la colita del bocadillo nuevo, que está dibujada hacia arriba. */
const TAIL_ANGLE: Readonly<Record<BubbleSide, number>> = { up: 0, right: 90, down: 180, left: -90 };

/** Lado (px) del dibujo dentro de un botón de arriba, el mismo para todos. */
const BUTTON_ICON = 36;
/** Rodaja de los botones de arriba con los menús nuevos: caben en el mismo sitio. */
const WOOD_BUTTON = 64;

/**
 * Botón redondo de arriba (tienda, clínica, mapa y bajarse del caballo): el mismo círculo para todos y el dibujo ajustado
 * al mismo hueco, sean 11 u 24 los píxeles con que está hecho. Con los menús nuevos, una rodaja de madera y, dentro, la pieza `piece`
 * del parque en 3D, o `drawn` (o el dibujo de siempre, si no están).
 */
export function addHudButton(scene: Phaser.Scene, scale: number, content: string, piece?: string, drawn?: Phaser.GameObjects.GameObject): Phaser.GameObjects.Container {
  if (newLook()) {
    if (drawn) {
      const wood = scene.add.image(0, 0, discTexture(scene, WOOD_BUTTON, 'papel'));
      wood.setOrigin(0.5, WOOD_BUTTON / 2 / wood.height);
      return scene.add.container(0, 0, [wood, drawn]).setSize(WOOD_BUTTON, WOOD_BUTTON);
    }
    const cut = piece ? parkCut(scene, piece) : null;
    const disc = scene.add.image(0, 0, discTexture(scene, WOOD_BUTTON, 'papel'));
    disc.setOrigin(0.5, WOOD_BUTTON / 2 / disc.height);
    const icon = cut ? fitted(scene, cut, WOOD_BUTTON * 0.64) : buttonIcon(scene, content);
    if (!cut) smooth(scene, icon);
    return scene.add.container(0, 0, [disc, scene.add.image(0, 0, icon)]).setSize(WOOD_BUTTON, WOOD_BUTTON);
  }
  const circle = scene.add.image(0, 0, pixelTexture(scene, 'guide-button', buttonRows())).setScale(scale);
  return scene.add.container(0, 0, [circle, scene.add.image(0, 0, buttonIcon(scene, content))]).setSize(BUTTON_SIZE * scale + 8, BUTTON_SIZE * scale + 8);
}

/**
 * El dibujo llevado a `BUTTON_ICON` px de lado mayor. Como casi nunca es un número entero de veces, se amplía primero
 * mucho sin suavizar y se reduce suavizando: así todos los puntos salen igual de gordos.
 */
function buttonIcon(scene: Phaser.Scene, content: string): string {
  const key = `${content}-boton`;
  if (scene.textures.exists(key)) return key;
  const source = scene.textures.get(content).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
  const fit = BUTTON_ICON / Math.max(source.width, source.height);
  const big = document.createElement('canvas');
  big.width = source.width * 8;
  big.height = source.height * 8;
  const bigCtx = big.getContext('2d')!;
  bigCtx.imageSmoothingEnabled = false;
  bigCtx.drawImage(source, 0, 0, big.width, big.height);
  const canvas = scene.textures.createCanvas(key, Math.round(source.width * fit), Math.round(source.height * fit))!;
  const ctx = canvas.getContext();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(big, 0, 0, canvas.width, canvas.height);
  canvas.refresh();
  return key;
}

/** Cambia el lado de la colita de un bocadillo hecho con `addShopBubble`. */
export function setBubbleTail(container: Phaser.GameObjects.Container, tail: BubbleSide | null): void {
  const point = container.list[2] as Phaser.GameObjects.Graphics | undefined;
  if (point) {
    point.setVisible(tail !== null).setAngle(tail ? TAIL_ANGLE[tail] : 0);
    return;
  }
  const bubble = container.list[0] as Phaser.GameObjects.Image;
  bubble.setTexture(bubbleTexture(container.scene, tail));
}
