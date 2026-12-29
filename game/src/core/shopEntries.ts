import { ANIMALS, type AnimalId } from '../data/animals';
import { PEN_IDS, PENS, nextResident, penCapacity, type PenId, type ResidentDef } from '../data/pens';
import { CLINIC_COST, CLINIC_ITEM_ID, LUNA_COST, LUNA_ITEM_ID, extraItemId, shopItemForPen } from '../data/shop';
import { isPenOpen, penCount, type GameState } from './economy';

export type ShopEntryStatus = 'buy' | 'owned' | 'full';

interface EntryBase {
  id: string;
  /** Hoja de sprites que se dibuja en la peana: la del animal que llegaría (o la de Luna). */
  look: string;
  cost: number;
  status: ShopEntryStatus;
}

/** Artículo visible en la tienda: un recinto por abrir, "otro animal" para un recinto abierto, o Luna. */
export type ShopEntry =
  | (EntryBase & {
      kind: 'pen' | 'extra';
      penId: PenId;
      /** Especie que se dibuja en la peana: el animal que llegaría (o el último, si ya no cabe más). */
      species: AnimalId;
      /** Solo en extras: animales que hay y máximo del recinto. */
      count?: number;
      max?: number;
    })
  | (EntryBase & { kind: 'pet' })
  /** La clínica: en la peana, una cruz verde en vez de un animal. */
  | (EntryBase & { kind: 'clinic' });

/** Lo que puede ir en una peana: un recinto (su artículo), Luna o la clínica. */
export type StockId = PenId | typeof LUNA_ITEM_ID | typeof CLINIC_ITEM_ID;

function lunaEntry(state: GameState): ShopEntry {
  return { id: LUNA_ITEM_ID, kind: 'pet', look: 'luna', cost: LUNA_COST, status: state.luna ? 'owned' : 'buy' };
}

function clinicEntry(state: GameState): ShopEntry {
  return { id: CLINIC_ITEM_ID, kind: 'clinic', look: 'clinic', cost: CLINIC_COST, status: state.clinic ? 'owned' : 'buy' };
}

function stockEntry(state: GameState, id: StockId): ShopEntry | null {
  if (id === LUNA_ITEM_ID) return lunaEntry(state);
  if (id === CLINIC_ITEM_ID) return clinicEntry(state);
  return entryFor(state, id);
}

/** Artículos que se enseñan a la vez en la tienda de siempre: uno por peana. */
export const SHOP_SLOTS = 5;
/** Peanas de la tienda en 3D: tres detrás y, delante, las otras cuatro. */
export const ROOM_SLOTS = 7;
export const BACK_SLOTS = 3;

/** El animal que se ve en la peana de un recinto: el que llegaría o, si ya no cabe más, el último. */
export const onPedestal = (entry: ShopEntry): ResidentDef | null => {
  if (entry.kind !== 'pen' && entry.kind !== 'extra') return null;
  const { residents } = PENS[entry.penId];
  return entry.kind === 'pen' ? residents[0]! : (nextResident(entry.penId, entry.count ?? 0) ?? residents[residents.length - 1]!);
};

/** El artículo de un recinto: el recinto mientras está cerrado y, abierto, su "otro animal". Null si no vende nada. */
function entryFor(state: GameState, penId: PenId): ShopEntry | null {
  const residents = PENS[penId].residents;
  const count = penCount(state, penId);
  const max = penCapacity(penId);
  const pen = shopItemForPen(penId);
  const first = residents[0]!;
  if (!isPenOpen(state, penId)) {
    return pen ? { id: pen.id, kind: 'pen', penId, species: first.species, look: first.look, cost: pen.cost, status: 'buy' } : null;
  }
  const coming = nextResident(penId, count) ?? residents[residents.length - 1]!;
  const cost = ANIMALS[coming.species].extraCost;
  if (max <= 1 || cost === undefined) {
    // Recinto de un solo animal ya comprado: no hay más que vender.
    return pen ? { id: pen.id, kind: 'pen', penId, species: first.species, look: first.look, cost: pen.cost, status: 'owned' } : null;
  }
  return { id: extraItemId(penId), kind: 'extra', penId, species: coming.species, look: coming.look, cost, status: count >= max ? 'full' : 'buy', count, max };
}

/**
 * Lo que la tienda pone en sus peanas al entrar: como mucho `SHOP_SLOTS` recintos, los de los artículos
 * más baratos que se pueden comprar (recintos por abrir y "otro animal" de los abiertos, mezclados), de
 * menor a mayor precio. Solo cuando quedan menos cosas que peanas, los recintos ya completos rellenan
 * los huecos, para que la tienda no se quede vacía.
 */
export function shopStock(state: GameState): StockId[] {
  const ids: StockId[] = [...PEN_IDS, LUNA_ITEM_ID, CLINIC_ITEM_ID];
  const entries = ids.flatMap((id) => {
    const entry = stockEntry(state, id);
    return entry ? [{ id, entry }] : [];
  });
  // `sort` es estable: a igual precio se queda el orden de los recintos.
  const buyable = entries.filter((e) => e.entry.status === 'buy').sort((a, b) => a.entry.cost - b.entry.cost).slice(0, SHOP_SLOTS);
  // Luna y la clínica compradas no rellenan huecos: no son animales de una peana con AGOTADO.
  const done = entries.filter((e) => e.entry.status !== 'buy' && e.entry.kind !== 'pet' && e.entry.kind !== 'clinic').slice(0, SHOP_SLOTS - buyable.length);
  return [...buyable, ...done].map((e) => e.id);
}

/** El recinto del que se ofrece "otro animal": el de la última compra o, en una partida de antes, el más caro de los abiertos con sitio. */
function penToFill(state: GameState): PenId | null {
  const hasRoom = (id: PenId): boolean => isPenOpen(state, id) && penCount(state, id) < penCapacity(id);
  if (state.lastPen) return hasRoom(state.lastPen) ? state.lastPen : null;
  return PEN_IDS.filter(hasRoom).reduce<PenId | null>((best, id) => (best === null || (PENS[id].cost ?? 0) > (PENS[best].cost ?? 0) ? id : best), null);
}

/**
 * El reparto de las siete peanas (aprobado el 2026-12-28; spec 2026-12-25-sin-leer-design.md §3): Luna, las dos jaulas cerradas más
 * baratas aunque no llegue el dinero, otro animal de la última jaula, un premio para quien ahorra y, el resto, lo más barato. Lo completo
 * solo rellena huecos. Va por orden de peana: las tres de detrás, para lo que se abre; las cuatro de delante, para Luna y los segundos.
 */
export function roomStock(state: GameState): StockId[] {
  const entries = ([...PEN_IDS, LUNA_ITEM_ID, CLINIC_ITEM_ID] as StockId[]).flatMap((id) => {
    const entry = stockEntry(state, id);
    return entry ? [{ id, entry }] : [];
  });
  const buyable = entries.filter((e) => e.entry.status === 'buy').sort((a, b) => a.entry.cost - b.entry.cost);
  const opens = buyable.filter((e) => e.entry.kind === 'pen' || e.entry.kind === 'clinic');
  const chosen = new Set<StockId>();
  if (!state.luna) chosen.add(LUNA_ITEM_ID);
  for (const e of opens.filter((o) => o.entry.kind === 'pen').slice(0, 2)) chosen.add(e.id);
  const more = penToFill(state);
  if (more) chosen.add(more);
  const prize = opens.filter((e) => !chosen.has(e.id) && e.entry.cost <= state.coins).pop();
  if (prize) chosen.add(prize.id);
  // Luna y la clínica compradas no rellenan huecos.
  const done = entries.filter((e) => e.entry.status !== 'buy' && e.entry.kind !== 'pet' && e.entry.kind !== 'clinic');
  for (const e of [...buyable, ...done]) if (chosen.size < ROOM_SLOTS) chosen.add(e.id);

  const isOpening = (id: StockId): boolean => opens.some((e) => e.id === id);
  const back = [...chosen].filter(isOpening).slice(0, BACK_SLOTS);
  const front = [...chosen].filter((id) => !back.includes(id));
  // Sin bastantes jaulas por abrir, detrás va lo último de la lista.
  if (back.length < BACK_SLOTS) back.push(...front.splice(front.length - (BACK_SLOTS - back.length)));
  return [...back, ...front];
}

/**
 * Los artículos de las peanas. `stock` es lo que se puso al entrar en la tienda: mientras se está
 * dentro no cambia, así cada animal sigue en su peana aunque se compre. Si se completa, se queda ahí
 * con su sello AGOTADO en vez de dejar el sitio a otro (que se compraría sin querer con el mismo toque).
 * Lo siguiente sale en la próxima visita.
 */
export function shopEntries(state: GameState, stock: readonly StockId[] = shopStock(state)): ShopEntry[] {
  return stock.flatMap((id) => stockEntry(state, id) ?? []);
}
