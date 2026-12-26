import type { LionFrame } from './leon3d';

/** Quien atiende tras un mostrador, en 3D (el tendero; los veterinarios, si sus dibujos se llaman igual): qué dibujo toca (sin Phaser). */
export const ATTENDANT_FRAMES: readonly string[] = [
  ...[0, 1, 2, 3].map((i) => `quieto${i}`), 'parpadea0', ...[0, 1, 2, 3, 4, 5].map((i) => `saluda${i}`),
];

const BREATH_MS = 280;
const BLINK_EVERY = 3100;
const BLINK_MS = 140;
const WAVE_MS = 90;
/** Veces que mueve la mano en un saludo. */
const WAVES = 3;
/** Lo que se queda mirando a la cuidadora después de que ella se pare. */
const GLANCE_MS = 1400;

export class AttendantLife {
  private clock = 0;
  private waving = -1;
  private glance = 0;
  private side: 'left' | 'right' | null = null;

  /** `turns`: tiene el dibujo de girarse un poco (`pie-bajando0`). */
  constructor(private readonly turns: boolean) {}

  wave(): void {
    this.waving = 0;
  }

  /** Ella se mueve y está a ese lado (null: delante). */
  lookAt(side: 'left' | 'right' | null): void {
    this.side = side;
    this.glance = GLANCE_MS;
  }

  update(delta: number): LionFrame {
    this.clock += delta;
    this.glance = Math.max(0, this.glance - delta);
    if (this.waving >= 0) {
      const i = Math.floor(this.waving / WAVE_MS);
      this.waving += delta;
      if (i < 6 * WAVES) return { name: `saluda${i % 6}`, flip: false };
      this.waving = -1;
    }
    // Dibujado mirando a la izquierda.
    if (this.turns && this.side && this.glance > 0) return { name: 'pie-bajando0', flip: this.side === 'right' };
    if (this.clock % BLINK_EVERY < BLINK_MS) return { name: 'parpadea0', flip: false };
    return { name: `quieto${Math.floor(this.clock / BREATH_MS) % 4}`, flip: false };
  }
}
