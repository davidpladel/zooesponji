import * as Phaser from 'phaser';
import { getArt, idleFrame } from '../art/art';
import { shopSights } from '../core/shopSights';
import { pedestalFor } from '../core/interiorLayout';
import { inJoystickZone } from '../core/joystick';
import { tileCenter, type Vec } from '../core/movement';
import { isWalkable, type WalkGrid } from '../core/pathfinding';
import { bookPageAfterPurchase, bookStartPage, newlyUnlockedPages, showBookNotice, unreadPageIds } from '../core/book';
import { onPedestal, roomStock, shopEntries, shopStock, type ShopEntry, type Stock } from '../core/shopEntries';
import { addClinicCross } from '../ui/clinicCross';
import { greetingLine, shopkeeperLine } from '../core/shopLine';
import { isTankSpecies, type AnimalId } from '../data/animals';
import type { PenId } from '../data/pens';
import { approachPoint, hintTarget, onDoorMat, pickShopSpot, productInReach, shopWalkGrid } from '../core/shopWalk';
import { shopSpots } from '../core/roomSpots';
import type { TiledMap } from '../core/tiledmap';
import { MAPS } from '../config';
import { t, type StringKey } from '../data/strings';
import type { Rect } from '../core/bubbleLayout';
import type { HudScene } from './HudScene';
import { getAds } from '../systems/ads';
import { sfx } from '../systems/audio';
import { getCommunity } from '../systems/community';
import { bus } from '../systems/events';
import { joystickState } from '../systems/joystickState';
import { getSession } from '../systems/session';
import { animalPortrait } from '../world/Actors';
import { ShopHint } from '../world/ShopHint';
import { ShopInterior } from '../world/ShopInterior';
import { awaitRoom, roomPlan } from '../world/roomArt';
import { ShopWalls } from '../world/ShopWalls';
import { onlyNew, standImage } from '../world/standIn';
import { ShopKeeperWalker } from '../world/ShopKeeperWalker';
import { ShopPet } from '../world/ShopPet';
import { Shopkeeper } from '../world/Shopkeeper';
import { look3d } from '../data/looks3d';
import { hasPortraits, holdPortraits, smallPortrait } from '../ui/bookArt';
import { cosa, spinCoin, type Cosa } from '../ui/cosas';
import { newLook } from '../ui/look';
import { textStyle } from '../ui/theme';
import { addUiText } from '../ui/text';
import { boughtPens } from '../core/newPens';
import { addCloseBadge, addPillButton, restartOnResize } from '../ui/widgets';
import type { AdOfferSceneData } from './AdOfferScene';
import { addPawCount } from '../ui/paw';
import { pawRoom } from '../core/pawCount';
import { getLanguage, isRtl } from '../systems/language';
import { trackOwnTouches } from '../ui/ownTouch';

/** Si el dedo se desplaza más que esto entre pulsar y soltar, no es un toque. */
const TAP_MAX_DISTANCE = 12;
/** El panel del anuncio salta medio segundo después de entrar. */
const AD_OFFER_MS = 500;
/** Pista: a los 6 s quieto sale el rastro de huellas, y luego cada 8 s. */
const HINT_FIRST_MS = 6000;
const HINT_REPEAT_MS = 8000;
/** A esta distancia (px de interior) de la estantería, el libro secreto salta fuera. */
const BOOK_REACH = 28;
/** Dónde se para la cuidadora para mirar la estantería. */
const BOOK_APPROACH = (shelf: Vec): Vec => ({ x: shelf.x, y: shelf.y + 12 });

/** Con el aspecto nuevo: la sala lisa, si no llegan los dibujos, y lo que mide el tendero (px de la sala). */
const PLAIN = { wall: 0xf8ebcd, skirting: 0xe2b981, floor: 0xd9a96c } as const;
const SHOPKEEPER_SKIN = { prefix: 'tendero-', height: 46 } as const;
/**
 * Lado del cuadro del retrato de un animal en su peana (px de la sala). Con la sala en 3D, cada uno a su tamaño, como en la muestra que
 * aprobó David: los grandes asoman por encima y los pequeños dejan ver el resto.
 */
const PORTRAIT = 42;
const PORTRAIT_3D: Partial<Record<AnimalId, number>> = { 'elefante-africano': 52, 'elefante-asiatico': 52, jirafa: 66, caballo: 42, delfin: 38 };
const PORTRAIT_3D_REST = 32;
const LUNA_3D = 38;
/** En la sala en 3D: el centro del cartel del precio, desde la base de la peana, y su zona de tocar (px de la sala). Las de detrás y las de delante no se pisan. */
const PRICE_3D = 16.5;
const FACE_3D = 23;
const TOUCH_3D = { w: 51, top: -28, bottom: 21.5 } as const;

type WasdKeys = Record<'W' | 'A' | 'S' | 'D', Phaser.Input.Keyboard.Key>;

/** Al girar el móvil la escena se vuelve a montar: la cuidadora sigue donde estaba y no se repite la entrada. */
export interface ShopSceneData {
  keeper?: Vec;
  /** Lo que había en las peanas (no cambia mientras se está dentro). */
  stock?: Stock;
  /** Recintos de lo comprado en esta visita. */
  bought?: PenId[];
}

interface Product {
  entry: ShopEntry;
  /** Base de la peana (px de interior). */
  base: Vec;
  /** Zona táctil (pantalla). */
  hit: Vec;
  /** Donde pisa el animal, en pantalla. */
  foot: Vec;
  /** El animal de la peana (o la cruz de la clínica). */
  animal: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image | Phaser.GameObjects.Text | Phaser.GameObjects.Container;
  parts: Phaser.GameObjects.GameObject[];
}

/** Lo que se espera, como mucho, a que se guarde una compra para salir (ms). */
const LEAVE_WAIT_MS = 1000;

/** La tienda por dentro: la cuidadora entra andando, se acerca a un animal y lo compra con el bocadillo. */
export class ShopScene extends Phaser.Scene {
  /** ¿El dedo bajó aquí, y no en una ventana que se acaba de cerrar? */
  private ownTouch!: (pointer: Phaser.Input.Pointer) => boolean;
  private readonly products = new Map<string, Product>();
  private pedestals: Phaser.GameObjects.GameObject[] = [];
  /** Las huellitas de cada peana (para pruebas). */
  private readonly paws = new Map<string, Phaser.GameObjects.Container>();
  private interior!: ShopInterior;
  private shopkeeper!: Shopkeeper;
  private keeper!: ShopKeeperWalker;
  private hint!: ShopHint;
  private backdrop!: Phaser.GameObjects.Rectangle;
  private baseGrid!: WalkGrid;
  private grid!: WalkGrid;
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd?: WasdKeys;
  private buyBubble: Phaser.GameObjects.Container | null = null;
  private buyRect: Rect | null = null;
  private activeId: string | null = null;
  private restored: Vec | null = null;
  private entering = false;
  /** Con lo que ha saludado el tendero en esta visita. */
  private greeting = '';
  /** La salida por el felpudo solo vale después de haberse apartado de él. */
  private armed = false;
  private idleMs = 0;
  private nextHintMs = HINT_FIRST_MS;
  private busy = false;
  /** La última compra, mientras se guarda. */
  private buying: Promise<unknown> = Promise.resolve();
  private closing = false;
  private closeBadge: Phaser.GameObjects.Container | null = null;
  /** Se ha pedido abrir el panel del anuncio y la tienda aún no ha quedado en pausa. */
  private adRequested = false;
  private book: Cosa | null = null;
  /** Pósters y peluches de la tienda en 3D. */
  private walls: ShopWalls | null = null;
  private bookOut = false;
  /** El libro está a la vista, parpadeando (desde la 3.ª visita hasta que se abra). */
  private notice = false;
  /** Luna, si se ha comprado: curiosea por la tienda a su aire. */
  private pet: ShopPet | null = null;

  constructor() {
    super('Shop');
  }

  /** Lo que hay en las peanas en esta visita: se decide al entrar. */
  private stock: Stock = [];
  /** La base de cada peana, también las vacías. */
  private bases: Vec[] = [];
  /** Recintos con algo comprado en esta visita: al salir, parpadean en el mapa. */
  private bought: PenId[] = [];

  init(data?: ShopSceneData): void {
    this.products.clear();
    this.pedestals = [];
    this.bases = [];
    this.buyBubble = null;
    this.activeId = null;
    this.restored = data?.keeper ?? null;
    this.stock = data?.stock ?? (roomPlan('tienda') ? roomStock : shopStock)(getSession().state);
    this.bought = data?.bought ?? [];
    this.entering = false;
    this.armed = false;
    this.idleMs = 0;
    this.nextHintMs = HINT_FIRST_MS;
    this.buying = Promise.resolve();
    this.busy = false;
    this.closing = false;
    this.book = null;
    this.bookOut = false;
    this.notice = false;
    this.pet = null;
    this.walls = null;
  }

  /** Hasta que no estén sus dibujos no se abre la puerta: se sigue viendo el parque. */
  preload(): void {
    if (!newLook()) return;
    const had = hasPortraits(this);
    const portraits = holdPortraits(this);
    awaitRoom(this, 'tienda', had ? [] : [portraits]);
  }

  create(): void {
    this.ownTouch = trackOwnTouches(this);
    const { width, height } = this.scale;
    this.backdrop = this.add.rectangle(0, 0, width, height, 0x1b120c).setOrigin(0).setDepth(-2000).setInteractive();
    const cached = this.cache.tilemap.get(MAPS.shop) as { data?: TiledMap } | undefined;
    const map = cached?.data ?? null;
    this.interior = new ShopInterior(this, map, { sala: { name: 'tienda', plain: PLAIN, open: shopSights(getSession().state).open } });
    const { room } = this.interior;
    const spots = room?.art ? shopSpots(room.plan) : null;
    if (room && spots) this.walls = new ShopWalls(this, room, spots, getSession().state);
    this.baseGrid = this.interior.grid;
    this.shopkeeper = new Shopkeeper(this, this.interior, { skin: SHOPKEEPER_SKIN }, () => this.aroundKeeper());
    this.hint = new ShopHint(this, this.interior.layout.scale);

    this.renderProducts();
    // Si se giró el móvil a mitad de la entrada (o el sitio ya no se pisa), sigue delante de la alfombra.
    const restored = this.restored && isWalkable(this.grid, Math.floor(this.restored.x / 16), Math.floor(this.restored.y / 16)) ? this.restored : this.interior.entry;
    const start = this.restored ? restored : tileCenter(this.interior.spots.doorTile, 16);
    this.keeper = new ShopKeeperWalker(this, this.interior, this.grid, start);
    this.armed = !onDoorMat(start, this.interior.spots.door);
    if (getSession().state.luna) this.spawnPet(this.restored ? 'anywhere' : 'door');

    // De vez en cuando a algún animal se le escapa un corazón.
    this.time.addEvent({ delay: 1800, loop: true, callback: () => this.floatHeart() });
    this.interior.doorMat(() => this.onDoorTap());
    // Al girar el móvil la escena se vuelve a montar: esa no es otra visita.
    if (!this.restored) void getSession().countShopVisit();
    this.addBook();
    // Con el panel del anuncio encima se esconde: que el niño vea una sola X, la del panel.
    this.closeBadge = addCloseBadge(this, width - 16 - 32, 16 + 32, () => this.close(), 56).setDepth(4000);
    this.adRequested = false;
    const resumed = (): void => {
      this.adRequested = false;
      this.syncCloseBadge();
      // Recién leído por primera vez antes de la 3.ª visita: desde ya, siempre a la vista.
      if (!this.notice && getSession().book.opened) this.startNoticeOnShelf();
    };
    // Con la tienda en pausa debajo de otra ventana (el libro, el anuncio), su X no se ve: una sola X, la de arriba.
    const paused = (): void => {
      this.closeBadge?.setVisible(false);
    };
    this.events.on(Phaser.Scenes.Events.RESUME, resumed);
    this.events.on(Phaser.Scenes.Events.PAUSE, paused);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off(Phaser.Scenes.Events.RESUME, resumed);
      this.events.off(Phaser.Scenes.Events.PAUSE, paused);
    });
    this.syncCloseBadge();

    const keyboard = this.input.keyboard;
    if (keyboard) {
      this.cursors = keyboard.createCursorKeys();
      this.wasd = keyboard.addKeys('W,A,S,D') as WasdKeys;
      keyboard.on('keydown-ESC', this.close, this);
      keyboard.on('keydown', this.endEntry, this);
    }
    this.input.on(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this);
    restartOnResize(this, () => ({ keeper: this.entering ? this.interior.entry : this.keeper.feet, stock: this.stock, bought: this.bought }) satisfies ShopSceneData);
    // Solo al entrar de verdad: al volver a montarse por un giro no se repite.
    if (!this.restored) this.time.delayedCall(AD_OFFER_MS, () => this.offerAd());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.off('keydown-ESC', this.close, this);
      this.input.keyboard?.off('keydown', this.endEntry, this);
      this.input.off(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this);
    });
    if (!this.restored) this.enter();
  }

  update(_time: number, delta: number): void {
    this.syncCloseBadge();
    if (this.closing) return;
    const direction = this.inputDirection();
    if (direction.x !== 0 || direction.y !== 0) this.endEntry();
    const moved = this.keeper.update(delta, direction);
    if (this.entering && !this.keeper.hasRoute) {
      // Ya ha entrado: se vuelve hacia nosotros, como diciendo "¡aquí estoy!".
      this.entering = false;
      this.keeper.face('down');
    }

    this.pet?.update(delta, this.petInterests());
    const feet = this.keeper.feet;
    this.shopkeeper.lookAt(this.keeper.screen.x);
    this.updateReach(feet);
    this.updateBook(feet);

    if (!onDoorMat(feet, this.interior.spots.door)) this.armed = true;
    else if (this.armed && !this.entering) {
      this.close();
      return;
    }
    this.updateHint(moved, delta);
  }

  /** Entrada: fundido, campanita, la cuidadora da unos pasos y el tendero saluda. Se puede cortar. */
  private enter(): void {
    this.cameras.main.fadeIn(300, 0, 0, 0);
    sfx.play('campanita');
    // Entra desde la calle: aparece bajo la puerta, cruza el felpudo y se para delante de la alfombra.
    const door = tileCenter(this.interior.spots.doorTile, 16);
    this.keeper.walkIn({ x: door.x, y: door.y + 22 }, [door, this.interior.entry]);
    this.entering = true;
    this.shopkeeper.hop();
    this.shopkeeper.wave();
    this.greeting = t(greetingLine(shopEntries(getSession().state, this.stock)));
    this.shopkeeper.say(this.greeting, 2640);
    // La primera vez, el tendero cuenta el secreto del libro (después del saludo). Otra visita, el tablón (solo si aún no ha votado).
    const community = getCommunity();
    const hint = !getSession().book.hinted
      ? { text: t('shop.bookHint'), mark: () => void getSession().markBookHinted() }
      : community?.status && !community.memory.hinted && community.phase() === 'open'
        ? { text: t('shop.boardHint'), mark: () => community.markHinted() }
        : null;
    if (hint) {
      this.time.delayedCall(2900, () => {
        // Si ya está hablando de un animal, no le pisa: lo contará otra vez que entre.
        if (this.closing || this.activeId || this.busy) return;
        this.shopkeeper.say(hint.text, 3200);
        hint.mark();
      });
    }
  }

  // --- Libro secreto ---

  /**
   * Como los secretos de otros juegos: la estantería solo destella de vez en cuando. Al acercarse
   * la cuidadora, el libro salta fuera; tocarlo lo abre. Tocar la estantería lleva hasta ella.
   */
  private addBook(): void {
    const spot = this.interior.bookShelf;
    if (!spot) return;
    const s = this.interior.layout.scale;
    const shelf = this.interior.screen({ x: spot.x, y: spot.y - 16 });
    const size = Math.round(Math.max(22, 11 * s));
    this.book = cosa(this, 'libro_secreto', shelf.x, shelf.y, size, { res: 1 });
    if (this.book instanceof Phaser.GameObjects.Text) this.book.setPadding(6, 6);
    this.book
      .setDepth(2000)
      .setVisible(false)
      .setInteractive({ useHandCursor: true });
    this.book.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (this.isTap(pointer)) this.openBook();
    });
    const zone = this.add.zone(shelf.x, shelf.y, 32 * s, 32 * s).setDepth(1900).setInteractive({ useHandCursor: true });
    zone.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (!this.isTap(pointer)) return;
      this.endEntry();
      if (this.bookOut || this.notice) this.openBook();
      else this.keeper.goTo(BOOK_APPROACH(spot));
    });
    this.time.addEvent({ delay: 1100, loop: true, callback: () => this.twinkle(spot) });
    const session = getSession();
    if (showBookNotice(session.shop.visits, session.book.opened)) this.startNotice(shelf);
  }

  /** Mucha gente no encuentra el libro: a partir de la 3.ª visita está encima de la estantería, parpadeando. */
  private startNotice(at: Vec): void {
    if (!this.book) return;
    this.notice = true;
    this.showGap(true);
    this.book.setVisible(true).setPosition(at.x, at.y).setAlpha(1).setScale(1);
    this.tweens.add({ targets: this.book, alpha: 0.35, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    this.tweens.add({ targets: this.book, scale: 1.15, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  }

  /** Con el libro fuera, en su estantería se ve el hueco. */
  private showGap(out: boolean): void {
    this.interior.room?.swap('estanteria_libro', out ? 'estanteria_hueco' : 'estanteria_libro');
  }

  /** Para pruebas: lo que se ve en la tienda en 3D, o null con la de siempre o la lisa. */
  roomSeen(): (ReturnType<ShopWalls['seen']> & { bookGap: boolean; moving: boolean; pieces: string[] }) | null {
    const { room } = this.interior;
    return room && this.walls ? { ...this.walls.seen(), bookGap: room.shows('estanteria_libro') === 'estanteria_hueco', moving: room.moving, pieces: room.pieces() } : null;
  }

  /** Lo mismo que `startNotice`, en el sitio del libro encima de la estantería. */
  private startNoticeOnShelf(): void {
    const spot = this.interior.bookShelf;
    if (!spot || !this.book) return;
    this.tweens.killTweensOf(this.book);
    this.bookOut = false;
    this.startNotice(this.interior.screen({ x: spot.x, y: spot.y - 16 }));
  }

  /** Destello suave en la estantería; más a menudo si hay páginas sin leer. */
  private twinkle(spot: Vec): void {
    if (this.bookOut || this.notice) return;
    const session = getSession();
    const unread = unreadPageIds(session.state, session.book.seen).length > 0;
    if (Math.random() > (unread ? 0.8 : 0.35)) return;
    const s = this.interior.layout.scale;
    const at = this.interior.screen({ x: spot.x + Phaser.Math.Between(-12, 12), y: spot.y - Phaser.Math.Between(10, 28) });
    const star = cosa(this, 'brillo', at.x, at.y, Math.round(5 * s), { res: 1 }).setDepth(1950).setScale(0).setAlpha(0.9);
    this.tweens.add({ targets: star, scale: 1, angle: 90, duration: 350, yoyo: true, ease: 'Sine.InOut', onComplete: () => star.destroy() });
  }

  /** Con la cuidadora cerca, el libro salta fuera de la estantería; al alejarse, vuelve a su sitio. */
  private updateBook(feet: Vec): void {
    const spot = this.interior.bookShelf;
    if (!spot || !this.book || this.notice) return;
    const near = Math.hypot(feet.x - spot.x, feet.y - (spot.y + 12)) < BOOK_REACH;
    if (near === this.bookOut) return;
    this.bookOut = near;
    const s = this.interior.layout.scale;
    const home = this.interior.screen({ x: spot.x, y: spot.y - 16 });
    this.tweens.killTweensOf(this.book);
    if (near) {
      sfx.play('tap');
      this.showGap(true);
      this.book.setVisible(true).setPosition(home.x, home.y).setScale(0.3).setAngle(0);
      this.tweens.add({ targets: this.book, y: home.y - 14 * s, scale: 1.2, angle: -10, duration: 320, ease: 'Back.Out' });
      this.tweens.add({ targets: this.book, y: home.y - 17 * s, duration: 500, yoyo: true, repeat: -1, delay: 320, ease: 'Sine.InOut' });
    } else {
      this.tweens.add({ targets: this.book, y: home.y, scale: 0.3, duration: 200, onComplete: () => {
        this.book?.setVisible(false);
        this.showGap(false);
      } });
    }
  }

  openBook(): void {
    if (this.closing || this.scene.isActive('Book')) return;
    sfx.play('tap');
    this.hint.hide();
    bus.emit('book-opened', { pageId: bookStartPage(getSession().book) ?? 'cover' });
    this.scene.launch('Book');
  }

  /** Dónde tocar para el libro: el libro si ha salido, si no la estantería. */
  bookScreenPos(): Vec | null {
    if (!this.book) return null;
    if (this.bookOut || this.notice) return { x: this.book.x, y: this.book.y };
    const spot = this.interior.bookShelf!;
    return this.interior.screen({ x: spot.x, y: spot.y - 16 });
  }

  bookIsOut(): boolean {
    return this.bookOut;
  }

  /** Para pruebas: el libro está a la vista parpadeando. */
  bookNotice(): boolean {
    return this.notice;
  }

  /** Cualquier toque, tecla o joystick corta el paseo de entrada (y el saludo) y da el control. */
  private endEntry(): void {
    if (!this.entering) return;
    this.entering = false;
    this.keeper.stopRoute();
    if (this.shopkeeper.message === this.greeting) this.shopkeeper.hideBubble();
  }

  /** Si toca y hay anuncio listo, se ofrece: la tienda queda en pausa debajo del panel. */
  /** La X de la tienda solo se ve sin panel de anuncio: en pausa debajo de él, o recién montada por un giro. */
  private syncCloseBadge(): void {
    this.closeBadge?.setVisible(!this.adRequested && !(getAds()?.panelOpen ?? false) && !this.scene.isPaused());
  }

  /** Para pruebas: si se ve la X de la tienda. */
  closeVisible(): boolean {
    return this.closeBadge?.visible ?? false;
  }

  private offerAd(): void {
    if (this.closing || !this.scene.isActive() || this.scene.isActive('Book')) return;
    if (!getAds()?.canOffer('tienda')) return;
    const data: AdOfferSceneData = { slot: 'tienda', resume: 'Shop' };
    this.adRequested = true;
    this.syncCloseBadge();
    this.scene.pause();
    this.scene.launch('AdOffer', data);
  }

  close(): void {
    if (!this.scene.isActive() || this.closing) return;
    this.closing = true;
    bus.emit('shop-closed', {});
    this.hint.hide();
    this.cameras.main.fadeOut(180, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      // Si aún se está guardando una compra, se la espera (un segundo como mucho): el mapa señala lo comprado.
      const leave = (): void => {
        this.scene.stop();
        this.scene.resume('World', { from: 'shop', bought: this.bought });
      };
      const enough = new Promise<void>((resolve) => void this.time.delayedCall(LEAVE_WAIT_MS, resolve));
      void Promise.race([this.buying, enough]).then(leave, leave);
    });
  }

  // --- Luna ---

  /** `door`: entra detrás de la cuidadora; `anywhere`: en un sitio libre (al girar el móvil); o en un punto. */
  private spawnPet(start: 'door' | 'anywhere' | Vec): void {
    if (this.pet) return;
    const door = tileCenter(this.interior.spots.doorTile, 16);
    const at = start === 'door' ? { x: door.x, y: door.y + 22 } : start === 'anywhere' ? (pickShopSpot(this.grid, [], Math.random) ?? door) : start;
    this.pet = new ShopPet(this, this.interior, this.grid, at);
    if (start === 'door') this.pet.walkIn(at, [door, { x: this.interior.entry.x - 24, y: this.interior.entry.y }]);
  }

  /** Lo que le llama la atención a Luna: los animales de las peanas, la estantería y el tendero. */
  private petInterests(): Vec[] {
    const spots: Vec[] = [...this.products.values()].map((p) => p.base);
    if (this.interior.bookShelf) spots.push({ x: this.interior.bookShelf.x, y: this.interior.bookShelf.y + 12 });
    spots.push(this.interior.spots.shopkeeper);
    return spots;
  }

  // --- API para pruebas ---

  /** Dónde está Luna en la tienda (px del interior), o null si no está. */
  /** Lo que el globo del tendero no tapa en la sala en 3D: los animales y la ✕. En la de siempre, va donde iba. */
  private aroundKeeper(): { clear: Rect[]; coinRight: number } {
    const hud = this.scene.get('Hud') as HudScene;
    const coinRight = hud.scene.isActive() ? hud.coinsRight() : 0;
    if (this.interior.stands.length === 0) return { clear: [], coinRight };
    const { width } = this.scale;
    return { clear: [...this.animalBoxes(), { x: width - 48, y: 48, w: 64, h: 64 }], coinRight };
  }

  /** Lo que ocupa cada animal en pantalla, sin el aire de su cuadro. */
  animalBoxes(): Rect[] {
    return [...this.products.values()].map(({ animal, foot }) => {
      const h = animal.displayHeight * 0.92;
      return { x: foot.x, y: foot.y - h / 2, w: animal.displayWidth * 0.85, h };
    });
  }

  petPosition(): Vec | null {
    return this.pet?.feet ?? null;
  }

  /** Para pruebas: el dibujo que se ve de Luna. */
  luna3d(): string | null {
    return this.pet?.frame ?? null;
  }

  cardScreenPos(itemId: string): Vec | null {
    return this.products.get(itemId)?.hit ?? null;
  }

  /** Huellitas de una peana: cuáles van rellenas, en orden, y lo que ocupan en pantalla. Null si no lleva. */
  pawsOf(itemId: string): { filled: boolean[]; rect: { x: number; y: number; width: number; height: number } } | null {
    const paws = this.paws.get(itemId);
    if (!paws) return null;
    const { x, y, width, height } = paws.getBounds();
    return { filled: (paws.list as Phaser.GameObjects.Image[]).map((p) => p.texture.key.endsWith('-llena')), rect: { x, y, width, height } };
  }

  /** Estado de un producto (para pruebas): 'buy', o null si no está en ninguna peana. */
  cardStatus(itemId: string): string | null {
    return this.products.get(itemId)?.entry.status ?? null;
  }

  /** Para pruebas: lo que hay en cada peana, por orden (null: vacía), y dónde está su base en pantalla. */
  pedestalsSeen(): { item: string | null; at: Vec }[] {
    const list = [...this.products.values()];
    return this.bases.map((base) => ({ item: list.find((p) => p.base === base)?.entry.id ?? null, at: this.interior.screen(base) }));
  }

  bubbleText(): string | null {
    return this.shopkeeper.message;
  }

  doorScreenPos(): Vec {
    const door = this.interior.screen(this.interior.spots.door);
    return { x: door.x, y: door.y - 2 * this.interior.layout.scale };
  }

  keeperScreenPos(): Vec {
    return this.keeper.screen;
  }

  buyBubbleRect(): Rect | null {
    return this.buyRect;
  }

  keeperBubbleRect(): Rect | null {
    return this.shopkeeper.bubbleRect();
  }

  /** ¿El globo del tendero va por encima del bocadillo de comprar? */
  keeperBubbleAbove(): boolean {
    return this.buyBubble === null || this.shopkeeper.bubbleDepth() > this.buyBubble.depth;
  }

  /** El tendero dice uno de sus mensajes (para las pruebas). */
  keeperSay(key: StringKey, params?: Record<string, number>): void {
    this.shopkeeper.say(t(key, params), 60_000);
  }

  buyBubblePos(): Vec | null {
    return this.buyBubble ? { x: this.buyBubble.x, y: this.buyBubble.y } : null;
  }

  /** Producto que la cuidadora tiene a mano (null si ninguno). */
  activeItem(): string | null {
    return this.activeId;
  }

  hintVisible(): boolean {
    return this.hint.visible;
  }

  // --- Entrada del jugador ---

  /** Teclado si se está usando; si no, el joystick virtual. */
  private inputDirection(): Vec {
    const c = this.cursors;
    const k = this.wasd;
    if (c && k) {
      const x = (c.right.isDown || k.D.isDown ? 1 : 0) - (c.left.isDown || k.A.isDown ? 1 : 0);
      const y = (c.down.isDown || k.S.isDown ? 1 : 0) - (c.up.isDown || k.W.isDown ? 1 : 0);
      if (x !== 0 || y !== 0) return { x, y };
    }
    return joystickState.vector;
  }

  private isTap(pointer: Phaser.Input.Pointer): boolean {
    return this.isShortTouch(pointer) && !this.onJoystick(pointer);
  }

  /**
   * Un toque en una peana o en su botón de comprar cuenta también en la zona del joystick: en pantalla baja, caen
   * dentro. Si ese dedo la ha llevado andando, no: al soltarlo sobre la peana, ella volvería sola.
   */
  private isProductTap(pointer: Phaser.Input.Pointer): boolean {
    return this.isShortTouch(pointer) && !(this.onJoystick(pointer) && joystickState.pushed);
  }

  private isShortTouch(pointer: Phaser.Input.Pointer): boolean {
    return pointer.getDistance() <= TAP_MAX_DISTANCE && this.ownTouch(pointer);
  }

  /** ¿El dedo bajó en la zona del joystick, estando encendido? */
  private onJoystick(pointer: Phaser.Input.Pointer): boolean {
    return getSession().settings.joystick && inJoystickZone({ x: pointer.downX, y: pointer.downY }, this.scale.width, this.scale.height);
  }

  /** Tocar el suelo: la cuidadora va andando hasta allí. */
  private onPointerUp(pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]): void {
    if (this.closing || !this.isTap(pointer)) return;
    this.endEntry();
    if (over.some((o) => o !== this.backdrop)) return; // peana, bocadillo, felpudo o ✖
    const { offsetX, offsetY, scale } = this.interior.layout;
    this.keeper.goTo({ x: (pointer.x - offsetX) / scale, y: (pointer.y - offsetY) / scale });
  }

  /** Tocar un animal: la cuidadora va hasta su peana (si ya está al lado, el bocadillo late). */
  private onProductTap(pointer: Phaser.Input.Pointer, id: string): void {
    if (this.closing || !this.isProductTap(pointer)) return;
    this.endEntry();
    const product = this.products.get(id);
    if (!product) return;
    if (this.activeId === id) {
      if (this.buyBubble) this.tweens.add({ targets: this.buyBubble, scale: 1.25, duration: 120, yoyo: true });
      return;
    }
    const target = approachPoint(this.grid, product.base);
    if (target) this.keeper.goTo(target);
  }

  private onDoorTap(): void {
    if (this.closing) return;
    this.endEntry();
    if (onDoorMat(this.keeper.feet, this.interior.spots.door)) this.close();
    else this.keeper.goTo(tileCenter(this.interior.spots.doorTile, 16));
  }

  // --- Peanas, alcance y compra ---

  private renderProducts(): void {
    for (const product of this.products.values()) for (const part of product.parts) part.destroy();
    this.products.clear();
    this.paws.clear();
    const entries = shopEntries(getSession().state, this.stock);
    const { stands } = this.interior;
    for (const part of this.pedestals) part.destroy();
    this.bases = entries.map((_, index) => stands[index] ?? pedestalFor(this.interior.spots, index, entries.length));
    this.pedestals = this.bases.flatMap((base) => this.interior.drawPedestal(base));
    // Una peana sin nada que vender se queda vacía: ni animal, ni cartel, ni zona de tocar.
    entries.forEach((entry, index) => {
      if (entry) this.addProduct(entry, index, stands[index]?.foot);
    });
    // En la sala en 3D las peanas no se mueven: ya cuentan.
    this.grid = stands.length > 0 ? this.baseGrid : shopWalkGrid(this.baseGrid, this.bases);
    this.keeper?.setGrid(this.grid);
    this.pet?.setGrid(this.grid);
  }

  /** `foot`: en la sala en 3D, dónde pisa el animal; en la de siempre, en la base. */
  private addProduct(entry: ShopEntry, index: number, foot?: Vec): void {
    const base = this.bases[index]!;
    const s = this.interior.layout.scale;
    const pos = this.interior.screen(foot ?? base);
    const floor = this.interior.screen(base);
    const signH = Math.round(Math.max(26, 11 * s));
    /** El centro del cartel del precio y donde acaba. */
    const signY = foot ? floor.y + PRICE_3D * s : pos.y + 12 * s + signH / 2;
    const signEnd = Math.round(signY + signH / 2);
    const parts: Phaser.GameObjects.GameObject[] = [];
    const affordable = getSession().state.coins >= entry.cost;

    const animal = this.productPicture(entry, pos, s).setDepth(foot ? base.y + 0.3 : base.y);
    // Bota suavecito, cada uno a su ritmo.
    this.tweens.add({ targets: animal, y: pos.y - 2 * s, duration: 520, yoyo: true, repeat: -1, delay: Phaser.Math.Between(0, 500), ease: 'Sine.InOut' });
    parts.push(animal);

    const fontSize = Math.round(Math.max(16, 6.5 * s));
    const cost = String(entry.cost);
    const signW = signH * (1.9 + 0.36 * cost.length);
    parts.push(addPillButton(this, pos.x, signY, signW, signH, { color: affordable ? 'green' : 'gray', coin: cost }).setDepth(1500));
    if (entry.kind === 'clinic') {
      // La cruz sola no dice qué es: su nombre debajo, como la chapita de los extras.
      parts.push(addUiText(this, pos.x, foot ? signEnd + 1 : pos.y + 25 * s, t('shop.clinic.name'), textStyle(fontSize, '#fff8e1', '#4e342e')).setOrigin(0.5, 0).setDepth(1500));
    }
    if (entry.kind === 'extra') {
      // Cuántos tienes ya, en huellitas debajo de la fila de precios: informa, no pide nada. A la altura del precio
      // pisaba el de al lado si tenía 4 cifras (el acuario, 2000; inglés en pantalla baja, 2026-12-20).
      const paws = addPawCount(this, pos.x, signEnd + 1, entry.count ?? 0, entry.max ?? 0, pawRoom(entry.max ?? 0, foot !== undefined) * s, isRtl(getLanguage())).setDepth(1500);
      this.paws.set(entry.id, paws);
      parts.push(paws);
    }

    // Zona táctil generosa (peana + animal) para dedos pequeños.
    const touch = TOUCH_3D;
    // Donde señala la mano: en la sala en 3D, la cara; más abajo la puede tapar el bocadillo de comprar de la peana de delante.
    const hit = foot ? { x: floor.x, y: floor.y - FACE_3D * s } : { x: pos.x, y: pos.y - 10 * s };
    const zone = this.add.zone(hit.x, foot ? floor.y + ((touch.top + touch.bottom) / 2) * s : hit.y, (foot ? touch.w : 38) * s, (foot ? touch.bottom - touch.top : 44) * s).setDepth(3000).setInteractive({ useHandCursor: true });
    zone.on('pointerup', (pointer: Phaser.Input.Pointer) => this.onProductTap(pointer, entry.id));
    parts.push(zone);

    this.products.set(entry.id, { entry, base, hit, foot: pos, animal, parts });
  }

  /** Lo que se ve encima de la peana, apoyado en ella: el animal, Luna o la cruz de la clínica. */
  private productPicture(entry: ShopEntry, pos: Vec, s: number): Product['animal'] {
    const roomy = this.interior.stands.length > 0;
    if (entry.kind === 'clinic') {
      const size = 20 * s;
      return addClinicCross(this, pos.x, pos.y - size / 2 - 2 * s, size);
    }
    if (entry.kind === 'pet') {
      // Sin su retrato, la peana se queda sin dibujo: el antiguo ya no existe.
      return smallPortrait(this, 'luna-tienda', pos.x, pos.y, (roomy ? LUNA_3D : PORTRAIT) * s) ?? this.add.image(pos.x, pos.y, '__DEFAULT').setVisible(false);
    }
    const resident = newLook() ? onPedestal(entry) : null;
    const box = (resident && roomy ? (PORTRAIT_3D[resident.species] ?? PORTRAIT_3D_REST) : PORTRAIT) * s;
    const drawn = resident && smallPortrait(this, look3d({ resident }), pos.x, pos.y, box);
    if (drawn) return drawn;
    // Los delfines no tienen otro dibujo: mejor la peana vacía que un emoji.
    if (resident && isTankSpecies(resident.species)) return this.add.image(pos.x, pos.y, '__DEFAULT').setVisible(false);
    // Sin la lámina de retratos, la figurita; y sin ella, la peana vacía: el animal de píxeles no sale.
    if (resident && onlyNew()) {
      return standImage(this, look3d({ resident }), pos.x, pos.y, box) ?? this.add.image(pos.x, pos.y, '__DEFAULT').setVisible(false);
    }
    const picture = animalPortrait(this, entry.species, pos.x, pos.y, 28 * s, entry.look);
    return picture.setOrigin(0.5, 1);
  }

  /** ¿Qué peana tiene a mano la cuidadora? Al cambiar, reacciona el animal y habla el tendero. */
  private updateReach(feet: Vec, quiet = false): void {
    // Cuentan también las vacías: junto a una, no se ofrece lo de la peana de al lado.
    const index = productInReach(feet, this.bases);
    const id = index === null ? null : ([...this.products.values()].find((p) => p.base === this.bases[index])?.entry.id ?? null);
    if (id === this.activeId) return;
    this.activeId = id;
    this.hideBuyBubble();
    const product = id ? this.products.get(id) : undefined;
    if (!product) return;
    if (!quiet) bus.emit('shop-look', { itemId: product.entry.id });
    if (!quiet) {
      this.greet(product);
      const line = shopkeeperLine(product.entry, getSession().state.coins);
      this.shopkeeper.say(t(line.key, line.params), 2400);
    }
    this.showBuyBubble(product);
  }

  /** El animal se gira hacia la cuidadora, da un saltito y suelta un corazón. */
  private greet(product: Product): void {
    const s = this.interior.layout.scale;
    const animal = product.animal;
    if (animal instanceof Phaser.GameObjects.Sprite && getArt()) {
      animal.setFrame(idleFrame(this.keeper.screen.x < animal.x ? 'left' : 'right'));
    } else if (animal instanceof Phaser.GameObjects.Image) {
      // Los retratos miran un poco a la izquierda.
      animal.setFlipX(this.keeper.screen.x > animal.x);
    }
    this.tweens.add({ targets: animal, y: animal.y - 7 * s, duration: 150, yoyo: true, ease: 'Quad.Out' });
    this.floatHeart(product);
  }

  /** Bocadillo de compra encima del animal: verde si llega el dinero, gris si no. Tocarlo compra. */
  private showBuyBubble(product: Product): void {
    const s = this.interior.layout.scale;
    const entry = product.entry;
    const affordable = getSession().state.coins >= entry.cost;
    const h = Math.round(Math.max(40, 15 * s));
    const w = h * 4.4;
    // En la sala en 3D, pegado al animal: más arriba taparía las caras de la fila de detrás.
    const roomy = this.interior.stands.length > 0;
    const lift = entry.kind === 'extra' && !roomy ? 12 * s : 0;
    const y = Math.max(h / 2 + 4, product.animal.y - product.animal.displayHeight - (roomy ? 3 : 8) * s - h / 2 - lift);
    const bubble = addPillButton(this, product.hit.x, y, w, h, {
      color: affordable ? 'green' : 'gray',
      label: t('shop.buy'),
      coin: String(entry.cost),
      onTap: (pointer) => {
        if (this.isProductTap(pointer)) void this.onBuy(entry);
      },
    })
      .setDepth(3100)
      .setScale(0);
    this.tweens.add({ targets: bubble, scale: 1, duration: 200, ease: 'Back.Out' });
    this.tweens.add({ targets: bubble, y: y - 2 * s, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.InOut', delay: 200 });
    this.buyBubble = bubble;
    // La caja a tamaño final, contando el vaivén: el globo del tendero se aparta de ella.
    this.buyRect = { x: product.hit.x, y: y - s, w, h: h + 2 * s };
    this.shopkeeper.setAvoid(this.buyRect);
    this.interior.room?.rest(true);
  }

  private hideBuyBubble(): void {
    if (!this.buyBubble) return;
    this.tweens.killTweensOf(this.buyBubble);
    this.buyBubble.destroy();
    this.buyBubble = null;
    this.buyRect = null;
    this.shopkeeper.setAvoid(null);
    this.interior.room?.rest(false);
  }

  private async onBuy(entry: ShopEntry): Promise<void> {
    if (this.busy || this.closing) return;
    this.busy = true;
    this.idleMs = 0;
    const buySpot = this.buyRect;
    const at = this.products.get(entry.id)?.hit;
    const s = this.interior.layout.scale;
    const before = getSession().state;
    const saving = getSession().buy(entry.id);
    this.buying = saving;
    const result = await saving;
    if (result.ok) {
      sfx.play('buy');
      this.bought = [...new Set([...this.bought, ...boughtPens(before, result.state)])];
      // En la peana de un recinto recién comprado pasa a venderse su "otro animal"; si se completa, se queda vacía.
      this.renderProducts();
      this.activeId = null;
      this.hideBuyBubble();
      this.updateReach(this.keeper.feet, true);
      const product = this.products.get(entry.id);
      if (product) this.tweens.add({ targets: product.animal, y: product.animal.y - 12 * s, duration: 160, yoyo: true, ease: 'Quad.Out' });
      // Las monedas caen también si la peana se ha quedado vacía.
      if (at && entry.kind !== 'pen') this.coinShower(at);
      // Luna recién comprada sale de su peana y se pone a curiosear.
      if (entry.kind === 'pet') this.spawnPet(this.keeper.feet);
      this.walls?.bought(result.state);
      this.shopkeeper.hop();
      this.shopkeeper.say(t('shop.thanks'), 1980);
      // Página nueva: aviso y el libro se abrirá por ella (o por la primera hoja, si nunca se ha abierto).
      const fresh = newlyUnlockedPages(before, result.state);
      if (fresh.length > 0) {
        // Más rato y a la derecha: no tapa el botón de comprar ni lo que dice el tendero.
        const avoid = [buySpot, this.shopkeeper.bubbleRect()].filter((r): r is Rect => r !== null);
        bus.emit('toast', { text: t('book.newPage'), place: 'right', ms: 3500, avoid });
        const page = bookPageAfterPurchase(getSession().book, fresh);
        if (page) void getSession().setBookPage(page);
      }
    } else if (result.error === 'not-enough-coins') {
      bus.emit('shop-denied', { itemId: entry.id, missing: Math.max(0, entry.cost - getSession().state.coins) });
      sfx.play('rechaza');
      const product = this.products.get(entry.id);
      if (product) this.tweens.add({ targets: product.animal, x: product.animal.x + 3 * s, duration: 50, yoyo: true, repeat: 3 });
      this.shopkeeper.say(t('shop.needCoinsHow', { n: Math.max(0, entry.cost - getSession().state.coins) }), 2400);
    }
    this.busy = false;
  }

  // --- Pista para peques ---

  private updateHint(moved: boolean, delta: number): void {
    if (moved || this.keeper.hasRoute || this.entering) {
      this.idleMs = 0;
      this.nextHintMs = HINT_FIRST_MS;
      this.hint.hide();
      return;
    }
    this.idleMs += delta;
    if (this.idleMs < this.nextHintMs) return;
    this.nextHintMs += HINT_REPEAT_MS;
    const entries = [...this.products.values()].map((p) => p.entry);
    const target = hintTarget(entries, getSession().state.coins);
    if (target === this.activeId) return; // ya está a su lado: el bocadillo late solo
    const to = target === 'door' ? this.doorScreenPos() : this.products.get(target)!.hit;
    const from = this.keeper.screen;
    this.hint.show({ x: from.x, y: from.y - 2 * this.interior.layout.scale }, to);
  }

  // --- Adornos ---

  /** Un corazón sube despacito desde un animal (al azar si no se dice cuál) y se desvanece. */
  private floatHeart(chosen?: Product): void {
    const products = [...this.products.values()];
    const product = chosen ?? products[Phaser.Math.Between(0, products.length - 1)];
    if (!product) return;
    const s = this.interior.layout.scale;
    const x = product.animal.x + Phaser.Math.Between(-6, 6) * s;
    const heart = cosa(this, 'corazon_rosa', x, product.animal.y - product.animal.displayHeight, Math.round(6 * s), { res: 1, emoji: '💗' })
      .setDepth(1400)
      .setScale(0.4);
    this.tweens.add({
      targets: heart,
      y: heart.y - 18 * s,
      scale: 1,
      alpha: { from: 1, to: 0 },
      duration: 1600,
      ease: 'Sine.Out',
      onComplete: () => heart.destroy(),
    });
  }

  /** Lluvia corta de monedas y estrellitas sobre el animal comprado. */
  private coinShower(at: Vec): void {
    const s = this.interior.layout.scale;
    for (let i = 0; i < 10; i++) {
      const size = Math.round(7 * s);
      const icon = cosa(this, i % 3 === 0 ? 'brillo' : 'moneda0', at.x, at.y, size, { res: 1 }).setDepth(4100); // por encima de todo, también de la X
      if (i % 3 !== 0) spinCoin(icon, size);
      const angle = -Math.PI / 2 + Phaser.Math.FloatBetween(-1.1, 1.1);
      const dist = Phaser.Math.Between(18, 34) * s;
      this.tweens.add({
        targets: icon,
        x: at.x + Math.cos(angle) * dist,
        y: at.y + Math.sin(angle) * dist,
        alpha: 0,
        scale: 1.4,
        duration: Phaser.Math.Between(500, 800),
        ease: 'Quad.Out',
        onComplete: () => icon.destroy(),
      });
    }
  }
}
