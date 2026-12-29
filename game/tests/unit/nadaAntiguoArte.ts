import { LION_FRAMES } from '../../src/core/leon3d';
import { muddyOf } from '../../src/core/bath3d';
import { species3d } from '../../src/data/looks3d';

/** Hojas de mentira con los dibujos que pide cada especie. */
export function SPECIES_FRAMES(): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const who of ['leon', 'leona']) {
    for (const sheet of ['paseo', 'comida'] as const) out[`${who}-${sheet}`] = [...LION_FRAMES[sheet]];
    out[`${who}-cuidado`] = [...(species3d('leon')!.sheets.cuidado ?? [])];
  }
  for (const look of ['jirafa', 'elefante-africano'] as const)
    for (const [kind, frames] of Object.entries(species3d(look)!.sheets)) out[`${look}-${kind}`] = [...frames!, ...frames!.map(muddyOf)];
  return out;
}
