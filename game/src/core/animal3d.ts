import type { Reaction } from '../data/animals';
import type { FoodId } from '../data/foods';
import type { Facing8 } from './facing';
import { Strip, toRight, VIEW, type FoodLook, type LionFrame, type Step } from './leon3d';
import type { Rng } from './wander';

/**
 * Animales en 3D: qué dibujo toca en cada momento (sin Phaser). Vale para todas las especies: lo que hace cada una son
 * datos (`data/looks3d.ts`), con los nombres de los dibujos que saca Blender.
 */
export type Sheet3dKind = 'paseo' | 'comida' | 'cuidado' | 'barro';
export type Steps3d = Readonly<Record<string, readonly Step[]>>;
export interface Species3d {
  /** Cómo descansa: sentado (de frente) o de pie (de medio lado, hacia donde iba). */
  rest: 'sienta' | 'pie';
  /** Los gestos de todos los de la especie. */
  gestures: Steps3d;
  /** El gesto propio de cada animal, por su aspecto (`cabra-gordi`). */
  own: Steps3d;
  /** Dibujos que en el recinto suben del suelo más de lo que cabe en su cuadro: por aspecto, en partes de su altura. */
  lift?: Readonly<Record<string, Readonly<Record<string, number>>>>;
  /**
   * Los que beben en la orilla del agua de su recinto: sus dibujos (mirando a la izquierda) y los ms mínimos entre una vez y otra
   * (hasta el doble, al azar). En px: `reach`, lo que se queda de la charca; `snout`, lo que asoma el hocico por delante de su
   * centro (pasa los 8 de tierra pintados en el borde y toca el agua); `room`, su radio mientras bebe, para que no lo empujen.
   */
  drinks?: { steps: readonly Step[]; every: number; reach: number; snout: number; room: number };
  /**
   * Los que comen de las ramas altas de su recinto (`core/branches.ts`): sus dibujos (mirando a la izquierda), los ms mínimos entre una vez y otra (hasta el
   * doble, al azar) y lo que asoma el morro. Van en su hoja de paseo; si aún no los trae, no comen de lo alto y todo lo demás sigue igual.
   */
  browses?: { steps: readonly Step[]; frames: readonly string[]; every: number; reach: number };
  /** Los que nadan en el agua de su recinto (`core/swim.ts`); para los demás, el agua es un obstáculo. */
  swims?: {
    /** De 0 a 1: cuántas veces, al ir a algún sitio, elige el agua. */
    share: number;
    /** Por aspecto: cuántas veces más rápido nada, o anda, que los demás. */
    speed: Readonly<Record<string, number>>;
    walk: Readonly<Record<string, number>>;
    /** Quién va siempre detrás de quién, por aspecto. */
    follows: Readonly<Record<string, string>>;
    /** Lo que hacen en el agua: los gestos de todos y el propio de cada uno. */
    gestures: Steps3d;
    own: Steps3d;
    /** Cuántos caben en su agua a la vez; sin él, todos. */
    atMost?: number;
  };
  /**
   * Los que se tiran de barriga y resbalan, en vez de andar, algunas veces que van lejos (`desliza-*`, solo de los que nadan): de 0 a 1,
   * cuántas veces (`usual`, y por aspecto quien lo hace más), desde cuántos px y cuántas veces más rápido.
   */
  slides?: { usual: number; share: Readonly<Record<string, number>>; far: number; speed: number };
  /**
   * Los que se revuelcan en el charco cuando está de barro (`Pens.wallow`) y salen sucios: sus dibujos, los ms mínimos entre una vez y otra
   * (hasta el doble, al azar), quién va más a menudo (por aspecto, cuántas veces más) y su radio mientras tanto, para que los demás lo rodeen.
   * `low`: cuántos px por debajo del centro apoya los pies, para que a los grandes el cuerpo les quede dentro.
   * `water`: los que también juegan en él cuando está de agua; de ahí salen limpios.
   */
  wallows?: { steps: readonly Step[]; water?: readonly Step[]; every: number; eager: Readonly<Record<string, number>>; room: number; low?: number };
  /** Los gestos de quien está sucio: sus dibujos, como todos los de la hoja `barro`, empiezan por `barro-`. */
  soiled?: Steps3d;
  /** La cara de gusto cuando un visitante la acaricia (granja de contacto). */
  cuddle?: readonly Step[];
  /** De 0 a 1: cuántas veces, al ir a algún sitio, va detrás de las demás. */
  herd?: number;
  /** Los que andan por tierra, por aspecto: cuántas veces más rápido que los demás, y quién va siempre detrás de quién (los que nadan, en `swims`). */
  walk?: Readonly<Record<string, number>>;
  follows?: Readonly<Record<string, string>>;
  /** Los que se suben a las piezas de su jaula (`core/perch.ts`): los gestos que caben en una repisa, y los dibujos del salto, si los tienen. */
  perches?: { gestures: readonly string[]; leap?: readonly string[] };
  reactions: Readonly<Record<Reaction, readonly Step[]>>;
  /** Quien come algo a su manera, por aspecto y comida; sus dibujos van solo en su hoja de comida. */
  treats?: Readonly<Record<string, Partial<Record<FoodId, readonly Step[]>>>>;
  /** Dibujos que tiene que traer cada hoja. */
  sheets: Readonly<Record<Exclude<Sheet3dKind, 'barro'>, readonly string[]>> & { readonly barro?: readonly string[] };
}

/** El barro de un animal: si está sucio (y ya tiene sus dibujos) y si está en el charco para revolcarse. */
export interface Mud3d {
  dirty?: boolean;
  /** `true`, en el barro; `'water'`, en el charco de agua. */
  wallow?: boolean | 'water';
}
/** El mismo dibujo, con barro. */
const MUDDY = 'barro-';
/** ¿Se le ve ya el barro en el propio dibujo? */
export const showsMud = (name: string | null): boolean => name !== null && /^(barro-|revuelca)/.test(name);

/** Cuánto encoge un animal sentado en el recinto, y cuánto en los retratos (de 0 a 1). */
export interface Size3d {
  seat: number;
  portrait: number;
}
/** Lo que mide en el recinto con ese dibujo: a cuatro patas (anda, de pie o bebe), entero; si no, encogido. */
export const sizeOf = (name: string, size: Size3d | undefined): number => (!size || /^(anda-|pie-|bebe)/.test(name) ? 1 : size.seat);

const WALK_MS = 80;
/** Ms de cada dibujo al nadar (son 4). */
const SWIM_MS = 150;
/** Ms de cada dibujo al resbalar de barriga (son 2). */
const SLIDE_MS = 130;
const BREATHE_MS = 260;
/** Un enfermo respira más despacio. */
const SICK_MS = 480;
/** Ms que sigue mirando hacia donde iba, antes de volverse. */
const STAND_FIRST = 400;
const BLINK_EVERY = 2700;
/** Ms mínimos hasta el primer gesto y entre uno y otro (hasta el doble, al azar). */
const PEN_FIRST = 2000;
const PEN_BETWEEN = 10_000;
const MEAL_BETWEEN = 4000;
const SNEEZE_BETWEEN = 6000;
/** Ms que una caricia espera a que acabe de llegar. */
const CUDDLE_WAIT = 2000;

const SNEEZE: readonly Step[] = [['estornuda0', 220], ['estornuda1', 420], ['estornuda2', 320], ['estornuda3', 420]];
const CURED: readonly Step[] = [['feliz0', 110], ['feliz1', 100], ['feliz2', 170], ['feliz1', 100]];

const pause = (rng: Rng, min: number): number => min * (1 + rng());

/** Va sacando gestos con descansos: no repite ninguno hasta que han salido todos. */
class Gestures {
  private strip: Strip | null = null;
  private wait: number;
  private bag: string[] = [];
  private last: string | null = null;
  /** `opening`: el que sale primero (el suyo propio: es lo que le hace distinto). */
  constructor(private readonly steps: Steps3d, private readonly rng: Rng, first: number, private readonly between: number, private readonly opening: string | null = null) {
    this.wait = pause(rng, first);
  }

  get busy(): boolean {
    return this.strip !== null;
  }

  /** Deja a medias el que esté haciendo. */
  cut(): void {
    if (!this.strip) return;
    this.strip = null;
    this.wait = pause(this.rng, this.between);
  }

  /** El dibujo del gesto, o null si toca descansar. */
  play(delta: number): string | null {
    if (!this.strip) {
      this.wait -= delta;
      if (this.wait > 0) return null;
      this.last = this.pick();
      this.strip = new Strip(this.steps[this.last]!);
      delta = 0;
    }
    const frame = this.strip.advance(delta);
    if (!frame) this.cut();
    return frame;
  }

  private pick(): string {
    if (this.last === null && this.opening !== null) {
      this.bag = Object.keys(this.steps).filter((id) => id !== this.opening);
      return this.opening;
    }
    if (this.bag.length === 0) {
      const all = Object.keys(this.steps);
      this.bag = all.length > 1 ? all.filter((id) => id !== this.last) : all;
    }
    return this.bag.splice(Math.min(this.bag.length - 1, Math.floor(this.rng() * this.bag.length)), 1)[0]!;
  }
}

/** Quieto: respira y parpadea cada pocos segundos. */
class Still {
  private clock = 0;
  constructor(private readonly rest = 'quieto', private readonly blink = 'parpadeo') {}
  frame(delta: number): string {
    this.clock += delta;
    const blink = this.clock % BLINK_EVERY;
    if (this.clock > BLINK_EVERY && blink < 210) return blink < 60 || blink >= 150 ? `${this.blink}0` : `${this.blink}1`;
    return `${this.rest}${Math.floor(this.clock / BREATHE_MS) % 4}`;
  }
}

/** Malito: respira despacio y, de vez en cuando, estornuda. */
class Ailing {
  private clock = 0;
  private readonly sneezes: Gestures;
  constructor(rng: Rng) {
    this.sneezes = new Gestures({ estornuda: SNEEZE }, rng, SNEEZE_BETWEEN / 2, SNEEZE_BETWEEN);
  }
  frame(delta: number): string {
    this.clock += delta;
    return this.sneezes.play(delta) ?? `enfermo${Math.floor(this.clock / SICK_MS) % 4}`;
  }
}

/** En el recinto: anda; al pararse mira un momento hacia donde iba, descansa y hace gestos. */
export class PenLife {
  private clock = 0;
  private stopped = 0;
  private readonly still = new Still();
  private readonly ailing: Ailing;
  private readonly gestures: Gestures;
  private readonly floating = new Still('flota', 'flotaparpadeo');
  /** Los gestos del agua; null si no nada. */
  private readonly splashes: Gestures | null;
  private afloat = false;
  private sip: Strip | null = null;
  private cuddle: Strip | null = null;
  /** Ms que le quedan a una caricia que la ha pillado andando. */
  private cuddleWait = 0;
  private full = false;
  /** Los gestos de estar sucio; null si su especie no tiene dibujos con barro. */
  private readonly grime: Gestures | null;
  private dirty = false;
  private wallow: Strip | null = null;
  private done = false;
  /** Va de barriga: resbala en vez de andar. Malito, nunca. */
  sliding = false;
  /** Lo que tiene a ese lado no es el agua, sino una rama. */
  browsing = false;
  /** Subido a algo: solo los gestos que caben ahí. */
  perched = false;
  /** Por dónde va de un salto, de 0 a 1; null si no salta. */
  leap: number | null = null;
  private readonly high: Gestures | null;
  constructor(private readonly def: Species3d, look: string, rng: Rng = Math.random) {
    const own = def.own[look];
    this.ailing = new Ailing(rng);
    this.gestures = new Gestures(own ? { ...def.gestures, propio: own } : def.gestures, rng, PEN_FIRST, PEN_BETWEEN, own ? 'propio' : null);
    const { perches } = def;
    this.high = perches ? new Gestures(Object.fromEntries(perches.gestures.map((id) => [id, def.gestures[id]!])), rng, PEN_FIRST, PEN_BETWEEN) : null;
    this.grime = def.soiled ? new Gestures(def.soiled, rng, PEN_FIRST, PEN_BETWEEN) : null;
    const { swims } = def;
    const wet = swims?.own[look];
    this.splashes = swims ? new Gestures(wet ? { ...swims.gestures, propio: wet } : swims.gestures, rng, PEN_FIRST, PEN_BETWEEN, wet ? 'propio' : null) : null;
  }

  /** ¿A mitad de un gesto? El recinto espera a que lo acabe antes de llevarlo a otro sitio. */
  get busy(): boolean {
    return this.gestures.busy || this.splashes?.busy === true || this.sip !== null || this.cuddle !== null || this.wallow !== null || this.grime?.busy === true || this.high?.busy === true;
  }

  /** La acarician: en cuanto esté parada, cara de gusto. */
  petted(): void {
    if (this.def.cuddle && !this.cuddle) this.cuddleWait = CUDDLE_WAIT;
  }

  /** Lo que hace en la orilla, o junto a la rama. */
  private get mouthful(): readonly Step[] | undefined {
    return (this.browsing ? this.def.browses : this.def.drinks)?.steps;
  }

  /** ¿Ha acabado de beber, o lo ha dejado a medias? Hasta que se aparta de la orilla. */
  get sated(): boolean {
    return this.full;
  }

  /** ¿Ha acabado de revolcarse, o lo ha dejado a medias? Hasta que sale del charco. */
  get rolled(): boolean {
    return this.done;
  }

  /**
   * `calm`: no es momento de gestos (el tutorial, o la cuidadora viene a verlo). `shore`: está en la orilla para beber, con
   * el agua a ese lado. `afloat`: está nadando. `mud`: sucio, o en el charco para revolcarse.
   */
  update(delta: number, walking: boolean, facing: Facing8, sick: boolean, calm = false, shore: 'left' | 'right' | null = null, afloat = false, mud: Mud3d = {}): LionFrame {
    if (this.leap !== null && this.def.perches?.leap) {
      for (const g of [this.gestures, this.high]) g?.cut();
      const { leap } = this.def.perches;
      this.clock += delta;
      this.stopped = 0;
      return { name: leap[Math.min(leap.length - 1, Math.floor(this.leap * leap.length))]!, flip: toRight(facing) };
    }
    (this.perched ? this.gestures : this.high)?.cut();
    const dirty = mud.dirty === true && !sick && this.grime !== null;
    if (dirty !== this.dirty) {
      this.dirty = dirty;
      this.gestures.cut();
      this.grime?.cut();
    }
    if (!mud.wallow) this.done = false;
    else if (walking || calm || sick || !this.def.wallows || (mud.wallow === 'water' && !this.def.wallows.water)) this.done = true;
    if (!mud.wallow || this.done) this.wallow = null;
    else {
      this.gestures.cut();
      this.grime?.cut();
      this.clock += delta;
      const frame = (this.wallow ??= new Strip(mud.wallow === 'water' ? this.def.wallows!.water! : this.def.wallows!.steps)).advance(delta);
      if (frame) return { name: frame, flip: toRight(facing) };
      this.wallow = null;
      this.done = true;
      delta = 0;
    }
    if (!dirty) return this.live(delta, (this.perched && this.high) || this.gestures, walking, facing, sick, calm, shore, afloat);
    // Sucio no bebe ni pone cara de gusto: no hay dibujos de eso con barro.
    this.cuddleWait = 0;
    const { name, flip } = this.live(delta, this.grime!, walking, facing, false, calm, null, false);
    // Si ya estaba en la orilla, que la deje: si no, se quedaría allí clavado hasta que lo bañaran.
    this.full = shore !== null;
    return { name: name.startsWith(MUDDY) ? name : `${MUDDY}${name}`, flip };
  }

  private live(delta: number, gestures: Gestures, walking: boolean, facing: Facing8, sick: boolean, calm: boolean, shore: 'left' | 'right' | null, afloat: boolean): LionFrame {
    this.clock += delta;
    const flip = toRight(facing);
    if (afloat !== this.afloat) {
      this.afloat = afloat;
      gestures.cut();
      this.splashes?.cut();
    }
    if (afloat && this.splashes) return this.swim(delta, this.splashes, walking, facing, calm || sick);
    if (walking || calm || sick) gestures.cut();
    if (calm || sick) this.cuddleWait = 0;
    if (walking || calm || sick) this.cuddle = null;
    this.cuddleWait = Math.max(0, this.cuddleWait - delta);
    if (!shore) this.full = false;
    else if (walking || calm || sick || !this.mouthful) this.full = true;
    if (!shore || this.full) this.sip = null;
    if (walking) {
      this.stopped = 0;
      if (this.sliding && !sick && this.def.slides) return { name: `desliza-${VIEW[facing]}${Math.floor(this.clock / SLIDE_MS) % 2}`, flip };
      return { name: `anda-${VIEW[facing]}${Math.floor(this.clock / WALK_MS) % 8}`, flip };
    }
    const restFlip = flip && this.def.rest === 'pie';
    if (sick) return { name: this.ailing.frame(delta), flip: restFlip };
    this.stopped += delta;
    if (this.stopped < STAND_FIRST) return { name: `pie-${VIEW[facing]}0`, flip };
    if (shore && !this.full) {
      gestures.cut();
      const frame = (this.sip ??= new Strip(this.mouthful!)).advance(delta);
      if (frame) return { name: frame, flip: shore === 'right' };
      this.sip = null;
      this.full = true;
    }
    if (this.cuddleWait > 0 && !this.cuddle) {
      this.cuddleWait = 0;
      gestures.cut();
      this.cuddle = new Strip(this.def.cuddle!);
      delta = 0;
    }
    if (this.cuddle) {
      const frame = this.cuddle.advance(delta);
      if (frame) return { name: frame, flip: restFlip };
      this.cuddle = null;
    }
    const gesture = calm ? null : gestures.play(delta);
    return { name: gesture ?? this.still.frame(delta), flip: restFlip };
  }

  /** En el agua: nada; parado, flota y hace sus gestos. Malito o si lo llaman, solo flota: va camino de la orilla. */
  private swim(delta: number, splashes: Gestures, moving: boolean, facing: Facing8, calm: boolean): LionFrame {
    const flip = toRight(facing);
    if (moving || calm) splashes.cut();
    this.stopped = moving ? 0 : this.stopped + delta;
    if (this.stopped < STAND_FIRST) return { name: `nada-${VIEW[facing]}${Math.floor(this.clock / SWIM_MS) % 4}`, flip };
    return { name: (calm ? null : splashes.play(delta)) ?? this.floating.frame(delta), flip };
  }
}

const SIDES = { [-1]: 'izq', 0: 'cen', 1: 'der' } as const;

/** Los dibujos de lo que come a su manera (`treats`): solo los trae su hoja. */
export const treatFrames = (def: Species3d, look: string): string[] => Object.values(def.treats?.[look] ?? {}).flatMap((steps) => steps.map(([name]) => name));

/** Comiendo: la reacción manda; si no, sigue la comida; si no, espera haciendo gestos. Malito, no le apetece nada. */
export class MealLife {
  private readonly still = new Still();
  private readonly ailing: Ailing;
  private readonly gestures: Gestures;
  private reaction: Strip | null = null;
  private food: FoodLook | null = null;
  constructor(private readonly def: Species3d, rng: Rng = Math.random, private readonly own = '') {
    this.ailing = new Ailing(rng);
    // Con la comida delante, solo los gestos que trae su hoja.
    const known = Object.entries(def.gestures).filter(([, steps]) => steps.every(([name]) => def.sheets.comida.includes(name)));
    this.gestures = new Gestures(Object.fromEntries(known), rng, MEAL_BETWEEN / 2, MEAL_BETWEEN);
  }

  look(food: FoodLook | null): void {
    this.food = food;
  }

  react(reaction: Reaction, food?: FoodId): void {
    this.food = null;
    this.reaction = new Strip((food && this.def.treats?.[this.own]?.[food]) ?? this.def.reactions[reaction]);
  }

  update(delta: number, sick: boolean, calm = false): LionFrame {
    const at = (name: string): LionFrame => ({ name, flip: false });
    const frame = this.reaction?.advance(delta) ?? null;
    if (frame) return at(frame);
    this.reaction = null;
    if (sick) return at(this.ailing.frame(delta));
    if (this.food) {
      this.gestures.cut();
      return at(`${this.food.near ? 'abre' : 'mira'}-${SIDES[this.food.side]}`);
    }
    if (calm) this.gestures.cut();
    return at((calm ? null : this.gestures.play(delta)) ?? this.still.frame(delta));
  }
}

/** En la clínica: malito hasta que se cura; después, de fiesta. */
export class CareLife {
  private readonly ailing: Ailing;
  private party: Strip | null = null;
  constructor(_def: Species3d, rng: Rng = Math.random) {
    this.ailing = new Ailing(rng);
  }

  cured(): void {
    this.party = new Strip(CURED);
  }

  update(delta: number): LionFrame {
    if (!this.party) return { name: this.ailing.frame(delta), flip: false };
    const frame = this.party.advance(delta);
    if (frame) return { name: frame, flip: false };
    this.cured();
    return { name: CURED[0]![0], flip: false };
  }
}

/** Los retratos (comida, clínica y cura): cuánto mide de pie y cuánto bajan sus patas, frente al dibujo de siempre. */
const PORTRAIT_SIZE = 1.05;
const PORTRAIT_DROP = 0.1;

/** Dónde pisa y cuánto mide un retrato en 3D, según el sitio del dibujo de siempre. `size`: más pequeño que los demás. */
export function portraitPlace(base: { y: number; displayHeight: number; originY: number }, size = 1): { feet: number; height: number } {
  return { feet: base.y + base.displayHeight * (1 - base.originY + PORTRAIT_DROP), height: base.displayHeight * PORTRAIT_SIZE * size };
}
