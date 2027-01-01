import { hasRightViews, strideFor } from '../data/visitors3d';
import type { Facing8 } from './facing';
import { range, Strip, times, toRight, VIEW, WALK_VIEWS, type LionFrame, type Step } from './leon3d';
import { Stride } from './pace';
import type { Rng } from './wander';

/** Qué dibujo toca de un visitante en 3D en cada momento (sin Phaser). Los nombres son los de su hoja `<quien>-parque`. */
export const VISITOR_FRAMES: readonly string[] = [
  ...WALK_VIEWS.flatMap((v) => [...range(`anda-${v}`, 6), `pie-${v}0`]),
  'parpadea0', ...range('saluda', 3), ...range('senala', 2), ...range('rie', 2), ...range('acaricia', 2), ...range('propio', 3),
  ...range('sienta-abajo', 3), ...range('sienta-lado', 2), 'sienta-arriba0',
];
const RIGHT_FRAMES = VISITOR_FRAMES.filter((name) => /-(lado|bajando|subiendo)\d$|^(senala|acaricia)/.test(name)).map((name) => `${name}-derecha`);
const ALL_VISITOR_FRAMES = [...VISITOR_FRAMES, ...RIGHT_FRAMES];

export const visitorFramesFor = (who: string): readonly string[] => hasRightViews(who) ? ALL_VISITOR_FRAMES : VISITOR_FRAMES;

/** Usa la vista dibujada desde el otro lado cuando el detalle es asimétrico. */
export function visitorFrameFor(who: string, frame: LionFrame): LionFrame {
  return frame.flip && hasRightViews(who) ? { name: `${frame.name}-derecha`, flip: false } : frame;
}
/** Los de su hoja `<quien>-mano`. */
export const HAND_FRAMES: readonly string[] = WALK_VIEWS.flatMap((v) => [...range(`anda-${v}`, 6), `pie-${v}0`]);
/** Un dibujo de otra hoja que se llama igual: `mano|anda-lado0`. */
export const HAND = 'mano|';

export type Pose = 'libre' | 'mira' | 'acaricia' | 'sentado' | 'espera';

/** Lo que hace ahora, visto desde fuera. */
export interface VisitorNow {
  walking: boolean;
  facing: Facing8;
  /** Px de pantalla andados desde la última vez. */
  px: number;
  pose: Pose;
  /** Delante de una jaula: señala, o ríe con quien señala. */
  cue?: 'senala' | 'rie';
  /** Lo que señala o acaricia queda a su derecha. */
  aim?: boolean;
  /** De la mano: el paso de los dos (0–5); null si no. */
  hand?: number | null;
  /** La cuidadora pasa cerca. */
  keeperNear?: boolean;
  /** Tutorial: solo anda y se para. */
  calm?: boolean;
}

const TURN_MS = 700;
const BLINK_EVERY = 2900;
const BLINK_MS = 130;
const WAVE_REST_MS = 60_000;
const OWN_MIN_MS = 15_000;
const SAY_MS = 500;
const WAVE = times(3, [['saluda1', 130], ['saluda0', 110], ['saluda1', 130], ['saluda2', 110]]);
const LAUGH = times(4, [['rie0', 160], ['rie1', 160]]);
const POINT = times(3, [['senala0', 260], ['senala1', 260]]);
const PET = times(4, [['acaricia0', 300], ['acaricia1', 300]]);
const OWN: readonly Step[] = times(3, [['propio0', 260], ['propio1', 260], ['propio2', 300], ['propio1', 260]]);
const LOOK_AROUND_MS = 1500;

/** Px que avanza en cada vuelta de seis pasos: los pies no patinan. La silla, media vuelta de rueda. */
export const strideOf = (height: number, chair = false): number => (chair ? 15 : strideFor(height));

type Gesture = 'saluda' | 'senala' | 'rie' | 'acaricia' | 'propio';

export class VisitorLife {
  private readonly stride: Stride;
  private clock = 0;
  private stopped = 0;
  private strip: Strip | null = null;
  private gesture: Gesture | null = null;
  /** Lo que viene detrás del gesto de ahora. */
  private after: Gesture | null = null;
  private waveRest = 0;
  private ownIn: number;
  /** Ya ha hecho lo que tocaba en esta parada (señalar, reír, acariciar). */
  private said = false;
  private pose: Pose = 'libre';

  /** `mayShow`: ¿puede hacer ahora su gesto propio? (como mucho dos personas a la vez en pantalla). */
  constructor(
    height: number,
    chair = false,
    private readonly rng: Rng = Math.random,
    private readonly mayShow: () => boolean = () => true,
  ) {
    this.stride = new Stride(strideOf(height, chair), 6);
    this.ownIn = this.nextOwn();
  }

  /** ¿Está haciendo su gesto propio? */
  get showing(): boolean {
    return this.gesture === 'propio';
  }

  private nextOwn(): number {
    return OWN_MIN_MS * (1 + this.rng());
  }

  private play(gesture: Gesture, after: Gesture | null = null): void {
    this.gesture = gesture;
    this.after = after;
    this.strip = new Strip({ saluda: WAVE, senala: POINT, rie: LAUGH, acaricia: PET, propio: OWN }[gesture]);
  }

  private drop(): void {
    this.strip = null;
    this.gesture = null;
    this.after = null;
  }

  update(delta: number, now: VisitorNow): LionFrame {
    this.clock += delta;
    this.waveRest = Math.max(0, this.waveRest - delta);
    const flip = toRight(now.facing);
    const view = VIEW[now.facing];
    if (now.walking) {
      this.drop();
      this.stopped = 0;
      this.said = false;
      const step = this.stride.advance(now.px);
      return typeof now.hand === 'number' ? { name: `${HAND}anda-${view}${now.hand}`, flip } : { name: `anda-${view}${step}`, flip };
    }
    if (now.pose !== this.pose) {
      this.drop();
      this.said = false;
      this.pose = now.pose;
      this.stopped = 0;
    }
    this.stopped += delta;
    if (now.pose === 'sentado') return this.sit(view, flip);
    const still = { name: `pie-${view}0`, flip };
    if (now.calm) this.drop();
    else {
      this.ownIn -= delta;
      if (!this.strip && this.stopped > SAY_MS) this.choose(now);
      const frame = this.gestureFrame(delta);
      // De lado, hacia lo que miran; los demás gestos, de frente.
      if (frame) return { name: frame, flip: (this.gesture === 'senala' || this.gesture === 'acaricia') && now.aim === true };
    }
    // Mirando una jaula o a quien monta, sigue vuelto hacia allí.
    if (this.stopped < TURN_MS || now.pose !== 'libre') return view === 'abajo' ? this.front() : still;
    return this.front();
  }

  private front(): LionFrame {
    return { name: this.clock % BLINK_EVERY < BLINK_MS ? 'parpadea0' : 'pie-abajo0', flip: false };
  }

  private sit(view: string, flip: boolean): LionFrame {
    if (view === 'arriba') return { name: 'sienta-arriba0', flip: false };
    const side = view === 'lado';
    const turn = Math.floor(this.stopped / LOOK_AROUND_MS);
    return { name: side ? `sienta-lado${turn % 2}` : `sienta-abajo${[0, 1, 0, 2][turn % 4]}`, flip: side && flip };
  }

  private choose(now: VisitorNow): void {
    if (!this.said && (now.pose === 'mira' || now.pose === 'acaricia')) {
      if (now.cue === 'rie' && this.stopped < SAY_MS * 3) return;
      this.said = true;
      if (now.pose === 'acaricia') this.play('acaricia', 'rie');
      else if (now.cue === 'rie') this.play('rie');
      else this.play('senala', 'rie');
      return;
    }
    if (now.keeperNear && this.waveRest <= 0) {
      this.waveRest = WAVE_REST_MS;
      this.play('saluda');
    } else if (now.pose === 'libre' && this.ownIn <= 0 && this.mayShow()) {
      this.ownIn = this.nextOwn();
      this.play('propio');
    }
  }

  private gestureFrame(delta: number): string | null {
    const frame = this.strip?.advance(delta) ?? null;
    if (frame || !this.strip) return frame;
    const next = this.after;
    this.drop();
    if (!next) return null;
    this.play(next);
    return this.strip!.advance(0);
  }
}
