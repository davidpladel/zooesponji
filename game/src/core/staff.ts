import { STAFF, strideFor, type StaffCard } from '../data/visitors3d';
import { quietTiles, type ParkMap } from './crowd3d';
import { Heading, type Facing, type Facing8 } from './facing';
import { KEEP_OFF } from './group';
import { range, Strip, times, toRight, VIEW, WALK_VIEWS, type LionFrame, type Step } from './leon3d';
import { stepAlongPath, tileCenter, worldToTile, type Vec } from './movement';
import { Stride } from './pace';
import { findPath, isWalkable, type Point } from './pathfinding';
import { pickRandom, type Rng } from './wander';

/**
 * Los dos niños cuidadores (sin Phaser): cada uno por su zona, trabajan, saludan a la cuidadora (una de cada dos veces), se chocan
 * la mano al cruzarse y, de vez en cuando, hacen una gracia. Solo ambiente: ni montan, ni acarician, ni se sientan.
 */
const HELLO_VIEWS = ['abajo', 'lado', 'arriba'] as const;
export const STAFF_FRAMES: readonly string[] = [
  ...WALK_VIEWS.flatMap((v) => [...range(`anda-${v}`, 6), `pie-${v}0`]), 'parpadea0', ...range('rie', 2),
  ...HELLO_VIEWS.flatMap((v) => [...range(`hola-${v}`, 3), ...range(`gesto-${v}`, 3)]), ...range('choca', 4), ...range('trabaja', 4),
];

export const HELLO_NEAR = 64;
export const HELLO_FAR = 120;
export const HELLO_REST_MS = 45_000;
const HELLO_MS = 1000;
export const CLAP_NEAR = 28;
export const CLAP_REST_MS = 60_000;
const CLAP_MS = 1500;
const CLAP_APART = 8;
/** Si a los dos les toca saludarla, uno medio segundo después del otro. */
const STAGGER_MS = 500;
const ANTIC_MS = 25_000;
const CROSS_MS = 90_000;
const CROSS_VARY_MS = 60_000;
/** Al volver de otra pantalla, un rato tranquilos. */
export const CALM_MS = 3000;
const SPEED = 28;
const WORK_MS = 4000;
const CHORE_REACH = 24;

const each = (name: string, ms: readonly number[]): Step[] => ms.map((m, i): Step => [`${name}${i}`, m]);
const danced = (name: string): Step[] => [...times(3, each(name, [230, 230, 230, 230])), [`${name}4`, 350], [`${name}5`, 750]];
const told = (name: string): Step[] => each(name, [500, 500, 500, 500, 500, 900]);
/** De 2 a 4 segundos cada una; las de bailar repiten el paso, las demás cuentan su historia de seguido. */
export const STAFF_ANTICS = {
  hojas: told('hojas'), guitarra: danced('guitarra'), equilibrio: told('equilibrio'), torre: danced('torre'),
  arcoiris: told('arcoiris'), mariposa: told('mariposa'), cubo: told('cubo'), baila: danced('baila'),
} satisfies Record<string, readonly Step[]>;
export type StaffAntic = keyof typeof STAFF_ANTICS;

const dist = (a: Vec, b: Vec): number => Math.hypot(a.x - b.x, a.y - b.y);

/** Una de cada dos: una bolsa con un sí y un no, que se baraja al vaciarse. La primera vez, siempre sí. */
export class HelloBag {
  private bag: boolean[] = [false, true];
  constructor(private readonly rng: Rng) {}
  draw(): boolean {
    if (this.bag.length === 0) this.bag = this.rng() < 0.5 ? [true, false] : [false, true];
    return this.bag.pop()!;
  }
}

export interface StaffNow {
  /** La cuidadora; `free`: quieta y a pie, así que puede devolver el saludo. */
  keeper: { at: Vec; free: boolean };
  seen(at: Vec): boolean;
  tutorial: boolean;
}

type Doing = 'anda' | 'trabaja' | 'saluda' | 'choca' | 'gracia';

export class StaffMember {
  pos: Vec;
  facing: Facing8 = 'down';
  doing: Doing = 'trabaja';
  /** No está en el parque (tutorial). */
  away = false;
  leaving = false;
  /** ¿Están sus hojas? Sin la suya no sale; sin la de gracias, no las hace. */
  ready = true;
  playful = true;
  frame: LionFrame = { name: 'pie-abajo0', flip: false };
  /** Lo que lleva saludado y las gracias hechas (para las pruebas). */
  readonly log: string[] = [];

  route: Vec[] = [];
  left = 0;
  near = false;
  /** Le toca saludarla en cuanto pueda. */
  wants = false;
  /** Un «sí» que no pudo dar: queda para la próxima. */
  owed = false;
  helloRest = 0;
  private wave = false;
  strip: Strip | null = null;
  anticIn: number;
  private antics: StaffAntic[] = [];
  private lastAntic: StaffAntic | null = null;
  private readonly bag: HelloBag;
  private readonly heading = new Heading();
  private readonly stride: Stride;
  private clock = 0;

  constructor(readonly card: StaffCard, at: Vec, private readonly rng: Rng) {
    this.pos = { ...at };
    this.bag = new HelloBag(rng);
    this.stride = new Stride(strideFor(card.height), 6);
    this.anticIn = ANTIC_MS * (1 + rng());
  }

  get busy(): boolean {
    return this.doing === 'saluda' || this.doing === 'choca';
  }

  /** Ella se acerca o se aleja. El sorteo se hace una sola vez, al entrar. */
  watch(keeper: Vec, seen: boolean): void {
    const d = dist(keeper, this.pos);
    if (d > HELLO_FAR) {
      if (this.near && this.wants) this.owed = true;
      this.near = false;
      this.wants = false;
    } else if (!this.near && d < HELLO_NEAR && seen) {
      this.near = true;
      if (this.helloRest > 0) return;
      this.wants = this.owed || this.bag.draw();
      this.owed = false;
    }
  }

  hello(keeper: Vec, ratio: number): void {
    this.wants = false;
    this.helloRest = HELLO_REST_MS;
    this.doing = 'saluda';
    this.left = HELLO_MS;
    const dx = keeper.x - this.pos.x;
    const dy = (keeper.y - this.pos.y) * ratio;
    this.facing = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    const kind = this.wave ? 'gesto' : 'hola';
    this.wave = !this.wave;
    this.log.push(kind);
    const name = `${kind}-${VIEW[this.facing]}`;
    this.strip = new Strip(times(2, [[`${name}0`, 125], [`${name}1`, 125], [`${name}2`, 125], [`${name}1`, 125]]));
  }

  clap(facing: Facing): void {
    this.doing = 'choca';
    this.left = CLAP_MS;
    this.facing = facing;
    this.log.push('choca');
    this.strip = new Strip([['choca0', 220], ['choca1', 200], ['choca2', 200], ['choca3', 200], ['rie0', 170], ['rie1', 170], ['rie0', 170], ['rie1', 170]]);
  }

  antic(): void {
    const fresh = this.antics.length === 0;
    if (fresh) this.antics = [...this.card.antics];
    // Hasta que salgan todas no se repite ninguna, ni la última abre la vuelta siguiente.
    const options = fresh ? this.antics.filter((a) => a !== this.lastAntic) : this.antics;
    const next = pickRandom(options, this.rng)!;
    this.antics = this.antics.filter((a) => a !== next);
    this.lastAntic = next;
    this.log.push(next);
    this.doing = 'gracia';
    this.strip = new Strip(STAFF_ANTICS[next]);
    this.anticIn = ANTIC_MS * (1 + this.rng());
  }

  /** Sigue con lo suyo: andando si le queda camino, o trabajando. */
  resume(): void {
    this.strip = null;
    this.doing = this.route.length > 0 ? 'anda' : 'trabaja';
    if (this.doing === 'trabaja') this.left = Math.max(this.left, 500);
  }

  walk(delta: number, ratio: number): void {
    const from = this.pos;
    const { pos, remaining } = stepAlongPath(from, this.route, SPEED, delta, ratio);
    const dx = pos.x - from.x;
    const dy = (pos.y - from.y) * ratio;
    this.pos = pos;
    this.route = remaining;
    this.facing = this.heading.update(dx, dy, this.facing.includes('up') ? 'up' : 'down');
    this.frame = { name: `anda-${VIEW[this.facing]}${this.stride.advance(Math.hypot(dx, dy))}`, flip: toRight(this.facing) };
    if (remaining.length > 0) return;
    this.doing = 'trabaja';
    this.left = WORK_MS * (1 + this.rng());
  }

  /** El dibujo de ahora si no anda. */
  stand(delta: number, still: boolean): void {
    this.clock += delta;
    const name = this.strip?.advance(delta) ?? null;
    if (this.strip) {
      if (name) this.frame = { name, flip: this.doing !== 'gracia' && !name.startsWith('rie') && toRight(this.facing) };
      else this.strip = null;
      return;
    }
    if (still) this.frame = { name: this.clock % 2700 < 130 ? 'parpadea0' : 'pie-abajo0', flip: false };
    else this.frame = { name: `trabaja${Math.floor(this.clock / 260) % 4}`, flip: false };
  }
}

export class Staff {
  readonly members: readonly StaffMember[];
  private readonly quiet: Point[];
  /** Por zona, las casillas donde hay algo que cuidar. */
  private readonly chores: Record<StaffCard['zone'], Point[]>;
  private crossIn: number;
  private crossing = 0;
  private clapRest = 0;
  private stagger = 0;
  private calm = 0;
  /** Le han saludado y ella puede contestar. */
  private answered = false;

  constructor(private readonly map: ParkMap & { chores: readonly Vec[] }, private readonly rng: Rng = Math.random) {
    this.quiet = quietTiles(map);
    const near = this.quiet.filter((t) => {
      const at = tileCenter(t, map.tile);
      return map.chores.some((c) => dist(c, at) < CHORE_REACH) || map.pens.some(({ rect: r }) => at.x > r.x - map.tile && at.x < r.x + r.width + map.tile && at.y > r.y - map.tile && at.y < r.y + r.height + map.tile);
    });
    const all = near.length > 0 ? near : this.quiet;
    this.chores = { arriba: all.filter((t) => this.zoneOf(t) === 'arriba'), abajo: all.filter((t) => this.zoneOf(t) === 'abajo') };
    this.members = STAFF.flatMap((card) => {
      const start = pickRandom(this.chores[card.zone], rng);
      return start ? [new StaffMember(card, tileCenter(start, map.tile), rng)] : [];
    });
    this.crossIn = this.nextCross();
  }

  private nextCross(): number {
    return CROSS_MS + CROSS_VARY_MS * this.rng();
  }

  zoneOf(t: Point): StaffCard['zone'] {
    return t.y < this.map.paths.height / 2 ? 'arriba' : 'abajo';
  }

  /** Se vuelve de dar de comer, la tienda…: un momento sin saludos ni gracias. */
  settle(): void {
    this.calm = CALM_MS;
  }

  /** ¿Le acaban de saludar y puede contestar? Se pregunta una vez. */
  takeAnswer(): boolean {
    const now = this.answered;
    this.answered = false;
    return now;
  }

  update(delta: number, now: StaffNow): void {
    const { keeper, seen } = now;
    this.calm = Math.max(0, this.calm - delta);
    this.clapRest = Math.max(0, this.clapRest - delta);
    this.stagger = Math.max(0, this.stagger - delta);
    this.crossIn -= delta;
    for (const m of this.members) {
      m.helloRest = Math.max(0, m.helloRest - delta);
      if (now.tutorial ? !this.leave(m, now) : !this.comeBack(m, now)) continue;
      if (!now.tutorial && m.ready && this.calm <= 0) {
        m.watch(keeper.at, seen(m.pos) && seen(keeper.at));
        if (m.wants && !m.busy && this.stagger <= 0) {
          m.hello(keeper.at, this.map.ratio);
          this.stagger = STAGGER_MS;
          if (keeper.free) this.answered = true;
        }
        this.maybeAntic(m, delta, now);
      }
      this.act(m, delta, now);
    }
    if (!now.tutorial && this.calm <= 0) this.maybeClap();
  }

  private maybeAntic(m: StaffMember, delta: number, { seen }: StaffNow): void {
    m.anticIn -= delta;
    if (m.anticIn > 0 || !m.playful || m.doing === 'gracia' || m.busy || !seen(m.pos)) return;
    if (this.members.some((o) => o !== m && o.doing === 'gracia' && seen(o.pos))) return;
    if ([...this.map.doors, ...this.map.signs].some((d) => dist(d, m.pos) < KEEP_OFF)) return;
    m.antic();
  }

  private maybeClap(): void {
    const [a, b] = this.members;
    if (!a || !b || this.clapRest > 0 || dist(a.pos, b.pos) >= CLAP_NEAR) return;
    // Los dos libres: ni saludando ni en plena gracia, y los dos en el parque.
    if ([a, b].some((m) => !m.ready || m.away || m.wants || (m.doing !== 'anda' && m.doing !== 'trabaja'))) return;
    this.clapRest = CLAP_REST_MS;
    const [left, right] = a.pos.x <= b.pos.x ? [a, b] : [b, a];
    const mid = { x: (a.pos.x + b.pos.x) / 2, y: (a.pos.y + b.pos.y) / 2 };
    const spots = [{ x: mid.x - CLAP_APART, y: mid.y }, { x: mid.x + CLAP_APART, y: mid.y }];
    if (spots.every((s) => this.free(s))) [left.pos, right.pos] = spots as [Vec, Vec];
    left.clap('right');
    right.clap('left');
  }

  private free(at: Vec): boolean {
    const t = worldToTile(at, this.map.tile);
    return isWalkable(this.map.paths, t.x, t.y);
  }

  private act(m: StaffMember, delta: number, now: StaffNow): void {
    if (m.doing === 'anda') {
      m.walk(delta, this.map.ratio);
      return;
    }
    m.stand(delta, now.tutorial);
    if (m.doing === 'gracia') {
      if (!m.strip) m.resume();
      return;
    }
    m.left -= delta;
    if (m.left > 0) return;
    if (m.busy) m.resume();
    else this.nextChore(m, now);
  }

  /** Otro sitio de su zona; cada tanto, de la del otro, y así se cruzan. */
  private nextChore(m: StaffMember, now: StaffNow): void {
    let { zone } = m.card;
    let goals = this.chores[zone];
    const visit = !now.tutorial && this.crossIn <= 0 && this.members[this.crossing] === m;
    if (visit) {
      this.crossIn = this.nextCross();
      this.crossing = Math.floor(this.rng() * this.members.length);
      zone = zone === 'arriba' ? 'abajo' : 'arriba';
      goals = this.chores[zone];
    }
    const from = worldToTile(m.pos, this.map.tile);
    for (let i = 0; i < 4; i++) {
      const goal = now.tutorial ? this.awayFrom(now.keeper.at) : pickRandom(goals, this.rng);
      const path = goal && findPath(this.map.paths, from, goal);
      if (!path || path.length < 2) continue;
      m.route = path.slice(1).map((t) => tileCenter(t, this.map.tile));
      m.doing = 'anda';
      return;
    }
    m.left = 1000;
  }

  private awayFrom(keeper: Vec): Point | undefined {
    const some = Array.from({ length: 6 }, () => pickRandom(this.quiet, this.rng)!);
    return some.sort((a, b) => dist(tileCenter(b, this.map.tile), keeper) - dist(tileCenter(a, this.map.tile), keeper))[0];
  }

  /** Tutorial: se van andando lejos de ella y se quitan al salir de la pantalla. ¿Sigue a la vista? */
  private leave(m: StaffMember, now: StaffNow): boolean {
    if (!m.away && !now.seen(m.pos)) m.away = true;
    if (m.away) return false;
    if (m.doing !== 'anda' || !m.leaving) {
      m.leaving = true;
      m.wants = false;
      m.strip = null;
      m.route = [];
      this.nextChore(m, now);
      if (m.doing !== 'anda') m.doing = 'trabaja';
    }
    return true;
  }

  /** Acaba el tutorial: vuelve por su zona, donde no se vea aparecer. */
  private comeBack(m: StaffMember, now: StaffNow): boolean {
    m.leaving = false;
    if (!m.away) return true;
    const spot = Array.from({ length: 8 }, () => pickRandom(this.chores[m.card.zone], this.rng)!).map((t) => tileCenter(t, this.map.tile)).find((p) => !now.seen(p));
    if (!spot) return false;
    m.pos = spot;
    m.route = [];
    m.away = false;
    m.near = false;
    m.resume();
    return true;
  }
}
