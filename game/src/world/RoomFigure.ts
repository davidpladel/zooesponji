import * as Phaser from 'phaser';
import type { Facing } from '../core/facing';
import { visitorFrameFor, visitorFramesFor, VisitorLife } from '../core/visitor3d';
import { FIGURE_SCALE, PARTIES, type VisitorCard } from '../data/visitors3d';
import { dress } from './Leon3d';
import { hasSheet, Wardrobe } from './Visitor3d';

/** Los que pasean solos: a la sala no entra media familia. */
export const ROOM_CARDS: readonly VisitorCard[] = PARTIES.filter((p) => p.rows.flat().length === 1).map((p) => p.rows[0]![0]!);

/** Los que se pueden vestir con el arte importado. */
export const roomCards = (): VisitorCard[] => ROOM_CARDS.filter((c) => hasSheet(`${c.who}-parque`, visitorFramesFor(c.who)));

/**
 * Un visitante en 3D dentro de una sala. `base` es un punto invisible que mueve la escena (sitio, orden, transparencia); encima va su dibujo,
 * que se carga solo. Hasta que llega no se ve nada.
 */
export class RoomFigure {
  readonly base: Phaser.GameObjects.Sprite;
  private facing: Facing = 'up';
  private walking = false;
  private last: { x: number; y: number };

  /** `zoom`: cuánto más grande que en el parque se ve. */
  constructor(
    private readonly scene: Phaser.Scene,
    readonly card: VisitorCard,
    x: number,
    y: number,
    private readonly zoom: number,
    private readonly tint: number,
  ) {
    this.last = { x, y };
    this.base = scene.add.sprite(x, y, '__DEFAULT');
    this.base.willRender = () => false;
    const sheets = [`${card.who}-parque`];
    const wardrobe = new Wardrobe(scene, this.base, sheets);
    let dressed = false;
    const wear = (): void => {
      if (!dressed) dressed = wardrobe.ready && this.wear(sheets);
      if (!dressed) wardrobe.update(true);
    };
    wear();
    scene.events.on(Phaser.Scenes.Events.UPDATE, wear);
    const off = (): void => void scene.events.off(Phaser.Scenes.Events.UPDATE, wear);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, off);
    this.base.once(Phaser.GameObjects.Events.DESTROY, () => {
      off();
      scene.events.off(Phaser.Scenes.Events.SHUTDOWN, off);
    });
  }

  /** Lo que mide en pantalla, de los pies a la cabeza. */
  get height(): number {
    return this.card.height * this.zoom;
  }

  walk(facing: Facing): void {
    this.walking = true;
    this.facing = facing;
  }

  /** Se queda de espaldas, mirando el cristal. */
  watch(): void {
    this.walking = false;
    this.facing = 'up';
  }

  private wear(sheets: readonly string[]): boolean {
    const { base } = this;
    const life = new VisitorLife(this.card.height, this.card.chair);
    return dress(
      this.scene,
      base,
      sheets,
      ['pie-arriba0'],
      (delta) => {
        const px = Math.hypot(base.x - this.last.x, base.y - this.last.y) / this.zoom;
        this.last = { x: base.x, y: base.y };
        return visitorFrameFor(this.card.who, life.update(delta, { walking: this.walking, facing: this.facing, px, pose: 'mira', calm: true }));
      },
      (skin, info) => void skin.setOrigin(0.5, info.suelo ?? 1).setPosition(base.x, base.y).setScale(FIGURE_SCALE * this.zoom).setTint(this.tint),
    );
  }
}
