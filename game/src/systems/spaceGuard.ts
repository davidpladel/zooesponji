import { isFull } from '../core/space';
import type { EventBus, GameEvents } from './events';
import type { FreeSpace } from './freeSpace';

export interface SpaceGuardDeps {
  free: FreeSpace;
  events: EventBus<GameEvents>;
  /** ¿Está abierta la portada? Es el único sitio donde se mira: nunca en mitad de una partida. */
  onTitle: () => boolean;
  /** Abre y cierra la pantalla de «no queda sitio». */
  show: () => void;
  close: () => void;
}

/**
 * Sin sitio en el móvil no se puede guardar, y Android no siempre lo dice: antes de jugar se mira cuánto queda y, si no
 * hay, no se juega (David, 2026-12-29). Si no se sabe, se juega.
 */
export class SpaceGuard {
  private open = false;
  private asking: Promise<boolean> | null = null;

  constructor(private readonly deps: SpaceGuardDeps) {}

  /** ¿Se puede jugar? Si no, abre la pantalla. Nunca lanza. */
  check(): Promise<boolean> {
    return (this.asking ??= this.ask().finally(() => (this.asking = null)));
  }

  /** «Mirar otra vez». */
  retry(): Promise<boolean> {
    this.deps.events.emit('space-retry', {});
    return this.check();
  }

  /** Se vuelve al juego desde otra app: quizá ya hayan borrado algo, o lo hayan llenado. */
  async back(): Promise<void> {
    if (this.deps.onTitle()) await this.check();
  }

  private async ask(): Promise<boolean> {
    const free = await this.deps.free();
    // Ya puesta, solo la quita que haya sitio: la portada puede estar volviéndose a montar.
    if (isFull(free) && (this.open || this.deps.onTitle())) {
      if (!this.open) {
        this.open = true;
        this.deps.events.emit('space-full', {});
        this.deps.show();
      }
      return false;
    }
    if (this.open) {
      this.open = false;
      if (free !== null) this.deps.events.emit('space-freed', {});
      this.deps.close();
    }
    return true;
  }
}
