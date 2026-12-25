import * as Phaser from 'phaser';
import { artUrl, getArt, key3d } from '../art/art';
import type { Sheet3d } from '../art/manifest';
import { CareLife, MealLife, PenLife, portraitPlace, sizeOf, type Sheet3dKind, type Species3d } from '../core/animal3d';
import type { FoodLook } from '../core/leon3d';
import { SheetLoader } from '../core/sheetLoader';
import type { AnimalId, Reaction } from '../data/animals';
import { HEIGHT_3D, SIZE_3D, species3d } from '../data/looks3d';
import { dress, headingOf, scaleFor } from './Leon3d';

/**
 * Animales en 3D encima del sprite de siempre, que sigue mandando (posición, toques, efectos). Sus hojas se cargan al hacer
 * falta: mientras llegan, o si falta alguna, se ve el de siempre.
 */
const SICK = 'malito';
const CALLED = 'llamado';
const BUSY = 'gesto3d';
const AFLOAT = 'nadando';
const SHORE = 'orilla';
const PETTED = 'caricia';
/** Cuánto baja el suelo del dibujo respecto al punto del animal en el recinto (como los leones). */
const PEN_FEET = 4;
/** Ms que tarda, más o menos, en subir o bajar de un salto que se sale del dibujo. */
const LIFT_MS = 70;

let loader: { textures: Phaser.Textures.TextureManager; sheets: SheetLoader } | null = null;

/** La imagen se carga por su cuenta, sin el cargador de la escena: si la ventana se cierra a medias, no deja nada colgado. */
async function loadSheet(textures: Phaser.Textures.TextureManager, name: string): Promise<boolean> {
  const key = key3d(name);
  if (textures.exists(key)) return true;
  const info = getArt()?.dibujos3d[name];
  if (!info) return false;
  const image = new Image();
  image.src = artUrl(info.file);
  await image.decode();
  if (!textures.exists(key)) textures.addSpriteSheet(key, image, { frameWidth: info.frameWidth, frameHeight: info.frameHeight });
  return textures.exists(key);
}

/** Carga las hojas que falten; `false` si alguna no está en el arte o no se ha podido cargar. */
export function ensure3d(scene: Phaser.Scene, sheets: readonly string[]): Promise<boolean> {
  const { textures } = scene;
  if (loader?.textures !== textures) loader = { textures, sheets: new SheetLoader((name) => loadSheet(textures, name)) };
  return loader.sheets.ensure(sheets);
}

/** ¿Sigue en pantalla? Mientras se cargaba la hoja se ha podido cerrar la ventana. */
const alive = (base: Phaser.GameObjects.GameObject): boolean => (base.scene as Phaser.Scene | undefined) !== undefined;
const sheetName = (look: string, kind: Sheet3dKind): string => `${look}-${kind}`;
const isTutorial = (scene: Phaser.Scene): boolean => scene.scene.isActive('Tutorial');

/** Las hojas de este animal, listas y enteras; null si hay que dejar el dibujo de siempre. */
async function ready(scene: Phaser.Scene, base: Phaser.GameObjects.Sprite, species: AnimalId, look: string, kinds: readonly Sheet3dKind[]): Promise<Species3d | null> {
  const def = species3d(species);
  const art = getArt();
  if (!def || !art) return null;
  const whole = kinds.every((kind) => {
    const frames = art.dibujos3d[sheetName(look, kind)]?.frames;
    return frames !== undefined && def.sheets[kind].every((name) => frames.includes(name));
  });
  if (!whole || !(await ensure3d(scene, kinds.map((kind) => sheetName(look, kind)))) || !alive(base)) return null;
  return def;
}

/** Marca a un animal: malito, o que van a verlo (deja los gestos). */
export const setSick3d = (base: Phaser.GameObjects.GameObject, sick: boolean): void => void base.setData(SICK, sick);
export const setCalled3d = (base: Phaser.GameObjects.GameObject, called: boolean): void => void base.setData(CALLED, called);
/** Está en la orilla con el agua a ese lado: que beba. Se borra solo cuando acaba (o si lo deja a medias). */
export const setShore3d = (base: Phaser.GameObjects.GameObject, side: 'left' | 'right' | null): void => void base.setData(SHORE, side);
export const isDrinking3d = (base: Phaser.GameObjects.GameObject): boolean => (base.getData(SHORE) ?? null) !== null;
/** Un visitante la está acariciando. */
export const setPetted3d = (base: Phaser.GameObjects.GameObject): void => void base.setData(PETTED, true);
/** Está en el agua, nadando. */
export const setAfloat3d = (base: Phaser.GameObjects.GameObject, afloat: boolean): void => void base.setData(AFLOAT, afloat);
/** ¿A mitad de un gesto? El recinto espera a que lo acabe antes de llevarlo a otro sitio. */
export const isBusy3d = (base: Phaser.GameObjects.GameObject): boolean => base.getData(BUSY) === true;

/**
 * ¿Hay que enseñarlo malito? Su hoja no se carga hasta que lo está; mientras llega (o si falta), sigue como sano.
 */
export function sickWatch(scene: Phaser.Scene, base: Phaser.GameObjects.Sprite, species: AnimalId, look: string): () => boolean {
  let sheet: 'no' | 'pedida' | 'lista' = 'no';
  return () => {
    if (base.getData(SICK) !== true) return false;
    if (sheet === 'no') {
      sheet = 'pedida';
      void ready(scene, base, species, look, ['cuidado']).then((ok) => {
        if (ok) sheet = 'lista';
      });
    }
    return sheet === 'lista';
  };
}

/** En el recinto. Se pide al crear el animal y se viste cuando llega su hoja. */
export async function dressPenAnimal(scene: Phaser.Scene, base: Phaser.GameObjects.Sprite, species: AnimalId, look: string): Promise<void> {
  const def = await ready(scene, base, species, look, ['paseo']);
  const height = HEIGHT_3D[look];
  if (!def || !height) return;
  const life = new PenLife(def, look);
  const heading = headingOf(base);
  const lifts = def.lift?.[look];
  let lift = 0;
  const small = SIZE_3D[look];
  // Sus hojas se sacan con la misma cámara: mandan las medidas de la de paseo, y malito no cambia de tamaño.
  const alto = small && getArt()?.dibujos3d[sheetName(look, 'paseo')]?.alto;
  let size = 1;
  const isSick = sickWatch(scene, base, species, look);
  dress(
    scene,
    base,
    [sheetName(look, 'paseo'), sheetName(look, 'cuidado')],
    def.sheets.paseo,
    (delta) => {
      const shore = (base.getData(SHORE) as 'left' | 'right' | null | undefined) ?? null;
      if (base.getData(PETTED) === true) {
        base.setData(PETTED, false);
        life.petted();
      }
      const frame = life.update(delta, base.anims.isPlaying, heading(), isSick(), base.getData(CALLED) === true || isTutorial(scene), shore, base.getData(AFLOAT) === true);
      if (life.sated) setShore3d(base, null);
      base.setData(BUSY, life.busy);
      lift += ((lifts?.[frame.name] ?? 0) - lift) * Math.min(1, delta / LIFT_MS);
      size += (sizeOf(frame.name, small) - size) * Math.min(1, delta / LIFT_MS);
      return frame;
    },
    (skin, info) => {
      const scale = scaleFor(alto ? { ...info, alto } : info, height * size);
      skin.setOrigin(0.5, info.suelo ?? 1).setPosition(base.x, base.y + (PEN_FEET - lift * height) * base.scaleY).setScale(base.scaleX * scale, base.scaleY * scale);
    },
  );
}

/** Con las patas donde las tiene el retrato de siempre, y siguiendo sus botes. */
function placePortrait(base: Phaser.GameObjects.Sprite, skin: Phaser.GameObjects.Image, info: Sheet3d, look: string): void {
  const { feet, height } = portraitPlace(base, SIZE_3D[look]?.portrait);
  // A lo ancho, la proporción que tenga en ese momento el de siempre (sus botes lo aplastan y lo estiran).
  const flat = (base.scaleX / base.scaleY) * height;
  skin
    .setOrigin(0.5, info.suelo ?? 1)
    .setPosition(base.x, feet)
    .setScale(scaleFor(info, flat), scaleFor(info, height));
}

/** Lo que la pantalla de comer le cuenta al animal; antes de que llegue su hoja, no hace nada. */
export interface Meal3d {
  look(food: FoodLook | null): void;
  react(reaction: Reaction): void;
}

/** Al darle de comer. Devuelve quien decide la cara, o null si esa especie no tiene dibujos en 3D. */
export function dressMealAnimal(scene: Phaser.Scene, base: Phaser.GameObjects.Sprite, species: AnimalId, look: string, sick: boolean): Meal3d | null {
  const def = species3d(species);
  if (!def) return null;
  const life = new MealLife(def);
  const kinds: Sheet3dKind[] = sick ? ['comida', 'cuidado'] : ['comida'];
  void ready(scene, base, species, look, kinds).then((ok) => {
    if (!ok) return;
    const frames = kinds.flatMap((kind) => def.sheets[kind]);
    dress(scene, base, kinds.map((kind) => sheetName(look, kind)), frames, (delta) => life.update(delta, sick, isTutorial(scene)), (skin, info) => placePortrait(base, skin, info, look));
  });
  return life;
}

/** Malito en la camilla o al curarlo. Devuelve su vida (para `cured()`), o null si no tiene dibujos en 3D. */
export function dressCareAnimal(scene: Phaser.Scene, base: Phaser.GameObjects.Sprite, species: AnimalId, look: string): CareLife | null {
  const def = species3d(species);
  if (!def) return null;
  const life = new CareLife(def);
  void ready(scene, base, species, look, ['cuidado']).then((ok) => {
    if (ok) dress(scene, base, [sheetName(look, 'cuidado')], def.sheets.cuidado, (delta) => life.update(delta), (skin, info) => placePortrait(base, skin, info, look));
  });
  return life;
}
