import * as Phaser from 'phaser';
import { FACING_ROWS, getArt, key3d } from '../art/art';
import type { Sheet3d } from '../art/manifest';
import { MealLife, PenLife, portraitPlace } from '../core/animal3d';
import { Heading, type Facing, type Facing8 } from '../core/facing';
import { LION_FRAMES, LionLife, LionMeal, smoothOnce, type FoodLook, type LionFrame, type LionKind, type LionSheet } from '../core/leon3d';
import type { Reaction } from '../data/animals';
import { LION_3D } from '../data/looks3d';
import { perchedUp3d } from './perched';
import { ratioOf, standUp } from './standing';
import { standIn, wears, type StandPlace } from './standIn';
import { holdUntil } from './Animal3d';

/**
 * Prueba: el león y la leona en 3D (dibujos sacados de Blender). El sprite de siempre sigue mandando (posición, toques,
 * zona de soltar la comida, efectos), pero no se pinta: encima va este, que lo copia en cada fotograma.
 */
const DATA = 'dibujo3d';
/** Su hoja de sano, que tiene que estar entera, y la de malito, que puede llegar más tarde o faltar. */
const sheetsOf = (kind: LionKind, sheet: LionSheet): [string[], readonly string[]] => [[`${kind}-${sheet}`, `${kind}-cuidado`], LION_FRAMES[sheet]];
const FACINGS = Object.keys(FACING_ROWS) as Facing[];
/** Lado (px del mundo) del dibujo en el recinto: el león de siempre mide 24, pero llena casi todo su cuadro. */
const PEN_SIZE: Record<LionKind, number> = { leon: 36, leona: 34 };
/** Altura del suelo dentro del dibujo del recinto (0 arriba, 1 abajo), y cuánto baja respecto al punto del animal. */
const PEN_GROUND = 0.846;
const PEN_FEET = 4;
/** Malito va sentado, con la cámara de comer: lo que mide sentado en el recinto (px del mundo) y cuánto más bajas le quedan las patas. */
const PEN_SEATED: Record<LionKind, number> = { leon: 32, leona: 27 };
const PEN_SEATED_DROP = 2.7;
/** Tamaño del dibujo al comer respecto al retrato de siempre. */
const MEAL_SIZE = 1.35;

/** Escala para que, sano y sin gestos, mida `height`. */
export const scaleFor = (info: Sheet3d, height: number): number => height / ((info.alto ?? 1) * info.frameHeight);

/** Los vestidos de ahora. Antes de soltar una hoja, quien la lleve puesta se la quita: vuelve a verse su figurita (con la vista de siempre, el dibujo de siempre). */
const worn = new Set<{ skin: Phaser.GameObjects.Image; undress: () => void }>();
export function undressFrom(texture: Phaser.Textures.Texture): void {
  for (const one of worn) if (one.skin.texture === texture) one.undress();
}

/**
 * Viste `base` con los dibujos de `sheets` (una hoja o varias: cada dibujo sale de la primera cargada que lo tenga). Si falta
 * alguno de `frames`, no lo viste. Una hoja puede llegar más tarde: se empieza a usar en cuanto se pida un dibujo suyo. Y se
 * puede soltar: mientras no esté, se ve `base`.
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
    if (known && scene.textures.exists(known.key)) return known;
    // `mano|anda-lado0`: el de la hoja `…-mano`, aunque otra tenga uno que se llama igual.
    const cut = name.indexOf('|');
    for (const sheet of typeof sheets === 'string' ? [sheets] : sheets) {
      if (cut > 0 && !sheet.endsWith(`-${name.slice(0, cut)}`)) continue;
      const info = getArt()?.dibujos3d[sheet];
      const key = key3d(sheet);
      const index = info?.frames.indexOf(name.slice(cut + 1)) ?? -1;
      if (!info || index < 0 || !scene.textures.exists(key)) continue;
      smoothOnce(scene.textures.get(key), Phaser.Textures.FilterMode.LINEAR);
      const at = { key, index, info };
      found.set(name, at);
      return at;
    }
    return null;
  };
  if (frames.some((name) => !find(name))) return false;
  const skin = standUp(scene.add.image(base.x, base.y, find(frames[0]!)!.key, 0), base);
  let shown = true;
  const usual = base.willRender;
  base.willRender = (camera) => !shown && usual.call(base, camera);
  const undress = (): void => {
    shown = false;
    skin.setTexture('__DEFAULT').setVisible(false);
    wears(base, false);
  };
  const wearing = { skin, undress };
  worn.add(wearing);
  const follow = (_time: number, delta: number): void => {
    const frame = next(delta);
    base.setData(DATA, frame.name);
    const at = find(frame.name);
    if (!at) {
      if (shown) undress();
      return;
    }
    shown = true;
    // Por la textura y no por su nombre: si se soltó y ha vuelto, es otra.
    if (skin.texture !== scene.textures.get(at.key)) skin.setTexture(at.key, at.index);
    else skin.setFrame(at.index);
    skin.setFlipX(frame.flip);
    skin.setVisible(base.visible).setAlpha(base.alpha).setAngle(base.angle).setDepth(base.depth);
    place(skin, at.info);
    wears(base, true);
  };
  follow(0, 0);
  const off = (): void => {
    scene.events.off(Phaser.Scenes.Events.POST_UPDATE, follow);
  };
  scene.events.on(Phaser.Scenes.Events.POST_UPDATE, follow);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, off);
  base.once(Phaser.GameObjects.Events.DESTROY, () => {
    off();
    scene.events.off(Phaser.Scenes.Events.SHUTDOWN, off);
    worn.delete(wearing);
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
    const at = heading.update(walking ? base.x - x : 0, walking ? (base.y - y) * ratioOf(base.scene) : 0, facingOf(base));
    ({ x, y } = base);
    return at;
  };
}

/** Lo viste ya, si su hoja está; si no, en cuanto llegue. Falso si el arte no la trae: se queda con el de siempre. */
function dressWhenReady(scene: Phaser.Scene, base: Phaser.GameObjects.Sprite, kind: LionKind, sheet: LionSheet, next: Parameters<typeof dress>[4], place: Parameters<typeof dress>[5]): boolean {
  const [sheets, frames] = sheetsOf(kind, sheet);
  const has = getArt()?.dibujos3d[sheets[0]!]?.frames;
  // Suya desde ya, aunque esté: las de comer se sueltan cuando no las usa nadie.
  const held = has ? holdUntil(scene, base, [sheets[0]!]) : null;
  if (dress(scene, base, sheets, frames, next, place)) return true;
  if (!held || !frames.every((name) => has!.includes(name))) return false;
  void held.then((ok) => {
    if (ok) dress(scene, base, sheets, frames, next, place);
  });
  return true;
}

/** En el recinto: anda, se sienta y hace gestos; si `sick` dice que está malito, se queda pachucho cuando para. */
export function dressPenLion(scene: Phaser.Scene, base: Phaser.GameObjects.Sprite, kind: LionKind, sick: () => boolean): void {
  let life = new LionLife();
  const ill = new PenLife(LION_3D, kind);
  let wasSick = false;
  const heading = headingOf(base);
  const next = (delta: number): LionFrame => {
    const now = sick();
    // Recién curado empieza de cero: no sigue con el gesto que dejó a medias al enfermar.
    if (wasSick && !now) life = new LionLife();
    wasSick = now;
    return now ? ill.update(delta, base.anims.isPlaying, heading(), true) : life.update(delta, base.anims.isPlaying, heading());
  };
  standIn(scene, base, kind, () => ({ feet: base.y + (PEN_FEET + PEN_SEATED_DROP) * base.scaleY - perchedUp3d(base), height: PEN_SEATED[kind] * base.scaleY, flat: PEN_SEATED[kind] * base.scaleX }), () => facingOf(base) === 'right');
  dressWhenReady(scene, base, kind, 'paseo', next, (skin, info) => {
    if (info === getArt()?.dibujos3d[`${kind}-cuidado`]) {
      const seated = scaleFor(info, PEN_SEATED[kind]);
      skin.setOrigin(0.5, info.suelo ?? 1).setPosition(base.x, base.y + (PEN_FEET + PEN_SEATED_DROP) * base.scaleY - perchedUp3d(base)).setScale(base.scaleX * seated, base.scaleY * seated);
      return;
    }
    const scale = PEN_SIZE[kind] / skin.width;
    skin.setOrigin(0.5, PEN_GROUND).setPosition(base.x, base.y + PEN_FEET * base.scaleY - perchedUp3d(base)).setScale(base.scaleX * scale, base.scaleY * scale);
  });
}

/** Lo que la pantalla de comer le cuenta al león. */
export interface LionTable {
  look(food: FoodLook | null): void;
  react(reaction: Reaction): void;
}

/** La figurita de una ventana, donde irá el retrato bueno. `size`: el de los que van más pequeños o más grandes que los demás. */
export function mealStand(base: Phaser.GameObjects.Sprite, size?: number): StandPlace {
  const { feet, height } = portraitPlace(base, size);
  return { feet, height, flat: (base.scaleX / base.scaleY) * height };
}

/** Al darle de comer. Devuelve quien decide la cara, o null si no hay dibujos 3D. */
export function dressMealLion(scene: Phaser.Scene, base: Phaser.GameObjects.Sprite, kind: LionKind, sick: () => boolean): LionTable | null {
  const meal = new LionMeal();
  const ill = new MealLife(LION_3D);
  standIn(scene, base, kind, () => mealStand(base));
  const dressed = dressWhenReady(scene, base, kind, 'comida', (delta) => (sick() ? ill.update(delta, true) : meal.update(delta)), (skin, info) => {
    const usual = getArt()?.dibujos3d[`${kind}-comida`];
    if (usual && info !== usual) {
      // Malito: del mismo tamaño y con las patas en el mismo sitio que en su hoja de comer.
      const size = (length: number): number => scaleFor(info, length * MEAL_SIZE * (usual.alto ?? 1));
      const feet = base.y + base.displayHeight * MEAL_SIZE * ((usual.suelo ?? 1) - 0.5);
      skin.setOrigin(0.5, info.suelo ?? 1).setPosition(base.x, feet).setScale(size(base.displayWidth), size(base.displayHeight));
      return;
    }
    skin.setOrigin(0.5).setPosition(base.x, base.y).setScale((base.displayWidth * MEAL_SIZE) / skin.width, (base.displayHeight * MEAL_SIZE) / skin.height);
  });
  if (!dressed) return null;
  return {
    look: (food) => [meal, ill].forEach((life) => life.look(food)),
    react: (reaction) => [meal, ill].forEach((life) => life.react(reaction)),
  };
}

/** El dibujo 3D que se ve ahora en vez de este sprite, o null si va con el de siempre. */
export function frame3d(base: Phaser.GameObjects.GameObject): string | null {
  return (base.getData(DATA) as string | undefined) ?? null;
}
