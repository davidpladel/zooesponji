import * as Phaser from 'phaser';
import { MAPS } from '../config';
import { inJoystickZone } from '../core/joystick';
import { tileCenter, type Vec } from '../core/movement';
import type { Point, WalkGrid } from '../core/pathfinding';
import { ENTRY_TARGET, onDoorMat, openInteriorGrid, pickShopSpot, shopWalkGrid } from '../core/shopWalk';
import { buildWalkGrid, getProperty, readAquariumInterior, type AquariumInterior, type InteriorSpots, type TiledMap } from '../core/tiledmap';
import { AQUARIUM_PEN } from '../data/pens';
import { sfx } from '../systems/audio';
import { bus } from '../systems/events';
import { joystickState } from '../systems/joystickState';
import { getSession } from '../systems/session';
import { addCloseBadge, restartOnResize } from '../ui/widgets';
import { ShopInterior } from '../world/ShopInterior';
import { ShopKeeperWalker } from '../world/ShopKeeperWalker';
import { ShopPet } from '../world/ShopPet';
import type { TankSceneData } from './TankScene';

/** Si el dedo se desplaza más que esto entre pulsar y soltar, no es un toque. */
const TAP_MAX_DISTANCE = 12;
/** A esta distancia (px del interior) del sitio del cristal, se abre la pecera. */
const GLASS_REACH = 18;
/** El cristal grande, en px del interior (pared de fondo, casillas 6 a 13). */
const GLASS = { x: 96, y: 6, w: 128, h: 54 };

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
  }

  create(): void {
    const { width, height } = this.scale;
    this.backdrop = this.add.rectangle(0, 0, width, height, 0x070d18).setOrigin(0).setDepth(-2000).setInteractive();
    const cached = this.cache.tilemap.get(MAPS.aquarium) as { data?: TiledMap } | undefined;
    const map = cached?.data ?? null;
    this.inside = (map ? readAquariumInterior(map) : null) ?? FALLBACK;
    this.interior = new ShopInterior(this, map, { room: 'aquarium', spots: toInteriorSpots(map, this.inside) });
    const base = map ? buildWalkGrid(map) : openInteriorGrid();
    this.grid = shopWalkGrid(base, []);
    this.drawGlass();
    for (const b of this.inside.benches) this.drawBench(b);
    this.inside.visitors.forEach((v, i) => this.drawVisitor(v, i));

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
  }

  update(_time: number, delta: number): void {
    if (this.closing) return;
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
    this.keeper.walkIn({ x: door.x, y: door.y + 22 }, [door, { x: ENTRY_TARGET.x - 32, y: ENTRY_TARGET.y - 10 }]);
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

  /** El cristal grande: agua azul en franjas, luz moviéndose y siluetas de delfines que pasan. */
  private drawGlass(): void {
    const s = this.interior.layout.scale;
    const tl = this.interior.screen({ x: GLASS.x, y: GLASS.y });
    const w = GLASS.w * s;
    const h = GLASS.h * s;
    const g = this.add.graphics().setDepth(-950);
    g.fillStyle(0x2b3a52).fillRect(tl.x - 3 * s, tl.y - 3 * s, w + 6 * s, h + 6 * s);
    const bands = [0x58b7e8, 0x3c97d2, 0x2a78b8, 0x1d5b96];
    bands.forEach((c, i) => g.fillStyle(c).fillRect(tl.x, tl.y + (h * i) / bands.length, w, h / bands.length + 1));
    // Rocas y algas abajo.
    g.fillStyle(0x3d4b5c).fillRect(tl.x, tl.y + h - 6 * s, 18 * s, 6 * s).fillRect(tl.x + w - 24 * s, tl.y + h - 8 * s, 24 * s, 8 * s);
    g.fillStyle(0x2e8b57).fillRect(tl.x + 22 * s, tl.y + h - 14 * s, 2 * s, 14 * s).fillRect(tl.x + w - 30 * s, tl.y + h - 18 * s, 2 * s, 18 * s);
    // Marco: cristal con brillo.
    g.lineStyle(Math.max(2, s), 0x8fb7d8).strokeRect(tl.x, tl.y, w, h);
    this.glassCenter = { x: tl.x + w / 2, y: tl.y + h / 2 };
    // Rayos de luz moviéndose.
    for (let i = 0; i < 3; i++) {
      const ray = this.add.rectangle(tl.x + (20 + i * 40) * s, tl.y, 8 * s, h, 0xffffff, 0.12).setOrigin(0.5, 0).setAngle(12).setDepth(-940);
      this.tweens.add({ targets: ray, x: ray.x + 14 * s, alpha: 0.04, duration: 2600 + i * 500, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    }
    // Siluetas de delfines que pasan de vez en cuando (tantos como se tienen, como mucho 4).
    const count = Math.max(1, Math.min(4, getSession().state.counts[AQUARIUM_PEN]));
    // (Sin máscaras: en WebGL no funcionan. Todo se mueve dentro del cristal.)
    for (let i = 0; i < count; i++) {
      const y = tl.y + h * (0.3 + 0.15 * i);
      const from = tl.x + 12 * s;
      const shadow = this.add.text(from, y, '🐬', { fontSize: `${Math.round(12 * s)}px` }).setOrigin(0.5).setAlpha(0).setTint(0x0d2a4a).setTintMode(Phaser.TintModes.FILL).setDepth(-930);
      shadow.setScale(-1, 1);
      this.tweens.chain({
        targets: shadow,
        loop: -1,
        delay: i * 1800,
        tweens: [
          { alpha: 0.55, duration: 400 },
          { x: tl.x + w - 12 * s, duration: 6000 + i * 1500 },
          { alpha: 0, duration: 400 },
          { x: from, duration: 0, hold: 2500 + i * 700 },
        ],
      });
    }
    // Burbujas.
    for (let i = 0; i < 6; i++) {
      const b = this.add.circle(tl.x + (10 + i * 20) * s, tl.y + h - 2 * s, 1.2 * s, 0xe3f6ff, 0.8).setDepth(-930);
      this.tweens.add({ targets: b, y: tl.y + 3 * s, duration: 3000 + i * 400, delay: i * 500, repeat: -1 });
    }
    // Tocar el cristal: la cuidadora va hasta él (y al llegar se abre la pecera).
    const zone = this.add.zone(tl.x + w / 2, tl.y + h / 2, w, h + 30 * s).setDepth(3000).setInteractive({ useHandCursor: true });
    zone.on('pointerup', (pointer: Phaser.Input.Pointer) => this.onGlassTap(pointer));
    // La luz del agua sobre el suelo, delante del cristal.
    const pool = this.add.ellipse(tl.x + w / 2, tl.y + h + 30 * s, w * 1.1, 34 * s, 0x5ab4ff, 0.1).setDepth(-900).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: pool, alpha: 0.05, scaleX: 0.95, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  }

  private drawBench(base: Point): void {
    const s = this.interior.layout.scale;
    const c = this.interior.screen(base);
    const g = this.add.graphics().setDepth(base.y - 1);
    g.fillStyle(0x000000, 0.25).fillRect(c.x - 23 * s, c.y - 2 * s, 46 * s, 3 * s);
    g.fillStyle(0x2d2d2d).fillRect(c.x - 20 * s, c.y - 7 * s, 3 * s, 7 * s).fillRect(c.x + 17 * s, c.y - 7 * s, 3 * s, 7 * s);
    g.fillStyle(0x414040).fillRect(c.x - 23 * s, c.y - 11 * s, 46 * s, 5 * s);
    g.fillStyle(0x6b7c93).fillRect(c.x - 22 * s, c.y - 10 * s, 44 * s, 3 * s);
  }

  /** Visitante a contraluz: silueta oscura mirando al cristal, que se mueve un poco. */
  private drawVisitor(feet: Point, index: number): void {
    const s = this.interior.layout.scale;
    const c = this.interior.screen(feet);
    const kid = index % 2 === 1;
    const bodyH = (kid ? 12 : 18) * s;
    const parts = this.add.container(c.x, c.y).setDepth(feet.y);
    const body = this.add.rectangle(0, -bodyH / 2, (kid ? 7 : 9) * s, bodyH, 0x0c1526).setOrigin(0.5);
    const head = this.add.circle(0, -bodyH - 3.5 * s, (kid ? 3 : 4) * s, 0x0c1526);
    parts.add([body, head]);
    this.tweens.add({ targets: parts, x: c.x + (index % 2 === 0 ? 3 : -3) * s, duration: 2200 + index * 300, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  }

  // --- Luna ---

  private spawnPet(start: 'door' | 'anywhere'): void {
    const door = tileCenter(this.interior.spots.doorTile, 16);
    const at = start === 'door' ? { x: door.x, y: door.y + 22 } : (pickShopSpot(this.grid, [], Math.random) ?? door);
    this.pet = new ShopPet(this, this.interior, this.grid, at);
    if (start === 'door') this.pet.walkIn(at, [door, { x: ENTRY_TARGET.x - 56, y: ENTRY_TARGET.y }]);
  }

  private petInterests(): Vec[] {
    return [...this.inside.windows.map((w) => ({ x: w.x + 20, y: w.y + 6 })), ...this.inside.benches];
  }

  // --- Pruebas ---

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
    if (pointer.getDistance() > TAP_MAX_DISTANCE) return false;
    const down = { x: pointer.downX, y: pointer.downY };
    return !(getSession().settings.joystick && inJoystickZone(down, this.scale.width, this.scale.height));
  }

  private onGlassTap(pointer: Phaser.Input.Pointer): void {
    if (this.closing || !this.isTap(pointer)) return;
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
