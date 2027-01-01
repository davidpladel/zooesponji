import type { Facing8 } from './facing';
import { range, Strip, times, toRight, VIEW, WALK_VIEWS, type LionFrame, type Step } from './leon3d';
import { Stride } from './pace';

/** Luna en 3D: qué dibujo toca según lo que avanza y el rato que lleva parada (sin Phaser). Spec: 2026-12-26-luna-3d-design.md. */
export const LUNA_FRAMES: readonly string[] = [
  ...WALK_VIEWS.flatMap((v) => [...range(`anda-${v}`, 6), `pie-${v}0`]),
  ...range('quieto', 4), 'sienta0', ...range('sentada', 3), ...range('tumbada', 2), ...range('duerme', 2), ...range('contenta', 4),
];
/** Los de correr van en otra hoja. Sin ella, anda deprisa. */
export const LUNA_RUN_FRAMES: readonly string[] = WALK_VIEWS.flatMap((v) => range(`corre-${v}`, 6));

/** Lo que avanza en una vuelta de patas (px a su tamaño del parque). Más corto pisaría mejor, pero las patas serían un borrón. */
const WALK_STRIDE = 40;
const RUN_STRIDE = 50;
/** Corre si la cuidadora pasa de esta velocidad (px/s), a mitad de camino entre andar (64) y correr (90). Va pegada a ella: la suya no lo dice bien. */
const RUN_FROM = 77;
/** Pegada a la cuidadora avanza a tirones: hasta pasado este rato sin avanzar no se da por parada. */
export const LUNA_REST_MS = 200;
/** Un salto así de grande en un fotograma es que la han cambiado de sitio. */
const JUMP_PX = 40;

/** Lo que lleva parada (ms) cuando se sienta, se tumba y se duerme. Esperando a la cuidadora en una puerta se sienta antes. */
const LOOK_MS = 700;
const SIT_MS = 4000;
const SIT_WAITING_MS = 1200;
const LIE_AFTER = 14_000;
const SLEEP_AFTER = 24_000;
/** Esperando menos de esto no la ha echado de menos. */
const MISSED_MS = 3000;
/** Una alegría que la pilla andando se guarda como mucho este rato. */
const JOY_KEPT_MS = 5000;

const JOY: readonly Step[] = times(3, range('contenta', 4).map((name): Step => [name, 150]));

export interface LunaNow {
  /** Lo que ha avanzado desde la última vez, tal como se ve (px a su tamaño del parque). */
  moved: number;
  facing: Facing8;
  /** A cuánto va la cuidadora (px/s). En una sala, donde Luna va a su aire, nada. */
  lead?: number;
  /** La cuidadora está dentro de un recinto y ella, en la puerta. */
  waiting?: boolean;
  /** ¿Están los dibujos de correr? */
  canRun?: boolean;
}

export class LunaLife {
  private clock = 0;
  private still = LUNA_REST_MS;
  private running = false;
  private right = false;
  private waited = 0;
  private joy: Strip | null = null;
  private joyKept = 0;
  private readonly walk = new Stride(WALK_STRIDE, 6);
  private readonly run = new Stride(RUN_STRIDE, 6);

  /** Se pone contenta: ya, si está parada, o en cuanto se pare. */
  cheer(): void {
    this.joyKept = JOY_KEPT_MS;
  }

  update(delta: number, now: LunaNow): LionFrame {
    this.clock += delta;
    this.joyKept = Math.max(0, this.joyKept - delta);
    this.missed(delta, now.waiting === true);
    const moved = now.moved > JUMP_PX ? 0 : now.moved;
    this.still = moved > 0 ? 0 : this.still + delta;
    // De frente o de espaldas, se queda hacia el lado que miraba.
    if (now.facing !== 'down' && now.facing !== 'up') this.right = toRight(now.facing);
    const view = VIEW[now.facing];
    const flip = toRight(now.facing);
    if (this.still < LUNA_REST_MS) {
      this.joy = null;
      // Si la cuidadora se para, llega hasta ella como iba.
      if (now.lead) this.running = now.lead >= RUN_FROM;
      const [walk, run] = [this.walk.advance(moved), this.run.advance(moved)];
      return { name: this.running && now.canRun ? `corre-${view}${run}` : `anda-${view}${walk}`, flip };
    }
    this.running = false;
    if (!this.joy && this.joyKept > 0) {
      this.joy = new Strip(JOY);
      this.joyKept = 0;
      delta = 0;
    }
    const happy = this.joy?.advance(delta) ?? null;
    if (happy) return { name: happy, flip: this.right };
    if (this.joy) {
      this.joy = null;
      this.still = LOOK_MS;
    }
    return this.still < LOOK_MS ? { name: `pie-${view}0`, flip } : { name: this.rest(now.waiting === true), flip: this.right };
  }

  /** La cuidadora sale del recinto: si la ha esperado un buen rato, fiesta. */
  private missed(delta: number, waiting: boolean): void {
    if (!waiting && this.waited >= MISSED_MS) this.cheer();
    this.waited = waiting ? this.waited + delta : 0;
  }

  private rest(waiting: boolean): string {
    const turn = (name: string, order: readonly number[], ms: number): string => `${name}${order[Math.floor(this.clock / ms) % order.length]}`;
    const sat = this.still - (waiting ? SIT_WAITING_MS : SIT_MS);
    if (sat < 0) return turn('quieto', [0, 1, 2, 3], 260);
    if (sat < 300) return 'sienta0';
    // De vez en cuando ladea la cabeza.
    if (sat < LIE_AFTER) return turn('sentada', [0, 1, 0, 1, 0, 1, 2, 2], 500);
    if (sat < LIE_AFTER + 300) return 'sienta0';
    return sat < SLEEP_AFTER ? turn('tumbada', [0, 1], 900) : turn('duerme', [0, 1], 900);
  }
}
