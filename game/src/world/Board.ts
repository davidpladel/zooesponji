import * as Phaser from 'phaser';
import { TILE_SIZE } from '../config';
import { depthForY } from '../core/depth';
import type { Vec } from '../core/movement';
import { boardTouched } from '../core/boardZone';
import type { BoardInfo } from '../core/tiledmap';
import { t } from '../data/strings';
import { getCommunity } from '../systems/community';
import { besideStanding } from '../core/vista';
import { parkPiece } from './Park3d';
import { ratioOf, standUp } from './standing';
import { WORLD_RES, cosa, type Cosa } from '../ui/cosas';
import { placeLabel } from '../ui/theme';

/**
 * El tablón de anuncios de la plaza: se abre solo al tocarlo (David, 2026-12-28), no al pasar ni al pararse delante.
 * Brilla una estrellita cuando hay algo sin ver. Los nombres de quién tuvo cada idea solo se ven en el tablón.
 * Sin tablón configurado no se ve nada.
 */
export class Board {
  private readonly group: Phaser.GameObjects.Container;
  private readonly star: Cosa;
  private readonly starTween: Phaser.Tweens.Tween;
  /** Donde pisa. */
  private readonly foot: Vec;

  constructor(
    private readonly scene: Phaser.Scene,
    readonly info: BoardInfo,
  ) {
    const x = info.standTile.x * TILE_SIZE + TILE_SIZE / 2;
    const base = (info.standTile.y + 1) * TILE_SIZE;
    this.foot = { x, y: base };
    const art = this.paint(scene);
    const label = scene.add.text(0, -30, t('board.label'), placeLabel()).setOrigin(0.5).setResolution(4);
    this.star = cosa(scene, 'estrella', 14, -30, 11, { res: WORLD_RES });
    this.group = standUp(scene.add.container(x, base, [art, label, this.star])).setDepth(depthForY(base));
    this.starTween = scene.tweens.add({ targets: this.star, scale: this.star.scale * 1.4, alpha: 0.5, duration: 600, yoyo: true, repeat: -1 });
    this.sync();
  }

  private paint(scene: Phaser.Scene): Phaser.GameObjects.Graphics | Phaser.GameObjects.Image {
    const front = parkPiece(scene, 'tablon', 0, 0);
    if (front) return front;
    const art = scene.add.graphics();
    // Dos postes y un tablero de madera con dos papeles clavados.
    art.fillStyle(0x6b4423).fillRect(-9, -6, 3, 6).fillRect(6, -6, 3, 6);
    art.fillStyle(0x8b5a2b).fillRoundedRect(-12, -22, 24, 17, 2);
    art.lineStyle(1, 0x4a2c12).strokeRoundedRect(-12, -22, 24, 17, 2);
    art.fillStyle(0xfff6d8).fillRect(-9, -19, 8, 10);
    art.fillStyle(0xd8f0ff).fillRect(1, -18, 8, 9);
    art.fillStyle(0xe03c31).fillCircle(-5, -19, 1).fillCircle(5, -18, 1);
    return art;
  }

  get visible(): boolean {
    return this.group.visible;
  }

  /** Pone al día el tablón y la estrellita con lo último del servidor. */
  sync(): void {
    const community = getCommunity();
    const status = community?.status ?? null;
    this.group.setVisible(status !== null);
    const sparkle = community?.unseen() ?? false;
    this.star.setVisible(sparkle);
    if (sparkle) this.starTween.resume();
    else this.starTween.pause();
  }

  /** ¿El toque ha caído sobre el tablón? */
  hit(world: Vec): boolean {
    return this.visible && boardTouched(besideStanding(world, this.foot.y, ratioOf(this.scene)), this.foot, this.scene.cameras.main.zoomX);
  }

  sparkling(): boolean {
    return this.visible && this.star.visible;
  }

}
