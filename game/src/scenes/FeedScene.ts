import * as Phaser from 'phaser';
import { feedOutcome } from '../core/care';
import { HEARTS, REACTION_COSA } from '../core/cosas';
import { FRIEND_HOP_MS, FRIEND_HOPS, FRIEND_HUG_MS, FRIEND_IN_MS, FRIEND_PLAY } from '../core/friend3d';
import { isDropOnTarget, type Rect } from '../core/interaction';
import type { Vec } from '../core/movement';
import type { FeedResult } from '../core/reactions';
import { trayFoods, type AnimalId, type Reaction } from '../data/animals';
import { FOODS, type FoodId } from '../data/foods';
import { findResident } from '../data/pens';
import { t, type StringKey } from '../data/strings';
import { sfx } from '../systems/audio';
import { eatSound } from '../core/sounds';
import { bus } from '../systems/events';
import { getLanguage, isRtl } from '../systems/language';
import { getSession } from '../systems/session';
import { foodKey, getArt } from '../art/art';
import { animalPortrait } from '../world/Actors';
import { dressMealLion, frame3d } from '../world/Leon3d';
import { look3d } from '../data/looks3d';
import { dressMealAnimal, setSick3d, sickWatch, type Meal3d } from '../world/Animal3d';
import { addFriend3d, holdFriends } from '../world/Friend3d';
import { addHand } from '../ui/hand';
import type { TutorialScene } from './TutorialScene';
import { sceneryTexture } from '../ui/paint';
import { textStyle } from '../ui/theme';
import { CosaPool, cosa, cosaTexture, type Cosa } from '../ui/cosas';
import { addClinicCrossButton } from '../ui/clinicCross';
import { saddleImage } from '../ui/saddle';
import { canRide, isHorse, saddleHintDue } from '../core/riding';
import { addUiText, fitText, type UiText } from '../ui/text';
import { addCloseBadge, addPanel, addRibbonTitle, addTile, addVeil, flyCoins, restartOnResize } from '../ui/widgets';

/** Un arrastre más corto que esto es un toque sin querer, no una comida soltada fuera. */
const MISS_MIN_DRAG = 24;
/** Más que esto (px), el dedo se ha movido: no es un toque en la silla. */
const TAP_MAX_DISTANCE = 12;

export interface FeedSceneData {
  residentId: string;
}

/** Margen (px) alrededor del animal para que soltar "cerca" cuente. */
const DROP_MARGIN = 48;
/** Hueco libre entre la zona donde se suelta la comida y el botón de la cruz. */
const CROSS_GAP = 10;
/** Retardo elástico de la comida al seguir el dedo (0..1; 1 = sin retardo). */
const FOLLOW = 0.35;
/** Reacciones, monedas y corazones van por encima de todo: título (25) y botón de cerrar (30). */
const REACTION_DEPTH = 60;
/** La mano que enseña a arrastrar, encima de todo. */
const HINT_DEPTH = 70;
/** Veces que la mano repite el gesto de arrastrar tras tocar una comida. */
const HINT_REPEATS = 2;

type Food = Cosa;

/** Escala normal de una comida de la bandeja (los iconos pequeños se amplían). */
function baseScaleOf(food: Food): number {
  return (food.getData('baseScale') as number | undefined) ?? 1;
}

export class FeedScene extends Phaser.Scene {
  private residentId = 'bills';
  private animalId: AnimalId = 'leon';
  private look = 'leon';
  /** El nombre de sus hojas en 3D. */
  private look3d = 'leon';
  private companion = false;
  private animal!: Phaser.GameObjects.Sprite | Phaser.GameObjects.Text;
  private baseScale = 1;
  /** El animal en 3D, que mira la comida y pone caras (null si su especie no lo tiene todavía). */
  private skin: Meal3d | null = null;
  private speech!: UiText;
  private readonly foods = new Map<FoodId, Food>();
  private readonly homes = new Map<FoodId, Vec>();
  private dragging: { id: FoodId; target: Vec } | null = null;
  private busy = false;
  private pool!: CosaPool;
  /** La carita al lado de «¡Ñam!», «¡Puaj!» o «¡Guau!». */
  private mood: Cosa | null = null;
  /** Mano que enseña a arrastrar la comida que se ha tocado (sin arrastrarla). */
  private hint: Phaser.GameObjects.Image | Phaser.GameObjects.Text | null = null;
  /** Copia transparente de la comida que lleva la mano. */
  private hintFood: Food | null = null;
  /** Malito: no come, y tras el «¡puaj!» sale la cruz que lleva a la clínica. */
  private sick = false;
  private cross: Phaser.GameObjects.Container | null = null;
  /** El amigo que está saludando ahora (el conejo), si se mueve. */
  private friend: Phaser.GameObjects.Sprite | null = null;
  /** Caballo (2.13.0): la silla junto a las comidas, y la mano que la señala la primera vez. */
  private saddle: Phaser.GameObjects.Image | null = null;
  private saddleHand: Phaser.GameObjects.Image | Phaser.GameObjects.Text | null = null;

  constructor() {
    super('Feed');
  }

  init(data: FeedSceneData): void {
    const found = findResident(data.residentId);
    if (!found) throw new Error(`Residente desconocido: ${data.residentId}`);
    this.residentId = data.residentId;
    this.animalId = found.resident.species;
    this.look = found.resident.look;
    this.look3d = look3d(found);
    this.companion = found.companion === true;
    this.foods.clear();
    this.homes.clear();
    this.dragging = null;
    this.busy = false;
    this.pool = new CosaPool(this, REACTION_DEPTH);
    this.mood = null;
    this.hint = null;
    this.hintFood = null;
    this.sick = feedOutcome(getSession().care, data.residentId) === 'sick-refuse';
    this.cross = null;
    this.friend = null;
    this.saddle = null;
    this.saddleHand = null;
  }

  create(): void {
    const { width, height } = this.scale;

    // El velo bloquea los toques al mundo.
    addVeil(this);
    const panelW = Math.min(width * 0.88, 780);
    const panelH = height * 0.86;
    const panelY = height * 0.55;
    const top = panelY - panelH / 2;
    addPanel(this, width / 2, panelY, panelW, panelH);
    // Ventana con cielo y prado donde se asoma el animal.
    this.add.image(width / 2, height * 0.37, sceneryTexture(this, panelW * 0.9, height * 0.44));
    this.animal = animalPortrait(this, this.animalId, width / 2, height * 0.37, height * 0.3, this.look, this.companion);
    this.baseScale = this.animal.scaleX;
    setSick3d(this.animal, this.sick);
    const lion = this.companion ? 'leona' : 'leon';
    this.skin = !(this.animal instanceof Phaser.GameObjects.Sprite)
      ? null
      : this.animalId === 'leon'
        ? dressMealLion(this, this.animal, lion, sickWatch(this, this.animal, 'leon', lion))
        : dressMealAnimal(this, this.animal, this.animalId, this.look3d, this.sick);
    const title = t(`book.page.${this.residentId}.title` as StringKey);
    addRibbonTitle(this, width / 2, top, Math.min(panelW * 0.6, 440), Phaser.Math.Clamp(height * 0.14, 40, 80), title);
    this.speech = addUiText(this, width / 2 + height * 0.22, height * 0.2, '', textStyle(Math.round(height * 0.06), '#ffffff', '#4e342e'))
      .setOrigin(0.5)
      .setDepth(REACTION_DEPTH)
      .setVisible(false);

    if (this.sick) {
      // Se ve que está malito: carita encima, aunque aún no se le haya dado nada.
      cosa(this, 'malita', this.animal.x + this.animal.displayWidth * 0.45, this.animal.y - this.animal.displayHeight * 0.45, height * 0.08).setDepth(REACTION_DEPTH - 1);
    }
    this.createTray(width, height, panelW);
    const badge = Phaser.Math.Clamp(height * 0.13, 44, 64);
    addCloseBadge(this, width / 2 + panelW / 2 - badge * 0.35, top + badge * 0.35, () => this.close(), badge);
    restartOnResize(this);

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
  }

  update(): void {
    if (!this.dragging) return;
    const food = this.foods.get(this.dragging.id);
    if (!food) return;
    food.x += (this.dragging.target.x - food.x) * FOLLOW;
    food.y += (this.dragging.target.y - food.y) * FOLLOW;
    const dx = food.x - this.animal.x;
    const reach = this.animal.displayHeight;
    this.skin?.look({ side: Math.abs(dx) < reach * 0.35 ? 0 : dx < 0 ? -1 : 1, near: Math.hypot(dx, food.y - this.animal.y) < reach * 0.95 });
  }

  close(): void {
    if (!this.scene.isActive()) return;
    bus.emit('feed-closed', { residentId: this.residentId });
    this.scene.stop();
    this.scene.resume('World', { from: 'feed' });
  }

  /** A quién se está dando de comer. */
  resident(): string {
    return this.residentId;
  }

  targetsOnScreen(): { animal: Vec; foods: Partial<Record<FoodId, Vec>> } {
    const foods: Partial<Record<FoodId, Vec>> = {};
    for (const [id, home] of this.homes) foods[id] = { x: home.x, y: home.y };
    return { animal: { x: this.animal.x, y: this.animal.y }, foods };
  }

  /** Prueba: el dibujo 3D que se ve, o null si va con el de siempre (para pruebas). */
  lion3d(): string | null {
    return frame3d(this.animal);
  }

  /** El dibujo del amigo que se está moviendo, o null (para pruebas). */
  friend3d(): string | null {
    return this.friend?.name ?? null;
  }

  isBusy(): boolean {
    return this.busy;
  }

  /** ¿Están todas las comidas quietas en su hueco, listas para arrastrarse? (para pruebas) */
  foodsAtHome(): boolean {
    if (this.dragging) return false;
    for (const [id, home] of this.homes) {
      const food = this.foods.get(id);
      if (!food || this.tweens.isTweening(food) || food.x !== home.x || food.y !== home.y) return false;
    }
    return true;
  }

  /** Montar a caballo (2.13.0): silla junto a las comidas de un caballo sano, con el establo comprado. */
  private rideable(): boolean {
    return !this.sick && !this.companion && isHorse(this.residentId) && canRide(getSession().state);
  }

  private createTray(width: number, height: number, panelW: number): void {
    const tray = trayFoods(this.animalId);
    if (!this.sick) holdFriends(this, this.animal, tray);
    const size = Phaser.Math.Clamp(Math.round(height * 0.12), 56, 96);
    const tile = Math.round(size * 1.45);
    const trayY = height * 0.79;
    // La silla va en un hueco más, al final de la fila.
    const slots = tray.length + (this.rideable() ? 1 : 0);
    const gap = Math.min((panelW * 0.9) / slots, tile * 1.2);
    const slotX = (index: number) => width / 2 + (index - (slots - 1) / 2) * gap;
    if (slots > tray.length) this.addSaddle(slotX(tray.length), trayY, tile, size);
    tray.forEach((id, index) => {
      const x = slotX(index);
      // La ficha es solo el hueco: la comida se arrastra, no se pulsa.
      addTile(this, x, trayY, tile, tile);
      const food = this.foodImage(id, x, trayY, size);
      food.setInteractive({ draggable: true, useHandCursor: true });
      food.setData('food', id);
      food.setData('baseScale', food.scaleX);
      this.foods.set(id, food);
      this.homes.set(id, { x, y: trayY });
    });
  }

  /** La comida en 3D; sin ella, el icono del pack a escala entera (nítido) y, sin arte, el emoji. */
  private foodImage(id: FoodId, x: number, y: number, size: number): Food {
    const icon = getArt()?.foods[id];
    if (icon && !cosaTexture(this, id, size)) return this.add.image(x, y, foodKey(id)).setScale(Math.max(1, Math.floor(size / icon.height)));
    return cosa(this, id, x, y, size);
  }

  /** La silla: se toca (no se arrastra) y la cuidadora se sube a este caballo. */
  private addSaddle(x: number, y: number, tile: number, size: number): void {
    addTile(this, x, y, tile, tile);
    const drawn = cosaTexture(this, 'silla', size);
    const saddle = drawn ? this.add.image(x, y, drawn) : saddleImage(this, x, y, false);
    if (!drawn) saddle.setScale(Math.max(1, Math.round(size / saddle.height)));
    saddle.setInteractive({ useHandCursor: true });
    // Solo un toque suyo: soltar encima una comida arrastrada (o un dedo que bajó en otro sitio) no la monta.
    let touch: number | null = null;
    saddle.on('pointerdown', (pointer: Phaser.Input.Pointer) => (touch = pointer.id));
    saddle.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      const own = touch === pointer.id && pointer.getDistance() <= TAP_MAX_DISTANCE;
      touch = null;
      if (own) this.ride();
    });
    this.saddle = saddle;
    // La primera vez, la mano la señala (sin palabras). Durante una lección, su mano basta.
    const session = getSession();
    if (!saddleHintDue(session.horses, this.residentId) || this.scene.isActive('Tutorial')) return;
    void session.markSaddleHinted();
    bus.emit('saddle-hint', { residentId: this.residentId });
    const hand = addHand(this).setDepth(HINT_DEPTH).setPosition(x, y);
    this.saddleHand = hand;
    this.tweens.add({ targets: hand, y: y + 14, duration: 420, yoyo: true, repeat: 4, ease: 'Sine.InOut', onComplete: () => hand.setVisible(false) });
  }

  /** Cierra la comida y la cuidadora se sube a este caballo. */
  private ride(): void {
    if (!this.scene.isActive() || this.dragging) return;
    sfx.play('tap');
    bus.emit('feed-closed', { residentId: this.residentId });
    this.scene.stop();
    this.scene.resume('World', { from: 'feed', ride: this.residentId });
  }

  /** Dónde está la silla (para pruebas); null si este animal no se monta. */
  saddleScreenPos(): Vec | null {
    return this.saddle ? { x: this.saddle.x, y: this.saddle.y } : null;
  }

  /** ¿Ha salido la mano que señala la silla? (para pruebas) */
  saddleHintShown(): boolean {
    return this.saddleHand !== null;
  }

  private onDragStart(_pointer: Phaser.Input.Pointer, food: Food): void {
    // Empieza a arrastrar: la mano ya no hace falta.
    this.hideDragHint();
    if (this.busy) return;
    const id = food.getData('food') as FoodId;
    this.tweens.killTweensOf(food);
    food.setScale(baseScaleOf(food) * 1.2).setDepth(10);
    this.dragging = { id, target: { x: food.x, y: food.y } };
    sfx.play('tap');
  }

  private onDrag(_pointer: Phaser.Input.Pointer, food: Food, dragX: number, dragY: number): void {
    if (this.dragging && this.dragging.id === food.getData('food')) {
      this.dragging.target = { x: dragX, y: dragY };
    }
  }

  private onDragEnd(pointer: Phaser.Input.Pointer, food: Food): void {
    const id = food.getData('food') as FoodId;
    if (!this.dragging || this.dragging.id !== id) return;
    this.dragging = null;
    this.skin?.look(null);
    const bounds = this.animal.getBounds();
    const target: Rect = { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height };
    if (!this.busy && isDropOnTarget({ x: pointer.x, y: pointer.y }, target, DROP_MARGIN)) {
      void this.feed(id, food);
    } else {
      const tapped = pointer.getDistance() <= MISS_MIN_DRAG;
      if (!this.busy && !tapped) bus.emit('food-missed', { residentId: this.residentId, foodId: id });
      this.returnHome(id, food);
      // Un toque sin arrastrar: la mano enseña el gesto, sin palabras.
      if (tapped && !this.busy) this.showDragHint(id);
    }
  }

  /** ¿El tutorial ya está enseñando a arrastrar? Entonces su mano basta. */
  private tutorialTeachingDrag(): boolean {
    return this.scene.isActive('Tutorial') && this.scene.get<TutorialScene>('Tutorial').currentStep() === 'drag-food';
  }

  /** La mano lleva la comida tocada hasta la boca del animal, dos veces, y se va. */
  private showDragHint(id: FoodId): void {
    this.hideDragHint();
    if (this.tutorialTeachingDrag()) return;
    const from = this.homes.get(id);
    if (!from) return;
    bus.emit('drag-hint', { residentId: this.residentId, foodId: id });
    const to = { x: this.animal.x, y: this.animal.y };
    const food = this.foods.get(id);
    const ghost: Food | null =
      food instanceof Phaser.GameObjects.Image
        ? this.add.image(from.x, from.y, food.texture.key).setScale(baseScaleOf(food))
        : food
          ? this.add.text(from.x, from.y, food.text, food.style).setOrigin(0.5)
          : null;
    ghost?.setDepth(HINT_DEPTH - 1).setAlpha(0);
    this.hintFood = ghost;
    const hand = addHand(this).setDepth(HINT_DEPTH).setAlpha(0);
    this.hint = hand;
    const once = [
      { x: from.x, y: from.y + 14, alpha: 1, duration: 1, delay: 150 },
      { y: from.y, duration: 200, ease: 'Quad.easeOut' },
      { x: to.x, y: to.y, duration: 900, ease: 'Sine.easeInOut' },
      { alpha: 0, duration: 250, delay: 150 },
    ];
    this.tweens.chain({
      targets: hand,
      tweens: Array.from({ length: HINT_REPEATS }, () => once).flat(),
      // La comida va con la mano mientras la mano aprieta (arriba del todo, cuando aún no ha bajado, no).
      onUpdate: () => ghost?.setPosition(hand.x, Math.min(hand.y, from.y)).setAlpha(hand.y <= from.y + 1 ? hand.alpha * 0.6 : 0),
      onComplete: () => {
        if (this.hint === hand) this.hideDragHint();
      },
    });
  }

  private hideDragHint(): void {
    this.hintFood?.destroy();
    this.hintFood = null;
    if (!this.hint) return;
    this.tweens.killTweensOf(this.hint);
    this.hint.destroy();
    this.hint = null;
  }

  /** ¿Se ve la mano que enseña a arrastrar? (para pruebas) */
  dragHintPos(): Vec | null {
    return this.hint ? { x: this.hint.x, y: this.hint.y } : null;
  }

  private async feed(id: FoodId, food: Food): Promise<void> {
    if (this.sick) {
      this.refuseSick(id, food);
      return;
    }
    this.busy = true;
    this.tweens.add({ targets: food, x: this.animal.x, y: this.animal.y, scale: 0, duration: 180, ease: 'Quad.easeIn' });
    const result = await getSession().feed(this.residentId, id);
    this.playReaction(result, id);
    this.time.delayedCall(result.reaction === 'especial' ? 1900 : 1000, () => {
      this.returnHome(id, food, true);
      this.busy = false;
    });
  }

  /** Malito: cualquier comida le da «¡puaj!», no paga, y sale (o vuelve a botar) la cruz de la clínica. */
  private refuseSick(id: FoodId, food: Food): void {
    this.busy = true;
    bus.emit('sick-refused', { residentId: this.residentId, foodId: id });
    this.tweens.add({ targets: food, x: this.animal.x, y: this.animal.y, scale: 0, duration: 180, ease: 'Quad.easeIn' });
    this.playReaction({ reaction: 'rechaza', coins: 0 }, id);
    this.time.delayedCall(700, () => this.showCross());
    this.time.delayedCall(1000, () => {
      this.returnHome(id, food, true);
      this.busy = false;
    });
  }

  /** La cruz grande encima del animal. Tocarla cierra la comida y la cuidadora va andando a la clínica. */
  private showCross(): void {
    if (this.cross) {
      this.tweens.add({ targets: this.cross, y: this.cross.y - 12, duration: 140, yoyo: true, repeat: 1 });
      return;
    }
    const { width, height } = this.scale;
    const size = Phaser.Math.Clamp(height * 0.14, 56, 110);
    // Botón redondo, separado del animal: su zona táctil no puede pisar al animal ni la zona donde se suelta la
    // comida (el niño suelta comida junto al animal y no debe pulsarlo sin querer). A la altura de su cabeza.
    const { button: cross, ring, radius } = addClinicCrossButton(this, 0, 0, size);
    const reach = this.animal.x + this.animal.displayWidth * 0.5 + DROP_MARGIN + CROSS_GAP + radius;
    cross.setPosition(Math.min(width - radius - 8, reach), this.animal.y - this.animal.displayHeight * 0.1);
    cross.setDepth(REACTION_DEPTH).setScale(0);
    // La zona táctil es justo el disco (los puntos del área son relativos a la esquina del contenedor).
    cross.setInteractive(new Phaser.Geom.Circle(radius, radius, radius), Phaser.Geom.Circle.Contains);
    cross.input!.cursor = 'pointer';
    cross.on('pointerup', () => this.goToClinic());
    // Sale con un bote y se queda latiendo (zoom leve) con el aro parpadeando: se ve que es un botón que pulsar.
    this.tweens.add({
      targets: cross,
      scale: 1,
      duration: 260,
      ease: 'Back.easeOut',
      onComplete: () => this.tweens.add({ targets: cross, scale: 1.12, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.InOut' }),
    });
    this.tweens.add({ targets: ring, alpha: { from: 0.15, to: 0.8 }, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    // En el hueco entre la ventana del paisaje (acaba en 0,59·alto) y lo más alto de la bandeja de comida.
    const trayTile = Math.round(Phaser.Math.Clamp(Math.round(height * 0.12), 56, 96) * 1.45);
    const gapTop = height * 0.59;
    const gapBottom = height * 0.79 - trayTile / 2;
    const hint = addUiText(this, width / 2, (gapTop + gapBottom) / 2, t('feed.sick'), textStyle(Math.round(Phaser.Math.Clamp(height * 0.045, 15, 26)), '#ffffff', '#4e342e'))
      .setOrigin(0.5)
      .setDepth(REACTION_DEPTH);
    fitText(hint, width * 0.8);
    this.cross = cross;
  }

  /** Dónde está la cruz de la clínica (para pruebas). */
  crossScreenPos(): Vec | null {
    return this.cross ? { x: this.cross.x, y: this.cross.y } : null;
  }

  private goToClinic(): void {
    if (!this.scene.isActive()) return;
    sfx.play('tap');
    bus.emit('clinic-requested', { residentId: this.residentId });
    bus.emit('feed-closed', { residentId: this.residentId });
    this.scene.stop();
    this.scene.resume('World', { from: 'feed', clinic: true });
  }

  private returnHome(id: FoodId, food: Food, fromZero = false): void {
    const home = this.homes.get(id)!;
    food.setDepth(0);
    if (fromZero) food.setPosition(home.x, home.y).setScale(0);
    this.tweens.add({ targets: food, x: home.x, y: home.y, scale: baseScaleOf(food), duration: 250, ease: 'Back.easeOut' });
  }

  private playReaction(result: FeedResult, foodId: FoodId): void {
    this.skin?.react(result.reaction, foodId);
    const animal = this.animal;
    const baseX = this.scale.width / 2;
    this.tweens.killTweensOf(animal);
    animal.setScale(this.baseScale).setAngle(0).setX(baseX);

    if (result.reaction === 'come') {
      sfx.play(eatSound(foodId));
      this.say(t('feed.yum'), 'come');
      this.tweens.add({ targets: animal, scaleY: this.baseScale * 0.85, duration: 120, yoyo: true, repeat: 2 });
    } else if (result.reaction === 'rechaza') {
      sfx.play('rechaza');
      this.say(t('feed.yuck'), 'rechaza');
      this.tweens.add({
        targets: animal,
        x: baseX + 14,
        duration: 60,
        yoyo: true,
        repeat: 4,
        onComplete: () => animal.setX(baseX),
      });
    } else {
      // Su favorita: se la come (cruje o se traga) y además hay fiesta.
      sfx.play(eatSound(foodId));
      sfx.play('especial');
      this.say(t('feed.wow'), 'especial');
      if (FOODS[foodId].friend) this.friendship(foodId);
      else this.delight();
    }
    flyCoins(this, this.pool, result.coins, animal);
  }

  /** Lo que dice, con su carita detrás (en árabe, a la izquierda). */
  private say(text: string, reaction: Reaction): void {
    const size = this.scale.height * 0.085;
    const old = this.mood;
    if (old) this.tweens.killTweensOf(old);
    old?.destroy();
    this.tweens.killTweensOf(this.speech);
    this.speech.setText(text).setVisible(true).setScale(1);
    const dir = isRtl(getLanguage()) ? -1 : 1;
    const x = this.scale.width / 2 + this.scale.height * 0.22;
    this.speech.setX(x - dir * size * 0.55);
    const mood = cosa(this, REACTION_COSA[reaction], x + dir * (this.speech.width / 2 + size * 0.1), this.speech.y, size).setDepth(REACTION_DEPTH);
    this.mood = mood;
    this.tweens.add({ targets: [this.speech, mood], scale: { from: 0, to: 1 }, duration: 200, ease: 'Back.easeOut' });
    this.time.delayedCall(900, () => {
      this.speech.setVisible(false);
      if (this.mood === mood) this.mood = null;
      mood.destroy();
    });
  }

  /**
   * Reacción especial con un amigo (como en la v1): el conejo o la gallina no se comen, se hacen
   * amigos. Aparece al lado, saltan juntos, se dan un achuchón y salen corazones.
   */
  private friendship(friendId: FoodId): void {
    const animal = this.animal;
    const size = animal.displayHeight * 0.55;
    const floor = animal.y + animal.displayHeight / 2;
    const alive = addFriend3d(this, friendId, size);
    if (alive) this.friendAlive(alive, size, floor);
    else this.friendStill(friendId, size, floor);
    this.tweens.add({
      targets: animal,
      y: animal.y - 24,
      delay: FRIEND_IN_MS,
      duration: FRIEND_HOP_MS / 2,
      yoyo: true,
      repeat: FRIEND_HOPS - 1,
      ease: 'Quad.easeOut',
    });
    this.hearts(animal.x + animal.displayWidth / 4 + size * 0.15, animal.y - animal.displayHeight * 0.2);
  }

  /** El amigo en 3D: respira, salta, se acerca y saluda de pie. Los saltos ya van en sus dibujos. */
  private friendAlive(friend: Phaser.GameObjects.Sprite, size: number, floor: number): void {
    const x = this.animal.x + this.animal.displayWidth / 2 + size * 0.3;
    const scale = friend.scaleX;
    const total = FRIEND_PLAY.reduce((sum, [, ms]) => sum + ms, 0);
    this.friend = friend.setPosition(x, floor).setDepth(12).setScale(0);
    this.tweens.add({ targets: friend, scale, duration: FRIEND_IN_MS, ease: 'Back.easeOut' });
    this.tweens.add({ targets: friend, x: x - size * 0.35, delay: FRIEND_IN_MS + FRIEND_HOPS * FRIEND_HOP_MS, duration: FRIEND_HUG_MS / 2, yoyo: true });
    this.tweens.add({
      targets: friend,
      scale: 0,
      alpha: 0,
      delay: total,
      duration: 200,
      onComplete: () => {
        if (this.friend === friend) this.friend = null;
        friend.destroy();
      },
    });
  }

  /** El de siempre, un solo dibujo que bota: la gallina, la vista de siempre o la hoja del conejo sin llegar. */
  private friendStill(friendId: FoodId, size: number, floor: number): void {
    const { animal } = this;
    const bunny = this.foodImage(friendId, 0, 0, size);
    const bunnyScale = bunny.scaleX;
    const groundY = floor - bunny.displayHeight / 2;
    const sideX = animal.x + animal.displayWidth / 2 + bunny.displayWidth * 0.3;
    bunny.setPosition(sideX, groundY).setDepth(12).setScale(0);

    this.tweens.chain({
      targets: bunny,
      tweens: [
        { scale: bunnyScale, duration: 220, ease: 'Back.easeOut' },
        { y: groundY - 30, duration: 160, yoyo: true, repeat: 2, ease: 'Quad.easeOut' },
        { x: sideX - bunny.displayWidth * 0.35, duration: 150, yoyo: true },
        { scale: 0, alpha: 0, delay: 300, duration: 200, onComplete: () => bunny.destroy() },
      ],
    });
  }

  /** Reacción especial con una comida que le encanta: salta de alegría y salen corazones. */
  private delight(): void {
    const animal = this.animal;
    this.tweens.add({ targets: animal, y: animal.y - 24, duration: 160, yoyo: true, repeat: 2, ease: 'Quad.easeOut' });
    this.hearts(animal.x, animal.y - animal.displayHeight * 0.2);
  }

  private hearts(x: number, y: number): void {
    const size = Math.round(this.scale.height * 0.07);
    for (let i = 0; i < 8; i++) {
      const heart = this.pool.get(HEARTS[i % HEARTS.length]!, size + (i % 3) * 10).setPosition(
        x + Phaser.Math.Between(-size, size),
        y + Phaser.Math.Between(0, size),
      );
      heart.setScale(0);
      this.tweens.add({
        targets: heart,
        y: heart.y - Phaser.Math.Between(size * 1.5, size * 2.5),
        x: heart.x + Phaser.Math.Between(-size / 2, size / 2),
        scale: { value: 1, delay: 200 + i * 110, duration: 250, ease: 'Back.easeOut' },
        alpha: { value: 0, delay: 900 + i * 110, duration: 400 },
        delay: 200 + i * 110,
        duration: 1100,
        ease: 'Sine.easeOut',
        onComplete: () => heart.setVisible(false),
      });
    }
  }
}
