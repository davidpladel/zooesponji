import * as Phaser from 'phaser';
import { artUrl, getArt } from '../art/art';
import { nextPose, noseShift, startPose, type PoseMemory } from '../core/dolphinPose';
import { SheetUse } from '../core/sheetUse';
import type { Dolphin } from '../core/tank';
import { frameSize, LAYERS, type TankArt, type TankSheet } from '../core/tankPlan';
import { newLook } from '../ui/look';
import { fitted } from '../ui/parkCut';
import { closeTexture, openImage } from './openImage';

/**
 * Los dibujos de la pecera en 3D: el cristal de la sala, las capas del agua, los juguetes y los delfines. Se piden al entrar (la sala, solo lo
 * pequeño; la pecera, lo grande) y se sueltan al salir. Se pintan ya al tamaño de la pantalla: encogidos por la gráfica saldrían con dientes.
 */
export const TANK_PIECE = (file: string): string => `pecera3d-${file}`;
const TRIES = 3;

/** Los dibujos importados, con la vista nueva; null: los de siempre. */
export const tank3d = (): TankArt | null => (newLook() ? (getArt()?.pecera ?? null) : null);

let loader: { textures: Phaser.Textures.TextureManager; use: SheetUse } | null = null;

async function load(textures: Phaser.Textures.TextureManager, file: string): Promise<boolean> {
  const key = TANK_PIECE(file);
  for (let i = 1; !textures.exists(key); i++) {
    try {
      const image = await openImage(artUrl(file));
      if (!textures.exists(key)) textures.addImage(key, image as HTMLImageElement)?.setFilter(Phaser.Textures.FilterMode.LINEAR);
    } catch (error) {
      if (i >= TRIES) throw error;
    }
  }
  return true;
}

/** El dibujo y todos los que se pintaron a medida con él. */
function free(textures: Phaser.Textures.TextureManager, file: string): void {
  const key = TANK_PIECE(file);
  for (const name of textures.getTextureKeys()) if (name === key || name.startsWith(`madera-${key}-`)) closeTexture(textures, name);
}

/** La escena usa esos archivos hasta que se cierra. */
function hold(scene: Phaser.Scene, files: readonly string[]): Promise<boolean> {
  const { textures } = scene;
  if (loader?.textures !== textures) loader = { textures, use: new SheetUse((f) => load(textures, f), (f) => free(textures, f)) };
  const { use } = loader;
  const user = {};
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => use.drop(user));
  return use.hold(user, files);
}

/** Lo del cristal de la sala: su agua y los delfines pequeños de esos aspectos. */
export function holdGlass(scene: Phaser.Scene, looks: readonly string[]): Promise<boolean> {
  const art = tank3d();
  if (!art) return Promise.resolve(false);
  return hold(scene, [art.cristal.file, ...looks.flatMap((l) => art.delfines[l]?.mini.file ?? [])]);
}

/** Lo de la pecera grande. */
export function holdTank(scene: Phaser.Scene, looks: readonly string[]): Promise<boolean> {
  const art = tank3d();
  if (!art) return Promise.resolve(false);
  return hold(scene, [...LAYERS.map((l) => art.capas[l].file), art.juguetes.file, art.peces.file, ...looks.flatMap((l) => art.delfines[l]?.file ?? [])]);
}

/** Una imagen suelta a `box` px de lado mayor, o null si no ha llegado. */
export function tankImage(scene: Phaser.Scene, file: string, box: number): string | null {
  const key = TANK_PIECE(file);
  return scene.textures.exists(key) ? fitted(scene, { texture: key }, box) : null;
}

/** Uno de los juguetes (`pelota`, `aro_detras`, `aro_delante`), de `size` px, o null. */
export function toyImage(scene: Phaser.Scene, name: string, size: number): string | null {
  const toys = tank3d()?.juguetes;
  const i = toys?.orden.indexOf(name) ?? -1;
  if (!toys || i < 0 || !scene.textures.exists(TANK_PIECE(toys.file))) return null;
  const texture = scene.textures.get(TANK_PIECE(toys.file));
  if (!texture.has(name)) texture.add(name, 0, i * toys.lado, 0, toys.lado, toys.lado);
  return fitted(scene, { texture: texture.key, frame: name }, size);
}

/** La hoja de un delfín con cada cuadro a `width` px de ancho. Null si no ha llegado. */
function fittedSheet(scene: Phaser.Scene, sheet: TankSheet, width: number): string | null {
  const from = TANK_PIECE(sheet.file);
  if (!scene.textures.exists(from)) return null;
  const [w, h] = frameSize(sheet, width);
  const key = `madera-${from}-${w}`;
  if (scene.textures.exists(key)) return key;
  const image = scene.textures.get(from).source[0]!.image as CanvasImageSource & { width: number; height: number };
  const cols = Math.floor(image.width / sheet.frameWidth);
  const texture = scene.textures.createCanvas(key, w * cols, h * Math.ceil(sheet.frames.length / cols))!;
  const ctx = texture.getContext();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  // Las que abre `openImage` vienen del revés, como las quiere la gráfica.
  const flipped = typeof ImageBitmap === 'function' && image instanceof ImageBitmap;
  sheet.frames.forEach((name, i) => {
    const [cx, cy] = [i % cols, Math.floor(i / cols)];
    const top = cy * sheet.frameHeight;
    ctx.save();
    ctx.translate(cx * w, cy * h);
    if (flipped) ctx.transform(1, 0, 0, -1, 0, h);
    ctx.drawImage(image, cx * sheet.frameWidth, flipped ? image.height - top - sheet.frameHeight : top, sheet.frameWidth, sheet.frameHeight, 0, 0, w, h);
    ctx.restore();
    texture.add(name, 0, cx * w, cy * h, w, h);
  });
  texture.refresh();
  texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
  return key;
}

/** Un pez de fondo a `width` px de ancho, o null si no ha llegado su hoja. */
export function fishImage(scene: Phaser.Scene, name: string, width: number): Phaser.GameObjects.Image | null {
  const sheet = tank3d()?.peces;
  const key = sheet && fittedSheet(scene, sheet, width);
  return key ? scene.add.image(0, 0, key, name) : null;
}

/** Un delfín en 3D: la escena le dice dónde está y qué hace; él elige el dibujo, se da la vuelta, se inclina y lleva el morro al juguete. */
export class Dolphin3d {
  private memory: PoseMemory;
  /** El último morro que se sabe: al darse la vuelta no hay, y el dibujo no puede dar un salto. */
  private tip: readonly [number, number] | null = null;

  private constructor(
    readonly image: Phaser.GameObjects.Image,
    private readonly sheet: TankSheet,
    private readonly tips: Record<string, [number, number]>,
    first: Pick<Dolphin, 'vx'>,
    index: number,
  ) {
    this.memory = startPose(first, index);
  }

  /** `width`: lo que mide su cuadro en pantalla. Con `mini`, la hoja del cristal. Null si no está su dibujo. */
  static add(scene: Phaser.Scene, look: string, width: number, mini: boolean, first: Pick<Dolphin, 'vx'>, index: number): Dolphin3d | null {
    const art = tank3d()?.delfines[look];
    if (!art) return null;
    // Si la grande no ha llegado, la pequeña: antes borroso que el dibujo viejo.
    for (const sheet of mini ? [art.mini] : [art, art.mini]) {
      const key = fittedSheet(scene, sheet, width);
      if (key) return new Dolphin3d(scene.add.image(0, 0, key, sheet.frames[0]), sheet, sheet === art ? art.morro : {}, first, index);
    }
    return null;
  }

  /** El dibujo que lleva puesto. */
  get frame(): string {
    return this.image.frame.name;
  }

  update(d: Dolphin, delta: number, toyDistance?: number): void {
    const { memory, pose } = nextPose(this.memory, d, delta, toyDistance);
    this.memory = memory;
    // La hoja pequeña no los tiene todos: sin el suyo, sigue con el que llevaba.
    if (this.frame !== pose.frame && this.image.texture.has(pose.frame)) this.image.setFrame(pose.frame);
    this.tip = this.tips[pose.frame] ?? this.tip;
    const { tip } = this;
    const { frameWidth: w, frameHeight: h } = this.sheet;
    const shift = tip ? noseShift(tip, w, h, this.image.width / w, pose) : { x: 0, y: 0 };
    this.image.setPosition(d.x + shift.x, d.y + shift.y).setFlipX(pose.flip).setAngle(pose.angle);
  }
}
