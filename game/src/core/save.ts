import { PEN_IDS, isPenId, penCapacity, type PenId } from '../data/pens';
import { isLanguage, type Language } from '../systems/language';
import { emptyCare, sanitizeCare, type CareState } from './care';
import { initialCounts, initialState, type GameState } from './economy';

/** Leer o escribir puede fallar, y entonces se rechaza: `null` es solo «no hay nada guardado». */
export interface KeyValueStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
}

export interface Settings {
  music: boolean;
  sfx: boolean;
  joystick: boolean;
  /** Estadísticas anónimas. Apagarlas es la forma de oponerse a la medición. */
  stats: boolean;
  /** Idioma elegido en Ajustes. Ausente = automático: el del móvil. */
  language?: Language;
}

/** Los ajustes que son un interruptor de sí o no. */
export type ToggleKey = 'music' | 'sfx' | 'joystick' | 'stats';

/** v1: `unlocked: PenId[]`. v2: `counts` por recinto (animales extra). */
export const SAVE_VERSION = 2;

/** Libro del zoo: páginas ya leídas y si el tendero ya contó el secreto. Ids, nunca textos. */
export interface BookProgress {
  seen: string[];
  hinted: boolean;
  /** Página donde se quedó (se abre por ahí, como un libro de verdad). */
  page: string | null;
  /** Se ha abierto alguna vez: deja de estar a la vista en la tienda. */
  opened: boolean;
}

/** Qué avisos de aprender ya salieron (se aprendiera o se saltara): el de inicio, el de la limpieza y el de la clínica. */
export interface TutorialProgress {
  offered: boolean;
  cleanOffered: boolean;
  clinicOffered: boolean;
  /** Lección de montar a caballo (2.13.0). Sin dato (partidas de antes), pendiente. */
  rideOffered: boolean;
}

/**
 * Veces que se ha entrado en la tienda (el libro se enseña desde la 3.ª). Con alguna, el botón de la tienda lleva
 * andando a la cuidadora; sin ninguna, enseña las huellas de Luna hasta la puerta.
 */
export interface ShopProgress {
  visits: number;
}

/** ¿Ha entrado alguna vez en la tienda? */
export function shopVisited(shop: ShopProgress): boolean {
  return shop.visits > 0;
}

/** Veces que se ha entrado en la clínica: con alguna, sale su botón debajo del de la tienda. */
export interface ClinicProgress {
  visits: number;
}

/** ¿Ha entrado alguna vez en la clínica? */
export function clinicVisited(clinic: ClinicProgress): boolean {
  return clinic.visits > 0;
}

/** Sin dato (partidas de antes) o roto, ninguna visita. */
function parseClinic(raw: unknown): ClinicProgress {
  const visits = isObject(raw) ? raw.visits : undefined;
  return { visits: typeof visits === 'number' && Number.isInteger(visits) && visits >= 0 ? visits : 0 };
}

/** Montar a caballo (2.13.0): la mano ya enseñó la silla de la pantalla de comida. */
export interface HorseProgress {
  saddleHinted: boolean;
}

/** Sin dato (partidas de antes) o roto: sin enseñar. */
function parseHorses(raw: unknown): HorseProgress {
  return { saddleHinted: isObject(raw) && raw.saddleHinted === true };
}

/** Mapa del zoo (2.13.0): ya se abrió alguna vez (el botón deja de latir). */
export interface PlanProgress {
  opened: boolean;
}

/** Sin dato (partidas de antes) o roto: sin abrir. */
function parsePlan(raw: unknown): PlanProgress {
  return { opened: isObject(raw) && raw.opened === true };
}

export interface SaveData {
  version: typeof SAVE_VERSION;
  state: GameState;
  settings: Settings;
  book: BookProgress;
  tutorial: TutorialProgress;
  shop: ShopProgress;
  clinic: ClinicProgress;
  /** Animales sucios o malitos y charcos de barro. Sin dato (partidas de antes), todo limpio y sano. */
  care: CareState;
  horses: HorseProgress;
  plan: PlanProgress;
}

export const SAVE_KEY = 'zooesponji_v3_save';
/** Partidas dañadas, tal cual estaban. La primera no se pisa nunca; las siguientes van a la segunda. */
export const BACKUP_KEY = 'zooesponji_v3_save_backup';
export const BACKUP_KEY_2 = 'zooesponji_v3_save_backup_2';
export const LEGACY_COINS_KEY = 'zooesponji_coins';
export const LEGACY_PURCHASES_KEY = 'zooesponji_purchases';

type Loose = Record<string, unknown>;

function isObject(value: unknown): value is Loose {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Un número entero entre 0 y `max`. Si no lo es, lo que se entienda sin inventar nada: «"12"» es 12 y lo ilegible, 0. */
function wholeNumber(raw: unknown, max: number): { value: number; ok: boolean } {
  if (typeof raw === 'number' && Number.isInteger(raw) && raw >= 0 && raw <= max) return { value: raw, ok: true };
  const n = typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : raw;
  return { value: typeof n === 'number' && Number.isFinite(n) ? Math.min(max, Math.max(0, Math.floor(n))) : 0, ok: false };
}

/** Conteos válidos: enteros entre 0 y la capacidad del recinto; los recintos de inicio, al menos 1. Sin dato, como al empezar. */
function sanitizeCounts(raw: Partial<Record<PenId, unknown>>): { counts: Record<PenId, number>; ok: boolean } {
  const base = initialCounts();
  const counts = {} as Record<PenId, number>;
  let ok = true;
  for (const id of PEN_IDS) {
    const read = raw[id] === undefined ? { value: 0, ok: true } : wholeNumber(raw[id], penCapacity(id));
    counts[id] = Math.max(base[id], read.value);
    ok &&= read.ok;
  }
  return { counts, ok };
}

function countsFromUnlocked(ids: readonly PenId[]): Record<PenId, number> {
  const raw: Partial<Record<PenId, number>> = {};
  for (const id of ids) raw[id] = 1;
  return sanitizeCounts(raw).counts;
}

export function defaultSettings(): Settings {
  return { music: true, sfx: true, joystick: false, stats: true };
}

export function defaultBook(): BookProgress {
  return { seen: [], hinted: false, page: null, opened: false };
}

/** Partidas sin libro (anteriores a él): libro vacío, así brilla y se descubre. */
function parseBook(raw: unknown): BookProgress {
  if (!isObject(raw)) return defaultBook();
  const seen = Array.isArray(raw.seen) ? raw.seen.filter((id): id is string => typeof id === 'string') : [];
  // Partidas de antes del indicador: abierto si ya hay páginas leídas (`page` no vale: se pone sola al comprar).
  return { seen: [...new Set(seen)], hinted: raw.hinted === true, page: typeof raw.page === 'string' ? raw.page : null, opened: raw.opened === true || seen.length > 0 };
}

/** Sin dato (partidas de antes), el aviso está pendiente: sale una vez a todos. */
function parseTutorial(raw: unknown): TutorialProgress {
  const flag = (key: string): boolean => isObject(raw) && raw[key] === true;
  return { offered: flag('offered'), cleanOffered: flag('cleanOffered'), clinicOffered: flag('clinicOffered'), rideOffered: flag('rideOffered') };
}

/**
 * Partidas de antes de contar las visitas (2026-11-07): si ya compró algo (Luna o un animal más de los de
 * inicio) es que entró en la tienda, y cuenta como una visita.
 */
function parseShop(raw: unknown, state: Pick<GameState, 'luna' | 'counts'>): ShopProgress {
  const visits = isObject(raw) ? raw.visits : undefined;
  const counted = typeof visits === 'number' && Number.isInteger(visits) && visits >= 0 ? visits : 0;
  if (counted > 0) return { visits: counted };
  const base = initialCounts();
  const bought = state.luna || PEN_IDS.some((id) => state.counts[id] > base[id]);
  return { visits: bought ? 1 : 0 };
}

export function defaultSave(): SaveData {
  return {
    version: SAVE_VERSION,
    state: initialState(),
    settings: defaultSettings(),
    book: defaultBook(),
    tutorial: { offered: false, cleanOffered: false, clinicOffered: false, rideOffered: false },
    shop: { visits: 0 },
    clinic: { visits: 0 },
    care: emptyCare(),
    horses: { saddleHinted: false },
    plan: { opened: false },
  };
}

/** Lo que estaba mal en una partida. Con los de `VALUABLE`, lo que se pierde son monedas, animales, Luna o la clínica. */
export type Damage = 'version' | 'state' | 'coins' | 'counts' | 'luna' | 'clinic' | 'settings' | 'progress';
export const VALUABLE: readonly Damage[] = ['state', 'coins', 'counts', 'luna', 'clinic'];

export interface ReadSave {
  data: SaveData;
  /** Vacío: la partida estaba entera. */
  bad: Damage[];
}

/**
 * Lee una partida de cualquier versión y salva cada dato que esté bien: uno malo no tira los demás. Nunca regala: lo
 * ilegible queda a cero, como al empezar. `null` si no se parece a una partida.
 */
export function readSave(value: unknown): ReadSave | null {
  if (!isObject(value) || (!isObject(value.state) && !isObject(value.settings))) return null;
  const bad = new Set<Damage>();
  if (value.version !== 1 && value.version !== SAVE_VERSION) bad.add('version');

  // Desde el 2026-11-02 la tienda está abierta para todos, también en partidas de antes.
  let state: GameState = initialState();
  if (isObject(value.state)) {
    const raw = value.state;
    const coins = wholeNumber(raw.coins, Number.MAX_SAFE_INTEGER);
    if (!coins.ok) bad.add('coins');
    let counts = initialCounts();
    if (isObject(raw.counts)) {
      const read = sanitizeCounts(raw.counts);
      counts = read.counts;
      if (!read.ok) bad.add('counts');
    } else if (Array.isArray(raw.unlocked)) {
      // Migración: cada animal desbloqueado de la v1 pasa a tener 1 en su recinto.
      counts = countsFromUnlocked(raw.unlocked.filter((id): id is PenId => typeof id === 'string' && isPenId(id)));
    } else bad.add('counts');
    for (const key of ['luna', 'clinic'] as const) if (raw[key] !== undefined && typeof raw[key] !== 'boolean') bad.add(key);
    state = { coins: coins.value, counts, shopUnlocked: true, luna: raw.luna === true, clinic: raw.clinic === true };
    // Solo dice qué ofrecer en la tienda: si no se entiende, como en una partida de antes.
    if (typeof raw.lastPen === 'string' && isPenId(raw.lastPen) && counts[raw.lastPen] > 0) state = { ...state, lastPen: raw.lastPen };
  } else bad.add('state');

  const rawSettings: Loose = isObject(value.settings) ? value.settings : {};
  if (!isObject(value.settings)) bad.add('settings');
  const defaults = defaultSettings();
  const bool = (key: ToggleKey, broken: boolean): boolean => {
    const setting = rawSettings[key];
    if (typeof setting === 'boolean') return setting;
    if (setting === undefined) return defaults[key];
    bad.add('settings');
    return broken;
  };
  // Cualquier otro valor se ignora: el idioma vuelve a ser automático.
  const language = isLanguage(rawSettings.language) ? rawSettings.language : undefined;

  for (const key of ['book', 'tutorial', 'shop', 'clinic', 'care', 'horses', 'plan']) if (value[key] !== undefined && !isObject(value[key])) bad.add('progress');
  const seen = isObject(value.book) ? value.book.seen : undefined;
  if (seen !== undefined && (!Array.isArray(seen) || seen.some((id) => typeof id !== 'string'))) bad.add('progress');

  const data: SaveData = {
    version: SAVE_VERSION,
    state,
    settings: {
      music: bool('music', defaults.music),
      sfx: bool('sfx', defaults.sfx),
      joystick: bool('joystick', defaults.joystick),
      // Si no se sabe si las apagaron, apagadas.
      stats: isObject(value.settings) && bool('stats', false),
      ...(language ? { language } : {}),
    },
    book: parseBook(value.book),
    tutorial: parseTutorial(value.tutorial),
    shop: parseShop(value.shop, state),
    clinic: parseClinic(value.clinic),
    care: sanitizeCare(value.care, state.counts),
    horses: parseHorses(value.horses),
    plan: parsePlan(value.plan),
  };
  return { data, bad: [...bad] };
}

export function parseSave(value: unknown): SaveData | null {
  return readSave(value)?.data ?? null;
}

export function migrateLegacy(coinsRaw: string | null, purchasesRaw: string | null): SaveData | null {
  if (coinsRaw === null && purchasesRaw === null) return null;

  const parsedCoins = Number.parseInt(coinsRaw ?? '', 10);
  const coins = Number.isFinite(parsedCoins) && parsedCoins > 0 ? parsedCoins : 0;

  let purchases: unknown = null;
  try {
    purchases = purchasesRaw ? JSON.parse(purchasesRaw) : null;
  } catch {
    purchases = null;
  }
  const bought: Loose = isObject(purchases) ? purchases : {};
  const extra = PEN_IDS.filter((id) => bought[id] === true);

  return {
    version: SAVE_VERSION,
    state: {
      coins,
      counts: countsFromUnlocked(extra),
      shopUnlocked: true,
      luna: false,
      clinic: false,
    },
    settings: defaultSettings(),
    book: defaultBook(),
    tutorial: { offered: false, cleanOffered: false, clinicOffered: false, rideOffered: false },
    shop: { visits: 0 },
    clinic: { visits: 0 },
    care: emptyCare(),
    horses: { saddleHinted: false },
    plan: { opened: false },
  };
}
