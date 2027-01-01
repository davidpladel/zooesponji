import { ANIMALS } from '../data/animals';
import { PEN_IDS, PENS, nextResident, type PenId } from '../data/pens';
import { CLINIC_COST, CLINIC_ITEM_ID, LUNA_COST, LUNA_ITEM_ID, SHOP_ITEMS, SHOP_UNLOCK_COINS, getShopItem, parseExtraItemId } from '../data/shop';

export interface GameState {
  readonly coins: number;
  /** Residentes que han llegado a cada recinto (0 = recinto cerrado). */
  readonly counts: Readonly<Record<PenId, number>>;
  readonly shopUnlocked: boolean;
  /** La perrita de la cuidadora, comprada en la tienda. */
  readonly luna: boolean;
  /** La clínica de la plaza, comprada en la tienda: desde entonces los animales pueden ponerse malitos. */
  readonly clinic: boolean;
  /** El recinto en el que se compró el último animal: la tienda ofrece otro de los suyos. Sin él, partida de antes de la 2.14.0. */
  readonly lastPen?: PenId;
}

export type PurchaseError =
  | 'unknown-item'
  | 'shop-locked'
  | 'already-owned'
  | 'not-enough-coins'
  | 'pen-closed'
  | 'pen-full';
export type PurchaseResult = { ok: true; state: GameState } | { ok: false; error: PurchaseError };

export function initialCounts(): Record<PenId, number> {
  const counts = {} as Record<PenId, number>;
  for (const id of PEN_IDS) counts[id] = PENS[id].cost === undefined ? 1 : 0;
  return counts;
}

/** Ha comprado algún animal: algún recinto tiene más de los iniciales. Luna y la clínica no cuentan. */
export function boughtAnimal(state: GameState): boolean {
  const initial = initialCounts();
  return PEN_IDS.some((id) => state.counts[id] > initial[id]);
}

/**
 * Lo más barato que se puede comprar en la tienda nada más empezar: otro residente de un recinto abierto, un
 * recinto nuevo o Luna.
 */
function cheapestAtStart(): number {
  const counts = initialCounts();
  const extras = PEN_IDS.filter((id) => counts[id] > 0).map((id) => {
    const next = nextResident(id, counts[id]);
    return next ? ANIMALS[next.species].extraCost : undefined;
  });
  const costs = [...extras, ...SHOP_ITEMS.map((item) => item.cost), LUNA_COST].filter((c): c is number => c !== undefined);
  return Math.min(...costs);
}

/**
 * Monedas de una partida nueva: justo para comprar algo en la tienda (lo pidió un niño, 2026-11-08). Así la
 * primera visita a la tienda ya sirve para algo.
 */
export const STARTING_COINS = cheapestAtStart();

/** La tienda está abierta desde el principio (2026-11-02): así el tutorial puede llevar hasta ella. */
export function initialState(): GameState {
  return { coins: STARTING_COINS, counts: initialCounts(), shopUnlocked: true, luna: false, clinic: false };
}

export function addCoins(state: GameState, amount: number): GameState {
  if (!Number.isInteger(amount) || amount < 0) {
    throw new Error(`Cantidad de monedas no válida: ${amount}`);
  }
  // Más allá, JavaScript ya no distingue una moneda más o menos.
  const coins = Math.min(Number.MAX_SAFE_INTEGER, state.coins + amount);
  return { ...state, coins, shopUnlocked: state.shopUnlocked || coins >= SHOP_UNLOCK_COINS };
}

export function penCount(state: GameState, id: PenId): number {
  return state.counts[id] ?? 0;
}

export function isPenOpen(state: GameState, id: PenId): boolean {
  return penCount(state, id) > 0;
}

export function openPens(state: GameState): PenId[] {
  return PEN_IDS.filter((id) => isPenOpen(state, id));
}

function withCount(state: GameState, id: PenId, count: number, cost: number): GameState {
  return { ...state, coins: state.coins - cost, counts: { ...state.counts, [id]: count }, lastPen: id };
}

/** El siguiente residente de un recinto ya abierto. Su precio lo marca su especie. */
export function buyExtra(state: GameState, id: PenId): PurchaseResult {
  if (!state.shopUnlocked) return { ok: false, error: 'shop-locked' };
  const count = penCount(state, id);
  if (count === 0) return { ok: false, error: 'pen-closed' };
  const next = nextResident(id, count);
  const cost = next ? ANIMALS[next.species].extraCost : undefined;
  if (!next || cost === undefined) return { ok: false, error: 'pen-full' };
  if (state.coins < cost) return { ok: false, error: 'not-enough-coins' };
  return { ok: true, state: withCount(state, id, count + 1, cost) };
}

/** Luna: se compra una vez y va con la cuidadora para siempre. */
function buyLuna(state: GameState): PurchaseResult {
  if (!state.shopUnlocked) return { ok: false, error: 'shop-locked' };
  if (state.luna) return { ok: false, error: 'already-owned' };
  if (state.coins < LUNA_COST) return { ok: false, error: 'not-enough-coins' };
  return { ok: true, state: { ...state, coins: state.coins - LUNA_COST, luna: true } };
}

/** La clínica: se compra una vez. */
function buyClinic(state: GameState): PurchaseResult {
  if (!state.shopUnlocked) return { ok: false, error: 'shop-locked' };
  if (state.clinic) return { ok: false, error: 'already-owned' };
  if (state.coins < CLINIC_COST) return { ok: false, error: 'not-enough-coins' };
  return { ok: true, state: { ...state, coins: state.coins - CLINIC_COST, clinic: true } };
}

/** Compra un artículo de la tienda: un recinto (`pantera`), un animal extra (`extra-cabra`), a Luna o la clínica. */
export function purchase(state: GameState, itemId: string): PurchaseResult {
  if (itemId === LUNA_ITEM_ID) return buyLuna(state);
  if (itemId === CLINIC_ITEM_ID) return buyClinic(state);
  const extra = parseExtraItemId(itemId);
  if (extra) return buyExtra(state, extra);
  const item = getShopItem(itemId);
  if (!item) return { ok: false, error: 'unknown-item' };
  if (!state.shopUnlocked) return { ok: false, error: 'shop-locked' };
  if (isPenOpen(state, item.penId)) return { ok: false, error: 'already-owned' };
  if (state.coins < item.cost) return { ok: false, error: 'not-enough-coins' };
  return { ok: true, state: withCount(state, item.penId, 1, item.cost) };
}

const AD_REWARD_MIN = 10;

/**
 * Monedas por ver un anuncio: la décima parte del recinto más barato que queda por abrir, con un mínimo.
 * Con todo abierto, la décima parte del más caro. Así el premio crece con el zoo.
 */
export function adReward(state: GameState): number {
  const closed = SHOP_ITEMS.filter((item) => !isPenOpen(state, item.penId)).map((item) => item.cost);
  const base = closed.length > 0 ? Math.min(...closed) : Math.max(...SHOP_ITEMS.map((item) => item.cost));
  return Math.max(AD_REWARD_MIN, Math.round(base / 10));
}
