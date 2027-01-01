import * as Phaser from 'phaser';
import { getArt } from '../art/art';
import type { Sheet3d } from '../art/manifest';
import { toRight, VIEW, WALK_VIEWS, type LionFrame } from '../core/leon3d';
import { Stride, TROT_STRIDE } from '../core/pace';
import { seenDistance } from '../core/vista';
import { visitorFrameFor } from '../core/visitor3d';
import { HEIGHT_3D } from '../data/looks3d';
import { hasRightViews } from '../data/visitors3d';
import { drop3d, hold3d } from './Animal3d';
import { dress, headingOf, scaleFor } from './Leon3d';
import { ratioOf } from './standing';

/**
 * El caballo montado en 3D: su hoja de paseo (al llegar y parado) y la de trote, y encima la jinete, que va en una hoja aparte ya
 * recortada con el cuerpo del caballo (`monta-*`, con los mismos nombres de dibujo). El caballo de
 * siempre no se ve ni un momento (David, 2026-12-26): mientras llegan, va con la de paseo, y nadie se sube sin las tres.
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
/** Si una hoja falla se vuelve a pedir, y tras estas veces no hay paseo. */
const TRIES = 3;
const RETRY_MS = 500;

const riderSheet = (who: string): string => `monta-${who}`;
export const mountSheets = (look: string, who: string): string[] => [`${look}-paseo`, `${look}-trote`, riderSheet(who)];
/** Un visitante va al paso: no hace falta la de trote, y su hoja trae un dibujo sentado por vista. */
export const strollSheets = (look: string, who: string): string[] => [`${look}-paseo`, riderSheet(who)];
const SEATED = WALK_VIEWS.map((v) => `pie-${v}0`);
const SEATED_BOTH = [...SEATED, ...['lado', 'bajando', 'subiendo'].map((view) => `pie-${view}0-derecha`)];
const seatedFramesFor = (who: string): string[] => hasRightViews(who) ? SEATED_BOTH : SEATED;
/** Lo que sube y baja al paso, en px del mundo. */
const SWAY = 0.6;

/** ¿Puede ese visitante montar ese caballo en 3D? */
export function canStroll3d(look: string, who: string): boolean {
  const art = getArt()?.dibujos3d;
  const [walk, rider] = strollSheets(look, who).map((name) => art?.[name]);
  return walk !== undefined && rider !== undefined && HEIGHT_3D[look] !== undefined && seatedFramesFor(who).every((name) => rider.frames.includes(name));
}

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
    /** Un visitante, al paso. */
    private readonly slow = false,
  ) {
    // El caballo de siempre manda, pero no se ve nunca: ni antes de que llegue la primera hoja.
    base.willRender = () => false;
    void hold3d(scene, base, [`${look}-paseo`]).then((ok) => {
      if (ok && this.alive) this.dressHorse();
    });
    this.settled = this.load();
  }

  private get sheets(): string[] {
    return this.slow ? strollSheets(this.look, this.who) : mountSheets(this.look, this.who);
  }

  private get alive(): boolean {
    return !this.gone && (this.base.scene as Phaser.Scene | undefined) !== undefined;
  }

  private async load(): Promise<void> {
    for (let i = 0; i < TRIES && this.alive; i++) {
      if (i > 0) await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
      if (!this.alive || !(await hold3d(this.scene, this.base, this.sheets)) || !this.alive) continue;
      this.ready = this.dressHorse() && this.dressRider();
      return;
    }
  }

  /** ¿Se ve en 3D? */
  get on(): boolean {
    return this.ready;
  }

  /** El dibujo del caballo que se ve ahora, o null si aún no ha llegado ninguna hoja (para pruebas). */
  get horseFrame(): string | null {
    return this.horseOn ? this.frame.name : null;
  }

  /** El dibujo de la jinete que se ve ahora (para pruebas). */
  get riderFrame(): string | null {
    return this.ready && this.pose !== 'nadie' ? this.rider().name : null;
  }

  /** Se ha acabado el paseo, o no ha llegado a empezar: se sueltan las hojas. */
  giveUp(): void {
    this.gone = true;
    this.ready = false;
    if (this.base.scene as Phaser.Scene | undefined) drop3d(this.scene, this.base, this.sheets);
  }

  private rider(): LionFrame {
    const { name, flip } = this.frame;
    const view = /^[a-z]+-([a-z]+)\d$/;
    if (this.slow) return visitorFrameFor(this.who, { name: name.replace(view, 'pie-$10'), flip });
    return { name: this.pose === 'silla' ? name.replace(view, 'silla-$10') : name, flip };
  }

  private horse: Sheet3d | null = null;
  private horseOn = false;

  private breath(): number {
    return this.frame.name.startsWith('pie-') ? 1 + BREATH * Math.sin((this.clock / BREATH_MS) * Math.PI * 2) : 1;
  }

  /** El vaivén del visitante: dos subidas por vuelta, con el paso del caballo. */
  private sway(): number {
    const step = /^anda-[a-z]+(\d)$/.exec(this.frame.name);
    return this.slow && step ? SWAY * Math.sin((Number(step[1]) / 8) * Math.PI * 4) : 0;
  }

  private dressHorse(): boolean {
    if (this.horseOn) return true;
    const { scene, base, look } = this;
    const height = HEIGHT_3D[look]!;
    const heading = headingOf(base);
    const stride = new Stride(TROT_STRIDE);
    let at = { x: base.x, y: base.y };
    const next = (delta: number): LionFrame => {
      this.clock += delta;
      const facing = heading();
      const px = seenDistance(base.x - at.x, base.y - at.y, ratioOf(scene));
      at = { x: base.x, y: base.y };
      const step = stride.advance(px);
      this.frame = { name: px > STILL || base.anims.isPlaying ? `${this.ready && !this.slow ? 'trota' : 'anda'}-${VIEW[facing]}${step}` : `pie-${VIEW[facing]}0`, flip: toRight(facing) };
      return this.gone ? { name: '', flip: false } : this.frame;
    };
    this.horseOn = dress(scene, base, [`${look}-trote`, `${look}-paseo`], ['anda-lado0', 'pie-abajo0'], next, (skin, info) => {
      this.horse = info;
      const scale = scaleFor(info, height);
      skin.setOrigin(0.5, info.suelo ?? 1).setPosition(base.x, base.y + FEET * base.scaleY).setScale(base.scaleX * scale, base.scaleY * scale * this.breath());
    });
    return this.horseOn;
  }

  private dressRider(): boolean {
    const { scene, base, look } = this;
    const height = HEIGHT_3D[look]!;
    return dress(scene, base, riderSheet(this.who), this.slow ? seatedFramesFor(this.who) : ['trota-lado0', 'pie-abajo0'], () => this.gone || this.pose === 'nadie' ? { name: '', flip: false } : this.rider(), (skin) => {
      const { horse } = this;
      if (!horse) return;
      const scale = scaleFor(horse, height);
      const ground = ((horse.suelo ?? 1) - 0.5) * horse.frameHeight + RIDER_UP;
      // El origen, en el suelo del caballo: así estiran a la vez al respirar.
      skin.setOrigin(0.5, 0.5 + ground / skin.height).setPosition(base.x, base.y + FEET * base.scaleY - this.sway()).setScale(base.scaleX * scale, base.scaleY * scale * this.breath()).setDepth(base.depth + 0.01);
    });
  }
}
