import { careReward, clean, cure, isDirty, isMudPen, isSick, type CareState } from '../core/care';
import { addCoins, purchase, type GameState, type PurchaseResult } from '../core/economy';
import { resolveFeeding, type FeedResult } from '../core/reactions';
import type { LessonId } from '../core/tutorial';
import { SaveKeeper, isSound } from '../core/saveKeeper';
import { type BookProgress, type ClinicProgress, type HorseProgress, type KeyValueStore, type PlanProgress, type SaveData, type Settings, type ShopProgress, type TutorialProgress } from '../core/save';
import type { FoodId } from '../data/foods';
import { CLINIC_ITEM_ID, LUNA_ITEM_ID, parseExtraItemId } from '../data/shop';
import { PEN_IDS, PENS, findResident, type PenId } from '../data/pens';
import { bus, type EventBus, type GameEvents } from './events';

/** Dónde se guarda que salió el aviso de cada lección. */
const LESSON_OFFER_KEY = { inicio: 'offered', limpieza: 'cleanOffered', clinica: 'clinicOffered', montar: 'rideOffered' } as const satisfies Record<LessonId, keyof TutorialProgress>;

/** Lo que el juego espera al disco: el guardado sigue por su cuenta y el niño no lo nota. */
const PLAY_WAIT_MS = 400;
/** Al salir o irse a segundo plano se espera algo más, pero nunca impide cerrar. */
const LEAVE_WAIT_MS = 2000;

/** Espera a que acabe, como mucho `ms`. */
function atMost(work: Promise<void>, ms: number): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    void work.finally(() => {
      clearTimeout(timer);
      resolve();
    });
  });
}

export class Session {
  private constructor(
    private readonly keeper: SaveKeeper,
    private data: SaveData,
    private readonly events: EventBus<GameEvents>,
  ) {}

  /** `copyStore`: el otro sitio del móvil, para la segunda copia de la partida. */
  static async load(store: KeyValueStore, events: EventBus<GameEvents> = bus, copyStore: KeyValueStore = store): Promise<Session> {
    const keeper = await SaveKeeper.open(store, copyStore);
    return new Session(keeper, keeper.data, events);
  }

  /** Cuenta por el bus lo que haya pasado con el guardado. Se llama con las estadísticas ya escuchando. */
  reportSaveTroubles(): void {
    this.keeper.listen((kind) => this.events.emit('save-trouble', { kind }));
  }

  private persist(): Promise<void> {
    return atMost(this.keeper.write(this.data), PLAY_WAIT_MS);
  }

  get state(): GameState {
    return this.data.state;
  }

  get settings(): Settings {
    return this.data.settings;
  }

  async update(change: (state: GameState) => GameState): Promise<void> {
    const previous = this.data.state;
    const next = change(previous);
    this.data = { ...this.data, state: next };
    if (next.coins !== previous.coins) this.events.emit('coins-changed', { coins: next.coins });
    if (!previous.shopUnlocked && next.shopUnlocked) this.events.emit('shop-unlocked', {});
    for (const penId of PEN_IDS) {
      const before = previous.counts[penId];
      const count = next.counts[penId];
      if (count <= before) continue;
      if (before === 0) this.events.emit('animal-unlocked', { penId });
      else this.events.emit('animal-added', { penId, count, residentId: PENS[penId].residents[count - 1]!.id });
    }
    await this.persist();
  }

  /** Guarda tal cual (p. ej. antes de ir a segundo plano o salir). */
  save(): Promise<void> {
    return atMost(this.keeper.write(this.data), LEAVE_WAIT_MS);
  }

  /** Guarda tras un error, si lo que hay en memoria se volvería a leer sin perder nada. Dice si lo estaba. */
  async saveIfValid(): Promise<boolean> {
    const valid = isSound(this.data);
    if (valid) await this.save();
    return valid;
  }

  earnCoins(amount: number): Promise<void> {
    return this.update((state) => addCoins(state, amount));
  }

  /** Da de comer a un animal concreto. La reacción y las monedas las marca su especie. */
  async feed(residentId: string, foodId: FoodId): Promise<FeedResult> {
    const found = findResident(residentId);
    if (!found) throw new Error(`Residente desconocido: ${residentId}`);
    const result = resolveFeeding(found.resident.species, foodId);
    this.events.emit('animal-fed', { penId: found.penId, residentId, foodId, reaction: result.reaction, coins: result.coins });
    if (result.coins > 0) await this.earnCoins(result.coins);
    return result;
  }

  async buy(itemId: string): Promise<PurchaseResult> {
    const before = this.data.state;
    const result = purchase(before, itemId);
    if (!result.ok) return result;
    await this.update(() => result.state);
    if (itemId === LUNA_ITEM_ID) {
      this.events.emit('pet-bought', { petId: 'luna', cost: before.coins - result.state.coins });
      return result;
    }
    if (itemId === CLINIC_ITEM_ID) {
      this.events.emit('building-bought', { buildingId: 'clinica', cost: before.coins - result.state.coins });
      return result;
    }
    const penId = parseExtraItemId(itemId) ?? (itemId as PenId);
    const arrived = PENS[penId]?.residents[result.state.counts[penId] - 1];
    if (arrived) this.events.emit('purchase', { itemId, penId, residentId: arrived.id, cost: before.coins - result.state.coins });
    return result;
  }

  get book(): BookProgress {
    return this.data.book;
  }

  /** Marca páginas del libro como leídas (ids). */
  async readPages(ids: readonly string[]): Promise<void> {
    const seen = new Set(this.data.book.seen);
    if (ids.every((id) => seen.has(id))) return;
    for (const id of ids) seen.add(id);
    this.data = { ...this.data, book: { ...this.data.book, seen: [...seen] } };
    await this.persist();
  }

  /** Página donde se ha quedado el libro. */
  async setBookPage(id: string): Promise<void> {
    if (this.data.book.page === id) return;
    this.data = { ...this.data, book: { ...this.data.book, page: id } };
    this.events.emit('book-page', { pageId: id });
    await this.persist();
  }

  /** El tendero ya ha contado lo del libro secreto: no lo repite. */
  async markBookHinted(): Promise<void> {
    if (this.data.book.hinted) return;
    this.data = { ...this.data, book: { ...this.data.book, hinted: true } };
    await this.persist();
  }

  get shop(): ShopProgress {
    return this.data.shop;
  }

  /** Animales sucios o malitos y charcos de barro. */
  get care(): CareState {
    return this.data.care;
  }

  /** Cambia la suciedad o las enfermedades: guarda y avisa para repintar el mundo. */
  async setCare(next: CareState): Promise<void> {
    if (next === this.data.care) return;
    this.data = { ...this.data, care: next };
    this.events.emit('care-changed', {});
    await this.persist();
  }

  /** Termina la limpieza: lo deja limpio y paga lo mismo que darle de comer. Si ya estaba limpio, nada (0). */
  async cleanAnimal(residentId: string): Promise<number> {
    const found = findResident(residentId);
    if (!found || !isMudPen(found.penId) || !isDirty(this.data.care, residentId)) return 0;
    const coins = careReward(found.resident.species);
    const wasMuddy = this.data.care.muddy.includes(found.penId);
    await this.setCare(clean(this.data.care, found.penId, residentId));
    this.events.emit('animal-cleaned', { penId: found.penId, residentId, coins });
    if (wasMuddy && !this.data.care.muddy.includes(found.penId)) this.events.emit('puddle-clean', { penId: found.penId });
    await this.earnCoins(coins);
    return coins;
  }

  /** Termina la cura: ya no está malito y paga lo mismo que darle de comer. Si no estaba malito, nada (0). */
  async cureAnimal(residentId: string): Promise<number> {
    const found = findResident(residentId);
    if (!found || !isSick(this.data.care, residentId)) return 0;
    const coins = careReward(found.resident.species);
    await this.setCare(cure(this.data.care, residentId));
    this.events.emit('animal-cured', { penId: found.penId, residentId, coins });
    await this.earnCoins(coins);
    return coins;
  }

  get tutorial(): TutorialProgress {
    return this.data.tutorial;
  }

  get clinicVisits(): ClinicProgress {
    return this.data.clinic;
  }

  /** Una entrada más en la clínica (su botón sale desde la primera). Se cuenta al momento, como la tienda. */
  async countClinicVisit(): Promise<void> {
    this.data = { ...this.data, clinic: { visits: this.data.clinic.visits + 1 } };
    await this.persist();
  }

  /** Una entrada más en la tienda. Se cuenta al momento (antes de guardar): quien llama la lee ya. */
  async countShopVisit(): Promise<void> {
    this.data = { ...this.data, shop: { visits: this.data.shop.visits + 1 } };
    await this.persist();
  }

  /** La mano ya enseñó la silla de montar: no vuelve a salir. */
  async markSaddleHinted(): Promise<void> {
    if (this.data.horses.saddleHinted) return;
    this.data = { ...this.data, horses: { saddleHinted: true } };
    await this.persist();
  }

  /** El mapa del zoo se ha abierto: el botón deja de latir. */
  async markPlanOpened(): Promise<void> {
    if (this.data.plan.opened) return;
    this.data = { ...this.data, plan: { opened: true } };
    await this.persist();
  }

  get plan(): PlanProgress {
    return this.data.plan;
  }

  get horses(): HorseProgress {
    return this.data.horses;
  }

  /** El libro se ha abierto: deja de enseñarse en la tienda. */
  async markBookOpened(): Promise<void> {
    if (this.data.book.opened) return;
    this.data = { ...this.data, book: { ...this.data.book, opened: true } };
    await this.persist();
  }

  /** El aviso de esa lección ya salió: no vuelve a salir solo. */
  async markLessonOffered(lesson: LessonId): Promise<void> {
    const key = LESSON_OFFER_KEY[lesson];
    if (this.data.tutorial[key]) return;
    this.data = { ...this.data, tutorial: { ...this.data.tutorial, [key]: true } };
    await this.persist();
  }

  async updateSettings(change: Partial<Settings>): Promise<void> {
    this.data = { ...this.data, settings: { ...this.data.settings, ...change } };
    this.events.emit('settings-changed', { settings: this.data.settings });
    await this.persist();
  }
}

let current: Session | null = null;

export function setSession(session: Session): void {
  current = session;
}

export function getSession(): Session {
  if (!current) throw new Error('La sesión de juego aún no está cargada');
  return current;
}
