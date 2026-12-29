import * as Phaser from 'phaser';
import { getArt, propAnimKey, propKey } from '../art/art';
import { TILE_SIZE } from '../config';
import { showsMud } from '../core/animal3d';
import { emptyCare, insidePuddle, isDirty, isMudPen, isSick, puddleArt, puddleSpot, type CareState, type MudPenId } from '../core/care';
import { penCount, isPenOpen, type GameState } from '../core/economy';
import { behindTarget, BODY_RADIUS, fleeTarget, followTarget, herdTarget, isBehind, keepsNear, penSpace, ROAM_SPEED, spreadPositions, stepRoamer, waterEdge, type PenSpace, type Roamer, type WaterEdge } from '../core/flock';
import { isAfloat, isAshore, landing, padInFront, poolOf, slidesTo, stepSwimmer, type Pool } from '../core/swim';
import { depthForY, FLAT_DEPTH } from '../core/depth';
import { facingFromDelta } from '../core/facing';
import { NOBODY, STOP_LEAVE_PX, stepStop, type StopBeast, type StopState } from '../core/stopNear';
import { branchesIn, branchSpot, type Branch } from '../core/branches';
import { BRANCHES } from '../data/branches';
import { Climber, climbsIn, pickClimb, type Climb, type Way } from '../core/perch';
import type { Push } from '../core/toys';
import { tileCenter } from '../core/movement';
import { gateAtDoorstep, nearestWithin, rectContains, rectsDistance, rectsOverlap, tappedBody, type Rect } from '../core/interaction';
import { MIN_GAP } from '../core/obstacles';
import type { Vec } from '../core/movement';
import type { Point } from '../core/pathfinding';
import type { EnclosureInfo, GateInfo, PropInfo, WaterInfo } from '../core/tiledmap';
import { HEARTS, REACTION_COSA, type CosaName } from '../core/cosas';
import { ANIMALS, type AnimalId, type Reaction } from '../data/animals';
import { CosaPool, WORLD_RES, cosa, type Cosa } from '../ui/cosas';
import { PENS, isPenId, residentsIn, type PenId, type ResidentDef } from '../data/pens';
import { HEIGHT_3D, look3d, species3d } from '../data/looks3d';
import { PERCHES } from '../data/perches';
import { shopItemForPen } from '../data/shop';
import { t } from '../data/strings';
import { addPillButton } from '../ui/widgets';
import { createAnimal, createCompanion, type Walker } from './Actors';
import { frame3d } from './Leon3d';
import { PandaToys, SWING_PIECE } from './PandaToys';
import { parkPiece } from './Park3d';
import { wantsStill } from './ParkAlive';
import { perchedUp3d, setPerched3d } from './perched';
import { canBrowse3d, drop3d, hold3d, isBusy3d, isDrinking3d, isTutorial, isWallowing3d, setAfloat3d, setBranch3d, setCalled3d, setDirty3d, setFresh3d, setPetted3d, setShore3d, setSliding3d, setSick3d, setWallow3d, stock3d } from './Animal3d';
import type { Petting, Seated } from './VisitorCrowd';
import { canStroll3d, strollSheets } from './Monta3d';
import { Mount } from './Mount';
import { placeSign } from './placeSigns';
import { layFlat, ratioOf, standUp } from './standing';
import { onlyNew } from './standIn';
import { isRideable, visitorMountedPiece } from '../core/riding';

/** Algo que pasea dentro de un recinto: un animal o su acompañante (la leona). */
interface Wanderer {
  walker: Walker;
  /** Qué animal es (la leona también: se le da de comer); null si el acompañante no tiene nombre. */
  residentId: string | null;
  /** Su especie; null en los acompañantes. */
  species: AnimalId | null;
  /** Radio del cuerpo (px). */
  radius: number;
  /** Última vez (ms) que le salieron corazones. */
  heartAt: number;
  roam: Roamer;
  /** Sin arte: punto alrededor del que se balancea, y desfase del balanceo. */
  base: Vec;
  phase: number;
  /** Prestado (2.13.0): la cuidadora va montada en él por el zoo; no está en el recinto. */
  lent: boolean;
  /** La vuelta al recinto en marcha (null si no está volviendo). */
  coming: Phaser.Tweens.Tween | null;
  /** Ms que descansa un caballo tras un paseo con un visitante antes de llevar a otro. */
  rideRest: number;
  /** Ms hasta que le entre sed (solo las especies que beben: `drinks`). */
  thirst: number;
  /** La orilla a la que va, o en la que está bebiendo. */
  shore: WaterEdge | null;
  /** Ms hasta que le apetezca comer de una rama (`browses`), y si lo de `shore` es una rama. */
  hunger: number;
  browsing: boolean;
  /** Ha llegado a la orilla y está bebiendo. */
  sipping: boolean;
  /** Ms hasta que le apetezca revolcarse (solo las especies que lo hacen: `wallows`), y si va de camino al charco o ya está en él. */
  itch: number;
  wallow: 'no' | 'going' | 'in';
  /** El nombre de sus hojas en 3D; null en los acompañantes. */
  look: string | null;
  /** Los que nadan: iba a su aire por el agua (si se pone malito, deja lo que hacía) y la orilla por la que sale. */
  swimming: boolean;
  /** Va de barriga (`slides`) hasta donde iba. */
  sliding: boolean;
  landing: Vec | null;
  /** Ms hasta que le apetezca subirse a algo, a qué va (de camino) y si ya está subido. */
  whim: number;
  climbTo: { climb: Climb; way: Way; goal: number } | null;
  climber: Climber | null;
  /** Los pandas: cómo va a empujar la pelota (null: espera a que pare para ir detrás) y cuántas veces más después. */
  push: { go: Push | null; left: number } | null;
}

/** Ms de más que descansa un animal en 3D cada vez que se para. */
const EXTRA_REST_3D = 3000;
/** Ms que tardan las demás, como mucho, en echar a andar detrás de la que va por su cuenta. */
const HERD_DELAY = 1500;
/** Quien va siempre detrás de otro: ms que tarda, como mucho, en ir tras él, y cuántas veces va derecho a su sitio. */
const FOLLOW_REST = 700;
const FOLLOW_SHARE = 0.85;
/** Cuántas veces más rápido que paseando sale del agua el animal al que va a ver la cuidadora. */
const CALLED_SPEED = 2.4;
/** Entre el agua (`FLAT_DEPTH`) y los nenúfares (dos más arriba): por aquí pasa por detrás de ellos. */
const BEHIND_PADS_DEPTH = FLAT_DEPTH + 1;
/** Ms que espera para volver a intentarlo si no hay orilla libre o no ha podido llegar. */
const THIRST_RETRY = 5000;
const nextHunger = (species: AnimalId | null): number => ((species && species3d(species)?.browses?.every) || 0) * (1 + Math.random());
const nextThirst = (species: AnimalId | null): number => ((species && species3d(species)?.drinks?.every) || 0) * (1 + Math.random());

/** Ms que pasan, como poco, entre que uno se revuelca y le toca a otro del mismo recinto: ensuciarse no puede ser una tarea sin fin. */
const WALLOW_GAP = 30_000;
function nextItch(species: AnimalId | null, look: string | null): number {
  const wallows = species && species3d(species)?.wallows;
  return wallows ? (wallows.every * (1 + Math.random())) / (wallows.eager[look ?? ''] ?? 1) : 0;
}

/** De las veces que a un panda le apetece jugar, en cuántas va a por la pelota y no a subirse a algo. */
const BALL_SHARE = 0.35;
/** Ms entre que baja de un sitio y le apetece subirse a otro. */
const nextWhim = (): number => 12_000 + Math.random() * 25_000;

interface Pen {
  id: PenId;
  rect: Rect;
  space: PenSpace;
  /** Su agua, para los que nadan; null si no hay. */
  pool: Pool | null;
  /** Las piezas a las que se suben sus animales. */
  climbs: Climb[];
  /** Las ramas altas de las que se puede comer. */
  branches: Branch[];
  /** La pelota y el columpio de los pandas. */
  toys: PandaToys | null;
  gate: Point;
  home: Vec;
  /** Animales del recinto (el primero existe siempre; si está cerrado, se ve en fantasma). */
  animals: Wanderer[];
  companion: Wanderer | null;
  lock: Phaser.GameObjects.Container;
  /** Dónde y con qué precio se dibuja el candado (para rehacerlo si cambia el zoom). */
  lockAt: Vec;
  lockPrice: number | undefined;
  /** Granja de contacto: entran visitantes y los animales reaccionan a la gente. */
  petting: boolean;
  keeperInside: boolean;
  /** Ms hasta que otro pueda ir a revolcarse. */
  wallowRest: number;
  /** Ms que les quedan de seguir a la cuidadora. */
  followLeft: number;
  shown: boolean;
}

/** El charco de un recinto de barro: agua o barro según el estado. */
interface Puddle {
  penId: MudPenId;
  x: number;
  y: number;
  rx: number;
  ry: number;
  /** Sin arte cargado: el charco dibujado a mano. */
  gfx: Phaser.GameObjects.Graphics | null;
  /** Con arte: la charca animada del pack (agua o barro). */
  sprite: Phaser.GameObjects.Sprite | null;
  /** En el zoo grande: el charco, y el barro que lo cambia (en el barrizal no hace falta: ya es barro). */
  pool?: { water: Phaser.GameObjects.Image; mud: Phaser.GameObjects.Image | null };
}

/** Cada cuánto (ms) se mira quién pisa el barro, y la probabilidad de ensuciarse en cada vistazo. */
const SOIL_EVERY = 1000;
const SOIL_CHANCE = 0.3;
/** Justo encima del suelo y por debajo de animales y adornos. */
const PUDDLE_DEPTH = 1.5;
/** Medio ancho del agua de la charca del pack, en proporción al dibujo (la orilla no se pisa). */
const PUDDLE_WATER = 0.38;
/** Las piezas del zoo grande en las que va el charco, y a qué tamaño se pone el barro dentro (null: la pieza ya es barro). */
const HOLES: Readonly<Record<string, number | null>> = { bano_tierra: 0.44, barrizal: null };
const HOLE_WATER = 0.8;
const WATER = { fill: 0x64b5f6, shine: 0xbbdefb, edge: 0x3e6f9e };
const MUD = { fill: 0x795548, shine: 0x9c7a6b, edge: 0x4e342e };

/** Por encima de cualquier cosa del mundo ordenada por Y. */
const UI_DEPTH = 10000;
/** Tamaño de la píldora del candado, en píxeles del mundo (se pinta a tamaño de pantalla). */
const LOCK_W = 44;
const LOCK_W_BARE = 22;
const LOCK_H = 15;
const LOCKED_ALPHA = 0.25;
/** Una oveja se aparta de quien pasa andando a menos de esto (px). */
const FLEE_RADIUS = 14;
/** Y se acerca a quien se queda quieto a menos de esto. */
const CURIOUS_RADIUS = 64;
/** Tiempo (ms) que siguen a la cuidadora desde que entra. */
const FOLLOW_MS = 5000;
/** Un visitante y una oveja a menos de esto están juntos: salen corazones, como mucho cada HEART_EVERY ms. */
const HEART_RADIUS = 22;
const HEART_EVERY = 5000;

/** Quién anda por el mundo, para los recintos donde los animales reaccionan a la gente. */
export interface People {
  keeper: Vec;
  walking: Vec[];
  standing: Vec[];
  /** Sienta en un caballo a un visitante parado cerca de `at` (2.13.0); sin esto, nadie monta. */
  seat?: (at: Vec, radius: number) => Seated | null;
}

/** Un visitante paseando a caballo por dentro del establo. */
interface VisitorRide {
  pen: Pen;
  horse: Wanderer;
  mount: Mount;
  seated: Seated;
  /** Puntos por los que pasea, despacio. */
  stops: Vec[];
  leftMs: number;
  smileMs: number;
}

/** Recintos donde los visitantes se suben a los caballos. */
const RIDING_PENS: readonly PenId[] = ['establo'];
/** Lo que dura un paseo de un visitante (ms), su velocidad (px/s) y cada cuánto le sale una carita. */
const VISITOR_RIDE_MS = 8000;
const VISITOR_RIDE_SPEED = 14;
const SMILE_EVERY = 1600;
const SMILES = ['encantada', 'contenta', 'ojos_estrella'] as const satisfies readonly CosaName[];
const HORSE_REST_MS = 5000;
/** Lo que mide una carita encima de un animal, y lo que sube y se va (px de mapa). */
const SICK_SIZE = 13;
const SPARKLE_SIZE = 12;

const LABEL_STYLE: Phaser.Types.GameObjects.Text.TextStyle = {
  fontFamily: 'sans-serif',
  fontSize: '9px',
  color: '#ffffff',
  stroke: '#000000',
  strokeThickness: 2,
};

const wanderer = (walker: Walker, residentId: string | null, species: AnimalId | null, radius: number, look: string | null, rest = Math.random() * 2000): Wanderer => ({
  walker,
  residentId,
  species,
  radius,
  heartAt: -HEART_EVERY,
  roam: { pos: { x: walker.x, y: walker.y }, target: null, rest, radius },
  base: { x: walker.x, y: walker.y },
  phase: Math.random() * Math.PI * 2,
  lent: false,
  coming: null,
  rideRest: 0,
  thirst: nextThirst(species),
  hunger: nextHunger(species),
  browsing: false,
  shore: null,
  sipping: false,
  itch: nextItch(species, look),
  wallow: 'no',
  look,
  swimming: false,
  sliding: false,
  landing: null,
  whim: nextWhim(),
  climbTo: null,
  climber: null,
  push: null,
});

/** A qué altura salen los corazones (px sobre los pies), y qué parte de su alto en 3D cuenta como la cabeza. */
const HEARTS_UP = 14;
const TOP_3D = 0.9;
const radiusOf = (species: AnimalId): number => ANIMALS[species].radius ?? BODY_RADIUS;

/** Cada cuánto se repasa qué hojas en 3D hay que tener. */
const STOCK_EVERY_MS = 200;

/** Recintos: animales, candado con precio y la puerta donde se da de comer. */
export class Pens {
  private readonly pens: Pen[] = [];
  private readonly sparkles: CosaPool;
  /** Recinto en cuya puerta está la cuidadora (para avisar solo al llegar, no en cada fotograma). */
  private atDoorstep: PenId | null = null;
  /** Residente al que va a dar de comer la cuidadora: se queda quieto esperándola. */
  private held: string | null = null;
  /** El que espera a la cuidadora sin que lo hayan tocado, por ser el más cercano. */
  private stop: StopState = NOBODY;
  /** Zoom de la cámara del mundo: la píldora del candado se pinta a tamaño de pantalla y se encoge 1/zoom. */
  private zoom: number;
  /** Veces que han salido corazones entre un visitante y un animal (para pruebas). */
  heartsShown = 0;
  /** Paseos a caballo de visitantes en marcha, y los caballos que han montado (para pruebas). */
  private readonly rides: VisitorRide[] = [];
  /** Caballos que esperan a las hojas de quien va a subirse. */
  private readonly boarding = new Set<Wanderer>();
  readonly visitorRideHorses: string[] = [];
  private readonly puddles: Puddle[] = [];
  private care: CareState = emptyCare();
  /** Manchas de barro de cada animal sucio, que van con él. */
  private readonly mudMarks = new Map<string, Phaser.GameObjects.Graphics>();
  /** Carita de enfermo encima de cada animal malito, hasta que se cura. */
  private readonly sickIcons = new Map<string, Cosa>();
  private soilClock = 0;
  /** Ms hasta el próximo repaso de las hojas en 3D. */
  private stockRest = 0;
  /** Los que acaban de ponerse a revolcarse: hay que ensuciarlos. */
  private readonly rolling: { penId: MudPenId; residentId: string }[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    enclosures: EnclosureInfo[],
    gates: GateInfo[],
    state: GameState,
    props: PropInfo[] = [],
    zoom = 1,
    private readonly waters: WaterInfo[] = [],
  ) {
    this.zoom = zoom;
    this.sparkles = new CosaPool(scene, UI_DEPTH, WORLD_RES);
    for (const enclosure of enclosures) {
      if (!isPenId(enclosure.penId)) continue;
      const id = enclosure.penId;
      const gate = gates.find((g) => g.penId === id);
      if (!gate) continue;
      const def = PENS[id];
      const home = { x: enclosure.x + enclosure.width / 2, y: enclosure.y + enclosure.height / 2 };
      const unlocked = isPenOpen(state, id);
      const price = shopItemForPen(id)?.cost;
      const rect = { x: enclosure.x, y: enclosure.y, width: enclosure.width, height: enclosure.height };
      const space = penSpace(rect, props, TILE_SIZE, waters);

      // Con arte, el nombre va en el cartel de madera de la puerta (Decor).
      if (!getArt()) standUp(scene.add.text(home.x, enclosure.y + 11, t(def.nameKey), LABEL_STYLE)).setOrigin(0.5).setResolution(4).setDepth(UI_DEPTH);
      const lock = this.buildLock(home.x, home.y + 14, price).setVisible(!unlocked);

      // El primero se dibuja siempre (en fantasma si el recinto está cerrado).
      const here: ResidentDef[] = residentsIn(id, Math.max(1, penCount(state, id)));
      const count = here.length;
      // El acompañante es el de la especie del primer residente (un recinto ya no es una especie).
      const lead = def.residents[0]!.species;
      const hasCompanion = Boolean(getArt()?.companions[lead]);
      // Los grandes empiezan más separados y más lejos de la valla.
      const biggest = Math.max(...def.residents.map((r) => radiusOf(r.species)));
      const spots = spreadPositions(space, count + (hasCompanion ? 1 : 0), Math.random, Math.max(8, biggest), Math.max(MIN_GAP * 1.5, biggest * 3));
      const spot = (i: number): Vec => spots[i] ?? home;
      const animals = here.map((resident, i) => {
        const p = spot(i);
        return wanderer(createAnimal(scene, resident.species, p.x, p.y, resident.look, look3d({ resident })), resident.id, resident.species, radiusOf(resident.species), look3d({ resident }));
      });
      const companionAt = spot(count);
      const companionWalker = hasCompanion ? createCompanion(scene, lead, companionAt.x, companionAt.y) : null;
      const companion = companionWalker ? wanderer(companionWalker, def.companion?.id ?? null, null, radiusOf(lead), null, 500 + Math.random() * 1500) : null;
      for (const w of [...animals, ...(companion ? [companion] : [])]) w.walker.object.setAlpha(unlocked ? 1 : LOCKED_ALPHA);

      if (isMudPen(id)) this.addPuddle(id, space, props);
      this.pens.push({ id, rect, space, pool: poolOf(rect, props, TILE_SIZE, waters), climbs: climbsIn(rect, props, PERCHES[id] ?? {}), branches: branchesIn(rect, props, BRANCHES[id] ?? {}), toys: id === 'panda' ? PandaToys.build(scene, rect, props) : null, gate: gate.tile, home, animals, companion, lock, lockAt: { x: home.x, y: home.y + 14 }, lockPrice: price, petting: def.visitors === true, keeperInside: false, followLeft: 0, wallowRest: 0, shown: unlocked });
    }
  }

  /**
   * Con arte, los animales pasean por su recinto sin pisarse; sin arte, se balancean en su sitio.
   * Los de los recintos que no se ven (`view`: la zona de la cámara) no se actualizan.
   */
  update(time: number, delta: number, view: Rect, people: People): void {
    const art = getArt() !== null;
    this.stockSheets(delta, view);
    this.stopNearest(delta, people.keeper);
    for (const pen of this.pens) {
      // Los visitantes se suben a los caballos también fuera de la cámara (es barato: un vistazo por visitante).
      if (art && pen.petting && pen.shown) this.startRides(pen, people);
      if (!rectsOverlap(view, pen.rect, TILE_SIZE * 2)) {
        pen.toys?.unseen();
        continue;
      }
      if (pen.petting && pen.shown) this.pet(pen, time, delta, people, art);
      const all = this.members(pen);
      pen.toys?.step(delta, all.some((w) => w.climber?.climb.piece === SWING_PIECE && w.climber.resting));
      pen.wallowRest = Math.max(0, pen.wallowRest - delta);
      for (const w of all) {
        if (w.lent) continue;
        if (this.boarding.has(w)) {
          w.walker.stop();
          continue;
        }
        if (w.residentId !== null && w.residentId === this.held) {
          if (!this.climbing(pen, w, all, delta) && !this.leaveWater(pen, w, all, delta, CALLED_SPEED)) w.walker.stop();
          continue;
        }
        if (w.residentId !== null && w.residentId === this.stop.id) {
          w.walker.face(facingFromDelta(people.keeper.x - w.walker.x, (people.keeper.y - w.walker.y) * ratioOf(this.scene), 'down'));
          continue;
        }
        if (art) this.roam(pen, w, all, delta);
        else
          w.walker.moveTo(
            w.base.x + Math.sin(time / 1300 + w.phase) * 6,
            w.base.y + Math.sin(time / 450 + w.phase) * 1.5,
          );
      }
    }
    this.stepRides(delta);
    this.followCare();
  }

  /** El animal más cercano a la cuidadora se queda quieto, para que un niño pequeño acierte a tocarlo. Con uno ya tocado, solo espera ese. */
  private stopNearest(delta: number, keeper: Vec): void {
    const was = this.stop.id;
    if (this.held !== null) this.stop = { ...this.stop, id: null, ms: 0 };
    else {
      const beasts = this.pens
        .filter((pen) => pen.shown && rectContains(pen.rect, keeper, STOP_LEAVE_PX))
        .flatMap((pen) => this.members(pen).flatMap((w): StopBeast[] => (w.residentId === null || w.lent ? [] : [{ id: w.residentId, x: w.walker.x, y: w.walker.y, can: this.canStop(pen, w) }])));
      this.stop = stepStop(this.stop, beasts, keeper, delta);
    }
    const { id } = this.stop;
    if (id === was) return;
    // Mientras espera no empieza ningún gesto; al soltarlo, vuelve a los suyos.
    const before = was === null || was === this.held ? null : this.find(was);
    if (before) setCalled3d(before.walker.object, false);
    const now = id === null ? null : this.find(id);
    if (now) setCalled3d(now.walker.object, true);
  }

  /** ¿Puede quedarse quieto donde está? No, si nada, bebe, se revuelca, está subido a algo o a medias de un gesto. */
  private canStop(pen: Pen, w: Wanderer): boolean {
    if (w.climber || w.sipping || w.sliding || w.wallow === 'in' || this.boarding.has(w)) return false;
    if (w.residentId !== this.stop.id && isBusy3d(w.walker.object)) return false;
    const pool = this.poolFor(pen, w);
    return !pool || (w.landing === null && isAshore(pool, w.roam.pos));
  }

  /** El que está parado esperándola (para pruebas). */
  stoppedAnimal(): string | null {
    return this.stop.id;
  }

  /** Las hojas en 3D de los animales, según lo cerca que esté su recinto de la pantalla. */
  private stockSheets(delta: number, view: Rect): void {
    this.stockRest -= delta;
    // En el primer fotograma la cámara aún no sabe qué se ve.
    if (this.stockRest > 0 || view.width === 0) return;
    this.stockRest = STOCK_EVERY_MS;
    // El que vuelve a su recinto cuenta desde donde va, no desde el recinto: puede estar en pantalla y su establo, lejos.
    const from = (pen: Pen, w: Wanderer): number => {
      const home = rectsDistance(view, pen.rect);
      return w.coming ? Math.min(home, rectsDistance(view, { x: w.walker.x, y: w.walker.y, width: 0, height: 0 })) : home;
    };
    stock3d(this.scene, this.pens.flatMap((pen) => this.members(pen).map((w) => ({ base: w.walker.object, distance: from(pen, w) }))));
  }

  /** Paseos de visitantes a caballo: despacio por dentro, con caritas; al acabar, se bajan. */
  private stepRides(delta: number): void {
    for (const pen of this.pens) for (const w of pen.animals) if (w.rideRest > 0) w.rideRest = Math.max(0, w.rideRest - delta);
    for (const ride of [...this.rides]) {
      ride.leftMs -= delta;
      ride.smileMs -= delta;
      if (ride.smileMs <= 0) {
        ride.smileMs = SMILE_EVERY;
        const smile = this.sparkle(SMILES[Math.floor(Math.random() * SMILES.length)]!, ride.mount.y).setPosition(ride.mount.x, ride.mount.y - 24);
        this.scene.tweens.add({ targets: smile, y: smile.y - 12, alpha: 0, duration: 1100, onComplete: () => smile.setVisible(false) });
      }
      const target = ride.stops[0];
      if (ride.leftMs <= 0 || !target) {
        this.endRide(ride);
        continue;
      }
      const dx = target.x - ride.mount.x;
      const dy = target.y - ride.mount.y;
      const d = Math.hypot(dx, dy);
      const step = (VISITOR_RIDE_SPEED * delta) / 1000;
      if (d <= step) {
        ride.mount.moveTo(target.x, target.y);
        ride.stops.shift();
      } else ride.mount.moveTo(ride.mount.x + (dx / d) * step, ride.mount.y + (dy / d) * step);
    }
  }

  private endRide(ride: VisitorRide): void {
    this.rides.splice(this.rides.indexOf(ride), 1);
    const at = { x: ride.mount.x, y: ride.mount.y };
    ride.mount.release();
    ride.seated.release(at);
    ride.mount.destroy();
    const w = ride.horse;
    w.walker.moveTo(at.x, at.y);
    w.walker.stop();
    w.walker.object.setVisible(true);
    w.roam = { pos: { ...at }, target: null, rest: 1200, radius: w.roam.radius };
    w.base = { ...at };
    w.lent = false;
    w.rideRest = HORSE_REST_MS;
  }

  /** Un visitante parado junto a un caballo libre del establo se sube a dar una vuelta. */
  private startRides(pen: Pen, people: People): void {
    if (!people.seat || !RIDING_PENS.includes(pen.id)) return;
    for (const visitor of people.standing) {
      if (!rectContains(pen.rect, visitor)) continue;
      // El caballo libre y sano más cercano (no la gallina de al lado).
      const free = pen.animals.filter((w) => !w.lent && w.residentId !== null && isRideable(this.care, w.residentId) && w.residentId !== this.held && w.rideRest <= 0 && !this.boarding.has(w));
      const horse = nearestWithin(free.map((w) => Object.assign({ x: w.walker.x, y: w.walker.y }, { w })), visitor, HEART_RADIUS)?.w;
      if (!horse) continue;
      const seated = people.seat(visitor, 2);
      if (!seated) continue;
      const look = PENS[pen.id].residents.find((r) => r.id === horse.residentId)?.look ?? 'caballo';
      if (seated.who) {
        if (canStroll3d(look, seated.who)) this.board(pen, horse, look, seated, seated.who);
        else seated.release({ x: seated.walker.x, y: seated.walker.y });
        return;
      }
      this.lend(horse.residentId!);
      // Con el dibujo de David de ese visitante en ese caballo si lo hay; si no, por capas.
      const mount = new Mount(this.scene, seated.walker, look, horse.walker.x, horse.walker.y, true, visitorMountedPiece(seated.look, look));
      this.setOff(pen, horse, mount, seated);
      return;
    }
  }

  private setOff(pen: Pen, horse: Wanderer, mount: Mount, seated: Seated): void {
    const stops = spreadPositions(pen.space, 3, Math.random, 8, 16);
    this.rides.push({ pen, horse, mount, seated, stops, leftMs: VISITOR_RIDE_MS, smileMs: 300 });
    this.visitorRideHorses.push(horse.residentId!);
  }

  /** Un visitante en 3D: los dos esperan parados a que lleguen sus hojas, y entonces se sube. Si no llegan, no sube: sigue de paseo. */
  private board(pen: Pen, horse: Wanderer, look: string, seated: Seated, who: string): void {
    const { object } = seated.walker;
    const at = { x: seated.walker.x, y: seated.walker.y };
    const sheets = strollSheets(look, who);
    this.boarding.add(horse);
    void hold3d(this.scene, object, sheets).then((ok) => {
      this.boarding.delete(horse);
      if (!(object.scene as Phaser.Scene | undefined)) return;
      // Mientras tanto se lo ha podido llevar la cuidadora, lo está atendiendo o se ha puesto malito.
      const free = !horse.lent && horse.residentId !== this.held && isRideable(this.care, horse.residentId!);
      if (ok && free && horse.walker.object.visible && this.lend(horse.residentId!)) this.setOff(pen, horse, new Mount(this.scene, seated.walker, look, horse.walker.x, horse.walker.y, true, null, who), seated);
      else seated.release(at);
      // Desde aquí las hojas son del caballo montado.
      drop3d(this.scene, object, sheets);
    });
  }

  /** Paseos de visitantes en marcha (para pruebas). */
  visitorRidesNow(): number {
    return this.rides.length;
  }

  /** Cómo se ve cada visitante montado ahora: su dibujo o por capas (para pruebas). */
  visitorRideLooks(): ReturnType<Mount['debugLook']>[] {
    return this.rides.map((r) => r.mount.debugLook());
  }

  /** Charco del recinto, en el hueco libre más céntrico. */
  private addPuddle(penId: MudPenId, space: PenSpace, props: readonly PropInfo[]): void {
    const water = getArt()?.props[puddleArt(penId, false)];
    const hole = props.find((p) => p.prop in HOLES && rectContains(space.inner, p));
    const pool = hole && parkPiece(this.scene, 'charco', hole.x, hole.y, true);
    if (hole && pool) {
      const flat = (image: Phaser.GameObjects.Image, size: number): Phaser.GameObjects.Image => image.setScale(image.scaleX * size).setDepth(FLAT_DEPTH + 0.5);
      const size = HOLES[hole.prop]!;
      const mud = size === null ? null : parkPiece(this.scene, 'barrizal', hole.x, hole.y, true);
      const puddle: Puddle = { penId, x: hole.x, y: hole.y, rx: 18, ry: 13, gfx: null, sprite: null, pool: { water: flat(pool, HOLE_WATER), mud: mud && flat(mud, size!) } };
      this.puddles.push(puddle);
      this.drawPuddle(puddle);
      return;
    }
    if (water && this.scene.textures.exists(propKey(puddleArt(penId, false)))) {
      // La charca del pack ocupa su dibujo entero (orilla incluida); se pisa el agua de dentro.
      const at = puddleSpot(space, water.width / 2, water.height / 2);
      if (at) {
        const sprite = layFlat(this.scene.add.sprite(at.x, at.y, propKey(puddleArt(penId, false)))).setDepth(PUDDLE_DEPTH);
        this.puddles.push({ penId, ...at, rx: water.width * PUDDLE_WATER, ry: water.height * PUDDLE_WATER, gfx: null, sprite });
        this.drawPuddle(this.puddles[this.puddles.length - 1]!);
        return;
      }
    }
    const rx = Math.max(14, Math.min(32, space.inner.width * 0.16));
    const ry = rx * 0.45;
    const at = puddleSpot(space, rx, ry);
    if (!at) return;
    const gfx = layFlat(this.scene.add.graphics()).setDepth(PUDDLE_DEPTH);
    this.puddles.push({ penId, ...at, rx, ry, gfx, sprite: null });
    this.drawPuddle(this.puddles[this.puddles.length - 1]!);
  }

  private drawPuddle(puddle: Puddle): void {
    const muddy = this.care.muddy.includes(puddle.penId);
    if (puddle.pool) {
      puddle.pool.water.setVisible(!muddy);
      puddle.pool.mud?.setVisible(muddy);
      return;
    }
    if (puddle.sprite) {
      const name = puddleArt(puddle.penId, muddy);
      if (puddle.sprite.texture.key === propKey(name) && puddle.sprite.anims.isPlaying) return;
      // Agua o barro: la misma charca, y sigue moviéndose desde el mismo fotograma.
      const frame = puddle.sprite.anims.currentFrame?.index ?? 1;
      puddle.sprite.setTexture(propKey(name));
      if (this.scene.anims.exists(propAnimKey(name))) puddle.sprite.play({ key: propAnimKey(name), startFrame: frame - 1 });
      return;
    }
    const colors = muddy ? MUD : WATER;
    const { x, y, rx, ry } = puddle;
    const gfx = puddle.gfx!;
    gfx.clear();
    // A píxeles, fila a fila, como el resto del arte: borde oscuro, relleno y un brillo.
    const spans = (cx: number, cy: number, ax: number, ay: number, color: number, alpha = 1): void => {
      gfx.fillStyle(color, alpha);
      const rows = Math.round(ay);
      for (let j = -rows; j <= rows; j++) {
        const half = Math.round(ax * Math.sqrt(Math.max(0, 1 - (j / (rows + 0.5)) ** 2)));
        if (half > 0) gfx.fillRect(Math.round(cx) - half, Math.round(cy) + j, half * 2, 1);
      }
    };
    spans(x, y, rx + 1, ry + 1, colors.edge);
    spans(x, y, rx, ry, colors.fill);
    spans(x - rx * 0.35, y - ry * 0.35, rx * 0.3, ry * 0.2, colors.shine, 0.9);
    spans(x + rx * 0.3, y + ry * 0.3, rx * 0.12, 0.5, colors.shine, 0.7);
  }

  /** Repinta charcos, manchas y caritas de enfermo con el estado nuevo. */
  setCare(care: CareState): void {
    this.care = care;
    for (const pen of this.pens) for (const w of this.members(pen)) if (w.residentId) {
      setSick3d(w.walker.object, isSick(care, w.residentId));
      setDirty3d(w.walker.object, isDirty(care, w.residentId));
    }
    for (const puddle of this.puddles) this.drawPuddle(puddle);
    for (const [id, mark] of this.mudMarks) {
      if (isDirty(care, id)) continue;
      mark.destroy();
      this.mudMarks.delete(id);
    }
    for (const id of care.dirty) {
      const w = this.find(id);
      if (w && !this.mudMarks.has(id)) this.mudMarks.set(id, this.drawMudMarks(w));
    }
    for (const [id, icon] of this.sickIcons) {
      if (isSick(care, id)) continue;
      this.scene.tweens.killTweensOf(icon);
      icon.destroy();
      this.sickIcons.delete(id);
    }
    for (const id of care.sick) {
      const ill = this.find(id);
      if (ill && !this.sickIcons.has(id)) {
        const icon = standUp(cosa(this.scene, 'malita', 0, 0, SICK_SIZE, { res: WORLD_RES }), ill.walker.object).setOrigin(0.5, 1).setDepth(UI_DEPTH - 1);
        this.scene.tweens.add({ targets: icon, scale: icon.scale * 1.15, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
        this.sickIcons.set(id, icon);
      }
    }
    this.followCare();
  }

  /** Manchas marrones a píxeles, siempre las mismas para cada animal, dentro de su cuerpo. */
  private drawMudMarks(w: Wanderer): Phaser.GameObjects.Graphics {
    const gfx = standUp(this.scene.add.graphics());
    let seed = [...(w.residentId ?? 'x')].reduce((s, c) => s + c.charCodeAt(0), 0);
    const rand = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    const object = w.walker.object;
    const dw = object.width;
    const dh = object.height;
    // Centro del cuerpo respecto al punto del animal (los sprites apoyan los pies; el emoji va centrado).
    const cy = (0.5 - object.originY) * dh;
    const count = 5 + Math.floor(rand() * 2);
    const big = Math.max(1, Math.round(dw / 16));
    for (let i = 0; i < count; i++) {
      const x = Math.round((rand() - 0.5) * dw * 0.45);
      const y = Math.round(cy + (rand() - 0.5) * dh * 0.35);
      const s = big + Math.round(rand());
      gfx.fillStyle(i % 2 === 0 ? MUD.fill : MUD.edge, 0.95);
      gfx.fillRect(x - s, y - Math.ceil(s / 2), s * 2, s);
      gfx.fillRect(x - Math.ceil(s / 2), y - s, s, s * 2);
    }
    return gfx;
  }

  /** Manchas y caritas van con su animal. */
  private followCare(): void {
    for (const [id, mark] of this.mudMarks) {
      const w = this.find(id);
      if (!w) continue;
      const object = w.walker.object;
      // Sin dibujarlas mientras el animal aparece (crece desde 0), se ve en fantasma, se está rebozando o ya lleva el barro en su dibujo 3D.
      // Son manchas a píxeles, hechas para el dibujo de siempre: con lo nuevo no salen (el barro viene en su hoja, que se vuelve a pedir si falla).
      const shown = !onlyNew() && object.visible && object.alpha > 0.5 && object.scaleX > 0.9 && !isWallowing3d(object) && !showsMud(frame3d(object));
      mark.setPosition(Math.round(w.walker.x), Math.round(w.walker.y)).setDepth(object.depth + 0.01).setVisible(shown).setScale(object.flipX ? -1 : 1, 1);
    }
    for (const [id, icon] of this.sickIcons) {
      const at = this.anchorOf(id);
      // El caballo malito que alguien monta no está en el establo: su aviso, tampoco.
      icon.setVisible(!this.find(id)?.lent);
      if (at) icon.setPosition(at.x, at.y);
    }
  }

  /**
   * Quién ha pisado el barro: cada segundo, cada animal dentro de un charco de barro tiene su probabilidad de
   * ensuciarse; quien se revuelca, se ensucia seguro. Devuelve a quiénes hay que ensuciar; los aplica quien llama.
   */
  puddleSteps(delta: number, rng: () => number = Math.random): { penId: MudPenId; residentId: string }[] {
    this.soilClock += Math.max(0, delta);
    const steps: { penId: MudPenId; residentId: string }[] = this.rolling.splice(0);
    while (this.soilClock >= SOIL_EVERY) {
      this.soilClock -= SOIL_EVERY;
      for (const puddle of this.puddles) {
        if (!this.care.muddy.includes(puddle.penId)) continue;
        const pen = this.pen(puddle.penId);
        if (!pen.shown) continue;
        for (const w of pen.animals) {
          const id = w.residentId;
          // Quien va a revolcarse se ensucia al empezar: si se manchara por el camino, ya no iría.
          if (!id || w.wallow === 'going' || isDirty(this.care, id) || isSick(this.care, id) || steps.some((s) => s.residentId === id)) continue;
          if (insidePuddle({ x: w.walker.x, y: w.walker.y }, puddle) && rng() < SOIL_CHANCE) steps.push({ penId: puddle.penId, residentId: id });
        }
      }
    }
    return steps;
  }

  /** El charco de un recinto (para pruebas y para llevar a un animal hasta él). */
  puddleOf(penId: PenId): { x: number; y: number; rx: number; ry: number; muddy: boolean } | null {
    const p = this.puddles.find((q) => q.penId === penId);
    return p ? { x: p.x, y: p.y, rx: p.rx, ry: p.ry, muddy: this.care.muddy.includes(p.penId) } : null;
  }

  /** ¿Se ven las manchas o la carita de enfermo de un animal? (para pruebas) */
  careMarks(residentId: string): { mud: boolean; sick: boolean } {
    return { mud: this.mudMarks.has(residentId), sick: this.sickIcons.has(residentId) };
  }

  private members(pen: Pen): Wanderer[] {
    return pen.companion ? [...pen.animals, pen.companion] : pen.animals;
  }

  /**
   * Sed: de vez en cuando va a la orilla y bebe, o a un árbol alto y come de sus ramas (`browses`). Cierto mientras está en ello (no se mueve de allí). Solo con sus dibujos
   * en 3D, y nunca malito.
   */
  private drink(pen: Pen, w: Wanderer, all: Wanderer[], delta: number): boolean {
    const object = w.walker.object;
    const drinks = w.species && species3d(w.species)?.drinks;
    if (!drinks || !frame3d(object)) return false;
    const leave = (soon = false): void => {
      if (w.browsing) w.hunger = soon ? THIRST_RETRY : nextHunger(w.species);
      else w.thirst = soon ? THIRST_RETRY : nextThirst(w.species);
      w.shore = null;
      w.sipping = false;
      w.browsing = false;
      w.roam = { ...w.roam, radius: w.radius };
      setShore3d(object, null);
    };
    // Malito no bebe, y sucio tampoco: no hay dibujos de beber con barro.
    const sick = w.residentId !== null && (isSick(this.care, w.residentId) || isDirty(this.care, w.residentId));
    if (w.shore) {
      if (sick) leave();
      else if (w.sipping) {
        if (isDrinking3d(object)) {
          if (w.browsing) this.leaves(w);
          return true;
        }
        leave();
      } else if (w.roam.target === null) {
        const { at, side } = w.shore;
        if (w.roam.pos.x !== at.x || w.roam.pos.y !== at.y) leave(true);
        else {
          w.sipping = true;
          // Los demás pasan más lejos, para no empujarlo.
          w.roam = { ...w.roam, radius: drinks.room };
          if (w.browsing) setBranch3d(object, side);
          else setShore3d(object, side);
          return true;
        }
      }
      return false;
    }
    w.thirst -= delta;
    w.hunger -= delta;
    if (sick || w.roam.target !== null || isBusy3d(object)) return false;
    if (w.thirst > 0) {
      if (w.hunger <= 0) this.toBranch(pen, w, all);
      return false;
    }
    const taken = all.filter((o) => o !== w).flatMap((o) => [o.roam.pos, ...(o.roam.target ? [o.roam.target] : []), ...(o.shore ? [{ ...o.shore.at, gap: w.radius + this.roomOf(o) }] : [])]);
    w.shore = waterEdge(pen.space, this.waters, w.roam.pos, taken, drinks.reach);
    if (w.shore) w.roam = { ...w.roam, target: { ...w.shore.at }, rest: 0 };
    else w.thirst = THIRST_RETRY;
    return false;
  }

  /** Va a comer de la rama más cercana que esté libre. En el tutorial, no. */
  private toBranch(pen: Pen, w: Wanderer, all: readonly Wanderer[]): void {
    const browses = w.species && species3d(w.species)?.browses;
    w.hunger = THIRST_RETRY;
    if (!browses || !w.species || pen.branches.length === 0 || isTutorial(this.scene) || !canBrowse3d(w.species, w.look)) return;
    const others = all.filter((o) => o !== w);
    const eating = others.flatMap((o) => (o.browsing && o.shore ? [o.shore.at] : []));
    const spot = branchSpot(pen.space, pen.branches, w.roam.pos, eating, others.map((o) => o.roam.pos), browses.reach);
    if (!spot) return;
    w.shore = spot;
    w.browsing = true;
    w.roam = { ...w.roam, target: { ...spot.at }, rest: 0 };
  }

  /** Al agarrar la rama se sueltan unas hojitas. */
  private leaves(w: Wanderer): void {
    const { object } = w.walker;
    const pulls = frame3d(object) === 'alto1';
    if (pulls === (object.getData('tira') === true)) return;
    object.setData('tira', pulls);
    if (!pulls || !w.shore || wantsStill()) return;
    const ahead = w.shore.side === 'right' ? 1 : -1;
    for (let i = 0; i < 3; i++) {
      const leaf = parkPiece(this.scene, 'hojita', w.walker.x + ahead * (18 + i * 4), w.walker.y);
      if (!leaf) return;
      standUp(leaf, w.walker.y).setY(w.walker.y - 58).setDepth(object.depth + 1);
      this.scene.tweens.add({ targets: leaf, y: w.walker.y - 2, x: leaf.x + (i - 1) * 7, angle: 200 * (i - 1), delay: i * 130, duration: 1300, ease: 'Sine.easeIn', onComplete: () => leaf.destroy() });
    }
  }

  /**
   * El charco: de vez en cuando, uno limpio va al centro y se revuelca, si está de barro, o juega, si es de agua y a los suyos les gusta (`water`).
   * Cierto mientras está en ello (no se mueve de allí). Solo con sus dibujos en 3D y sin nadie más dentro.
   */
  private rollInMud(pen: Pen, w: Wanderer, all: Wanderer[], delta: number): boolean {
    const object = w.walker.object;
    const wallows = w.species && species3d(w.species)?.wallows;
    const id = w.residentId;
    if (!wallows || id === null || !isMudPen(pen.id) || !frame3d(object)) return false;
    const leave = (itch: number): void => {
      w.wallow = 'no';
      w.itch = itch;
      w.roam = { ...w.roam, radius: w.radius };
      setWallow3d(object, false);
    };
    if (w.wallow === 'in') {
      if (isWallowing3d(object)) return true;
      leave(nextItch(w.species, w.look));
      return false;
    }
    const puddle = this.puddles.find((p) => p.penId === pen.id);
    const spot = puddle && { x: puddle.x, y: puddle.y + (wallows.low ?? 0) };
    const muddy = puddle !== undefined && this.care.muddy.includes(puddle.penId);
    const may = puddle !== undefined && spot !== undefined && (muddy || wallows.water !== undefined) && !isDirty(this.care, id) && !isSick(this.care, id);
    if (w.wallow === 'going') {
      if (!may) leave(nextItch(w.species, w.look));
      else if (w.roam.target === null) {
        if (w.roam.pos.x !== spot.x || w.roam.pos.y !== spot.y) leave(THIRST_RETRY);
        else {
          w.wallow = 'in';
          pen.wallowRest = WALLOW_GAP;
          // Los demás lo rodean.
          w.roam = { ...w.roam, radius: wallows.room };
          setWallow3d(object, muddy || 'water');
          if (muddy) this.rolling.push({ penId: puddle.penId, residentId: id });
          return true;
        }
      }
      return false;
    }
    if (!may) return false;
    w.itch -= delta;
    if (w.itch > 0 || pen.wallowRest > 0 || w.roam.target !== null || w.shore || isBusy3d(object)) return false;
    const taken = all.some((o) => o !== w && (o.wallow !== 'no' || Math.hypot(o.roam.pos.x - puddle.x, o.roam.pos.y - puddle.y) < wallows.room + o.radius));
    if (taken) w.itch = THIRST_RETRY;
    else {
      w.wallow = 'going';
      w.roam = { ...w.roam, target: spot, rest: 0 };
    }
    return false;
  }

  /** El agua de su recinto si es de los que nadan y ya tiene sus dibujos en 3D; si no, null: por tierra, como siempre. */
  private poolFor(pen: Pen, w: Wanderer): Pool | null {
    return w.species && species3d(w.species)?.swims && frame3d(w.walker.object) ? pen.pool : null;
  }

  /** Lo pone ahí: nadando o andando, y por detrás de los nenúfares si toca. */
  private placeSwimmer(pool: Pool, w: Wanderer, to: Vec): void {
    w.walker.moveTo(to.x, to.y);
    const afloat = isAfloat(pool, to);
    setAfloat3d(w.walker.object, afloat);
    if (afloat && padInFront(pool, to)) w.walker.object.setDepth(BEHIND_PADS_DEPTH);
  }

  /** La orilla por la que sale: la más cercana sin nadie. */
  private landingOf(pool: Pool, w: Wanderer, all: readonly Wanderer[]): Vec {
    return (w.landing ??= landing(pool, w.roam.pos, all.filter((o) => o !== w).map((o) => o.roam.pos)));
  }

  /**
   * Sale del agua por la orilla más cercana (viene la cuidadora, o está malito). Va derecho: nadie le corta el paso, porque
   * hay quien lo espera. False si ya está fuera o no es de los que nadan.
   */
  private leaveWater(pen: Pen, w: Wanderer, all: readonly Wanderer[], delta: number, hurry: number): boolean {
    const pool = this.poolFor(pen, w);
    if (!pool || (!w.landing && isAshore(pool, w.roam.pos))) return false;
    const to = this.landingOf(pool, w, all);
    const { pos } = w.roam;
    const left = Math.hypot(to.x - pos.x, to.y - pos.y);
    const step = (ROAM_SPEED * hurry * delta) / 1000;
    const next = left <= step ? { ...to } : { x: pos.x + ((to.x - pos.x) / left) * step, y: pos.y + ((to.y - pos.y) / left) * step };
    if (left <= step) w.landing = null;
    w.roam = { ...w.roam, pos: next, target: null, rest: 1000 };
    this.placeSwimmer(pool, w, next);
    return true;
  }

  /** Los que nadan van y vienen entre el agua y la hierba. False si este no nada (o está malito y ya está fuera del agua). */
  private swim(pen: Pen, w: Wanderer, all: Wanderer[], delta: number): boolean {
    const pool = this.poolFor(pen, w);
    const swims = pool && species3d(w.species!)!.swims;
    if (!pool || !swims) return false;
    if (w.residentId !== null && isSick(this.care, w.residentId)) {
      if (w.swimming) w.roam = { ...w.roam, target: null };
      w.swimming = false;
      this.slide(w, false);
      return this.leaveWater(pen, w, all, delta, 1);
    }
    w.swimming = true;
    w.landing = null;
    if (w.roam.target === null && isBusy3d(w.walker.object)) {
      w.walker.stop();
      return true;
    }
    const others = all.filter((o) => o !== w && !o.lent);
    const { slides } = species3d(w.species!)!;
    const leads = w.look === null ? undefined : swims.follows[w.look];
    const next = stepSwimmer(w.roam, others.map((o) => o.roam), pool, delta, Math.random, {
      share: swims.share,
      speed: swims.speed[w.look ?? ''],
      walk: w.sliding && slides ? slides.speed : swims.walk[w.look ?? ''],
      atMost: swims.atMost,
      leader: others.find((o) => leads !== undefined && o.look === leads)?.roam.pos ?? null,
      extraRest: EXTRA_REST_3D,
    });
    if (next.target === null) this.slide(w, false);
    else if (w.roam.target === null && slides) this.slide(w, slidesTo(pool, next.pos, next.target, { share: slides.share[w.look ?? ''] ?? slides.usual, far: slides.far }, Math.random));
    const moved = next.pos.x !== w.roam.pos.x || next.pos.y !== w.roam.pos.y;
    w.roam = next;
    if (moved) this.placeSwimmer(pool, w, next.pos);
    else {
      w.walker.stop();
      setAfloat3d(w.walker.object, isAfloat(pool, next.pos));
    }
    return true;
  }

  private slide(w: Wanderer, on: boolean): void {
    if (w.sliding === on) return;
    w.sliding = on;
    setSliding3d(w.walker.object, on);
  }

  /** ¿Está saliendo del agua para que lo vean de cerca? La cuidadora espera a que llegue a la orilla. */
  isComing(residentId: string): boolean {
    if (this.find(residentId)?.climber) return true;
    const at = this.swimmerIn(residentId);
    return at !== null && (at.w.landing !== null || !isAshore(at.pool, at.w.roam.pos));
  }

  /** Dónde se va a encontrar la cuidadora con él: donde está o, si nada, la orilla por la que va a salir. */
  meetingPoint(residentId: string): Vec | null {
    const up = this.find(residentId)?.climber;
    if (up) return { ...up.landing };
    const at = this.swimmerIn(residentId);
    if (at && this.isComing(residentId)) return { ...this.landingOf(at.pool, at.w, this.members(at.pen)) };
    return this.positionOf(residentId);
  }

  private swimmerIn(residentId: string): { pen: Pen; w: Wanderer; pool: Pool } | null {
    const pen = this.pens.find((p) => p.animals.some((a) => a.residentId === residentId));
    const w = pen?.animals.find((a) => a.residentId === residentId);
    const pool = pen && w ? this.poolFor(pen, w) : null;
    return pen && w && pool ? { pen, w, pool } : null;
  }

  /** Su radio mientras bebe: a menos de eso no deja acercarse a nadie. */
  private roomOf(w: Wanderer): number {
    return (w.species && species3d(w.species)?.drinks?.room) || w.radius;
  }

  /** Detrás de quién va ahora por tierra (su aspecto); null si de nadie, sin sus dibujos en 3D o malito. */
  private leaderLook(w: Wanderer): string | null {
    const leads = w.species && w.look !== null ? species3d(w.species)?.follows?.[w.look] : undefined;
    return leads === undefined || !frame3d(w.walker.object) || (w.residentId !== null && isSick(this.care, w.residentId)) ? null : leads;
  }

  /**
   * Quien va siempre detrás de otro (`follows`, solo con sus dibujos en 3D): si está lejos o por delante, va a ponerse detrás; si ya está con él,
   * se queda. Malito, o si el otro no está en el recinto, va a su aire.
   */
  private following(pen: Pen, w: Wanderer, all: Wanderer[], next: Roamer): Roamer {
    const leads = this.leaderLook(w);
    if (leads === null || w.roam.target !== null) return next;
    const leader = all.find((o) => o.look === leads && !o.lent);
    if (!leader) return next;
    const settled = leader.roam.target === null && isBehind(w.roam.pos, leader.roam.pos);
    if (next.target === null) return settled ? next : { ...next, rest: Math.min(next.rest, FOLLOW_REST) };
    if (settled) return { ...next, target: null, rest: FOLLOW_REST };
    // De vez en cuando da un rodeo: si alguien le corta el paso, no se queda empujando.
    const spot = Math.random() < FOLLOW_SHARE ? behindTarget(w.roam.pos, leader.roam, all.filter((o) => o !== w && o !== leader && !o.lent).map((o) => o.roam), pen.space) : null;
    if (spot) return { ...next, target: spot };
    return keepsNear(w.roam.pos, next.target, leader.roam.pos) ? next : { ...next, target: null, rest: FOLLOW_REST };
  }

  /** En rebaño (`herd`, solo con sus dibujos en 3D): al echar a andar va detrás de las demás o, si va por su cuenta, las demás detrás. */
  private inHerd(pen: Pen, w: Wanderer, all: Wanderer[], next: Roamer): Roamer {
    const share = w.species && species3d(w.species)?.herd;
    if (!share || w.roam.target !== null || next.target === null || !frame3d(w.walker.object)) return next;
    // La que está subida a algo no cuenta: si no, las demás se quedarían al pie esperándola.
    const others = all.filter((o) => o !== w && !o.lent && !o.climber);
    if (Math.random() < share) {
      const target = herdTarget(w.roam.pos, others.map((o) => o.roam), pen.space, Math.random);
      return target ? { ...next, target } : next;
    }
    for (const o of others) {
      const free = o.roam.target === null && o.residentId !== this.held && !(o.residentId !== null && isSick(this.care, o.residentId));
      if (free) o.roam = { ...o.roam, rest: Math.min(o.roam.rest, 300 + Math.random() * HERD_DELAY) };
    }
    return next;
  }

  /** Está subido a algo: un paso más. False si está en el suelo. Mientras, para los demás está donde va a bajar, y ese sitio se lo guardan. */
  private climbing(pen: Pen, w: Wanderer, all: readonly Wanderer[], delta: number): boolean {
    const { climber } = w;
    if (!climber) return false;
    const object = w.walker.object;
    if (w.residentId !== null && (w.residentId === this.held || isSick(this.care, w.residentId))) climber.leave(true);
    const others = all.flatMap((o) => (o !== w && o.climber?.climb === climber.climb ? [o.climber] : []));
    const pose = climber.step(delta, others, isBusy3d(object));
    const { x, y } = climber.landing;
    w.roam = { ...w.roam, pos: { x, y }, target: null, rest: 1000 };
    const sway = climber.resting && climber.climb.piece === SWING_PIECE ? pen.toys?.carry(pose?.up ?? 0) : null;
    if (pose && sway) {
      // Lo lleva el asiento: ni anda ni mira hacia donde se mueve; va sentado, de frente.
      w.walker.face('down');
      object.setPosition(pose.x + sway.x, pose.y);
    } else {
      w.walker.moveTo(pose?.x ?? x, pose?.y ?? y);
      if (!pose?.moving) w.walker.stop();
    }
    setPerched3d(object, pose ? pose.up + (sway?.y ?? 0) : null, pose?.leap ?? null);
    if (pose) object.setDepth(depthForY(Math.max(pose.y, climber.climb.ledges[0]!.y)) + 0.6 - pose.back / 1000);
    else {
      w.climber = null;
      w.whim = nextWhim();
    }
    return true;
  }

  /** De vez en cuando va a subirse a algo de su jaula. Solo con sus dibujos en 3D, sano, y nunca en el tutorial. */
  private climb(pen: Pen, w: Wanderer, all: readonly Wanderer[], delta: number): boolean {
    if (pen.climbs.length === 0) return false;
    if (this.climbing(pen, w, all, delta)) return true;
    const object = w.walker.object;
    const may = pen.shown && frame3d(object) !== null && !w.shore && !(w.residentId !== null && isSick(this.care, w.residentId)) && !isTutorial(this.scene);
    if (!may) {
      w.climbTo = null;
      w.push = null;
    }
    if (!may || w.roam.target !== null) return false;
    if (w.push && pen.toys) {
      this.pushBall(pen, w, w.push, pen.toys);
      return false;
    }
    const up = all.flatMap((o) => o.climber ?? []);
    if (w.climbTo) {
      const { climb, way, goal } = w.climbTo;
      w.climbTo = null;
      w.whim = THIRST_RETRY;
      // Le han cortado el paso, o se lo han quitado mientras llegaba.
      const there = w.roam.pos.x === way.from.x && w.roam.pos.y === way.from.y;
      if (!there || up.filter((c) => c.climb === climb).length >= climb.atMost) return false;
      w.climber = new Climber(climb, way, goal, Math.random);
      return this.climbing(pen, w, all, delta);
    }
    w.whim -= delta;
    if (w.whim > 0 || isBusy3d(object)) return false;
    if (Math.random() < BALL_SHARE && !all.some((o) => o.push) && this.goPush(pen, w, 1 + Math.floor(Math.random() * 2))) return false;
    // Siempre se queda alguien en el suelo, si hay más de uno.
    const aloft = all.filter((o) => o.climber || o.climbTo).length;
    const going = all.flatMap((o) => (o.climbTo ? [o.climbTo.climb] : []));
    const free = pen.climbs.filter((c) => !going.includes(c));
    const pick = all.length > 1 && aloft >= all.length - 1 ? null : pickClimb(free, w.roam.pos, up, pen.space.obstacles, Math.random);
    if (!pick) {
      w.whim = THIRST_RETRY;
      return false;
    }
    w.climbTo = pick;
    w.roam = { ...w.roam, target: { ...pick.way.from }, rest: 0 };
    return false;
  }

  /** Va a ponerse junto a la pelota para empujarla, si hay por dónde. */
  private goPush(pen: Pen, w: Wanderer, left: number): boolean {
    const gate = tileCenter(pen.gate, TILE_SIZE);
    const doorway = { x: gate.x - TILE_SIZE * 2, y: gate.y - TILE_SIZE * 2.5, width: TILE_SIZE * 5, height: TILE_SIZE * 5 };
    const push = pen.toys?.plan(w.roam.pos, pen.space, [doorway], w.radius);
    if (!push) return false;
    w.push = { go: push, left };
    w.roam = { ...w.roam, target: { ...push.stand }, rest: 0 };
    return true;
  }

  /** Ha llegado junto a la pelota: la empuja y, si le quedan ganas, va detrás a darle otra vez. */
  private pushBall(pen: Pen, w: Wanderer, { go, left }: NonNullable<Wanderer['push']>, toys: PandaToys): void {
    if (toys.ball.rolling) {
      w.roam = { ...w.roam, rest: Math.max(w.roam.rest, 200) };
      return;
    }
    w.push = null;
    w.whim = nextWhim();
    if (!go) {
      this.goPush(pen, w, left - 1);
      return;
    }
    const { stand, dir } = go;
    // Le han cortado el paso antes de llegar.
    if (w.roam.pos.x !== stand.x || w.roam.pos.y !== stand.y) return;
    toys.ball.push(dir);
    // Acompaña el empujón: así mira hacia donde va la pelota.
    w.roam = { ...w.roam, target: { x: stand.x + dir.x * 7, y: stand.y + dir.y * 7 }, rest: 0 };
    if (left > 0) w.push = { go: null, left };
  }

  private roam(pen: Pen, w: Wanderer, all: Wanderer[], delta: number): void {
    if (this.climb(pen, w, all, delta)) return;
    if (this.swim(pen, w, all, delta)) return;
    if (this.rollInMud(pen, w, all, delta) || this.drink(pen, w, all, delta)) {
      w.walker.stop();
      return;
    }
    // A mitad de un gesto (una siesta, un salto) no se va a ningún sitio.
    if (w.roam.target === null && isBusy3d(w.walker.object)) {
      w.walker.stop();
      return;
    }
    // A quien siguen no le corta el paso el que va detrás: se aparta él. Si no, se quedaría clavado minutos entre él y los demás.
    const others = all.filter((o) => o !== w && !o.lent && !(w.look !== null && this.leaderLook(o) === w.look)).map((o) => o.roam);
    const pace = frame3d(w.walker.object) && w.species && w.look !== null ? species3d(w.species)?.walk?.[w.look] : undefined;
    const next = this.following(pen, w, all, this.inHerd(pen, w, all, stepRoamer(w.roam, others, pen.space, delta, Math.random, ROAM_SPEED * (pace ?? 1))));
    const moved = next.pos.x !== w.roam.pos.x || next.pos.y !== w.roam.pos.y;
    // Los animales en 3D descansan más al llegar: les da tiempo a hacer algún gesto.
    const arrived = w.roam.target !== null && next.target === null;
    w.roam = arrived && frame3d(w.walker.object) ? { ...next, rest: next.rest + EXTRA_REST_3D } : next;
    if (moved) w.walker.moveTo(next.pos.x, next.pos.y);
    else w.walker.stop();
  }

  /**
   * Recinto cerrado delante de cuya puerta acaba de llegar la cuidadora (para avisar de que se compra
   * en la tienda). Solo al llegar; no se repite hasta que se aparte de la puerta.
   */
  lockedDoorstep(keeperTile: Point, state: GameState): PenId | null {
    const gate = gateAtDoorstep(keeperTile, this.pens.map((pen) => ({ penId: pen.id, tile: pen.gate })));
    const id = gate?.penId ?? null;
    if (id === this.atDoorstep) return null;
    this.atDoorstep = id;
    return id && !isPenOpen(state, id) ? id : null;
  }

  /** Los recintos con el candado puesto: ni por la puerta se pasa. */
  lockedRects(state: GameState): Rect[] {
    return this.pens.filter((pen) => !isPenOpen(state, pen.id)).map((pen) => pen.rect);
  }

  /** Interior de los recintos abiertos: por ahí puede andar la cuidadora. */
  openSpaces(state: GameState): PenSpace[] {
    return this.pens.filter((pen) => isPenOpen(state, pen.id)).map((pen) => pen.space);
  }

  /** El residente de un recinto abierto más cercano a `point`, a no más de `radius` de su cuerpo. */
  residentAt(point: Vec, state: GameState, radius: number): { penId: PenId; residentId: string; footY: number } | null {
    const bodies = this.pens
      .filter((pen) => isPenOpen(state, pen.id))
      .flatMap((pen) =>
        this.members(pen).flatMap((w) => (w.residentId === null || w.lent ? [] : [{ x: w.walker.x, y: w.walker.y, radius: w.radius, tall: this.tallOf(w), up: perchedUp3d(w.walker.object), penId: pen.id, residentId: w.residentId }])),
      );
    const hit = tappedBody(bodies, point, radius, ratioOf(this.scene));
    return hit && { penId: hit.penId, residentId: hit.residentId, footY: hit.y };
  }

  /** Lo que mide si se le ve en 3D; con el dibujo de siempre, nada. */
  private tallOf(w: Wanderer): number | undefined {
    return frame3d(w.walker.object) === null || w.look === null ? undefined : HEIGHT_3D[w.look];
  }

  /** Cuánto por encima de sus pies salen la carita, los corazones y demás: `usual`, o junto a la cabeza si en 3D es más alto. */
  private topOf(w: Wanderer, usual: number): number {
    return Math.max(usual, (this.tallOf(w) ?? 0) * TOP_3D);
  }

  positionOf(residentId: string): Vec | null {
    const w = this.find(residentId);
    return w && !w.lent ? { x: w.walker.x, y: w.walker.y } : null;
  }

  /**
   * Montar a caballo (2.13.0): el animal sale del recinto (se esconde) mientras alguien lo lleva por el zoo.
   * Devuelve dónde estaba, o null si no está (o ya está prestado).
   */
  lend(residentId: string): Vec | null {
    const w = this.find(residentId);
    if (!w || w.lent || !w.walker.object.visible) return null;
    w.lent = true;
    this.scene.tweens.killTweensOf(w.walker.object);
    // Entero, aunque se lo lleven recién comprado, a medio aparecer: si no, al volver seguiría sin verse.
    w.walker.object.setVisible(false).setAlpha(1).setScale(1).setAngle(0);
    if (this.held === residentId) this.release();
    return { x: w.walker.x, y: w.walker.y };
  }

  /** Vuelve a su recinto: aparece en `from` y entra andando hasta dentro de la puerta. */
  giveBack(residentId: string, from: Vec): void {
    const pen = this.pens.find((p) => p.animals.some((a) => a.residentId === residentId));
    const w = pen?.animals.find((a) => a.residentId === residentId);
    if (!pen || !w || !w.lent) return;
    const entry = rectContains(pen.rect, from) ? this.clampInside(pen, from) : this.entryOf(pen);
    const object = w.walker.object;
    w.walker.moveTo(from.x, from.y);
    object.setVisible(true).setAlpha(1).setScale(1);
    const step = { x: from.x, y: from.y };
    w.coming = this.scene.tweens.add({
      targets: step,
      x: entry.x,
      y: entry.y,
      duration: Math.max(200, Math.hypot(entry.x - from.x, entry.y - from.y) * 20),
      onUpdate: () => w.walker.moveTo(step.x, step.y),
      onComplete: () => {
        w.walker.stop();
        w.roam = { pos: { ...entry }, target: null, rest: 800, radius: w.roam.radius };
        w.base = { ...entry };
        w.lent = false;
        w.coming = null;
      },
    });
  }

  /**
   * Sin caballos libres, deja libre el más cercano a `to` de los que vuelven solos al recinto o pasean a un visitante
   * (que se baja). Null si no hay: el que lleva la cuidadora no cuenta, ni los que no pasan `may` (malitos).
   */
  callHorse(penId: PenId, to: Vec, may: (residentId: string) => boolean): string | null {
    const pen = this.pens.find((p) => p.id === penId);
    if (!pen || !pen.shown) return null;
    const ridden = this.rides.filter((r) => r.pen === pen);
    const at = (w: Wanderer): Vec => ridden.find((r) => r.horse === w)?.mount ?? w.walker;
    const far = (w: Wanderer): number => Math.hypot(at(w).x - to.x, at(w).y - to.y);
    const w = pen.animals
      .filter((a) => a.species === 'caballo' && a.residentId !== null && may(a.residentId) && (a.coming !== null || ridden.some((r) => r.horse === a)))
      .sort((a, b) => far(a) - far(b))[0];
    if (!w) return null;
    const ride = ridden.find((r) => r.horse === w);
    if (ride) this.endRide(ride);
    w.coming?.remove();
    w.coming = null;
    w.lent = false;
    return w.residentId;
  }

  /** Los caballos que están en su recinto (sin el prestado), para elegir el más cercano. */
  horsesIn(penId: PenId): { id: string; pos: Vec }[] {
    const pen = this.pens.find((p) => p.id === penId);
    if (!pen || !pen.shown) return [];
    return pen.animals
      .filter((w) => !w.lent && w.species === 'caballo' && w.residentId !== null)
      .map((w) => ({ id: w.residentId!, pos: { x: w.walker.x, y: w.walker.y } }));
  }

  /** Dentro del recinto, junto a su puerta. */
  private entryOf(pen: Pen): Vec {
    const inner = pen.space.inner;
    return {
      x: Phaser.Math.Clamp((pen.gate.x + 1) * TILE_SIZE, inner.x + 8, inner.x + inner.width - 8),
      y: Phaser.Math.Clamp((pen.gate.y + 0.5) * TILE_SIZE, inner.y + 8, inner.y + inner.height - 8),
    };
  }

  private clampInside(pen: Pen, at: Vec): Vec {
    const inner = pen.space.inner;
    return { x: Phaser.Math.Clamp(at.x, inner.x + 8, inner.x + inner.width - 8), y: Phaser.Math.Clamp(at.y, inner.y + 8, inner.y + inner.height - 8) };
  }

  /** Punto sobre la cabeza del animal, donde irán los iconos de estado (hambre, enfermo). */
  anchorOf(residentId: string): Vec | null {
    const w = this.find(residentId);
    return w ? { x: w.walker.x, y: w.walker.y - perchedUp3d(w.walker.object) - this.topOf(w, 16 + (w.radius - BODY_RADIUS) * 2) } : null;
  }

  /** Prueba: el dibujo 3D que se ve de este animal, o null si va con el de siempre (para pruebas). */
  lion3d(residentId: string): string | null {
    const w = this.find(residentId);
    return w ? frame3d(w.walker.object) : null;
  }

  hold(residentId: string): void {
    this.release();
    this.held = residentId;
    const w = this.find(residentId);
    if (!w) return;
    setCalled3d(w.walker.object, true);
    // Subido a algo: ya sabe por dónde baja, y la cuidadora va allí.
    w.climber?.leave(true);
    w.climbTo = null;
    w.push = null;
  }

  release(): void {
    const w = this.held === null ? null : this.find(this.held);
    if (w) {
      setCalled3d(w.walker.object, false);
      w.landing = null;
    }
    this.held = null;
  }

  contains(penId: PenId, point: Vec): boolean {
    return rectContains(this.pen(penId).rect, point);
  }

  /** El recinto en el que cae el punto (null si en ninguno). */
  penAt(point: Vec): PenId | null {
    return this.pens.find((pen) => rectContains(pen.rect, point))?.id ?? null;
  }

  /** Interior de los recintos abiertos donde entran visitantes. */
  visitorSpaces(state: GameState): PenSpace[] {
    return this.pens.filter((pen) => pen.petting && isPenOpen(state, pen.id)).map((pen) => pen.space);
  }

  /** Las granjas de contacto abiertas: su zona y dónde están sus animales. */
  pettings(state: GameState): Petting[] {
    return this.pens
      .filter((p) => p.petting && isPenOpen(state, p.id))
      .map((pen) => ({ penId: pen.id, area: pen.rect, spots: () => pen.animals.filter((w) => !w.lent).map((w) => ({ x: w.walker.x, y: w.walker.y })) }));
  }

  /** Dónde está cada animal de los que se ven. */
  beasts(): Vec[] {
    return this.pens.filter((p) => p.shown).flatMap((p) => p.animals.filter((w) => !w.lent).map((w) => ({ x: w.walker.x, y: w.walker.y })));
  }

  rectOf(penId: PenId): Rect {
    return this.pen(penId).rect;
  }

  /** Zona de cada recinto, abierto o no. */
  rects(): { id: PenId; rect: Rect }[] {
    return this.pens.map((pen) => ({ id: pen.id, rect: pen.rect }));
  }

  /**
   * Granja de contacto. Cada animal, por orden: se aparta de quien pasa andando; sigue un rato a la
   * cuidadora cuando entra; el más cercano a un visitante parado se le acerca. Y cuando un visitante
   * parado y un animal están juntos, salen corazones.
   */
  private pet(pen: Pen, time: number, delta: number, people: People, art: boolean): void {
    const keeperInside = rectContains(pen.rect, people.keeper);
    if (keeperInside && !pen.keeperInside) pen.followLeft = FOLLOW_MS;
    pen.keeperInside = keeperInside;
    if (keeperInside) pen.followLeft = Math.max(0, pen.followLeft - delta);
    const standing = people.standing.filter((p) => rectContains(pen.rect, p));

    for (const w of art ? pen.animals : []) {
      if (w.residentId === this.held || w.residentId === this.stop.id || w.lent || w.climber) continue;
      const pos = w.roam.pos;
      const passer = nearestWithin(people.walking, pos, FLEE_RADIUS);
      // undefined: pasea a su aire. null: se queda donde está.
      let target: Vec | null | undefined;
      if (passer) target = fleeTarget(pos, passer, pen.space) ?? undefined;
      else if (keeperInside && pen.followLeft > 0) target = followTarget(pos, people.keeper, pen.space, 22);
      else {
        const visitor = nearestWithin(standing, pos, CURIOUS_RADIUS);
        if (visitor && this.closest(pen, visitor) === w) target = followTarget(pos, visitor, pen.space, 14);
      }
      if (target === undefined) continue;
      w.roam = target ? { ...w.roam, target, rest: 0 } : { ...w.roam, target: null, rest: 300 };
    }

    for (const visitor of standing) {
      const w = this.closest(pen, visitor);
      if (!w || Math.hypot(w.walker.x - visitor.x, w.walker.y - visitor.y) > HEART_RADIUS) continue;
      if (time - w.heartAt < HEART_EVERY) continue;
      w.heartAt = time;
      this.heartsShown++;
      setPetted3d(w.walker.object);
      this.hearts({ x: w.walker.x, y: w.walker.y }, this.topOf(w, HEARTS_UP));
      this.hearts(visitor);
    }
  }

  /** La más cercana a la que se puede acariciar: subida a algo no se llega a ella. */
  private closest(pen: Pen, point: Vec): Wanderer | null {
    let best: Wanderer | null = null;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const w of pen.animals) {
      if (w.lent || w.climber) continue;
      const d = Math.hypot(w.walker.x - point.x, w.walker.y - point.y);
      if (d < bestDistance) {
        best = w;
        bestDistance = d;
      }
    }
    return best;
  }

  /** Corazones que suben, como en la reacción especial de la ventana de dar de comer. */
  private hearts(at: Vec, up = HEARTS_UP): void {
    [HEARTS[0], HEARTS[1], HEARTS[0]].forEach((shape, i) => {
      const heart = this.sparkle(shape, at.y).setPosition(at.x + (i - 1) * 6, at.y - up);
      this.scene.tweens.add({ targets: heart, y: heart.y - 16, alpha: 0, delay: i * 120, duration: 900, onComplete: () => heart.setVisible(false) });
    });
  }

  private find(residentId: string): Wanderer | null {
    for (const pen of this.pens) {
      const w = this.members(pen).find((a) => a.residentId === residentId);
      if (w) return w;
    }
    return null;
  }

  lockedPenAt(point: Vec, state: GameState): PenId | null {
    const pen = this.pens.find((p) => !isPenOpen(state, p.id) && rectContains(p.rect, point));
    return pen?.id ?? null;
  }

  /** Nº de animales que hay en el mundo en cada recinto (para pruebas). */
  animalsIn(id: PenId): number {
    return this.pen(id).animals.length;
  }

  /** Anima los recintos recién comprados y añade los animales extra (se llama al volver de la tienda). */
  syncUnlocks(state: GameState): void {
    for (const pen of this.pens) {
      if (!isPenOpen(state, pen.id)) continue;
      if (!pen.shown) {
        pen.shown = true;
        for (const w of pen.animals) setFresh3d(w.walker.object);
        this.playUnlock(pen);
      }
      while (pen.animals.length < penCount(state, pen.id)) this.addAnimal(pen);
    }
  }

  /** Reacciona solo el animal que ha comido: los demás del recinto siguen a lo suyo. */
  celebrate(residentId: string, reaction: Reaction): void {
    for (const w of [this.find(residentId)].filter((a) => a !== null)) {
      const object = w.walker.object;
      const emoji = this.sparkle(REACTION_COSA[reaction], w.walker.y).setPosition(w.walker.x, w.walker.y - this.topOf(w, 16));
      this.scene.tweens.add({ targets: emoji, y: emoji.y - 10, alpha: 0, duration: 1200, onComplete: () => emoji.setVisible(false) });
      if (reaction === 'rechaza') {
        this.scene.tweens.add({ targets: object, angle: 12, duration: 70, yoyo: true, repeat: 3, onComplete: () => object.setAngle(0) });
      } else {
        this.scene.tweens.add({ targets: object, scaleY: 0.8, duration: 110, yoyo: true, repeat: reaction === 'especial' ? 3 : 1 });
      }
    }
  }

  /** Nuevo animal en la puerta del recinto, con el mismo efecto que al desbloquear. */
  private addAnimal(pen: Pen): void {
    const entry = this.entryOf(pen);
    const resident = PENS[pen.id].residents[pen.animals.length];
    if (!resident) return;
    const w = wanderer(createAnimal(this.scene, resident.species, entry.x, entry.y, resident.look, look3d({ resident })), resident.id, resident.species, radiusOf(resident.species), look3d({ resident }), 800);
    pen.animals.push(w);
    setFresh3d(w.walker.object);
    w.walker.object.setScale(0);
    this.scene.tweens.add({ targets: w.walker.object, scale: 1, duration: 600, delay: 300, ease: 'Back.easeOut' });
    this.burst(entry);
  }

  /** Los animales que se ven en los recintos abiertos (los carteles no los tapan). */
  bodies(): Phaser.GameObjects.Image[] {
    return this.pens.filter((p) => p.shown).flatMap((p) => p.animals.map((w) => w.walker.object as Phaser.GameObjects.Image));
  }

  /** Píldora gris con candado (y moneda y precio). Se pinta a tamaño de pantalla y se escala 1/zoom: nítida. */
  private buildLock(x: number, y: number, price: number | undefined): Phaser.GameObjects.Container {
    const z = this.zoom;
    const w = (price === undefined ? LOCK_W_BARE : LOCK_W) * z;
    const pill = addPillButton(this.scene, x, y, w, LOCK_H * z, { color: 'gray', icon: 'lock', coin: price === undefined ? undefined : String(price) });
    return placeSign(standUp(pill).setScale(1 / z));
  }

  /** El zoom de la cámara ha cambiado: se rehacen los candados para que sigan nítidos. */
  setZoom(zoom: number): void {
    if (zoom === this.zoom) return;
    this.zoom = zoom;
    for (const pen of this.pens) {
      const old = pen.lock;
      pen.lock = this.buildLock(pen.lockAt.x, pen.lockAt.y, pen.lockPrice).setVisible(!pen.shown);
      this.scene.tweens.killTweensOf(old);
      old.destroy();
    }
  }

  private playUnlock(pen: Pen): void {
    this.scene.tweens.add({
      targets: pen.lock,
      scale: pen.lock.scale * 1.8,
      alpha: 0,
      duration: 400,
      onComplete: () => pen.lock.setVisible(false),
    });
    const first = pen.animals[0]!;
    first.walker.object.setAlpha(1).setScale(0);
    pen.companion?.walker.object.setAlpha(1);
    this.scene.tweens.add({ targets: first.walker.object, scale: 1, duration: 600, delay: 300, ease: 'Back.easeOut' });
    this.burst({ x: first.walker.x, y: first.walker.y });
  }

  private burst(at: Vec): void {
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const sparkle = this.sparkle('brillo', at.y).setPosition(at.x, at.y);
      this.scene.tweens.add({
        targets: sparkle,
        x: at.x + Math.cos(angle) * 30,
        y: at.y + Math.sin(angle) * 30,
        alpha: 0,
        delay: 300,
        duration: 700,
        onComplete: () => sparkle.setVisible(false),
      });
    }
  }

  /** `foot`: dónde pisa su dueño (con la vista tumbada, lo que sube se mide desde ahí). */
  private sparkle(name: CosaName, foot: number): Cosa {
    return standUp(this.sparkles.get(name, SPARKLE_SIZE), foot);
  }

  private pen(id: PenId): Pen {
    const pen = this.pens.find((p) => p.id === id);
    if (!pen) throw new Error(`Recinto desconocido: ${id}`);
    return pen;
  }
}
