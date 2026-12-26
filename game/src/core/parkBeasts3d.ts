import type { Facing8 } from './facing';
import { range, toRight, VIEW, WALK_VIEWS, type LionFrame } from './leon3d';
import { Stride } from './pace';

/** Pavos reales y ardillas en 3D: qué dibujo toca en cada momento (sin Phaser). Los dibujos, en `pavo-3d` y `ardilla-3d` del repo privado. */
export const PEACOCK_FRAMES: readonly string[] = [
  ...WALK_VIEWS.flatMap((v) => [...range(`anda-${v}`, 6), `pie-${v}0`]),
  ...range('quieto', 2), 'parpadeo0', ...range('pica', 4), ...range('cola', 6), ...range('tiembla', 2),
];
export const SQUIRREL_FRAMES: readonly string[] = [...['abajo', 'lado', 'arriba'].flatMap((v) => range(`corre-${v}`, 6)), 'pie-lado0', ...range('come', 3), ...range('trepa', 4)];
/** Lo que miden de pie (px del mapa): el pavo con la coronita; las ardillas con la cola, que hasta las orejas son 9. */
export const PEACOCK_STANDS = 20;
export const SQUIRREL_STANDS = 12;

/** Cuánto pica el grano y cuánto dura la cola abierta (ms). */
export const PECK_MS = 1200;
export const FAN_MS = 2400;
/** Lo que come la ardilla al pie del árbol antes de echar a correr. */
export const NIBBLE_MS = 1200;

export type PeacockState = 'anda' | 'quieto' | 'espera' | 'come' | 'cola';
export type SquirrelState = 'come' | 'corre' | 'huye' | 'trepa';

/** Lo que avanzan en una vuelta de pasos o en un salto (px de pantalla). */
const PEACOCK_STRIDE = 12;
const SQUIRREL_STRIDE = 26;
/** Un salto así de grande en un fotograma es que lo han cambiado de sitio. */
const JUMP_PX = 40;
/** Parado, lo que sigue mirando hacia donde iba, y lo que dura cada respiración y cada parpadeo. */
const LOOK_MS = 700;
const BREATHE_MS = 520;
const BLINK_EVERY = 3100;
const BLINK_MS = 130;
const PECKS = [0, 1, 2, 1, 2, 3] as const;
const OPEN_MS = 70;
const SHAKE_MS = 110;
/** Se cierra por donde se abrió. */
const CLOSING = [3, 2, 1, 0] as const;

/** La cola a los `ms` de empezar a abrirse. `still`: con «reducir movimiento», abierta y quieta. */
export function fanFrame(ms: number, still = false): string {
  if (still) return 'cola5';
  const closing = ms - (FAN_MS - CLOSING.length * OPEN_MS);
  if (closing >= 0) return `cola${CLOSING[Math.min(CLOSING.length - 1, Math.floor(closing / OPEN_MS))]}`;
  if (ms < 6 * OPEN_MS) return `cola${Math.max(0, Math.floor(ms / OPEN_MS))}`;
  return `tiembla${Math.floor(ms / SHAKE_MS) % 2}`;
}

export interface BeastNow {
  /** Lo que ha avanzado desde la última vez, tal como se ve (px). */
  moved: number;
  facing: Facing8;
  /** Ms que lleva en ese estado. */
  since: number;
}

export class PeacockLife {
  private clock = 0;
  private still = 0;
  private right = false;
  private readonly walk = new Stride(PEACOCK_STRIDE, 6);

  /** `grain`: a qué lado tiene el grano; `calm`: con «reducir movimiento». */
  update(delta: number, state: PeacockState, now: BeastNow, grain: 'left' | 'right' = 'left', calm = false): LionFrame {
    this.clock += delta;
    if (state === 'come') {
      this.right = grain === 'right';
      return { name: `pica${PECKS[Math.min(PECKS.length - 1, Math.floor((now.since * PECKS.length) / PECK_MS))]}`, flip: this.right };
    }
    if (state === 'cola') {
      // Se queda de frente: al cerrarla no vuelve a mirar hacia donde iba.
      this.still = LOOK_MS;
      return { name: fanFrame(now.since, calm), flip: false };
    }
    // De frente o de espaldas, se queda hacia el lado que miraba.
    if (now.facing !== 'down' && now.facing !== 'up') this.right = toRight(now.facing);
    const view = VIEW[now.facing];
    if (state === 'anda') {
      this.still = 0;
      return { name: `anda-${view}${this.walk.advance(now.moved > JUMP_PX ? 0 : now.moved)}`, flip: toRight(now.facing) };
    }
    this.still += delta;
    if (this.still < LOOK_MS) return { name: `pie-${view}0`, flip: toRight(now.facing) };
    const blinks = this.clock % BLINK_EVERY < BLINK_MS;
    return { name: blinks ? 'parpadeo0' : `quieto${Math.floor(this.clock / BREATHE_MS) % 2}`, flip: this.right };
  }
}

/** Sus tres vistas: en diagonal solo va el último trocito, hasta el tronco. */
const SIDE: Readonly<Record<string, string>> = { bajando: 'lado', subiendo: 'lado' };

export class SquirrelLife {
  private readonly run = new Stride(SQUIRREL_STRIDE, 6);

  update(state: SquirrelState, now: BeastNow): LionFrame {
    if (state === 'come') return { name: `come${[0, 1, 2, 1][Math.floor(now.since / 170) % 4]}`, flip: toRight(now.facing) };
    if (state === 'trepa') return { name: `trepa${Math.floor(now.since / 70) % 4}`, flip: false };
    const view = VIEW[now.facing];
    return { name: `corre-${SIDE[view] ?? view}${this.run.advance(now.moved > JUMP_PX ? 0 : now.moved)}`, flip: toRight(now.facing) };
  }
}

/** Px por segundo que sube por el tronco. */
const CLIMB_SPEED = 60;
/** Lo que lleva subido a los `ms`, y si ya se ha metido entera en la copa. */
export function climbed(ms: number, crown: number): { up: number; gone: boolean } {
  const up = (ms / 1000) * CLIMB_SPEED;
  return { up, gone: up >= crown + 2 };
}

/** Desde qué fila de su dibujo se la ve: lo que pasa de la línea de la copa queda detrás de las hojas. `foot`: la fila de sus pies; `scale`: px del mapa por px del dibujo. */
export const hiddenRows = (up: number, crown: number, foot: number, scale: number): number => Math.max(0, foot - (crown - up) / scale);
