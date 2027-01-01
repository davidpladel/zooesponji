import { EAT_MS, JUMP_MS, PUSH_MS, type Dolphin } from './tank';

/**
 * Qué dibujo le toca a cada delfín 3D (sin Phaser). Solo es cómo se ve: `core/tank.ts` manda en dónde está y qué hace. Los dibujos miran a la
 * izquierda. Donde la lógica cambia de lado de golpe, aquí se da la vuelta pasando de frente.
 */

/** Ms de cada dibujo al nadar, según lo que haga. */
const SWIM_MS = { nada: 110, va: 60, sube: 75 } as const;
const TURN = ['gira0', 'gira1', 'gira2', 'mira0', 'gira2', 'gira1', 'gira0'] as const;
const TURN_MS = 45;
const LOOK = ['mira0', 'mira1', 'mira0'] as const;
const LOOK_MS = 260;
/** Lo que se inclina (grados): al saltar solo o subir, por el aro y al empujar. */
const LEAN = { salta: 45, aro: 62, empuja: 12 } as const;
/** Por debajo de esta velocidad a lo ancho (px/s) no se da la vuelta: sube o baja casi recto. */
const TURN_SPEED = 8;
/** Lo que tarda (ms) en inclinarse y en llevar el morro al juguete. */
const EASE_MS = 90;

export interface PoseMemory {
  /** Hacia dónde mira: -1, a la izquierda. */
  dir: 1 | -1;
  /** Ms que lleva dando la vuelta o mirando al niño; null, nada de eso. */
  turn: number | null;
  look: number | null;
  called: boolean;
  /** Reloj de la cola. */
  swim: number;
  angle: number;
  /** De 0 (dibujo centrado en su sitio) a 1 (el morro en su sitio). */
  nose: number;
}

export interface DolphinPose {
  frame: string;
  flip: boolean;
  angle: number;
  nose: number;
}

export const startPose = (d: Pick<Dolphin, 'vx'>, i = 0): PoseMemory => ({ dir: d.vx < 0 ? -1 : 1, turn: null, look: null, called: false, swim: i * 230, angle: 0, nose: 0 });

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
/** El dibujo que toca con lo que le queda (`left`) de algo que dura `total`. */
const step = (name: string, count: number, left: number | undefined, total: number): string => `${name}${clamp(Math.floor((1 - (left ?? 0) / total) * count), 0, count - 1)}`;

/** `toyDistance`: a qué distancia está el juguete al que va, en altos de delfín (sin juguete, Infinity). */
export function nextPose(before: PoseMemory, d: Dolphin, dt: number, toyDistance = Infinity): { memory: PoseMemory; pose: DolphinPose } {
  const m = { ...before };
  const swimming = d.state === 'nada' || d.state === 'va' || d.state === 'sube';
  const dir = Math.abs(d.vx) < TURN_SPEED ? m.dir : d.vx < 0 ? -1 : 1;

  if (m.turn !== null) m.turn += dt;
  if (m.turn !== null && (m.turn >= TURN.length * TURN_MS || !swimming)) m.turn = null;
  if (m.look !== null) m.look += dt;
  // Ha llegado a donde lo llamó el dedo: mira al niño.
  if (m.called && !d.goal && d.state === 'nada') m.look = 0;
  m.called = Boolean(d.goal);
  if (m.look !== null && (m.look >= LOOK.length * LOOK_MS || d.state !== 'nada' || d.goal)) m.look = null;
  if (dir !== m.dir && m.turn === null && m.look === null) {
    m.dir = dir;
    if (swimming) m.turn = 0;
  }

  let frame: string;
  let flip = m.dir > 0;
  if (d.state === 'salta') frame = step('salta', 6, d.timer, JUMP_MS);
  else if (d.state === 'come') frame = step('come', 4, d.timer, EAT_MS);
  else if (d.state === 'empuja') frame = step('empuja', 4, d.timer, PUSH_MS);
  else {
    m.swim += dt / SWIM_MS[d.state];
    frame = `nada${Math.floor(m.swim) % 8}`;
    if (m.turn !== null) {
      const i = Math.min(TURN.length - 1, Math.floor(m.turn / TURN_MS));
      frame = TURN[i]!;
      // Hasta quedar de frente, aún mira al lado de antes.
      if (i < 4) flip = !flip;
    } else if (m.look !== null) frame = LOOK[Math.min(LOOK.length - 1, Math.floor(m.look / LOOK_MS))]!;
  }

  // Con el morro hacia arriba, positivo; al pintarlo, hacia el lado que mira.
  let lean = 0;
  if (d.state === 'salta') lean = Math.cos(clamp(1 - (d.timer ?? 0) / JUMP_MS, 0, 1) * Math.PI) * (d.target === 'aro' ? LEAN.aro : LEAN.salta);
  else if (d.state === 'sube') lean = clamp(-d.vy / 130, 0, 1) * LEAN.salta;
  else if (d.state === 'empuja') lean = LEAN.empuja;
  const ease = Math.min(1, dt / EASE_MS);
  m.angle += (lean - m.angle) * ease;

  let nose = 0;
  if (d.target !== 'aro') {
    if (d.state === 'va') nose = clamp(1.4 - toyDistance, 0, 1);
    else if (d.state === 'come') nose = clamp((d.timer ?? 0) / EAT_MS / 0.6, 0, 1);
    else if (d.state === 'empuja') nose = clamp(((d.timer ?? 0) / PUSH_MS - 0.4) / 0.4, 0, 1);
  }
  m.nose += (nose - m.nose) * ease;
  return { memory: m, pose: { frame, flip, angle: m.dir < 0 ? m.angle : -m.angle, nose: m.nose } };
}

/** Cuánto se corre el dibujo (px) para que el morro caiga en el sitio del delfín. `tip`: el morro en la casilla de `w` x `h`. */
export function noseShift(tip: readonly [number, number], w: number, h: number, scale: number, pose: Pick<DolphinPose, 'flip' | 'nose'>): { x: number; y: number } {
  return { x: (w / 2 - tip[0]) * scale * (pose.flip ? -1 : 1) * pose.nose, y: (h / 2 - tip[1]) * scale * pose.nose };
}
