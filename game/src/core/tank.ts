/**
 * La pecera de los delfines (2.13.0, spec 2026-12-19): lógica pura, sin Phaser. La escena (`TankScene`) solo
 * dibuja este estado y traduce los eventos (monedas, sonidos, estadísticas).
 *
 * Coordenadas en px de la pecera: (0,0) arriba a la izquierda; el agua empieza en `surfaceY`.
 */

export type Toy = 'pescado' | 'pelota' | 'aro';
export const TOYS: readonly Toy[] = ['pescado', 'pelota', 'aro'];

/** `sube`: va a saltar y nada hacia la superficie (retoque del 2026-12-22: antes aparecía arriba de golpe). */
export type DolphinState = 'nada' | 'va' | 'sube' | 'salta' | 'come' | 'empuja';

export interface Dolphin {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  state: DolphinState;
  target: Toy | null;
  /** Lo que le queda (ms) al salto, al bocado o al empujón. */
  timer?: number;
  /** Dónde empezó el salto y hasta dónde cae a lo ancho (para dibujar el arco). */
  from?: { x: number; y: number };
  toX?: number;
  /** Rato (ms) que lleva sin poder acercarse a lo que va porque otro le tapa el paso. */
  stuck?: number;
  /** Punto al que se acerca porque lo llamó el dedo. */
  goal?: { x: number; y: number } | null;
}

export interface TankToy {
  toy: Toy;
  x: number;
  y: number;
  /** Ya lo tiene un delfín y está volando (pelota) o esperando el salto (aro). */
  busy?: boolean;
  vy?: number;
}

export interface TankState {
  width: number;
  height: number;
  surfaceY: number;
  dolphins: Dolphin[];
  toys: TankToy[];
  /** Lo que mide un delfín dibujado (px): de ancho y el alto mínimo que queda entre dos que nadan a la par. */
  dolphinW: number;
  minGapY: number;
}

export type TankEvent =
  | { kind: 'come'; dolphinId: string }
  | { kind: 'pelota'; dolphinId: string }
  | { kind: 'aro'; dolphinId: string }
  | { kind: 'salta'; dolphinId: string };

/** Velocidades en px por segundo. */
const SWIM = 60;
const RUSH = 200;
/** Cuánto duran (ms) el salto, el bocado y el empujón. */
export const JUMP_MS = 1100;
/** Lo que avanza al saltar, la profundidad (bajo la superficie) desde la que salta y lo deprisa que sube a ella. */
const JUMP_X = 70;
const JUMP_DEPTH = 30;
const RISE = 130;
export const EAT_MS = 700;
export const PUSH_MS = 1300;
/** A esta distancia (px) el delfín alcanza el juguete. */
const REACH = 16;
/** Probabilidad de saltar solo, por segundo, de cada delfín que nada (con el azar por debajo). */
const JUMP_CHANCE = 0.05;
/** Paso más largo que se simula: al volver de segundo plano no se salta nada ni se escapa nadie. */
const MAX_STEP = 100;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Márgenes del agua: los delfines no rozan los bordes. */
function waterBox(s: TankState) {
  const m = 24;
  return { x0: m, x1: s.width - m, y0: s.surfaceY + 20, y1: s.height - m };
}

/** Ancho del delfín dibujado respecto a su alto (hoja de 48×32) y hueco mínimo entre dos a la par (revisión de David). */
export const DOLPHIN_W_PER_H = 1.5;
export const DOLPHIN_MIN_GAP_Y = 0.6;

/**
 * `dolphinH`: el alto con que la escena dibuja los delfines (px). Sin él, el de una pecera de ese alto.
 */
export function createTank(ids: readonly string[], width: number, height: number, rand: () => number, dolphinH = clamp(height * 0.21, 44, 110)): TankState {
  const surfaceY = Math.round(height * 0.18);
  const state: TankState = { width, height, surfaceY, dolphins: [], toys: [], dolphinW: dolphinH * DOLPHIN_W_PER_H, minGapY: dolphinH * DOLPHIN_MIN_GAP_Y };
  const box = waterBox(state);
  state.dolphins = ids.map((id, i) => ({
    id,
    x: (width * (i + 1)) / (ids.length + 1),
    y: box.y0 + (box.y1 - box.y0) * (0.25 + 0.5 * rand()),
    vx: (i % 2 === 0 ? 1 : -1) * SWIM,
    vy: 0,
    state: 'nada',
    target: null,
    goal: null,
  }));
  return state;
}

const clone = (s: TankState): TankState => ({
  ...s,
  dolphins: s.dolphins.map((d) => ({ ...d, from: d.from ? { ...d.from } : undefined, goal: d.goal ? { ...d.goal } : null })),
  toys: s.toys.map((t) => ({ ...t })),
});

/** Libre: nada, o sube para saltar por gusto (si se le llama, lo deja). */
const isFree = (d: Dolphin): boolean => d.state === 'nada' || (d.state === 'sube' && d.target === null);

/** El delfín libre más cercano a un punto. */
function nearestFree(s: TankState, x: number, y: number): Dolphin | null {
  let best: Dolphin | null = null;
  let bestD = Infinity;
  for (const d of s.dolphins) {
    if (!isFree(d)) continue;
    const dist = Math.hypot(d.x - x, d.y - y);
    if (dist < bestD) {
      best = d;
      bestD = dist;
    }
  }
  return best;
}

export function nearestDolphin(state: TankState, x: number, y: number): string | null {
  let best: string | null = null;
  let bestD = Infinity;
  for (const d of state.dolphins) {
    const dist = Math.hypot(d.x - x, d.y - y);
    if (dist < bestD) {
      best = d.id;
      bestD = dist;
    }
  }
  return best;
}

/** Dónde tiene que llegar el delfín para un juguete: al aro, por debajo (salta a través de él). */
function aimFor(s: TankState, t: TankToy): { x: number; y: number } {
  return t.toy === 'aro' ? { x: t.x, y: s.surfaceY + 40 } : { x: t.x, y: t.y };
}

/** Suelta un juguete. Fuera del agua, o si ya hay otro igual, no se acepta (vuelve a la bandeja). */
export function dropToy(state: TankState, toy: Toy, x: number, y: number): { state: TankState; accepted: boolean } {
  if (state.dolphins.length === 0) return { state, accepted: false };
  if (x < 0 || x > state.width || y < state.surfaceY || y > state.height) return { state, accepted: false };
  if (state.toys.some((t) => t.toy === toy)) return { state, accepted: false };
  const s = clone(state);
  const box = waterBox(s);
  // El aro se queda flotando en la superficie; lo demás, dentro del agua (sin pegarse a los bordes).
  const placed: TankToy = toy === 'aro' ? { toy, x: clamp(x, box.x0, box.x1), y: s.surfaceY - 6 } : { toy, x: clamp(x, box.x0, box.x1), y: clamp(y, box.y0, box.y1) };
  s.toys.push(placed);
  assignToys(s);
  return { state: s, accepted: true };
}

/** Cada juguete sin delfín se lo lleva el libre más cercano. */
function assignToys(s: TankState): void {
  for (const t of s.toys) {
    if (t.busy || s.dolphins.some((d) => d.target === t.toy)) continue;
    const aim = aimFor(s, t);
    const d = nearestFree(s, aim.x, aim.y);
    if (!d) continue;
    d.state = 'va';
    d.target = t.toy;
    d.goal = null;
  }
}

/**
 * Los juguetes que salieron de la bandeja (`out`) y ya no están en el agua: vuelven a la bandeja. No depende de que
 * la escena llegara a pintarlos en el agua (revisión de David: soltado justo encima de un delfín, se lo comía en el
 * primer paso y el pescado no volvía nunca).
 */
export function toysBackToTray(out: ReadonlySet<Toy>, state: TankState): Toy[] {
  const inWater = new Set(state.toys.map((t) => t.toy));
  return TOYS.filter((t) => out.has(t) && !inWater.has(t));
}

/** Qué delfín se acercaría al tocar el agua ahí: el libre más cercano, o null si todos van a por un juguete. */
export function dolphinToCall(state: TankState, x: number, y: number): string | null {
  return nearestFree(state, x, y)?.id ?? null;
}

/** Tocar el agua: el delfín libre más cercano se acerca al dedo. */
export function callDolphin(state: TankState, x: number, y: number): TankState {
  const s = clone(state);
  const box = waterBox(s);
  const d = nearestFree(s, x, y);
  if (d) {
    d.state = 'nada';
    d.goal = { x: clamp(x, box.x0, box.x1), y: clamp(y, box.y0, box.y1) };
  }
  return s;
}

function moveToward(d: Dolphin, to: { x: number; y: number }, speed: number, dt: number): number {
  const dx = to.x - d.x;
  const dy = to.y - d.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 0) {
    const step = Math.min(dist, (speed * dt) / 1000);
    d.vx = (dx / dist) * speed;
    d.vy = (dy / dist) * speed;
    d.x += (dx / dist) * step;
    d.y += (dy / dist) * step;
  }
  return Math.hypot(to.x - d.x, to.y - d.y);
}

/** Dos delfines se tapan si quedan a menos de esto de ancho (veces su dibujo) y de `minGapY` de alto. */
const OVERLAP = 0.8;
/** Lo más deprisa (px/s) que se aparta un delfín de otro, con tiempo, para no taparse. */
const SEP_SPEED = 110;
/** Cuenta para no taparse: todos menos el que salta (va por el aire) o come (es un momento). */
const counts = (d: Dolphin) => d.state !== 'salta' && d.state !== 'come';
/** Se puede apartar: el que nada o va a por algo; el que empuja la pelota se queda en su sitio. */
const movable = (d: Dolphin) => d.state === 'nada' || d.state === 'va' || d.state === 'sube';

/**
 * Separa en vertical a dos delfines (`up` encima de `down`) `amount` px entre los dos, sin sacarlos del agua.
 * Devuelve cuánto se mueve cada uno (negativo, hacia arriba).
 */
function split(up: Dolphin, down: Dolphin, amount: number, box: { y0: number; y1: number }): [number, number] {
  const wu = movable(up) ? 1 : 0;
  const wd = movable(down) ? 1 : 0;
  if (wu + wd === 0 || amount <= 0) return [0, 0];
  let du = (-amount * wu) / (wu + wd);
  let dd = (amount * wd) / (wu + wd);
  // Si uno toca el borde, el otro se aparta lo que falta.
  if (up.y + du < box.y0) {
    const over = box.y0 - (up.y + du);
    du += over;
    if (wd) dd += over;
  }
  if (down.y + dd > box.y1) {
    const over = down.y + dd - box.y1;
    dd -= over;
    if (wu) du -= over;
  }
  return [du, dd];
}

/** Hacia dónde salta: hacia donde mira, o al revés si se sale del agua. */
function landingX(d: Dolphin, box: { x0: number; x1: number }): number {
  const ahead = d.x + (d.vx >= 0 ? JUMP_X : -JUMP_X);
  return ahead >= box.x0 && ahead <= box.x1 ? ahead : 2 * d.x - ahead;
}

/** Lo que ocupa un salto en el agua: de donde sale a donde cae (a lo ancho) y a qué altura. */
interface Lane {
  x0: number;
  x1: number;
  y: number;
}

function jumpLane(s: TankState, d: Dolphin, box: { x0: number; x1: number }): Lane {
  const from = d.from ?? { x: d.x, y: s.surfaceY + JUMP_DEPTH };
  const to = d.toX ?? landingX(d, box);
  return { x0: Math.min(from.x, to), x1: Math.max(from.x, to), y: from.y };
}

const distToLane = (d: Dolphin, lane: Lane): number => Math.max(lane.x0 - d.x, d.x - lane.x1, 0);

/** Sube para saltar y ya está arriba, esperando a tener sitio. */
const waiting = (s: TankState, d: Dolphin): boolean => d.state === 'sube' && d.y <= s.surfaceY + JUMP_DEPTH + 12;

/**
 * Nadie se mete de lado donde alguien salta o sube a saltar si no va más hondo: se queda en el borde (el que nada, se da
 * la vuelta). `was`: dónde estaba cada uno antes de este paso.
 */
function keepOut(s: TankState, was: ReadonlyMap<string, { x: number; y: number }>, box: { x0: number; x1: number }): void {
  const reach = s.dolphinW * OVERLAP;
  for (const j of s.dolphins) {
    if (j.state !== 'sube' && j.state !== 'salta') continue;
    // Dos sitios: el del propio delfín (se pasa por encima o por debajo) y, cuando salta o ya va a saltar, todo el salto.
    const zones: { lane: Lane; over: boolean }[] = [];
    if (j.state === 'sube') zones.push({ lane: { x0: j.x, x1: j.x, y: j.y }, over: true });
    if (j.state === 'salta' || waiting(s, j)) zones.push({ lane: jumpLane(s, j, box), over: false });
    for (const { lane, over } of zones) {
      for (const d of s.dolphins) {
        if (d === j || !movable(d) || distToLane(d, lane) >= reach) continue;
        // Al que va a por un juguete o a donde lo llamó el dedo no se le corta el paso por uno que aún sube.
        if (over && (d.state !== 'nada' || d.goal)) continue;
        if (d.y >= lane.y + s.minGapY || (over && d.y <= lane.y - s.minGapY + 3)) continue; // 3 px: el vaivén al nadar
        const before = was.get(d.id) ?? d;
        if (distToLane({ ...d, x: before.x }, lane) < reach) {
          // Ya estaba dentro: que no suba al sitio del salto (ni él, a por un juguete, ni el salto llegarían nunca).
          if (!over && before.y > lane.y) d.y = Math.max(d.y, Math.min(before.y, lane.y + s.minGapY));
          continue;
        }
        const inward = Math.sign(d.x - before.x);
        d.x = before.x;
        if (d.state === 'nada' && !d.goal && Math.sign(d.vx) === inward) d.vx = -d.vx;
      }
    }
  }
}

/** Con esto (ms) sin poder acercarse, se deshace el atasco. */
const STUCK_MS = 700;

/**
 * Dos que se tapan el paso (el de arriba quiere bajar y el de abajo subir) no se cruzan nunca: se cambian el juguete. Al
 * que llamó el dedo y no puede llegar se le olvida.
 */
function unstick(s: TankState, was: ReadonlyMap<string, { x: number; y: number }>, dt: number): void {
  const aimOf = (d: Dolphin): { x: number; y: number } | null => {
    const toy = d.state === 'va' || d.state === 'sube' ? s.toys.find((t) => t.toy === d.target) : undefined;
    return toy ? aimFor(s, toy) : d.state === 'nada' ? (d.goal ?? null) : null;
  };
  for (const d of s.dolphins) {
    const aim = aimOf(d);
    const from = was.get(d.id);
    const closer = aim && from ? Math.hypot(aim.x - from.x, aim.y - from.y) - Math.hypot(aim.x - d.x, aim.y - d.y) : 1;
    d.stuck = aim && closer < 0.2 && !waiting(s, d) ? (d.stuck ?? 0) + dt : 0;
    if (!aim || d.stuck < STUCK_MS) continue;
    if (d.goal) {
      d.goal = null;
      continue;
    }
    const other = s.dolphins.find((o) => {
      const to = o === d || !o.target ? null : aimOf(o);
      return to && Math.abs(o.x - d.x) < s.dolphinW * 1.2 && (o.y - d.y) * (to.y - aim.y) < 0;
    });
    if (!other) continue;
    [d.target, other.target] = [other.target, d.target];
    for (const o of [d, other]) {
      o.state = 'va';
      o.stuck = 0;
    }
  }
}

/** Ya está arriba y nadie estorba ni donde sale ni donde cae: puede saltar. */
function canLeap(s: TankState, d: Dolphin, box: { x0: number; x1: number }): boolean {
  if (d.y > s.surfaceY + JUMP_DEPTH + 1 || s.dolphins.some((o) => o.state === 'salta')) return false;
  const lane = { ...jumpLane(s, d, box), y: d.y };
  return s.dolphins.every((o) => o === d || distToLane(o, lane) >= s.dolphinW * OVERLAP || o.y >= lane.y + s.minGapY - 0.5);
}

/**
 * Nadar a la par sí, taparse no (revisión de David): entre dos delfines que se cruzan queda siempre al menos
 * `minGapY` de alto. Primero se apartan poco a poco cuando se acercan (sin tirones); si aun así se pisan (al volver
 * de un salto, por ejemplo), se separan lo justo.
 */
function separate(s: TankState, dt: number, box: { x0: number; x1: number; y0: number; y1: number }): void {
  const ds = s.dolphins.filter(counts);
  // El que salta (y el que ya está arriba esperando para saltar) hace sitio con tiempo: por donde sale y donde va a
  // caer, los demás pasan por debajo.
  const lanes = s.dolphins.filter((d) => d.state === 'salta' || waiting(s, d)).map((d) => ({ who: d, ...jumpLane(s, d, box) }));
  const pairs = (fn: (up: Dolphin, down: Dolphin) => void) => {
    for (let i = 0; i < ds.length; i++) {
      for (let j = i + 1; j < ds.length; j++) {
        const a = ds[i]!;
        const b = ds[j]!;
        if (a.y <= b.y) fn(a, b);
        else fn(b, a);
      }
    }
  };
  // Con tiempo: se acercan en horizontal y van a poca altura uno del otro.
  const soft = new Map<Dolphin, number>();
  const want = s.minGapY * 1.4;
  const near = (up: Dolphin, down: Dolphin) => {
    // Con el que sube, más de cerca: si se aparta de todos los que pasan, no llega nunca.
    const rising = up.state === 'sube' || down.state === 'sube';
    if (Math.abs(up.x - down.x) >= s.dolphinW * (rising ? 1.2 : 1.8)) return;
    if (waiting(s, up) || waiting(s, down)) return;
    const gap = down.y - up.y;
    if (gap >= want) return;
    const [du, dd] = split(up, down, want - gap, box);
    soft.set(up, (soft.get(up) ?? 0) + du);
    soft.set(down, (soft.get(down) ?? 0) + dd);
  };
  pairs(near);
  for (const lane of lanes) {
    for (const d of ds) {
      if (d === lane.who || !movable(d) || distToLane(d, lane) >= s.dolphinW * 1.8) continue;
      // Al que tiene justo encima el que espera no se le empuja contra él: ya se aparta nadando.
      if (lane.who.state === 'sube' && d.y < lane.who.y && Math.abs(d.x - lane.who.x) < s.dolphinW * OVERLAP) continue;
      const missing = lane.y + want - d.y;
      if (missing > 0) soft.set(d, (soft.get(d) ?? 0) + missing);
    }
  }
  const maxStep = (SEP_SPEED * dt) / 1000;
  for (const [d, dy] of soft) d.y += clamp(dy, -maxStep, maxStep);
  // Lo justo, si aun así se tapan.
  for (let pass = 0; pass < 4; pass++) {
    let clean = true;
    pairs((up, down) => {
      if (Math.abs(up.x - down.x) >= s.dolphinW * OVERLAP) return;
      const gap = down.y - up.y;
      if (gap >= s.minGapY) return;
      clean = false;
      const [du, dd] = split(up, down, s.minGapY - gap, box);
      up.y += du;
      down.y += dd;
    });
    // Bajo un salto, que otro no lo empuje hacia arriba.
    for (const lane of lanes) {
      if (lane.who.state !== 'salta') continue;
      const floor = lane.y + s.minGapY;
      for (const d of ds) if (movable(d) && distToLane(d, lane) < s.dolphinW * OVERLAP && d.y < floor && d.y > floor - 8) d.y = floor;
    }
    if (clean) break;
  }
}

export function stepTank(state: TankState, dtMs: number, rand: () => number): { state: TankState; events: TankEvent[] } {
  const dt = clamp(Number.isFinite(dtMs) ? dtMs : 0, 0, MAX_STEP);
  const s = clone(state);
  const events: TankEvent[] = [];
  const box = waterBox(s);
  const was = new Map(s.dolphins.map((d) => [d.id, { x: d.x, y: d.y }]));
  const jumpH = Math.max(10, s.surfaceY * 0.85);

  for (const d of s.dolphins) {
    if (d.state === 'va') {
      const toy = s.toys.find((t) => t.toy === d.target);
      if (!toy) {
        d.state = 'nada';
        d.target = null;
        continue;
      }
      const left = moveToward(d, aimFor(s, toy), RUSH, dt);
      if (left > REACH) continue;
      if (toy.toy === 'pescado') {
        s.toys = s.toys.filter((t) => t !== toy);
        d.state = 'come';
        d.timer = EAT_MS;
        events.push({ kind: 'come', dolphinId: d.id });
      } else if (toy.toy === 'pelota') {
        toy.busy = true;
        toy.vy = -Math.sqrt(2 * 900 * (toy.y - s.surfaceY + jumpH));
        d.state = 'empuja';
        d.timer = PUSH_MS;
        events.push({ kind: 'pelota', dolphinId: d.id });
      } else {
        // Bajo el aro: acaba de subir y salta cuando tiene sitio (el que subía a saltar por gusto le deja el turno).
        d.state = 'sube';
        for (const o of s.dolphins) if (o.state === 'sube' && o.target === null) o.state = 'nada';
      }
      continue;
    }
    if (d.state === 'come' || d.state === 'empuja' || d.state === 'salta') {
      d.timer = (d.timer ?? 0) - dt;
      if (d.state === 'salta' && d.from) {
        // Arco por encima de la superficie: sale del agua desde donde está, pasa por arriba y vuelve a entrar.
        const p = clamp(1 - (d.timer ?? 0) / JUMP_MS, 0, 1);
        const top = jumpH + JUMP_DEPTH;
        d.x = d.from.x + ((d.toX ?? d.from.x) - d.from.x) * p;
        d.y = d.from.y - Math.sin(p * Math.PI) * top;
        d.vy = (-Math.cos(p * Math.PI) * Math.PI * top * 1000) / JUMP_MS;
      }
      if ((d.timer ?? 0) <= 0) {
        // Al acabar, el juguete que usó vuelve a la bandeja.
        if (d.target === 'pelota' || d.target === 'aro') s.toys = s.toys.filter((t) => t.toy !== d.target);
        d.state = 'nada';
        d.target = null;
        d.timer = undefined;
        d.from = undefined;
        d.toX = undefined;
        d.vy = 0;
        d.y = clamp(d.y, box.y0, box.y1);
      }
      continue;
    }
    if (d.state === 'sube') {
      // Hacia la superficie, avanzando mientras no tenga a nadie cerca; bajo el aro, recto. Por debajo del que le tape.
      const top = s.surfaceY + JUMP_DEPTH;
      const others = s.dolphins.filter((o) => o !== d);
      if (d.target === null && d.y > top && !others.some((o) => Math.abs(o.x - d.x) < s.dolphinW * 1.8)) {
        d.x += (Math.sign(d.vx || 1) * SWIM * dt) / 1000;
        if (d.x < box.x0 || d.x > box.x1) d.vx = -d.vx;
      }
      const above = others.filter((o) => o.y < d.y && o.state !== 'salta' && Math.abs(o.x - d.x) < s.dolphinW * 1.2).map((o) => o.y + s.minGapY);
      const to = Math.min(d.y, Math.max(top, d.y - (RISE * dt) / 1000, ...above));
      d.vy = ((to - d.y) * 1000) / Math.max(1, dt);
      d.y = to;
      d.x = clamp(d.x, box.x0, box.x1);
      continue;
    }
    // Nada: hacia el dedo si lo llamaron; si no, de lado a lado con un vaivén suave.
    if (d.goal) {
      if (moveToward(d, d.goal, RUSH * 0.6, dt) < 6) d.goal = null;
    } else {
      if (d.vx === 0) d.vx = SWIM;
      d.vx = Math.sign(d.vx) * SWIM;
      d.x += (d.vx * dt) / 1000;
      d.vy = Math.sin((d.x / s.width) * Math.PI * 4) * 12;
      d.y += (d.vy * dt) / 1000;
      if (d.x < box.x0 || d.x > box.x1) d.vx = -d.vx;
    }
    d.x = clamp(d.x, box.x0, box.x1);
    d.y = clamp(d.y, box.y0, box.y1);
  }

  keepOut(s, was, box);
  separate(s, dt, box);
  unstick(s, was, dt);

  // Arriba y con sitio: salta desde donde está.
  for (const d of s.dolphins) {
    if (d.state !== 'sube' || !canLeap(s, d, box)) continue;
    d.toX = landingX(d, box);
    d.vx = d.toX >= d.x ? SWIM : -SWIM;
    d.from = { x: d.x, y: d.y };
    d.state = 'salta';
    d.timer = JUMP_MS;
    for (const t of s.toys) if (t.toy === d.target) t.busy = true;
    events.push({ kind: d.target === 'aro' ? 'aro' : 'salta', dolphinId: d.id });
  }

  // La pelota que vuela sube y cae; al caer al agua se queda flotando hasta que acaba el empujón.
  for (const t of s.toys) {
    if (t.toy !== 'pelota' || !t.busy || t.vy === undefined) continue;
    t.vy += (900 * dt) / 1000;
    t.y += (t.vy * dt) / 1000;
    if (t.y >= s.surfaceY && t.vy > 0) {
      t.y = s.surfaceY;
      t.vy = undefined;
    }
    t.y = clamp(t.y, 0, s.height);
  }

  // Saltos solos: sin juguetes, nunca dos a la vez.
  if (s.toys.length === 0 && !s.dolphins.some((d) => d.state === 'salta' || d.state === 'sube')) {
    const free = s.dolphins.filter((d) => d.state === 'nada' && !d.goal);
    for (const d of free) {
      if (rand() < (JUMP_CHANCE * dt) / 1000) {
        d.state = 'sube';
        break;
      }
    }
  }

  assignToys(s);
  for (const d of s.dolphins) {
    d.x = clamp(d.x, 0, s.width);
    d.y = clamp(d.y, 0, s.height);
  }
  return { state: s, events };
}
