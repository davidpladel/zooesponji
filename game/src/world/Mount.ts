import * as Phaser from 'phaser';
import { getArt, horseArtKey } from '../art/art';
import { MOUNTED_ORIGIN_Y } from '../core/riding';
import { facingFromDelta, type Facing } from '../core/facing';
import { createAnimal, type Walker } from './Actors';
import { setGait3d } from './Cuidadora3d';
import { frame3d } from './Leon3d';
import { canMount3d, canStroll3d, MountSkin } from './Monta3d';
import { ratioOf, standUp } from './standing';
import { onlyNew } from './standIn';

/** La persona se sienta tan por encima del punto del caballo (px del mundo). */
const SEAT = 5;
/** Filas de arriba del dibujo de la persona que se ven montada (cabeza y cuerpo; las piernas, no). */
const SEAT_ROWS = 24;
/** Aparcada (dentro de una tienda o dando de comer): la persona de pie, a este lado del caballo. */
const PARK_GAP = 12;
/** En 3D el caballo es más grande: ella, algo más lejos, y el salto, más alto. */
const PARK_GAP_3D = 20;
const SEAT_3D = 11;
/** Lo que se espera, como mucho, a las hojas en 3D (en cuanto están, se sube). Sin ellas no hay paseo: con el dibujo de siempre, nunca. */
const SHEETS_WAIT_MS = 20_000;
/** Subirse: un saltito de menos de un segundo. */
const HOP_MS = 320;

/**
 * Un caballo con alguien encima (2.13.0): la cuidadora o un visitante. Cumple `Walker`: quien lo mueve no sabe que va
 * a caballo. Con el dibujo de David de esa persona en ese caballo (revisión de la 2.13.0: `caballos.montada*` la
 * cuidadora, `caballos.visitante-N*` cada visitante), una hoja con el caballo y la persona juntos, que copia sitio,
 * profundidad y fotograma del caballo en cada vuelta (los pasos van con los del caballo). Sin ese dibujo, por capas: el
 * caballo del pack y, encima, la mitad de arriba de la persona sentada.
 */
export class Mount implements Walker {
  private readonly horse: Walker;
  private facing: Facing = 'down';
  /** La persona está de pie a un lado (el caballo la espera). */
  private parked = false;
  private hopping = false;
  /** El dibujo de la persona montada en este caballo (con el arte de David). */
  private readonly drawn: Phaser.GameObjects.Sprite | null = null;
  /** Se ve el dibujo (y no el caballo y la persona por separado). */
  private showingDrawn = false;
  private readonly sync = (): void => this.syncDrawn();
  /** Si la escena se cierra con ella montada, deja de copiar (el aviso es de la escena, que sobrevive al cierre). */
  private readonly stopSync = (): void => void this.scene.events.off(Phaser.Scenes.Events.POST_UPDATE, this.sync);
  /** El saltito en marcha, para pararlo si se baja a mitad. */
  private lift: Phaser.Tweens.Tween | null = null;
  /** Caballo y jinete en 3D, mientras se cargan y después; null con el dibujo de siempre. */
  private skin: MountSkin | null = null;
  /** Ya se ha subido (o se va a subir) en 3D: no cambia hasta que se baja. */
  private threeD = false;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly rider: Walker,
    look: string,
    x: number,
    y: number,
    /** false: el caballo llega sin nadie encima y la persona se sube después con `hop`. */
    seated = true,
    /** Su dibujo montada en este caballo (`caballos.<pieza>` del arte); sin él, o sin arte, por capas. */
    piece: string | null = null,
    /** Quién monta, si tiene hoja de jinete en 3D (`monta-<quien>`); se decide en `prepared`. Ya sentado, un visitante: sus hojas tienen que estar cargadas. */
    who: string | null = null,
  ) {
    this.horse = createAnimal(scene, 'caballo', x, y, look, null);
    if (piece && scene.textures.exists(horseArtKey(piece)) && this.horse.object instanceof Phaser.GameObjects.Sprite) {
      this.drawn = standUp(scene.add.sprite(x, y, horseArtKey(piece))).setOrigin(0.5, MOUNTED_ORIGIN_Y).setVisible(false);
      scene.events.on(Phaser.Scenes.Events.POST_UPDATE, this.sync);
      scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.stopSync);
    }
    if (who && !seated && this.horse.object instanceof Phaser.GameObjects.Sprite && canMount3d(look, who)) this.skin = new MountSkin(scene, this.horse.object, look, who);
    if (who && seated && this.horse.object instanceof Phaser.GameObjects.Sprite && canStroll3d(look, who)) {
      this.skin = new MountSkin(scene, this.horse.object, look, who, true);
      this.threeD = true;
    }
    this.parked = !seated;
    if (seated) this.seat();
  }

  /** ¿Va en 3D este paseo? */
  get in3d(): boolean {
    return this.threeD;
  }

  /** Antes de subirse: espera a sus hojas en 3D. `failed`, si no llegan. Si el arte no las trae (GitHub), se sube ya, con el dibujo de siempre. */
  prepared(done: () => void, failed: () => void): void {
    const skin = this.skin;
    // Con la vista nueva, sin sus hojas en el arte no hay paseo: el caballo de píxeles no se pinta.
    if (!skin) return onlyNew() ? failed() : done();
    let decided = false;
    const decide = (): void => {
      if (decided || !this.horse.object.active) return;
      decided = true;
      wait.remove();
      this.threeD = skin.on;
      if (this.threeD) done();
      else failed();
    };
    const wait = this.scene.time.delayedCall(SHEETS_WAIT_MS, decide);
    void skin.settled.then(decide, decide);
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
    if (dx !== 0 || dy !== 0) this.facing = facingFromDelta(dx, dy * ratioOf(this.scene), this.facing);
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
    this.stopHop();
    this.scene.tweens.killTweensOf(this.rider.object);
    this.horse.stop();
    this.seat();
    this.syncDrawn();
  }

  /** Se vuelve a subir con un saltito; `done` al acabar. */
  hop(done?: () => void): void {
    const person = this.rider.object;
    this.stopHop();
    this.scene.tweens.killTweensOf(person);
    const from = this.parked ? { x: person.x, y: person.y } : { x: this.horse.x + this.gap, y: this.horse.y };
    this.parked = false;
    this.hopping = true;
    this.dress3d();
    this.syncDrawn();
    this.uncrop();
    person.setPosition(from.x, from.y);
    if (this.threeD) setGait3d(person, 'salta');
    const to = { x: this.horse.x, y: this.horse.y - (this.threeD ? SEAT_3D : SEAT) };
    const lift = { t: 0 };
    standUp(person, this.horse.object);
    this.lift = this.scene.tweens.add({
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
        this.lift = null;
        this.hopping = false;
        if (this.threeD) setGait3d(person, null);
        this.seat();
        done?.();
      },
    });
  }

  /** La persona deja el caballo para siempre: de pie, entera, donde estaba el caballo. */
  release(): void {
    this.scene.tweens.killTweensOf(this.rider.object);
    this.stopHop();
    this.uncrop();
    standUp(this.rider.object);
    this.parked = true;
    this.dress3d();
    this.syncDrawn();
  }

  /** Para el saltito a medias: sin esto seguía moviendo a la persona después de bajarse. */
  private stopHop(): void {
    if (this.lift && this.threeD) setGait3d(this.rider.object, null);
    this.lift?.remove();
    this.lift = null;
    this.hopping = false;
  }

  /** Nombre del dibujo montado que se ve ahora (`montada-lucero`…), o null si va por capas o no va nadie: para las pruebas. */
  get drawnPiece(): string | null {
    return this.showingDrawn && this.drawn ? this.drawn.texture.key : null;
  }

  /** Para pruebas: qué se ve del caballo montado y dónde (el caballo cuenta aunque esté oculto bajo el dibujo). */
  debugLook(): { piece: string | null; horseVisible: boolean; riderVisible: boolean; x: number; horseBottom: number; drawnX: number | null; drawnBottom: number | null; horseFrame: string; drawnFrame: string | null; horse3d: string | null; rider3d: string | null; classic: boolean } {
    const horse = this.horse.object;
    const drawn = this.showingDrawn ? this.drawn : null;
    return {
      piece: this.drawnPiece,
      horseVisible: horse.visible,
      riderVisible: this.rider.object.visible,
      x: horse.x,
      horseBottom: horse.getBottomCenter().y ?? 0,
      drawnX: drawn ? drawn.x : null,
      // El caballo del dibujo son sus 32 px de abajo: su borde de abajo es el del caballo.
      drawnBottom: drawn ? (drawn.getBottomCenter().y ?? 0) : null,
      horseFrame: String((horse as Phaser.GameObjects.Sprite).frame?.name ?? ''),
      drawnFrame: drawn ? String(drawn.frame.name) : null,
      horse3d: this.skin ? this.skin.horseFrame : frame3d(horse),
      rider3d: this.skin?.riderFrame ?? null,
      classic: drawn !== null || (horse.visible && horse.willRender(this.scene.cameras.main)),
    };
  }

  destroy(): void {
    this.stopHop();
    this.skin?.giveUp();
    this.skin = null;
    if (this.drawn) {
      this.stopSync();
      this.scene.events.off(Phaser.Scenes.Events.SHUTDOWN, this.stopSync);
      this.showDrawn(false);
      this.drawn.destroy();
    }
    this.horse.object.destroy();
  }

  /** Con el dibujo de David: lo enseña mientras va sentada y le copia el sitio y el paso del caballo. */
  private syncDrawn(): void {
    const drawn = this.drawn;
    if (!drawn || this.threeD || !drawn.active || !this.horse.object.active) return;
    const on = this.seated;
    if (on !== this.showingDrawn) this.showDrawn(on);
    if (!on) return;
    const horse = this.horse.object;
    drawn.setPosition(horse.x, horse.y).setDepth(horse.depth);
    const frame = (horse as Phaser.GameObjects.Sprite).frame.name;
    if (drawn.frame.name !== frame) drawn.setFrame(frame);
  }

  private showDrawn(on: boolean): void {
    this.showingDrawn = on;
    this.drawn?.setVisible(on);
    this.horse.object.setVisible(!on);
    this.rider.object.setVisible(!on);
  }

  private get gap(): number {
    return this.threeD ? PARK_GAP_3D : PARK_GAP;
  }

  /** En 3D: sentada, se ve la jinete y no la persona; aparcada o subiéndose, la persona y la silla vacía. */
  private dress3d(): void {
    if (!this.threeD || !this.skin) return;
    this.skin.pose = this.seated ? 'encima' : 'silla';
    this.rider.object.setVisible(!this.seated);
  }

  /** Coloca a la persona: sentada encima (recortada) o de pie al lado. */
  private seat(): void {
    if (this.hopping) return;
    this.dress3d();
    const person = this.rider.object;
    if (this.parked) {
      standUp(person);
      this.uncrop();
      this.rider.moveTo(this.horse.x + this.gap, this.horse.y);
      this.rider.face(this.facing === 'up' ? 'up' : 'down');
      return;
    }
    this.rider.face(this.facing);
    standUp(person, this.horse.object).setPosition(this.horse.x, this.horse.y - SEAT);
    person.setDepth(this.horse.object.depth + 0.5);
    if (this.threeD) return;
    if (this.drawn) {
      this.syncDrawn();
      return;
    }
    if (person instanceof Phaser.GameObjects.Sprite && getArt()) person.setCrop(0, 0, person.frame.width, SEAT_ROWS);
  }

  private uncrop(): void {
    const person = this.rider.object;
    if (person instanceof Phaser.GameObjects.Sprite) person.setCrop();
  }
}
