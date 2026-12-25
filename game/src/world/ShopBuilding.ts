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
import { facadeOf, standUp } from './standing';

export type ShopDoorEvent = 'open' | 'locked' | null;

export class ShopBuilding {
  private readonly lock: Phaser.GameObjects.Text;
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
      standUp(scene.add.text(cx, cy, '🏪', { fontSize: '26px' }), base).setOrigin(0.5).setResolution(4).setDepth(5);
    }
    standUp(
      scene.add.text(cx, front3d ? base - front3d.displayHeight : info.y - 6, t('shop.label'), {
        fontFamily: 'sans-serif',
        fontSize: '9px',
        color: '#ffffff',
        stroke: '#000000',
        strokeThickness: 2,
      }),
      base,
    )
      .setOrigin(0.5)
      .setResolution(4)
      .setDepth(10000);
    this.lock = standUp(
      scene.add.text(cx, cy + 16, `🔒 ${SHOP_UNLOCK_COINS}🪙`, {
        fontFamily: 'sans-serif',
        fontSize: '10px',
        color: '#ffffff',
        backgroundColor: '#000000aa',
        padding: { x: 4, y: 2 },
      }),
      base,
    )
      .setOrigin(0.5)
      .setResolution(4)
      .setDepth(10000)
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
      scale: 1.8,
      alpha: 0,
      duration: 400,
      onComplete: () => this.lock.setVisible(false),
    });
  }
}
