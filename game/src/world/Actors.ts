import * as Phaser from 'phaser';
import { actorMotion, setActorMotion } from './actorMotion';
import { dressPenAnimal, sickWatch } from './Animal3d';
import { dressPenLion } from './Leon3d';
import { ratioOf, standUp } from './standing';
import { onlyNew } from './standIn';
import { canDressKeeper } from './Cuidadora3d';
import { TEXTURES } from '../config';
import { depthForY } from '../core/depth';
import { facingFromDelta, type Facing } from '../core/facing';
import { ANIMALS, isTankSpecies, type AnimalId } from '../data/animals';
import { animalSide, PERSON_SIZE } from '../data/actorSizes';

export interface Walker {
  readonly object: Phaser.GameObjects.Sprite | Phaser.GameObjects.Text;
  readonly x: number;
  readonly y: number;
  moveTo(x: number, y: number): void;
  stop(): void;
  /** Se queda quieto mirando hacia un lado. */
  face(facing: Facing): void;
}

/** Base con las mismas medidas para los toques y para colocar la figura 3D. */
function actorBase(scene: Phaser.Scene, x: number, y: number, width: number, height: number, originY: number): Phaser.GameObjects.Sprite {
  const key = 'actor-base';
  const canvas = scene.textures.exists(key) ? scene.textures.get(key) : scene.textures.createCanvas(key, 48, 48)!;
  const frame = `${width}x${height}`;
  if (!canvas.has(frame)) canvas.add(frame, 0, 0, 0, width, height);
  const base = scene.add.sprite(x, y, key, frame).setOrigin(0.5, originY);
  base.willRender = () => false;
  return base;
}

class ActorWalker implements Walker {
  constructor(
    readonly object: Phaser.GameObjects.Sprite,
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
    const dx = x - this.x;
    const dy = y - this.y;
    if (dx === 0 && dy === 0) return;
    const facing = facingFromDelta(dx, dy * ratioOf(this.object.scene), actorMotion(this.object).facing);
    setActorMotion(this.object, facing, true);
    this.object.setPosition(x, y).setDepth(this.depthOf(y));
  }

  stop(): void {
    this.face(actorMotion(this.object).facing);
  }

  face(facing: Facing): void {
    setActorMotion(this.object, facing, false);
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
  if (onlyNew() && canDressKeeper(scene)) {
    return new ActorWalker(actorBase(scene, x, y, ...PERSON_SIZE, 0.85), depthOf);
  }
  return new PlainWalker(scene.add.sprite(x, y, TEXTURES.keeper), depthOf);
}

export function createVisitor(scene: Phaser.Scene, x: number, y: number, emoji: string): Walker {
  return new PlainWalker(
    scene.add.text(x, y, emoji, { fontSize: '12px' }).setOrigin(0.5, 0.8).setResolution(4).setDepth(4),
  );
}

/** `skin` indica el aspecto en 3D. Null si otra figura dibuja el caballo y su jinete. */
export function createAnimal(scene: Phaser.Scene, species: AnimalId, x: number, y: number, look: string = species, skin: string | null = look): Walker {
  if (onlyNew() && !isTankSpecies(species)) {
    const size = animalSide(species);
    const base = actorBase(scene, x, y, size, size, 0.75);
    if (skin !== null && species === 'leon') dressPenLion(scene, base, 'leon', sickWatch(scene, base, 'leon', 'leon'));
    else if (skin !== null) dressPenAnimal(scene, base, species, skin);
    return new ActorWalker(base);
  }
  return new PlainWalker(
    scene.add.text(x, y, ANIMALS[species].emoji, { fontSize: '22px' }).setOrigin(0.5).setResolution(4).setDepth(5),
  );
}

/** Caja del retrato para colocar el dibujo de comer o cuidar encima. */
export function animalPortrait(
  scene: Phaser.Scene,
  species: AnimalId,
  x: number,
  y: number,
  targetHeight: number,
): Phaser.GameObjects.Sprite | Phaser.GameObjects.Text {
  if (onlyNew() && !isTankSpecies(species)) {
    const size = animalSide(species);
    return actorBase(scene, x, y, size, size, 0.5).setScale(Math.max(1, Math.floor(targetHeight / size)));
  }
  return scene.add.text(x, y, ANIMALS[species].emoji, { fontSize: `${Math.round(targetHeight)}px` }).setOrigin(0.5);
}

/** La leona acompa?a al le?n. */
export function createCompanion(scene: Phaser.Scene, id: AnimalId, x: number, y: number): Walker | null {
  if (!onlyNew() || id !== 'leon') return null;
  const size = animalSide(id);
  const base = actorBase(scene, x, y, size, size, 0.75);
  dressPenLion(scene, base, 'leona', sickWatch(scene, base, 'leon', 'leona'));
  return new ActorWalker(base);
}
