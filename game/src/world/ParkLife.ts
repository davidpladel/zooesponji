import * as Phaser from 'phaser';
import { getArt, parkKey } from '../art/art';
import { TILE_SIZE } from '../config';
import { depthForY } from '../core/depth';

/**
 * Por capas, como Luna. El pavo, la cuidadora y los visitantes andan por el centro de las casillas: en la misma fila
 * empatarían y ganaría el último creado (el pavo, por encima de todos). Medio punto menos: a igual altura, detrás.
 */
const peacockDepth = (y: number): number => depthForY(y) - 0.5;
import type { Rect } from '../core/interaction';
import { stepAlongPath, tileCenter, worldToTile, type Vec } from '../core/movement';
import {
  MAX_SQUIRRELS,
  PEACOCK_COINS,
  PEACOCK_COUNT,
  PEACOCK_SPEED,
  RED_SQUIRREL_CHANCE,
  SQUIRREL_SPEED,
  nearestTree,
  nextSquirrelMs,
  peacockTap,
  squirrelRun,
} from '../core/park';
import { findPath, type Point, type WalkGrid } from '../core/pathfinding';
import { pickRandom, planWander, walkableTiles, type Rng } from '../core/wander';
import { sfx } from '../systems/audio';
import { bus } from '../systems/events';
import { getSession } from '../systems/session';
import { PlainWalker, SpriteWalker, type Walker } from './Actors';
import { besideStanding } from '../core/vista';
import { ratioOf, standUp } from './standing';
import { WORLD_RES, cosa, cosaTexture, spinCoin } from '../ui/cosas';
import { toyTexture } from './tankArt';

/** Fila de la cola abierta en la hoja del pavo (las 4 de antes son las de andar). */
const FAN_FRAMES = [12, 13, 14] as const;
/** Cuánto pica el grano y cuánto dura la cola abierta (ms). */
const PECK_MS = 1200;
const FAN_MS = 2400;
/** Los pavos abren la cola solos cada 20–40 s si están parados. [decisión mía] */
const SHOW_OFF_MIN_MS = 20_000;
const SHOW_OFF_MAX_MS = 40_000;
/** Si la cuidadora no llega al pavo en este rato, el pavo sigue a lo suyo. */
const HOLD_MS = 15_000;
/** Lo que sube la ardilla por el tronco antes de perderse en la copa (px) y cuánto tarda (ms). */
const CLIMB_PX = 14;
const CLIMB_MS = 400;
/** Asustada corre más. */
const SCARED_FACTOR = 1.5;
/** Los pavos pasean cerca: a 8 casillas como mucho de donde están. */
const STROLL_TILES = 8;
/** Margen alrededor de la cámara en el que todavía se anima (px). */
const VIEW_MARGIN = 32;

type PeacockState = 'anda' | 'quieto' | 'espera' | 'come' | 'cola';
type SquirrelState = 'corre' | 'huye' | 'trepa';

interface Peacock {
  walker: Walker;
  sprite: Phaser.GameObjects.Sprite | null;
  state: PeacockState;
  route: Vec[];
  wait: number;
  showOff: number;
  /** Hasta cuándo dura lo que está haciendo (comer, cola, esperar a la cuidadora), en el reloj del parque. */
  until: number;
  lastFed: number | null;
}

export interface Squirrel {
  walker: Walker;
  state: SquirrelState;
  route: Vec[];
  tree: Vec;
  climbed: number;
}

/**
 * Ardillas y pavos reales sueltos por el parque (2.13.0, bloque 3). Hasta `MAX_SQUIRRELS` ardillas a la vez y `PEACOCK_COUNT` pavos,
 * siempre los mismos objetos (nada de crear y destruir). Lleva su propio reloj (suma de `delta`), que las pruebas
 * pueden adelantar. Nada se guarda.
 */
export class ParkLife {
  private clock = 0;
  private nextSquirrel: number;
  private readonly peacocks: Peacock[] = [];
  private squirrels: Squirrel[] = [];
  private readonly pathTiles: Point[];
  private grain: Phaser.GameObjects.Image | Phaser.GameObjects.Text | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly paths: WalkGrid,
    private readonly park: WalkGrid,
    private readonly trees: readonly Vec[],
    private readonly rng: Rng = Math.random,
  ) {
    this.nextSquirrel = nextSquirrelMs(rng);
    this.pathTiles = walkableTiles(paths);
    for (let i = 0; i < PEACOCK_COUNT; i++) {
      const start = pickRandom(this.pathTiles, rng);
      if (!start) break;
      const pos = tileCenter(start, TILE_SIZE);
      const { walker, sprite } = this.makePeacock(pos);
      this.peacocks.push({ walker, sprite, state: 'quieto', route: [], wait: rng() * 3000, showOff: this.showOffDelay(), until: 0, lastFed: null });
    }
  }

  update(delta: number, view: Rect): void {
    this.clock += delta;
    for (const p of this.peacocks) this.updatePeacock(p, delta, view);
    for (const s of [...this.squirrels]) this.updateSquirrel(s, delta, view);
    if (this.clock >= this.nextSquirrel) {
      this.nextSquirrel = this.clock + nextSquirrelMs(this.rng);
      this.spawnSquirrel(view);
    }
  }

  /** Para pruebas: adelanta el reloj del parque (la espera de 2 minutos del grano). */
  advance(ms: number): void {
    this.clock += ms;
    this.nextSquirrel += ms;
  }

  // --- Ardilla ---

  /** Sale una ardilla de un árbol a la vista hacia otro. False si ya hay las que caben o no hay árbol a la vista. */
  spawnSquirrel(view: Rect): boolean {
    if (this.squirrels.length >= MAX_SQUIRRELS) return false;
    const run = squirrelRun(this.park, this.trees, view, this.rng, TILE_SIZE);
    if (!run) return false;
    const red = this.rng() < RED_SQUIRREL_CHANCE;
    const walker = this.makeSquirrel(run.from, red);
    this.squirrels.push({ walker, state: 'corre', route: run.path.slice(1).map((t) => tileCenter(t, TILE_SIZE)).concat([run.to]), tree: run.to, climbed: 0 });
    return true;
  }

  /** La ardilla (que no trepa) más cercana a `world`, a menos de `reach`. */
  squirrelAt(world: Vec, reach: number): Squirrel | null {
    let best: Squirrel | null = null;
    let bestD = reach;
    for (const s of this.squirrels) {
      if (s.state === 'trepa') continue;
      const at = besideStanding(world, s.walker.y, ratioOf(this.scene));
      const d = Math.hypot(s.walker.x - at.x, s.walker.y - at.y);
      if (d <= bestD) {
        best = s;
        bestD = d;
      }
    }
    return best;
  }

  /** Tocada: se asusta y corre al árbol más cercano. */
  scareSquirrel(s: Squirrel): void {
    if (s.state === 'trepa') return;
    const tree = nearestTree(this.trees, s.walker) ?? s.tree;
    const path = findPath(this.park, worldToTile(s.walker, TILE_SIZE), worldToTile(tree, TILE_SIZE));
    s.route = (path ?? []).slice(1).map((t) => tileCenter(t, TILE_SIZE)).concat([tree]);
    s.tree = tree;
    s.state = 'huye';
    bus.emit('squirrel-tapped', {});
  }

  /** Dónde está la primera ardilla que no trepa (para las pruebas). */
  squirrelPos(): Vec | null {
    const s = this.squirrels.find((x) => x.state !== 'trepa');
    return s ? { x: s.walker.x, y: s.walker.y } : null;
  }

  private updateSquirrel(s: Squirrel, delta: number, view: Rect): void {
    this.animateIfSeen(s.walker, view, s.state !== 'trepa');
    if (s.state === 'trepa') {
      s.climbed += delta;
      const k = Math.min(1, s.climbed / CLIMB_MS);
      s.walker.object.setPosition(s.tree.x, s.tree.y - CLIMB_PX * k).setAlpha(1 - k);
      if (k >= 1) {
        s.walker.object.destroy();
        this.squirrels = this.squirrels.filter((x) => x !== s);
      }
      return;
    }
    const speed = SQUIRREL_SPEED * (s.state === 'huye' ? SCARED_FACTOR : 1);
    const step = stepAlongPath(s.walker, s.route, speed, delta);
    s.walker.moveTo(step.pos.x, step.pos.y);
    s.route = step.remaining;
    if (s.route.length === 0) {
      // Trepa: de espaldas, delante del tronco.
      s.walker.face('up');
      standUp(s.walker.object, s.tree.y).setDepth(depthForY(s.tree.y) + 1);
      s.state = 'trepa';
      s.climbed = 0;
    }
  }

  // --- Pavos ---

  /** El pavo que hay en `world` (índice) o null. */
  peacockAt(world: Vec, reach: number): number | null {
    let best: number | null = null;
    let bestD = reach;
    this.peacocks.forEach((p, i) => {
      // Se toca el cuerpo: algo por encima de las patas.
      const at = besideStanding(world, p.walker.y, ratioOf(this.scene));
      const d = Math.hypot(p.walker.x - at.x, p.walker.y - 6 - at.y);
      if (d <= bestD) {
        bestD = d;
        best = i;
      }
    });
    return best;
  }

  /** ¿Toca grano (y moneda)? Si no, solo la cola. */
  canFeed(i: number): boolean {
    const p = this.peacocks[i];
    return !!p && peacockTap(p.lastFed, this.clock) === 'grano';
  }

  /** ¿Está ocupado (comiendo, con la cola abierta)? Entonces el toque no hace nada. */
  busy(i: number): boolean {
    const p = this.peacocks[i];
    return !p || p.state === 'come' || p.state === 'cola';
  }

  /** La cuidadora va hacia él: se queda quieto esperando. Devuelve dónde está. */
  holdPeacock(i: number): Vec | null {
    const p = this.peacocks[i];
    if (!p) return null;
    p.route = [];
    p.walker.stop();
    p.state = 'espera';
    p.until = this.clock + HOLD_MS;
    return { x: p.walker.x, y: p.walker.y };
  }

  /** La cuidadora se fue a otra cosa: el pavo sigue a lo suyo. */
  releasePeacock(): void {
    for (const p of this.peacocks) if (p.state === 'espera') this.rest(p);
  }

  /** La cuidadora llegó (en `from`): grano al suelo, pica, abre la cola con su sonido y da la moneda. */
  feedPeacock(i: number, from: Vec): void {
    const p = this.peacocks[i];
    if (!p) return;
    p.route = [];
    p.state = 'come';
    p.until = this.clock + PECK_MS;
    p.lastFed = this.clock;
    // Mira hacia la cuidadora y el grano cae entre los dos, a sus pies.
    const dx = from.x - p.walker.x;
    const dy = from.y - p.walker.y;
    p.walker.face(Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
    // A un lado de las patas, para que la cuidadora (que llega de frente) no lo tape.
    const side = Math.abs(dx) >= Math.abs(dy) ? Math.sign(dx) || 1 : 1;
    this.dropGrain({ x: p.walker.x + side * 10, y: p.walker.y + 1 });
    // Picotea: se agacha y se levanta.
    this.scene.tweens.add({ targets: p.walker.object, y: p.walker.y + 2, duration: 150, yoyo: true, repeat: 3 });
  }

  /** Solo la cola (antes de 2 minutos): sin grano ni monedas. */
  fanPeacock(i: number): void {
    const p = this.peacocks[i];
    if (!p) return;
    this.openFan(p);
    bus.emit('peacock-tapped', { kind: 'cola', coins: 0 });
  }

  /** Para pruebas: trae el pavo `i` a un camino cerca de `at`, parado. */
  placePeacock(i: number, at: Vec): void {
    const p = this.peacocks[i];
    if (!p) return;
    const near = this.pathTiles
      .filter((t) => {
        const d = Math.abs(t.x * TILE_SIZE - at.x) + Math.abs(t.y * TILE_SIZE - at.y);
        return d >= 3 * TILE_SIZE && d <= 5 * TILE_SIZE;
      })
      .sort((a, b) => a.y - b.y || a.x - b.x)[0];
    const pos = near ? tileCenter(near, TILE_SIZE) : at;
    p.walker.moveTo(pos.x, pos.y);
    this.rest(p);
    p.wait = 60_000;
    p.showOff = 60_000;
  }

  peacockPos(i: number): Vec | null {
    const p = this.peacocks[i];
    return p ? { x: p.walker.x, y: p.walker.y - 6 } : null;
  }

  snapshot(): { squirrels: { x: number; y: number; state: string }[]; peacocks: { x: number; y: number; state: string; canFeed: boolean }[] } {
    return {
      squirrels: this.squirrels.map((s) => ({ x: s.walker.x, y: s.walker.y, state: s.state })),
      peacocks: this.peacocks.map((p, i) => ({ x: p.walker.x, y: p.walker.y, state: p.state, canFeed: this.canFeed(i) })),
    };
  }

  private updatePeacock(p: Peacock, delta: number, view: Rect): void {
    this.animateIfSeen(p.walker, view, p.state === 'anda');
    switch (p.state) {
      case 'espera':
        if (this.clock >= p.until) this.rest(p);
        return;
      case 'come':
        if (this.clock >= p.until) {
          this.grain?.setVisible(false);
          this.openFan(p);
          void getSession().earnCoins(PEACOCK_COINS);
          this.floatCoin(p);
          bus.emit('peacock-tapped', { kind: 'grano', coins: PEACOCK_COINS });
        }
        return;
      case 'cola':
        if (this.clock >= p.until) this.closeFan(p);
        return;
      case 'anda': {
        const step = stepAlongPath(p.walker, p.route, PEACOCK_SPEED, delta);
        p.walker.moveTo(step.pos.x, step.pos.y);
        p.route = step.remaining;
        if (p.route.length === 0) this.rest(p);
        return;
      }
      case 'quieto':
        p.wait -= delta;
        p.showOff -= delta;
        if (p.showOff <= 0) {
          p.showOff = this.showOffDelay();
          // Sola, solo suena si se ve (lejos no se sabría qué es).
          this.openFan(p, p.walker.object.visible);
          return;
        }
        if (p.wait <= 0) this.stroll(p);
    }
  }

  private stroll(p: Peacock): void {
    const from = worldToTile(p.walker, TILE_SIZE);
    const near = this.pathTiles.filter((t) => Math.abs(t.x - from.x) + Math.abs(t.y - from.y) <= STROLL_TILES);
    const path = planWander(this.paths, from, near, this.rng, 5);
    if (!path || path.length < 2) {
      p.wait = 2000;
      return;
    }
    p.route = path.slice(1).map((t) => tileCenter(t, TILE_SIZE));
    p.state = 'anda';
  }

  private rest(p: Peacock): void {
    p.route = [];
    p.walker.stop();
    p.state = 'quieto';
    p.wait = 2500 + this.rng() * 4000;
  }

  private openFan(p: Peacock, sound = true): void {
    p.route = [];
    p.walker.stop();
    p.state = 'cola';
    p.until = this.clock + FAN_MS;
    if (sound) sfx.play('pavo');
    const sprite = p.sprite;
    if (!sprite) {
      this.scene.tweens.add({ targets: p.walker.object, scale: 1.4, duration: 200, yoyo: true, hold: FAN_MS - 500 });
      return;
    }
    sprite.setFrame(FAN_FRAMES[0]);
    this.scene.time.delayedCall(120, () => p.state === 'cola' && sprite.setFrame(FAN_FRAMES[1]));
    this.scene.time.delayedCall(240, () => p.state === 'cola' && sprite.setFrame(FAN_FRAMES[2]));
  }

  private closeFan(p: Peacock): void {
    p.sprite?.setFrame(FAN_FRAMES[1]);
    p.walker.face('down');
    this.rest(p);
  }

  private dropGrain(at: Vec): void {
    if (!this.grain) {
      const tex = cosaTexture(this.scene, 'granos', 1) ? null : toyTexture(this.scene, 'grano');
      this.grain = tex ? this.scene.add.image(0, 0, tex.key, tex.frame).setScale(0.75) : cosa(this.scene, 'granos', 0, 0, 10, { res: WORLD_RES });
    }
    standUp(this.grain).setPosition(at.x, at.y).setDepth(depthForY(at.y) - 2).setAlpha(1).setVisible(true);
    this.scene.tweens.add({ targets: this.grain, alpha: 0.3, delay: PECK_MS - 400, duration: 400 });
  }

  private floatCoin(p: Peacock): void {
    const coin = standUp(cosa(this.scene, 'moneda0', p.walker.x, p.walker.y - 24, 11, { res: WORLD_RES }), p.walker.y).setDepth(depthForY(p.walker.y) + 50);
    spinCoin(coin, 11, WORLD_RES);
    this.scene.tweens.add({ targets: coin, y: coin.y - 12, alpha: 0, duration: 1100, onComplete: () => coin.destroy() });
  }

  private showOffDelay(): number {
    return SHOW_OFF_MIN_MS + this.rng() * (SHOW_OFF_MAX_MS - SHOW_OFF_MIN_MS);
  }

  /** Fuera de la cámara no se anima (ni se dibuja). Al volver, solo mueve las patas si sigue andando (`walking`). */
  private animateIfSeen(walker: Walker, view: Rect, walking: boolean): void {
    // Hacia abajo, lo que asoma de alguien de pie ocupa más mapa cuanto más tumbada es la vista.
    const marginY = VIEW_MARGIN / ratioOf(this.scene);
    const seen = walker.x >= view.x - VIEW_MARGIN && walker.x <= view.x + view.width + VIEW_MARGIN && walker.y >= view.y - marginY && walker.y <= view.y + view.height + marginY;
    const object = walker.object;
    if (object.visible === seen) return;
    object.setVisible(seen);
    if (object instanceof Phaser.GameObjects.Sprite && object.anims) {
      if (!seen) object.anims.pause();
      else if (walking) object.anims.resume();
    }
  }

  private makePeacock(pos: Vec): { walker: Walker; sprite: Phaser.GameObjects.Sprite | null } {
    const key = parkKey('pavo');
    if (getArt()?.parque?.pavo && this.scene.textures.exists(key)) {
      const sprite = this.scene.add.sprite(pos.x, pos.y, key).setOrigin(0.5, 0.97);
      return { walker: new SpriteWalker(sprite, key, peacockDepth), sprite };
    }
    const text = this.scene.add.text(pos.x, pos.y, '🦚', { fontSize: '14px' }).setOrigin(0.5, 0.9).setResolution(4);
    return { walker: new PlainWalker(text, peacockDepth), sprite: null };
  }

  private makeSquirrel(pos: Vec, red: boolean): Walker {
    const piece = red && getArt()?.parque?.['ardilla-roja'] ? 'ardilla-roja' : 'ardilla';
    const key = parkKey(piece);
    if (getArt()?.parque?.[piece] && this.scene.textures.exists(key)) {
      return new SpriteWalker(this.scene.add.sprite(pos.x, pos.y, key).setOrigin(0.5, 0.8), key);
    }
    return new PlainWalker(this.scene.add.text(pos.x, pos.y, '🐿️', { fontSize: '10px' }).setOrigin(0.5, 0.8).setResolution(4));
  }
}
