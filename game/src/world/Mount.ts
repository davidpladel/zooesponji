import * as Phaser from 'phaser';
import { getArt } from '../art/art';
import { facingFromDelta, type Facing } from '../core/facing';
import { createAnimal, type Walker } from './Actors';

/** La persona se sienta tan por encima del punto del caballo (px del mundo). */
const SEAT = 5;
/** Filas de arriba del dibujo de la persona que se ven montada (cabeza y cuerpo; las piernas, no). */
const SEAT_ROWS = 24;
/** Aparcada (dentro de una tienda o dando de comer): la persona de pie, a este lado del caballo. */
const PARK_GAP = 12;
/** Subirse: un saltito de menos de un segundo. */
const HOP_MS = 320;

/**
 * Un caballo con alguien encima (2.13.0): la cuidadora o un visitante. Por capas, sin arte nuevo: el caballo del pack
 * y, encima, la mitad de arriba de la persona sentada. Cumple `Walker`: quien lo mueve no sabe que va a caballo.
 */
export class Mount implements Walker {
  private readonly horse: Walker;
  private facing: Facing = 'down';
  /** La persona está de pie a un lado (el caballo la espera). */
  private parked = false;
  private hopping = false;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly rider: Walker,
    look: string,
    x: number,
    y: number,
    /** false: el caballo llega sin nadie encima y la persona se sube después con `hop`. */
    seated = true,
  ) {
    this.horse = createAnimal(scene, 'caballo', x, y, look);
    this.parked = !seated;
    if (seated) this.seat();
  }

  /** Mueve solo el caballo (llega hasta la persona antes de que se suba). */
  approach(x: number, y: number): void {
    this.horse.moveTo(x, y);
  }

  get object(): Phaser.GameObjects.Sprite | Phaser.GameObjects.Text {
    return this.horse.object;
  }

  get x(): number {
    return this.horse.x;
  }

  get y(): number {
    return this.horse.y;
  }

  /** ¿Va alguien encima? (no aparcada ni subiéndose) */
  get seated(): boolean {
    return !this.parked && !this.hopping;
  }

  moveTo(x: number, y: number): void {
    const dx = x - this.horse.x;
    const dy = y - this.horse.y;
    if (dx !== 0 || dy !== 0) this.facing = facingFromDelta(dx, dy, this.facing);
    this.horse.moveTo(x, y);
    this.seat();
  }

  stop(): void {
    this.horse.stop();
    this.seat();
  }

  face(facing: Facing): void {
    this.facing = facing;
    this.horse.face(facing);
    this.seat();
  }

  /** La persona se baja y se queda de pie al lado; el caballo espera. */
  park(): void {
    this.parked = true;
    this.hopping = false;
    this.scene.tweens.killTweensOf(this.rider.object);
    this.horse.stop();
    this.seat();
  }

  /** Se vuelve a subir con un saltito; `done` al acabar. */
  hop(done?: () => void): void {
    const person = this.rider.object;
    this.scene.tweens.killTweensOf(person);
    const from = this.parked ? { x: person.x, y: person.y } : { x: this.horse.x + PARK_GAP, y: this.horse.y };
    this.parked = false;
    this.hopping = true;
    this.uncrop();
    person.setPosition(from.x, from.y);
    const to = { x: this.horse.x, y: this.horse.y - SEAT };
    const lift = { t: 0 };
    this.scene.tweens.add({
      targets: lift,
      t: 1,
      duration: HOP_MS,
      ease: 'Sine.InOut',
      onUpdate: () => {
        const k = lift.t;
        person.setPosition(from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k - Math.sin(k * Math.PI) * 10);
        person.setDepth(this.horse.object.depth + 0.5);
      },
      onComplete: () => {
        this.hopping = false;
        this.seat();
        done?.();
      },
    });
  }

  /** La persona deja el caballo para siempre: de pie, entera, donde estaba el caballo. */
  release(): void {
    this.scene.tweens.killTweensOf(this.rider.object);
    this.uncrop();
    this.parked = true;
    this.hopping = false;
  }

  destroy(): void {
    this.horse.object.destroy();
  }

  /** Coloca a la persona: sentada encima (recortada) o de pie al lado. */
  private seat(): void {
    if (this.hopping) return;
    const person = this.rider.object;
    if (this.parked) {
      this.uncrop();
      this.rider.moveTo(this.horse.x + PARK_GAP, this.horse.y);
      this.rider.face(this.facing === 'up' ? 'up' : 'down');
      return;
    }
    this.rider.face(this.facing);
    person.setPosition(this.horse.x, this.horse.y - SEAT);
    person.setDepth(this.horse.object.depth + 0.5);
    if (person instanceof Phaser.GameObjects.Sprite && getArt()) person.setCrop(0, 0, person.frame.width, SEAT_ROWS);
  }

  private uncrop(): void {
    const person = this.rider.object;
    if (person instanceof Phaser.GameObjects.Sprite) person.setCrop();
  }
}
