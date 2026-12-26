import * as Phaser from 'phaser';
import { idleFrame } from '../art/art';
import { bathGrow } from '../core/bath3d';
import { CLEAN_EFFORT, CLEAN_STEPS, FACES, faceFacing, isDone, isStepEnabled, startCleaning, stroke, type CleanStep, type CleaningState } from '../core/cleaning';
import type { Vec } from '../core/movement';
import { look3d } from '../data/looks3d';
import { findResident } from '../data/pens';
import { t, type StringKey } from '../data/strings';
import { sfx } from '../systems/audio';
import { RUB_SOUND_GAP_MS, toolSound } from '../core/sounds';
import { bus } from '../systems/events';
import { getSession } from '../systems/session';
import { sceneryTexture } from '../ui/paint';
import { addTowel } from '../ui/towel';
import { addEmoji, addUiText, fitText, type UiText } from '../ui/text';
import { textStyle } from '../ui/theme';
import { wrapStyle } from '../ui/wrap';
import { HUD_COIN, addCloseBadge, addPanel, addRibbonTitle, addTile, addVeil, restartOnResize } from '../ui/widgets';
import { animalPortrait } from '../world/Actors';
import { bath3d, dressCleanAnimal, type Bath3d } from '../world/Animal3d';
import { frame3d } from '../world/Leon3d';

export interface CleanSceneData {
  residentId: string;
  /** Solo al volver a montarse por un cambio de tamaño: por dónde iba. */
  cleaning?: CleaningState;
}

/** Herramienta de cada paso. */
/** Herramienta de cada paso. La toalla no tiene emoji: se dibuja a píxeles (`ui/towel.ts`). */
const TOOL_EMOJI: Readonly<Record<Exclude<CleanStep, 'toalla'>, string>> = { cacahuete: '🥜', cepillo: '🪥', jabon: '🧼', agua: '🚿' };
/** Lo que sale al pasar la herramienta: miguitas, polvo de barro, burbujas, gotas y brillos. */
const TRAIL_EMOJI: Readonly<Record<CleanStep, string>> = { cacahuete: '😋', cepillo: '💨', jabon: '🫧', agua: '💧', toalla: '✨' };
/** Margen (px) alrededor del animal: frotar "casi encima" también cuenta. */
const RUB_MARGIN = 24;
/** Lo más que cuenta un solo movimiento del dedo (px). */
const MAX_RUB_STEP = 40;
/** Cada cuánto recorrido sale un adorno del rastro. */
const TRAIL_EVERY = 28;
/** Herramientas apagadas: se ven, pero claramente que no toca. */
const OFF_ALPHA = 0.3;
const MUD = 0x795548;
const MUD_DARK = 0x4e342e;
const FX_DEPTH = 60;

type Portrait = Phaser.GameObjects.Sprite | Phaser.GameObjects.Text;
const baseScale = (tool: Phaser.GameObjects.GameObject): number => (tool.getData('base') as number | undefined) ?? 1;
/** Una herramienta de la bandeja: emoji o, la toalla, imagen a píxeles. */
type Tool = Phaser.GameObjects.Text | Phaser.GameObjects.Image;

/**
 * La limpieza: como dar de comer, pero con 5 herramientas en orden. Solo se puede usar la del paso que toca
 * (las demás, apagadas) y se pasa el dedo por encima del animal hasta llenar la barra. Cerrarla a medias no
 * cambia nada: el animal sigue sucio y la próxima vez se empieza de cero.
 */
export class CleanScene extends Phaser.Scene {
  private residentId = 'rosita';
  private cleaning: CleaningState = startCleaning();
  private animal!: Portrait;
  /** El animal en 3D, si su especie tiene los dibujos del baño. */
  private skin: Bath3d | null = null;
  private baseScale = 1;
  private home: Vec = { x: 0, y: 0 };
  private spots!: Phaser.GameObjects.Graphics;
  private pool!: Phaser.GameObjects.Graphics;
  private bar!: Phaser.GameObjects.Graphics;
  private barRect = { x: 0, y: 0, w: 0, h: 0 };
  private stepText!: UiText;
  private whyText!: UiText;
  private faceText!: UiText;
  private readonly tools = new Map<CleanStep, Tool>();
  private readonly toolHomes = new Map<CleanStep, Vec>();
  private dragging: { step: CleanStep; last: Vec | null } | null = null;
  /** Marco amarillo de la herramienta que toca. */
  private glow!: Phaser.GameObjects.Graphics;
  private tileSize = 0;
  private trail = 0;
  /** Cuándo sonó la herramienta por última vez al frotar (ms del reloj de la escena). */
  private lastRubSound = -Infinity;
  /** De qué herramienta fue el último sonido: al cambiar de herramienta, la nueva suena enseguida. */
  private lastRubStep: CleanStep | null = null;
  private finished = false;
  /** Se ha vuelto a montar por un cambio de tamaño: no cuenta como abrirla otra vez. */
  private again = false;
  /** Veces que se ha montado: lo que quedara a medias de la vez anterior no toca la de ahora. */
  private mountedTimes = 0;
  private fx: Phaser.GameObjects.Text[] = [];

  constructor() {
    super('Clean');
  }

  init(data: CleanSceneData): void {
    if (!findResident(data.residentId)) throw new Error(`Residente desconocido: ${data.residentId}`);
    this.residentId = data.residentId;
    this.cleaning = data.cleaning ?? startCleaning();
    this.again = data.cleaning !== undefined;
    this.mountedTimes += 1;
    this.tools.clear();
    this.toolHomes.clear();
    this.dragging = null;
    this.trail = 0;
    this.finished = isDone(this.cleaning);
    this.fx = [];
  }

  create(): void {
    const { width, height } = this.scale;
    const found = findResident(this.residentId)!;
    addVeil(this);
    const panelW = Math.min(width * 0.88, 780);
    const panelH = height * 0.86;
    const panelY = height * 0.55;
    const top = panelY - panelH / 2;
    addPanel(this, width / 2, panelY, panelW, panelH);
    this.add.image(width / 2, height * 0.4, sceneryTexture(this, panelW * 0.9, height * 0.42));

    this.home = { x: width / 2, y: height * 0.42 };
    // La piscina de agua tibia, debajo del animal: se ve en el paso del agua.
    this.pool = this.add.graphics().setVisible(false);
    this.animal = animalPortrait(this, found.resident.species, this.home.x, this.home.y, height * 0.26, found.resident.look);
    this.baseScale = this.animal.scaleX;
    this.spots = this.add.graphics().setPosition(this.home.x, this.home.y);
    this.drawSpots(1);
    this.drawPool();
    this.skin =
      this.animal instanceof Phaser.GameObjects.Sprite
        ? dressCleanAnimal(this, this.animal, found.resident.species, look3d(found), () => this.cleaning, () => this.grow3d(height * 0.26))
        : null;

    addRibbonTitle(this, width / 2, top, Math.min(panelW * 0.6, 440), Phaser.Math.Clamp(height * 0.14, 40, 80), t(`book.page.${this.residentId}.title` as StringKey));
    const small = Math.round(Phaser.Math.Clamp(height * 0.045, 16, 26));
    this.whyText = addUiText(this, width / 2, top + height * 0.12, t('clean.why.cacahuete'), { ...textStyle(small, '#fff59d', '#4e342e'), align: 'center', wordWrap: wrapStyle(panelW * 0.85) })
      .setOrigin(0.5, 0)
      .setDepth(20);
    this.faceText = addUiText(this, width / 2, this.home.y + height * 0.15, '', textStyle(small, '#ffffff', '#4e342e')).setOrigin(0.5).setDepth(20);
    this.stepText = addUiText(this, width / 2, height * 0.66, '', textStyle(Math.round(small * 1.15), '#ffffff', '#4e342e')).setOrigin(0.5).setDepth(20);
    this.barRect = { w: panelW * 0.5, h: Math.max(10, height * 0.025), x: width / 2 - panelW * 0.25, y: height * 0.7 };
    this.bar = this.add.graphics().setDepth(20);

    this.createTools(width, height, panelW);
    const badge = Phaser.Math.Clamp(height * 0.13, 44, 64);
    addCloseBadge(this, width / 2 + panelW / 2 - badge * 0.35, top + badge * 0.35, () => this.close(), badge);
    restartOnResize(this, () => this.resizeData());
    this.refresh();

    this.input.on(Phaser.Input.Events.DRAG_START, this.onDragStart, this);
    this.input.on(Phaser.Input.Events.DRAG, this.onDrag, this);
    this.input.on(Phaser.Input.Events.DRAG_END, this.onDragEnd, this);
    this.input.keyboard?.on('keydown-ESC', this.close, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.off(Phaser.Input.Events.DRAG_START, this.onDragStart, this);
      this.input.off(Phaser.Input.Events.DRAG, this.onDrag, this);
      this.input.off(Phaser.Input.Events.DRAG_END, this.onDragEnd, this);
      this.input.keyboard?.off('keydown-ESC', this.close, this);
    });
    if (!this.again) bus.emit('clean-opened', { residentId: this.residentId });
    // Cambió de tamaño ya limpio (y pagado): se cierra sola.
    if (this.finished) this.time.delayedCall(0, () => this.close());
  }

  /** Lo que se lleva al volver a montarse por un cambio de tamaño. */
  private resizeData(): CleanSceneData {
    return { residentId: this.residentId, cleaning: this.cleaning };
  }

  close(): void {
    if (!this.scene.isActive()) return;
    bus.emit('clean-closed', { residentId: this.residentId, done: isDone(this.cleaning), step: this.cleaning.step });
    this.scene.stop();
    this.scene.resume('World', { from: 'clean' });
  }

  /** A quién se está limpiando. */
  resident(): string {
    return this.residentId;
  }

  /** Paso, progreso y cara (para pruebas). */
  state(): CleaningState {
    return this.cleaning;
  }

  /** El dibujo del baño en 3D y cuánto barro lleva, o null si va con el de siempre (para pruebas). */
  animal3d(): { name: string; mud: number } | null {
    return bath3d(this.animal);
  }

  /** Dónde están el animal y la herramienta del paso actual (para pruebas). */
  targetsOnScreen(): { animal: Vec; tool: Vec | null } {
    const step = this.cleaning.step;
    const tool = step === 'hecho' ? null : (this.toolHomes.get(step) ?? null);
    return { animal: { ...this.home }, tool: tool ? { ...tool } : null };
  }

  /**
   * Se ha frotado `distance` px sobre el animal con la herramienta que toca. Lo usan el arrastre y las
   * pruebas: así las dos hacen exactamente lo mismo.
   */
  rub(distance: number, at: Vec = this.home): void {
    if (this.finished || isDone(this.cleaning)) return;
    const before = this.cleaning;
    this.cleaning = stroke(before, distance);
    if (this.cleaning === before) return;
    this.rubSound(before.step);
    this.skin?.rubbed();
    this.trail += distance;
    while (this.trail >= TRAIL_EVERY) {
      this.trail -= TRAIL_EVERY;
      this.sparkle(before.step === 'hecho' ? 'toalla' : before.step, at);
    }
    if (this.cleaning.step !== before.step || this.cleaning.face !== before.face) this.stepDone(before);
    this.refresh();
    if (isDone(this.cleaning)) void this.finish();
  }

  /** Mientras se frota, la herramienta suena; cada una, a su ritmo para que el sonido no se pise. */
  private rubSound(step: CleaningState['step']): void {
    if (step === 'hecho') return;
    const id = toolSound(step);
    if (!id || (step === this.lastRubStep && this.time.now - this.lastRubSound < RUB_SOUND_GAP_MS[step])) return;
    this.lastRubSound = this.time.now;
    this.lastRubStep = step;
    sfx.play(id);
  }

  private createTools(width: number, height: number, panelW: number): void {
    const size = Phaser.Math.Clamp(Math.round(height * 0.1), 44, 80);
    const tile = Math.round(size * 1.4);
    this.tileSize = tile;
    const y = height * 0.82;
    const gap = Math.min((panelW * 0.9) / CLEAN_STEPS.length, tile * 1.15);
    CLEAN_STEPS.forEach((step, index) => {
      const x = width / 2 + (index - (CLEAN_STEPS.length - 1) / 2) * gap;
      addTile(this, x, y, tile, tile);
      if (index === 0) this.glow = this.add.graphics().setDepth(4);
      // El número del paso, para que se vea el orden aunque no se sepa leer.
      addUiText(this, x - tile * 0.36, y - tile * 0.36, String(index + 1), textStyle(Math.max(16, Math.round(size * 0.32)), '#ffffff', '#4e342e')).setOrigin(0.5).setDepth(5);
      const art: Tool = step === 'toalla' ? addTowel(this, x, y, size) : addEmoji(this, x, y, TOOL_EMOJI[step], size);
      const tool = art.setInteractive({ draggable: true, useHandCursor: true }).setDepth(10);
      tool.setData('step', step);
      // Su tamaño normal: la toalla es una imagen ampliada, no un emoji de escala 1.
      tool.setData('base', tool.scale);
      this.tools.set(step, tool);
      this.toolHomes.set(step, { x, y });
    });
  }

  private onDragStart(_pointer: Phaser.Input.Pointer, tool: Tool): void {
    const step = tool.getData('step') as CleanStep;
    if (this.finished || !isStepEnabled(this.cleaning, step)) {
      // La que no toca tiembla un poquito: «esta todavía no».
      this.tweens.add({ targets: tool, angle: 12, duration: 60, yoyo: true, repeat: 2 });
      return;
    }
    this.tweens.killTweensOf(tool);
    tool.setAngle(0).setScale(baseScale(tool) * 1.2).setDepth(40);
    this.dragging = { step, last: null };
    sfx.play('tap');
  }

  private onDrag(pointer: Phaser.Input.Pointer, tool: Tool, dragX: number, dragY: number): void {
    if (!this.dragging || this.dragging.step !== tool.getData('step')) return;
    // La herramienta va un poco por encima del dedo, para que se vea lo que se frota.
    tool.setPosition(dragX, dragY - tool.displayHeight * 0.3);
    const at = { x: pointer.x, y: pointer.y };
    const bounds = this.animal.getBounds();
    const over =
      at.x >= bounds.x - RUB_MARGIN && at.x <= bounds.right + RUB_MARGIN && at.y >= bounds.y - RUB_MARGIN && at.y <= bounds.bottom + RUB_MARGIN;
    // Cuenta cada tramo que acaba encima del animal, con tope: con pocos eventos (o un salto) no se llena de golpe.
    const last = this.dragging.last ?? { x: tool.input?.dragStartX ?? at.x, y: tool.input?.dragStartY ?? at.y };
    this.dragging.last = at;
    if (over) this.rub(Math.min(MAX_RUB_STEP, Math.hypot(at.x - last.x, at.y - last.y)), at);
  }

  private onDragEnd(_pointer: Phaser.Input.Pointer, tool: Tool): void {
    const step = tool.getData('step') as CleanStep;
    if (this.dragging?.step === step) this.dragging = null;
    const home = this.toolHomes.get(step);
    if (!home) return;
    tool.setDepth(10);
    this.tweens.add({ targets: tool, x: home.x, y: home.y, scale: baseScale(tool), duration: 250, ease: 'Back.easeOut', onComplete: () => this.refresh() });
  }

  /** Acaba un paso (o una cara del cepillado): saltito, sonido y, con el cepillo, el animal se gira. */
  private stepDone(before: CleaningState): void {
    sfx.play('come');
    this.tweens.add({ targets: this.animal, y: this.home.y - 14, duration: 140, yoyo: true, ease: 'Quad.easeOut' });
    if (before.step !== this.cleaning.step && this.dragging) {
      // La herramienta que se estaba usando ya no toca: vuelve a su sitio.
      const tool = this.tools.get(this.dragging.step);
      this.dragging = null;
      if (tool) this.onDragEnd(this.input.activePointer, tool);
    }
  }

  /** Pinta todo según el paso: herramientas, textos, barra, manchas, cara y piscina. */
  private refresh(): void {
    const { step, face, progress } = this.cleaning;
    for (const [id, tool] of this.tools) {
      const on = isStepEnabled(this.cleaning, id);
      // Apagadas: transparentes y en gris, para que se vea bien cuál toca.
      tool.setAlpha(on ? 1 : OFF_ALPHA);
      if (on) tool.clearTint();
      else tool.setTint(0x9e9e9e);
      if (on && !this.dragging && !this.tweens.isTweening(tool)) {
        this.tweens.add({ targets: tool, scale: baseScale(tool) * 1.12, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      } else if (!on) {
        this.tweens.killTweensOf(tool);
        tool.setScale(baseScale(tool)).setAngle(0);
      }
    }
    this.glow.clear();
    const active = step === 'hecho' ? undefined : this.toolHomes.get(step);
    if (active) {
      const t2 = this.tileSize;
      this.glow.lineStyle(Math.max(3, t2 * 0.06), 0xffd54f, 1).strokeRoundedRect(active.x - t2 / 2 - 3, active.y - t2 / 2 - 3, t2 + 6, t2 + 6, t2 * 0.18);
    }
    this.whyText.setVisible(step === 'cacahuete');
    this.stepText.setText(step === 'hecho' ? t('clean.done') : t(`clean.step.${step}` as StringKey));
    fitText(this.stepText, this.scale.width * 0.8);
    this.faceText.setVisible(step === 'cepillo').setText(t(`clean.face.${face}` as StringKey));
    this.showFace(step === 'cepillo' ? face : 'frente');

    // Las manchas se van con el cepillo, cara a cara.
    const brushed = step === 'cacahuete' ? 0 : step === 'cepillo' ? (FACES.indexOf(face) + progress / CLEAN_EFFORT.cepillo) / FACES.length : 1;
    this.drawSpots(1 - brushed);
    this.pool.setVisible(step === 'agua');

    const { x, y, w, h } = this.barRect;
    const full = step === 'hecho' ? 1 : progress / CLEAN_EFFORT[step];
    this.bar.clear();
    this.bar.fillStyle(0x4e342e, 1).fillRoundedRect(x - 3, y - 3, w + 6, h + 6, (h + 6) / 2);
    this.bar.fillStyle(0xfff8e1, 1).fillRoundedRect(x, y, w, h, h / 2);
    if (full > 0) this.bar.fillStyle(0x66bb6a, 1).fillRoundedRect(x, y, Math.max(h, w * full), h, h / 2);
  }

  /** Gira el retrato: con arte, la fila de su dibujo; sin arte, el emoji se voltea y se da la vuelta. */
  private showFace(face: (typeof FACES)[number]): void {
    const facing = faceFacing(face);
    if (this.animal instanceof Phaser.GameObjects.Sprite) {
      this.animal.setFrame(idleFrame(facing));
      return;
    }
    this.animal.setFlipX(facing === 'right').setAngle(facing === 'up' ? 180 : 0).setAlpha(facing === 'up' ? 0.85 : 1);
  }

  /** Ya se ve en 3D: fuera las manchas de siempre y, si se había quedado pequeño, crece con su piscina y su sitio de frotar. */
  private grow3d(target: number): void {
    this.spots.clear();
    this.baseScale *= bathGrow(target, this.animal.displayHeight);
    this.animal.setScale(this.baseScale);
    this.drawPool();
  }

  /** Manchas de barro encima del animal; `amount` de 0 (limpio) a 1 (todo el barro). Siempre en el mismo sitio. */
  private drawSpots(amount: number): void {
    this.spots.clear();
    // En 3D el barro va en su propio dibujo.
    if (amount <= 0 || frame3d(this.animal) !== null) return;
    const w = this.animal.displayWidth;
    const h = this.animal.displayHeight;
    // A píxeles del retrato (que se pinta a escala entera), para que parezcan del mismo dibujo.
    const px = this.animal instanceof Phaser.GameObjects.Sprite ? this.baseScale : Math.max(2, Math.round(h / 24));
    let seed = [...this.residentId].reduce((s, c) => s + c.charCodeAt(0), 0);
    const rand = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    const snap = (v: number) => Math.round(v / px) * px;
    for (let i = 0; i < 7; i++) {
      const x = snap((rand() - 0.5) * w * 0.4);
      const y = snap((rand() - 0.4) * h * 0.35);
      // Se encogen con el cepillo: de 3 píxeles a 1.
      const s = px * Math.max(1, Math.round((1 + rand() * 2) * amount));
      this.spots.fillStyle(i % 2 === 0 ? MUD : MUD_DARK, 0.95);
      this.spots.fillRect(x - s, y - Math.ceil(s / 2 / px) * px, s * 2, Math.max(px, s));
      this.spots.fillRect(x - Math.ceil(s / 2 / px) * px, y - s, Math.max(px, s), s * 2);
    }
  }

  private drawPool(): void {
    const rx = this.animal.displayWidth * 0.75;
    const y = this.home.y + this.animal.displayHeight * 0.35;
    // A píxeles del retrato, fila a fila, como el charco del mundo.
    const px = Math.max(2, this.animal instanceof Phaser.GameObjects.Sprite ? Math.round(this.baseScale) : 3);
    const spans = (cx: number, cy: number, ax: number, ay: number, color: number): void => {
      this.pool.fillStyle(color, 1);
      const rows = Math.max(1, Math.round(ay / px));
      for (let j = -rows; j <= rows; j++) {
        const half = Math.round((ax / px) * Math.sqrt(Math.max(0, 1 - (j / (rows + 0.5)) ** 2))) * px;
        if (half > 0) this.pool.fillRect(Math.round(cx / px) * px - half, Math.round(cy / px) * px + j * px, half * 2, px);
      }
    };
    this.pool.clear();
    spans(this.home.x, y, rx + px * 2, rx * 0.38 + px * 2, 0x3e6f9e);
    spans(this.home.x, y, rx, rx * 0.38, 0x4fc3f7);
    spans(this.home.x - rx * 0.35, y - rx * 0.12, rx * 0.3, rx * 0.06, 0xb3e5fc);
  }

  /** Un adorno que sube y se desvanece donde se frota. */
  private sparkle(step: CleanStep, at: Vec): void {
    const item = this.pooled(TRAIL_EMOJI[step], Math.round(this.scale.height * 0.05)).setPosition(at.x, at.y);
    item.setScale(0.4);
    this.tweens.add({
      targets: item,
      y: at.y - Phaser.Math.Between(30, 70),
      x: at.x + Phaser.Math.Between(-30, 30),
      scale: 1,
      alpha: 0,
      duration: 700,
      ease: 'Sine.easeOut',
      onComplete: () => item.setVisible(false),
    });
  }

  private async finish(): Promise<void> {
    this.finished = true;
    this.dragging = null;
    sfx.play('especial');
    this.tweens.killTweensOf(this.animal);
    this.animal.setScale(this.baseScale).setPosition(this.home.x, this.home.y);
    this.tweens.add({ targets: this.animal, y: this.home.y - 24, duration: 160, yoyo: true, repeat: 2, ease: 'Quad.easeOut' });
    const mounted = this.mountedTimes;
    const coins = await getSession().cleanAnimal(this.residentId);
    // Mientras se guardaba se cerró o cambió de tamaño: esta ventana ya no es la que se ve.
    if (mounted !== this.mountedTimes || !this.scene.isActive()) return;
    for (let i = 0; i < 8; i++) this.time.delayedCall(i * 90, () => this.sparkle('toalla', { x: this.home.x + Phaser.Math.Between(-60, 60), y: this.home.y }));
    for (let i = 0; i < coins; i++) {
      const coin = this.pooled('🪙', 36).setPosition(this.home.x, this.home.y);
      this.tweens.add({ targets: coin, x: HUD_COIN.x, y: HUD_COIN.y, scale: 0.6, delay: i * 120, duration: 600, ease: 'Cubic.easeIn', onComplete: () => {
        coin.setVisible(false);
        sfx.play('coin');
      } });
    }
    this.time.delayedCall(1800, () => this.close());
  }

  private pooled(text: string, fontSize: number): Phaser.GameObjects.Text {
    let item = this.fx.find((candidate) => !candidate.visible);
    if (!item) {
      item = this.add.text(0, 0, '').setOrigin(0.5).setDepth(FX_DEPTH);
      this.fx.push(item);
    }
    return item.setText(text).setFontSize(fontSize).setVisible(true).setAlpha(1).setScale(1).setAngle(0);
  }
}
