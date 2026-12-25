import type { Facing8 } from './facing';
import type { Reaction } from '../data/animals';
import type { Rng } from './wander';

/**
 * Prueba del león y la leona en 3D: qué dibujo toca en cada momento (sin Phaser). Los nombres son los de las hojas que
 * saca Blender (`dibujos3d` del manifiesto).
 */
export interface LionFrame {
  name: string;
  /** Las hojas solo traen el perfil izquierdo: el derecho es el mismo del revés. */
  flip: boolean;
}
/** Un dibujo y los ms que se ve. */
export type Step = readonly [name: string, ms: number];

export const times = (n: number, steps: readonly Step[]): Step[] => Array.from({ length: n }, () => steps).flat();
const BREATHE: readonly Step[] = [0, 1, 2, 3].map((i): Step => [`quieto${i}`, 260]);

export const GESTURES = {
  parpadea: [['parpadeo0', 60], ['parpadeo1', 90], ['parpadeo0', 60]],
  guina: [['guino0', 80], ['guino1', 550], ['guino0', 80]],
  acaricia: [['cara0', 130], ...times(2, [['cara1', 110], ['cara2', 110], ['cara3', 110], ['cara4', 110]]), ['cara0', 130]],
  rasca: [['rasca0', 140], ...times(4, [['rasca1', 60], ['rasca2', 60], ['rasca3', 60], ['rasca2', 60]]), ['rasca0', 140]],
} satisfies Record<string, readonly Step[]>;
export type Gesture = keyof typeof GESTURES;
const GESTURE_IDS = Object.keys(GESTURES) as Gesture[];

const CHEW: readonly Step[] = [0, 1, 2, 3].map((i): Step => [`mastica${i}`, 110]);
const LICK: readonly Step[] = [['relame0', 130], ['relame1', 90], ['relame2', 130], ['relame1', 90]];
const CHEER: readonly Step[] = [['feliz0', 90], ['feliz1', 90], ['feliz2', 140], ['feliz1', 90]];
/** El león no tiene comida favorita (`especial`): su alegría va también al acabar de comer. */
export const REACTIONS: Record<Reaction, readonly Step[]> = {
  come: [...times(2, CHEW), ...LICK, ...CHEER],
  especial: [...CHEW, ...times(3, CHEER), ...LICK],
  rechaza: times(3, [['asco0', 90], ['asco1', 60], ['asco2', 90], ['asco1', 60]]),
};

const WALK_MS = 80;
const STAND_MS = 260;
export const VIEW: Record<Facing8, string> = {
  down: 'abajo', left: 'lado', right: 'lado', up: 'arriba',
  'down-left': 'bajando', 'down-right': 'bajando', 'up-left': 'subiendo', 'up-right': 'subiendo',
};
/** Las vistas que tiene que traer la hoja de andar de un animal o de la cuidadora. */
export const WALK_VIEWS = ['abajo', 'lado', 'arriba', 'bajando', 'subiendo'] as const;
/** Todas las vistas miran a la izquierda: hacia la derecha, el mismo dibujo del revés. */
export const toRight = (facing: Facing8): boolean => facing.endsWith('right');

/** Toca una tira de dibujos y dice cuándo se acaba. */
export class Strip {
  private at = 0;
  constructor(private readonly steps: readonly Step[]) {}
  /** El dibujo de ahora, o null si ya se ha acabado. */
  advance(delta: number): string | null {
    this.at += delta;
    let end = 0;
    for (const [name, ms] of this.steps) {
      end += ms;
      if (this.at < end) return name;
    }
    return null;
  }
}

/** Sentado: respira y, cada poco, hace un gesto (nunca dos veces seguidas el mismo). */
class Sitting {
  private strip: Strip | null = null;
  private last: Gesture | null = null;
  private pause: number;
  private clock = 0;
  constructor(private readonly rng: Rng, private readonly minPause: number) {
    this.pause = this.nextPause();
  }
  private nextPause(): number {
    return this.minPause + this.rng() * this.minPause;
  }
  step(delta: number): string {
    this.clock += delta;
    if (!this.strip) {
      this.pause -= delta;
      if (this.pause <= 0) {
        const options = GESTURE_IDS.filter((g) => g !== this.last);
        this.last = options[Math.min(options.length - 1, Math.floor(this.rng() * options.length))]!;
        this.strip = new Strip(GESTURES[this.last]);
        delta = 0;
      }
    }
    const frame = this.strip?.advance(delta) ?? null;
    if (frame) return frame;
    if (this.strip) {
      this.strip = null;
      this.pause = this.nextPause();
    }
    return BREATHE[Math.floor(this.clock / BREATHE[0]![1]) % BREATHE.length]![0];
  }
}

/** Ms que sigue de pie al pararse, antes de sentarse. */
const STAND_FIRST = 500;

/** En el recinto: anda; al pararse se queda un momento de pie, se sienta y hace gestos hasta que vuelve a andar. */
export class LionLife {
  private clock = 0;
  private stopped = 0;
  private sitting: Sitting | null = null;
  constructor(private readonly rng: Rng = Math.random) {}

  update(delta: number, walking: boolean, facing: Facing8): LionFrame {
    this.clock += delta;
    const flip = toRight(facing);
    if (walking) {
      this.stopped = 0;
      this.sitting = null;
      return { name: `anda-${VIEW[facing]}${Math.floor(this.clock / WALK_MS) % 8}`, flip };
    }
    this.stopped += delta;
    if (this.stopped < STAND_FIRST) return { name: `pie-${VIEW[facing]}${Math.floor(this.clock / STAND_MS) % 4}`, flip };
    this.sitting ??= new Sitting(this.rng, 450);
    return { name: this.sitting.step(delta), flip: false };
  }
}

/** Hacia dónde mira la comida (izquierda, centro, derecha) y si ya está cerca de la boca. */
export interface FoodLook {
  side: -1 | 0 | 1;
  near: boolean;
}
const SIDES = { [-1]: 'izq', 0: 'cen', 1: 'der' } as const;

/** Comiendo: la reacción manda; si no, sigue la comida; si no, espera sentado haciendo gestos. */
export class LionMeal {
  private readonly sitting: Sitting;
  private reaction: Strip | null = null;
  private food: FoodLook | null = null;
  constructor(rng: Rng = Math.random) {
    this.sitting = new Sitting(rng, 900);
  }

  look(food: FoodLook | null): void {
    this.food = food;
  }

  react(reaction: Reaction): void {
    this.food = null;
    this.reaction = new Strip(REACTIONS[reaction]);
  }

  update(delta: number): LionFrame {
    const frame = this.reaction?.advance(delta) ?? null;
    if (frame) return { name: frame, flip: false };
    this.reaction = null;
    if (this.food) return { name: `${this.food.near ? 'abre' : 'mira'}-${SIDES[this.food.side]}`, flip: false };
    return { name: this.sitting.step(delta), flip: false };
  }
}

export const range = (name: string, n: number): string[] => Array.from({ length: n }, (_, i) => `${name}${i}`);
const SITTING = [...range('quieto', 4), ...range('parpadeo', 2), ...range('guino', 2), ...range('cara', 5), ...range('rasca', 4)];
/** Los dibujos que tiene que traer cada hoja; si falta alguno, se usa el león de siempre. */
export const LION_FRAMES = {
  paseo: [...SITTING, ...WALK_VIEWS.flatMap((v) => [...range(`anda-${v}`, 8), ...range(`pie-${v}`, 4)])],
  comida: [...SITTING, ...['izq', 'cen', 'der'].flatMap((v) => [`mira-${v}`, `abre-${v}`]), ...range('mastica', 4), ...range('relame', 3), ...range('asco', 3), ...range('feliz', 3)],
} as const;
export type LionSheet = keyof typeof LION_FRAMES;
export type LionKind = 'leon' | 'leona';

interface Smoothable {
  source: readonly { scaleMode: number }[];
  setFilter(mode: number): void;
}
/** Suaviza una hoja la primera vez que se usa. Repetirlo por cada dibujo congelaba el juego: en una gráfica floja, 0,2 s cada vez. */
export function smoothOnce(sheet: Smoothable, linear: number): void {
  if (sheet.source[0]?.scaleMode !== linear) sheet.setFilter(linear);
}
