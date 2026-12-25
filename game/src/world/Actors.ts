import { dolphinLookKey } from './tankArt';
import * as Phaser from 'phaser';
import { ART_KEYS, animalKey, animalSheet, companionKey, getArt, idleFrame, lookOr, petKey, visitorKey, walkAnimKey } from '../art/art';
import { dressPenAnimal, sickWatch } from './Animal3d';
import { dressPenLion } from './Leon3d';
import { ratioOf, standUp } from './standing';
import { TEXTURES } from '../config';
import { depthForY } from '../core/depth';
import { facingFromDelta, type Facing } from '../core/facing';
import { ANIMALS, isTankSpecies, type AnimalId } from '../data/animals';

export interface Walker {
  readonly object: Phaser.GameObjects.Sprite | Phaser.GameObjects.Text;
  readonly x: number;
  readonly y: number;
  moveTo(x: number, y: number): void;
  stop(): void;
  /** Se queda quieto mirando hacia un lado. */
  face(facing: Facing): void;
}

/** Sprite con animación de andar en 4 direcciones (hojas 3×4 de VectoRaith). */
export class SpriteWalker implements Walker {
  private facing: Facing = 'down';
  private walking = false;

  constructor(
    readonly object: Phaser.GameObjects.Sprite,
    private readonly textureKey: string,
    private readonly depthOf: (y: number) => number = depthForY,
  ) {
    standUp(object).setFrame(idleFrame(this.facing)).setDepth(depthOf(object.y));
  }

  get x(): number {
    return this.object.x;
  }

  get y(): number {
    return this.object.y;
  }

  moveTo(x: number, y: number): void {
    const dx = x - this.object.x;
    const dy = y - this.object.y;
    if (dx === 0 && dy === 0) return;
    const facing = facingFromDelta(dx, dy * ratioOf(this.object.scene), this.facing);
    if (!this.walking || facing !== this.facing) {
      this.facing = facing;
      this.walking = true;
      this.object.play(walkAnimKey(this.textureKey, facing), true);
    }
    this.object.setPosition(x, y).setDepth(this.depthOf(y));
  }

  stop(): void {
    if (!this.walking) return;
    this.walking = false;
    this.object.stop();
    this.object.setFrame(idleFrame(this.facing));
  }

  face(facing: Facing): void {
    this.stop();
    this.facing = facing;
    this.object.setFrame(idleFrame(facing));
  }
}

/** Modo provisional: se mueve sin animación. */
export class PlainWalker implements Walker {
  constructor(
    readonly object: Phaser.GameObjects.Sprite | Phaser.GameObjects.Text,
    private readonly depthOf: (y: number) => number = depthForY,
  ) {
    standUp(object).setDepth(depthOf(object.y));
  }

  get x(): number {
    return this.object.x;
  }

  get y(): number {
    return this.object.y;
  }

  moveTo(x: number, y: number): void {
    this.object.setPosition(x, y).setDepth(this.depthOf(y));
  }

  stop(): void {}

  face(): void {}
}

/** `depthOf` permite otra forma de ordenar (en la tienda se ordena por la Y del interior). */
export function createKeeper(scene: Phaser.Scene, x: number, y: number, depthOf: (y: number) => number = depthForY): Walker {
  if (getArt()) {
    const sprite = scene.add.sprite(x, y, ART_KEYS.keeper).setOrigin(0.5, 0.85);
    return new SpriteWalker(sprite, ART_KEYS.keeper, depthOf);
  }
  return new PlainWalker(scene.add.sprite(x, y, TEXTURES.keeper), depthOf);
}

/** El dibujo de andar de un visitante (su orden en `visitors` del arte): se repiten si hay más visitantes que dibujos. */
export function visitorLook(index: number): number {
  const count = getArt()?.visitors.length ?? 0;
  return count > 0 ? index % count : index;
}

export function createVisitor(scene: Phaser.Scene, index: number, x: number, y: number, emoji: string): Walker {
  const art = getArt();
  if (art && art.visitors.length > 0) {
    const key = visitorKey(visitorLook(index));
    const sprite = scene.add.sprite(x, y, key).setOrigin(0.5, 0.85).setDepth(4);
    return new SpriteWalker(sprite, key);
  }
  return new PlainWalker(
    scene.add.text(x, y, emoji, { fontSize: '12px' }).setOrigin(0.5, 0.8).setResolution(4).setDepth(4),
  );
}

/** `look`: hoja de sprites de ese animal en concreto (por defecto, la de su especie). `skin`: el nombre de sus hojas en 3D, si es otro; null, siempre con el dibujo de siempre. */
export function createAnimal(scene: Phaser.Scene, species: AnimalId, x: number, y: number, look: string = species, skin: string | null = look): Walker {
  if (getArt()?.animals[lookOr(look, species)]) {
    const key = animalKey(lookOr(look, species));
    const sprite = scene.add.sprite(x, y, key).setOrigin(0.5, 0.75).setDepth(5);
    if (skin !== null && species === 'leon') dressPenLion(scene, sprite, 'leon', sickWatch(scene, sprite, 'leon', 'leon'));
    else if (skin !== null) dressPenAnimal(scene, sprite, species, skin);
    return new SpriteWalker(sprite, key);
  }
  return new PlainWalker(
    scene.add.text(x, y, ANIMALS[species].emoji, { fontSize: '22px' }).setOrigin(0.5).setResolution(4).setDepth(5),
  );
}

/** Retrato grande del animal, o de su acompañante con `companion` (pose quieta de perfil, la más reconocible) con escala entera para que el pixel art se vea nítido. */
export function animalPortrait(
  scene: Phaser.Scene,
  species: AnimalId,
  x: number,
  y: number,
  targetHeight: number,
  look: string = species,
  companion = false,
): Phaser.GameObjects.Sprite | Phaser.GameObjects.Text {
  const art = getArt();
  const sheet = companion ? art?.companions[species] : undefined;
  if (sheet) {
    const scale = Math.max(1, Math.floor(targetHeight / sheet.frameHeight));
    return scene.add.sprite(x, y, companionKey(species), idleFrame('right')).setScale(scale);
  }
  // Los delfines no tienen hoja de andar: su retrato sale de su hoja de la pecera (o el emoji).
  const tank = isTankSpecies(species) ? dolphinLookKey(scene, look) : null;
  if (tank) {
    const frameH = scene.textures.get(tank).get(0).height;
    return scene.add.sprite(x, y, tank, 0).setScale(Math.max(1, Math.floor(targetHeight / frameH)));
  }
  const use = lookOr(look, species);
  if (art?.animals[use]) {
    const scale = Math.max(1, Math.floor(targetHeight / animalSheet(art, use).frameHeight));
    return scene.add.sprite(x, y, animalKey(use), idleFrame('right')).setScale(scale);
  }
  return scene.add.text(x, y, ANIMALS[species].emoji, { fontSize: `${Math.round(targetHeight)}px` }).setOrigin(0.5);
}

/** Animal decorativo que acompaña al principal (p. ej. la leona). Solo existe con arte. */
export function createCompanion(scene: Phaser.Scene, id: AnimalId, x: number, y: number): Walker | null {
  if (!getArt()?.companions[id]) return null;
  const key = companionKey(id);
  const sprite = scene.add.sprite(x, y, key).setOrigin(0.5, 0.75);
  if (id === 'leon') dressPenLion(scene, sprite, 'leona', sickWatch(scene, sprite, 'leon', 'leona'));
  return new SpriteWalker(sprite, key);
}

/** Emoji de una mascota cuando no hay arte (modo provisional). */
const PET_EMOJI = '🐕';

/** Mascota de la cuidadora (Luna): anda como los animales; sin arte, un emoji. */
export function createPet(scene: Phaser.Scene, id: string, x: number, y: number, depthOf: (y: number) => number = depthForY): Walker {
  if (getArt()?.pets[id]) {
    const key = petKey(id);
    const sprite = scene.add.sprite(x, y, key).setOrigin(0.5, 0.75);
    return new SpriteWalker(sprite, key, depthOf);
  }
  return new PlainWalker(scene.add.text(x, y, PET_EMOJI, { fontSize: '12px' }).setOrigin(0.5, 0.75).setResolution(4), depthOf);
}

/** Retrato de la mascota para la tienda: pose quieta de perfil, a escala entera. */
export function petPortrait(scene: Phaser.Scene, id: string, x: number, y: number, targetHeight: number): Phaser.GameObjects.Sprite | Phaser.GameObjects.Text {
  const sheet = getArt()?.pets[id];
  if (sheet) {
    const scale = Math.max(1, Math.floor(targetHeight / sheet.frameHeight));
    return scene.add.sprite(x, y, petKey(id), idleFrame('right')).setScale(scale);
  }
  return scene.add.text(x, y, PET_EMOJI, { fontSize: `${Math.round(targetHeight * 0.7)}px` }).setOrigin(0.5);
}
