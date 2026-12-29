import * as Phaser from 'phaser';
import type { RoomArt } from '../art/manifest';
import { toScreen, type InteriorLayout } from '../core/interiorLayout';
import type { Point } from '../core/pathfinding';
import { breath, frameOf, type RoomLight, type RoomPlan, type RoomSpot } from '../core/roomPlan';
import { fitted } from '../ui/parkCut';
import { wantsStill } from './ParkAlive';
import { roomArt, roomBackKey, roomKey, type RoomName } from './roomArt';

/** Px de dibujo por px de sala en la lámina. */
const DRAWN = 4;
const BACK_DEPTH = -1000;
/** Más allá de lo que abarca el fondo, césped. */
const GRASS = 0x8cc35a;

/** Colores de la sala lisa (los de su fondo): lo que se ve si no llegan los dibujos. */
export interface PlainColors {
  wall: number;
  skirting: number;
  floor: number;
}

export interface RoomLook {
  plain: PlainColors;
  /** Recintos abiertos, para lo que solo sale a partir de unos cuantos. */
  open?: number;
}

/**
 * Una sala por dentro, con sus dibujos: fondo, muebles y luces, según su plano (`core/roomPlan.ts`). Vale para la tienda, la clínica y el
 * acuario. Todo en px de la sala; se ordena por la Y de la base, como los personajes. Sin dibujos, pared y suelo lisos.
 */
export class Room3d {
  /** Null: sala lisa. */
  readonly art: RoomArt | null;
  private readonly lights: { image: Phaser.GameObjects.Image; light: RoomLight }[] = [];
  private readonly spinning: { image: Phaser.GameObjects.Image; piece: string; ms: number }[] = [];
  private readonly placed = new Map<string, Phaser.GameObjects.Image>();
  private readonly showing = new Map<string, string>();
  private readonly still = wantsStill();
  private resting = false;
  private clock = 0;
  private opened = -1;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly name: RoomName,
    private readonly layout: InteriorLayout,
    /** El plano, que está aunque no hayan llegado los dibujos. */
    readonly plan: RoomPlan,
    look: RoomLook,
  ) {
    this.art = roomArt(scene, name);
    this.drawBack(look.plain);
    if (!this.art) return;
    this.grow(look.open ?? Infinity);
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.update, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, this.update, this));
  }

  /** Pone lo que sale con `open` recintos y aún no estaba. Devuelve los muebles nuevos. */
  grow(open: number): Phaser.GameObjects.Image[] {
    if (!this.art || open <= this.opened) return [];
    const from = this.opened;
    this.opened = open;
    const fresh = (since = 0): boolean => since > from && since <= open;
    for (const light of this.art.plano.luces) if (fresh(light.desde)) this.light(light);
    return this.art.plano.sitios.filter((spot) => fresh(spot.desde)).flatMap((spot) => this.put(spot) ?? []);
  }

  private get s(): number {
    return this.layout.scale;
  }

  /** La lámina de la sala (para personajes, que cambian de dibujo sin parar). */
  get sheet(): string {
    return roomKey(this.name);
  }

  screen(p: Point): Point {
    return toScreen(this.layout, p);
  }

  /** El fondo, que abarca más que la sala, y césped hasta el borde de la pantalla: sin bandas negras. Sin dibujos, pared y suelo lisos. */
  private drawBack(plain: PlainColors): void {
    const { width, height } = this.scene.scale;
    const { campo: [x, y, w, h], pared } = this.plan;
    const g = this.scene.add.graphics().setDepth(BACK_DEPTH - 1);
    if (!this.art) {
      const wall = this.screen({ x: 0, y: pared }).y;
      g.fillStyle(plain.wall).fillRect(0, 0, width, wall);
      g.fillStyle(plain.floor).fillRect(0, wall, width, height - wall);
      g.fillStyle(plain.skirting).fillRect(0, wall - 12 * this.s, width, 12 * this.s);
      return;
    }
    g.fillStyle(GRASS).fillRect(0, 0, width, height);
    const at = this.screen({ x, y });
    // `__BASE`: la imagen entera. Sin decirlo, Phaser daría el primer recorte.
    this.scene.add
      .image(at.x, at.y, fitted(this.scene, { texture: roomBackKey(this.name), frame: '__BASE' }, w * this.s))
      .setOrigin(0)
      .setDisplaySize(w * this.s, h * this.s)
      .setDepth(BACK_DEPTH);
  }

  /** ¿Está este dibujo en la lámina? */
  has(frame: string): boolean {
    return this.art?.recortes[frame] !== undefined;
  }

  /** La textura de un dibujo, a su tamaño en pantalla. */
  texture(frame: string): string {
    const [, , w, h] = this.art!.recortes[frame]!;
    return fitted(this.scene, { texture: roomKey(this.name), frame }, (Math.max(w, h) / DRAWN) * this.s);
  }

  /** Un dibujo suelto con la base en (x, y); `flat`, tumbado: (x, y) es su centro. Null si no está. */
  add(frame: string, x: number, y: number, depth: number, flat = false): Phaser.GameObjects.Image | null {
    if (!this.has(frame)) return null;
    const at = this.screen({ x, y });
    return this.scene.add.image(at.x, at.y, this.texture(frame)).setOrigin(0.5, flat ? 0.5 : 1).setDepth(depth);
  }

  /** Cambia el dibujo de una pieza ya puesta por otro del mismo tamaño. */
  swap(piece: string, frame: string): void {
    const image = this.placed.get(piece);
    if (!image?.active || !this.has(frame)) return;
    image.setTexture(this.texture(frame));
    this.showing.set(piece, frame);
  }

  /** Una pieza ya puesta, para moverla la escena. */
  piece(name: string): Phaser.GameObjects.Image | null {
    return this.placed.get(name) ?? null;
  }

  /** Para pruebas: el dibujo que lleva una pieza, y las piezas puestas. */
  shows(piece: string): string | null {
    return this.showing.get(piece) ?? (this.placed.has(piece) ? piece : null);
  }
  pieces(): string[] {
    return [...this.placed.keys()];
  }

  /** Una pieza del plano en su sitio. Las de varios dibujos giran despacio. */
  put(spot: RoomSpot): Phaser.GameObjects.Image | null {
    const plan = this.art!.plano;
    const flat = plan.tumbadas.includes(spot.pieza);
    const image = this.add(frameOf(plan, spot.pieza), spot.x, spot.y - (spot.z ?? 0), flat ? -500 : spot.y, flat);
    if (!image) return null;
    image.setFlipX(spot.espejo ?? false);
    this.placed.set(spot.pieza, image);
    if ((plan.dibujos[spot.pieza] ?? 1) > 1) this.spinning.push({ image, piece: spot.pieza, ms: SPIN_MS });
    else if (spot.y > plan.pared + 2 && !flat && !spot.pintada) this.shade(spot, plan.medidas[spot.pieza]![0]);
    return image;
  }

  /** Sombra suave donde un mueble toca el suelo. */
  private shade(p: Point, width: number): void {
    const at = this.screen(p);
    this.scene.add.ellipse(at.x, at.y, width * 1.03 * this.s, 5 * this.s, 0x46281a, 0.22).setDepth(-450);
  }

  /** Una luz que respira. Deja de moverse al destruir la imagen que devuelve. */
  light(light: RoomLight): Phaser.GameObjects.Image | null {
    if (!this.has(light.imagen)) return null;
    const at = this.screen(light);
    const [w, h] = this.art!.plano.medidas[light.imagen]!;
    const image = this.scene.add
      .image(at.x, at.y, roomKey(this.name), light.imagen)
      .setDisplaySize(w * light.tam * this.s, h * light.tam * this.s)
      .setDepth(light.capa === 'pared' ? BACK_DEPTH + 3 : light.orden)
      .setAlpha(breath(light, null));
    this.lights.push({ image, light });
    return image;
  }

  /** Luces y adornos quietos (con el bocadillo de comprar abierto: que solo se mire el precio). */
  rest(on: boolean): void {
    this.resting = on;
  }

  /** Para pruebas: ¿se mueve algo ahora? */
  get moving(): boolean {
    return !this.still && !this.resting && this.lights.length + this.spinning.length > 0;
  }

  private update(_time: number, delta: number): void {
    const quiet = this.still || this.resting;
    if (!quiet) this.clock += delta;
    for (let i = this.lights.length - 1; i >= 0; i--) {
      const { image, light } = this.lights[i]!;
      if (!image.active) {
        this.lights.splice(i, 1);
        continue;
      }
      // Hacia su punto, sin saltos: al parar, baja o sube a media luz.
      const goal = breath(light, quiet ? null : this.clock);
      image.setAlpha(image.alpha + (goal - image.alpha) * Math.min(1, delta / 250));
    }
    if (quiet) return;
    for (const { image, piece, ms } of this.spinning) {
      const key = this.texture(frameOf(this.art!.plano, piece, Math.floor(this.clock / ms)));
      if (image.texture.key !== key) image.setTexture(key);
    }
  }
}

/** Ms de cada dibujo de una pieza que gira (el móvil de animales). */
const SPIN_MS = 420;
