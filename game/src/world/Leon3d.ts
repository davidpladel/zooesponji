import * as Phaser from 'phaser';
import { FACING_ROWS, getArt, key3d } from '../art/art';
import type { Sheet3d } from '../art/manifest';
import { Heading, type Facing, type Facing8 } from '../core/facing';
import { LION_FRAMES, LionLife, LionMeal, type LionFrame, type LionKind, type LionSheet } from '../core/leon3d';

/**
 * Prueba: el león y la leona en 3D (dibujos sacados de Blender). El sprite de siempre sigue mandando (posición, toques,
 * zona de soltar la comida, efectos), pero no se pinta: encima va este, que lo copia en cada fotograma.
 */
const DATA = 'dibujo3d';
const sheetOf = (kind: LionKind, sheet: LionSheet): [string, readonly string[]] => [`${kind}-${sheet}`, LION_FRAMES[sheet]];
const FACINGS = Object.keys(FACING_ROWS) as Facing[];
/** Lado (px del mundo) del dibujo en el recinto: el león de siempre mide 24, pero llena casi todo su cuadro. */
const PEN_SIZE: Record<LionKind, number> = { leon: 36, leona: 34 };
/** Altura del suelo dentro del dibujo del recinto (0 arriba, 1 abajo), y cuánto baja respecto al punto del animal. */
const PEN_GROUND = 0.846;
const PEN_FEET = 4;
/** Tamaño del dibujo al comer respecto al retrato de siempre. */
const MEAL_SIZE = 1.35;

/**
 * Viste `base` con los dibujos de `sheets` (una hoja o varias: cada dibujo sale de la primera cargada que lo tenga). Si falta
 * alguno de `frames`, no lo viste. Una hoja puede llegar más tarde: se empieza a usar en cuanto se pida un dibujo suyo.
 */
export function dress(
  scene: Phaser.Scene,
  base: Phaser.GameObjects.Sprite,
  sheets: string | readonly string[],
  frames: readonly string[],
  next: (delta: number) => LionFrame,
  place: (skin: Phaser.GameObjects.Image, info: Sheet3d) => void,
): boolean {
  const found = new Map<string, { key: string; index: number; info: Sheet3d }>();
  const find = (name: string): { key: string; index: number; info: Sheet3d } | null => {
    const known = found.get(name);
    if (known) return known;
    for (const sheet of typeof sheets === 'string' ? [sheets] : sheets) {
      const info = getArt()?.dibujos3d[sheet];
      const key = key3d(sheet);
      const index = info?.frames.indexOf(name) ?? -1;
      if (!info || index < 0 || !scene.textures.exists(key)) continue;
      scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.LINEAR);
      const at = { key, index, info };
      found.set(name, at);
      return at;
    }
    return null;
  };
  if (frames.some((name) => !find(name))) return false;
  const skin = scene.add.image(base.x, base.y, find(frames[0]!)!.key, 0);
  base.willRender = () => false;
  const follow = (_time: number, delta: number): void => {
    const frame = next(delta);
    base.setData(DATA, frame.name);
    const at = find(frame.name)!;
    if (skin.texture.key !== at.key) skin.setTexture(at.key, at.index);
    else skin.setFrame(at.index);
    skin.setFlipX(frame.flip);
    skin.setVisible(base.visible).setAlpha(base.alpha).setAngle(base.angle).setDepth(base.depth);
    place(skin, at.info);
  };
  follow(0, 0);
  const off = (): void => {
    scene.events.off(Phaser.Scenes.Events.POST_UPDATE, follow);
  };
  scene.events.on(Phaser.Scenes.Events.POST_UPDATE, follow);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, off);
  base.once(Phaser.GameObjects.Events.DESTROY, () => {
    off();
    skin.destroy();
  });
  return true;
}

/** Hacia dónde mira un sprite de andar (hojas 3×4), según el dibujo que lleva. */
export const facingOf = (base: Phaser.GameObjects.Sprite): Facing => FACINGS[Math.floor(Number(base.frame.name) / 3)] ?? 'down';

/** Lo mismo, con diagonales: mira cuánto se ha movido desde la última vez. Se pide una vez por fotograma. */
export function headingOf(base: Phaser.GameObjects.Sprite): () => Facing8 {
  const heading = new Heading();
  let { x, y } = base;
  return () => {
    const walking = base.anims.isPlaying;
    const at = heading.update(walking ? base.x - x : 0, walking ? base.y - y : 0, facingOf(base));
    ({ x, y } = base);
    return at;
  };
}

/** En el recinto: anda, se sienta y hace gestos. */
export function dressPenLion(scene: Phaser.Scene, base: Phaser.GameObjects.Sprite, kind: LionKind): void {
  const life = new LionLife();
  const heading = headingOf(base);
  dress(scene, base, ...sheetOf(kind, 'paseo'), (delta) => life.update(delta, base.anims.isPlaying, heading()), (skin) => {
    const scale = PEN_SIZE[kind] / skin.width;
    skin.setOrigin(0.5, PEN_GROUND).setPosition(base.x, base.y + PEN_FEET * base.scaleY).setScale(base.scaleX * scale, base.scaleY * scale);
  });
}

/** Al darle de comer. Devuelve quien decide la cara, o null si no hay dibujos 3D. */
export function dressMealLion(scene: Phaser.Scene, base: Phaser.GameObjects.Sprite, kind: LionKind): LionMeal | null {
  const meal = new LionMeal();
  const dressed = dress(scene, base, ...sheetOf(kind, 'comida'), (delta) => meal.update(delta), (skin) => {
    skin.setPosition(base.x, base.y).setScale((base.displayWidth * MEAL_SIZE) / skin.width, (base.displayHeight * MEAL_SIZE) / skin.height);
  });
  return dressed ? meal : null;
}

/** El dibujo 3D que se ve ahora en vez de este sprite, o null si va con el de siempre. */
export function frame3d(base: Phaser.GameObjects.GameObject): string | null {
  return (base.getData(DATA) as string | undefined) ?? null;
}
