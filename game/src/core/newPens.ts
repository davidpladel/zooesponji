import { PEN_IDS, type PenId } from '../data/pens';
import type { GameState } from './economy';

/** Los recintos a los que ha llegado algún animal con una compra. Luna y la clínica no son recintos. */
export function boughtPens(before: GameState, after: GameState): PenId[] {
  return PEN_IDS.filter((id) => (after.counts[id] ?? 0) > (before.counts[id] ?? 0));
}

/** Recintos con algo comprado que aún no se ha ido a ver: parpadean en el mapa. Solo en memoria: al cerrar el juego se olvidan. */
export class NewPens {
  private readonly pens = new Set<PenId>();

  add(pens: readonly PenId[]): void {
    for (const pen of pens) this.pens.add(pen);
  }

  /** La cuidadora ha llegado a ese recinto, con mapa o sin él. */
  seen(pen: PenId): void {
    this.pens.delete(pen);
  }

  list(): PenId[] {
    return [...this.pens];
  }
}
