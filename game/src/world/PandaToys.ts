import type * as Phaser from 'phaser';
import { depthForY, FLAT_DEPTH } from '../core/depth';
import type { Rect } from '../core/interaction';
import type { Vec } from '../core/movement';
import type { PropInfo } from '../core/tiledmap';
import { Ball, planPush, Swing, SWING_ROPE, type Push } from '../core/toys';
import { wantsStill } from './ParkAlive';
import { dressPiece, parkPiece } from './Park3d';
import { layFlat, standUp } from './standing';

/** La pieza del columpio, que también es algo a lo que se suben (`data/perches.ts`). */
export const SWING_PIECE = 'columpio_panda';
const SEAT = 'columpio_panda_asiento';
const BALL = 'pelota_bambu';

/** La pelota y el asiento del columpio de los pandas: lo que se mueve de su jaula. Solo en el zoo grande y con el parque nuevo. */
export class PandaToys {
  /** Con «reducir movimiento», ni se mece ni rueda. */
  readonly still = wantsStill();
  /** La última vez no había por dónde empujarla: en cuanto no se vea, vuelve a su sitio. */
  private stuck = false;
  private readonly shadow: Phaser.GameObjects.Ellipse;

  static build(scene: Phaser.Scene, pen: Rect, props: readonly PropInfo[]): PandaToys | null {
    const find = (name: string): PropInfo | undefined => props.find((p) => p.prop === name && p.x > pen.x && p.x < pen.x + pen.width && p.y > pen.y && p.y < pen.y + pen.height);
    const [ball, swing] = [find(BALL), find(SWING_PIECE)];
    if (!ball || !swing) return null;
    const image = parkPiece(scene, BALL, ball.x, ball.y);
    const seat = parkPiece(scene, SEAT, swing.x, swing.y);
    if (image && seat) return new PandaToys(scene, new Ball({ x: ball.x, y: ball.y }), image, seat);
    image?.destroy();
    seat?.destroy();
    return null;
  }

  private constructor(
    scene: Phaser.Scene,
    readonly ball: Ball,
    private readonly image: Phaser.GameObjects.Image,
    private readonly seat: Phaser.GameObjects.Image,
    private readonly swing = new Swing(),
  ) {
    // Cuelga del travesaño: gira desde ahí, y delante del armazón.
    const { y } = seat;
    standUp(seat.setOrigin(seat.originX, seat.originY - SWING_ROPE / seat.displayHeight).setY(y - SWING_ROPE).setDepth(depthForY(y) + 0.3), y);
    this.shadow = layFlat(scene.add.ellipse(0, 0, 13, 8, 0x223028, 0.3)).setDepth(FLAT_DEPTH);
    this.paintBall();
  }

  /** `ridden`: hay alguien sentado en el columpio. */
  step(delta: number, ridden: boolean): void {
    this.swing.step(delta, ridden, this.still);
    this.seat.setRotation(-this.swing.lean);
    if (!this.ball.rolling) return;
    this.ball.step(delta);
    this.paintBall();
  }

  /** Cuánto lleva el asiento a quien va sentado, a `up` px del suelo. */
  carry(up: number): Vec {
    return this.swing.carry(up, SWING_ROPE);
  }

  /** Cómo empujarla, o null si ahora no se puede. */
  plan(from: Vec, space: { inner: Rect; obstacles: readonly Rect[] }, keepOff: readonly Rect[], radius: number): Push | null {
    if (this.still || this.ball.rolling) return null;
    const push = planPush(this.ball.pos, from, space, keepOff, radius, Math.random);
    this.stuck = push === null;
    return push;
  }

  /** La jaula no se ve. */
  unseen(): void {
    if (!this.stuck) return;
    this.stuck = false;
    this.ball.reset();
    this.paintBall();
  }

  private paintBall(): void {
    const { pos, turn } = this.ball;
    dressPiece(this.image, turn === 0 ? BALL : `${BALL}${turn}`);
    this.image.setPosition(pos.x, pos.y).setDepth(depthForY(pos.y));
    this.shadow.setPosition(pos.x + 1, pos.y - 2);
  }
}
