import type * as Phaser from 'phaser';
import { depthForY } from '../core/depth';
import { Heading, type Facing } from '../core/facing';
import { LUNA_FRAMES, LUNA_RUN_FRAMES, LunaLife } from '../core/luna3d';
import type { Vec } from '../core/movement';
import { PlainWalker, type Walker } from './Actors';
import { dress, scaleFor } from './Leon3d';
import { ratioOf } from './standing';
import { hasSheet, Wardrobe } from './Visitor3d';

const WALK = 'luna-paseo';
const RUN = 'luna-corre';
/** Lo que mide de pie, con orejas (px del mapa): la mitad que la cuidadora. Aprobado por David. */
export const LUNA_STANDS = 18;
/** Pisa esto por debajo de su punto, como la cuidadora. */
const FEET = 4;
const BLANK = 32;
/** Un dedo que cae a esto de ella (px del mapa) también la toca. */
const REACH = 3;

export interface LunaOptions {
  depthOf?: (y: number) => number;
  /** Cuánto más grande que en el parque se ve (dentro de una sala). */
  zoom?: number;
  /** Falso en las salas: allí no corre y no hace falta esa hoja. */
  runs?: boolean;
}

/**
 * Luna: un punto invisible que la mueve y, encima, su dibujo en 3D. Mientras no están sus hojas no se ve nada (se vuelven a pedir solas):
 * su dibujo antiguo ya no existe en el juego.
 */
export class Luna implements Walker {
  readonly object: Phaser.GameObjects.Sprite;
  /** Está en una puerta, esperando a la cuidadora. */
  waiting = false;
  /** A cuánto va la cuidadora (px/s): si corre, ella también. */
  lead = 0;
  private readonly walker: PlainWalker;
  private readonly life = new LunaLife();
  private readonly heading = new Heading();
  private readonly zoom: number;
  private readonly wardrobes: readonly { sheet: Wardrobe; exists: boolean }[];
  private facing: Facing = 'down';
  private at: { x: number; y: number };
  private dressed = false;

  constructor(
    private readonly scene: Phaser.Scene,
    x: number,
    y: number,
    { depthOf = depthForY, zoom = 1, runs = true }: LunaOptions = {},
  ) {
    this.zoom = zoom;
    this.at = { x, y };
    // Mide lo que ella: así saben por dónde anda los carteles que se transparentan.
    this.object = scene.add.sprite(x, y, '__DEFAULT').setOrigin(0.5, 1 - FEET / LUNA_STANDS).setScale((LUNA_STANDS * zoom) / BLANK);
    this.object.willRender = () => false;
    this.walker = new PlainWalker(this.object, depthOf);
    this.wardrobes = [[WALK, LUNA_FRAMES] as const, ...(runs ? [[RUN, LUNA_RUN_FRAMES] as const] : [])].map(([name, frames]) => ({ sheet: new Wardrobe(scene, this.object, [name]), exists: hasSheet(name, frames) }));
    scene.events.on('update', this.load, this);
    this.object.once('destroy', () => scene.events.off('update', this.load, this));
    scene.events.once('shutdown', () => scene.events.off('update', this.load, this));
    this.load();
  }

  get x(): number {
    return this.object.x;
  }

  get y(): number {
    return this.object.y;
  }

  moveTo(x: number, y: number): void {
    this.walker.moveTo(x, y);
  }

  stop(): void {}

  face(facing: Facing): void {
    this.facing = facing;
  }

  /** ¿Se la toca ahí? Mientras no se la ve, no. */
  touches(at: Vec): boolean {
    const { x, y, width, height } = this.object.getBounds();
    return this.dressed && at.x >= x - REACH && at.x <= x + width + REACH && at.y >= y - REACH && at.y <= y + height + REACH;
  }

  /** Mueve el rabo de contenta en cuanto esté parada. */
  cheer(): void {
    this.life.cheer();
  }

  private load(): void {
    for (const { sheet, exists } of this.wardrobes) sheet.update(exists);
    const [walk, run] = this.wardrobes;
    if (this.dressed || !walk!.sheet.ready) return;
    this.at = { x: this.x, y: this.y };
    this.dressed = dress(
      this.scene,
      this.object,
      [WALK, RUN],
      LUNA_FRAMES,
      (delta) => {
        const dx = this.x - this.at.x;
        const dy = (this.y - this.at.y) * ratioOf(this.scene);
        this.at = { x: this.x, y: this.y };
        const moved = Math.hypot(dx, dy) / this.zoom;
        const facing = this.heading.update(dx, dy, this.facing);
        if (moved > 0) this.facing = facing.split('-').pop() as Facing;
        return this.life.update(delta, { moved, facing, lead: this.lead, waiting: this.waiting, canRun: run?.sheet.ready ?? false });
      },
      (skin, info) => {
        skin.setOrigin(0.5, info.suelo ?? 1).setPosition(this.x, this.y + FEET * this.zoom).setScale(scaleFor(info, LUNA_STANDS * this.zoom));
      },
    );
  }
}
