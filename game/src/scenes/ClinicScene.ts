import * as Phaser from 'phaser';
import { getArt, vetKey } from '../art/art';
import { MAPS } from '../config';
import { clinicSlots } from '../core/care';
import { inJoystickZone } from '../core/joystick';
import { tileCenter, type Vec } from '../core/movement';
import type { Point, WalkGrid } from '../core/pathfinding';
import { ENTRY_TARGET, approachPoint, onDoorMat, openInteriorGrid, pickShopSpot, productInReach, shopWalkGrid } from '../core/shopWalk';
import { buildWalkGrid, type TiledMap } from '../core/tiledmap';
import { findResident } from '../data/pens';
import { t } from '../data/strings';
import { sfx } from '../systems/audio';
import { bus } from '../systems/events';
import { joystickState } from '../systems/joystickState';
import { getSession } from '../systems/session';
import { cosa } from '../ui/cosas';
import { textStyle } from '../ui/theme';
import { addUiText } from '../ui/text';
import { addCloseBadge, restartOnResize } from '../ui/widgets';
import { trackOwnTouches } from '../ui/ownTouch';
import { animalPortrait } from '../world/Actors';
import { look3d } from '../data/looks3d';
import { dressCareAnimal } from '../world/Animal3d';
import { frame3d } from '../world/Leon3d';
import { wantsStill } from '../world/ParkAlive';
import { awaitRoom } from '../world/roomArt';
import { ShopInterior } from '../world/ShopInterior';
import { ShopKeeperWalker } from '../world/ShopKeeperWalker';
import { ShopPet } from '../world/ShopPet';
import { Shopkeeper } from '../world/Shopkeeper';
import type { CureSceneData } from './CureScene';

/** Si el dedo se desplaza más que esto entre pulsar y soltar, no es un toque. */
const TAP_MAX_DISTANCE = 12;

/** Con el aspecto nuevo: la sala lisa, si no llegan los dibujos, y los veterinarios (de pie, 46 px en su cuadro; ella es más baja dentro del suyo). */
const PLAIN = { wall: 0xc6ead7, skirting: 0xfdd89e, floor: 0xfcf5d9 } as const;
const VET_SKINS = [{ prefix: 'vet-hombre-', height: 46 }, { prefix: 'vet-mujer-', height: 46 }] as const;
/** La camilla en 3D: cuánto baja su base desde donde se apoya el animal (px de la sala). */
const BED_DROP = 11;
/** Al pasar así de cerca de la báscula (px de la sala), se mueve su aguja. */
const SCALE_REACH = 34;

type WasdKeys = Record<'W' | 'A' | 'S' | 'D', Phaser.Input.Keyboard.Key>;

/** Al girar el móvil la escena se vuelve a montar: la cuidadora sigue donde estaba. */
export interface ClinicSceneData {
  keeper?: Vec;
}

interface Bed {
  base: Point;
  residentId: string | null;
  /** Zona táctil (pantalla). */
  hit: Vec;
  parts: Phaser.GameObjects.GameObject[];
  /** El animal malito, si hay. */
  animal: Phaser.GameObjects.GameObject | null;
}

/** Punto suelto del mapa del interior (la veterinaria), en px. */
function mapPoint(map: TiledMap | null, kind: string): Point | null {
  for (const layer of map?.layers ?? []) {
    if (layer.type !== 'objectgroup') continue;
    const found = layer.objects.find((o) => (o.type || o.class) === kind);
    if (found) return { x: found.x, y: found.y };
  }
  return null;
}

/**
 * La clínica por dentro, como la tienda: la cuidadora entra andando y se mueve igual. Hay dos camillas con
 * los animales malitos (si los hay) y dos veterinarios tras el mostrador. Tocar a un animal lleva hasta él y
 * abre la cura.
 */
export class ClinicScene extends Phaser.Scene {
  /** ¿El dedo bajó aquí, y no en una ventana que se acaba de cerrar? */
  private ownTouch!: (pointer: Phaser.Input.Pointer) => boolean;
  private interior!: ShopInterior;
  private vets: Shopkeeper[] = [];
  private keeper!: ShopKeeperWalker;
  private backdrop!: Phaser.GameObjects.Rectangle;
  private baseGrid!: WalkGrid;
  private grid!: WalkGrid;
  private beds: Bed[] = [];
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd?: WasdKeys;
  private restored: Vec | null = null;
  private entering = false;
  private armed = false;
  private closing = false;
  /** Luna, si se ha comprado: entra detrás de la cuidadora y curiosea, como en la tienda. */
  private pet: ShopPet | null = null;
  /** Dónde está el segundo veterinario (px del interior): a Luna también le interesa. */
  private secondVet: Vec = { x: 0, y: 0 };
  /** Camilla hacia la que va la cuidadora para curar (se abre la cura al llegar). */
  private target: number | null = null;
  private byScale = false;

  constructor() {
    super('Clinic');
  }

  init(data?: ClinicSceneData): void {
    this.restored = data?.keeper ?? null;
    this.beds = [];
    this.vets = [];
    this.entering = false;
    this.armed = false;
    this.closing = false;
    this.target = null;
    this.byScale = false;
    this.pet = null;
  }

  /** Hasta que no estén sus dibujos no se abre la puerta: se sigue viendo el parque. */
  preload(): void {
    awaitRoom(this, 'clinica');
  }

  create(): void {
    this.ownTouch = trackOwnTouches(this);
    const { width, height } = this.scale;
    this.backdrop = this.add.rectangle(0, 0, width, height, 0x1b120c).setOrigin(0).setDepth(-2000).setInteractive();
    const cached = this.cache.tilemap.get(MAPS.clinic) as { data?: TiledMap } | undefined;
    const map = cached?.data ?? null;
    this.interior = new ShopInterior(this, map, { sign: t('shop.clinic.name'), cross: true, sala: { name: 'clinica', plain: PLAIN } });
    this.baseGrid = map ? buildWalkGrid(map) : openInteriorGrid();
    const vets = getArt()?.vets ?? [];
    const second = mapPoint(map, 'veterinaria') ?? { x: this.interior.spots.shopkeeper.x + 28, y: this.interior.spots.shopkeeper.y };
    this.secondVet = second;
    this.vets = [
      new Shopkeeper(this, this.interior, { texture: vets[0] ? vetKey(0) : undefined, emoji: '🧑‍⚕️', skin: VET_SKINS[0] }),
      new Shopkeeper(this, this.interior, { at: second, texture: vets[1] ? vetKey(1) : undefined, emoji: '👩‍⚕️', skin: VET_SKINS[1] }),
    ];
    this.renderBeds();
    this.breatheCross();

    const start = this.restored ?? tileCenter(this.interior.spots.doorTile, 16);
    this.keeper = new ShopKeeperWalker(this, this.interior, this.grid, start);
    this.armed = !onDoorMat(start, this.interior.spots.door);
    if (getSession().state.luna) this.spawnPet(this.restored ? 'anywhere' : 'door');
    this.interior.doorMat(() => this.onDoorTap());
    const badge = addCloseBadge(this, width - 16 - 32, 16 + 32, () => this.close(), 56).setDepth(4000);
    // Con la cura encima, una sola X: la de la cura.
    const hideBadge = (): void => void badge.setVisible(false);
    const showBadge = (): void => void badge.setVisible(true);
    this.events.on(Phaser.Scenes.Events.PAUSE, hideBadge);
    this.events.on(Phaser.Scenes.Events.RESUME, showBadge);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off(Phaser.Scenes.Events.PAUSE, hideBadge);
      this.events.off(Phaser.Scenes.Events.RESUME, showBadge);
    });

    const keyboard = this.input.keyboard;
    if (keyboard) {
      this.cursors = keyboard.createCursorKeys();
      this.wasd = keyboard.addKeys('W,A,S,D') as WasdKeys;
      keyboard.on('keydown-ESC', this.close, this);
    }
    this.input.on(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this);
    this.events.on(Phaser.Scenes.Events.RESUME, this.onResume, this);
    restartOnResize(this, () => ({ keeper: this.keeper.feet }) satisfies ClinicSceneData);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.off('keydown-ESC', this.close, this);
      this.input.off(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this);
      this.events.off(Phaser.Scenes.Events.RESUME, this.onResume, this);
    });
    if (!this.restored) this.enter();
    // Cambia el tamaño con la cura abierta: la clínica se rehace debajo y sigue en pausa.
    if (this.scene.isActive('Cure')) this.scene.pause();
  }

  update(_time: number, delta: number): void {
    if (this.closing) return;
    const direction = this.inputDirection();
    if (direction.x !== 0 || direction.y !== 0) {
      this.entering = false;
      this.target = null;
    }
    this.keeper.update(delta, direction);
    this.pet?.update(delta, this.petInterests());
    if (this.entering && !this.keeper.hasRoute) {
      this.entering = false;
      this.keeper.face('down');
    }
    const feet = this.keeper.feet;
    for (const vet of this.vets) vet.lookAt(this.keeper.screen.x);
    this.swingNeedle(feet);
    if (this.target !== null && productInReach(feet, this.beds.map((b) => b.base)) === this.target) {
      const bed = this.beds[this.target];
      this.target = null;
      if (bed?.residentId) this.openCure(bed.residentId);
      return;
    }
    if (!onDoorMat(feet, this.interior.spots.door)) this.armed = true;
    else if (this.armed && !this.entering) this.close();
  }

  private enter(): void {
    this.cameras.main.fadeIn(300, 0, 0, 0);
    sfx.play('campanita');
    const door = tileCenter(this.interior.spots.doorTile, 16);
    this.keeper.walkIn({ x: door.x, y: door.y + 22 }, [door, ENTRY_TARGET]);
    this.entering = true;
    const anySick = this.beds.some((b) => b.residentId);
    bus.emit('clinic-opened', { sick: this.beds.filter((b) => b.residentId).length });
    this.vets[0]?.wave();
    this.vets[0]?.say(t(anySick ? 'clinic.hello' : 'clinic.none'), 2800);
  }

  close(): void {
    if (!this.scene.isActive() || this.closing) return;
    this.closing = true;
    bus.emit('clinic-closed', {});
    this.cameras.main.fadeOut(180, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.stop();
      this.scene.resume('World', { from: 'clinic' });
    });
  }

  /** Vuelve de curar: el curado ya no está en su camilla; el otro malito sigue allí. */
  private onResume(): void {
    this.renderBeds();
    this.keeper.setGrid(this.grid);
    this.pet?.setGrid(this.grid);
  }

  // --- Luna ---

  /** `door`: entra detrás de la cuidadora; `anywhere`: en un sitio libre (al girar el móvil). */
  private spawnPet(start: 'door' | 'anywhere'): void {
    const door = tileCenter(this.interior.spots.doorTile, 16);
    const at = start === 'door' ? { x: door.x, y: door.y + 22 } : (pickShopSpot(this.grid, [], Math.random) ?? door);
    this.pet = new ShopPet(this, this.interior, this.grid, at);
    if (start === 'door') this.pet.walkIn(at, [door, { x: ENTRY_TARGET.x - 24, y: ENTRY_TARGET.y }]);
  }

  /** Lo que le llama la atención a Luna: los animales de las camillas y los veterinarios. */
  private petInterests(): Vec[] {
    return [...this.beds.map((b) => b.base), this.interior.spots.shopkeeper, this.secondVet];
  }

  /** Dónde está Luna en la clínica (px del interior), o null si no está (para pruebas). */
  petPosition(): Vec | null {
    return this.pet?.feet ?? null;
  }

  /** Para pruebas: el dibujo que se ve de Luna. */
  luna3d(): string | null {
    return this.pet?.frame ?? null;
  }

  /** Abre la cura de un animal de la clínica (al tocar su camilla; las pruebas, directamente). */
  openCure(residentId: string): void {
    this.keeper.stopRoute();
    sfx.play('tap');
    this.scene.pause();
    const data: CureSceneData = { residentId };
    this.scene.launch('Cure', data);
  }

  // --- Adornos de la sala en 3D ---

  /** El farolillo de la cruz respira, si no hay ningún malito. */
  private breatheCross(): void {
    const cross = this.interior.room?.piece('cruz');
    if (!cross || wantsStill()) return;
    const scale = cross.scale;
    const beat = this.tweens.add({ targets: cross, scale: { from: scale, to: scale * 1.04 }, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    beat.on('repeat', () => {
      if (this.anySick()) beat.pause();
    });
    if (this.anySick()) beat.pause();
    const wake = (): void => {
      if (!this.anySick() && beat.isPaused()) beat.resume();
    };
    this.events.on(Phaser.Scenes.Events.RESUME, wake);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off(Phaser.Scenes.Events.RESUME, wake));
  }

  private anySick(): boolean {
    return this.beds.some((b) => b.residentId);
  }

  /** La aguja de la báscula se balancea una vez cada vez que la cuidadora se acerca. */
  private swingNeedle(feet: Vec): void {
    const needle = this.interior.room?.piece('aguja');
    const scale = this.interior.room?.piece('bascula');
    if (!needle || !scale || wantsStill()) return;
    const at = this.interior.screen(feet);
    const near = Math.hypot(at.x - scale.x, at.y - scale.y) < SCALE_REACH * this.interior.layout.scale;
    if (near && !this.byScale && !this.anySick()) {
      this.tweens.chain({ targets: needle, tweens: [40, -28, 16, 0].map((angle) => ({ angle, duration: 240, ease: 'Sine.InOut' })) });
    }
    this.byScale = near;
  }

  // --- Camillas ---

  private renderBeds(): void {
    for (const bed of this.beds) for (const part of bed.parts) part.destroy();
    const slots = clinicSlots(getSession().care);
    const bases = this.interior.spots.pedestals.slice(0, slots.length);
    this.beds = bases.map((base, i) => this.addBed(base, slots[i] ?? null, i));
    this.grid = shopWalkGrid(this.baseGrid, this.beds.map((b) => b.base));
    // Con un malito, los adornos se quedan quietos: que se le mire a él.
    this.interior.room?.rest(slots.some((id) => id));
  }

  /** La camilla en 3D con su sombra, o null si no han llegado los dibujos. */
  private drawnBed(base: Point, depth: number): Phaser.GameObjects.GameObject[] | null {
    const bed = this.interior.room?.add('camilla', base.x, base.y + BED_DROP, depth);
    if (!bed) return null;
    const s = this.interior.layout.scale;
    const c = this.interior.screen(base);
    return [this.add.ellipse(c.x, c.y + BED_DROP * s, 43 * s, 5 * s, 0x46281a, 0.22).setDepth(-450), bed];
  }

  /** Camilla de madera con sábana blanca y almohada: la de siempre y la de la sala lisa. */
  private plainBed(c: Point, depth: number): Phaser.GameObjects.Graphics {
    const s = this.interior.layout.scale;
    const g = this.add.graphics().setDepth(depth);
    const w = 40 * s;
    const h = 14 * s;
    g.fillStyle(0x000000, 0.22).fillRect(c.x - w / 2 + s, c.y - h / 2 + 3 * s, w, h);
    g.fillStyle(0x8d6e63).fillRect(c.x - w / 2, c.y - h / 2 + 2 * s, w, h);
    g.fillStyle(0xfafafa).fillRect(c.x - w / 2 + s, c.y - h / 2, w - 2 * s, h - 2 * s);
    g.fillStyle(0x90caf9).fillRect(c.x - w / 2 + s, c.y - h / 2 + h * 0.45, w - 2 * s, h * 0.35);
    g.fillStyle(0xffffff).fillRect(c.x - w / 2 + 3 * s, c.y - h / 2 + 2 * s, 8 * s, 5 * s);
    g.lineStyle(Math.max(1, s / 2), 0x5d4037).strokeRect(c.x - w / 2, c.y - h / 2, w, h + 2 * s);
    return g;
  }

  /** Una camilla y, encima, el animal malito con su carita. */
  private addBed(base: Point, residentId: string | null, index: number): Bed {
    const s = this.interior.layout.scale;
    const c = this.interior.screen(base);
    const depth = base.y - 1;
    const drawn = this.drawnBed(base, depth);
    const parts: Phaser.GameObjects.GameObject[] = drawn ?? [this.plainBed(c, depth)];
    let animal: Bed['animal'] = null;
    if (residentId) {
      const found = findResident(residentId);
      if (found) {
        const portrait = animalPortrait(this, found.resident.species, c.x, c.y, 26 * s, found.resident.look, found.companion).setOrigin(0.5, 0.85).setDepth(depth + 0.5);
        animal = portrait;
        if (portrait instanceof Phaser.GameObjects.Sprite) dressCareAnimal(this, portrait, found.resident.species, look3d(found));
        this.tweens.add({ targets: portrait, scaleY: portrait.scaleY * 0.96, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
        const sad = cosa(this, 'malita', c.x + 12 * s, c.y - portrait.displayHeight * 0.8, Math.round(11 * s), { res: 1 }).setDepth(depth + 1);
        this.tweens.add({ targets: sad, scale: sad.scale * 1.15, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
        const label = addUiText(this, c.x, c.y + (drawn ? BED_DROP + 1 : 10) * s, t('clinic.sick'), textStyle(Math.round(Math.max(16, 5.5 * s)), '#fff8e1', '#4e342e')).setOrigin(0.5, 0).setDepth(1500);
        parts.push(portrait, sad, label);
      }
    }
    const hit = { x: c.x, y: c.y - 10 * s };
    const zone = this.add.zone(hit.x, hit.y, 44 * s, 40 * s).setDepth(3000).setInteractive({ useHandCursor: true });
    zone.on('pointerup', (pointer: Phaser.Input.Pointer) => this.onBedTap(pointer, index));
    parts.push(zone);
    return { base, residentId, hit, parts, animal };
  }

  /** Tocar a un malito: la cuidadora va hasta su camilla y, al llegar, se abre la cura. */
  private onBedTap(pointer: Phaser.Input.Pointer, index: number): void {
    // Un toque en una camilla cuenta también en la zona del joystick: en pantalla baja, cae dentro. Si ese dedo la ha
    // llevado andando, no: al soltarlo sobre la camilla se abriría la cura (como en las peanas de la tienda).
    if (this.closing || pointer.getDistance() > TAP_MAX_DISTANCE || !this.ownTouch(pointer)) return;
    if (this.onJoystick(pointer) && joystickState.pushed) return;
    this.entering = false;
    const bed = this.beds[index];
    if (!bed?.residentId) return;
    if (productInReach(this.keeper.feet, this.beds.map((b) => b.base)) === index) {
      this.openCure(bed.residentId);
      return;
    }
    const target = approachPoint(this.grid, bed.base);
    if (!target) return;
    this.target = index;
    this.keeper.goTo(target);
  }

  // --- Pruebas ---

  /** La sala en 3D: piezas puestas y si se mueve algún adorno. Null: lisa o la de siempre. */
  roomSeen(): { pieces: string[]; moving: boolean } | null {
    const { room } = this.interior;
    return room?.art ? { pieces: room.pieces(), moving: room.moving } : null;
  }

  /** Quién está en cada camilla. */
  bedResidents(): (string | null)[] {
    return this.beds.map((b) => b.residentId);
  }

  /** El dibujo 3D del animal de una camilla, o null si va con el de siempre. */
  animal3d(index: number): string | null {
    const animal = this.beds[index]?.animal;
    return animal ? frame3d(animal) : null;
  }

  /** Dónde tocar cada camilla (pantalla). */
  bedScreenPos(index: number): Vec | null {
    return this.beds[index]?.hit ?? null;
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
    return pointer.getDistance() <= TAP_MAX_DISTANCE && this.ownTouch(pointer) && !this.onJoystick(pointer);
  }

  /** ¿El dedo bajó en la zona del joystick, estando encendido? */
  private onJoystick(pointer: Phaser.Input.Pointer): boolean {
    return getSession().settings.joystick && inJoystickZone({ x: pointer.downX, y: pointer.downY }, this.scale.width, this.scale.height);
  }

  private onPointerUp(pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]): void {
    if (this.closing || !this.isTap(pointer)) return;
    this.entering = false;
    if (over.some((o) => o !== this.backdrop)) return;
    this.target = null;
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
