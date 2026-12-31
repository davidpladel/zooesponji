import type { Species3d } from './animal3d';
import { CLEAN_EFFORT, type CleaningState, type Face } from './cleaning';

/** El baño en 3D: qué dibujo toca y cuánto barro le queda encima (sin Phaser). Vale para cualquier especie que traiga estos dibujos en su hoja `cuidado`. */
export interface BathLook {
  /** El dibujo limpio; el de barro se llama igual, con `-barro` detrás, y tiene la misma postura. */
  name: string;
  flip: boolean;
  /** De 1 (todo el barro) a 0 (limpio). */
  mud: number;
}

const POSE: Readonly<Record<Face, string>> = { frente: 'bano-frente', 'lateral-izquierdo': 'bano-lado', 'lateral-derecho': 'bano-lado', culete: 'bano-culete' };
export const muddyOf = (name: string): string => `${name}-barro`;
const poses = [...new Set(Object.values(POSE))];
export const BATH_FRAMES: readonly string[] = [...poses.flatMap((name) => [name, muddyOf(name)]), 'bano-risa0', 'bano-risa1'];
/** ¿Trae esa especie los dibujos del baño? */
export const hasBath = (def: Species3d): boolean => BATH_FRAMES.every((name) => def.sheets.cuidado.includes(name));

/** Lo que tiene que llenar, como poco, del alto que pide la pantalla. */
const BATH_FILL = 0.85;
/** Cuánto crece en el baño: el retrato de siempre va a escala entera y, con un dibujo grande en una pantalla baja, se queda en la mitad. Nunca encoge. */
export const bathGrow = (target: number, height: number): number => Math.max(1, (target * BATH_FILL) / height);

/** Ms de cada dibujo de la risa y de la fiesta. */
const LAUGH_MS = 200;
const PARTY = ['feliz0', 'feliz1', 'feliz2', 'feliz1'] as const;
const PARTY_MS = 120;

/** `clock`: ms que lleva abierta la ventana. `rubbed`: lo están frotando ahora mismo. */
export function bathLook(state: CleaningState, clock: number, rubbed: boolean): BathLook {
  const { step, face, progress } = state;
  if (step === 'hecho') return { name: PARTY[Math.floor(clock / PARTY_MS) % PARTY.length]!, flip: false, mud: 0 };
  if (step === 'cacahuete') return { name: POSE.frente, flip: false, mud: 1 };
  if (step === 'cepillo') return { name: POSE[face], flip: face === 'lateral-derecho', mud: 1 - progress / CLEAN_EFFORT.cepillo };
  return { name: rubbed ? `bano-risa${Math.floor(clock / LAUGH_MS) % 2}` : POSE.frente, flip: false, mud: 0 };
}

/** Una mancha del charco: dónde va respecto al centro, sus radios y su color. */
export interface PoolLayer { dx: number; dy: number; rx: number; ry: number; color: number; alpha: number }

/** El charco del baño con los dibujos nuevos, de abajo arriba: orilla clara, agua, un fondo más claro y dos brillos. Liso, como el agua del parque. */
export function bathPool(rx: number): PoolLayer[] {
  const layer = (dx: number, dy: number, w: number, h: number, color: number, alpha = 1): PoolLayer => ({ dx: dx * rx, dy: dy * rx, rx: w * rx, ry: h * rx, color, alpha });
  return [
    layer(0, 0, 1.06, 0.44, 0xd6f3fb),
    layer(0, 0, 1, 0.39, 0x46a9dc),
    layer(0, 0.03, 0.86, 0.31, 0x5cbce8),
    layer(-0.5, -0.17, 0.22, 0.03, 0xffffff, 0.55),
    layer(0.55, 0.16, 0.16, 0.025, 0xffffff, 0.45),
  ];
}
