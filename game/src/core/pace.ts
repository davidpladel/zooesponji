import type { Vec } from './movement';
import { seenDistance } from './vista';

/**
 * Cuándo corre la cuidadora y a qué velocidad, sin dibujo. Spec: 2026-12-25-correr-y-trotar-design.md. Las velocidades, en px de
 * pantalla por segundo. Sin las hojas de correr o de trotar, no se usa nada de esto: anda y monta como siempre.
 */
export const RUN_SPEED = 90;
/** A caballo, al trote: 1,6 veces la carrera. */
export const TROT_SPEED = 144;

/** Con el mando, corre a los 5 segundos seguidos de movimiento (David, 2026-12-26). */
export const STICK_RUN_AFTER_MS = 5000;
/** Un dedo que se levanta un instante, o un tropiezo, no pone la cuenta a cero. */
export const STICK_GRACE_MS = 300;
/** Por debajo de esta fuerza del mando no corre, aunque la cuenta siga. */
export const STICK_FULL = 0.8;

/** Franja de cada borde de la pantalla: si el camino llega ahí, está lejos. */
export const EDGE = 0.2;
/** Un camino más corto que esta parte del alto de la pantalla se anda siempre (las esquinas del zoo). */
const SHORT = 0.3;
/** Los últimos pasos, andando (px de pantalla). */
export const WALK_LAST_PX = 24;
/** Lo que tarda en pasar de andar a correr, y en pararse al soltar el mando. */
export const RAMP_MS = 200;

/** Lo que se ve ahora, en px del mapa. */
export interface Seen {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** ¿Está lejos? El camino llega a la franja del borde o se sale de lo que se ve. Se decide una vez, al tocar. */
export function isFar(from: Vec, path: readonly Vec[], seen: Seen, ratio = 1): boolean {
  if (pathLength(from, path, ratio) < seen.height * ratio * SHORT) return false;
  const dx = seen.width * EDGE;
  const dy = seen.height * EDGE;
  return path.some((p) => p.x < seen.x + dx || p.x > seen.x + seen.width - dx || p.y < seen.y + dy || p.y > seen.y + seen.height - dy);
}

/** Lo que mide un camino, tal como se ve. */
export function pathLength(from: Vec, path: readonly Vec[], ratio = 1): number {
  let total = 0;
  let at = from;
  for (const p of path) {
    total += seenDistance(p.x - at.x, p.y - at.y, ratio);
    at = p;
  }
  return total;
}

/** El rato seguido que lleva moviéndose con el mando o el teclado. */
export class StickRun {
  private held = 0;
  private still = 0;

  /** `moved`: ha avanzado de verdad (contra una valla, no). `power`: de 0 a 1. Devuelve si toca correr. */
  update(deltaMs: number, moved: boolean, power: number): boolean {
    if (moved) {
      this.held += deltaMs;
      this.still = 0;
    } else {
      this.still += deltaMs;
      if (this.still > STICK_GRACE_MS) this.held = 0;
    }
    return moved && this.held >= STICK_RUN_AFTER_MS && power >= STICK_FULL;
  }

  /** Se ha abierto una pantalla, se sube al caballo o toca un sitio: a contar de nuevo. */
  reset(): void {
    this.held = 0;
    this.still = 0;
  }
}

/** La velocidad de ahora se acerca a la que toca, sin golpes: de andar a correr, y de correr a pararse, en `RAMP_MS`. Echar a andar, de golpe, como siempre. */
export function easeSpeed(now: number, target: number, deltaMs: number, walk: number): number {
  const from = target >= walk ? Math.max(now, walk) : now;
  const step = ((target === 0 ? RUN_SPEED : RUN_SPEED - walk) * deltaMs) / RAMP_MS;
  return from < target ? Math.min(target, from + step) : Math.max(target, from - step);
}

/** El dibujo que toca según lo recorrido: así los pies no patinan, vaya a la velocidad que vaya. */
export class Stride {
  private far = 0;

  /** `length`: px que avanza en una vuelta entera; `frames`: los dibujos de la vuelta. */
  constructor(
    private readonly length: number,
    private readonly frames = 8,
  ) {}

  advance(px: number): number {
    this.far = (this.far + px) % this.length;
    return Math.floor((this.far / this.length) * this.frames) % this.frames;
  }
}
/** Lo que avanza cada vuelta de pasos (px): 5,07 unidades del modelo de la cuidadora y 6,9 del caballo. */
export const RUN_STRIDE = 38;
export const TROT_STRIDE = 46;

/** Luna va siempre algo más deprisa que la cuidadora; si esta frena, mantiene la suya hasta alcanzarla. */
export function petPace(now: number, keeperSpeed: number, behind: boolean, slowest: number): number {
  const wanted = Math.max(slowest, keeperSpeed * 1.25);
  return behind ? Math.max(now, wanted) : wanted;
}
