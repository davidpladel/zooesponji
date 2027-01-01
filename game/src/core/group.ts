import type { PartyCard, VisitorCard } from '../data/visitors3d';
import { HAND_APART } from '../data/visitors3d';
import { type Bench } from './benches';
import { Heading, type Facing, type Facing8 } from './facing';
import { rectContains, type Rect } from './interaction';
import { toRight, VIEW } from './leon3d';
import { stepAlongPath, tileCenter, walkBy, worldToTile, type Vec } from './movement';
import { Stride } from './pace';
import { findPath, isWalkable, type WalkGrid } from './pathfinding';
import { seenDistance } from './vista';
import type { Pose } from './visitor3d';
import type { Rng } from './wander';

/**
 * Los que pasean juntos (de uno a cuatro), sin Phaser. Un punto invisible hace el camino y cada uno tiene su sitio alrededor:
 * por filas, en fila de uno, a lo largo de la valla o en un banco. Si alguien se queda atrás, el punto lo espera.
 */
export const SIDE_PX = 14;
export const ROW_PX = 16;
/** Para alcanzar su sitio se puede ir algo más deprisa. */
export const CATCH_UP = 36;
const FAR_PAIR = 28;
const FAR_GROUP = 32;
/** Puertas, carteles y tableros: nadie se para más cerca. Las puertas, además, se cruzan en fila de uno. */
export const KEEP_OFF = 24;
/** La cuidadora viene de frente a menos de esto: fila de uno, por un lado. */
const KEEPER_AHEAD = 40;
const FILE_MIN_MS = 900;
const FILE_SHIFT = 5;
/** Casillas seguidas hacia arriba a partir de las que los adultos van delante. */
const LONG_CLIMB = 6;
/** De la mano: a menos de esto de su sitio, y de 6 a 12 s. */
const HAND_CLOSE = 2;
const HAND_MS = 6000;
const HAND_CHANCE = 1 / 3;
const HAND_STRIDE = 14;
/** Sin camino hasta los suyos este rato, aparece a su lado (si no se ve). */
export const LOST_MS = 10_000;
/** Quien se baja de un caballo no vuelve a montar hasta pasado este rato. */
const REMOUNT_MS = 20_000;
const SETTLE_MS = 5000;

export interface Member {
  readonly card: VisitorCard;
  pos: Vec;
  facing: Facing8;
  walking: boolean;
  /** Px de pantalla andados en este paso. */
  px: number;
  pose: Pose;
  cue: 'senala' | 'rie';
  /** Lo que señala o acaricia queda a su derecha. */
  aim: boolean;
  /** Montado: lo mueve el caballo. */
  riding: boolean;
  rested: number;
  /** El asiento donde está sentado, o null. */
  bench: Bench | null;
  hand: number | null;
}

interface Inner extends Member {
  heading: Heading;
  path: Vec[];
  pathIn: number;
  lost: number;
}

/** Un sitio ante una jaula: un punto por persona a lo largo de la valla, y hacia dónde está la jaula. */
export interface Lookout {
  at: Vec;
  row: Vec[];
  side: Facing;
  /** El centro de la jaula: hacia allí señalan. */
  center: Vec;
}

export type Errand =
  | { kind: 'paseo' }
  | { kind: 'jaula'; spot: Lookout }
  | { kind: 'acaricia'; area: Rect; door: Vec; outside: Vec | null; spots: () => Vec[] }
  | { kind: 'banco'; bench: Bench; seats: Vec[]; blocked: (at: Vec) => boolean };

export interface PartyNow {
  grid: WalkGrid;
  tile: number;
  ratio: number;
  doors: readonly Vec[];
  /** La cuidadora y hacia dónde va (0, 0 si está quieta). */
  keeper: { at: Vec; step: Vec } | null;
  seen(at: Vec): boolean;
  /** Tutorial. */
  calm: boolean;
  /** Sus hojas de la mano están y nadie más en pantalla va de la mano. */
  handsReady: boolean;
}

const dist = (a: Vec, b: Vec): number => Math.hypot(a.x - b.x, a.y - b.y);
const DIR: Record<Facing, Vec> = { down: { x: 0, y: 1 }, up: { x: 0, y: -1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
const facingTo = (from: Vec, to: Vec, ratio: number): Facing => {
  const dx = to.x - from.x;
  const dy = (to.y - from.y) * ratio;
  return Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
};

/** Sorteo de darse la mano: uno de cada tres paseos, y nunca más de dos seguidos. */
export class HandDraw {
  private streak = 0;
  constructor(private readonly rng: Rng) {}
  next(): boolean {
    const yes = this.streak < 2 && this.rng() < HAND_CHANCE;
    this.streak = yes ? this.streak + 1 : 0;
    return yes;
  }
}

/** Por filas; subiendo un tramo largo, los adultos delante, para no tapar a los niños. */
export const rowOrder = <T>(rows: readonly T[], climbing: boolean): T[] => (climbing ? [...rows].reverse() : [...rows]);

/** A lo largo de la valla: los niños en medio y un adulto en cada punta. */
export function fenceOrder<T extends { card: VisitorCard }>(people: readonly T[]): T[] {
  const kids = people.filter((p) => p.card.child);
  const grown = people.filter((p) => !p.card.child);
  return grown.length < 2 ? [...people] : [grown[0]!, ...kids, ...grown.slice(1)];
}

export class Party {
  readonly members: readonly Member[];
  private readonly rows: Inner[][];
  private readonly inner: Inner[];
  private anchor: Vec;
  /** Por donde ha pasado, lo último delante. */
  private trail: Vec[] = [];
  private dir: Facing = 'down';
  private route: Vec[] = [];
  private errand: Errand = { kind: 'paseo' };
  private going = false;
  private wait = 0;
  private settling = 0;
  private climbing = false;
  private fileLeft = 0;
  private fileShift = 0;
  private readonly hands: HandDraw;
  private holdLeft = 0;
  private readonly step = new Stride(HAND_STRIDE, 6);
  /** Han vuelto al camino después de sentarse. */
  private rising = false;

  constructor(
    readonly card: PartyCard,
    at: Vec,
    private readonly rng: Rng = Math.random,
  ) {
    this.anchor = { ...at };
    this.rows = card.rows.map((row) => row.map((c): Inner => ({
      card: c, pos: { ...at }, facing: 'down', walking: false, px: 0, pose: 'libre', cue: 'senala', aim: false, riding: false, rested: 0, bench: null, hand: null,
      heading: new Heading(), path: [], pathIn: 0, lost: 0,
    })));
    this.inner = this.rows.flat();
    this.members = this.inner;
    this.hands = new HandDraw(rng);
    this.wait = rng() * 1500;
    this.place(at);
  }

  get size(): number {
    return this.inner.length;
  }

  /** Parados y con el rato cumplido: les toca elegir otra cosa. */
  get idle(): boolean {
    return !this.going && !this.rising && this.wait <= 0 && !this.inner.some((m) => m.riding);
  }

  get doing(): Errand['kind'] {
    return this.errand.kind;
  }

  get at(): Vec {
    return this.anchor;
  }

  /** ¿Quiere ir de la mano en este paseo? Hay que tener lista su hoja. */
  get wantsHands(): boolean {
    return this.holdLeft > 0;
  }

  /** Adónde va cada uno (para contar quién cabe en una granja): el final del camino, o null si está parado. */
  get goal(): Vec | null {
    return this.going ? (this.route[this.route.length - 1] ?? null) : null;
  }

  /** Quien se queda fuera de la granja mientras los demás acarician. */
  private get outsider(): Inner | null {
    return this.errand.kind === 'acaricia' && this.errand.outside ? this.inner[this.inner.length - 1]! : null;
  }

  isOutside(member: Member): boolean {
    return member === this.outsider;
  }

  /** De golpe en su sitio (al empezar, o para una prueba). */
  place(at: Vec): void {
    this.anchor = { ...at };
    this.trail = [];
    this.route = [];
    this.going = false;
    this.errand = { kind: 'paseo' };
    this.inner.forEach((m, i) => {
      // Dentro de su casilla, para no caer fuera del camino: al andar se abren.
      m.pos = { x: at.x + (i - (this.size - 1) / 2) * 4, y: at.y };
      m.path = [];
      m.lost = 0;
    });
  }

  /** Echan a andar todos a la vez. `path`: casillas, la primera donde está. */
  go(path: readonly Vec[], errand: Errand, calm = false): void {
    this.route = path.map((p) => ({ ...p }));
    this.errand = errand;
    this.going = true;
    this.rising = false;
    const adults = this.card.couple !== undefined;
    this.holdLeft = adults && !calm && this.hands.next() ? HAND_MS * (1 + this.rng()) : 0;
    for (const m of this.inner) {
      m.pose = 'libre';
      m.bench = null;
    }
  }

  /** No hay adónde ir: otro rato de espera. */
  rest(ms: number): void {
    this.wait = ms;
  }

  /** Se sube a un caballo: los demás se quedan mirándolo. En un grupo de tres o más, de uno en uno. */
  canRide(member: Member): boolean {
    if (member.card.rides === false || member.riding || member.rested > 0 || this.going || member.walking) return false;
    return this.size < 3 || !this.inner.some((m) => m.riding);
  }

  mount(member: Member): void {
    member.riding = true;
    member.walking = false;
  }

  dismount(member: Member, at: Vec): void {
    const m = member as Inner;
    m.riding = false;
    m.rested = REMOUNT_MS;
    m.pos = { ...at };
    m.path = [];
    // Al bajar el último se juntan y salen a la vez.
    if (!this.inner.some((o) => o.riding)) this.wait = 600;
  }

  update(delta: number, now: PartyNow): void {
    for (const m of this.inner) m.rested = Math.max(0, m.rested - delta);
    if (this.inner.some((m) => m.riding)) {
      const rider = this.inner.find((m) => m.riding)!;
      for (const m of this.inner) {
        if (m.riding) continue;
        this.halt(m, 'espera');
        m.facing = facingTo(m.pos, rider.pos, now.ratio);
      }
      return;
    }
    this.fileUp(delta, now);
    if (this.going) this.advance(delta, now);
    this.moveAll(delta, now);
    if (!this.going) this.stay(delta, now);
  }

  /** ¿Toca ir en fila de uno? En las puertas y si la cuidadora viene de frente. */
  private fileUp(delta: number, now: PartyNow): void {
    this.fileLeft = Math.max(0, this.fileLeft - delta);
    if (this.size < 2 || !this.going) return;
    const length = this.size * SIDE_PX;
    if (now.doors.some((d) => dist(d, this.anchor) < KEEP_OFF || this.inner.some((m) => dist(d, m.pos) < KEEP_OFF && dist(m.pos, this.anchor) < length + KEEP_OFF))) {
      this.fileLeft = FILE_MIN_MS;
      this.fileShift = 0;
      return;
    }
    const { keeper } = now;
    if (!keeper) return;
    const d = DIR[this.dir];
    const to = { x: keeper.at.x - this.anchor.x, y: keeper.at.y - this.anchor.y };
    const ahead = to.x * d.x + to.y * d.y;
    if (Math.hypot(to.x, to.y) < KEEPER_AHEAD && ahead > 0 && keeper.step.x * d.x + keeper.step.y * d.y < 0) {
      this.fileLeft = FILE_MIN_MS;
      // Por el lado del camino que deja libre ella.
      const across = d.x === 0 ? to.x : to.y;
      this.fileShift = across > 0 ? -FILE_SHIFT : FILE_SHIFT;
    }
  }

  get inFile(): boolean {
    return this.fileLeft > 0;
  }

  private advance(delta: number, now: PartyNow): void {
    const limit = this.size > 2 ? FAR_GROUP : FAR_PAIR;
    const slots = this.slots(now);
    const outsider = this.outsider;
    if (this.inner.some((m, i) => m !== outsider && dist(m.pos, slots[i]!) > limit)) return;
    const before = this.anchor;
    const { pos, remaining } = stepAlongPath(before, this.route, this.card.speed, delta, now.ratio);
    // Pasa por cada esquina, para que los de atrás no la corten.
    for (const corner of this.route.slice(0, this.route.length - remaining.length)) this.mark(corner);
    this.route = remaining;
    this.mark(pos);
    this.anchor = pos;
    const next = remaining[0];
    if (next && dist(next, pos) > 0.01) this.turn(facingTo(pos, next, 1), now.tile);
    if (remaining.length === 0) this.arrive();
  }

  private mark(at: Vec): void {
    const [a, b] = this.trail;
    // En línea recta basta con mover la punta.
    if (a && b && Math.abs((a.x - b.x) * (at.y - a.y) - (a.y - b.y) * (at.x - a.x)) < 0.01 && (a.x - b.x) * (at.x - a.x) + (a.y - b.y) * (at.y - a.y) >= 0) this.trail[0] = { ...at };
    else this.trail.unshift({ ...at });
    if (this.trail.length > 40) this.trail.length = 40;
  }

  private turn(dir: Facing, tile: number): void {
    if (dir === this.dir) return;
    this.dir = dir;
    let last = this.anchor;
    let climb = 0;
    if (dir === 'up') for (const p of this.route) {
      if (Math.abs(p.x - this.anchor.x) > 0.01 || p.y > last.y) break;
      climb += last.y - p.y;
      last = p;
    }
    this.climbing = climb / tile > LONG_CLIMB;
  }

  private arrive(): void {
    this.going = false;
    this.settling = 0;
    this.holdLeft = 0;
    const r = this.rng();
    const { kind } = this.errand;
    if (kind === 'jaula') this.wait = this.size > 2 ? 6000 + 3000 * r : 3500 + 2500 * r;
    else if (kind === 'acaricia') this.wait = 2500 + 2000 * r;
    else if (kind === 'banco') this.wait = 8000 + 7000 * r;
    else this.wait = 800 + 2200 * r;
    const all = this.rng() < 0.5;
    this.inner.forEach((m, i) => (m.cue = all || i === 0 ? 'senala' : 'rie'));
  }

  /** Parados: cuando todos están en su sitio corre el rato, el mismo para todos. */
  private stay(delta: number, now: PartyNow): void {
    this.settling += delta;
    const slots = this.slots(now);
    const outsider = this.outsider;
    const there = this.inner.every((m, i) => dist(m.pos, slots[i]!) < 0.5);
    if (!there && this.settling < SETTLE_MS) return;
    if (!there && this.inner.some((m, i) => m !== outsider && dist(m.pos, slots[i]!) > FAR_GROUP)) return;
    if (this.rising) {
      this.rising = false;
      this.wait = 0;
      this.errand = { kind: 'paseo' };
      return;
    }
    this.wait -= delta;
    if (this.wait > 0 || this.errand.kind !== 'banco') return;
    // Se levantan todos a la vez y vuelven al camino por donde vinieron.
    this.rising = true;
    this.settling = 0;
    for (const m of this.inner) {
      m.pose = 'libre';
      m.bench = null;
    }
  }

  /** El punto que queda `back` px por detrás, por donde se ha pasado, y hacia dónde se andaba allí. */
  private behind(back: number): { at: Vec; dir: Facing } {
    let left = back;
    let dir = this.dir;
    let from = this.anchor;
    for (const p of this.trail) {
      const d = dist(from, p);
      if (d > 0.01) {
        dir = facingTo(p, from, 1);
        if (d >= left) return { at: { x: from.x + ((p.x - from.x) * left) / d, y: from.y + ((p.y - from.y) * left) / d }, dir };
        left -= d;
      }
      from = p;
    }
    return { at: from, dir };
  }

  private couple(): [Inner, Inner] | null {
    const row = this.card.couple === undefined ? undefined : this.rows[this.card.couple];
    return row?.length === 2 ? [row[0]!, row[1]!] : null;
  }

  /** Dónde le toca estar a cada uno, en el orden de `members`. */
  private slots(now: PartyNow): Vec[] {
    if (this.size === 1) {
      if (this.errand.kind === 'banco' && !this.going && !this.rising && !this.inner[0]!.card.chair) return [this.errand.seats[0]!];
      return [this.anchor];
    }
    const at = new Map<Inner, Vec>();
    const outsider = this.outsider;
    if (!this.going && this.errand.kind === 'jaula') fenceOrder(this.inner).forEach((m, i) => at.set(m, (this.errand as { spot: Lookout }).spot.row[i]!));
    else if (!this.going && this.errand.kind === 'banco' && !this.rising) this.sitDown(this.errand, now).forEach((v, m) => at.set(m, v));
    else if (this.inFile && this.going) {
      rowOrder(this.rows, this.climbing).flat().filter((m) => m !== outsider || !this.parted(now)).forEach((m, i) => {
        const { at: p, dir } = this.behind(i * SIDE_PX);
        const v = dir === 'up' || dir === 'down' ? { x: p.x + this.fileShift, y: p.y } : { x: p.x, y: p.y + this.fileShift };
        at.set(m, this.walkable(now, v) ? v : p);
      });
    } else this.inRows(now, at);
    if (outsider && this.parted(now)) at.set(outsider, (this.errand as { outside: Vec }).outside);
    return this.inner.map((m) => at.get(m)!);
  }

  /** El adulto que no entra se separa junto a la puerta y espera ahí hasta que salen. */
  private parted(now: PartyNow): boolean {
    if (this.errand.kind !== 'acaricia' || !this.errand.outside) return false;
    return rectContains(this.errand.area, this.anchor) || dist(this.anchor, this.errand.door) < now.tile * 2.5;
  }

  private inRows(now: PartyNow, at: Map<Inner, Vec>): void {
    const pair = this.couple();
    rowOrder(this.rows, this.climbing).forEach((row, r) => {
      const { at: base, dir } = this.behind(r * ROW_PX);
      if (row.length === 1) {
        at.set(row[0]!, base);
        return;
      }
      const [a, b] = row as [Inner, Inner];
      const apart = this.apart(dir, now.ratio, this.holdLeft > 0 && now.handsReady && pair?.[0] === a);
      const first = { x: base.x - apart.x / 2, y: base.y - apart.y / 2 };
      const second = { x: base.x + apart.x / 2, y: base.y + apart.y / 2 };
      const both = this.walkable(now, first) && this.walkable(now, second);
      // Donde no cabe quien acompaña, detrás.
      at.set(a, both ? first : base);
      at.set(b, both ? second : this.behind(r * ROW_PX + SIDE_PX).at);
    });
  }

  private apart(dir: Facing, ratio: number, hand: boolean): Vec {
    if (dir === 'up' || dir === 'down') return { x: HAND_APART[VIEW[dir]]![0], y: 0 };
    if (!hand) return { x: 0, y: -SIDE_PX };
    const [x, y] = HAND_APART.lado!;
    return { x: toRight(dir) ? -x : x, y: y / ratio };
  }

  /** En el banco: se sientan los niños (o la pareja) y los adultos se quedan de pie, uno a cada lado; sin sitio, en el camino. */
  private sitDown(errand: Extract<Errand, { kind: 'banco' }>, now: PartyNow): Map<Inner, Vec> {
    const at = new Map<Inner, Vec>();
    const order = [...this.inner].sort((a, b) => Number(b.card.child ?? false) - Number(a.card.child ?? false));
    const sitting = order.slice(0, errand.seats.length);
    sitting.forEach((m, i) => at.set(m, errand.seats[i]!));
    const [s0, s1] = errand.bench.seats;
    order.slice(errand.seats.length).forEach((m, i) => {
      const end = i === 0 ? s0 : s1;
      const other = i === 0 ? s1 : s0;
      const beside = { x: end.x + (end.x - other.x) * 0.8, y: end.y + (end.y - other.y) * 0.8 };
      const edge = { x: this.anchor.x + (i === 0 ? -SIDE_PX : SIDE_PX) / 2, y: this.anchor.y };
      at.set(m, errand.blocked(beside) ? (this.walkable(now, edge) ? edge : this.anchor) : beside);
    });
    return at;
  }

  private walkable(now: PartyNow, at: Vec): boolean {
    const t = worldToTile(at, now.tile);
    return isWalkable(now.grid, t.x, t.y);
  }

  private halt(m: Inner, pose: Pose): void {
    m.walking = false;
    m.px = 0;
    m.hand = null;
    m.pose = pose;
    m.path = [];
  }

  private moveAll(delta: number, now: PartyNow): void {
    const from = this.inner.map((m) => m.pos);
    const slots = this.slots(now);
    this.inner.forEach((m, i) => this.approach(m, slots[i]!, delta, now));
    this.inner.forEach((m, i) => {
      const dx = m.pos.x - from[i]!.x;
      const dy = (m.pos.y - from[i]!.y) * now.ratio;
      m.px = Math.hypot(dx, dy);
      m.walking = m.px > 0.02;
      m.hand = null;
      if (!m.walking) return;
      m.facing = m.heading.update(dx, dy, this.dir);
      m.pose = 'libre';
      m.bench = null;
    });
    this.holdHands(delta, slots, now);
    if (!this.going) this.inner.forEach((m, i) => !m.walking && dist(m.pos, slots[i]!) < 0.5 && this.settle(m, now));
  }

  /** Ya en su sitio: hacia dónde mira y qué hace. */
  private settle(m: Inner, now: PartyNow): void {
    const { errand } = this;
    if (errand.kind === 'jaula') {
      m.facing = errand.spot.side;
      m.aim = errand.spot.center.x > m.pos.x;
      m.pose = 'mira';
    } else if (errand.kind === 'acaricia') {
      const near = errand.spots().filter((s) => dist(s, m.pos) < KEEP_OFF).sort((a, b) => dist(a, m.pos) - dist(b, m.pos))[0];
      if (m === this.outsider) {
        m.facing = facingTo(m.pos, this.anchor, now.ratio);
        m.pose = 'espera';
      } else if (near && m.pose !== 'acaricia') {
        m.aim = near.x > m.pos.x;
        m.facing = m.aim ? 'right' : 'left';
        m.pose = 'acaricia';
      }
    } else if (errand.kind === 'banco' && !this.rising) {
      m.facing = errand.bench.faces;
      const seated = !m.card.chair && errand.seats.some((s) => dist(s, m.pos) < 0.5);
      m.pose = seated ? 'sentado' : 'espera';
      m.bench = seated ? errand.bench : null;
    }
  }

  private approach(m: Inner, slot: Vec, delta: number, now: PartyNow): void {
    const away = seenDistance(slot.x - m.pos.x, slot.y - m.pos.y, now.ratio);
    // Un solo paseante va siempre donde su punto: no le hace falta alcanzarlo.
    const step = (CATCH_UP * delta) / 1000;
    if (away <= step || (this.size === 1 && this.going)) {
      m.pos = { ...slot };
      m.path = [];
      m.lost = 0;
      return;
    }
    const k = step / away;
    const dx = (slot.x - m.pos.x) * k;
    const dy = (slot.y - m.pos.y) * k;
    // Hacia el banco (o de vuelta) se pisa el césped, en línea recta. Y quien ha caído fuera del camino vuelve igual.
    if ((this.errand.kind === 'banco' && !this.going) || !this.walkable(now, m.pos)) {
      m.pos = { x: m.pos.x + dx, y: m.pos.y + dy };
      return;
    }
    if (m.path.length === 0) {
      const next = walkBy(now.grid, now.tile, m.pos, dx, dy);
      if (dist(next, m.pos) > step * 0.4 && away < FAR_GROUP * 1.5) {
        m.pos = next;
        m.lost = 0;
        return;
      }
    }
    m.pathIn -= delta;
    if (m.pathIn <= 0) {
      m.pathIn = 500;
      const path = findPath(now.grid, worldToTile(m.pos, now.tile), worldToTile(slot, now.tile));
      m.path = path ? [...path.slice(1).map((t) => tileCenter(t, now.tile)), slot] : [];
    }
    if (m.path.length > 0) {
      const walked = stepAlongPath(m.pos, m.path, CATCH_UP, delta, now.ratio);
      m.pos = walked.pos;
      m.path = walked.remaining;
      m.lost = 0;
      return;
    }
    m.lost += delta;
    if (m.lost < LOST_MS || now.seen(m.pos) || now.seen(slot)) return;
    m.pos = { ...slot };
    m.lost = 0;
  }

  /** De la mano solo andando lado a lado, los dos en su sitio y sin que toque girar ya. */
  private holdHands(delta: number, slots: readonly Vec[], now: PartyNow): void {
    const pair = this.couple();
    if (!pair || this.holdLeft <= 0) return;
    if (now.calm) {
      this.holdLeft = 0;
      return;
    }
    const slotOf = (m: Inner): Vec => slots[this.inner.indexOf(m)]!;
    const [a, b] = pair;
    const row = rowOrder(this.rows, this.climbing).indexOf(this.rows[this.card.couple!]!);
    const { dir } = this.behind(row * ROW_PX);
    const apart = this.apart(dir, now.ratio, true);
    const together =
      now.handsReady && this.going && !this.inFile && a.walking && b.walking && dir === this.dir &&
      dist(a.pos, slotOf(a)) < HAND_CLOSE && dist(b.pos, slotOf(b)) < HAND_CLOSE &&
      // De verdad uno al lado del otro: la distancia de los dibujos.
      Math.hypot(b.pos.x - a.pos.x - apart.x, b.pos.y - a.pos.y - apart.y) < HAND_CLOSE &&
      this.straightAhead() > HAND_CLOSE;
    if (!together) return;
    this.holdLeft -= delta;
    const step = this.step.advance(a.px);
    for (const m of pair) {
      m.facing = dir;
      m.hand = step;
    }
  }

  /** Px que quedan hasta el próximo giro o el final. */
  private straightAhead(): number {
    let total = 0;
    let from = this.anchor;
    for (const p of this.route) {
      if (dist(p, from) > 0.01 && facingTo(from, p, 1) !== this.dir) break;
      total += dist(p, from);
      from = p;
    }
    return total;
  }
}
