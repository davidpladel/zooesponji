import type { Facing8 } from './facing';
import { range, Strip, times, toRight, VIEW, WALK_VIEWS, type LionFrame, type Step } from './leon3d';
import type { Rng } from './wander';

/** Prueba de la cuidadora en 3D: anda por el parque y, si nadie la mueve, hace cosas divertidas (sin Phaser). */
const loop = (name: string, order: readonly number[], ms: number): Step[] => order.map((i): Step => [`${name}${i}`, ms]);

export const ANTICS = {
  saluda: times(4, loop('saluda', [1, 0, 1, 2], 110)),
  gimnasia: times(6, [['gimnasia0', 160], ['gimnasia1', 100], ['gimnasia2', 200], ['gimnasia1', 100]]),
  estira: [['estira0', 600], ['estira1', 750], ['estira0', 300], ['estira2', 750], ['estira0', 500]],
  arbol: [['arbol0', 1500], ...times(4, loop('arbol', [1, 2], 170)), ['arbol0', 1300]],
  loto: [['loto0', 700], ['loto1', 220], ...times(3, [['loto2', 260], ['loto3', 700], ['loto2', 260], ['loto1', 220]]), ['loto0', 500]],
  saltitos: times(5, [['salta0', 130], ['salta1', 90], ['salta2', 170], ['salta1', 90]]),
  libro: [['libro0', 700], ['libro1', 700], ['libro2', 260], ['libro0', 700], ['libro1', 600], ['libro3', 650], ...times(5, loop('libro', [4, 5], 170)), ['libro2', 260], ['libro0', 600]],
  baila: times(4, loop('baila', [0, 1, 2, 3, 4, 5], 170)),
  malabares: times(6, loop('malabares', [0, 1, 2, 3, 4, 5], 110)),
  aro: times(7, loop('aro', [0, 1, 2, 3, 4, 5], 90)),
} satisfies Record<string, readonly Step[]>;
export type Antic = keyof typeof ANTICS;
const ANTIC_IDS = Object.keys(ANTICS) as Antic[];

export const KEEPER_FRAMES: readonly string[] = [
  ...range('quieta', 4), ...range('parpadeo', 2),
  // De pie y de frente es `quieta`.
  ...WALK_VIEWS.flatMap((v) => [...range(`anda-${v}`, 8), ...(v === 'abajo' ? [] : range(`pie-${v}`, 4))]),
  ...range('saluda', 3), ...range('gimnasia', 3), ...range('estira', 3), ...range('arbol', 3), ...range('loto', 4),
  ...range('salta', 3), ...range('libro', 6), ...range('baila', 6), ...range('malabares', 6), ...range('aro', 6),
];

/** Cómo va cuando no anda sin más: el dibujo de la carrera (0–7), frenando o saltando al caballo. Los de correr y frenar están en otra hoja. */
export type Gait = number | 'frena' | 'salta';
export const RUN_FRAMES: readonly string[] = WALK_VIEWS.flatMap((v) => [...range(`corre-${v}`, 8), `frena-${v}0`]);

const WALK_MS = 75;
const STAND_MS = 260;
/** Ms que sigue mirando hacia donde iba, antes de volverse hacia el jugador. */
const TURN_MS = 700;
/** Ms sin que nadie la mueva hasta la primera travesura, y entre una y otra (hasta el doble, al azar). */
const FIRST_MS = 3500;
const BETWEEN_MS = 10_000;
const BLINK_EVERY = 2700;

export class KeeperLife {
  private clock = 0;
  private stopped = 0;
  private wait: number;
  private antic: Strip | null = null;
  /** Las que faltan por salir: no se repite ninguna hasta que han salido todas. */
  private bag: Antic[] = [];
  private last: Antic | null = null;
  constructor(private readonly rng: Rng = Math.random) {
    this.wait = this.pause(FIRST_MS);
  }

  private pause(min: number): number {
    return min * (1 + this.rng());
  }

  /** El jugador ha tocado la pantalla: deja lo que hacía y espera otra vez. */
  interrupt(): void {
    this.antic = null;
    this.wait = this.pause(FIRST_MS);
  }

  /** Le han saludado: lo devuelve ya, si no está haciendo otra cosa. */
  greet(): void {
    this.antic ??= new Strip(ANTICS.saluda);
  }

  /** `calm`: no es momento de travesuras (el tutorial está enseñando algo). */
  update(delta: number, walking: boolean, facing: Facing8, calm = false, gait: Gait | null = null): LionFrame {
    this.clock += delta;
    const flip = toRight(facing);
    if (gait === 'salta') return { name: 'salta1', flip: false };
    if (walking) {
      this.stopped = 0;
      this.interrupt();
      if (gait !== null) return { name: gait === 'frena' ? `frena-${VIEW[facing]}0` : `corre-${VIEW[facing]}${gait}`, flip };
      return { name: `anda-${VIEW[facing]}${Math.floor(this.clock / WALK_MS) % 8}`, flip };
    }
    if (calm) this.interrupt();
    this.stopped += delta;
    if (this.stopped < TURN_MS && facing !== 'down') return { name: `pie-${VIEW[facing]}${Math.floor(this.clock / STAND_MS) % 4}`, flip };
    const frame = this.play(delta);
    if (frame) return { name: frame, flip: false };
    const blink = this.clock % BLINK_EVERY;
    if (blink < 210) return { name: blink < 60 || blink >= 150 ? 'parpadeo0' : 'parpadeo1', flip: false };
    return { name: `quieta${Math.floor(this.clock / STAND_MS) % 4}`, flip: false };
  }

  private play(delta: number): string | null {
    if (!this.antic) {
      this.wait -= delta;
      if (this.wait > 0) return null;
      if (this.bag.length === 0) this.bag = ANTIC_IDS.filter((id) => id !== this.last);
      this.last = this.bag.splice(Math.min(this.bag.length - 1, Math.floor(this.rng() * this.bag.length)), 1)[0]!;
      this.antic = new Strip(ANTICS[this.last]);
      delta = 0;
    }
    const frame = this.antic.advance(delta);
    if (!frame) {
      this.antic = null;
      this.wait = this.pause(BETWEEN_MS);
    }
    return frame;
  }
}
