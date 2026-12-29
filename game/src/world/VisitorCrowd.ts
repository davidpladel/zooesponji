import type * as Phaser from 'phaser';
import { TILE_SIZE } from '../config';
import { rectContains, type Rect } from '../core/interaction';
import { stepAlongPath, tileCenter, worldToTile, type Vec } from '../core/movement';
import { findPath, type Point, type WalkGrid } from '../core/pathfinding';
import { roomInside } from '../core/petting';
import { pickRandom, planWander, walkableTiles, type Rng } from '../core/wander';
import type { PenId } from '../data/pens';
import { createVisitor, visitorLook, type Walker } from './Actors';

const VISITOR_EMOJIS = ['🧒', '👧', '👦', '👩', '👨', '🧓', '👵', '👴'];
/** El mapa grande es cuatro veces el de antes: con 8 visitantes se veía vacío. */
const VISITOR_COUNT = 14;
/** Más lentos que la cuidadora (64 px/s). */
const VISITOR_SPEED = 28;
/** De cada paseo, cuántos van a acariciar a un animal de la granja (si está abierta y cabe). */
const PET_CHANCE = 0.3;
/** Quien se baja de un caballo no vuelve a montar hasta pasado este rato (ms): sale a pasear. */
const REMOUNT_MS = 20_000;

/** Recinto donde entran los visitantes y los animales que se dejan acariciar. */
export interface Petting {
  penId: PenId;
  area: Rect;
  spots(): Vec[];
}

interface Visitor {
  walker: Walker;
  /** Su dibujo (0–7, el orden de `visitors` del arte): el mismo montado (2.13.0). */
  look: number;
  route: Vec[];
  /** A dónde va (el final de su ruta); null si está parado. */
  goal: Vec | null;
  wait: number;
  /** Va montado en un caballo del establo (2.13.0): quieto aquí, lo mueve el caballo. */
  seated: boolean;
  /** Ms que le quedan sin poder volver a montar (recién bajado). */
  rested: number;
}

/** Un visitante sentado en un caballo: quién es y cómo se baja (en `at`). */
export interface Seated {
  walker: Walker;
  /** Su dibujo (0–7): con él se elige su hoja montada. */
  look: number;
  /** Quién es, si va en 3D: su hoja de jinete es `monta-<quien>`. */
  who?: string;
  release(at: Vec): void;
}

/** Número fijo de visitantes que se reutilizan siempre (nada de crear/destruir). */
export class VisitorCrowd {
  private readonly visitors: Visitor[] = [];
  /** Casillas de camino: a dónde van de paseo. */
  private readonly tiles: Point[];
  /** Por dónde pueden andar: los caminos y, si está abierta, la granja de contacto. */
  private grid: WalkGrid;
  /** Granjas de contacto abiertas (las ovejas y, desde la 2.13.0, el establo). */
  private pettings: readonly Petting[] = [];

  constructor(
    scene: Phaser.Scene,
    paths: WalkGrid,
    private readonly rng: Rng = Math.random,
  ) {
    this.grid = paths;
    this.tiles = walkableTiles(paths);
    for (let index = 0; index < VISITOR_COUNT; index++) {
      const start = pickRandom(this.tiles, rng);
      if (!start) return;
      const pos = tileCenter(start, TILE_SIZE);
      const emoji = VISITOR_EMOJIS[index % VISITOR_EMOJIS.length]!;
      this.visitors.push({ walker: createVisitor(scene, index, pos.x, pos.y, emoji), look: visitorLook(index), route: [], goal: null, wait: rng() * 1500, seated: false, rested: 0 });
    }
  }

  setGrid(grid: WalkGrid): void {
    this.grid = grid;
  }

  setPetting(pettings: readonly Petting[]): void {
    this.pettings = pettings;
  }

  /**
   * Un visitante parado a menos de `radius` de `at`, dentro de una granja de contacto, se sube a un caballo: se
   * queda quieto (lo mueve el caballo) hasta que se baja. Null si no hay ninguno.
   */
  seat(at: Vec, radius: number): Seated | null {
    const visitor = this.visitors.find(
      (v) => !v.seated && v.rested <= 0 && v.route.length === 0 && Math.hypot(v.walker.x - at.x, v.walker.y - at.y) <= radius && this.pettings.some((p) => rectContains(p.area, v.walker)),
    );
    if (!visitor) return null;
    visitor.seated = true;
    visitor.walker.stop();
    return {
      walker: visitor.walker,
      look: visitor.look,
      release: (pos) => {
        visitor.walker.moveTo(pos.x, pos.y);
        visitor.walker.stop();
        visitor.seated = false;
        visitor.rested = REMOUNT_MS;
        // Se queda un momento y sale a pasear (por los caminos: fuera del establo).
        visitor.wait = 600;
        visitor.goal = null;
      },
    };
  }

  update(delta: number): void {
    for (const visitor of this.visitors) {
      if (visitor.seated) continue;
      visitor.rested = Math.max(0, visitor.rested - delta);
      if (visitor.route.length === 0) {
        visitor.walker.stop();
        visitor.goal = null;
        visitor.wait -= delta;
        if (visitor.wait > 0) continue;
        this.setRoute(visitor, this.plan(visitor));
        continue;
      }
      const step = stepAlongPath(visitor.walker, visitor.route, VISITOR_SPEED, delta);
      visitor.walker.moveTo(step.pos.x, step.pos.y);
      visitor.route = step.remaining;
    }
  }

  /** Dónde está cada visitante, según ande o esté parado (para que las ovejas reaccionen). */
  people(): { walking: Vec[]; standing: Vec[] } {
    const walking: Vec[] = [];
    const standing: Vec[] = [];
    for (const v of this.visitors) if (!v.seated) (v.route.length > 0 ? walking : standing).push({ x: v.walker.x, y: v.walker.y });
    return { walking, standing };
  }

  insideCount(area: Rect): number {
    return this.visitors.filter((v) => rectContains(area, v.walker)).length;
  }

  /** Para pruebas: un visitante aparece en `from` y va a la granja `penId`. False si no hay a quién o no hay paso. */
  sendInside(from: Vec, penId: PenId, _who?: string): boolean {
    const visitor = this.visitors.find((v) => !v.seated);
    const pet = this.pettings.find((p) => p.penId === penId);
    if (!visitor || !pet) return false;
    visitor.walker.moveTo(from.x, from.y);
    visitor.walker.stop();
    const path = this.pathToPet(visitor, pet);
    if (!path) return false;
    this.setRoute(visitor, path);
    return true;
  }

  private setRoute(visitor: Visitor, path: Point[] | null): void {
    visitor.route = path ? path.slice(1).map((tile) => tileCenter(tile, TILE_SIZE)) : [];
    visitor.goal = visitor.route[visitor.route.length - 1] ?? null;
    // Al llegar se queda un rato; junto a un animal, más.
    const goal = visitor.goal;
    const petting = goal !== null && this.pettings.some((p) => rectContains(p.area, goal));
    visitor.wait = petting ? 2500 + this.rng() * 2000 : 800 + this.rng() * 2200;
  }

  private plan(visitor: Visitor): Point[] | null {
    const pet = pickRandom([...this.pettings], this.rng);
    if (pet && this.rng() < PET_CHANCE) {
      const strollers = this.visitors.map((v) => ({ pos: { x: v.walker.x, y: v.walker.y }, goal: v.goal }));
      if (roomInside(strollers, pet.area)) {
        const path = this.pathToPet(visitor, pet);
        if (path) return path;
      }
    }
    const others = this.visitors.filter((v) => v !== visitor).map((v) => worldToTile(v.walker, TILE_SIZE));
    return planWander(this.grid, worldToTile(visitor.walker, TILE_SIZE), this.tiles, this.rng, 5, others);
  }

  /** Camino hasta la casilla de uno de los animales que se dejan acariciar. */
  private pathToPet(visitor: Visitor, pet: Petting): Point[] | null {
    const spot = pickRandom(pet.spots(), this.rng);
    if (!spot) return null;
    const path = findPath(this.grid, worldToTile(visitor.walker, TILE_SIZE), worldToTile(spot, TILE_SIZE));
    return path && path.length > 1 ? path : null;
  }
}
