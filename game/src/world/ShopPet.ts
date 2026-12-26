import type * as Phaser from 'phaser';
import { facingFromDelta } from '../core/facing';
import { stepAlongPath, tileCenter, worldToTile, type Vec } from '../core/movement';
import { findPathOrNearest, type WalkGrid } from '../core/pathfinding';
import { PET_SPEED } from '../core/petFollow';
import { pickShopSpot } from '../core/shopWalk';
import { frame3d } from './Leon3d';
import { Luna, LUNA_STANDS } from './Luna3d';
import type { ShopInterior } from './ShopInterior';

const T = 16;
/** Lo que mide Luna dentro de una sala (px de la sala): la mitad que la cuidadora, como en el parque. */
const LUNA_TALL = 19;
/** Lo que se queda mirando cada cosa (ms). */
const LOOK_MIN_MS = 1500;
const LOOK_EXTRA_MS = 1500;

/**
 * Luna dentro de la tienda: va a su aire, como un perrito en una tienda. Elige algo interesante,
 * va andando, se queda mirándolo un rato (a veces menea el rabo, contenta) y busca otra cosa. No sigue a la
 * cuidadora ni sale por la puerta. Su posición va en píxeles del interior, como la de la cuidadora.
 */
export class ShopPet {
  private feetPos: Vec;
  private route: Vec[] = [];
  private wait: number;
  private readonly walker: Luna;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly interior: ShopInterior,
    private grid: WalkGrid,
    start: Vec,
    private readonly rng: () => number = Math.random,
  ) {
    this.feetPos = { ...start };
    const { offsetY, scale } = interior.layout;
    const screen = interior.screen(start);
    this.walker = new Luna(scene, screen.x, screen.y, { depthOf: (y) => (y - offsetY) / scale + 0.4, zoom: (scale * LUNA_TALL) / LUNA_STANDS, runs: false });
    this.wait = 600;
  }

  get feet(): Vec {
    return { ...this.feetPos };
  }

  /** Para pruebas: el dibujo que se ve de ella. */
  get frame(): string | null {
    return frame3d(this.walker.object);
  }

  setGrid(grid: WalkGrid): void {
    this.grid = grid;
  }

  /** Entra detrás de la cuidadora: aparece bajo la puerta y la cruza. */
  walkIn(from: Vec, points: Vec[]): void {
    this.feetPos = { ...from };
    const screen = this.interior.screen(from);
    this.walker.object.setPosition(screen.x, screen.y).setAlpha(0);
    this.scene.tweens.add({ targets: this.walker.object, alpha: 1, duration: 350 });
    this.route = points.map((p) => ({ ...p }));
    this.wait = 0;
  }

  /** `interests`: lo que le llama la atención (peanas, estantería, tendero), en px del interior. */
  update(delta: number, interests: readonly Vec[]): void {
    if (this.route.length > 0) {
      const step = stepAlongPath(this.feetPos, this.route, PET_SPEED, delta);
      this.feetPos = step.pos;
      this.route = step.remaining;
      const screen = this.interior.screen(this.feetPos);
      this.walker.moveTo(screen.x, screen.y);
      if (this.route.length === 0) this.lookAround(interests);
      return;
    }
    this.walker.stop();
    this.wait -= delta;
    if (this.wait > 0) return;
    const spot = pickShopSpot(this.grid, interests, this.rng);
    const path = spot ? findPathOrNearest(this.grid, worldToTile(this.feetPos, T), worldToTile(spot, T)) : null;
    this.route = path ? path.slice(1).map((tile) => tileCenter(tile, T)) : [];
    if (this.route.length === 0) this.wait = LOOK_MIN_MS;
  }

  /** Al llegar: se gira hacia lo más cercano que le interesa y se queda mirando; a veces, contenta. */
  private lookAround(interests: readonly Vec[]): void {
    this.wait = LOOK_MIN_MS + this.rng() * LOOK_EXTRA_MS;
    let near: Vec | null = null;
    for (const p of interests) if (!near || Math.hypot(p.x - this.feetPos.x, p.y - this.feetPos.y) < Math.hypot(near.x - this.feetPos.x, near.y - this.feetPos.y)) near = p;
    if (near) this.walker.face(facingFromDelta(near.x - this.feetPos.x, near.y - this.feetPos.y, 'down'));
    if (this.rng() < 0.35) this.walker.cheer();
  }
}
