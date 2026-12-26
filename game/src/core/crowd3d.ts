import type { PenId } from '../data/pens';
import type { PartyCard } from '../data/visitors3d';
import { benchDoorstep, Benches, type Bench } from './benches';
import type { Facing } from './facing';
import { KEEP_OFF, Party, type Errand, type Lookout, type Member, type PartyNow } from './group';
import { rectContains, type Rect } from './interaction';
import { tileCenter, worldToTile, type Vec } from './movement';
import { findPath, isWalkable, type Point, type WalkGrid } from './pathfinding';
import { MAX_VISITORS_INSIDE, roomInside } from './petting';
import { pickQuietGoal, pickRandom, walkableTiles, type Rng } from './wander';

/** Una granja donde se entra a acariciar. */
export interface Petting {
  penId: PenId;
  area: Rect;
  spots(): Vec[];
}

/** Lo que los visitantes saben del parque. */
export interface ParkMap {
  tile: number;
  ratio: number;
  /** Los caminos (sin las granjas). */
  paths: WalkGrid;
  /** Puertas de recintos y edificios. */
  doors: readonly Vec[];
  /** Carteles redondos y tableros. */
  signs: readonly Vec[];
  pens: readonly { id: PenId; rect: Rect }[];
  benches: readonly Bench[];
  /** Lo que no se pisa al ir del camino al banco: jaulas, agua, adornos macizos. */
  blocked(at: Vec): boolean;
}

export interface CrowdNow {
  keeper: Vec | null;
  seen(at: Vec): boolean;
  calm: boolean;
  /** Dónde están los animales, para no taparlos. */
  beasts?: () => Vec[];
}

const PET_CHANCE = 0.3;
const FENCE_CHANCE = 0.5;
const BENCH_CHANCE = 1 / 6;
/** Los grupos buscan un animal cerca de la entrada. */
const NEAR_DOOR = 64;
const CROWDED = 40;
const REST_MS = 1000;
const ACROSS: Record<Facing, Vec> = { up: { x: 1, y: 0 }, down: { x: 1, y: 0 }, left: { x: 0, y: 1 }, right: { x: 0, y: 1 } };
const dist = (a: Vec, b: Vec): number => Math.hypot(a.x - b.x, a.y - b.y);

/** Casillas de camino donde se puede parar alguien: lejos de puertas, carteles y tableros. */
export function quietTiles(map: Pick<ParkMap, 'paths' | 'tile' | 'doors' | 'signs'>): Point[] {
  const off = [...map.doors, ...map.signs];
  return walkableTiles(map.paths).filter((t) => off.every((o) => dist(o, tileCenter(t, map.tile)) >= KEEP_OFF));
}

/** Los sitios para `n` personas en fila junto a cada valla, desde fuera. */
export function lookouts(map: ParkMap, n: number): Lookout[] {
  const { tile } = map;
  const off = [...map.doors, ...map.signs];
  const clear = (p: Vec): boolean => {
    const t = worldToTile(p, tile);
    return isWalkable(map.paths, t.x, t.y) && off.every((o) => dist(o, p) >= KEEP_OFF);
  };
  const found: Lookout[] = [];
  for (const { rect } of map.pens) {
    const center = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
    const sides: [Facing, Vec, number][] = [
      ['up', { x: rect.x, y: rect.y + rect.height }, rect.width],
      ['down', { x: rect.x, y: rect.y }, rect.width],
      ['left', { x: rect.x + rect.width, y: rect.y }, rect.height],
      ['right', { x: rect.x, y: rect.y }, rect.height],
    ];
    for (const [side, corner, length] of sides) {
      const along = ACROSS[side];
      // Hacia fuera de la jaula, la primera casilla que se pise.
      const out = side === 'up' || side === 'left' ? 1 : -1;
      for (let d = tile / 2; d < length; d += tile) {
        const base = { x: corner.x + along.x * d, y: corner.y + along.y * d };
        const at = [0.5, 1.5].map((k) => tileCenter(worldToTile({ x: base.x + along.y * out * tile * k, y: base.y + along.x * out * tile * k }, tile), tile)).find((p) => clear(p));
        if (!at) continue;
        const gap = side === 'up' || side === 'down' ? 14 : 14 / map.ratio;
        const row = Array.from({ length: n }, (_, i) => ({ x: at.x + along.x * (i - (n - 1) / 2) * gap, y: at.y + along.y * (i - (n - 1) / 2) * gap }));
        if (row.every(clear)) found.push({ at, row, side, center });
      }
    }
  }
  return found;
}

/** Los visitantes del parque nuevo: quién pasea con quién, adónde van y quién sube a caballo (sin Phaser). */
export class Crowd {
  readonly parties: readonly Party[];
  private readonly benches: Benches;
  private readonly doorsteps: { bench: Bench; at: Vec }[];
  private readonly quiet: Point[];
  private readonly views = new Map<number, Lookout[]>();
  private grid: WalkGrid;
  private pettings: readonly Petting[] = [];
  private keeperWas: Vec | null = null;

  constructor(
    private readonly map: ParkMap,
    cards: readonly PartyCard[],
    private readonly rng: Rng = Math.random,
  ) {
    this.grid = map.paths;
    this.quiet = quietTiles(map);
    const centers = this.quiet.map((t) => tileCenter(t, map.tile));
    this.benches = new Benches(map.benches);
    this.doorsteps = map.benches.flatMap((bench) => {
      const at = benchDoorstep(bench, centers, (p) => map.blocked(p));
      return at ? [{ bench, at }] : [];
    });
    this.parties = this.quiet.length === 0 ? [] : cards.map((card) => new Party(card, tileCenter(pickRandom(this.quiet, rng)!, map.tile), rng));
  }

  setGrid(grid: WalkGrid): void {
    this.grid = grid;
  }

  setPetting(pettings: readonly Petting[]): void {
    this.pettings = pettings;
  }

  pettingOf(penId: PenId): Petting | null {
    return this.pettings.find((p) => p.penId === penId) ?? null;
  }

  /** Los bancos con un camino a mano, y desde dónde se llega. */
  get usableBenches(): readonly { bench: Bench; at: Vec }[] {
    return this.doorsteps;
  }

  get members(): Member[] {
    return this.parties.flatMap((p) => [...p.members]);
  }

  /** `handsReady`: ¿están las hojas de la mano de ese grupo? */
  update(delta: number, now: CrowdNow, handsReady: (party: Party) => boolean = () => true): void {
    const { keeper } = now;
    const step = keeper && this.keeperWas ? { x: keeper.x - this.keeperWas.x, y: keeper.y - this.keeperWas.y } : { x: 0, y: 0 };
    this.keeperWas = keeper && { ...keeper };
    for (const party of this.parties) {
      if (party.idle) this.send(party, now);
      const base: Omit<PartyNow, 'handsReady'> = { grid: this.grid, tile: this.map.tile, ratio: this.map.ratio, doors: this.map.doors, keeper: keeper && { at: keeper, step }, seen: now.seen, calm: now.calm };
      party.update(delta, { ...base, handsReady: party.wantsHands && handsReady(party) && !this.othersHolding(party, now) });
    }
  }

  /** Nunca dos parejas de la mano a la vez en pantalla. */
  private othersHolding(party: Party, now: CrowdNow): boolean {
    return this.parties.some((p) => p !== party && p.members.some((m) => m.hand !== null && now.seen(m.pos)));
  }

  /** Les toca hacer otra cosa. */
  private send(party: Party, now: CrowdNow): void {
    this.benches.leave(party);
    const [path, errand] = (now.calm ? null : (this.toBench(party) ?? this.toPet(party) ?? this.toFence(party, now))) ?? [this.toWalk(party), { kind: 'paseo' } as const];
    if (!path) {
      this.benches.leave(party);
      party.rest(REST_MS);
      return;
    }
    party.go(path, errand, now.calm);
  }

  private pathTo(party: Party, goal: Vec): Vec[] | null {
    const { tile } = this.map;
    const path = findPath(this.grid, worldToTile(party.at, tile), worldToTile(goal, tile));
    return path && path.map((t) => tileCenter(t, tile));
  }

  private toWalk(party: Party): Vec[] | null {
    const others = this.parties.filter((p) => p !== party).map((p) => worldToTile(p.at, this.map.tile));
    for (let i = 0; i < 5; i++) {
      const goal = pickQuietGoal(this.quiet, others, this.rng);
      const path = goal && this.pathTo(party, tileCenter(goal, this.map.tile));
      if (path && path.length > 1) return path;
    }
    return null;
  }

  private toBench(party: Party): [Vec[], Errand] | null {
    if (this.rng() >= BENCH_CHANCE) return null;
    const free = this.doorsteps.filter(({ bench }) => this.benches.free(bench, Math.min(2, party.size)));
    const pick = pickRandom(free, this.rng);
    return pick ? this.sitAt(party, pick) : null;
  }

  private sitAt(party: Party, { bench, at }: { bench: Bench; at: Vec }): [Vec[], Errand] | null {
    const path = this.pathTo(party, at);
    if (!path) return null;
    // La silla de ruedas se para al lado: no le quita el sitio a nadie.
    const chair = party.members.length === 1 && party.members[0]!.card.chair;
    const seats = chair ? [] : this.benches.take(bench, party, Math.min(2, party.size));
    return seats && [path, { kind: 'banco', bench, seats, blocked: (p) => this.map.blocked(p) }];
  }

  /** Los que entran a acariciar: todos, menos un adulto del grupo de cuatro. */
  private static entering(party: Party): number {
    return Math.min(MAX_VISITORS_INSIDE, party.size);
  }

  /** ¿Caben? Cuentan quienes están dentro y quienes ya van. */
  fits(party: Party, area: Rect): boolean {
    const strollers = this.parties.flatMap((p) => p.members.filter((m) => !p.isOutside(m)).map((m) => ({ pos: m.pos, goal: p.goal })));
    return roomInside(strollers, area, MAX_VISITORS_INSIDE - Crowd.entering(party) + 1);
  }

  private toPet(party: Party): [Vec[], Errand] | null {
    const pet = pickRandom([...this.pettings], this.rng);
    if (!pet || this.rng() >= PET_CHANCE) return null;
    return this.petAt(party, pet);
  }

  private petAt(party: Party, pet: Petting): [Vec[], Errand] | null {
    if (rectContains(pet.area, party.at) || !this.fits(party, pet.area)) return null;
    const door = this.doorOf(pet.area);
    if (!door) return null;
    const near = party.size > 2 ? pet.spots().filter((s) => dist(s, door) < NEAR_DOOR) : pet.spots();
    const spot = pickRandom(near, this.rng);
    const path = spot && this.pathTo(party, spot);
    if (!path || path.length < 2) return null;
    let outside: Vec | null = null;
    if (party.size > MAX_VISITORS_INSIDE) {
      outside = this.beside(door);
      if (!outside) return null;
    }
    return [path, { kind: 'acaricia', area: pet.area, door, outside, spots: () => pet.spots() }];
  }

  private doorOf(area: Rect): Vec | null {
    return this.map.doors.filter((d) => rectContains(area, d, this.map.tile)).sort((a, b) => a.x - b.x)[0] ?? null;
  }

  /** Junto a la valla, a un lado de la puerta. */
  private beside(door: Vec): Vec | null {
    const { tile } = this.map;
    return this.quiet.map((t) => tileCenter(t, tile)).filter((p) => dist(p, door) < tile * 5).sort((a, b) => dist(a, door) - dist(b, door))[0] ?? null;
  }

  private toFence(party: Party, now: CrowdNow): [Vec[], Errand] | null {
    if (this.rng() >= FENCE_CHANCE) return null;
    let spots = this.views.get(party.size);
    if (!spots) this.views.set(party.size, (spots = lookouts(this.map, party.size)));
    const others = this.parties.filter((p) => p !== party).map((p) => p.goal ?? p.at);
    const beasts = party.size > 2 ? (now.beasts?.() ?? []) : [];
    for (let i = 0; i < 4; i++) {
      const spot = pickRandom(spots, this.rng);
      if (!spot || others.some((o) => dist(o, spot.at) < CROWDED) || hides(spot, beasts)) continue;
      const path = this.pathTo(party, spot.at);
      if (path && path.length > 1) return [path, { kind: 'jaula', spot }];
    }
    return null;
  }

  /** Para pruebas: ese grupo va ya a ese banco, a esa jaula o a esa granja. */
  order(party: Party, to: { bench: Bench } | { pet: Petting } | { spot: Lookout }): boolean {
    this.benches.leave(party);
    const step = 'bench' in to ? this.doorsteps.find((d) => d.bench === to.bench) : undefined;
    const path = 'spot' in to ? this.pathTo(party, to.spot.at) : null;
    const plan: [Vec[], Errand] | null = 'spot' in to ? path && [path, { kind: 'jaula', spot: to.spot }] : 'pet' in to ? this.petAt(party, to.pet) : step ? this.sitAt(party, step) : null;
    if (plan) party.go(...plan);
    return plan !== null;
  }

  /** Quien está parado a menos de `radius` de `at` dentro de una granja, si puede montar. */
  rider(at: Vec, radius: number): { party: Party; member: Member } | null {
    for (const party of this.parties) {
      const member = party.members.find((m) => dist(m.pos, at) <= radius && this.pettings.some((p) => rectContains(p.area, m.pos)) && party.canRide(m));
      if (member) return { party, member };
    }
    return null;
  }
}

/** Con la jaula por encima del camino, un animal pegado a la valla queda tapado por quien mira. */
export function hides(spot: Lookout, beasts: readonly Vec[]): boolean {
  if (spot.side !== 'up') return false;
  const xs = spot.row.map((p) => p.x);
  return beasts.some((b) => b.x > Math.min(...xs) - 8 && b.x < Math.max(...xs) + 8 && spot.at.y - b.y > 0 && spot.at.y - b.y < 56);
}
