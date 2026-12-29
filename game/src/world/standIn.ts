import * as Phaser from 'phaser';
import { artUrl, getArt } from '../art/art';
import { newLook } from '../ui/look';
import { openImage } from './openImage';
import { standUp } from './standing';

/**
 * Las figuritas: un dibujo quieto y pequeño de cada animal nuevo, siempre en memoria (unos 2,4 MB en la gráfica). Se ven en vez del animal
 * mientras llega su hoja, si falla o si se soltó por estar lejos: con la vista nueva, el de píxeles no se pinta nunca. Salen de la lámina
 * de retratos del libro, encogida al arrancar. Spec: 2026-12-26-todo-nuevo-design.md › «Mientras carga un animal».
 */
export const STANDS = 'figuritas';
/** Lado de cada una (px). */
const SIDE = 96;
const TRIES = 5;
const RETRY_MS = 10_000;
/** Por debajo de esto un punto no cuenta: es el borde difuminado. */
const SOLID = 40;

/** Dónde empieza y dónde pisa cada una dentro de su cuadro (px). */
interface Box { top: number; foot: number }
interface StandData { boxes?: Record<string, Box> }

/** ¿Solo se enseña lo nuevo? Con la vista nueva y los dibujos importados (GitHub no los tiene: allí sigue lo de siempre). */
export const onlyNew = (): boolean => newLook() && Object.keys(getArt()?.dibujos3d ?? {}).length > 0;

/** El dibujo de siempre sigue mandando (sitio, toques, efectos), pero no se pinta. Antes de vestirlo. */
export function hideOld<T extends Phaser.GameObjects.GameObject>(base: T): T {
  if (onlyNew()) base.willRender = () => false;
  return base;
}

const boxOf = (textures: Phaser.Textures.TextureManager, look: string): Box | null =>
  textures.exists(STANDS) ? ((textures.get(STANDS).customData as StandData).boxes?.[look] ?? null) : null;

async function paintStands(textures: Phaser.Textures.TextureManager): Promise<boolean> {
  if (textures.exists(STANDS)) return true;
  const info = getArt()?.retratos;
  if (!info) return false;
  const image = await openImage(artUrl(info.file));
  const cols = Math.floor(info.width / info.lado);
  const w = cols * SIDE;
  const h = Math.ceil(info.nombres.length / cols) * SIDE;
  const canvas = textures.createCanvas(STANDS, w, h);
  if (!canvas) return false;
  const ctx = canvas.getContext();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const k = SIDE / info.lado;
  const bitmap = typeof ImageBitmap === 'function' && image instanceof ImageBitmap;
  // Las que abre `openImage` así vienen ya del revés, como las quiere la gráfica.
  if (bitmap) ctx.setTransform(1, 0, 0, -1, 0, info.height * k);
  ctx.drawImage(image, 0, 0, info.width * k, info.height * k);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (bitmap) image.close();
  const { data } = ctx.getImageData(0, 0, w, h);
  const boxes: Record<string, Box> = {};
  info.nombres.forEach((name, i) => {
    const x0 = (i % cols) * SIDE;
    const y0 = Math.floor(i / cols) * SIDE;
    canvas.add(name, 0, x0, y0, SIDE, SIDE);
    const solid = (y: number): boolean => {
      for (let x = x0; x < x0 + SIDE; x++) if (data[((y0 + y) * w + x) * 4 + 3]! > SOLID) return true;
      return false;
    };
    let top = 0;
    let foot = SIDE;
    while (top < SIDE && !solid(top)) top++;
    while (foot > top && !solid(foot - 1)) foot--;
    if (foot > top) boxes[name] = { top, foot };
  });
  (canvas.customData as StandData).boxes = boxes;
  canvas.refresh();
  canvas.setFilter(Phaser.Textures.FilterMode.LINEAR);
  return true;
}

/** Las prepara al arrancar, antes de enseñar el zoo. Nunca falla: si no se puede, se intenta otra vez un rato después. */
export async function loadStands(textures: Phaser.Textures.TextureManager, tries = TRIES): Promise<void> {
  if (!onlyNew()) return;
  const ok = await paintStands(textures).catch(() => false);
  if (!ok && tries > 1) setTimeout(() => void loadStands(textures, tries - 1), RETRY_MS);
}

/** Los que llevan puesto ahora un dibujo de su hoja. */
const dressed = new WeakSet<Phaser.GameObjects.GameObject>();
const follows = new WeakMap<Phaser.GameObjects.GameObject, () => void>();

/** Se ha puesto su dibujo de la hoja, o se le ha quitado: la figurita se va o vuelve en el mismo instante, sin un hueco. */
export function wears(base: Phaser.GameObjects.GameObject, on: boolean): void {
  if (on === dressed.has(base)) return;
  if (on) dressed.add(base);
  else dressed.delete(base);
  follows.get(base)?.();
}

export interface StandPlace {
  /** Dónde pisa. */
  feet: number;
  /** Lo que mide de alto y, para que siga los botes de su dueño, lo que mediría según lo que esté estirado a lo ancho. */
  height: number;
  flat: number;
}

/** Pone la figurita de `look` encima de `base` y le quita el dibujo de siempre. `turned`: ¿mira a la derecha? */
export function standIn(scene: Phaser.Scene, base: Phaser.GameObjects.Sprite, look: string, place: () => StandPlace, turned: () => boolean = () => false): void {
  if (!onlyNew()) return;
  hideOld(base);
  let image: Phaser.GameObjects.Image | null = null;
  const follow = (): void => {
    const box = !dressed.has(base) && base.visible ? boxOf(scene.textures, look) : null;
    if (!box) {
      image?.setVisible(false);
      return;
    }
    image ??= standUp(scene.add.image(base.x, base.y, STANDS, look), base);
    const { feet, height, flat } = place();
    const tall = box.foot - box.top;
    image.setOrigin(0.5, box.foot / SIDE).setPosition(base.x, feet).setScale(flat / tall, height / tall);
    // Los retratos miran un poco a la izquierda.
    image.setFlipX(turned()).setVisible(true).setAlpha(base.alpha).setAngle(base.angle).setDepth(base.depth);
  };
  follows.set(base, follow);
  scene.events.on(Phaser.Scenes.Events.POST_UPDATE, follow);
  const off = (): void => {
    scene.events.off(Phaser.Scenes.Events.POST_UPDATE, follow);
    follows.delete(base);
  };
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, off);
  base.once(Phaser.GameObjects.Events.DESTROY, () => {
    off();
    scene.events.off(Phaser.Scenes.Events.SHUTDOWN, off);
    image?.destroy();
  });
}

/** La figurita sola, de `size` px de lado y pisando en `footY` (las peanas de la tienda). Null si no está. */
export function standImage(scene: Phaser.Scene, look: string, x: number, footY: number, size: number): Phaser.GameObjects.Image | null {
  const box = boxOf(scene.textures, look);
  return box && scene.add.image(x, footY, STANDS, look).setOrigin(0.5, box.foot / SIDE).setDisplaySize(size, size);
}
