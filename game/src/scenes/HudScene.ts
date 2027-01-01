import { placeClearAll, type Rect } from '../core/bubbleLayout';
import * as Phaser from 'phaser';
import { dodgeHudCorner, edgeHint } from '../core/guideArt';
import type { Disc } from '../core/signs';
import { clinicButtonVisible, dismountButtonVisible, gearVisible, planButtonVisible } from '../core/hud';
import { saddleIconTexture } from '../ui/saddle';
import { JOYSTICK_RADIUS, inJoystickZone, joystickVector, knobOffset, stickLetsGo, walkScene, type WalkScene } from '../core/joystick';
import type { Vec } from '../core/movement';
import { ANIMALS } from '../data/animals';
import { PENS } from '../data/pens';
import { t } from '../data/strings';
import { sfx } from '../systems/audio';
import { bus } from '../systems/events';
import { joystickState } from '../systems/joystickState';
import { getLanguage, isRtl } from '../systems/language';
import { getSession } from '../systems/session';
import { textStyle } from '../ui/theme';
import { addUiText } from '../ui/text';
import { addClinicCross } from '../ui/clinicCross';
import { cosa, cosaTexture } from '../ui/cosas';
import { addHudButton, addShopBubble, clinicIconTexture, mapIconTexture, setBubbleTail, shopIconTexture } from '../ui/pixelArt';
import { toastPlace } from '../core/toastPlace';
import { newLook } from '../ui/look';
import { fitted, parkCut } from '../ui/parkCut';
import { makePressable } from '../ui/press';
import { wrapStyle } from '../ui/wrap';
import { plaqueTexture } from '../ui/wood';
import { HUD_CLINIC, HUD_COIN, HUD_PLAN, HUD_SHOP, addCoinCounter, addPillButton, type CoinCounter } from '../ui/widgets';
import type { TutorialScene } from './TutorialScene';
import type { WorldScene } from './WorldScene';

/** Escala del dibujo del botón de la tienda y del bocadillo del borde (32 px de dibujo → 64 px). */
const GUIDE_SCALE = 2;
/** Lo que se aparta del borde de la pantalla el bocadillo que señala la tienda. */
const EDGE_MARGIN = 44;
/** Zona de toque del bocadillo del borde (px). */
const BUBBLE_TOUCH = 64;
/** Tiendita del aviso «Cómpralo en la tienda»: 14x11 a x3 (unos 33 px de alto, como el texto). */
const TOAST_ICON_SCALE = 3;
const TOAST_ICON_GAP = 10;
/** Cuánto se ve un aviso antes de desvanecerse, y aire con el borde cuando va a la derecha. */
const TOAST_MS = 1800;
const TOAST_EDGE = 16;
/** A la derecha va más bajo: por debajo de la X de salir de la tienda (acaba en y = 76). */
const TOAST_RIGHT_Y = 112;

export class HudScene extends Phaser.Scene {
  private coins!: CoinCounter;
  private toast!: Phaser.GameObjects.Container;
  private toastText!: Phaser.GameObjects.Text;
  private toastIcon!: Phaser.GameObjects.Image;
  /** Tablilla de detrás del aviso, solo con los menús nuevos. */
  private toastPlate: Phaser.GameObjects.Image | null = null;
  private gear!: Phaser.GameObjects.Container;
  /** Botón de la tienda: debajo de las monedas. */
  private shopButton!: Phaser.GameObjects.Container;
  /** Botón de la clínica: debajo del de la tienda, desde la primera vez que se entra en ella. */
  private clinicButton!: Phaser.GameObjects.Container;
  /** Botón de la silla (2.13.0): montada, la baja (el caballo vuelve al establo). Debajo de los de la tienda y la clínica. */
  private dismountButton!: Phaser.GameObjects.Container;
  /** Botón del mapa del zoo (2.13.0): a la derecha del de la tienda; late hasta que se abre por primera vez. */
  private planButton!: Phaser.GameObjects.Container;
  private planPulse: Phaser.Tweens.Tween | null = null;
  /** Bocadillo en el borde de la pantalla con la tiendita, apuntando a la tienda cuando no se ve. */
  private shopEdge!: Phaser.GameObjects.Container;
  private stickBase!: Phaser.GameObjects.Arc;
  private stickKnob!: Phaser.GameObjects.Arc;
  private stickOrigin: Vec | null = null;
  private stickPointerId: number | null = null;
  /** Dónde andaba la cuidadora al coger el joystick. */
  private stickFrom: WalkScene | null = null;

  constructor() {
    super('Hud');
  }

  create(): void {
    this.coins = addCoinCounter(this, HUD_COIN.x, HUD_COIN.y);
    this.renderCoins(getSession().state.coins);

    this.toastText = addUiText(this, 0, 0, '', textStyle(28)).setOrigin(0.5);
    this.toastIcon = this.add.image(0, 0, shopIconTexture(this)).setScale(TOAST_ICON_SCALE);
    this.toast = this.add.container(this.scale.width / 2, 90, [this.toastText, this.toastIcon]).setDepth(50).setVisible(false);
    this.toastPlate = null;
    if (newLook()) {
      const shop = parkCut(this, 'tienda_fachada');
      if (shop) this.toastIcon.setTexture(fitted(this, shop, 46)).setScale(1);
      this.toastPlate = this.add.image(0, 0, '__WHITE');
      this.toast.addAt(this.toastPlate, 0);
    }

    // Menú de ajustes: abajo a la izquierda (a la derecha están los botones de Android).
    this.gear = addPillButton(this, 0, 0, 56, 56, { color: 'blue', icon: 'gear', onTap: () => this.openSettings() });
    // La tienda está abierta desde el principio: el botón lleva a ella (huellas la primera vez, andando después).
    this.shopButton = addHudButton(this, GUIDE_SCALE, shopIconTexture(this), 'tienda_fachada').setPosition(HUD_SHOP.x, HUD_SHOP.y);
    makePressable(this.shopButton, () => this.tapShop());
    this.clinicButton = addHudButton(this, GUIDE_SCALE, clinicIconTexture(this), undefined, newLook() ? addClinicCross(this, 0, 0, 38) : undefined).setPosition(HUD_CLINIC.x, HUD_CLINIC.y);
    makePressable(this.clinicButton, () => this.tapClinic());
    this.planButton = addHudButton(this, GUIDE_SCALE, mapIconTexture(this), 'tablero_mapa').setPosition(HUD_PLAN.x, HUD_PLAN.y);
    makePressable(this.planButton, () => this.tapPlan());
    // Hasta que se abre una vez, da saltitos (sin crecer: todos los botones miden siempre lo mismo).
    this.planPulse = getSession().plan.opened
      ? null
      : this.tweens.add({ targets: this.planButton, y: HUD_PLAN.y - 7, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.dismountButton = addHudButton(this, GUIDE_SCALE, saddleIconTexture(this), undefined, cosaTexture(this, 'silla', 40) ? cosa(this, 'silla', 0, 0, 40) : undefined).setVisible(false);
    makePressable(this.dismountButton, () => this.tapDismount());
    // Tocarlo es como tocar el botón de la tienda: antes el toque caía en lo que hubiera debajo.
    this.shopEdge = addShopBubble(this, GUIDE_SCALE, 'up').setSize(BUBBLE_TOUCH, BUBBLE_TOUCH).setVisible(false);
    makePressable(this.shopEdge, () => this.tapShop());
    this.layout();

    this.stickBase = this.add.circle(0, 0, JOYSTICK_RADIUS, 0xffffff, 0.25).setVisible(false);
    this.stickKnob = this.add.circle(0, 0, 28, 0xffffff, 0.7).setVisible(false);

    const unsubscribe = [
      bus.on('coins-changed', ({ coins }) => this.renderCoins(coins, true)),
      bus.on('toast', ({ text, icon, place, ms, avoid }) => this.showToast(text, icon, place, ms, avoid)),
      bus.on('shop-unlocked', () => {
        sfx.play('unlock');
        this.showToast(t('toast.shopOpen'));
      }),
      bus.on('animal-unlocked', ({ penId }) =>
        this.showToast(t('toast.newAnimal', { name: t(ANIMALS[PENS[penId].residents[0]!.species].nameKey) })),
      ),
    ];

    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, this.onPointerMove, this);
    this.input.on(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this);
    // Si el dedo se suelta fuera del juego (en el borde de la pantalla), llega este otro aviso y no el de arriba.
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onPointerUp, this);
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      for (const off of unsubscribe) off();
      this.input.off(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this);
      this.input.off(Phaser.Input.Events.POINTER_MOVE, this.onPointerMove, this);
      this.input.off(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this);
      this.input.off(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onPointerUp, this);
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
      joystickState.vector = { x: 0, y: 0 };
    });
  }

  /** Dónde acaba el contador de monedas (px de pantalla). */
  coinsRight(): number {
    return this.coins.container.getBounds().right;
  }

  /** Lo que ocupa el contador de monedas en pantalla. */
  coinBox(): { x: number; y: number; width: number; height: number } {
    return this.coins.container.getBounds();
  }

  /** Lo que tapa el mapa: el contador, el engranaje y cada botón redondo con su círculo. */
  covers(): (Phaser.Geom.Rectangle | Disc)[] {
    const boxes = [this.coins.container, this.gear].filter((b) => b.visible).map((b) => b.getBounds());
    const discs = [this.shopButton, this.planButton, this.clinicButton, this.dismountButton, this.shopEdge]
      .filter((b) => b.visible)
      .map((b) => ({ x: b.x, y: b.y, r: (b.list[0] as Phaser.GameObjects.Image).displayWidth / 2 }));
    return [...boxes, ...discs];
  }

  coinsLabel(): string {
    return this.coins.label();
  }

  gearScreenPos(): { x: number; y: number } {
    return { x: this.gear.x, y: this.gear.y };
  }

  gearVisible(): boolean {
    return this.gear.visible;
  }

  update(): void {
    // Red de seguridad: si el dedo ya no está apretado y no llegó ningún aviso (se soltó encima de otra
    // ventana, o el juego pasó a segundo plano), el joystick se suelta. Si no, la cuidadora seguía andando sola.
    if (this.stickPointerId !== null) {
      const finger = this.input.manager.pointers.find((p) => p.id === this.stickPointerId);
      if (!finger || !finger.isDown) this.onPointerUp({ id: this.stickPointerId } as Phaser.Input.Pointer);
    }
    const active = this.activeKeys();
    if (this.stickFrom && stickLetsGo(this.stickFrom, walkScene(active))) this.releaseStick();
    const inZoo = gearVisible(active);
    this.gear.setVisible(inZoo);
    this.shopButton.setVisible(inZoo);
    this.clinicButton.setVisible(clinicButtonVisible(active, getSession().clinicVisits));
    this.planButton.setVisible(planButtonVisible(active));
    if (this.planPulse && getSession().plan.opened) {
      this.planPulse.remove();
      this.planPulse = null;
      this.planButton.setY(HUD_PLAN.y);
    }
    const ride = this.scene.get<WorldScene>('World').riding();
    this.dismountButton.setVisible(dismountButtonVisible(active, ride !== null && !ride.returning));
    // A la derecha del del mapa (que va a la derecha del de la tienda): debajo de la clínica, en pantalla baja, pisaba el engranaje.
    this.dismountButton.setPosition(HUD_PLAN.x + 72, HUD_PLAN.y);
    this.updateShopEdge(inZoo);
  }

  /** Toque en el botón de la tienda. */
  tapShop(): void {
    if (!this.shopButton.visible || !this.scene.isActive('World')) return;
    sfx.play('tap');
    const mode = this.scene.get<WorldScene>('World').guideToShop();
    if (mode) bus.emit('shop-guide', { mode });
  }

  /** Toque en el botón de la clínica: la cuidadora va andando sola hasta su puerta (y al pisarla, entra). */
  tapClinic(): void {
    if (!this.clinicButton.visible || !this.scene.isActive('World')) return;
    sfx.play('tap');
    if (this.scene.get<WorldScene>('World').walkToClinic()) bus.emit('clinic-guide', { mode: 'andando' });
  }

  /** Toque en el botón del mapa: se abre el mapa del zoo encima del mundo. */
  tapPlan(): void {
    if (!this.planButton.visible || !this.scene.isActive('World')) return;
    sfx.play('tap');
    this.scene.get<WorldScene>('World').openPlan();
  }

  planButtonPos(): { x: number; y: number } | null {
    return this.planButton.visible ? { x: this.planButton.x, y: this.planButton.y } : null;
  }

  planButtonPulsing(): boolean {
    return this.planPulse !== null;
  }

  /** Toque en la silla: el caballo vuelve al establo y ella se baja. */
  tapDismount(): void {
    if (!this.dismountButton.visible || !this.scene.isActive('World')) return;
    sfx.play('tap');
    this.scene.get<WorldScene>('World').dismount('boton');
  }

  dismountButtonPos(): { x: number; y: number } | null {
    return this.dismountButton.visible ? { x: this.dismountButton.x, y: this.dismountButton.y } : null;
  }

  /** Mientras hay huellas (o el tutorial lleva a la tienda) y la puerta no se ve, el bocadillo la señala desde el borde. */
  private updateShopEdge(inZoo: boolean): void {
    this.shopEdge.setVisible(false);
    if (!inZoo) return;
    const world = this.scene.get<WorldScene>('World');
    const tutorial = this.scene.isActive('Tutorial') ? this.scene.get<TutorialScene>('Tutorial') : null;
    if (!world.shopTrailActive() && tutorial?.currentStep() !== 'shop') return;
    const door = world.shopDoorScreenPos();
    const edge = door ? edgeHint(door, this.scale.width, this.scale.height, EDGE_MARGIN) : null;
    if (!edge) return;
    const hint = dodgeHudCorner(edge, this.scale.height);
    setBubbleTail(this.shopEdge, hint.side);
    this.shopEdge.setPosition(hint.x, hint.y).setVisible(true);
  }

  /** ¿El toque cae en un botón del HUD? Entonces el mapa no lo toma como «ve ahí». */
  coversPoint(x: number, y: number): boolean {
    return [this.shopButton, this.clinicButton, this.planButton, this.dismountButton, this.gear, this.shopEdge].some((b) => b.visible && b.getBounds().contains(x, y));
  }

  shopButtonPos(): { x: number; y: number } {
    return { x: this.shopButton.x, y: this.shopButton.y };
  }

  shopButtonVisible(): boolean {
    return this.shopButton.visible;
  }

  clinicButtonPos(): { x: number; y: number } | null {
    return this.clinicButton.visible ? { x: this.clinicButton.x, y: this.clinicButton.y } : null;
  }

  shopEdgePos(): { x: number; y: number } | null {
    return this.shopEdge.visible ? { x: this.shopEdge.x, y: this.shopEdge.y } : null;
  }

  shopEdgeVisible(): boolean {
    return this.shopEdge.visible;
  }

  private renderCoins(coins: number, pop = false): void {
    this.coins.set(coins, pop);
  }

  private showToast(text: string, icon?: 'shop', place?: 'right', ms = TOAST_MS, avoid: readonly Rect[] = []): void {
    this.tweens.killTweensOf(this.toast);
    this.toastText.setText(text);
    if (this.toastPlate) this.fitToastText();
    // La tiendita va detrás del texto (a la izquierda en árabe, que se lee al revés), y el conjunto centrado.
    const dir = isRtl(getLanguage()) ? -1 : 1;
    const iconWidth = icon ? this.toastIcon.displayWidth + TOAST_ICON_GAP : 0;
    this.toastText.setX((-dir * iconWidth) / 2);
    this.toastIcon.setVisible(!!icon).setX(dir * (this.toastText.width / 2 + TOAST_ICON_GAP + this.toastIcon.displayWidth / 2 - iconWidth / 2));
    // A la derecha (aviso de página nueva en la tienda): borde derecho a 16 px del borde, sin pasar de la mitad.
    let half = (this.toastText.width + iconWidth) / 2;
    let tall = this.toastText.height;
    if (this.toastPlate) {
      half = Math.ceil((half + 18) / 8) * 8;
      tall = Math.max(tall, icon ? this.toastIcon.displayHeight : 0) + 14;
      this.toastPlate.setTexture(plaqueTexture(this, half * 2, tall));
      this.toastPlate.setOrigin(0.5, tall / 2 / this.toastPlate.height);
    }
    const x = place === 'right' ? Math.max(this.scale.width / 2 + 1, this.scale.width - TOAST_EDGE - half) : this.scale.width / 2;
    const y = place === 'right' ? TOAST_RIGHT_Y : 90;
    // Si aun así pisa el botón de comprar o el globo del tendero (pantallas bajas), se aparta de ellos.
    const at = place === 'right'
      ? placeClearAll({ x, y, w: half * 2, h: tall }, avoid, { width: this.scale.width, height: this.scale.height, minY: TOAST_RIGHT_Y - 32 }, 6)
      : this.toastPlate
        ? toastPlace({ w: half * 2, h: tall }, { width: this.scale.width, height: this.scale.height }, this.keeperRect(), this.hudRects())
        : { x, y };
    this.toast.setPosition(at.x, at.y).setVisible(true).setAlpha(1).setScale(0.6);
    this.tweens.add({ targets: this.toast, scale: 1, duration: 200, ease: 'Back.easeOut' });
    this.tweens.add({
      targets: this.toast,
      alpha: 0,
      delay: ms,
      duration: 400,
      onComplete: () => this.toast.setVisible(false),
    });
  }

  /** Como mucho dos líneas: si no cabe, la letra se encoge hasta 16 px. */
  private fitToastText(): void {
    const room = Math.min(420, this.scale.width * 0.5);
    for (let size = 24; size >= 16; size -= 2) {
      this.toastText.setStyle({ ...textStyle(size), align: 'center', wordWrap: wrapStyle(room) }).setLineSpacing(-size * 0.3);
      if (this.toastText.getWrappedText().length <= 2) return;
    }
  }

  private keeperRect(): Rect | null {
    return this.scene.isActive('World') ? this.scene.get<WorldScene>('World').keeperOnScreen() : null;
  }

  /** Lo que ocupan el contador y los botones de arriba. */
  private hudRects(): Rect[] {
    return [this.coins.container, this.shopButton, this.planButton, this.clinicButton, this.dismountButton]
      .filter((b) => b.visible)
      .map((b) => b.getBounds())
      .map((b) => ({ x: b.centerX, y: b.centerY, w: b.width, h: b.height }));
  }

  /** Caja del aviso de arriba en pantalla (centro y tamaño), para las pruebas. Null si no se ve. */
  toastRect(): { x: number; y: number; w: number; h: number } | null {
    if (!this.toast.visible) return null;
    // Solo lo que se ve: el texto y, si toca, la tiendita (la oculta no cuenta).
    const parts = [this.toastText.getBounds(), ...(this.toastIcon.visible ? [this.toastIcon.getBounds()] : []), ...(this.toastPlate ? [this.toastPlate.getBounds()] : [])];
    const left = Math.min(...parts.map((b) => b.left));
    const right = Math.max(...parts.map((b) => b.right));
    const top = Math.min(...parts.map((b) => b.top));
    const bottom = Math.max(...parts.map((b) => b.bottom));
    return { x: (left + right) / 2, y: (top + bottom) / 2, w: right - left, h: bottom - top };
  }

  /** El aviso de arriba, para las pruebas: texto y si lleva la tiendita. Null si no se ve. */
  toastShown(): { text: string; shopIcon: boolean } | null {
    return this.toast.visible ? { text: this.toastText.text, shopIcon: this.toastIcon.visible } : null;
  }

  openSettings(): void {
    if (this.scene.isActive('Settings')) return;
    sfx.play('tap');
    const pausedWorld = this.scene.isActive('World');
    if (pausedWorld) this.scene.pause('World');
    this.scene.launch('Settings', { pausedWorld });
  }

  private layout(): void {
    this.gear.setPosition(16 + 28, this.scale.height - 16 - 28);
    this.toast.setX(this.scale.width / 2);
  }

  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    if (!getSession().settings.joystick || this.stickPointerId !== null) return;
    // Con Feed o Settings abiertas el mundo está pausado; en la tienda, el acuario y la clínica la cuidadora también anda.
    const where = walkScene(this.activeKeys());
    if (!where) return;
    const point = { x: pointer.x, y: pointer.y };
    if (this.coversPoint(point.x, point.y)) return; // un botón no arranca el joystick
    if (!inJoystickZone(point, this.scale.width, this.scale.height)) return;
    this.stickPointerId = pointer.id;
    this.stickFrom = where;
    this.stickOrigin = point;
    joystickState.pushed = false;
    this.stickBase.setPosition(point.x, point.y).setVisible(true);
    this.stickKnob.setPosition(point.x, point.y).setVisible(true);
  }

  private onPointerMove(pointer: Phaser.Input.Pointer): void {
    if (pointer.id !== this.stickPointerId || !this.stickOrigin) return;
    const current = { x: pointer.x, y: pointer.y };
    joystickState.vector = joystickVector(this.stickOrigin, current);
    if (joystickState.vector.x !== 0 || joystickState.vector.y !== 0) joystickState.pushed = true;
    const offset = knobOffset(this.stickOrigin, current);
    this.stickKnob.setPosition(this.stickOrigin.x + offset.x, this.stickOrigin.y + offset.y);
  }

  private onPointerUp(pointer: Phaser.Input.Pointer): void {
    if (pointer.id === this.stickPointerId) this.releaseStick();
  }

  private activeKeys(): string[] {
    return this.scene.manager.getScenes(true).map((scene) => scene.scene.key);
  }

  private releaseStick(): void {
    this.stickPointerId = null;
    this.stickFrom = null;
    this.stickOrigin = null;
    joystickState.vector = { x: 0, y: 0 };
    this.stickBase.setVisible(false);
    this.stickKnob.setVisible(false);
  }
}
