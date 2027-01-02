import { actorMotion } from './actorMotion';
import * as Phaser from 'phaser';
import { artUrl, getArt, key3d } from '../art/art';
import type { Sheet3d } from '../art/manifest';
import { CareLife, MealLife, PenLife, portraitPlace, sizeOf, treatFrames, type Mud3d, type Sheet3dKind, type Species3d } from '../core/animal3d';
import type { FoodLook } from '../core/leon3d';
import { bathLook, hasBath, muddyOf } from '../core/bath3d';
import type { CleaningState } from '../core/cleaning';
import { wantedSheets } from '../core/nearSheets';
import { SheetUse } from '../core/sheetUse';
import type { AnimalId, Reaction } from '../data/animals';
import type { FoodId } from '../data/foods';
import { atStart3d, HEIGHT_3D, SIZE_3D, species3d } from '../data/looks3d';
import { openImage } from './openImage';
import { isPerched3d, leapOf3d, perchedUp3d } from './perched';
import { dress, facingOf, frame3d, headingOf, mealStand, scaleFor, undressFrom } from './Leon3d';
import { standIn } from './standIn';

/**
 * Animales en 3D encima del sprite de siempre, que sigue mandando (posición, toques, efectos). Sus hojas se cargan al hacer
 * falta y se sueltan cuando nadie las usa: mientras llegan, o si falta alguna, se ve su figurita (`standIn.ts`); con la vista de siempre, el
 * dibujo de siempre.
 */
const SICK = 'malito';
const CALLED = 'llamado';
const BUSY = 'gesto3d';
const AFLOAT = 'nadando';
const SLIDING = 'resbalando';
const SHORE = 'orilla';
const BROWSING = 'rama3d';
const PETTED = 'caricia';
const DIRTY = 'sucio';
const WALLOW = 'charco';
/** Cuánto barro se le ve en el baño (de 0 a 1), para las pruebas. */
const BATH_MUD = 'barro3d';
/** Cuánto baja el suelo del dibujo respecto al punto del animal en el recinto (como los leones). */
const PEN_FEET = 4;
/** Ms que tarda, más o menos, en subir o bajar de un salto que se sale del dibujo. */
const LIFT_MS = 70;

let loader: { textures: Phaser.Textures.TextureManager; sheets: SheetUse } | null = null;
/** Las hojas suben a la gráfica de una en una, con un respiro entre medias: varias a la vez dan un tirón. */
let turn: Promise<unknown> = Promise.resolve();
const UPLOAD_GAP_MS = 30;

/** La imagen se carga por su cuenta, sin el cargador de la escena: si la ventana se cierra a medias, no deja nada colgado. */
async function loadSheet(textures: Phaser.Textures.TextureManager, name: string): Promise<boolean> {
  const key = key3d(name);
  if (textures.exists(key)) return true;
  const info = getArt()?.dibujos3d[name];
  if (!info) return false;
  const image = await openImage(artUrl(info.file));
  await (turn = turn.then(() => new Promise((resolve) => setTimeout(resolve, UPLOAD_GAP_MS))));
  if (!textures.exists(key)) textures.addSpriteSheet(key, image as HTMLImageElement, { frameWidth: info.frameWidth, frameHeight: info.frameHeight });
  return textures.exists(key);
}

/** Suelta una hoja que ya no usa nadie (menos las que se cargan al arrancar, que se quedan). */
function freeSheet(textures: Phaser.Textures.TextureManager, name: string): void {
  const key = key3d(name);
  if (atStart3d(name) || !textures.exists(key)) return;
  const texture = textures.get(key);
  undressFrom(texture);
  const image = texture.source[0]?.image as unknown;
  textures.remove(key);
  if (typeof ImageBitmap === 'function' && image instanceof ImageBitmap) image.close();
}

function sheetsOf(scene: Phaser.Scene): SheetUse {
  const { textures } = scene;
  if (loader?.textures !== textures) loader = { textures, sheets: new SheetUse((name) => loadSheet(textures, name), (name) => freeSheet(textures, name)) };
  return loader.sheets;
}

const holders = new WeakSet<Phaser.GameObjects.GameObject>();
/**
 * `base` usa esas hojas: carga las que falten y son suyas hasta que las deja (`drop3d`) o desaparece. `false` si alguna no
 * está en el arte o no se ha podido cargar.
 */
export function hold3d(scene: Phaser.Scene, base: Phaser.GameObjects.GameObject, sheets: readonly string[]): Promise<boolean> {
  const use = sheetsOf(scene);
  if (!holders.has(base)) {
    holders.add(base);
    base.once(Phaser.GameObjects.Events.DESTROY, () => use.drop(base));
  }
  return use.hold(base, sheets);
}
export const drop3d = (scene: Phaser.Scene, base: Phaser.GameObjects.GameObject, sheets: readonly string[]): void => sheetsOf(scene).drop(base, sheets);

/** Ms entre intentos de una hoja que ha fallado. */
const AGAIN_MS = 3000;
/** Como `hold3d`, pero insiste hasta que llegan. Falso solo si antes desaparece `base` o ya no hacen falta (`needed`). */
export async function holdUntil(scene: Phaser.Scene, base: Phaser.GameObjects.GameObject, sheets: readonly string[], needed: () => boolean = () => true): Promise<boolean> {
  while (alive(base) && needed()) {
    if (await hold3d(scene, base, sheets)) return alive(base);
    await new Promise((resolve) => setTimeout(resolve, AGAIN_MS));
  }
  return false;
}

/** ¿Sigue en pantalla? Mientras se cargaba la hoja se ha podido cerrar la ventana. */
const alive = (base: Phaser.GameObjects.GameObject): boolean => (base.scene as Phaser.Scene | undefined) !== undefined;
const sheetName = (look: string, kind: Sheet3dKind): string => `${look}-${kind}`;
export const isTutorial = (scene: Phaser.Scene): boolean => scene.scene.isActive('Tutorial');

/** Las hojas de este animal, listas y enteras; null si el arte no las trae así o no se han podido cargar. `insist`: si fallan, las vuelve a pedir mientras diga que sí; null, una sola vez. */
async function ready(scene: Phaser.Scene, base: Phaser.GameObjects.Sprite, species: AnimalId, look: string, kinds: readonly Sheet3dKind[], insist: (() => boolean) | null = () => true): Promise<Species3d | null> {
  const def = species3d(species);
  const art = getArt();
  if (!def || !art) return null;
  const whole = kinds.every((kind) => {
    const frames = art.dibujos3d[sheetName(look, kind)]?.frames;
    return frames !== undefined && def.sheets[kind]?.every((name) => frames.includes(name)) === true;
  });
  const names = kinds.map((kind) => sheetName(look, kind));
  if (!whole || !(await (insist ? holdUntil(scene, base, names, insist) : hold3d(scene, base, names))) || !alive(base)) return null;
  return def;
}

/** Marca a un animal: malito, o que van a verlo (deja los gestos). */
export const setSick3d = (base: Phaser.GameObjects.GameObject, sick: boolean): void => void base.setData(SICK, sick);
export const setCalled3d = (base: Phaser.GameObjects.GameObject, called: boolean): void => void base.setData(CALLED, called);
/** Está en la orilla con el agua a ese lado: que beba. Se borra solo cuando acaba (o si lo deja a medias). */
export const setShore3d = (base: Phaser.GameObjects.GameObject, side: 'left' | 'right' | null): void => void base.setData(BROWSING, false).setData(SHORE, side);
/** Está junto a una rama que le queda a ese lado: que coma. Se acaba igual que beber. */
export const setBranch3d = (base: Phaser.GameObjects.GameObject, side: 'left' | 'right'): void => void base.setData(BROWSING, true).setData(SHORE, side);
/** ¿Trae ya su hoja los dibujos de comer de lo alto? */
export const canBrowse3d = (species: AnimalId, look: string | null): boolean => {
  const has = look === null ? undefined : getArt()?.dibujos3d[sheetName(look, 'paseo')]?.frames;
  return species3d(species)?.browses?.frames.every((f) => has?.includes(f)) === true;
};
export const isDrinking3d = (base: Phaser.GameObjects.GameObject): boolean => (base.getData(SHORE) ?? null) !== null;
/** Un visitante la está acariciando. */
export const setPetted3d = (base: Phaser.GameObjects.GameObject): void => void base.setData(PETTED, true);
/** Está sucio de barro. */
export const setDirty3d = (base: Phaser.GameObjects.GameObject, dirty: boolean): void => void base.setData(DIRTY, dirty);
/** Está en el charco de barro: que se revuelque. Se borra solo cuando acaba (o si lo deja a medias). */
export const setWallow3d = (base: Phaser.GameObjects.GameObject, wallow: boolean | 'water'): void => void base.setData(WALLOW, wallow);
export const isWallowing3d = (base: Phaser.GameObjects.GameObject): boolean => !!base.getData(WALLOW);
/** Está en el agua, nadando. */
export const setAfloat3d = (base: Phaser.GameObjects.GameObject, afloat: boolean): void => void base.setData(AFLOAT, afloat);
/** Va de barriga por la nieve. */
export const setSliding3d = (base: Phaser.GameObjects.GameObject, sliding: boolean): void => void base.setData(SLIDING, sliding);
/** ¿A mitad de un gesto? El recinto espera a que lo acabe antes de llevarlo a otro sitio. */
export const isBusy3d = (base: Phaser.GameObjects.GameObject): boolean => base.getData(BUSY) === true;

/**
 * ¿Hay que enseñarlo malito? Su hoja no se carga hasta que lo está; mientras llega (o si falta), sigue como sano.
 */
export const sickWatch = (scene: Phaser.Scene, base: Phaser.GameObjects.Sprite, species: AnimalId, look: string): (() => boolean) =>
  sheetWatch(scene, base, species, look, 'cuidado', () => base.getData(SICK) === true);

/** ¿`needed` y ya está su hoja? Se pide cuando hace falta y se deja cuando ya no. */
function sheetWatch(scene: Phaser.Scene, base: Phaser.GameObjects.Sprite, species: AnimalId, look: string, kind: Sheet3dKind, needed: () => boolean): () => boolean {
  let sheet: 'no' | 'pedida' | 'lista' = 'no';
  return () => {
    if (!needed()) {
      if (sheet !== 'no') drop3d(scene, base, [sheetName(look, kind)]);
      sheet = 'no';
      return false;
    }
    if (sheet === 'no') {
      sheet = 'pedida';
      void ready(scene, base, species, look, [kind], () => sheet === 'pedida').then((ok) => {
        if (ok && sheet === 'pedida') sheet = 'lista';
      });
    }
    return sheet === 'lista';
  };
}

/** Un animal de recinto y su hoja de paseo, que se tiene o no según lo cerca que esté de la pantalla (`stock3d`). */
interface Walker3d {
  readonly name: string;
  readonly mb: number;
  /** Recién llegado y aún sin ver: su hoja tiene preferencia. */
  fresh: boolean;
  wanted: boolean;
  /** Antes de este momento (`scene.time.now`) no se vuelve a pedir: la última vez falló. */
  retryAt: number;
  dressed: boolean;
  dress(): Promise<boolean>;
}
const walkers = new WeakMap<Phaser.GameObjects.GameObject, Walker3d>();
const RETRY_MS = 10_000;

/** Acaba de llegar (o de abrirse su recinto): que esté listo cuando vayan a verlo. */
export function setFresh3d(base: Phaser.GameObjects.GameObject): void {
  const walker = walkers.get(base);
  if (walker) walker.fresh = true;
}

/** Repasa qué hojas de paseo hay que tener. `distance`: de la pantalla a su recinto. Se llama cada poco, no en cada fotograma. */
export function stock3d(scene: Phaser.Scene, animals: readonly { base: Phaser.GameObjects.GameObject; distance: number }[]): void {
  const all = animals.flatMap(({ base, distance }) => {
    const walker = walkers.get(base);
    return walker ? [{ base, distance, walker }] : [];
  });
  const wanted = wantedSheets(all.map(({ distance, walker: { name, mb, fresh } }) => ({ name, mb, fresh, distance, loaded: scene.textures.exists(key3d(name)) })));
  for (const { base, distance, walker } of all) {
    if (distance <= 0) walker.fresh = false;
    const want = wanted.has(walker.name);
    if (want === walker.wanted || (want && scene.time.now < walker.retryAt)) continue;
    walker.wanted = want;
    if (!want) {
      drop3d(scene, base, [walker.name]);
      continue;
    }
    void (walker.dressed ? hold3d(scene, base, [walker.name]) : walker.dress()).then((ok) => {
      if (ok) return;
      walker.wanted = false;
      if (alive(base)) walker.retryAt = scene.time.now + RETRY_MS;
    });
  }
}

/** En el recinto. Se apunta al crear el animal y se viste cuando toca tener su hoja y llega. */
export function dressPenAnimal(scene: Phaser.Scene, base: Phaser.GameObjects.Sprite, species: AnimalId, look: string): void {
  const name = sheetName(look, 'paseo');
  const seated = (HEIGHT_3D[look] ?? 0) * (SIZE_3D[look]?.seat ?? 1);
  standIn(scene, base, look, () => ({ feet: base.y + PEN_FEET * base.scaleY - perchedUp3d(base), height: seated * base.scaleY, flat: seated * base.scaleX }), () => facingOf(base) === 'right');
  const info = getArt()?.dibujos3d[name];
  if (!info || !species3d(species) || !HEIGHT_3D[look]) return;
  const walker: Walker3d = {
    name,
    mb: (info.frames.length * info.frameWidth * info.frameHeight * 4) / 1e6,
    fresh: false,
    wanted: false,
    retryAt: 0,
    dressed: false,
    dress: async () => {
      // Aquí no se insiste: `stock3d` la vuelve a pedir si aún está cerca.
      const def = await ready(scene, base, species, look, ['paseo'], null);
      if (!def) return false;
      // Se ha podido alejar y volver mientras llegaba: vestido, solo una vez.
      if (!walker.dressed) walker.dressed = dressWalker(scene, base, species, look, def, () => walker.wanted);
      return true;
    },
  };
  walkers.set(base, walker);
}

function dressWalker(scene: Phaser.Scene, base: Phaser.GameObjects.Sprite, species: AnimalId, look: string, def: Species3d, wanted: () => boolean): boolean {
  const height = HEIGHT_3D[look]!;
  const life = new PenLife(def, look);
  const heading = headingOf(base);
  const lifts = def.lift?.[look];
  let lift = 0;
  const small = SIZE_3D[look];
  // Sus hojas se sacan con la misma cámara: mandan las medidas de la de paseo, y malito no cambia de tamaño.
  const alto = small && getArt()?.dibujos3d[sheetName(look, 'paseo')]?.alto;
  let size = 1;
  // De lejos no hacen falta ni la de malito ni la de barro.
  const isSick = sheetWatch(scene, base, species, look, 'cuidado', () => wanted() && base.getData(SICK) === true);
  // La hoja con barro se va pidiendo mientras se revuelca, para tenerla al salir del charco.
  const hasMud = sheetWatch(scene, base, species, look, 'barro', () => wanted() && (base.getData(DIRTY) === true || base.getData(WALLOW) === true));
  return dress(
    scene,
    base,
    [sheetName(look, 'paseo'), sheetName(look, 'cuidado'), sheetName(look, 'barro')],
    def.sheets.paseo,
    (delta) => {
      const shore = (base.getData(SHORE) as 'left' | 'right' | null | undefined) ?? null;
      if (base.getData(PETTED) === true) {
        base.setData(PETTED, false);
        life.petted();
      }
      life.browsing = base.getData(BROWSING) === true;
      life.sliding = base.getData(SLIDING) === true;
      life.perched = isPerched3d(base);
      life.leap = leapOf3d(base);
      // Sin verse (un caballo que alguien monta), nada de gestos: al volver no aparece a medias de uno.
      const frame = life.update(delta, actorMotion(base).walking, heading(), isSick(), base.getData(CALLED) === true || !base.visible || isTutorial(scene), shore, base.getData(AFLOAT) === true, { dirty: hasMud() && base.getData(DIRTY) === true, wallow: base.getData(WALLOW) as Mud3d['wallow'] });
      if (life.sated) setShore3d(base, null);
      if (life.rolled) setWallow3d(base, false);
      base.setData(BUSY, life.busy);
      lift += ((lifts?.[frame.name] ?? 0) - lift) * Math.min(1, delta / LIFT_MS);
      size += (sizeOf(frame.name, small) - size) * Math.min(1, delta / LIFT_MS);
      return frame;
    },
    (skin, info) => {
      const scale = scaleFor(alto ? { ...info, alto } : info, height * size);
      skin.setOrigin(0.5, info.suelo ?? 1).setPosition(base.x, base.y + (PEN_FEET - lift * height) * base.scaleY - perchedUp3d(base)).setScale(base.scaleX * scale, base.scaleY * scale);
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
  react(reaction: Reaction, food?: FoodId): void;
}

/** Al darle de comer. Devuelve quien decide la cara, o null si esa especie no tiene dibujos en 3D. */
export function dressMealAnimal(scene: Phaser.Scene, base: Phaser.GameObjects.Sprite, species: AnimalId, look: string, sick: boolean): Meal3d | null {
  const def = species3d(species);
  if (!def) return null;
  const life = new MealLife(def, Math.random, look);
  standIn(scene, base, look, () => mealStand(base, SIZE_3D[look]?.portrait));
  const kinds: Sheet3dKind[] = sick ? ['comida', 'cuidado'] : ['comida'];
  void ready(scene, base, species, look, kinds).then((ok) => {
    if (!ok) return;
    const frames = [...kinds.flatMap((kind) => def.sheets[kind] ?? []), ...treatFrames(def, look)];
    dress(scene, base, kinds.map((kind) => sheetName(look, kind)), frames, (delta) => life.update(delta, sick, isTutorial(scene)), (skin, info) => placePortrait(base, skin, info, look));
  });
  return life;
}

/** Malito en la camilla o al curarlo. Devuelve su vida (para `cured()`), o null si no tiene dibujos en 3D. */
export function dressCareAnimal(scene: Phaser.Scene, base: Phaser.GameObjects.Sprite, species: AnimalId, look: string): CareLife | null {
  const def = species3d(species);
  if (!def) return null;
  const life = new CareLife(def);
  standIn(scene, base, look, () => mealStand(base, SIZE_3D[look]?.portrait));
  void ready(scene, base, species, look, ['cuidado']).then((ok) => {
    if (ok) dress(scene, base, [sheetName(look, 'cuidado')], def.sheets.cuidado, (delta) => life.update(delta), (skin, info) => placePortrait(base, skin, info, look));
  });
  return life;
}

/** Ms que le dura la risa desde el último roce. */
const TICKLED_MS = 350;
/** En el baño, algo más pequeño y más arriba que al comer: los letreros quedan justo encima de la cabeza y en las patas. */
const BATH_SIZE = 0.85;
const BATH_LIFT = 0.05;
/** Cuánto se hincha al respirar en el baño. */
const BATH_BREATH = 0.012;

/** El baño: lo que la ventana de limpiar le cuenta al animal. */
export interface Bath3d {
  rubbed(): void;
}

/**
 * En el baño. Debajo, el dibujo limpio de la cara que toca; encima, el mismo con barro, que se borra según se frota esa cara.
 * `state`, cómo va la limpieza; `ready`, cuando ya se ve en 3D. Null si su especie no trae los dibujos del baño.
 */
export function dressCleanAnimal(scene: Phaser.Scene, base: Phaser.GameObjects.Sprite, species: AnimalId, look: string, state: () => CleaningState, onReady: () => void): Bath3d | null {
  const def = species3d(species);
  if (!def || !hasBath(def)) return null;
  let clock = 0;
  let tickled = 0;
  standIn(scene, base, look, () => {
    const { feet, height, flat } = mealStand(base, SIZE_3D[look]?.portrait);
    return { feet: feet - base.displayHeight * BATH_LIFT, height: height * BATH_SIZE, flat: flat * BATH_SIZE };
  });
  void ready(scene, base, species, look, ['cuidado']).then((ok) => {
    if (!ok) return;
    const name = sheetName(look, 'cuidado');
    const { frames } = getArt()!.dibujos3d[name]!;
    let now = bathLook(state(), 0, false);
    let mud: Phaser.GameObjects.Image | null = null;
    const dressed = dress(
      scene,
      base,
      [name],
      def.sheets.cuidado,
      (delta) => {
        clock += delta;
        tickled = Math.max(0, tickled - delta);
        now = bathLook(state(), clock, tickled > 0);
        base.setData(BATH_MUD, now.mud);
        return now;
      },
      (skin, info) => {
        placePortrait(base, skin, info, look);
        skin.y -= base.displayHeight * BATH_LIFT;
        skin.setScale(skin.scaleX * BATH_SIZE, skin.scaleY * BATH_SIZE * (1 + BATH_BREATH * Math.sin(clock / 330)));
        mud ??= scene.add.image(0, 0, key3d(name));
        mud.setVisible(now.mud > 0 && skin.visible);
        if (!mud.visible) return;
        mud.setFrame(frames.indexOf(muddyOf(now.name))).setAlpha(now.mud * skin.alpha).setFlipX(skin.flipX).setAngle(skin.angle).setDepth(skin.depth);
        mud.setOrigin(skin.originX, skin.originY).setPosition(skin.x, skin.y).setScale(skin.scaleX, skin.scaleY);
      },
    );
    base.once(Phaser.GameObjects.Events.DESTROY, () => mud?.destroy());
    if (dressed) onReady();
  });
  return { rubbed: () => void (tickled = TICKLED_MS) };
}

/** Qué dibujo del baño se ve y con cuánto barro (para pruebas); null si va con el de siempre. */
export function bath3d(base: Phaser.GameObjects.GameObject): { name: string; mud: number } | null {
  const name = frame3d(base);
  return name === null ? null : { name, mud: Number(base.getData(BATH_MUD) ?? 0) };
}
