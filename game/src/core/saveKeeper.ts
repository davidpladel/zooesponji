import { PEN_IDS } from '../data/pens';
import {
  BACKUP_KEY, BACKUP_KEY_2, LEGACY_COINS_KEY, LEGACY_PURCHASES_KEY, SAVE_KEY, VALUABLE,
  defaultSave, migrateLegacy, readSave, type KeyValueStore, type ReadSave, type SaveData,
} from './save';

/**
 * El guardián de la partida (spec 2026-12-29-guardado-seguro): dos copias en dos sitios distintos del móvil, numeradas y
 * con suma de comprobación. Al abrir gana la más nueva que esté bien; donde no se ha podido leer no se escribe. Si cada
 * copia ha seguido por su lado, o la más nueva está tocada y la otra se quedó atrás, se juntan (`join`).
 */

/** La copia. La principal sigue en `SAVE_KEY`, para que la lea también una versión anterior del juego. */
export const COPY_KEY = 'zooesponji_v3_save_copia';

/** Esperas entre intentos de lectura al abrir. */
const READ_RETRIES_MS = [300, 900, 2500];
/** Esperas entre intentos de escritura; la última se repite. */
const WRITE_RETRIES_MS = [1000, 3000, 10_000, 30_000];

/** Va delante de los datos: las versiones anteriores no lo miran, y si la partida se corta, se salva el número. */
interface Stamp {
  /** Número de guardado: el mayor es el más nuevo. */
  n: number;
  sum: string;
  /** Huella de la partida sin sello (de una versión anterior) que esta continúa. */
  over?: string;
  /** Empezada sin poder leer lo que había: pierde siempre contra una de verdad. */
  loose?: true;
  /** Seguida sin poder leer el otro sitio: número del que se partió. Si el otro lo ha pasado, son dos caminos distintos. */
  fork?: number;
  /** Huellas de las partidas que esta ya lleva dentro: si una sigue en su sitio, no se junta otra vez. */
  joined?: string[];
}

/** Qué ha pasado con el guardado, para las estadísticas. Nunca lleva datos de la partida. */
export type SaveTrouble = 'copia' | 'arreglada' | 'perdida' | 'sin-leer' | 'sin-guardar';

/** Huella corta de un texto (FNV-1a de 32 bits). Detecta daños; no pretende evitar trampas. */
export function digest(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return (hash >>> 0).toString(16);
}

function seal(data: SaveData, stamp: Omit<Stamp, 'sum'>): string {
  return JSON.stringify({ stamp: { ...stamp, sum: digest(JSON.stringify([stamp, data])) }, ...data });
}

/** Un texto cortado: lo que hay hasta el último dato entero, cerrado. */
function mendCut(raw: string): unknown {
  const open: string[] = [];
  let quoted = false;
  let best = '';
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i]!;
    if (quoted) {
      if (c === '\\') i++;
      else if (c === '"') quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === '{' || c === '[') open.push(c === '{' ? '}' : ']');
    else if (c === '}' || c === ']') open.pop();
    else if (c === ',') best = raw.slice(0, i) + [...open].reverse().join('');
  }
  try {
    return JSON.parse(best);
  } catch {
    return null;
  }
}

type Loose = Record<string, unknown>;
const isObject = (value: unknown): value is Loose => typeof value === 'object' && value !== null && !Array.isArray(value);

interface Found extends ReadSave {
  raw: string;
  main: boolean;
  /** Entera y sin tocar. */
  intact: boolean;
  /** Con estropearse, ha perdido monedas, animales, Luna o la clínica. */
  poorer: boolean;
  n: number;
  /** Para comparar: el número, o por encima de todos si la escribió una versión anterior. */
  rank: number;
  stamped: boolean;
  over?: string;
  loose: boolean;
  fork?: number;
  joined: readonly string[];
}

function examine(raw: string, main: boolean): Found | null {
  let value: unknown;
  let cut = false;
  try {
    value = JSON.parse(raw);
  } catch {
    value = mendCut(raw);
    cut = true;
  }
  const read = readSave(value);
  if (!read || !isObject(value)) return null;
  const { stamp, ...rest } = value;
  const stamped = stamp !== undefined;
  const { sum, ...label } = isObject(stamp) ? stamp : {};
  const n = Number.isSafeInteger(label.n) && (label.n as number) > 0 && (label.n as number) < 2 ** 50 ? (label.n as number) : 0;
  const matches = !stamped || (n > 0 && sum === digest(JSON.stringify([label, rest])));
  // Las estadísticas faltan porque se ha perdido ese trozo, no porque sea de antes de haberlas: pudieron estar apagadas.
  if ((cut || !matches) && !(isObject(rest.settings) && typeof rest.settings.stats === 'boolean')) read.data.settings.stats = false;
  return {
    ...read,
    raw,
    main,
    intact: !cut && matches && read.bad.length === 0,
    // Los ajustes van detrás de lo conseguido: si faltan, el corte cayó en medio.
    poorer: read.bad.some((damage) => VALUABLE.includes(damage)) || (cut && !isObject(rest.settings)),
    n,
    rank: stamped ? n : Number.MAX_SAFE_INTEGER,
    stamped,
    ...(typeof label.over === 'string' ? { over: label.over } : {}),
    loose: label.loose === true,
    ...(Number.isSafeInteger(label.fork) ? { fork: label.fork as number } : {}),
    joined: Array.isArray(label.joined) ? label.joined.filter((mark): mark is string => typeof mark === 'string') : [],
  };
}

/** Gana la más nueva que esté bien; una dañada solo se prefiere si lo valioso se lee y la otra se ha quedado atrás. */
function choose(found: readonly Found[]): Found | null {
  const real = found.filter((f) => !f.loose);
  const pool = [...(real.length > 0 ? real : found)].sort((a, b) => b.rank - a.rank || Number(b.intact) - Number(a.intact) || Number(b.main) - Number(a.main));
  const newest = pool[0];
  if (!newest) return null;
  const intact = pool.find((f) => f.intact);
  if (intact && newest.rank - intact.rank <= 1) return intact;
  if (!newest.poorer) return newest;
  return intact ?? pool.find((f) => !f.poorer) ?? newest;
}

/** `a` se siguió sin poder leer `b`, y `b` tenía cosas de después de separarse. */
function parted(a: Found, b: Found): boolean {
  return a.fork !== undefined && b.rank > a.fork && !a.joined.includes(digest(b.raw)) && !b.joined.includes(digest(a.raw));
}

/** ¿Hay que juntarlas en vez de quedarse solo con la elegida? En cualquier otro caso, lo gastado sigue gastado. */
function mustJoin(chosen: Found, other: Found): boolean {
  if (chosen.loose || other.loose || chosen.poorer || other.poorer) return false;
  // La elegida no cuadra con su suma: puede tener cualquier número cambiado, y la otra está entera.
  if (chosen.stamped && !chosen.intact && other.intact) return true;
  return (chosen.intact || other.intact) && (parted(chosen, other) || parted(other, chosen));
}

/**
 * Lo mejor de cada una; `a` es la elegida. Campo a campo y sin copiar nada en bloque: así, un dato nuevo de `SaveData` no
 * compila hasta decidir cómo se junta. Juntar otra vez con cualquiera de las dos da lo mismo.
 */
function join(a: Found, b: Found): SaveData {
  const [x, y] = [a.data, b.data];
  const counts = { ...x.state.counts };
  for (const id of PEN_IDS) counts[id] = Math.max(counts[id], y.state.counts[id]);
  const lastPen = x.state.lastPen ?? y.state.lastPen;
  return {
    version: x.version,
    state: {
      coins: Math.max(x.state.coins, y.state.coins),
      counts,
      shopUnlocked: x.state.shopUnlocked || y.state.shopUnlocked,
      luna: x.state.luna || y.state.luna,
      clinic: x.state.clinic || y.state.clinic,
      ...(lastPen ? { lastPen } : {}),
    },
    settings: { ...(a.intact ? x : y).settings, stats: x.settings.stats && y.settings.stats },
    book: {
      seen: [...new Set([...x.book.seen, ...y.book.seen])],
      hinted: x.book.hinted || y.book.hinted,
      page: x.book.page ?? y.book.page,
      opened: x.book.opened || y.book.opened,
    },
    tutorial: {
      offered: x.tutorial.offered || y.tutorial.offered,
      cleanOffered: x.tutorial.cleanOffered || y.tutorial.cleanOffered,
      clinicOffered: x.tutorial.clinicOffered || y.tutorial.clinicOffered,
      rideOffered: x.tutorial.rideOffered || y.tutorial.rideOffered,
    },
    shop: { visits: Math.max(x.shop.visits, y.shop.visits) },
    clinic: { visits: Math.max(x.clinic.visits, y.clinic.visits) },
    // Quién está sucio o malito no es un avance: el de ahora, sin mezclar dos momentos.
    care: x.care,
    horses: { saddleHinted: x.horses.saddleHinted || y.horses.saddleHinted },
    plan: { opened: x.plan.opened || y.plan.opened },
  };
}

/** ¿Se puede guardar? Todo lo valioso tiene que volver a leerse exactamente igual. */
export function isSound(data: SaveData): boolean {
  try {
    const read = readSave(JSON.parse(JSON.stringify(data)));
    if (!read || read.bad.length > 0) return false;
    const [a, b] = [read.data.state, data.state];
    return a.coins === b.coins && a.luna === b.luna && a.clinic === b.clinic && PEN_IDS.every((id) => a.counts[id] === b.counts[id]);
  } catch {
    return false;
  }
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** Lo leído de una clave: `ok: false` es que no se ha podido leer, que no es lo mismo que no haber nada. */
type Reading = { ok: true; raw: string | null } | { ok: false };

async function patientGet(store: KeyValueStore, key: string): Promise<Reading> {
  for (let attempt = 0; ; attempt++) {
    try {
      return { ok: true, raw: await store.get(key) };
    } catch {
      const wait = READ_RETRIES_MS[attempt];
      if (wait === undefined) return { ok: false };
      await sleep(wait);
    }
  }
}

interface Place {
  store: KeyValueStore;
  key: string;
  /** Se ha podido leer lo que había: solo entonces se puede escribir encima. */
  writable: boolean;
}

export class SaveKeeper {
  /** La partida con la que se empieza. */
  data: SaveData = defaultSave();
  private readonly places: readonly [Place, Place];
  private n = 0;
  private over: string | undefined;
  private loose = false;
  private fork: number | undefined;
  private joined: readonly string[] = [];

  private last: SaveData | null = null;
  private pending: SaveData | null = null;
  private running: Promise<void> | null = null;
  private failures = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;

  private readonly troubles = new Set<SaveTrouble>();
  private listener: ((trouble: SaveTrouble) => void) | null = null;

  private constructor(main: KeyValueStore, copy: KeyValueStore) {
    this.places = [{ store: main, key: SAVE_KEY, writable: false }, { store: copy, key: COPY_KEY, writable: false }];
  }

  /** `copy`: el otro sitio del móvil. Nunca falla: si no se puede leer nada, se juega igual y no se pisa nada. */
  static async open(main: KeyValueStore, copy: KeyValueStore = main): Promise<SaveKeeper> {
    const keeper = new SaveKeeper(main, copy);
    await keeper.load();
    return keeper;
  }

  /** Avisa de lo que haya pasado hasta ahora y de lo que pase después, una vez por motivo. */
  listen(listener: (trouble: SaveTrouble) => void): void {
    this.listener = listener;
    for (const trouble of this.troubles) listener(trouble);
  }

  private tell(trouble: SaveTrouble): void {
    if (this.troubles.has(trouble)) return;
    this.troubles.add(trouble);
    try {
      this.listener?.(trouble);
    } catch {
      // Contarlo nunca impide guardar.
    }
  }

  private async load(): Promise<void> {
    const [main] = this.places;
    const readings = await Promise.all(this.places.map((place) => patientGet(place.store, place.key)));
    readings.forEach((reading, i) => (this.places[i]!.writable = reading.ok));
    let unread = readings.some((reading) => !reading.ok);

    const raws = readings.map((reading) => (reading.ok ? reading.raw : null));
    const found = raws.map((raw, i) => (raw === null ? null : examine(raw, i === 0)));
    const [mainFound, copyFound] = found;
    // La principal es justo la que la copia ya continuó: la copia va por delante.
    if (mainFound && copyFound && !mainFound.stamped && copyFound.over === digest(mainFound.raw)) mainFound.rank = 0;
    let chosen = choose(found.filter((f) => f !== null));

    // Sin ninguna de verdad se mira lo más antiguo: lo dañado que se guardó aparte y las partidas de la 1.1.
    if (!chosen || chosen.loose) {
      const loose = chosen;
      const old = await Promise.all([BACKUP_KEY, BACKUP_KEY_2, LEGACY_COINS_KEY, LEGACY_PURCHASES_KEY].map((key) => (main.writable ? patientGet(main.store, key) : Promise.resolve<Reading>({ ok: false }))));
      const [backup, backup2, coins, purchases] = old.map((reading) => (reading.ok ? reading.raw : null));
      // Sin saber si había una partida de antes, escribir la dejaría escondida para siempre.
      if (old.some((reading) => !reading.ok)) {
        unread = true;
        main.writable = false;
      }
      chosen = choose([backup, backup2].flatMap((raw) => (raw ? (examine(raw, false) ?? []) : [])));
      const legacy = chosen ? null : migrateLegacy(coins ?? null, purchases ?? null);
      if (legacy) this.data = legacy;
      else if (!chosen || chosen.loose) chosen = loose;
      if (!legacy && !chosen && (unread || raws.some((raw) => raw !== null))) {
        // Había algo y no se sabe qué: tampoco si las estadísticas estaban apagadas.
        this.data = { ...this.data, settings: { ...this.data.settings, stats: false } };
      }
      if (!chosen && !legacy && raws.some((raw) => raw !== null)) this.tell('perdida');
      if (legacy) this.last = legacy;
    }
    const other = found.find((f) => f && f !== chosen);
    const both = chosen && other && found.includes(chosen) && mustJoin(chosen, other) ? join(chosen, other) : null;
    if (chosen) this.data = this.last = both ?? chosen.data;

    this.loose = unread && (!chosen || chosen.loose);
    // De lo guardado aparte no se sabe por dónde iba: cualquier cosa que haya en el otro sitio cuenta.
    if (unread && chosen && !chosen.loose) this.fork = found.includes(chosen) ? (chosen.fork ?? chosen.n) : 0;
    // Mientras no estén los dos sitios iguales, se recuerda lo que ya va dentro: si uno no se deja escribir, sigue ahí.
    if (unread) this.joined = chosen?.joined ?? [];
    else if (both || found.some((f) => f?.fork !== undefined)) this.joined = found.flatMap((f) => (f ? [digest(f.raw)] : []));
    this.n = Math.max(0, ...found.map((f) => f?.n ?? 0));
    const unstamped = mainFound && !mainFound.stamped ? digest(mainFound.raw) : undefined;
    this.over = unstamped ?? (main.writable ? undefined : chosen?.over);

    if (unread) this.tell('sin-leer');
    if (chosen && !chosen.intact) this.tell('arreglada');
    if (chosen && chosen === copyFound) this.tell('copia');

    const superseded = (f: Found): boolean => (f.loose ? chosen === f : f.intact || (f.stamped && chosen !== null && chosen.intact && chosen.rank >= f.rank));
    const damaged = raws.filter((raw, i): raw is string => raw !== null && !(found[i] && superseded(found[i]!)));
    // Si lo dañado no se puede guardar aparte, se queda donde está.
    if (damaged.length > 0 && !(await this.rescue(damaged))) raws.forEach((raw, i) => (this.places[i]!.writable &&= raw === null || !damaged.includes(raw)));

    // La copia se hace ya, sin esperar a que el niño consiga algo. Un niño nuevo no tiene nada que copiar.
    if (this.last) void this.write(this.last);
  }

  /** Guarda aparte lo dañado, tal cual, sin pisar lo primero que se guardó. */
  private async rescue(raws: readonly string[]): Promise<boolean> {
    const { store } = this.places[0];
    try {
      for (const raw of new Set(raws)) {
        const [first, second] = [await store.get(BACKUP_KEY), await store.get(BACKUP_KEY_2)];
        if (raw === first || raw === second) continue;
        await store.set(first === null ? BACKUP_KEY : BACKUP_KEY_2, raw);
      }
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Guarda en los dos sitios, de uno en uno y siempre lo último. Nunca falla: lo que no se pueda escribir se reintenta.
   * Una partida estropeada en memoria no se escribe: se queda la última buena.
   */
  write(data: SaveData): Promise<void> {
    if (!isSound(data)) {
      this.tell('sin-guardar');
      return Promise.resolve();
    }
    this.last = this.pending = data;
    this.running ??= this.drain();
    return this.running;
  }

  private async drain(): Promise<void> {
    // Varios cambios seguidos se guardan de una vez.
    await Promise.resolve();
    while (this.pending) {
      const data = this.pending;
      this.pending = null;
      const text = seal(data, {
        n: ++this.n,
        ...(this.over ? { over: this.over } : {}),
        ...(this.loose ? { loose: true as const } : {}),
        ...(this.fork !== undefined ? { fork: this.fork } : {}),
        ...(this.joined.length > 0 ? { joined: [...this.joined] } : {}),
      });
      let failed = false;
      for (const place of this.places) {
        if (!place.writable) continue;
        try {
          await place.store.set(place.key, text);
        } catch {
          failed = true;
        }
      }
      if (this.timer !== null) clearTimeout(this.timer);
      this.timer = null;
      if (!failed) this.failures = 0;
      else {
        this.tell('sin-guardar');
        const wait = WRITE_RETRIES_MS[Math.min(this.failures++, WRITE_RETRIES_MS.length - 1)]!;
        this.timer = setTimeout(() => {
          this.timer = null;
          if (this.last) void this.write(this.last);
        }, wait);
      }
    }
    this.running = null;
  }
}
