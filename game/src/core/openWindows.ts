/**
 * Ventanas abiertas al irse a segundo plano (2.14.0). Si la app se cierra ahí, nunca llega su aviso de cierre: se guarda
 * lo justo en el móvil y sus estadísticas salen al volver a abrir el juego. Nada que identifique al jugador.
 */
export const OPEN_KEY = 'zooesponji_v3_open';

export interface OpenWindows {
  shop?: { seconds: number; bought: number };
  book?: { seconds: number; pages: number };
  plan?: { seconds: number };
  /** Un cartel del zoo: cuál (`recinto/cabra`). */
  sign?: { seconds: number; name: string };
}

/** Solo un nombre de los nuestros: lo guardado puede venir roto. */
const SIGN_NAME = /^(recinto|zona)\/[a-z-]+$/;

const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;

/** Los números pedidos de una ventana, o null si falta alguno o es raro. */
function counts<K extends string>(raw: unknown, keys: readonly K[]): Record<K, number> | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const from = raw as Record<string, unknown>;
  const out = {} as Record<K, number>;
  for (const key of keys) {
    const value = from[key];
    if (!isCount(value)) return null;
    out[key] = value;
  }
  return out;
}

/** Null si no hay nada o no se entiende; una ventana con números raros (negativos, NaN, texto) se descarta. */
export function parseOpen(raw: string | null): OpenWindows | null {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null) return null;
  const from = data as Record<string, unknown>;
  const shop = counts(from.shop, ['seconds', 'bought']);
  const book = counts(from.book, ['seconds', 'pages']);
  const plan = counts(from.plan, ['seconds']);
  const open = counts(from.sign, ['seconds']);
  const name = open && (from.sign as { name?: unknown }).name;
  const sign = open && typeof name === 'string' && SIGN_NAME.test(name) ? { ...open, name } : null;
  if (!shop && !book && !plan && !sign) return null;
  return { ...(shop && { shop }), ...(book && { book }), ...(plan && { plan }), ...(sign && { sign }) };
}
