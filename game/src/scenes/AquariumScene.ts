import * as Phaser from 'phaser';
import { getArt, idleFrame, propKey as propTexture, visitorKey, walkAnimKey } from '../art/art';
import { MAPS } from '../config';
import { VISITOR_ROTATE_MS, glassDolphins, initialRoomVisitors, roomArrived, roomChange, roomLeft, type RoomVisitor } from '../core/aquariumRoom';
import { facingFromDelta, type Facing } from '../core/facing';
import type { CosaName } from '../core/cosas';
import { inJoystickZone } from '../core/joystick';
import { tileCenter, type Vec } from '../core/movement';
import { findPath, type Point, type WalkGrid } from '../core/pathfinding';
import { aquariumInterior, aquariumSpots } from '../core/roomSpots';
import { onDoorMat, pickShopSpot } from '../core/shopWalk';
import { getProperty, readAquariumInterior, type AquariumInterior, type InteriorSpots, type TiledMap } from '../core/tiledmap';
import { AQUARIUM_PEN, PENS } from '../data/pens';
import { sfx } from '../systems/audio';
import { bus } from '../systems/events';
import { joystickState } from '../systems/joystickState';
import { getSession } from '../systems/session';
import { cosa } from '../ui/cosas';
import { addCloseBadge, restartOnResize } from '../ui/widgets';
import { trackOwnTouches } from '../ui/ownTouch';
import { RoomFigure, roomCards } from '../world/RoomFigure';
import { awaitRoom, roomPlan } from '../world/roomArt';
import { ShopInterior } from '../world/ShopInterior';
import { ShopKeeperWalker } from '../world/ShopKeeperWalker';
import { ShopPet } from '../world/ShopPet';
import { DOLPHIN_ROWS, dolphinLookKey, addTankBackground } from '../world/tankArt';
import { Dolphin3d, holdGlass, tank3d, tankImage } from '../world/tank3d';
import { JUMP_MS, type Dolphin } from '../core/tank';
import type { TankSceneData } from './TankScene';

/** Si el dedo se desplaza más que esto entre pulsar y soltar, no es un toque. */
const TAP_MAX_DISTANCE = 12;
/** A esta distancia (px del interior) del sitio del cristal, se abre la pecera. */
const GLASS_REACH = 18;
/** El cristal grande de la sala de siempre, en px del interior (pared de fondo, casillas 6 a 13). El de la sala en 3D lo dice su plano. */
const GLASS: { x: number; y: number; w: number; h: number } = { x: 96, y: 6, w: 128, h: 54 };
/** Delfines del cristal: la mitad de su dibujo de la pecera (24×16 px de interior) y su velocidad (px de interior/s). */
const GLASS_DOLPHIN_SCALE = 0.5;
const GLASS_DOLPHIN_SPEED = 16;
/** Cada cuánto salta uno de los del cristal (ms) y cuánto dura el salto. */
const GLASS_JUMP_MS = { min: 5000, max: 10000 } as const;
const GLASS_JUMP_DURATION = 1100;
/** Lo que les sale a los visitantes cuando salta un delfín. */
const REACTIONS = ['😮', '🤩', '😄', '👏'] as const;
const FACES: readonly CosaName[] = ['sorprendida', 'ojos_estrella', 'contenta', 'encantada'];
/** La sala lisa, si no llegan sus dibujos. */
const PLAIN = { wall: 0x17507a, skirting: 0x1b4a6b, floor: 0x1d3f5a };
const PLAIN_WATER = 0x2c9ccb;
/** En 3D: lo que mide un delfín del cristal (su cuadro, px de la sala), y cuánto más grandes que en el parque salen los visitantes. Van con sus colores. */
const GLASS_DOLPHIN_W = 30;
const PEOPLE_ZOOM = 38 / 35;
const OWN_COLORS = 0xffffff;
/** Los visitantes de la sala andan a esta velocidad (px de la sala por segundo), como los del zoo. */
const PERSON_SPEED = 30;

/** Un delfín del cristal, de lado, que va y viene; a veces salta hasta la superficie. */
interface GlassDolphin {
  obj: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite | Phaser.GameObjects.Text;
  /** El mismo, en 3D. */
  solid?: Dolphin3d;
  /** Hoja de su dibujo, o null (emoji). */
  key: string | null;
  x: number;
  lane: number;
  dir: 1 | -1;
  phase: number;
  /** Momento (ms de la escena) en que empezó a saltar, o null. */
  jumpAt: number | null;
}

type WasdKeys = Record<'W' | 'A' | 'S' | 'D', Phaser.Input.Keyboard.Key>;

export interface AquariumSceneData {
  keeper?: Vec;
}

/** Lo que falta para usar el interior de la tienda: sin tendero ni peanas; las plantas de las esquinas. */
function toInteriorSpots(map: TiledMap | null, inside: AquariumInterior): InteriorSpots {
  const decos: InteriorSpots['decos'] = [];
  for (const layer of map?.layers ?? []) {
    if (layer.type !== 'objectgroup') continue;
    for (const o of layer.objects) {
      const kind = o.type || o.class;
      const piece = getProperty(o.properties, 'pieza');
      if (kind !== 'deco') continue;
      if (typeof piece !== 'string') continue;
      decos.push({ piece, x: o.x, y: o.y, z: 0, flat: false });
    }
  }
  return { shopkeeper: { x: -100, y: -100 }, pedestals: [], door: inside.door, doorTile: inside.doorTile, decos };
}

const FALLBACK: AquariumInterior = {
  door: { x: 160, y: 186 },
  doorTile: { x: 10, y: 11 },
  windows: [{ x: 160, y: 88, tile: { x: 10, y: 5 }, tank: 'delfines' }],
  benches: [],
  visitors: [],
};

/**
 * El acuario por dentro (2.13.0): una sala oscura y azul, con el cristal grande de los delfines en la pared, dos
 * bancos y visitantes a contraluz. La cuidadora anda como en la tienda y, al llegar al cristal (o al tocarlo), se
 * abre la pecera (`TankScene`).
 */
export class AquariumScene extends Phaser.Scene {
  /** ¿El dedo bajó aquí, y no en una ventana que se acaba de cerrar? */
  private ownTouch!: (pointer: Phaser.Input.Pointer) => boolean;
  private interior!: ShopInterior;
  private inside!: AquariumInterior;
  private keeper!: ShopKeeperWalker;
  private backdrop!: Phaser.GameObjects.Rectangle;
  private grid!: WalkGrid;
  private pet: ShopPet | null = null;
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd?: WasdKeys;
  private restored: Vec | null = null;
  private entering = false;
  private armed = false;
  private closing = false;
  /** El cristal abre la pecera al llegar; tras cerrarla, hasta que la cuidadora se aparte, no. */
  private glassArmed = true;
  private goingToGlass = false;
  private glassCenter: Vec = { x: 0, y: 0 };
  /** El cristal en pantalla (para los delfines). */
  private glassBox = { x: 0, y: 0, w: 0, h: 0 };
  /** El cristal en px de la sala. */
  private glass: typeof GLASS = GLASS;
  private dolphins: GlassDolphin[] = [];
  private jumpClock = 0;
  /** Visitantes delante del cristal (revisión de David): de 1 a 3, rotando. */
  private roomPeople: RoomVisitor[] = [];
  /** El dibujo de cada visitante, por su número. */
  private peopleObjects = new Map<number, Phaser.GameObjects.Sprite | Phaser.GameObjects.Container>();
  /** Los que ya van andando hacia la puerta (para no mandarlos dos veces). */
  private peopleLeaving = new Set<number>();
  private nextPersonId = 100;
  /** Luz y burbujas del cristal. */
  private glassLife: Phaser.GameObjects.GameObject[] = [];
  private peopleClock = 0;
  /** Cuánto sobresale la cabeza de cada visitante por encima de sus pies (px de pantalla), para su carita. */
  private headHeight = new Map<Phaser.GameObjects.GameObject, number>();
  /** Los visitantes en 3D, por el punto que los mueve. */
  private figures = new Map<Phaser.GameObjects.GameObject, RoomFigure>();
  private reactions = 0;

  constructor() {
    super('Aquarium');
  }

  init(data?: AquariumSceneData): void {
    this.restored = data?.keeper ?? null;
    this.entering = false;
    this.armed = false;
    this.closing = false;
    this.glassArmed = true;
    this.goingToGlass = false;
    this.pet = null;
    this.dolphins = [];
    this.roomPeople = [];
    this.peopleObjects = new Map();
    this.peopleLeaving = new Set();
    this.nextPersonId = 100;
    this.glassLife = [];
    this.headHeight = new Map();
    this.figures = new Map();
    this.reactions = 0;
  }

  /** Hasta que no estén sus dibujos no se abre la puerta: se sigue viendo el parque. */
  preload(): void {
    awaitRoom(this, 'acuario', [holdGlass(this, this.looks())]);
  }

  /** El aspecto de cada delfín del cristal. */
  private looks(): string[] {
    const { residents } = PENS[AQUARIUM_PEN];
    return Array.from({ length: glassDolphins(getSession().state.counts[AQUARIUM_PEN]) }, (_, i) => residents[i % residents.length]!.look);
  }

  create(): void {
    this.ownTouch = trackOwnTouches(this);
    const { width, height } = this.scale;
    this.backdrop = this.add.rectangle(0, 0, width, height, 0x070d18).setOrigin(0).setDepth(-2000).setInteractive();
    const cached = this.cache.tilemap.get(MAPS.aquarium) as { data?: TiledMap } | undefined;
    const map = cached?.data ?? null;
    const plan = roomPlan('acuario');
    const spots = plan && aquariumSpots(plan);
    this.inside = plan && spots ? aquariumInterior(plan, spots) : ((map ? readAquariumInterior(map) : null) ?? FALLBACK);
    this.glass = spots?.glass ?? GLASS;
    this.interior = new ShopInterior(this, map, { room: 'aquarium', spots: toInteriorSpots(map, this.inside), sala: { name: 'acuario', plain: PLAIN } });
    this.grid = this.interior.grid;
    this.drawGlass();
    // En 3D los bancos vienen con la sala.
    if (!this.interior.room) for (const b of this.inside.benches) this.drawBench(b);
    this.roomPeople = initialRoomVisitors(Math.random, this.inside.visitors.length, this.visitorLooks());
    this.syncPeople();
    this.peopleClock = this.nextPeopleChange();
    this.jumpClock = Phaser.Math.Between(GLASS_JUMP_MS.min, GLASS_JUMP_MS.max);

    const start = this.restored ?? tileCenter(this.interior.spots.doorTile, 16);
    this.keeper = new ShopKeeperWalker(this, this.interior, this.grid, start);
    this.armed = !onDoorMat(start, this.interior.spots.door);
    if (this.restored) this.glassArmed = !this.nearGlass(start);
    if (getSession().state.luna) this.spawnPet(this.restored ? 'anywhere' : 'door');
    this.interior.doorMat(() => this.onDoorTap());
    const badge = addCloseBadge(this, width - 16 - 32, 16 + 32, () => this.close(), 56).setDepth(4000);
    const hideBadge = (): void => void badge.setVisible(false);
    const showBadge = (): void => void badge.setVisible(true);
    this.events.on(Phaser.Scenes.Events.PAUSE, hideBadge);
    this.events.on(Phaser.Scenes.Events.RESUME, showBadge);

    const keyboard = this.input.keyboard;
    if (keyboard) {
      this.cursors = keyboard.createCursorKeys();
      this.wasd = keyboard.addKeys('W,A,S,D') as WasdKeys;
      keyboard.on('keydown-ESC', this.close, this);
    }
    this.input.on(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this);
    this.events.on(Phaser.Scenes.Events.RESUME, this.onResume, this);
    restartOnResize(this, () => ({ keeper: this.keeper.feet }) satisfies AquariumSceneData);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off(Phaser.Scenes.Events.PAUSE, hideBadge);
      this.events.off(Phaser.Scenes.Events.RESUME, showBadge);
      this.input.keyboard?.off('keydown-ESC', this.close, this);
      this.input.off(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this);
      this.events.off(Phaser.Scenes.Events.RESUME, this.onResume, this);
    });
    if (!this.restored) this.enter();
    // Cambia el tamaño con la pecera abierta: el acuario se rehace debajo y sigue en pausa.
    if (this.scene.isActive('Tank')) this.scene.pause();
  }

  update(_time: number, delta: number): void {
    if (this.closing) return;
    this.updateGlass(delta);
    this.peopleClock -= delta;
    if (this.peopleClock <= 0) this.rotatePeople();
    const direction = this.inputDirection();
    if (direction.x !== 0 || direction.y !== 0) {
      this.entering = false;
      this.goingToGlass = false;
    }
    this.keeper.update(delta, direction);
    this.pet?.update(delta, this.petInterests());
    if (this.entering && !this.keeper.hasRoute) {
      this.entering = false;
      this.keeper.face('up');
    }
    const feet = this.keeper.feet;
    const near = this.nearGlass(feet);
    if (!near) this.glassArmed = true;
    else if (this.glassArmed && !this.entering) {
      this.goingToGlass = false;
      this.keeper.stopRoute();
      this.keeper.face('up');
      this.openTank();
      return;
    }
    if (!onDoorMat(feet, this.interior.spots.door)) this.armed = true;
    else if (this.armed && !this.entering) this.close();
  }

  private nearGlass(feet: Vec): boolean {
    const w = this.inside.windows[0];
    return Boolean(w && Math.hypot(feet.x - w.x, feet.y - w.y) <= GLASS_REACH);
  }

  private enter(): void {
    this.cameras.main.fadeIn(300, 0, 0, 0);
    sfx.play('campanita');
    const door = tileCenter(this.interior.spots.doorTile, 16);
    this.keeper.walkIn({ x: door.x, y: door.y + 22 }, [door, this.interior.room ? this.interior.entry : { x: this.interior.entry.x - 32, y: this.interior.entry.y - 10 }]);
    this.entering = true;
    bus.emit('aquarium-opened', { dolphins: getSession().state.counts[AQUARIUM_PEN] });
  }

  close(): void {
    if (!this.scene.isActive() || this.closing) return;
    this.closing = true;
    bus.emit('aquarium-closed', {});
    this.cameras.main.fadeOut(180, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.stop();
      this.scene.resume('World', { from: 'aquarium' });
    });
  }

  /** Abre la pecera de los delfines encima; el acuario queda en pausa debajo. */
  openTank(): void {
    if (this.closing) return;
    this.glassArmed = false;
    sfx.play('tap');
    this.scene.pause();
    const data: TankSceneData = { tank: 'delfines' };
    this.scene.launch('Tank', data);
  }

  private onResume(): void {
    this.glassArmed = !this.nearGlass(this.keeper.feet) ? true : false;
  }

  // --- Dibujo ---

  /**
   * El cristal grande: la pecera de David (o agua en franjas sin ella), luz moviéndose, burbujas y los delfines que
   * se tienen, de lado y en pequeño, con su dibujo de la pecera.
   */
  private drawGlass(): void {
    const s = this.interior.layout.scale;
    const tl = this.interior.screen(this.glass);
    const w = this.glass.w * s;
    const h = this.glass.h * s;
    this.glassBox = { x: tl.x, y: tl.y, w, h };
    if (this.interior.room) this.drawGlass3d(tl, w, h);
    else this.drawGlassFlat(tl, w, h);
    this.glassCenter = { x: tl.x + w / 2, y: tl.y + h / 2 };
    // Rayos de luz moviéndose.
    for (let i = 0; i < 3; i++) {
      const ray = this.add.rectangle(tl.x + (0.16 + i * 0.31) * w, tl.y, 8 * s, h, 0xffffff, 0.1).setOrigin(0.5, 0).setAngle(12).setDepth(-920);
      this.tweens.add({ targets: ray, x: ray.x + 14 * s, alpha: 0.03, duration: 2600 + i * 500, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      this.glassLife.push(ray);
    }
    // Segunda prueba de David: también, más suave, burbujas que suben por el cristal.
    for (let i = 0; i < 5; i++) {
      const b = this.add.circle(tl.x + w * (0.12 + i * 0.19), tl.y + h - 2 * s, Math.max(1, s), 0xe3f6ff, 0.45).setDepth(-919);
      this.tweens.add({ targets: b, y: tl.y + 3 * s, alpha: 0.1, duration: 4200 + (i % 3) * 800, delay: i * 700, repeat: -1 });
      this.glassLife.push(b);
    }
    // Los delfines que se tienen (como mucho 4), cada uno con su dibujo y a su altura.
    const residents = PENS[AQUARIUM_PEN].residents;
    const count = glassDolphins(getSession().state.counts[AQUARIUM_PEN]);
    for (let i = 0; i < count; i++) {
      const key = dolphinLookKey(this, residents[i % residents.length]!.look);
      const lane = tl.y + h * (0.32 + 0.14 * i);
      const x = tl.x + w * (0.2 + 0.2 * i);
      const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
      const solid = Dolphin3d.add(this, this.looks()[i]!, GLASS_DOLPHIN_W * s, true, { vx: dir }, i);
      if (solid) {
        solid.image.setDepth(-930 + i * 0.1);
        this.dolphins.push({ obj: solid.image, solid, key: solid.image.texture.key, x, lane, dir, phase: i * 1.7, jumpAt: null });
        continue;
      }
      const obj = key
        ? this.add.sprite(x, lane, key, DOLPHIN_ROWS.nada * 4).setScale(s * GLASS_DOLPHIN_SCALE)
        : this.add.text(x, lane, '🐬', { fontSize: `${Math.round(10 * s)}px` }).setOrigin(0.5);
      obj.setDepth(-930 + i * 0.1);
      this.dolphins.push({ obj, key, x, lane, dir, phase: i * 1.7, jumpAt: null });
    }
    // Burbujas.
    for (let i = 0; i < 6; i++) {
      const b = this.add.circle(tl.x + (0.08 + i * 0.156) * w, tl.y + h - 2 * s, 1.2 * s, 0xe3f6ff, 0.8).setDepth(-925);
      this.tweens.add({ targets: b, y: tl.y + 3 * s, duration: 3000 + i * 400, delay: i * 500, repeat: -1 });
    }
    // Tocar el cristal: la cuidadora va hasta él (y al llegar se abre la pecera).
    const zone = this.add.zone(tl.x + w / 2, tl.y + h / 2, w, h + 30 * s).setDepth(3000).setInteractive({ useHandCursor: true });
    zone.on('pointerup', (pointer: Phaser.Input.Pointer) => this.onGlassTap(pointer));
    // La luz del agua sobre el suelo, delante del cristal. En 3D viene con la sala.
    if (this.interior.room) return;
    const pool = this.add.ellipse(tl.x + w / 2, tl.y + h + 30 * s, w * 1.1, 34 * s, 0x5ab4ff, 0.12).setDepth(-900).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: pool, alpha: 0.05, scaleX: 0.95, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  }

  /** El cristal en 3D: su agua ya montada; el marco viene con la sala. Sin ella, azul liso. */
  private drawGlass3d(tl: Point, w: number, h: number): void {
    const art = tank3d();
    const key = art && tankImage(this, art.cristal.file, w);
    if (key) this.add.image(tl.x, tl.y, key).setOrigin(0).setDisplaySize(w, h).setDepth(-949);
    else this.add.rectangle(tl.x, tl.y, w, h, PLAIN_WATER).setOrigin(0).setDepth(-949);
  }

  /** El de siempre: la pecera de David (o agua en franjas sin ella) y su marco. */
  private drawGlassFlat(tl: Point, w: number, h: number): void {
    const s = this.interior.layout.scale;
    const g = this.add.graphics().setDepth(-950);
    g.fillStyle(0x2b3a52).fillRect(tl.x - 3 * s, tl.y - 3 * s, w + 6 * s, h + 6 * s);
    const bg = addTankBackground(this);
    if (bg) {
      // El dibujo de la pecera, a lo ancho del cristal y con el fondo (arena, rocas y coral) abajo.
      const src = { width: bg.width, height: bg.height };
      const k = w / src.width;
      const cropTop = Math.max(0, src.height - h / k);
      bg.setPosition(tl.x, tl.y - cropTop * k).setScale(k).setCrop(0, cropTop, src.width, src.height - cropTop).setDepth(-949);
    } else {
      const bands = [0x58b7e8, 0x3c97d2, 0x2a78b8, 0x1d5b96];
      bands.forEach((c, i) => g.fillStyle(c).fillRect(tl.x, tl.y + (h * i) / bands.length, w, h / bands.length + 1));
      // Rocas y algas abajo.
      g.fillStyle(0x3d4b5c).fillRect(tl.x, tl.y + h - 6 * s, 18 * s, 6 * s).fillRect(tl.x + w - 24 * s, tl.y + h - 8 * s, 24 * s, 8 * s);
      g.fillStyle(0x2e8b57).fillRect(tl.x + 22 * s, tl.y + h - 14 * s, 2 * s, 14 * s).fillRect(tl.x + w - 30 * s, tl.y + h - 18 * s, 2 * s, 18 * s);
    }
    // Marco: cristal con brillo.
    const frame = this.add.graphics().setDepth(-900);
    frame.lineStyle(Math.max(2, s), 0x8fb7d8).strokeRect(tl.x, tl.y, w, h);
  }

  /** Los delfines del cristal nadan de lado a lado (sin salirse) y, de vez en cuando, uno salta a la superficie. */
  private updateGlass(delta: number): void {
    const s = this.interior.layout.scale;
    const box = this.glassBox;
    const half = 13 * s;
    const now = this.time.now;
    for (const d of this.dolphins) {
      d.x += d.dir * GLASS_DOLPHIN_SPEED * s * (delta / 1000);
      if (d.x > box.x + box.w - half) {
        d.x = box.x + box.w - half;
        d.dir = -1;
      } else if (d.x < box.x + half) {
        d.x = box.x + half;
        d.dir = 1;
      }
      let y = d.lane + Math.sin(now / 700 + d.phase) * 2 * s;
      let row: number = DOLPHIN_ROWS.nada;
      let col = Math.floor(now / 170 + d.phase) % 4;
      if (d.jumpAt !== null) {
        const k = (now - d.jumpAt) / GLASS_JUMP_DURATION;
        if (k >= 1) d.jumpAt = null;
        else {
          // Sube hasta la superficie del cristal y vuelve a su sitio, con los 4 dibujos del salto.
          const top = box.y + 9 * s;
          y = d.lane - Math.sin(k * Math.PI) * (d.lane - top);
          row = DOLPHIN_ROWS.salta;
          col = Math.min(3, Math.floor(k * 4));
        }
      }
      if (d.solid) {
        const left = d.jumpAt === null ? undefined : JUMP_MS * (1 - (now - d.jumpAt) / GLASS_JUMP_DURATION);
        d.solid.update({ id: '', x: d.x, y, vx: d.dir * 60, vy: 0, state: left === undefined ? 'nada' : 'salta', timer: left, target: null } satisfies Dolphin, delta);
        continue;
      }
      d.obj.setPosition(d.x, y);
      if (d.obj instanceof Phaser.GameObjects.Sprite) {
        const f = row * 4 + col;
        if (d.obj.frame.name !== String(f)) d.obj.setFrame(f);
        // La hoja mira a la derecha.
        d.obj.setFlipX(d.dir < 0);
      } else d.obj.setScale(d.dir < 0 ? 1 : -1, 1);
    }
    this.jumpClock -= delta;
    if (this.jumpClock <= 0) {
      this.jumpClock = Phaser.Math.Between(GLASS_JUMP_MS.min, GLASS_JUMP_MS.max);
      this.glassJump();
    }
  }

  /** Un delfín del cristal salta y los visitantes reaccionan. False si no hay quien salte. */
  glassJump(): boolean {
    const free = this.dolphins.filter((d) => d.jumpAt === null);
    if (free.length === 0) return false;
    Phaser.Utils.Array.GetRandom(free).jumpAt = this.time.now;
    this.cheer();
    return true;
  }

  private drawBench(base: Point): void {
    const s = this.interior.layout.scale;
    const c = this.interior.screen(base);
    // Con arte, el banco del parque del pack (a la luz azul de la sala); sin él, por código.
    if (getArt()?.props.bench && this.textures.exists(propTexture('bench'))) {
      this.add.image(c.x, c.y, propTexture('bench')).setOrigin(0.5, 1).setScale(s).setTint(0x8ea6d6).setDepth(base.y - 1);
      return;
    }
    const g = this.add.graphics().setDepth(base.y - 1);
    g.fillStyle(0x000000, 0.25).fillRect(c.x - 23 * s, c.y - 2 * s, 46 * s, 3 * s);
    g.fillStyle(0x2d2d2d).fillRect(c.x - 20 * s, c.y - 7 * s, 3 * s, 7 * s).fillRect(c.x + 17 * s, c.y - 7 * s, 3 * s, 7 * s);
    g.fillStyle(0x414040).fillRect(c.x - 23 * s, c.y - 11 * s, 46 * s, 5 * s);
    g.fillStyle(0x6b7c93).fillRect(c.x - 22 * s, c.y - 10 * s, 44 * s, 3 * s);
  }

  // --- Visitantes ---

  /** Aspectos posibles: los visitantes del juego (o 2 siluetas sin arte: mayor y niño). */
  private visitorLooks(): number {
    return (this.interior.room && roomCards().length) || getArt()?.visitors.length || 2;
  }

  private nextPeopleChange(): number {
    return Phaser.Math.Between(VISITOR_ROTATE_MS.min, VISITOR_ROTATE_MS.max);
  }

  private rotatePeople(): void {
    this.peopleClock = this.nextPeopleChange();
    this.roomPeople = roomChange(this.roomPeople, Math.random, this.inside.visitors.length, this.visitorLooks(), this.nextPersonId++);
    this.syncPeople();
  }

  /**
   * Segunda prueba de David (2026-12-20): quien llega entra por la puerta y anda hasta su sitio delante del cristal;
   * quien se va anda hasta la puerta y sale. Los del principio ya están mirando.
   */
  private syncPeople(): void {
    const door = tileCenter(this.interior.spots.doorTile, 16);
    for (const v of this.roomPeople) {
      const spot = this.inside.visitors[v.spot];
      if (!spot) continue;
      let obj = this.peopleObjects.get(v.id);
      if (!obj) {
        obj = this.drawPerson(v, v.phase === 'entra' ? door : spot) ?? undefined;
        if (!obj) continue;
        this.peopleObjects.set(v.id, obj);
        obj.setAlpha(0);
        this.tweens.add({ targets: obj, alpha: 1, duration: v.phase === 'entra' ? 300 : 600 });
        if (v.phase === 'entra') {
          const id = v.id;
          this.walkPerson(obj, v.look, door, spot, () => {
            this.roomPeople = roomArrived(this.roomPeople, id);
          });
        }
      }
      if (v.phase === 'sale' && !this.peopleLeaving.has(v.id)) {
        this.peopleLeaving.add(v.id);
        const id = v.id;
        const leaving = obj;
        this.walkPerson(leaving, v.look, spot, door, () => {
          this.tweens.add({
            targets: leaving,
            alpha: 0,
            duration: 300,
            onComplete: () => {
              this.peopleObjects.delete(id);
              this.peopleLeaving.delete(id);
              this.headHeight.delete(leaving);
              this.figures.delete(leaving);
              leaving.destroy();
              this.roomPeople = roomLeft(this.roomPeople, id);
            },
          });
        });
      }
    }
  }

  /** Anda por la sala (por donde se puede andar) de un punto a otro, con sus pasos; al llegar mira el cristal. */
  private walkPerson(obj: Phaser.GameObjects.Sprite | Phaser.GameObjects.Container, look: number, from: Vec, to: Vec, done: () => void): void {
    const tileOf = (p: Vec): Point => ({ x: Math.floor(p.x / 16), y: Math.floor(p.y / 16) });
    const path = findPath(this.grid, tileOf(from), tileOf(to));
    const points: Vec[] = path && path.length > 1 ? [...path.slice(1, -1).map((t) => tileCenter(t, 16)), to] : [to];
    const art = getArt();
    const key = art && art.visitors.length > 0 ? visitorKey(look % art.visitors.length) : null;
    let at = { ...from };
    let facing: Facing = 'up';
    const step = (i: number): void => {
      if (!obj.active) return;
      if (i >= points.length) {
        const figure = this.figures.get(obj);
        if (figure) figure.watch();
        else if (obj instanceof Phaser.GameObjects.Sprite && key) obj.stop().setFrame(idleFrame('up'));
        done();
        return;
      }
      const next = points[i]!;
      facing = facingFromDelta(next.x - at.x, next.y - at.y, facing);
      const figure = this.figures.get(obj);
      if (figure) figure.walk(facing);
      else if (obj instanceof Phaser.GameObjects.Sprite && key && this.anims.exists(walkAnimKey(key, facing))) obj.play(walkAnimKey(key, facing), true);
      const screen = this.interior.screen(next);
      const ms = (Math.hypot(next.x - at.x, next.y - at.y) / PERSON_SPEED) * 1000;
      at = next;
      this.tweens.add({
        targets: obj,
        x: screen.x,
        y: screen.y,
        duration: Math.max(1, ms),
        onUpdate: () => void obj.setDepth(next.y),
        onComplete: () => step(i + 1),
      });
    };
    step(0);
  }

  /** Un visitante del juego de espaldas, mirando el cristal (o una silueta sin arte), del tamaño de la cuidadora. */
  private drawPerson(v: RoomVisitor, feet: Vec): Phaser.GameObjects.Sprite | Phaser.GameObjects.Container | null {
    const s = this.interior.layout.scale;
    const c = this.interior.screen(feet);
    const cards = this.interior.room ? roomCards() : [];
    if (cards.length > 0) {
      const figure = new RoomFigure(this, cards[v.look % cards.length]!, c.x, c.y, s * PEOPLE_ZOOM, OWN_COLORS);
      figure.base.setDepth(feet.y);
      this.figures.set(figure.base, figure);
      this.headHeight.set(figure.base, figure.height);
      return figure.base;
    }
    const art = getArt();
    if (art && art.visitors.length > 0) {
      const sprite = this.add
        .sprite(c.x, c.y, visitorKey(v.look % art.visitors.length), idleFrame('up'))
        .setOrigin(0.5, 0.85)
        .setScale(Math.round(s * 1.6))
        .setTint(0xb4c4e6)
        .setDepth(feet.y);
      // Los visitantes del pack ocupan la parte de abajo de su fotograma (de 32 px, la cabeza hacia el 40 %).
      this.headHeight.set(sprite, (0.85 - 0.4) * sprite.displayHeight);
      return sprite;
    }
    const kid = v.look % 2 === 1;
    const bodyH = (kid ? 12 : 18) * s;
    const parts = this.add.container(c.x, c.y).setDepth(feet.y);
    const body = this.add.rectangle(0, -bodyH / 2, (kid ? 7 : 9) * s, bodyH, 0x1c2a44).setOrigin(0.5);
    const head = this.add.circle(0, -bodyH - 3.5 * s, (kid ? 3 : 4) * s, 0x1c2a44);
    parts.add([body, head]);
    this.headHeight.set(parts, bodyH + 7.5 * s);
    return parts;
  }

  /** Ha saltado un delfín: cada visitante da un saltito y le sale una carita. */
  private cheer(): void {
    const s = this.interior.layout.scale;
    const watching = this.roomPeople.filter((v) => v.phase === 'mira').map((v) => this.peopleObjects.get(v.id)).filter((o) => o !== undefined);
    for (const obj of watching) {
      const baseY = obj.y;
      this.tweens.add({ targets: obj, y: baseY - 5 * s, duration: 140, yoyo: true, repeat: 1, ease: 'Sine.Out', onComplete: () => void obj.setY(baseY) });
      // Encima de la cabeza, con sitio para el saltito.
      const at = baseY - (this.headHeight.get(obj) ?? 20 * s) - 7 * s;
      const face = this.interior.room
        ? cosa(this, Phaser.Utils.Array.GetRandom([...FACES]), obj.x, at - 6 * s, 13 * s).setDepth(3500)
        : this.add
            .text(obj.x, at, Phaser.Utils.Array.GetRandom([...REACTIONS]), { fontSize: `${Math.round(9 * s)}px` })
            .setOrigin(0.5, 1)
            .setDepth(3500);
      this.tweens.add({ targets: face, y: face.y - 10 * s, alpha: 0, delay: 500, duration: 900, onComplete: () => face.destroy() });
    }
    if (watching.length > 0) this.reactions++;
  }

  // --- Luna ---

  private spawnPet(start: 'door' | 'anywhere'): void {
    const door = tileCenter(this.interior.spots.doorTile, 16);
    const at = start === 'door' ? { x: door.x, y: door.y + 22 } : (pickShopSpot(this.grid, [], Math.random) ?? door);
    this.pet = new ShopPet(this, this.interior, this.grid, at);
    if (start === 'door') this.pet.walkIn(at, [door, { x: this.interior.entry.x - (this.interior.room ? 24 : 56), y: this.interior.entry.y }]);
  }

  private petInterests(): Vec[] {
    return [...this.inside.windows.map((w) => ({ x: w.x + 20, y: w.y + 6 })), ...this.inside.benches];
  }

  // --- Pruebas ---

  /** Lo puesto en la sala en 3D y si algo se mueve; null, sala de siempre. */
  room3d(): { pieces: string[]; moving: boolean } | null {
    const { room } = this.interior;
    return room && { pieces: room.pieces(), moving: room.moving };
  }

  /** Animaciones del agua en marcha en el cristal. */
  glassAnimations(): number {
    return this.glassLife.filter((o) => o.active && this.tweens.isTweening(o)).length;
  }

  /** Visitantes delante del cristal ahora (sitio y aspecto). */
  roomVisitors(): RoomVisitor[] {
    return this.roomPeople.map((v) => ({ ...v }));
  }

  /** Adelanta el reloj de la gente (en ms): lo que tarde en cambiar alguien. */
  advanceRoom(ms: number): void {
    this.peopleClock -= ms;
    if (this.peopleClock <= 0) this.rotatePeople();
  }

  /** Delfines del cristal: cuántos y con qué hoja (null = emoji). */
  glassDolphinKeys(): (string | null)[] {
    return this.dolphins.map((d) => d.key);
  }

  /** Veces que los visitantes han saltado con carita. */
  visitorReactions(): number {
    return this.reactions;
  }

  glassScreenPos(): Vec {
    return this.glassCenter;
  }

  doorScreenPos(): Vec {
    const door = this.interior.screen(this.interior.spots.door);
    return { x: door.x, y: door.y - 2 * this.interior.layout.scale };
  }

  // --- Entrada del jugador ---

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
    if (pointer.getDistance() > TAP_MAX_DISTANCE || !this.ownTouch(pointer)) return false;
    const down = { x: pointer.downX, y: pointer.downY };
    return !(getSession().settings.joystick && inJoystickZone(down, this.scale.width, this.scale.height));
  }

  private onGlassTap(pointer: Phaser.Input.Pointer): void {
    // Un toque en el cristal cuenta también en la zona del joystick: en pantalla baja, cae dentro.
    if (this.closing || pointer.getDistance() > TAP_MAX_DISTANCE || !this.ownTouch(pointer)) return;
    this.entering = false;
    const w = this.inside.windows[0];
    if (!w) return;
    if (this.nearGlass(this.keeper.feet)) {
      this.openTank();
      return;
    }
    this.glassArmed = true;
    this.goingToGlass = true;
    this.keeper.goTo({ x: w.x, y: w.y });
  }

  private onPointerUp(pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]): void {
    if (this.closing || !this.isTap(pointer)) return;
    this.entering = false;
    if (over.some((o) => o !== this.backdrop)) return;
    this.goingToGlass = false;
    const { offsetX, offsetY, scale } = this.interior.layout;
    this.keeper.goTo({ x: (pointer.x - offsetX) / scale, y: (pointer.y - offsetY) / scale });
  }

  private onDoorTap(): void {
    if (this.closing) return;
    this.entering = false;
    if (onDoorMat(this.keeper.feet, this.interior.spots.door)) this.close();
    else this.keeper.goTo(tileCenter(this.interior.spots.doorTile, 16));
  }
}
