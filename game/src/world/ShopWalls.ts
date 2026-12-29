import type * as Phaser from 'phaser';
import type { GameState } from '../core/economy';
import type { ShopSpots } from '../core/roomSpots';
import { FILLERS, onShelves, shopSights, type ShopSights } from '../core/shopSights';
import type { Room3d } from './Room3d';

/** Al comprar, primero caen las monedas. */
const AFTER_COINS_MS = 850;
/** Los peluches van por delante de su estantería, que se apoya en la Y 66. */
const SHELF_DEPTH = 68.5;

/** Lo que cambia en la tienda con el zoo: los peluches de las estanterías, uno por recinto y Luna, y lo que llega con los recintos. No se toca nada de esto. */
export class ShopWalls {
  private sights: ShopSights;
  private readonly shelves = new Map<string, { frame: string; image: Phaser.GameObjects.Image | null }>();
  /** Lo último comprado: si compra otra cosa mientras, sale todo junto. */
  private waiting: GameState | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly room: Room3d,
    private readonly spots: Pick<ShopSpots, 'holes' | 'fillers'>,
    state: GameState,
  ) {
    this.sights = shopSights(state);
    this.fill();
  }

  private fill(): Phaser.GameObjects.Image[] {
    const { holes, fillers } = this.spots;
    const plushes = this.room.plan.grupos.peluches ?? {};
    const fresh: Phaser.GameObjects.Image[] = [];
    for (const [slot, frame] of Object.entries(onShelves(Object.keys(plushes), this.sights.plushes))) {
      const old = this.shelves.get(slot);
      if (old?.frame === frame) continue;
      old?.image?.destroy();
      const filler = (FILLERS as readonly string[]).includes(frame);
      const [x, y] = (filler ? holes : plushes)[slot] ?? plushes[slot]!;
      const [dx, dy] = (filler && fillers[frame]) || [0, 0];
      const image = this.room.add(frame, x + dx, y + dy, SHELF_DEPTH);
      this.shelves.set(slot, { frame, image });
      if (image) fresh.push(image);
    }
    return fresh;
  }

  /** Tras una compra salen su peluche y lo que toque. Si se sale antes, al volver ya está puesto. */
  bought(state: GameState): void {
    this.waiting = state;
    this.scene.time.delayedCall(AFTER_COINS_MS, () => {
      if (state !== this.waiting) return;
      this.waiting = null;
      this.sights = shopSights(state);
      for (const image of [...this.fill(), ...this.room.grow(this.sights.open)])
        this.scene.tweens.add({ targets: image, scale: { from: image.scale * 0.4, to: image.scale }, duration: 260, ease: 'Back.Out' });
    });
  }

  /** Para pruebas: qué hay en las estanterías. */
  seen(): { shelves: string[] } {
    return { shelves: [...this.shelves.values()].map((s) => s.frame) };
  }
}
