/** Hasta esta distancia de la pantalla (px del mundo), las hojas de un recinto se tienen siempre: a caballo, al trote, un segundo de margen. */
export const NEAR_PX = 145;
/** MB de hojas de paseo que se guardan en total si caben; las de cerca no tienen tope. */
export const FAR_BUDGET_MB = 90;
/** Ventaja (px) de la que ya está cargada, para no cambiar una por otra a cada paso. */
const STAY_PX = 64;

export interface Candidate {
  name: string;
  /** De la pantalla a su recinto, en px del mundo. */
  distance: number;
  mb: number;
  loaded: boolean;
  /** Recién llegado al zoo y aún sin ver. */
  fresh: boolean;
}

/** Qué hojas de paseo hay que tener: todas las de cerca y, hasta el tope, las recién llegadas y las más próximas. */
export function wantedSheets(all: readonly Candidate[], near = NEAR_PX, budget = FAR_BUDGET_MB): Set<string> {
  const rank = (c: Candidate): number => (c.distance <= near ? -2e6 : c.fresh ? -1e6 : 0) + c.distance - (c.loaded ? STAY_PX : 0);
  const wanted = new Set<string>();
  let used = 0;
  for (const c of [...all].sort((a, b) => rank(a) - rank(b))) {
    if (wanted.has(c.name) || (c.distance > near && used + c.mb > budget)) continue;
    wanted.add(c.name);
    used += c.mb;
  }
  return wanted;
}
