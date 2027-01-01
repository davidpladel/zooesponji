import * as Phaser from 'phaser';
import { decorKey, getArt } from '../art/art';
import { depthForY } from '../core/depth';
import type { GameState } from '../core/economy';
import type { Rect } from '../core/interaction';
import type { Point } from '../core/pathfinding';
import { isShopDoor, type ShopInfo } from '../core/tiledmap';
import { SHOP_UNLOCK_COINS } from '../data/shop';
import { t } from '../data/strings';
import { parkPiece } from './Park3d';
import { placeSign } from './placeSigns';
import { facadeOf, standUp } from './standing';
import { WORLD_RES, cosa } from '../ui/cosas';
import { placeLabel } from '../ui/theme';
import { addPillButton } from '../ui/widgets';

/** Alto de la píldora del candado (px de mapa). */
const LOCK_H = 14;

export type ShopDoorEvent = 'open' | 'locked' | null;

export class ShopBuilding {
  private readonly lock: Phaser.GameObjects.Container;
  private atDoor = false;

  /** Lo que se ve del edificio, desde su base hacia arriba: tocarlo lleva a su puerta. */
  readonly facade: Rect;

  constructor(
    private readonly scene: Phaser.Scene,
    readonly info: ShopInfo,
    state: GameState,
  ) {
    const cx = info.x + info.width / 2;
    const cy = info.y + info.height / 2;
    const base = info.y + info.height;
    this.facade = facadeOf(info);
    const front3d = parkPiece(scene, 'tienda_fachada', cx, base);
    if (getArt()) {
      const front = front3d ?? standUp(scene.add.image(cx, base, decorKey('shop'))).setOrigin(0.5, 1).setDepth(depthForY(base));
      this.facade = facadeOf(info, front);
    } else {
      standUp(cosa(scene, 'bolsa', cx, cy, 26, { res: WORLD_RES, emoji: '🏪' }), base).setDepth(5);
    }
    placeSign(standUp(
      scene.add.text(cx, front3d ? base - front3d.displayHeight : info.y - 6, t('shop.label'), placeLabel()),
      base,
    )
      .setOrigin(0.5)
      .setResolution(4));
    // El mismo candado con precio que los recintos (solo en partidas de antes de que la tienda viniera abierta).
    const cost = String(SHOP_UNLOCK_COINS);
    this.lock = placeSign(standUp(addPillButton(scene, cx, cy + 16, LOCK_H * (2.6 + 0.36 * cost.length) * WORLD_RES, LOCK_H * WORLD_RES, { color: 'gray', icon: 'lock', coin: cost }).setScale(1 / WORLD_RES), base))
      .setVisible(!state.shopUnlocked);
  }

  /** 'open'/'locked' solo al llegar a la puerta; no se repite hasta salir de ella. */
  onKeeperTile(tile: Point, state: GameState): ShopDoorEvent {
    const onDoor = isShopDoor(this.info, tile);
    if (!onDoor) {
      this.atDoor = false;
      return null;
    }
    if (this.atDoor) return null;
    this.atDoor = true;
    return state.shopUnlocked ? 'open' : 'locked';
  }

  sync(state: GameState): void {
    if (!state.shopUnlocked || !this.lock.visible) return;
    this.scene.tweens.add({
      targets: this.lock,
      scale: this.lock.scale * 1.8,
      alpha: 0,
      duration: 400,
      onComplete: () => this.lock.setVisible(false),
    });
  }
}
