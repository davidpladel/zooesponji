import type { Rect } from './interaction';
import type { Vec } from './movement';
import type { Rng } from './wander';

export type Facing = 'down' | 'left' | 'right' | 'up';
/** Los animales en 3D también se ven en diagonal; los dibujos de siempre, no. */
export type Facing8 = Facing | 'down-left' | 'down-right' | 'up-left' | 'up-right';

export function facingFromDelta(dx: number, dy: number, previous: Facing): Facing {
  if (dx === 0 && dy === 0) return previous;
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
}

export function randomPointInRect(rect: Rect, rng: Rng, margin = 0): Vec {
  return {
    x: rect.x + margin + rng() * (rect.width - margin * 2),
    y: rect.y + margin + rng() * (rect.height - margin * 2),
  };
}

/** De 45 en 45 grados desde la derecha, en el sentido del reloj (en pantalla, la Y crece hacia abajo). */
const AROUND: readonly Facing8[] = ['right', 'down-right', 'down', 'down-left', 'left', 'up-left', 'up', 'up-right'];
/** Hasta dónde aguanta una dirección antes de cambiar: algo más de la mitad de 45°, para no bailar entre dos. */
const KEEP_DEG = 30;

/** Hacia dónde anda un animal en 3D, según lo que se ha movido. */
export class Heading {
  private at: Facing8 | null = null;

  /** `facing`: hacia dónde mira el dibujo de siempre; manda si lo vuelven estando parado. */
  update(dx: number, dy: number, facing: Facing): Facing8 {
    if (dx === 0 && dy === 0) {
      if (!this.at?.split('-').includes(facing)) this.at = facing;
      return this.at!;
    }
    const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
    const off = this.at === null ? 180 : Math.abs(((deg - AROUND.indexOf(this.at) * 45 + 540) % 360) - 180);
    if (off > KEEP_DEG) this.at = AROUND[(Math.round(deg / 45) + 8) % 8]!;
    return this.at!;
  }
}
