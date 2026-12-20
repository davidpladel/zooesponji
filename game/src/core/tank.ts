/**
 * La pecera de los delfines (2.13.0, spec 2026-12-19): lógica pura, sin Phaser. La escena (`TankScene`) solo
 * dibuja este estado y traduce los eventos (monedas, sonidos, estadísticas).
 *
 * Coordenadas en px de la pecera: (0,0) arriba a la izquierda; el agua empieza en `surfaceY`.
 */

export type Toy = 'pescado' | 'pelota' | 'aro';
export const TOYS: readonly Toy[] = ['pescado', 'pelota', 'aro'];

export type DolphinState = 'nada' | 'va' | 'salta' | 'come' | 'empuja';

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
  /** Dónde empezó el salto (para dibujar el arco). */
  from?: { x: number; y: number };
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
const JUMP_MS = 1100;
const EAT_MS = 700;
const PUSH_MS = 1300;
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

/** El delfín libre (que nada) más cercano a un punto. */
function nearestFree(s: TankState, x: number, y: number): Dolphin | null {
  let best: Dolphin | null = null;
  let bestD = Infinity;
  for (const d of s.dolphins) {
    if (d.state !== 'nada') continue;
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
  if (d) d.goal = { x: clamp(x, box.x0, box.x1), y: clamp(y, box.y0, box.y1) };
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

/** Lo más deprisa (px/s) que se aparta un delfín de otro, con tiempo, para no taparse. */
const SEP_SPEED = 110;
/** Cuenta para no taparse: todos menos el que salta (va por el aire) o come (es un momento). */
const counts = (d: Dolphin) => d.state !== 'salta' && d.state !== 'come';
/** Se puede apartar: el que nada o va a por algo; el que empuja la pelota se queda en su sitio. */
const movable = (d: Dolphin) => d.state === 'nada' || d.state === 'va';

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

/**
 * Nadar a la par sí, taparse no (revisión de David): entre dos delfines que se cruzan queda siempre al menos
 * `minGapY` de alto. Primero se apartan poco a poco cuando se acercan (sin tirones); si aun así se pisan (al volver
 * de un salto, por ejemplo), se separan lo justo.
 */
function separate(s: TankState, dt: number, box: { y0: number; y1: number }): void {
  const ds = s.dolphins.filter(counts);
  // El que va a caer de un salto aparta antes a los de su sitio (sin esto, al caer encima, el otro daba un tirón).
  const landing: Dolphin[] = [];
  for (const d of s.dolphins) {
    if (d.state !== 'salta' || !d.from || (d.timer ?? 0) > JUMP_MS * 0.6) continue;
    const x = d.from.x + (d.vx >= 0 ? 1 : -1) * 70;
    landing.push({ id: `${d.id}-cae`, x, y: clamp(s.surfaceY + 30, box.y0, box.y1), vx: 0, vy: 0, state: 'empuja', target: null });
  }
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
    if (Math.abs(up.x - down.x) >= s.dolphinW * 1.8) return;
    const gap = down.y - up.y;
    if (gap >= want) return;
    const [du, dd] = split(up, down, want - gap, box);
    soft.set(up, (soft.get(up) ?? 0) + du);
    soft.set(down, (soft.get(down) ?? 0) + dd);
  };
  pairs(near);
  for (const g of landing) for (const d of ds) if (d.y <= g.y) near(d, g); else near(g, d);
  const maxStep = (SEP_SPEED * dt) / 1000;
  for (const [d, dy] of soft) d.y += clamp(dy, -maxStep, maxStep);
  // Lo justo, si aun así se tapan.
  for (let pass = 0; pass < 4; pass++) {
    let clean = true;
    pairs((up, down) => {
      if (Math.abs(up.x - down.x) >= s.dolphinW * 0.8) return;
      const gap = down.y - up.y;
      if (gap >= s.minGapY) return;
      clean = false;
      const [du, dd] = split(up, down, s.minGapY - gap, box);
      up.y += du;
      down.y += dd;
    });
    if (clean) break;
  }
}

export function stepTank(state: TankState, dtMs: number, rand: () => number): { state: TankState; events: TankEvent[] } {
  const dt = clamp(Number.isFinite(dtMs) ? dtMs : 0, 0, MAX_STEP);
  const s = clone(state);
  const events: TankEvent[] = [];
  const box = waterBox(s);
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
        toy.busy = true;
        d.state = 'salta';
        d.timer = JUMP_MS;
        d.from = { x: d.x, y: d.y };
        events.push({ kind: 'aro', dolphinId: d.id });
      }
      continue;
    }
    if (d.state === 'come' || d.state === 'empuja' || d.state === 'salta') {
      d.timer = (d.timer ?? 0) - dt;
      if (d.state === 'salta' && d.from) {
        // Arco por encima de la superficie: sale del agua, pasa por arriba y vuelve a entrar.
        const p = clamp(1 - (d.timer ?? 0) / JUMP_MS, 0, 1);
        d.x = d.from.x + (d.vx >= 0 ? 1 : -1) * 70 * p;
        d.y = s.surfaceY + 30 - Math.sin(p * Math.PI) * (jumpH + 30);
      }
      if ((d.timer ?? 0) <= 0) {
        // Al acabar, el juguete que usó vuelve a la bandeja.
        if (d.target === 'pelota' || d.target === 'aro') s.toys = s.toys.filter((t) => t.toy !== d.target);
        d.state = 'nada';
        d.target = null;
        d.timer = undefined;
        d.from = undefined;
        d.y = clamp(d.y, box.y0, box.y1);
      }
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

  separate(s, dt, box);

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
  if (s.toys.length === 0 && !s.dolphins.some((d) => d.state === 'salta')) {
    const free = s.dolphins.filter((d) => d.state === 'nada' && !d.goal);
    for (const d of free) {
      if (rand() < (JUMP_CHANCE * dt) / 1000) {
        d.state = 'salta';
        d.timer = JUMP_MS;
        d.from = { x: d.x, y: d.y };
        events.push({ kind: 'salta', dolphinId: d.id });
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
