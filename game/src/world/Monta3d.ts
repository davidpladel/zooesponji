import * as Phaser from 'phaser';
import { getArt } from '../art/art';
import type { Sheet3d } from '../art/manifest';
import { toRight, VIEW, type LionFrame } from '../core/leon3d';
import { Stride, TROT_STRIDE } from '../core/pace';
import { seenDistance } from '../core/vista';
import { HEIGHT_3D } from '../data/looks3d';
import { drop3d, hold3d } from './Animal3d';
import { dress, headingOf, scaleFor } from './Leon3d';
import { ratioOf } from './standing';

/**
 * El caballo montado en 3D: su hoja de paseo (al llegar y parado) y la de trote, y encima la jinete, que va en una hoja aparte ya
 * recortada con el cuerpo del caballo (`monta-*`, con los mismos nombres de dibujo). Sin alguna de las tres, todo el paseo va con el
 * dibujo de siempre: nunca se cambia a mitad.
 */
export type RiderPose = 'nadie' | 'encima' | 'silla';

/** El suelo del dibujo baja esto respecto al punto del caballo, como en el recinto. */
const FEET = 4;
/** Lo que está más alto el centro del cuadro de la jinete que el del caballo, en px de la hoja (los dos, a 20 px por unidad). */
const RIDER_UP = 42.9;
/** Parados, los dos respiran a la vez. */
const BREATH = 0.01;
const BREATH_MS = 1600;
/** Más despacio que esto (px por fotograma) está parado. */
const STILL = 0.01;

const riderSheet = (who: string): string => `monta-${who}`;
export const mountSheets = (look: string, who: string): string[] => [`${look}-paseo`, `${look}-trote`, riderSheet(who)];

/** ¿Están las tres en el arte y son de fiar? (Los nombres de la jinete tienen que ser los del trote.) */
export function canMount3d(look: string, who: string): boolean {
  const art = getArt()?.dibujos3d;
  const [walk, trot, rider] = mountSheets(look, who).map((name) => art?.[name]);
  if (!walk || !trot || !rider || !HEIGHT_3D[look]) return false;
  const steps = trot.frames.filter((name) => name.startsWith('trota-'));
  return steps.length === 40 && steps.every((name) => rider.frames.includes(name));
}

export class MountSkin {
  /** Las tres hojas están: desde que se sube y hasta que se baja, en 3D. */
  private ready = false;
  /** Cuando se sabe si están todas (o si falta alguna). */
  readonly settled: Promise<void>;
  private gone = false;
  pose: RiderPose = 'nadie';
  private frame: LionFrame = { name: 'pie-abajo0', flip: false };
  private clock = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly base: Phaser.GameObjects.Sprite,
    private readonly look: string,
    private readonly who: string,
  ) {
    const sheets = mountSheets(look, who);
    this.settled = hold3d(scene, base, sheets).then((ok) => {
      if (ok && !this.gone && (base.scene as Phaser.Scene | undefined)) this.ready = this.put();
    });
  }

  /** ¿Se ve en 3D? */
  get on(): boolean {
    return this.ready;
  }

  /** El dibujo de la jinete que se ve ahora (para pruebas). */
  get riderFrame(): string | null {
    return this.ready && this.pose !== 'nadie' ? this.riderName() : null;
  }

  /** Ya no va en 3D (faltaba una hoja al subirse) o se ha acabado el paseo: se sueltan las hojas. */
  giveUp(): void {
    this.gone = true;
    this.ready = false;
    if (this.base.scene as Phaser.Scene | undefined) drop3d(this.scene, this.base, mountSheets(this.look, this.who));
  }

  private riderName(): string {
    return this.pose === 'silla' ? this.frame.name.replace(/^[a-z]+-([a-z]+)\d$/, 'silla-$10') : this.frame.name;
  }

  private put(): boolean {
    const { scene, base, look } = this;
    const height = HEIGHT_3D[look]!;
    const heading = headingOf(base);
    const stride = new Stride(TROT_STRIDE);
    let at = { x: base.x, y: base.y };
    let horse: Sheet3d | null = null;
    const breath = (): number => (this.frame.name.startsWith('pie-') ? 1 + BREATH * Math.sin((this.clock / BREATH_MS) * Math.PI * 2) : 1);
    const next = (delta: number): LionFrame => {
      this.clock += delta;
      const facing = heading();
      const px = seenDistance(base.x - at.x, base.y - at.y, ratioOf(scene));
      at = { x: base.x, y: base.y };
      const step = stride.advance(px);
      this.frame = { name: px > STILL || base.anims.isPlaying ? `trota-${VIEW[facing]}${step}` : `pie-${VIEW[facing]}0`, flip: toRight(facing) };
      return this.gone ? { name: '', flip: false } : this.frame;
    };
    const worn = dress(scene, base, [`${look}-trote`, `${look}-paseo`], ['trota-lado0', 'pie-abajo0'], next, (skin, info) => {
      horse = info;
      const scale = scaleFor(info, height);
      skin.setOrigin(0.5, info.suelo ?? 1).setPosition(base.x, base.y + FEET * base.scaleY).setScale(base.scaleX * scale, base.scaleY * scale * breath());
    });
    if (!worn) return false;
    return dress(scene, base, riderSheet(this.who), ['trota-lado0', 'pie-abajo0'], () => ({ name: this.gone || this.pose === 'nadie' ? '' : this.riderName(), flip: this.frame.flip }), (skin) => {
      if (!horse) return;
      const scale = scaleFor(horse, height);
      const ground = ((horse.suelo ?? 1) - 0.5) * horse.frameHeight + RIDER_UP;
      // El origen, en el suelo del caballo: así estiran a la vez al respirar.
      skin.setOrigin(0.5, 0.5 + ground / skin.height).setPosition(base.x, base.y + FEET * base.scaleY).setScale(base.scaleX * scale, base.scaleY * scale * breath()).setDepth(base.depth + 0.01);
    });
  }
}
