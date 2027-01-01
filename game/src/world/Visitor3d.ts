import * as Phaser from 'phaser';
import { getArt } from '../art/art';
import type { LionFrame } from '../core/leon3d';
import { FIGURE_SCALE } from '../data/visitors3d';
import { drop3d, hold3d } from './Animal3d';
import { PlainWalker } from './Actors';
import { dress } from './Leon3d';

/** A esta distancia de la pantalla (px del mapa) se piden sus hojas, y a esta se sueltan. */
const HOLD_PX = 120;
const DROP_PX = 220;
const RETRY_MS = 10_000;
/** El suelo del dibujo baja esto respecto al punto del muñeco, como el de la cuidadora. */
const FEET = 4;

/** ¿Trae el arte esa hoja, con todos los dibujos que hacen falta? */
export const hasSheet = (name: string, frames: readonly string[]): boolean => {
  const sheet = getArt()?.dibujos3d[name];
  return sheet !== undefined && frames.every((f) => sheet.frames.includes(f));
};

/** Unas hojas que se piden y se sueltan juntas: sirven cuando están todas. */
export class Wardrobe {
  private state: 'no' | 'pedidas' | 'listas' = 'no';
  private retryAt = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly owner: Phaser.GameObjects.GameObject,
    private readonly sheets: readonly string[],
  ) {}

  get ready(): boolean {
    return this.state === 'listas';
  }

  /** `wanted`: hacen falta ya; `keep`: si las tiene, que no las suelte. */
  update(wanted: boolean, keep = wanted): void {
    if (this.state !== 'no') {
      if (!keep) this.drop();
      return;
    }
    if (!wanted || this.scene.time.now < this.retryAt) return;
    this.state = 'pedidas';
    void hold3d(this.scene, this.owner, this.sheets).then((ok) => {
      if (this.state !== 'pedidas' || !(this.owner.scene as Phaser.Scene | undefined)) return;
      if (ok) {
        this.state = 'listas';
        return;
      }
      this.retryAt = this.scene.time.now + RETRY_MS;
      this.drop();
    });
  }

  near(distance: number): void {
    this.update(distance <= HOLD_PX, distance <= DROP_PX);
  }

  private drop(): void {
    this.state = 'no';
    drop3d(this.scene, this.owner, this.sheets);
  }
}

/** Un muñeco en 3D: un punto invisible que lo mueve y, encima, su dibujo. Sin sus hojas no se ve nada: el dibujo antiguo no sale nunca. */
export class Figure {
  readonly base: Phaser.GameObjects.Sprite;
  readonly walker: PlainWalker;
  private dressed = false;

  /** `sheets`: la primera es la de andar; las demás pueden llegar después. */
  constructor(
    private readonly scene: Phaser.Scene,
    x: number,
    y: number,
    private readonly sheets: readonly string[],
    private readonly next: (delta: number) => LionFrame,
  ) {
    this.base = scene.add.sprite(x, y, '__DEFAULT').setVisible(false);
    this.base.willRender = () => false;
    this.walker = new PlainWalker(this.base);
  }

  /** `depth`: lo que se suma a su orden (sentado en un banco). */
  put(x: number, y: number, visible: boolean, depth = 0): void {
    if (visible && !this.dressed) this.dressed = this.wear();
    this.walker.moveTo(x, y);
    this.base.setDepth(this.base.depth + depth).setVisible(visible && this.dressed);
  }

  private wear(): boolean {
    const { base } = this;
    return dress(this.scene, base, this.sheets, ['pie-abajo0'], this.next, (skin, info) => {
      skin.setOrigin(0.5, info.suelo ?? 1).setPosition(base.x, base.y + FEET).setScale(FIGURE_SCALE);
    });
  }
}
