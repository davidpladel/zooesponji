import * as Phaser from 'phaser';
import { getArt, park3d } from '../art/art';
import type { Rect } from '../core/bubbleLayout';
import { FEED_REACH, reachesAnimal } from '../core/feedReach';
import { NewPens } from '../core/newPens';
import { WORLD_RES, cosaTexture } from '../ui/cosas';
import { newLook } from '../ui/look';
import type { PlanSceneData } from './PlanScene';
import type { SignSceneData } from './SignScene';
import { SIGN_MARGIN, readMapBoards, readSigns, signAt, type MapBoard, type SignSpot } from '../core/penSigns';
import type { SignRef } from '../core/signPages';
import { KEEPER_SPEED, MAPS, TEXTURES, TILE_SIZE } from '../config';
import { fallSick, makeMuddy, pickTapScene, soil } from '../core/care';
import { CareDirector } from '../core/careDirector';
import { boughtAnimal, isPenOpen, type GameState } from '../core/economy';
import { facingFromDelta } from '../core/facing';
import { approachTile, rectContains } from '../core/interaction';
import { inJoystickZone } from '../core/joystick';
import { nextPrint } from '../core/pawTrail';
import { MAX_STRIDE, stepAlongPath, tileCenter, walkBy, worldToTile, type Vec } from '../core/movement';
import { lookoutView, readLookouts, type Lookout } from '../core/lookout';
import { besideStanding, groundRatio, mapToScreen, stepOnMap } from '../core/vista';
import { layFlat, ratioOf, standUp, undeclared } from '../world/standing';
import { findPathOrNearest, isWalkable, withDiagonals, type Point, type WalkGrid } from '../core/pathfinding';
import { nearestStand, withLockedGates, withPenInteriors } from '../core/penGrid';
import { shopVisited } from '../core/save';
import { tourWaypoints } from '../core/tour';
import type { PlanPlace } from '../core/zooPlan';
import { easeSpeed, isFar, pathLength, petPace, RUN_SPEED, StickRun, TROT_SPEED, WALK_LAST_PX } from '../core/pace';
import { PET_SPEED, followTrail, recordTrail } from '../core/petFollow';
import { HORSE_PEN, HORSE_REACH_AT_DOOR, RIDE_SPEED, canRide, hasRideableHorse, horseMayStep, shouldRemount, isRideable, mountedPiece, nearestHorse, rideExpired, rideMinutes, startRide, tickRide, type Ride, type RideEnd, type RideVia } from '../core/riding';
import { noPen, stepNear, type NearState } from '../core/penNear';
import { buildWalkGrid, isShopDoor, readAquarium, readBoard, readClinic, readEnclosures, readGates, readProps, readWater, readShop, readSpawn, withSolidProps, type TiledMap } from '../core/tiledmap';
import { AQUARIUM_PEN, PEN_IDS, findResident, residentsIn, type PenId } from '../data/pens';
import { SHOP_UNLOCK_COINS } from '../data/shop';
import { t } from '../data/strings';
import { getAds } from '../systems/ads';
import { getReview } from '../systems/review';
import { sfx } from '../systems/audio';
import { getCommunity } from '../systems/community';
import { bus, type ControlMode } from '../systems/events';
import { joystickState } from '../systems/joystickState';
import { getSession } from '../systems/session';
import { LESSON_SKIP_WAIT_MS, LESSON_START_MS, pendingLessonOffers } from '../core/lessons';
import type { TutorialOfferSceneData } from './TutorialOfferScene';
import type { TutorialScene } from './TutorialScene';
import { computeZoom } from '../systems/viewport';
import { createKeeper, type Walker } from '../world/Actors';
import { Luna } from '../world/Luna3d';
import { canRun3d, dressKeeper, greet3d, setGait3d } from '../world/Cuidadora3d';
import { approachRoom, type RoomName } from '../world/roomArt';
import { keepPortraits } from '../ui/bookArt';
import { frame3d } from '../world/Leon3d';
import { Board } from '../world/Board';
import { Pens } from '../world/Pens';
import { clearNames, clearSigns, signAlphas } from '../world/placeSigns';
import { Mount } from '../world/Mount';
import { saddleStandImage } from '../ui/saddle';
import { trackOwnTouches } from '../ui/ownTouch';
import { depthForY } from '../core/depth';
import { ShopBuilding } from '../world/ShopBuilding';
import { ClinicBuilding } from '../world/ClinicBuilding';
import { AquariumBuilding } from '../world/AquariumBuilding';
import { Decor, getWalkPieces } from '../world/Decor';
import { Park3d, parkPiece } from '../world/Park3d';
import { TerrainArt } from '../world/TerrainArt';
import { PawTrail } from '../world/PawTrail';
import { Crowd3d } from '../world/Crowd3d';
import { StaffCrew } from '../world/StaffCrew';
import { VisitorCrowd } from '../world/VisitorCrowd';
import { ParkLife } from '../world/ParkLife';
import { blockedAreas, feedingTile, parkGrid, parkTrees, parkTrees3d } from '../core/park';
import type { AdOfferSceneData } from './AdOfferScene';
import type { CleanSceneData } from './CleanScene';
import type { FeedSceneData } from './FeedScene';
import type { HudScene } from './HudScene';

/** Si el dedo se desplaza más que esto entre pulsar y soltar, no es un toque. */
const TAP_MAX_DISTANCE = 12;
/** Radio (px) alrededor de un animal en el que un toque cuenta como tocarlo. */
const TAP_REACH = 14;
/** A cuántas casillas de una puerta empiezan a cargarse los dibujos de su sala: unos dos segundos andando. */
const ROOM_NEAR = 14;
/** Al pavo se le echa el grano desde un lado: a cuánto se queda de él, como mucho. */
const PEACOCK_FEED_REACH = 44;
/** Parque (2.13.0): a qué distancia (px del mundo) se toca una ardilla (corre mucho) o un pavo. */
const SQUIRREL_REACH = 16;
const PEACOCK_REACH = 14;
/** El panel de la pausa salta un momento después de volver al mapa: deja acabar el fundido de la tienda. */
const AD_OFFER_MS = 300;
/** El aviso de votación se mira un poco después del anuncio, para no pisarse. */
const NOTICE_MS = AD_OFFER_MS + 250;
/** Cada cuánto se mira si toca la valoración sin pausa natural (con el mapa en pausa no corre). */
const REVIEW_CHECK_MS = 5000;
/** Lo que Luna espera quieta antes de pararse y mirar a la cuidadora. */
const PET_REST_MS = 200;
/** Lo que duran las huellas hasta la tienda si nadie las sigue (ms). */
const TRAIL_MS = 30_000;
/** Una huella más cerca que esto del borde de la pantalla (px) no se señala: no se ve bien. */
const TRAIL_EDGE = 40;
/** Entre dos sonidos de barro o de malito, como poco (si se manchan varios a la vez, suena uno). */
const CARE_SOUND_GAP_MS = 800;
/** De vuelta al establo, el caballo va al galope (2 × andando): que dure poco el rato sin manejarla. */
const RETURN_SPEED = 2;
/** Lo que tarda el caballo en llegar hasta la cuidadora antes de que se suba (como mucho). */
const MOUNT_APPROACH_MS = 500;
/** Si los dibujos de montar tardan más que esto (ms) y el niño quiere ir a otro sitio, el caballo se vuelve y ella sigue a pie. */
const SHEETS_PATIENCE_MS = 3000;

type WasdKeys = Record<'W' | 'A' | 'S' | 'D', Phaser.Input.Keyboard.Key>;

export class WorldScene extends Phaser.Scene {
  /** ¿El dedo bajó aquí, y no en una ventana que se acaba de cerrar? */
  private ownTouch!: (pointer: Phaser.Input.Pointer) => boolean;
  /** Caminos más el interior de los recintos abiertos: por aquí anda la cuidadora. */
  private grid!: WalkGrid;
  /** Los caminos del mapa, con todas las puertas. */
  private paths!: WalkGrid;
  /** Solo caminos, sin las puertas de los recintos cerrados: por aquí andan los visitantes. */
  private pathGrid!: WalkGrid;
  /** Residente hacia el que va la cuidadora para darle de comer. */
  private feedTarget: string | null = null;
  /** La cuidadora está en la puerta de la clínica (para no reabrirla a cada paso). */
  private atClinicDoor = false;
  private atAquariumDoor = false;
  /**
   * Tocan los avisos de la limpieza y de la clínica que falten, uno detrás de otro: al salir de la tienda (`shop`) o,
   * a quien ya lo tenía todo y quizá no vuelve a la tienda, al empezar la partida (`start`). Null: ahora no.
   */
  private lessonOffers: 'shop' | 'start' | null = null;
  /** Se está esperando para el siguiente aviso (al empezar, o tras saltar uno al empezar la partida). */
  private lessonOfferWaiting = false;
  /** Relojes del charco y de las enfermedades: solo cuentan con el mundo en marcha. */
  private care = new CareDirector();
  private near: NearState<PenId> = noPen();
  /** Formas de moverse ya avisadas desde que se montó el mapa. */
  private readonly controlsUsed = new Set<ControlMode>();
  private mapData!: TiledMap;
  /** Quien se mueve por el zoo: la cuidadora a pie o, montada, el caballo (`Mount`) con ella encima. */
  private keeper!: Walker;
  private readonly news = new NewPens();
  /** Al volver de la tienda queda por abrir el mapa con lo comprado. */
  private showNews = false;
  /** La cuidadora a pie (su dibujo; montada, va recortado encima del caballo). */
  private onFoot!: Walker;
  /** Montar a caballo (2.13.0): el caballo montado, la montura (reloj) y por qué acaba. No se guarda. */
  private mounted: Mount | null = null;
  private ride: Ride | null = null;
  private rideEnd: RideEnd = 'tiempo';
  /** El caballo está llegando o ella se está subiendo: no se mueve. */
  private mounting = false;
  /** Desde cuándo espera a los dibujos de montar, con el caballo ya al lado; null si no espera. */
  private sheetsSince: number | null = null;
  /** Montada, se ha bajado en la puerta de un recinto o edificio y va a pie: el caballo la espera (como Luna). */
  private horseWaiting = false;
  /** Desde que se bajó ha pisado ya dentro (el recinto o la puerta): al volver junto al caballo, se sube. */
  private wentIn = false;
  /** La silla apoyada en la valla del establo (se ve con el establo comprado), y si la cuidadora va hacia ella. */
  private fenceSaddle: Phaser.GameObjects.Image | null = null;
  private toSaddle = false;
  private marker!: Phaser.GameObjects.Image;
  /** Lo que se mira desde el camino, y si ahora la cámara está mirándolo. */
  private lookouts: Lookout[] = [];
  /** Los carteles redondos y los de zona: tocarlos abre sus hojas. */
  private signs: SignSpot[] = [];
  /** Los tableros con el mapa del zoo dibujado; con el parque de siempre no hay. */
  private mapBoards?: MapBoard[];
  private looking = false;
  private route: Vec[] = [];
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd?: WasdKeys;
  private pens!: Pens;
  private shop: ShopBuilding | null = null;
  private clinic: ClinicBuilding | null = null;
  private aquarium: AquariumBuilding | null = null;
  private board: Board | null = null;
  /** Con el parque nuevo, los de Blender y los dos niños cuidadores; con el de siempre, los de siempre. */
  private visitors!: VisitorCrowd | Crowd3d;
  private staff: StaffCrew | null = null;
  /** Dónde estaba la cuidadora en el fotograma anterior. */
  private keeperWas: Vec = { x: 0, y: 0 };
  /** Ardillas y pavos reales (2.13.0); el pavo al que va la cuidadora a echar grano. */
  private parkLife!: ParkLife;
  private peacockTarget: number | null = null;
  /** Va a ponerse a su lado, no hasta donde está. */
  private peacockAside = false;
  /** Luna, si se ha comprado: sigue el rastro de la cuidadora. */
  private pet: Luna | null = null;
  private petTrail: Vec[] = [];
  /** Rato (ms) que Luna lleva sin avanzar: solo se sienta pasado PET_REST_MS (si no, se cortan los pasos). */
  private petIdle = 0;
  /** A lo que va Luna ahora (px de pantalla por segundo). */
  private petSpeed = PET_SPEED;
  /** Lo deprisa que va ahora a pie (0, parada), y si el sitio adonde la mandan está lejos: entonces corre. */
  private pace = 0;
  private runs = false;
  /** Lo que lleva seguido con el mando, y hacia dónde iba al soltarlo (frena unos pasos). */
  private readonly stick = new StickRun();
  private heading: Vec = { x: 0, y: 0 };
  /** Huellas de Luna hasta la tienda (botón de la tienda, antes de la primera visita). */
  private trail!: PawTrail;
  /** El exterior en 3D; null, el parque de siempre. */
  private park: Park3d | null = null;
  /** Para qué son las huellas: la tienda (botón) o el animal que señala el tutorial. */
  private trailFor: 'shop' | 'resident' | null = null;
  /** Cuándo sonó por última vez el barro o el malito. */
  private lastCareSound = -Infinity;

  constructor() {
    super('World');
  }

  create(): void {
    this.ownTouch = trackOwnTouches(this);
    const mapData = this.cache.tilemap.get(MAPS.zoo).data as TiledMap;
    this.mapData = mapData;
    this.paths = withSolidProps(buildWalkGrid(mapData), readProps(mapData), TILE_SIZE);

    const map = this.make.tilemap({ key: MAPS.zoo });
    const tileset = map.addTilesetImage('placeholder', TEXTURES.tiles);
    if (!tileset) throw new Error('No se pudo crear el tileset "placeholder"');
    const art = getArt();
    if (art) {
      this.park = Park3d.build(this);
      if (!this.park) TerrainArt.build(this, mapData);
      Decor.build(this, mapData);
    } else {
      const ground = map.createLayer('suelo', tileset, 0, 0);
      if (ground) layFlat(ground);
    }

    const state = getSession().state;
    this.pens = new Pens(this, readEnclosures(mapData), readGates(mapData), state, readProps(mapData), computeZoom(this.scale.width, this.scale.height), readWater(mapData));
    this.layGrids(state);
    const shopInfo = readShop(mapData);
    this.shop = shopInfo ? new ShopBuilding(this, shopInfo, state) : null;
    const clinicInfo = readClinic(mapData);
    this.clinic = clinicInfo ? new ClinicBuilding(this, clinicInfo, state, computeZoom(this.scale.width, this.scale.height)) : null;
    const aquariumInfo = readAquarium(mapData);
    this.aquarium = aquariumInfo ? new AquariumBuilding(this, aquariumInfo, state, computeZoom(this.scale.width, this.scale.height)) : null;
    const boardInfo = readBoard(mapData);
    this.board = boardInfo ? new Board(this, boardInfo) : null;
    const parkBlocked = blockedAreas(mapData);
    const spots = this.park && park3d()?.puestos;
    const trees = spots ? parkTrees3d(spots, parkBlocked) : parkTrees(readProps(mapData), parkBlocked);
    this.parkLife = new ParkLife(this, this.pathGrid, parkGrid(mapData.width, mapData.height, TILE_SIZE, parkBlocked), trees, newLook());
    this.peacockTarget = null;
    this.trail = new PawTrail(this, TILE_SIZE);

    const spawn = tileCenter(readSpawn(mapData), TILE_SIZE);
    const goal = cosaTexture(this, 'destino', 16 * WORLD_RES);
    this.marker = layFlat(goal ? this.add.image(0, 0, goal).setScale(1 / WORLD_RES) : this.add.image(0, 0, TEXTURES.marker)).setVisible(false).setDepth(3);
    this.keeper = createKeeper(this, spawn.x, spawn.y);
    dressKeeper(this, this.keeper.object);
    this.onFoot = this.keeper;
    this.mounted = null;
    // Antes de crear a la gente, la cámara: con la vista tumbada, lo que anda cada uno depende de ella.
    this.applyZoom();
    const drawn = newLook();
    this.visitors = drawn ? new Crowd3d(this, mapData, () => this.keeperPosition(), () => this.tutorialRunning(), () => this.pens.beasts()) : new VisitorCrowd(this, this.pathGrid);
    this.staff = drawn ? new StaffCrew(this, mapData) : null;
    this.syncVisitors(state);
    this.ride = null;
    this.mounting = false;
    this.sheetsSince = null;
    // Al cambiar de idioma el mundo se rehace: sin esto, un caballo que esperaba dejaba la montura siguiente al paso.
    this.horseWaiting = false;
    this.wentIn = false;
    this.toSaddle = false;
    this.fenceSaddle = this.buildFenceSaddle();
    // El reloj de la montura corre con el juego, también con la tienda o la comida abiertas (el mundo en pausa).
    this.game.events.on(Phaser.Core.Events.STEP, this.onStep, this);
    this.stopWalking();
    this.petSpeed = PET_SPEED;
    this.feedTarget = null;
    this.near = noPen();
    this.controlsUsed.clear();
    this.pet = null;
    this.petTrail = [];
    this.syncPet();

    const camera = this.cameras.main;
    camera.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
    camera.startFollow(this.keeper.object, true);
    this.lookouts = readLookouts(this.mapData);
    this.signs = readSigns(this.mapData, this.park ? park3d() : null);
    this.mapBoards = readMapBoards(this.park ? park3d() : null, map.widthInPixels, map.heightInPixels);
    this.looking = false;
    this.applyZoom();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.applyZoom, this);

    this.input.on(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this);
    const keyboard = this.input.keyboard;
    if (keyboard) {
      this.cursors = keyboard.createCursorKeys();
      this.wasd = keyboard.addKeys('W,A,S,D') as WasdKeys;
    }

    const offShopUnlocked = bus.on('shop-unlocked', () => this.shop?.sync(getSession().state));
    const offCommunity = bus.on('community-updated', () => {
      this.board?.sync();
      this.time.delayedCall(NOTICE_MS, () => this.maybeNotice());
    });
    const offFed = bus.on('animal-fed', ({ residentId, reaction }) => this.pens.celebrate(residentId, reaction));
    this.care = new CareDirector();
    this.pens.setCare(getSession().care);
    const offCare = bus.on('care-changed', () => {
      this.pens.setCare(getSession().care);
      this.syncSaddle();
    });
    // Se mancha de barro o se pone malito: suena solo si se ve (lejos no se sabría qué ha pasado).
    const offSoiled = bus.on('animal-soiled', ({ residentId }) => this.careSound('barro', residentId));
    const offSick = bus.on('animal-sick', ({ residentId }) => this.careSound('malito', residentId));
    // Al acabar o dejar una lección (o saltar su aviso), el siguiente aviso que falte: el de la clínica tras el de la limpieza.
    const nextLessonOffer = () => this.time.delayedCall(NOTICE_MS, () => this.maybeLessonOffer());
    // Al empezar la partida, si se salta uno (o se deja a medias con la ✕), el siguiente espera un rato; al salir de la
    // tienda, o al terminar la lección, sale seguido.
    const afterLesson = (skipped: boolean) => {
      if (skipped && this.lessonOffers === 'start') this.waitForLessonOffer(this.lessonDelay(LESSON_SKIP_WAIT_MS));
      // El de montar (2.13.0) nunca justo después de otro aviso o lección: espera su rato de juego. [decisión mía]
      else if (pendingLessonOffers(getSession().state, getSession().tutorial)[0] === 'montar') this.waitForLessonOffer(this.lessonDelay(LESSON_START_MS));
      else nextLessonOffer();
    };
    const offLessonEnded = bus.on('tutorial-ended', ({ done }) => afterLesson(!done));
    const offLessonAnswered = bus.on('tutorial-answered', ({ learn }) => {
      // Aceptada, el mapa no se abre solo: lo comprado parpadea cuando lo abra. Saltada, sí: al volver, en `onResume`.
      if (learn) this.showNews = false;
      if (!learn) afterLesson(true);
    });
    this.events.on(Phaser.Scenes.Events.RESUME, this.onResume, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.applyZoom, this);
      this.input.off(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this);
      this.events.off(Phaser.Scenes.Events.RESUME, this.onResume, this);
      this.game.events.off(Phaser.Core.Events.STEP, this.onStep, this);
      offShopUnlocked();
      offFed();
      offCare();
      offSoiled();
      offSick();
      offLessonEnded();
      offLessonAnswered();
      offCommunity();
    });
    this.time.delayedCall(NOTICE_MS, () => {
      if (!this.maybeTutorialOffer()) this.maybeNotice();
    });
    // La valoración, si a los 5 min de cumplirlo no ha llegado una pausa natural (core/reviewPrompt.ts).
    this.time.addEvent({ delay: REVIEW_CHECK_MS, loop: true, callback: () => this.maybeReview(false) });
    // Quien ya tenía recintos de barro o la clínica y nunca vio sus avisos: le salen al rato de empezar.
    if (pendingLessonOffers(getSession().state, getSession().tutorial).length > 0) {
      this.lessonOffers = 'start';
      this.waitForLessonOffer(this.lessonDelay(LESSON_START_MS));
    }
  }

  update(time: number, delta: number): void {
    this.visitors.update(delta);
    this.updateStaff(delta);
    this.pens.update(time, delta, this.cameras.main.worldView, { keeper: this.keeperPosition(), ...this.visitors.people(), seat: (at, r) => this.visitors.seat(at, r) });
    this.tickCare(delta);
    this.watchRide();
    this.watchSaddle();
    this.parkLife.update(delta, this.cameras.main.worldView);
    this.park?.update(time, this.cameras.main.worldView, this.keeperPosition(), (pen) => getSession().state.counts[pen] > 0);
    this.moveKeeper(delta);
    this.lookAround();
    this.watchPeacock();
    this.updatePet(delta);
    clearSigns(this, [this.keeper.object, ...(this.pet ? [this.pet.object] : []), ...this.pens.bodies()], this.underCounter());
    if (this.park && this.scene.isActive('Hud')) clearNames(this, this.park.names, this.scene.get<HudScene>('Hud').covers(), delta);
    const pos = this.keeperPosition();
    this.watchPens(pos, delta);
    if (this.reachResident(pos)) return;

    const state = getSession().state;

    const tile = worldToTile(this.keeper, TILE_SIZE);
    this.trail.stepOn(tile);
    this.prepareRooms(tile);
    if (this.pens.lockedDoorstep(tile, state)) bus.emit('toast', { text: t('toast.needShop'), icon: 'shop' });
    const doorEvent = this.shop?.onKeeperTile(tile, state) ?? null;
    if (doorEvent === 'open') this.openShop();
    else if (doorEvent === 'locked') {
      bus.emit('shop-locked', { missing: Math.max(0, SHOP_UNLOCK_COINS - state.coins) });
      bus.emit('toast', { text: t('toast.shopLocked', { n: SHOP_UNLOCK_COINS }) });
    }
    this.watchClinicDoor(tile, state);
    this.watchAquariumDoor(tile, state);
  }

  /** Pisar la puerta del acuario: comprado, se entra; si no, aviso de que se compra en la tienda (como la clínica). */
  private watchAquariumDoor(tile: Point, state: GameState): void {
    const aquarium = readAquarium(this.mapData);
    const onDoor = aquarium !== null && isShopDoor(aquarium, tile);
    if (!onDoor) {
      this.atAquariumDoor = false;
      return;
    }
    if (this.atAquariumDoor) return;
    this.atAquariumDoor = true;
    if (state.counts[AQUARIUM_PEN] > 0) this.openAquarium();
    else {
      bus.emit('toast', { text: t('toast.needAquarium'), icon: 'shop' });
      bus.emit('aquarium-locked', {});
    }
  }

  /** Entra en el acuario: el mundo queda en pausa debajo. */
  openAquarium(): void {
    this.news.seen(AQUARIUM_PEN);
    this.stopWalking();
    this.parkHorse();
    this.trail.hide();
    this.scene.pause();
    this.scene.launch('Aquarium', {});
  }

  aquariumDoorTile(): Point | null {
    return readAquarium(this.mapData)?.door ?? null;
  }

  /** La cuidadora va andando sola al acuario (el mapa del bloque 4 lo usará). */
  walkToAquarium(): boolean {
    if (this.busyRiding()) return false;
    const door = this.aquariumDoorTile();
    if (!door) return false;
    this.cancelFeedTarget();
    this.trail.hide();
    return this.goToTile(door.x, door.y);
  }

  /** Pisar la puerta de la clínica: comprada, se entra; si no, aviso de que se compra en la tienda. */
  private watchClinicDoor(tile: Point, state: GameState): void {
    const clinic = readClinic(this.mapData);
    const onDoor = clinic !== null && isShopDoor(clinic, tile);
    if (!onDoor) {
      this.atClinicDoor = false;
      return;
    }
    if (this.atClinicDoor) return;
    this.atClinicDoor = true;
    if (state.clinic) this.openClinic();
    else {
      bus.emit('toast', { text: t('toast.needClinic'), icon: 'shop' });
      bus.emit('clinic-locked', {});
    }
  }

  /** Entra en la clínica: el mundo queda en pausa debajo. */
  openClinic(): void {
    // Desde la primera entrada sale su botón debajo del de la tienda.
    void getSession().countClinicVisit();
    this.stopWalking();
    this.parkHorse();
    this.trail.hide();
    this.scene.pause();
    this.scene.launch('Clinic', {});
  }

  /**
   * El tiempo de juego para el charco y las enfermedades. `update` no corre con el mundo en pausa (tienda,
   * comida, limpieza, clínica, menús) ni con la app en segundo plano: ahí el reloj se para solo. Un salto
   * grande (vuelta de segundo plano) se recorta para no adelantar minutos de golpe.
   */
  private tickCare(delta: number): void {
    const step = Math.min(delta, 1000);
    const session = getSession();
    let care = session.care;
    // En la lección de montar nadie enferma ni sale barro: sin caballo sano no hay silla y la lección se quedaba parada.
    const ridingLesson = this.scene.isActive('Tutorial') && this.scene.get<TutorialScene>('Tutorial').currentLesson() === 'montar';
    for (const event of ridingLesson ? [] : this.care.update(step, session.state, care)) {
      if (event.type === 'muddy') {
        care = makeMuddy(care, event.penId);
        bus.emit('puddle-muddy', { penId: event.penId });
      } else {
        care = fallSick(care, event.residentId);
        const penId = findResident(event.residentId)?.penId;
        if (penId) bus.emit('animal-sick', { penId, residentId: event.residentId });
      }
    }
    for (const { penId, residentId } of this.pens.puddleSteps(step)) {
      const next = soil(care, penId, residentId);
      if (next === care) continue;
      care = next;
      bus.emit('animal-soiled', { penId, residentId });
    }
    if (care !== session.care) void session.setCare(care);
  }

  /** Avisa cuando la cuidadora lleva un rato junto a un recinto: es una visita, no un ir de paso. */
  private watchPens(pos: Vec, delta: number): void {
    const step = stepNear(this.near, this.pens.rects(), pos, delta);
    this.near = step.state;
    if (step.entered) this.news.seen(step.entered);
    if (step.entered) bus.emit('pen-near', { penId: step.entered, locked: !isPenOpen(getSession().state, step.entered) });
  }

  private usedControl(mode: ControlMode): void {
    if (this.controlsUsed.has(mode)) return;
    this.controlsUsed.add(mode);
    bus.emit('control-used', { mode });
  }

  /**
   * Abre la comida al llegar junto al animal que se ha tocado. Pasar andando al lado de otro no abre
   * nada: en un recinto con varios animales saltaba sin querer a cada paso.
   */
  private reachResident(pos: Vec): boolean {
    if (!this.feedTarget) return false;
    // Estaba nadando: ella espera en la orilla a que salga.
    if (this.pens.isComing(this.feedTarget)) return false;
    const at = this.pens.positionOf(this.feedTarget);
    if (at && reachesAnimal(Math.hypot(at.x - pos.x, at.y - pos.y), this.route.length === 0)) {
      this.openAnimal(this.feedTarget);
      return true;
    }
    // No hay camino hasta él: se deja de esperar.
    if (this.route.length === 0) this.cancelFeedTarget();
    return false;
  }

  /** Se va a otra cosa: ni el animal ni el pavo que se habían tocado siguen esperándola (la pararían por el camino). */
  private cancelFeedTarget(): void {
    this.feedTarget = null;
    this.pens.release();
    this.dropPeacockTarget();
  }

  /** Manda a la cuidadora a dar de comer a un animal concreto. False si ese animal no está en el zoo. */
  feedResident(residentId: string): boolean {
    if (this.busyRiding()) return false;
    const at = this.pens.positionOf(residentId);
    if (!at) return false;
    this.feedTarget = residentId;
    this.pens.hold(residentId);
    // Si está nadando, sale a la orilla: ella va allí, que en el agua no entra.
    this.goTo(this.pens.meetingPoint(residentId) ?? at);
    return true;
  }

  /** ¿Se ven las manchas o la carita de enfermo de un animal? (para pruebas) */
  careMarks(residentId: string): { mud: boolean; sick: boolean } | null {
    return this.pens ? this.pens.careMarks(residentId) : null;
  }

  /** El charco de un recinto (para pruebas). */
  puddleOf(penId: PenId): { x: number; y: number; rx: number; ry: number; muddy: boolean } | null {
    return this.pens?.puddleOf(penId) ?? null;
  }

  /** Suena `id` si el animal está en la pantalla, y como mucho uno cada poco (varios cerdos a la vez en el charco). */
  private careSound(id: 'barro' | 'malito', residentId: string): void {
    if (!this.scene.isActive()) return;
    const at = this.residentScreenPos(residentId);
    if (!at || at.x < 0 || at.y < 0 || at.x > this.scale.width || at.y > this.scale.height) return;
    if (this.time.now - this.lastCareSound < CARE_SOUND_GAP_MS) return;
    this.lastCareSound = this.time.now;
    sfx.play(id);
  }

  residentScreenPos(residentId: string): Vec | null {
    const at = this.pens.positionOf(residentId);
    return at ? this.worldToScreen(at) : null;
  }

  tileInPen(penId: string, x: number, y: number): boolean {
    return this.pens.contains(penId as PenId, tileCenter({ x, y }, TILE_SIZE));
  }

  keeperInPen(penId: PenId): boolean {
    return this.pens.contains(penId, this.keeperPosition());
  }

  /** Manda a la cuidadora hacia un punto del mundo. Devuelve false si no hay a dónde ir. */
  goTo(world: Vec): boolean {
    const path = this.pathTo(worldToTile(world, TILE_SIZE));
    if (!path || path.length < 2) {
      this.route = [];
      this.marker.setVisible(false);
      return false;
    }
    this.route = path.slice(1).map((tile) => tileCenter(tile, TILE_SIZE));
    this.runs = isFar(this.keeper, this.route, this.cameras.main.worldView, ratioOf(this));
    this.stick.reset();
    const last = this.route[this.route.length - 1]!;
    this.marker.setPosition(last.x, last.y).setVisible(true);
    return true;
  }

  /** El camino que andaría hasta esa casilla: a pie, o a caballo en 3D, ataja en diagonal; con el caballo de siempre (dibujo de cuatro lados), no. */
  private pathTo(tile: Point): Point[] | null {
    const path = findPathOrNearest(this.grid, worldToTile(this.keeper, TILE_SIZE), tile);
    return path && (this.keeper === this.onFoot || this.mounted?.in3d) ? withDiagonals(this.grid, path) : path;
  }

  goToTile(x: number, y: number): boolean {
    return this.goTo(tileCenter({ x, y }, TILE_SIZE));
  }

  gateApproachTile(penId: string): Point | null {
    const enclosure = readEnclosures(this.mapData).find((e) => e.penId === penId);
    const gate = readGates(this.mapData).find((g) => g.penId === penId);
    return enclosure && gate ? approachTile(gate.tile, enclosure, TILE_SIZE, this.pathGrid) : null;
  }

  /** Solo pruebas: deja de seguir a la cuidadora y centra la cámara en una casilla (para revisar el mapa). */
  lookAtTile(tile: Point): void {
    const camera = this.cameras.main;
    camera.stopFollow();
    camera.centerOn(tile.x * TILE_SIZE + TILE_SIZE / 2, tile.y * TILE_SIZE + TILE_SIZE / 2);
  }

  shopDoorTile(): Point | null {
    return readShop(this.mapData)?.door ?? null;
  }

  clinicDoorTile(): Point | null {
    return readClinic(this.mapData)?.door ?? null;
  }

  /** La cuidadora va andando sola a la clínica (como a la tienda). False si el mapa no tiene clínica o no hay camino. */
  walkToClinic(): boolean {
    if (this.busyRiding()) return false;
    const door = this.clinicDoorTile();
    if (!door) return false;
    this.cancelFeedTarget();
    this.trail.hide();
    return this.goToTile(door.x, door.y);
  }

  /** Centro de la puerta de la tienda, en pantalla (las 2 casillas). */
  shopDoorScreenPos(): Vec | null {
    const shop = readShop(this.mapData);
    if (!shop) return null;
    return this.worldToScreen({ x: (shop.door.x + shop.doorWidth / 2) * TILE_SIZE, y: (shop.door.y + 0.5) * TILE_SIZE });
  }

  /**
   * Botón de la tienda. Antes de la primera visita salen las huellas de Luna por el camino hasta la puerta (otro
   * toque las apaga o, mientras se aprende, las vuelve a sacar desde donde esté); después, la cuidadora va andando sola.
   * Devuelve lo que ha hecho.
   */
  guideToShop(): 'huellas' | 'otra-vez' | 'apagar' | 'andando' | null {
    const door = this.shopDoorTile();
    if (!door || this.busyRiding()) return null;
    if (shopVisited(getSession().shop)) {
      this.cancelFeedTarget();
      this.trail.hide();
      return this.goToTile(door.x, door.y) ? 'andando' : null;
    }
    const again = this.trail.active && this.trailFor === 'shop';
    if (again && !this.tutorialRunning()) {
      this.trail.fadeOut();
      return 'apagar';
    }
    const path = this.pathTo(door);
    if (!path || path.length < 2) return null;
    this.trail.show(path, TRAIL_MS);
    this.trailFor = 'shop';
    return again ? 'otra-vez' : 'huellas';
  }

  /** La siguiente huella hasta la tienda que se ve (o la puerta), en pantalla. `free`: si ahí no hay un botón encima. Null si no hay. */
  shopTrailAhead(free: (at: Vec) => boolean): Vec | null {
    if (!this.shopTrailActive()) return null;
    const { width, height } = this.scale;
    const seen = (at: Vec): boolean => at.x >= TRAIL_EDGE && at.y >= TRAIL_EDGE && at.x <= width - TRAIL_EDGE && at.y <= height - TRAIL_EDGE && free(at);
    return nextPrint(this.trail.tiles().map((tile) => this.tileToScreen(tile)), this.worldToScreen(this.keeperPosition()), seen);
  }

  /**
   * Huellas de Luna por el camino hasta un animal (el que señala el tutorial), como las de la tienda. False si no hay
   * camino o ya está al lado.
   */
  guideToResident(residentId: string): boolean {
    const at = this.pens.positionOf(residentId);
    return at ? this.guideTo(worldToTile(at, TILE_SIZE)) : false;
  }

  /** Huellas hasta la silla del establo (lección de montar; David, 2026-12-21). */
  guideToSaddle(): boolean {
    const spots = this.fenceSaddle?.visible ? this.stableSpots() : null;
    return spots ? this.guideTo(spots.stand) : false;
  }

  private guideTo(tile: Point): boolean {
    const path = this.pathTo(tile);
    if (!path || path.length < 2) return false;
    this.trail.show(path, TRAIL_MS);
    if (!this.trail.active) return false;
    this.trailFor = 'resident';
    return true;
  }

  /** ¿Hay huellas hasta un animal? */
  residentTrailActive(): boolean {
    return (this.trail?.active ?? false) && this.trailFor === 'resident';
  }

  /** Apaga las huellas hasta un animal (las de la tienda no las toca). */
  hideResidentTrail(): void {
    if (this.trailFor === 'resident') this.trail.fadeOut();
  }

  /** ¿Hay huellas hasta la tienda? */
  shopTrailActive(): boolean {
    return (this.trail?.active ?? false) && this.trailFor === 'shop';
  }

  /** Para pruebas: casillas con huella hasta la tienda. */
  shopTrailTiles(): Point[] {
    return this.shopTrailActive() ? this.trail.tiles() : [];
  }

  /** Para pruebas: casillas con huella hasta el animal del tutorial. */
  residentTrailTiles(): Point[] {
    return this.residentTrailActive() ? this.trail.tiles() : [];
  }

  /** Para pruebas: la ruta que andaría la cuidadora hasta la puerta de la tienda. */
  shopRoute(): Point[] {
    const door = this.shopDoorTile();
    return door ? (this.pathTo(door) ?? []) : [];
  }

  spawnTile(): Point {
    return readSpawn(this.mapData);
  }

  keeperPosition(): Vec {
    return { x: this.keeper.x, y: this.keeper.y };
  }

  /** Prueba: cuánto se ve de cada cartel del mapa. */
  signAlphas(): number[] {
    return signAlphas(this);
  }

  /** Prueba: lo que hay en el parque sin decir si va de pie o tumbado (tiene que salir vacío). */
  undeclared(): string[] {
    return undeclared(this);
  }

  /** El trozo de suelo que tapa el contador de monedas. */
  private underCounter(): ReturnType<HudScene['coinBox']> | null {
    if (!this.scene.isActive('Hud')) return null;
    const box = this.scene.get<HudScene>('Hud').coinBox();
    const { worldView: v, zoomX, zoomY } = this.cameras.main;
    return { x: v.x + box.x / zoomX, y: v.y + box.y / zoomY, width: box.width / zoomX, height: box.height / zoomY };
  }

  worldToScreen(world: Vec): Vec {
    const { worldView, zoomX, zoomY } = this.cameras.main;
    return mapToScreen(world, { x: worldView.x, y: worldView.y, zoomX, zoomY });
  }

  /** Lo que tapa la cuidadora en pantalla (centro y tamaño), para que los avisos no se le pongan encima. */
  keeperOnScreen(): Rect {
    const feet = this.worldToScreen(this.keeperPosition());
    const zoom = this.cameras.main.zoomX;
    const [w, h] = this.ride ? [44 * zoom, 48 * zoom] : [18 * zoom, 34 * zoom];
    return { x: feet.x, y: feet.y - h / 2 + 2 * zoom, w, h };
  }

  /** Centro del tile en coordenadas relativas al canvas (para tests). */
  tileToScreen(tile: Point): Vec {
    return this.worldToScreen(tileCenter(tile, TILE_SIZE));
  }

  /** Para pruebas: el animal que se ha parado a esperarla. */
  stoppedAnimal(): string | null {
    return this.pens.stoppedAnimal();
  }

  animalsInPen(penId: PenId): number {
    return this.pens.animalsIn(penId);
  }

  /** Los visitantes andan por los caminos y, si está abierta, por dentro de la granja de contacto. */
  private syncVisitors(state: GameState): void {
    this.visitors.setGrid(withPenInteriors(this.pathGrid, this.pens.visitorSpaces(state), TILE_SIZE));
    this.visitors.setPetting(this.pens.pettings(state));
  }

  private updateStaff(delta: number): void {
    const at = this.keeperPosition();
    const still = at.x === this.keeperWas.x && at.y === this.keeperWas.y;
    this.keeperWas = { x: at.x, y: at.y };
    this.staff?.update(delta, { at, free: still && !this.mounted }, this.tutorialRunning(), () => greet3d(this.onFoot.object));
  }

  /** Para pruebas: los visitantes del parque nuevo y los dos cuidadores (vacío con los de siempre). */
  visitors3d(): ReturnType<Crowd3d['report']> {
    return this.visitors instanceof Crowd3d ? this.visitors.report() : [];
  }

  staff3d(): ReturnType<StaffCrew['report']> {
    return this.staff?.report() ?? [];
  }

  /** Para pruebas: ese visitante, y los suyos, a un banco. */
  sendVisitorToBench(who: string): boolean {
    return this.visitors instanceof Crowd3d && this.visitors.sendToBench(who);
  }

  visitorsInPen(penId: PenId): number {
    return this.visitors.insideCount(this.pens.rectOf(penId));
  }

  /** Para pruebas: un visitante aparece delante de la puerta del recinto y entra a acariciar. */
  sendVisitorInside(penId: PenId, who?: string): boolean {
    const tile = this.gateApproachTile(penId);
    return tile ? this.visitors.sendInside(tileCenter(tile, TILE_SIZE), penId, who) : false;
  }

  /** Para pruebas: caballos que han montado los visitantes, y paseos en marcha. */
  visitorRideHorses(): string[] {
    return [...this.pens.visitorRideHorses];
  }

  visitorRideLooks(): ReturnType<Mount['debugLook']>[] {
    return this.pens.visitorRideLooks();
  }

  visitorRidesNow(): number {
    return this.pens.visitorRidesNow();
  }

  petHearts(): number {
    return this.pens.heartsShown;
  }

  private moveKeeper(delta: number): void {
    if (this.mounting) {
      if (this.tiredOfWaiting()) {
        const { x, y } = this.inputDirection();
        if (x !== 0 || y !== 0) this.sendHorseHome('boton');
      }
      return;
    }
    // De vuelta al establo el caballo la lleva: ni joystick ni teclado.
    const direction = this.ride?.returning ? { x: 0, y: 0 } : this.inputDirection();
    const power = Math.min(1, Math.hypot(direction.x, direction.y));
    if (power > 0) {
      this.route = [];
      this.marker.setVisible(false);
      if (this.feedTarget) this.cancelFeedTarget();
      this.dropPeacockTarget();
      this.heading = direction;
      const before = { x: this.keeper.x, y: this.keeper.y };
      this.walkTowards(direction, this.speedNow(this.runs, delta) * power, delta);
      const moved = this.keeper.x !== before.x || this.keeper.y !== before.y;
      if (!moved) this.keeper.stop();
      this.runs = this.stick.update(delta, moved, power);
      return;
    }
    this.stick.update(delta, false, 0);
    if (this.route.length > 0) {
      const last = pathLength(this.keeper, this.route, ratioOf(this)) <= WALK_LAST_PX;
      const speed = this.speedNow(this.runs && !last, delta);
      this.inStrides(speed, delta, (ms) => {
        const step = stepAlongPath(this.keeper, this.route, speed, ms, ratioOf(this));
        this.stepKeeper(step.pos.x, step.pos.y);
        this.route = step.remaining;
        return this.route.length > 0;
      });
      if (this.route.length === 0) {
        this.marker.setVisible(false);
        this.runs = false;
      }
      return;
    }
    // Ha soltado el mando corriendo: frena en unos pasos, no de golpe.
    if (this.pace > 0 && this.runs && this.keeper === this.onFoot) {
      this.pace = easeSpeed(this.pace, 0, delta, KEEPER_SPEED);
      if (this.pace > 0) {
        setGait3d(this.onFoot.object, 'frena');
        this.walkTowards(this.heading, this.pace, delta);
        return;
      }
    }
    this.runs = false;
    this.standStill();
    this.keeper.stop();
  }

  /** Lo deprisa que va en este fotograma. A pie pasa de andar a correr (y al revés) poco a poco; dentro de una jaula y en el tutorial, anda siempre. */
  private speedNow(wantsRun: boolean, delta: number): number {
    if (this.keeper !== this.onFoot) {
      this.pace = 0;
      return this.keeperSpeed();
    }
    const body = this.onFoot.object;
    const run = wantsRun && canRun3d(body) && this.pens.penAt(this.onFoot) === null && !this.scene.isActive('Tutorial');
    this.pace = easeSpeed(this.pace, run ? RUN_SPEED : KEEPER_SPEED, delta, KEEPER_SPEED);
    setGait3d(body, run ? 'corre' : this.pace > KEEPER_SPEED ? 'frena' : null);
    return this.pace;
  }

  private standStill(): void {
    this.pace = 0;
    // Subiéndose, el saltito manda.
    if (this.keeper === this.onFoot) setGait3d(this.onFoot.object, null);
  }

  /** Un fotograma largo (un tirón del móvil) va a trozos: si no, de un paso se saltaría una valla o la puerta donde se baja del caballo. */
  private inStrides(speed: number, delta: number, step: (ms: number) => boolean): void {
    const who = this.keeper;
    const parts = Math.max(1, Math.ceil((speed * delta) / 1000 / MAX_STRIDE));
    for (let i = 0; i < parts; i++) if (!step(delta / parts) || this.keeper !== who || this.mounting) return;
  }

  private walkTowards(direction: Vec, speed: number, delta: number): void {
    this.inStrides(speed, delta, (ms) => {
      const step = stepOnMap(direction, (speed * ms) / 1000, ratioOf(this));
      const next = walkBy(this.grid, TILE_SIZE, this.keeper, step.x, step.y);
      if (next.x === this.keeper.x && next.y === this.keeper.y) return false;
      this.stepKeeper(next.x, next.y);
      return true;
    });
  }

  /**
   * Un paso de quien se mueve. Montada, donde el caballo no entra (otro recinto, la puerta de un edificio) se baja y
   * sigue a pie; el caballo la espera, como Luna. Al volver a un camino junto a él, se sube.
   */
  private stepKeeper(x: number, y: number): void {
    const m = this.mounted;
    if (m && this.keeper === m && m.seated && this.ride && !this.ride.returning && !this.horseMayStand({ x, y })) this.leaveHorseAtDoor(m);
    this.keeper.moveTo(x, y);
    if (!this.horseWaiting || !m) return;
    const mayStep = this.horseMayStand(this.onFoot);
    if (!mayStep) this.wentIn = true;
    else if (shouldRemount({ wentIn: this.wentIn, mayStep, distance: Math.hypot(this.onFoot.x - m.x, this.onFoot.y - m.y) })) this.hopOn(m);
  }

  /** Se baja en la puerta: el caballo se queda quieto y ella sigue andando desde donde estaba. */
  private leaveHorseAtDoor(m: Mount): void {
    const at = { x: m.x, y: m.y };
    m.park();
    this.onFoot.moveTo(at.x, at.y);
    this.keeper = this.onFoot;
    this.horseWaiting = true;
    this.wentIn = false;
    this.cameras.main.startFollow(this.onFoot.object, true);
  }

  /** Vuelve a subir al caballo que la esperaba, de un saltito (sin perder el camino que llevaba). */
  private hopOn(m: Mount): void {
    this.horseWaiting = false;
    this.wentIn = false;
    this.keeper = m;
    this.mounting = true;
    this.cameras.main.startFollow(m.object, true);
    m.hop(() => {
      this.mounting = false;
    });
  }

  /** Teclado si se está usando; si no, el joystick virtual. */
  private inputDirection(): Vec {
    const c = this.cursors;
    const k = this.wasd;
    if (c && k) {
      const x = (c.right.isDown || k.D.isDown ? 1 : 0) - (c.left.isDown || k.A.isDown ? 1 : 0);
      const y = (c.down.isDown || k.S.isDown ? 1 : 0) - (c.up.isDown || k.W.isDown ? 1 : 0);
      if (x !== 0 || y !== 0) {
        this.usedControl('teclado');
        return { x, y };
      }
    }
    const stick = joystickState.vector;
    if (stick.x !== 0 || stick.y !== 0) this.usedControl('joystick');
    return stick;
  }

  private onPointerUp(pointer: Phaser.Input.Pointer): void {
    if (pointer.getDistance() > TAP_MAX_DISTANCE || !this.ownTouch(pointer)) return;
    if (this.tiredOfWaiting()) this.sendHorseHome('boton');
    if (this.busyRiding()) return;
    this.toSaddle = false;
    this.dropPeacockTarget();
    const down = { x: pointer.downX, y: pointer.downY };
    if (this.scene.isActive('Hud') && this.scene.get<HudScene>('Hud').coversPoint(down.x, down.y)) return;

    const point = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    const world = { x: point.x, y: point.y };
    if (getSession().settings.joystick && inJoystickZone(down, this.scale.width, this.scale.height)) {
      // Ahí el dedo es para andar, pero el tablón solo se abre tocándolo: si no la ha movido, vale.
      if (!joystickState.pushed) this.tapBoard(world);
      return;
    }
    const state = getSession().state;
    this.usedControl('toque');
    const ratio = ratioOf(this);
    const saddle = this.fenceSaddle?.visible ? this.fenceSaddle : null;
    const onSaddle = saddle && besideStanding(world, saddle.y, ratio);
    if (saddle && onSaddle && saddle.getBounds().contains(onSaddle.x, onSaddle.y)) {
      this.walkToSaddle();
      return;
    }
    // Un cartel del zoo abre sus hojas, desde donde esté. Mientras se aprende a jugar, no: ella va hacia allí, como siempre.
    const signs = this.tutorialRunning() ? [] : this.signs;
    const sign = signAt(signs, world, ratio);
    if (sign) {
      this.openSign(sign.ref);
      return;
    }
    // Un tablero con el mapa del zoo lo abre, igual que el botón y con las reglas de los carteles.
    const boards = this.tutorialRunning() ? [] : (this.mapBoards ?? []);
    const board = signAt(boards, world, ratio);
    if (board) {
      this.openPlanAt(board);
      return;
    }
    // Con el dedo en la fachada de un edificio no se toca a los animales que quedan detrás; a los de delante, sí.
    const building = this.buildingAt(world, ratio);
    const animal = this.pens.residentAt(world, state, TAP_REACH);
    const hit = building && animal && animal.footY < building.foot ? null : animal;
    if (hit) {
      bus.emit('animal-tapped', { residentId: hit.residentId });
      this.feedResident(hit.residentId);
      return;
    }
    // A Luna se le hace una fiesta; la cuidadora sigue a lo suyo.
    const onLuna = this.pet && besideStanding(world, this.pet.y, ratio);
    if (this.pet && onLuna && this.pet.touches(onLuna)) {
      this.pet.cheer();
      bus.emit('luna-tapped', {});
      return;
    }
    const squirrel = this.parkLife.squirrelAt(world, SQUIRREL_REACH);
    if (squirrel) {
      this.cancelFeedTarget();
      this.parkLife.scareSquirrel(squirrel);
      return;
    }
    const peacock = this.parkLife.peacockAt(world, PEACOCK_REACH);
    if (peacock !== null) {
      this.cancelFeedTarget();
      this.tapPeacock(peacock);
      return;
    }
    if (this.tapBoard(world)) return;
    // Justo al lado de un cartel, si ahí no hay otra cosa: los dedos pequeños no aciertan siempre.
    const beside = signAt(signs, world, ratio, SIGN_MARGIN);
    if (beside) {
      this.openSign(beside.ref);
      return;
    }
    const besideBoard = signAt(boards, world, ratio, SIGN_MARGIN);
    if (besideBoard) {
      this.openPlanAt(besideBoard);
      return;
    }
    this.cancelFeedTarget();
    if (building) {
      this.goToTile(building.door.x, building.door.y);
      return;
    }
    const locked = this.pens.lockedPenAt(world, state);
    if (locked) {
      bus.emit('locked-tap', { penId: locked });
      bus.emit('toast', { text: t('toast.needShop'), icon: 'shop' });
    }
    this.goTo(world);
  }

  /** Tocar el tablón lo abre, desde donde esté ella. Mientras se aprende a jugar, no: va hacia allí. */
  private tapBoard(world: Vec): boolean {
    if (this.tutorialRunning() || !this.board?.hit(world)) return false;
    this.cancelFeedTarget();
    this.openBoard();
    return true;
  }

  /** La puerta del edificio cuya fachada se ha tocado: el tejado se ve encima de lo que hay detrás, pero es el edificio. */
  private buildingAt(world: Vec, ratio: number): { door: Point; foot: number } | null {
    for (const building of [this.shop, this.clinic, this.aquarium]) {
      if (!building) continue;
      const { facade, info } = building;
      const foot = facade.y + facade.height;
      if (rectContains(facade, besideStanding(world, foot, ratio))) return { door: info.door, foot };
    }
    return null;
  }

  /** Un pavo tocado: si toca grano, la cuidadora va a echárselo; si no (antes de 2 minutos), solo abre la cola. */
  private tapPeacock(i: number): void {
    if (this.parkLife.busy(i)) return;
    if (!this.parkLife.canFeed(i)) {
      this.parkLife.fanPeacock(i);
      return;
    }
    const at = this.parkLife.holdPeacock(i);
    if (!at) return;
    this.peacockTarget = i;
    const aside = feedingTile(this.grid, worldToTile(at, TILE_SIZE), worldToTile(this.keeper, TILE_SIZE));
    this.peacockAside = aside !== null;
    if (!(aside ? this.goToTile(aside.x, aside.y) : this.goTo(at))) this.stopWalking();
  }

  /** Va hacia un pavo: al llegar, le echa el grano; si no hay camino o se para lejos, el pavo sigue a lo suyo. */
  private watchPeacock(): void {
    const i = this.peacockTarget;
    if (i === null) return;
    const at = this.parkLife.peacockPos(i);
    const pos = this.keeperPosition();
    const far = at ? Math.hypot(at.x - pos.x, at.y + 6 - pos.y) : Infinity;
    if (this.peacockAside ? this.route.length === 0 && far <= PEACOCK_FEED_REACH : far <= FEED_REACH) {
      this.peacockTarget = null;
      this.stopWalking();
      this.keeper.stop();
      this.parkLife.feedPeacock(i, pos);
      return;
    }
    if (this.route.length === 0) this.dropPeacockTarget();
  }

  private dropPeacockTarget(): void {
    if (this.peacockTarget === null) return;
    this.peacockTarget = null;
    this.parkLife.releasePeacock();
  }

  /** Parque (para pruebas): ardillas y pavos, sacar una ardilla, dónde tocarlos, reloj falso y traer un pavo. */
  parkSnapshot(): ReturnType<ParkLife['snapshot']> {
    return this.parkLife.snapshot();
  }

  spawnSquirrel(): boolean {
    return this.parkLife.spawnSquirrel(this.cameras.main.worldView);
  }

  squirrelScreenPos(): Vec | null {
    const at = this.parkLife.squirrelPos();
    return at ? this.worldToScreen(at) : null;
  }

  peacockScreenPos(i: number): Vec | null {
    const at = this.parkLife.peacockPos(i);
    return at ? this.worldToScreen(at) : null;
  }

  advancePark(ms: number): void {
    this.parkLife.advance(ms);
  }

  bringPeacock(i: number): void {
    this.parkLife.placePeacock(i, this.keeperPosition());
  }

  /** Al llegar junto a un animal: si está sucio, a limpiarlo; si no (o si está malito), a darle de comer. */
  private openAnimal(residentId: string): void {
    if (pickTapScene(getSession().care, residentId) === 'clean') this.openClean(residentId);
    else this.openFeed(residentId);
  }

  private openClean(residentId: string): void {
    this.stopWalking();
    this.parkHorse();
    this.feedTarget = null;
    this.pens.hold(residentId);
    sfx.play('tap');
    this.scene.pause();
    const data: CleanSceneData = { residentId };
    this.scene.launch('Clean', data);
  }

  /** Prueba: el dibujo 3D de la cuidadora en el parque, o null si va con el de siempre (para pruebas). */
  keeper3d(): string | null {
    return frame3d(this.onFoot.object);
  }

  /** Prueba: el dibujo 3D de este animal en su recinto (para pruebas). */
  penLion3d(residentId: string): string | null {
    return this.pens.lion3d(residentId);
  }

  private openFeed(residentId: string): void {
    this.stopWalking();
    this.parkHorse();
    this.feedTarget = null;
    this.pens.hold(residentId);
    sfx.play('tap');
    bus.emit('feed-opened', { residentId });
    this.scene.pause();
    const data: FeedSceneData = { residentId };
    this.scene.launch('Feed', data);
  }

  /** Cerca de una puerta, los dibujos de su sala se van cargando. */
  private prepareRooms(tile: Point): void {
    // La clínica y el acuario, solo si ya se puede entrar.
    const doors: [RoomName, Point | null][] = [['tienda', this.shop?.info.door ?? null], ['clinica', getSession().state.clinic ? this.clinicDoorTile() : null], ['acuario', getSession().state.counts[AQUARIUM_PEN] > 0 ? this.aquariumDoorTile() : null]];
    const far = (door: Point | null): number => (door ? Math.hypot(door.x - tile.x, door.y - tile.y) : Infinity);
    const [name, door] = doors.sort((a, b) => far(a[1]) - far(b[1]))[0]!;
    const near = far(door) <= ROOM_NEAR ? name : null;
    if (approachRoom(this, near)) keepPortraits(this, near === 'tienda');
  }

  private openShop(): void {
    this.stopWalking();
    this.parkHorse();
    this.trail.hide();
    bus.emit('shop-opened', {});
    this.scene.pause();
    // Datos vacíos a propósito: Phaser se queda con los del último reinicio (un giro dentro de la tienda)
    // si no se le pasan otros, y la visita nueva parecería la continuación de aquella.
    this.scene.launch('Shop', {});
  }

  /** Abre el mapa del zoo (2.13.0): el mundo queda en pausa debajo (montada, sigue encima del caballo). */
  openPlan(bought = false, from: PlanSceneData['from'] = 'boton'): void {
    if (this.scene.isActive('Plan') || this.busyRiding()) return;
    this.stopWalking();
    this.scene.pause();
    this.scene.launch('Plan', { bought, from } satisfies PlanSceneData);
  }

  private openPlanAt(board: MapBoard): void {
    this.cancelFeedTarget();
    this.openPlan(false, `tablero/${board.id}`);
  }

  /** Para pruebas: los tableros con el mapa, y dónde queda en pantalla el centro de cada uno. */
  mapBoardSpots(): { id: MapBoard['id']; x: number; y: number; screen: Vec }[] {
    return (this.mapBoards ?? []).map((b) => {
      const foot = this.worldToScreen(b);
      return { id: b.id, x: b.x, y: b.y, screen: { x: foot.x, y: foot.y - b.height * 0.6 * this.cameras.main.zoomX } };
    });
  }

  /** Abre las hojas de un cartel. Ella se queda donde esté (montada, sigue montada) y al cerrar no sale ningún aviso ni anuncio. */
  openSign(sign: SignRef): void {
    if (this.scene.isActive('Sign') || this.busyRiding()) return;
    this.cancelFeedTarget();
    this.stopWalking();
    this.scene.pause();
    this.scene.launch('Sign', { sign } satisfies SignSceneData);
  }

  /** Para pruebas: el centro de un cartel en pantalla. */
  signScreenPos(kind: SignRef['kind'], id: string): Vec | null {
    const sign = this.signs.find((s) => s.ref.kind === kind && s.ref.id === id);
    if (!sign) return null;
    const foot = this.worldToScreen(sign);
    return { x: foot.x, y: foot.y - sign.height * 0.6 * this.cameras.main.zoomX };
  }

  /** Recintos con algo recién comprado que aún no se ha ido a ver: parpadean en el mapa. */
  newPens(): PenId[] {
    return this.news.list();
  }

  /** Al salir de la tienda con animales nuevos, el mapa se abre solo, si no hay otra ventana. */
  private showBought(): void {
    if (!this.showNews) return;
    this.showNews = false;
    if (this.scene.isActive() && !this.tutorialRunning() && !this.scene.isActive('AdOffer') && !this.scene.isActive('PollNotice')) this.openPlan(true);
  }

  /** Dónde está la cuidadora (px del mundo) y, si va montada, el aspecto del caballo: para el mapa del zoo. */
  planKeeper(): { world: Vec; horseLook: string | null } {
    // A pie con el caballo esperando en la puerta, sale a pie.
    const horse = this.ride && !this.horseWaiting ? findResident(this.ride.residentId)?.resident.look ?? null : null;
    return { world: this.keeperPosition(), horseLook: horse };
  }

  /**
   * Desde el mapa del zoo: la cuidadora va andando (o montada) a la puerta del sitio. Si está cerrado, al llegar sale
   * el aviso de siempre. False si no puede ir (el caballo vuelve al establo) o ya está allí.
   */
  walkToPlace(place: PlanPlace, tile?: Point | null): boolean {
    if (place === 'tienda') return this.walkToShop();
    if (place === 'clinica') return this.walkToClinic();
    if (place === AQUARIUM_PEN) return this.walkToAquarium();
    // Segunda prueba de David (2026-12-20): el tablón y cualquier casilla de camino (andando o montada).
    if (place === 'tablon') return this.walkToTile(this.board?.info.standTile ?? null);
    if (place === 'camino') return this.walkToTile(tile ?? null);
    return this.walkToPen(place);
  }

  /** A una casilla, como al tocar el suelo (también montada). */
  private walkToTile(tile: Point | null): boolean {
    if (!tile || this.busyRiding()) return false;
    this.cancelFeedTarget();
    this.trail.hide();
    return this.goToTile(tile.x, tile.y);
  }

  /** A la puerta de la tienda andando, aunque aún no se haya entrado nunca (sin huellas). */
  walkToShop(): boolean {
    const door = this.shopDoorTile();
    if (!door || this.busyRiding()) return false;
    this.cancelFeedTarget();
    this.trail.hide();
    return this.goToTile(door.x, door.y);
  }

  /** A la casilla de delante de la puerta de un recinto (cerrado: ahí sale el aviso de la tienda). */
  walkToPen(penId: PenId): boolean {
    const at = this.gateApproachTile(penId);
    if (!at || this.busyRiding()) return false;
    this.cancelFeedTarget();
    this.trail.hide();
    return this.goToTile(at.x, at.y);
  }

  /** Abre el tablón: el mundo queda en pausa debajo. */
  openBoard(): void {
    if (!getCommunity() || this.scene.isActive('Board')) return;
    this.stopWalking();
    sfx.play('tap');
    this.scene.pause();
    this.scene.launch('Board');
  }

  boardTile(): Point | null {
    return this.board?.visible ? this.board.info.tile : null;
  }

  boardScreenPos(): Vec | null {
    return this.board?.visible ? this.tileToScreen(this.board.info.standTile) : null;
  }

  boardSparkling(): boolean {
    return this.board?.sparkling() ?? false;
  }


  private stopWalking(): void {
    this.route = [];
    this.marker.setVisible(false);
    this.runs = false;
    this.stick.reset();
    this.standStill();
  }

  /** Pone el mundo al día con el estado: recintos recién abiertos, animales nuevos y por dónde se anda. */
  refresh(): void {
    const state = getSession().state;
    this.pens.release();
    this.pens.syncUnlocks(state);
    this.layGrids(state);
    this.stepOut();
    this.syncVisitors(state);
    this.shop?.sync(state);
    this.clinic?.sync(state);
    this.aquarium?.sync(state);
    this.syncSaddle();
    this.syncPet();
  }

  /** Por dónde se anda con lo que hay comprado: la puerta de un recinto cerrado no se pisa. */
  private layGrids(state: GameState): void {
    this.pathGrid = withLockedGates(this.paths, this.pens.lockedRects(state), TILE_SIZE);
    this.grid = withPenInteriors(this.pathGrid, this.pens.openSpaces(state), TILE_SIZE);
  }

  /** Si se ha quedado donde ya no se pisa (la puerta o el interior de un recinto cerrado), sale a lo más cercano: desde ahí no encontraría camino. */
  private stepOut(): void {
    const at = worldToTile(this.keeper, TILE_SIZE);
    if (isWalkable(this.grid, at.x, at.y)) return;
    const pen = this.pens.penAt(this.keeper);
    const out = (pen && this.gateApproachTile(pen)) ?? nearestStand(this.grid, at);
    if (!out) return;
    const to = tileCenter(out, TILE_SIZE);
    this.stopWalking();
    this.keeper.moveTo(to.x, to.y);
    this.keeper.stop();
  }

  private onResume(_sys: Phaser.Scenes.Systems, data?: { from?: string; clinic?: boolean; ride?: string; go?: PlanPlace | null; tile?: Point | null; bought?: PenId[] }): void {
    if (data?.from === 'shop') this.leaveShop();
    if (data?.from === 'clinic') this.leaveClinic();
    if (data?.from === 'aquarium') this.leaveAquarium();
    this.staff?.settle();
    this.refresh();
    this.remount();
    // Lo visto en el tablón apaga la estrellita.
    this.board?.sync();
    if (data?.ride) {
      // Desde la silla de la comida: se sube a ese caballo, sin anuncios ni avisos por medio.
      this.mount(data.ride, 'comida');
      return;
    }
    if (data?.from === 'plan') {
      // Desde el mapa del zoo: a donde se tocó, sin anuncios ni avisos por medio.
      if (data.go) this.walkToPlace(data.go, data.tile);
      return;
    }
    // De mirar un cartel se vuelve sin más: no es una pausa.
    if (data?.from === 'sign') return;
    if (data?.clinic) {
      // Desde la cruz de un animal malito: a la clínica, sin anuncios ni avisos por medio.
      this.walkToClinic();
      return;
    }
    // Al salir de la tienda, los avisos de lo que acaba de desbloquear (o de lo que ya tenía y nunca se le enseñó):
    // primero ellos, sin anuncio ni otro aviso en esta vuelta.
    if (data?.from === 'shop') {
      this.lessonOffers = 'shop';
      this.lessonOfferWaiting = false;
      // Solo con los menús nuevos: en los de siempre no se abre nada.
      if (newLook() && data.bought?.length) {
        this.news.add(data.bought);
        this.showNews = true;
      }
    }
    if (this.lessonOffersPending()) {
      this.time.delayedCall(AD_OFFER_MS, () => {
        // Si al final no sale, el mapa con lo comprado sale ahora o ya no: más tarde, a destiempo, no.
        if (!this.maybeLessonOffer()) this.showBought();
      });
      return;
    }
    if (this.showNews) {
      // Sin anuncio en esta salida.
      this.time.delayedCall(AD_OFFER_MS, () => this.showBought());
      return;
    }
    // Una pausa natural: se vuelve de dar de comer o de la tienda. De Ajustes, del libro o de «¿Salir?», no.
    // Si en la misma pausa tocan la valoración y el anuncio, va la valoración: el anuncio, en la siguiente.
    if (data?.from === 'shop' || data?.from === 'feed' || data?.from === 'clean') {
      this.time.delayedCall(AD_OFFER_MS, () => {
        if (!this.maybeReview(true)) this.offerAd();
      });
    }
    if (data?.from !== 'notice' && data?.from !== 'board') this.time.delayedCall(NOTICE_MS, () => this.maybeNotice());
  }

  /** Mientras se aprende a jugar no salen anuncios ni avisos: un panel cada vez. */
  private tutorialRunning(): boolean {
    return this.scene.isActive('Tutorial') || this.scene.isActive('TutorialOffer');
  }

  /**
   * La primera vez (también a quien ya jugaba antes de esta versión), el aviso de aprender a jugar.
   * Las pruebas automáticas lo saltan con `?sin-tutorial` (solo en desarrollo).
   */
  private maybeTutorialOffer(): boolean {
    if (getSession().tutorial.offered || !this.scene.isActive() || this.scene.isActive('AdOffer') || this.scene.isActive('PollNotice')) return false;
    if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('sin-tutorial')) return false;
    this.stopWalking();
    this.scene.pause();
    this.scene.launch('TutorialOffer');
    return true;
  }

  /** ¿Hay que ofrecer ya la lección de la limpieza o la de la clínica? */
  private lessonOffersPending(): boolean {
    if (!this.lessonOffers || this.lessonOfferWaiting) return false;
    // Las pruebas automáticas los saltan con `?sin-tutorial`, salvo las suyas (`?sin-tutorial&lecciones`).
    const params = import.meta.env.DEV ? new URLSearchParams(window.location.search) : null;
    if (params?.has('sin-tutorial') && !params.has('lecciones')) return false;
    if (this.dueLessonOffers().length > 0) return true;
    this.lessonOffers = null;
    return false;
  }

  /** Los avisos que faltan; el de montar espera a que haya un caballo sano (sin él no hay silla que enseñar). */
  private dueLessonOffers(): ReturnType<typeof pendingLessonOffers> {
    return pendingLessonOffers(getSession().state, getSession().tutorial).filter((l) => l !== 'montar' || this.saddleReady());
  }

  /** Espera ese rato de juego (con el mapa en pausa no cuenta) y luego ofrece el siguiente aviso. */
  private waitForLessonOffer(ms: number): void {
    this.lessonOfferWaiting = true;
    this.time.delayedCall(ms, () => {
      this.lessonOfferWaiting = false;
      this.maybeLessonOffer();
    });
  }

  /** Las pruebas automáticas no esperan: con `?lecciones=rapido`, un segundo (solo en desarrollo). */
  private lessonDelay(ms: number): number {
    return import.meta.env.DEV && new URLSearchParams(window.location.search).get('lecciones') === 'rapido' ? 1000 : ms;
  }

  /**
   * El aviso de la limpieza o el de la clínica, al salir de la tienda (nunca dentro) o al rato de empezar la partida, y
   * si no hay otro panel abierto;
   * si lo hay, espera. Si salen los dos en la misma visita, primero la limpieza y, al acabar o saltar su lección,
   * el de la clínica.
   */
  private maybeLessonOffer(): boolean {
    if (!this.lessonOffersPending()) return false;
    if (!this.scene.isActive() || this.tutorialRunning() || this.scene.isActive('AdOffer') || this.scene.isActive('PollNotice')) return false;
    const [lesson] = this.dueLessonOffers();
    if (!lesson) return false;
    this.stopWalking();
    this.scene.pause();
    this.scene.launch('TutorialOffer', { lesson } satisfies TutorialOfferSceneData);
    return true;
  }

  /** Para el tutorial: una casilla de camino a unas casillas de la cuidadora, en pantalla. */
  tutorialMoveTarget(): Vec | null {
    const from = worldToTile(this.keeper, TILE_SIZE);
    for (const [dx, dy] of [[0, -4], [4, 0], [-4, 0], [0, 4], [0, -3], [3, 0], [-3, 0], [0, 3], [0, -5], [5, 0], [-5, 0], [0, 5]] as const) {
      if (isWalkable(this.grid, from.x + dx, from.y + dy)) return this.tileToScreen({ x: from.x + dx, y: from.y + dy });
    }
    return null;
  }

  /** Para el tutorial: el animal del zoo más cercano a la cuidadora y dónde está en pantalla. */
  tutorialAnimal(): { residentId: string; screen: Vec } | null {
    const keeper = this.keeperPosition();
    const state = getSession().state;
    let best: { residentId: string; at: Vec; d: number } | null = null;
    for (const penId of PEN_IDS) {
      for (const r of residentsIn(penId, state.counts[penId])) {
        const at = this.pens.positionOf(r.id);
        if (!at) continue;
        const d = Math.hypot(at.x - keeper.x, at.y - keeper.y);
        if (!best || d < best.d) best = { residentId: r.id, at, d };
      }
    }
    return best ? { residentId: best.residentId, screen: this.worldToScreen(best.at) } : null;
  }

  /** Una vez por votación, al llegar al mapa, si no hay otro panel abierto. Si lo hay, espera a otra vuelta. */
  private maybeNotice(): void {
    if (this.tutorialRunning() || getReview()?.open) return;
    // Las demás ventanas (tienda, comer, libro, tablón, ajustes, salir) pausan World, así que aquí isActive() es falso.
    if (!this.scene.isActive() || this.scene.isActive('AdOffer') || this.scene.isActive('PollNotice')) return;
    if (getAds()?.panelOpen) return;
    if (!getCommunity()?.notify()) return;
    this.stopWalking();
    this.scene.pause();
    this.scene.launch('PollNotice');
  }

  /**
   * La valoración en Google Play (spec 2026-11-21-valoracion-en-play): si toca, el mapa queda en pausa debajo de la
   * tarjeta de Google hasta que Play termina (o al tiempo máximo). El juego no dibuja nada. `natural`: se vuelve de
   * comer, limpiar o la tienda.
   */
  private maybeReview(natural: boolean): boolean {
    const review = getReview();
    if (!review || !this.scene.isActive()) return false;
    const session = getSession();
    const tutorialReady =
      session.tutorial.offered && !this.tutorialRunning() && pendingLessonOffers(session.state, session.tutorial).length === 0;
    const panelOpen =
      this.scene.isActive('AdOffer') || this.scene.isActive('PollNotice') || this.scene.isActive('UpdateNotice') || Boolean(getAds()?.panelOpen);
    if (!review.canRequest({ boughtAnimal: boughtAnimal(session.state), tutorialReady, panelOpen, natural })) return false;
    this.stopWalking();
    this.scene.pause();
    // Sin mirar si ya está en pausa: Phaser puede aplicar la pausa después (va en cola) y, si Play contesta en seguida,
    // el mapa se quedaría parado. Reanudar uno que no está en pausa no hace nada.
    void review.request().finally(() => this.scene.resume());
    return true;
  }

  /** Si toca y hay anuncio listo, se ofrece: el mundo queda en pausa debajo del panel. */
  private offerAd(): void {
    if (!this.scene.isActive() || this.tutorialRunning() || getReview()?.open) return;
    if (!getAds()?.canOffer('pausa')) return;
    const data: AdOfferSceneData = { slot: 'pausa', resume: 'World' };
    this.stopWalking();
    this.scene.pause();
    this.scene.launch('AdOffer', data);
  }

  /** Al salir de la tienda la cuidadora aparece delante de la puerta, mirando hacia abajo (y no vuelve a entrar). */
  private leaveShop(): void {
    this.stepOutOf(readShop(this.mapData));
  }

  private leaveAquarium(): void {
    this.atAquariumDoor = false;
    this.stepOutOf(readAquarium(this.mapData));
  }

  private leaveClinic(): void {
    this.atClinicDoor = false;
    this.stepOutOf(readClinic(this.mapData));
  }

  /** Al salir de un edificio, la cuidadora aparece justo debajo de su puerta, mirando hacia abajo. */
  private stepOutOf(shop: ReturnType<typeof readShop>): void {
    if (!shop) return;
    const below = { x: shop.door.x, y: shop.door.y + 1 };
    if (!isWalkable(this.grid, below.x, below.y)) return;
    const x = (shop.door.x + shop.doorWidth / 2) * TILE_SIZE;
    const y = tileCenter(below, TILE_SIZE).y;
    this.stopWalking();
    // El último paso es hacia abajo: así se queda mirando hacia abajo.
    this.keeper.moveTo(x, y - 1);
    this.keeper.moveTo(x, y);
    this.keeper.stop();
    // Luna se quedó curioseando en la tienda: sale con ella.
    if (this.pet) {
      this.pet.moveTo(x + 12, y);
      this.pet.face('down');
    }
    this.petTrail = [];
  }

  /** Luna aparece junto a la cuidadora en cuanto se ha comprado. */
  private syncPet(): void {
    if (this.pet || !getSession().state.luna) return;
    this.pet = new Luna(this, this.keeper.x + 12, this.keeper.y);
    this.pet.cheer();
    this.petTrail = [];
  }

  /** Luna va por el rastro de la cuidadora; si esta entra en un recinto, la espera en la puerta. */
  private updatePet(delta: number): void {
    if (!this.pet) return;
    const keeper = this.keeperPosition();
    const tile = worldToTile(keeper, TILE_SIZE);
    const outside = isWalkable(this.pathGrid, tile.x, tile.y);
    this.pet.waiting = !outside;
    this.pet.lead = this.keeperSpeed();
    this.petTrail = recordTrail(this.petTrail, keeper, outside);
    const step = followTrail({ x: this.pet.x, y: this.pet.y }, this.petTrail, delta, this.petSpeed, ratioOf(this));
    this.petSpeed = petPace(this.petSpeed, this.keeperSpeed(), step.moving, PET_SPEED);
    this.petTrail = step.trail;
    if (step.pos.x !== this.pet.x || step.pos.y !== this.pet.y) this.pet.moveTo(step.pos.x, step.pos.y);
    // Pegada a la cuidadora avanza a tirones (un fotograma sí y otro no): pararla en cada uno cortaba la animación de las patas.
    this.petIdle = step.moving ? 0 : this.petIdle + delta;
    if (this.petIdle >= PET_REST_MS) this.pet.face(facingFromDelta(keeper.x - this.pet.x, keeper.y - this.pet.y, 'down'));
  }

  /** Para pruebas: casilla de la cuidadora. */
  keeperTile(): Point {
    return { x: Math.floor(this.keeper.x / TILE_SIZE), y: Math.floor(this.keeper.y / TILE_SIZE) };
  }

  /**
   * Para pruebas: puntos para recorrer a pie desde donde está la cuidadora todos los caminos (`withPens`
   * false) o el interior de los recintos abiertos (true), con como mucho `maxStep` pasos entre dos.
   */
  tourWaypoints(maxStep: number, withPens: boolean): Point[] {
    const start = this.keeperTile();
    if (!withPens) return tourWaypoints(this.pathGrid, start, maxStep);
    return tourWaypoints(this.grid, start, maxStep, (p) => !isWalkable(this.pathGrid, p.x, p.y));
  }

  /** Para pruebas: piezas que se pisan y se dibujan encima de la cuidadora o de Luna (vacío = bien). */
  walkPropsAbove(): string[] {
    const actors = [this.keeper.object, this.pet?.object].filter((o): o is NonNullable<typeof o> => Boolean(o));
    const above: string[] = [];
    for (const { name, piece } of getWalkPieces()) {
      const bounds = piece.getBounds();
      for (const actor of actors) {
        if (piece.depth >= actor.depth && Phaser.Geom.Intersects.RectangleToRectangle(bounds, actor.getBounds())) above.push(name);
      }
    }
    return above;
  }

  /** Para pruebas: el dibujo que se ve de Luna. */
  luna3d(): string | null {
    return this.pet && frame3d(this.pet.object);
  }

  /** Para pruebas: dónde está Luna en el mapa. */
  petPosition(): Vec | null {
    return this.pet ? { x: this.pet.x, y: this.pet.y } : null;
  }

  /**
   * La silla del establo (segunda prueba de David, 2026-12-20): sobre un tronco, dentro, cerca de la entrada. Va en la
   * primera fila de dentro, pegada a la valla y dos casillas al lado de la puerta (de 2 casillas), para no tapar el
   * paso de los visitantes; `stand` es la casilla de al lado, entre la silla y la puerta, donde la cuidadora la coge.
   */
  private stableSpots(): { approach: Point; saddle: Point; stand: Point } | null {
    const gate = readGates(this.mapData).find((g) => g.penId === HORSE_PEN);
    const approach = this.gateApproachTile(HORSE_PEN);
    if (!gate || !approach) return null;
    const inward = { x: gate.tile.x - approach.x, y: gate.tile.y - approach.y };
    const across = inward.y !== 0 ? { x: 1, y: 0 } : { x: 0, y: 1 };
    // Dos filas más adentro que la primera: pegada a la valla, la silla la pisaba (David, 2026-12-21).
    const row = { x: gate.tile.x + inward.x * 3, y: gate.tile.y + inward.y * 3 };
    return {
      approach,
      saddle: { x: row.x - across.x * 2, y: row.y - across.y * 2 },
      stand: { x: row.x - across.x, y: row.y - across.y },
    };
  }

  /** La silla sobre su tronco, dentro del establo. */
  private buildFenceSaddle(): Phaser.GameObjects.Image | null {
    const spots = this.stableSpots();
    if (!spots) return null;
    const at = tileCenter(spots.saddle, TILE_SIZE);
    // El tronco apoya las patas en el borde de abajo de su casilla.
    const foot = at.y + TILE_SIZE / 2;
    const image = parkPiece(this, 'silla_caballete', at.x, foot) ?? standUp(saddleStandImage(this, at.x, foot)).setOrigin(0.5, 1);
    return image.setDepth(depthForY(foot)).setVisible(this.saddleReady());
  }

  /** Con el establo y algún caballo sano. Malitos todos, no hay silla, como en la pantalla de su comida. */
  private saddleReady(): boolean {
    return hasRideableHorse(getSession().state, getSession().care);
  }

  private syncSaddle(): void {
    this.fenceSaddle?.setVisible(this.saddleReady());
  }

  /** Tocar la silla del establo: la cuidadora entra hasta ella y se sube al caballo más cercano. */
  private walkToSaddle(): void {
    const spots = this.stableSpots();
    if (!spots) return;
    this.cancelFeedTarget();
    this.toSaddle = true;
    this.goToTile(spots.stand.x, spots.stand.y);
  }

  /** Ha llegado a la silla de la valla (o no hay camino): se sube al caballo sano más cercano a la silla. */
  private watchSaddle(): void {
    if (!this.toSaddle || this.route.length > 0 || this.mounting) return;
    this.toSaddle = false;
    const spots = this.stableSpots();
    if (!spots || !this.fenceSaddle) return;
    const here = this.keeperPosition();
    const stand = tileCenter(spots.stand, TILE_SIZE);
    if (Math.hypot(here.x - stand.x, here.y - stand.y) > TILE_SIZE * 1.5) return;
    const healthy = (id: string): boolean => isRideable(getSession().care, id);
    const horse = nearestHorse(this.pens.horsesIn(HORSE_PEN).filter((h) => healthy(h.id)), { x: this.fenceSaddle.x, y: this.fenceSaddle.y });
    // Ninguno libre: el que pasea un visitante o el que vuelve solo al establo (tocar la silla siempre responde).
    const called = horse ?? this.pens.callHorse(HORSE_PEN, { x: this.fenceSaddle.x, y: this.fenceSaddle.y }, healthy);
    if (called) this.mount(called, 'valla');
  }

  /** Para pruebas: la silla de la valla, en el mapa y en pantalla (null sin el establo). */
  fenceSaddleTile(): Point | null {
    return this.fenceSaddle?.visible ? (this.stableSpots()?.saddle ?? null) : null;
  }

  fenceSaddleScreenPos(): Vec | null {
    if (!this.fenceSaddle?.visible) return null;
    const c = this.fenceSaddle.getCenter();
    // El centro, contado hacia arriba desde sus patas.
    const foot = this.fenceSaddle.y;
    return this.worldToScreen({ x: c.x ?? this.fenceSaddle.x, y: foot + ((c.y ?? foot) - foot) / ratioOf(this) });
  }

  /** Velocidad de la cuidadora: a pie (andando o corriendo), al trote en 3D o, con el dibujo de siempre, montada (1,6 ×) o de vuelta al establo al galope. */
  keeperSpeed(): number {
    if (!this.ride || this.horseWaiting) return Math.max(KEEPER_SPEED, this.pace);
    if (this.mounted?.in3d) return TROT_SPEED;
    return KEEPER_SPEED * (this.ride.returning ? RETURN_SPEED : RIDE_SPEED);
  }

  /** El caballo se acerca, ella se sube o vuelve al establo: no atiende a toques ni botones. */
  private busyRiding(): boolean {
    return this.mounting || (this.ride?.returning ?? false);
  }

  /** Los dibujos de montar tardan demasiado: ya puede irse a otro sitio. */
  private tiredOfWaiting(): boolean {
    return this.mounting && this.sheetsSince !== null && this.time.now - this.sheetsSince >= SHEETS_PATIENCE_MS;
  }

  private onStep(_time: number, delta: number): void {
    if (this.ride) this.ride = tickRide(this.ride, delta);
  }

  /** Montada: al acabarse el tiempo, de vuelta al establo; al llegar, se baja. */
  private watchRide(): void {
    const ride = this.ride;
    if (!ride || this.mounting) return;
    if (!ride.returning && rideExpired(ride) && this.horseWaiting) this.sendHorseHome('tiempo');
    else if (!ride.returning && rideExpired(ride)) this.dismount('tiempo');
    else if (ride.returning && this.route.length === 0) this.finishRide();
  }

  /**
   * La cuidadora se sube a un caballo del establo (2.13.0): desde la silla de su comida o la de la valla. Si ya iba
   * montada en otro, ese vuelve a su recinto y el tiempo empieza de nuevo. False si no se puede.
   */
  mount(residentId: string, via: RideVia): boolean {
    if (!canRide(getSession().state) || !isRideable(getSession().care, residentId) || this.busyRiding()) return false;
    if (this.ride?.residentId === residentId) return false;
    const look = findResident(residentId)!.resident.look;
    const from = this.pens.positionOf(residentId);
    if (!from) return false;
    if (this.ride) {
      bus.emit('ride-ended', { reason: 'cambio', minutes: rideMinutes(this.ride) });
      this.leaveHorse();
    }
    this.pens.lend(residentId);
    this.stopWalking();
    this.cancelFeedTarget();
    this.ride = startRide(residentId, via);
    bus.emit('ride-started', { residentId, via });
    const mount = new Mount(this, this.onFoot, look, from.x, from.y, false, mountedPiece(look), 'cuidadora');
    this.mounted = mount;
    this.mounting = true;
    // El caballo llega justo donde está ella (por donde se anda) y se sube de un salto.
    const to = { x: this.onFoot.x, y: this.onFoot.y };
    const step = { ...from };
    this.tweens.add({
      targets: step,
      x: to.x,
      y: to.y,
      duration: Math.min(MOUNT_APPROACH_MS, Math.hypot(to.x - from.x, to.y - from.y) * 8 + 1),
      onUpdate: () => mount.approach(step.x, step.y),
      onComplete: () => {
        mount.stop();
        this.keeper = mount;
        this.cameras.main.startFollow(mount.object, true);
        this.sheetsSince = this.time.now;
        mount.prepared(
          () => {
            if (this.mounted !== mount) return;
            this.sheetsSince = null;
            mount.hop(() => {
              this.mounting = false;
            });
          },
          // Sin sus dibujos no hay paseo: el caballo se vuelve al establo y ella sigue a pie.
          () => {
            if (this.mounted === mount) this.sendHorseHome('boton');
          },
        );
      },
    });
    return true;
  }

  /** El caballo vuelve al establo con ella encima (se acabó el tiempo o el botón de la silla). */
  dismount(reason: Exclude<RideEnd, 'cambio'>): void {
    if (!this.ride || this.ride.returning || this.mounting) return;
    if (this.horseWaiting) {
      this.sendHorseHome(reason);
      return;
    }
    this.rideEnd = reason;
    this.ride = { ...this.ride, returning: true };
    this.cancelFeedTarget();
    this.trail.hide();
    const home = this.gateApproachTile(HORSE_PEN);
    if (!home || !this.goToTile(home.x, home.y)) this.finishRide();
  }

  /** Ha llegado al establo: se baja y el caballo entra en su recinto. */
  private finishRide(): void {
    if (!this.ride) return;
    bus.emit('ride-ended', { reason: this.rideEnd, minutes: rideMinutes(this.ride) });
    this.leaveHorse();
  }

  /** Ella está a pie lejos del caballo (dentro de un recinto o edificio): el caballo vuelve solo al establo. */
  private sendHorseHome(reason: Exclude<RideEnd, 'cambio'>): void {
    if (!this.ride) return;
    bus.emit('ride-ended', { reason, minutes: rideMinutes(this.ride) });
    this.leaveHorse();
  }

  /** Se baja donde está: ella de pie y el caballo de vuelta a su recinto. Si ya iba a pie, sigue donde esté. */
  private leaveHorse(): void {
    const mount = this.mounted;
    const ride = this.ride;
    const onFootAlready = this.horseWaiting || (mount !== null && this.keeper !== mount);
    this.ride = null;
    this.mounted = null;
    this.mounting = false;
    this.sheetsSince = null;
    this.horseWaiting = false;
    this.wentIn = false;
    if (!mount || !ride) return;
    const at = { x: mount.x, y: mount.y };
    const person = { x: this.onFoot.x, y: this.onFoot.y };
    mount.release();
    mount.destroy();
    this.keeper = this.onFoot;
    if (onFootAlready) {
      this.onFoot.moveTo(person.x, person.y + 1);
      this.onFoot.moveTo(person.x, person.y);
    } else {
      this.onFoot.moveTo(at.x, at.y - 1);
      this.onFoot.moveTo(at.x, at.y);
      this.stopWalking();
    }
    this.onFoot.stop();
    this.cameras.main.startFollow(this.onFoot.object, true);
    this.pens.giveBack(ride.residentId, at);
  }

  /** Para pruebas: ¿se ve la cuidadora a pie? */
  keeperVisible(): boolean {
    return this.onFoot.object.visible;
  }

  /** Para pruebas: cómo se ve la cuidadora montada (null si no monta). */
  riderLook(): ReturnType<Mount['debugLook']> | null {
    return this.mounted?.debugLook() ?? null;
  }

  /** ¿Puede pisar el caballo este punto? Caminos y su establo, nunca otro recinto ni la puerta de un edificio. */
  private horseMayStand(pos: Vec): boolean {
    const tile = worldToTile(pos, TILE_SIZE);
    const doors = [readShop(this.mapData), readClinic(this.mapData), readAquarium(this.mapData)];
    return horseMayStep({
      // La puerta de un recinto es camino, pero está en la cerca: el caballo se queda fuera.
      onPath: isWalkable(this.pathGrid, tile.x, tile.y) && this.pens.penAt(pos) === null,
      inStable: this.pens.contains(HORSE_PEN, pos),
      onDoor: doors.some((d) => d !== null && isShopDoor(d, tile)),
    });
  }

  /** Para pruebas: el caballo de la montura. */
  rideHorse(): { x: number; y: number; waiting: boolean; inPen: boolean; pen: string | null; onDoor: boolean } | null {
    const m = this.mounted;
    if (!m) return null;
    const tile = worldToTile(m, TILE_SIZE);
    const doors = [readShop(this.mapData), readClinic(this.mapData), readAquarium(this.mapData)];
    return {
      x: m.x,
      y: m.y,
      waiting: this.horseWaiting,
      inPen: this.pens.penAt(m) !== null && !this.pens.contains(HORSE_PEN, m),
      pen: this.pens.penAt(m),
      onDoor: doors.some((d) => d !== null && isShopDoor(d, tile)),
    };
  }

  /** Para pruebas: ¿va sentada en el caballo? */
  riderSeated(): boolean {
    return (this.mounted?.seated ?? false) && !this.mounting;
  }

  /** Montada, al entrar en un sitio (tienda, clínica, acuario, comida, limpieza) se baja y el caballo la espera. */
  private parkHorse(): void {
    if (this.mounted && !this.mounting && this.keeper === this.mounted) this.mounted.park();
  }

  /** Al salir, vuelve a subir de un salto. */
  private remount(): void {
    const m = this.mounted;
    if (!m || this.mounting || m.seated || !this.ride) return;
    // Se acabó el tiempo mientras estaba dentro: el caballo vuelve solo y ella sigue a pie.
    if (!this.ride.returning && rideExpired(this.ride)) {
      // Aparcado a su lado (dando de comer en el establo), ella se queda donde estaba el caballo, que seguro que es
      // sitio por donde se anda: a su lado podía caer en la valla y no salir de allí.
      this.sendHorseHome('tiempo');
      return;
    }
    // Sale de un edificio junto al caballo: se sube. Dentro de un recinto (de la comida) o lejos del caballo (cerrar
    // Ajustes, el mapa, volver a la aplicación), sigue a pie.
    if (this.horseWaiting) {
      const near = Math.hypot(this.onFoot.x - m.x, this.onFoot.y - m.y) <= HORSE_REACH_AT_DOOR;
      if (near && this.horseMayStand(this.onFoot)) this.hopOn(m);
      return;
    }
    m.hop();
  }

  /** Para pruebas: la montura en curso. */
  riding(): { residentId: string; via: RideVia; elapsedMs: number; returning: boolean } | null {
    return this.ride ? { ...this.ride } : null;
  }

  /** Para pruebas: reloj falso de la montura. */
  advanceRide(ms: number): void {
    if (this.ride) this.ride = { ...this.ride, elapsedMs: this.ride.elapsedMs + ms };
  }

  /** Para pruebas: los caballos que están en el establo. */
  horsesInStable(): string[] {
    return this.pens.horsesIn(HORSE_PEN).map((h) => h.id);
  }

  /** Delante de algo grande que ver (la cascada), la cámara se aleja y sube para que quepa entero; al irse, vuelve. */
  private lookAround(): void {
    if (this.lookouts.length === 0) return;
    const { width, height } = this.scale;
    const ratio = groundRatio(window.location.search, import.meta.env.DEV);
    const at = this.keeperPosition();
    const camera = this.cameras.main;
    for (const spot of this.lookouts) {
      const view = lookoutView(at, spot, { width, height }, computeZoom(width, height), ratio);
      if (!view) continue;
      this.looking = true;
      camera.setZoom(view.zoom, view.zoom * ratio).setFollowOffset(at.x - view.x, at.y - view.y);
      return;
    }
    if (!this.looking) return;
    this.looking = false;
    camera.setFollowOffset(0, 0);
    this.applyZoom();
  }

  private applyZoom(): void {
    const zoom = computeZoom(this.scale.width, this.scale.height);
    this.cameras.main.setZoom(zoom, zoom * groundRatio(window.location.search, import.meta.env.DEV));
    this.pens?.setZoom(zoom);
  }
}
