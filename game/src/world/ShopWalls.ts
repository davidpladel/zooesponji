import type * as Phaser from 'phaser';
import type { GameState } from '../core/economy';
import type { XY } from '../core/roomPlan';
import { freshPosters, onShelves, shopSights, type PosterLook, type ShopSights } from '../core/shopSights';
import { PEN_IDS, type PenId } from '../data/pens';
import { cosa } from '../ui/cosas';
import type { Room3d } from './Room3d';

/** Alto de un póster (px de la sala); en el plano va el centro de su base. */
const POSTER_H = 19;
const UNROLL_MS = 600;
/** Al comprar, primero caen las monedas. */
const AFTER_COINS_MS = 850;
/** Los peluches van por delante de su estantería, que se apoya en la Y 80. */
const SHELF_DEPTH = 80.5;

/** Lo que cambia en la tienda con el zoo: los pósters de los recintos y los peluches de las estanterías. No se toca nada de esto. */
export class ShopWalls {
  private sights: ShopSights;
  private readonly posters = new Map<PenId, Phaser.GameObjects.Image[]>();
  private readonly shelves = new Map<string, { frame: string; image: Phaser.GameObjects.Image | null }>();
  private readonly unrolled: PenId[] = [];
  /** Lo comprado que aún no se ha puesto, y lo que ya podría ponerse en cuanto no lo tape nada. */
  private waiting: GameState | null = null;
  private ready: GameState | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly room: Room3d,
    state: GameState,
    /** ¿Tapa algo ese dibujo ahora (el bocadillo de comprar)? */
    private readonly covered: (image: Phaser.GameObjects.Image) => boolean,
  ) {
    this.sights = shopSights(state);
    for (const id of PEN_IDS) this.hang(id, this.sights.posters[id]);
    this.fill();
  }

  private spots(group: 'posters' | 'peluches'): Record<string, XY> {
    return this.room.art?.plano.grupos[group] ?? {};
  }

  /** Cuelga un póster por arriba, para que se pueda desenrollar. */
  private hang(id: PenId, look: PosterLook): Phaser.GameObjects.Image[] {
    const at = this.spots('posters')[id];
    for (const old of this.posters.get(id) ?? []) old.destroy();
    const frames = look === 'silueta' ? [`silueta-${id}`] : [`poster-${id}`, `marco_${look}`];
    const images = at ? frames.flatMap((frame, i) => this.room.add(frame, at[0], at[1], at[1] + i * 0.1) ?? []) : [];
    for (const image of images) image.setOrigin(0.5, 0).setY(this.room.screen({ x: at![0], y: at![1] - POSTER_H }).y);
    this.posters.set(id, images);
    return images;
  }

  private fill(): Phaser.GameObjects.Image[] {
    const spots = this.spots('peluches');
    const fresh: Phaser.GameObjects.Image[] = [];
    for (const [slot, frame] of Object.entries(onShelves(Object.keys(spots), this.sights.plushes))) {
      const old = this.shelves.get(slot);
      if (old?.frame === frame) continue;
      old?.image?.destroy();
      const [x, y] = spots[slot]!;
      const image = this.room.add(frame, x, y, SHELF_DEPTH);
      this.shelves.set(slot, { frame, image });
      if (image) fresh.push(image);
    }
    return fresh;
  }

  /**
   * Tras una compra: el póster nuevo se desenrolla y salen su peluche y lo que toque. Si el bocadillo de comprar tapa su sitio, espera a que
   * se quite. Si se sale antes, al volver ya está puesto.
   */
  bought(state: GameState): void {
    this.waiting = state;
    this.scene.time.delayedCall(AFTER_COINS_MS, () => this.show(state));
  }

  /** El bocadillo de comprar se ha quitado. */
  uncovered(): void {
    if (this.ready) this.show(this.ready);
  }

  private show(state: GameState): void {
    // Ha comprado otra cosa mientras: ya saldrá todo junto.
    if (state !== this.waiting) return;
    this.ready = state;
    const before = this.sights;
    const now = shopSights(state);
    const fresh = freshPosters(before, now);
    if (fresh.some((id) => this.posters.get(id)?.some(this.covered))) return;
    this.waiting = null;
    this.ready = null;
    this.sights = now;
    for (const id of PEN_IDS) {
      if (before.posters[id] === now.posters[id]) continue;
      const images = this.hang(id, now.posters[id]);
      if (fresh.includes(id)) this.unroll(id, images);
      else this.pop(images.slice(1));
    }
    this.pop([...this.fill(), ...this.room.grow(now.open)]);
  }

  private unroll(id: PenId, images: Phaser.GameObjects.Image[]): void {
    this.unrolled.push(id);
    const [poster] = images;
    if (!poster) return;
    this.scene.tweens.add({ targets: images, scaleY: { from: 0.05, to: poster.scaleY }, duration: UNROLL_MS, ease: 'Back.Out' });
    for (let i = 0; i < 3; i++) {
      const size = poster.displayWidth * 0.55;
      const x = poster.x + (i - 1) * poster.displayWidth * 0.55;
      const star = cosa(this.scene, 'brillo', x, poster.y + poster.height * (i === 1 ? 0.95 : 0.3), size, { res: 1 }).setDepth(1950).setScale(0);
      this.scene.tweens.add({ targets: star, scale: 1, angle: 90, duration: 350, delay: UNROLL_MS * 0.6 + i * 130, yoyo: true, ease: 'Sine.InOut', onComplete: () => star.destroy() });
    }
  }

  private pop(images: readonly Phaser.GameObjects.Image[]): void {
    for (const image of images) this.scene.tweens.add({ targets: image, scale: { from: image.scale * 0.4, to: image.scale }, duration: 260, ease: 'Back.Out' });
  }

  /** Para pruebas: cómo está cada póster, qué hay en las estanterías y cuáles se han desenrollado en esta visita. */
  seen(): { posters: Record<string, PosterLook>; shelves: string[]; unrolled: string[] } {
    return { posters: { ...this.sights.posters }, shelves: [...this.shelves.values()].map((s) => s.frame), unrolled: [...this.unrolled] };
  }
}
