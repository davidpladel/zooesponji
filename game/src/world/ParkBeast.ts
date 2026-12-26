import type * as Phaser from 'phaser';
import { depthForY } from '../core/depth';
import { Heading, type Facing, type Facing8 } from '../core/facing';
import type { LionFrame } from '../core/leon3d';
import type { Sheet3d } from '../art/manifest';
import { PlainWalker, type Walker } from './Actors';
import { dress, scaleFor } from './Leon3d';
import { ratioOf } from './standing';
import { hasSheet, Wardrobe } from './Visitor3d';

const BLANK = 32;

export interface BeastLook {
  sheet: string;
  frames: readonly string[];
  /** Lo que mide de pie (px del mapa). */
  stands: number;
  depthOf?: (y: number) => number;
  next: (delta: number, moved: number, facing: Facing8) => LionFrame;
  /** Lo último, antes de pintarlo (recortar a la que se mete en la copa). */
  touch?: (skin: Phaser.GameObjects.Image, info: Sheet3d) => void;
}

/** Un pavo o una ardilla en 3D: un punto invisible que lo mueve y, encima, su dibujo. Sin su hoja no se ve nada: el dibujo antiguo no sale nunca. */
export class ParkBeast implements Walker {
  readonly object: Phaser.GameObjects.Sprite;
  private readonly walker: PlainWalker;
  private readonly wardrobe: Wardrobe;
  private readonly exists: boolean;
  private readonly heading = new Heading();
  private facing: Facing = 'down';
  private at: { x: number; y: number };
  private dressed = false;

  constructor(
    private readonly scene: Phaser.Scene,
    x: number,
    y: number,
    private readonly look: BeastLook,
  ) {
    this.at = { x, y };
    this.object = scene.add.sprite(x, y, '__DEFAULT').setOrigin(0.5, 1).setScale(look.stands / BLANK).setVisible(false);
    this.object.willRender = () => false;
    this.walker = new PlainWalker(this.object, look.depthOf ?? depthForY);
    this.wardrobe = new Wardrobe(scene, this.object, [look.sheet]);
    this.exists = hasSheet(look.sheet, look.frames);
  }

  get x(): number {
    return this.object.x;
  }

  get y(): number {
    return this.object.y;
  }

  /** ¿Se le puede ver? Si no, tampoco se toca ni suena. */
  get ready(): boolean {
    return this.dressed && this.wardrobe.ready;
  }

  /** `distance`: a cuánto está de la pantalla (px del mapa). Lejos no hace falta su hoja. */
  load(distance: number): void {
    if (!this.exists) return;
    this.wardrobe.near(distance);
    if (!this.dressed && this.wardrobe.ready) this.dressed = this.wear();
  }

  moveTo(x: number, y: number): void {
    this.walker.moveTo(x, y);
  }

  stop(): void {}

  face(facing: Facing): void {
    this.facing = facing;
  }

  private wear(): boolean {
    const { look } = this;
    this.at = { x: this.x, y: this.y };
    return dress(
      this.scene,
      this.object,
      look.sheet,
      look.frames,
      (delta) => {
        const dx = this.x - this.at.x;
        const dy = (this.y - this.at.y) * ratioOf(this.scene);
        this.at = { x: this.x, y: this.y };
        const facing = this.heading.update(dx, dy, this.facing);
        if (dx !== 0 || dy !== 0) this.facing = facing.split('-').pop() as Facing;
        return look.next(delta, Math.hypot(dx, dy), facing);
      },
      (skin, info) => {
        skin.setOrigin(0.5, info.suelo ?? 1).setPosition(this.x, this.y).setScale(scaleFor(info, look.stands));
        look.touch?.(skin, info);
      },
    );
  }
}
