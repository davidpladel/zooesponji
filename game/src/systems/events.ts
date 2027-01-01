import type { RideEnd, RideVia } from '../core/riding';
import type { AdSlot } from '../core/adPacing';
import type { Settings } from '../core/save';
import type { SaveTrouble } from '../core/saveKeeper';
import type { LessonId } from '../core/tutorial';
import type { UpdateKind } from '../core/updatePolicy';
import type { AnimalId, Reaction } from '../data/animals';
import type { FoodId } from '../data/foods';
import type { PenId } from '../data/pens';
import type { PlanFrom, PlanPlace } from '../core/zooPlan';

type Handler<T> = (payload: T) => void;

export class EventBus<E extends object> {
  private readonly handlers = new Map<keyof E, Set<Handler<never>>>();

  on<K extends keyof E>(event: K, handler: Handler<E[K]>): () => void {
    let set = this.handlers.get(event);
    if (!set) {
      set = new Set();
      this.handlers.set(event, set);
    }
    set.add(handler as Handler<never>);
    return () => this.off(event, handler);
  }

  off<K extends keyof E>(event: K, handler: Handler<E[K]>): void {
    this.handlers.get(event)?.delete(handler as Handler<never>);
  }

  emit<K extends keyof E>(event: K, payload: E[K]): void {
    const set = this.handlers.get(event);
    if (!set) return;
    // Copia: permite darse de baja dentro de un handler sin saltarse a otros.
    for (const handler of [...set]) (handler as Handler<E[K]>)(payload);
  }

  clear(): void {
    this.handlers.clear();
  }
}

export type ControlMode = 'toque' | 'joystick' | 'teclado';
export type BookPageKind = 'contenido' | 'bloqueada' | 'paso';

export interface GameEvents {
  'coins-changed': { coins: number };
  'shop-unlocked': Record<string, never>;
  'animal-unlocked': { penId: PenId };
  /** Un residente más en un recinto que ya estaba abierto. */
  'animal-added': { penId: PenId; count: number; residentId: string };
  /** Se ha dado de comer a un residente: su recinto entero lo celebra. */
  'animal-fed': { penId: PenId; residentId: string; foodId: FoodId; reaction: Reaction; coins: number };
  /** Se ha tocado un animal en el mapa: la cuidadora va hacia él. */
  'animal-tapped': { residentId: string };
  'feed-opened': { residentId: string };
  'feed-closed': { residentId: string };
  /** Ha cambiado quién está sucio o malito, o algún charco: el mundo se repinta. */
  'care-changed': Record<string, never>;
  'clean-opened': { residentId: string };
  /** Se cierra la limpieza (acabada o no). */
  'clean-closed': { residentId: string; done: boolean; step: string };
  /** Un animal ha quedado limpio: monedas como al darle de comer. */
  'animal-cleaned': { penId: PenId; residentId: string; coins: number };
  /** Un animal ha pisado el charco de barro y se ha manchado. */
  'animal-soiled': { penId: PenId; residentId: string };
  /** El charco de un recinto se ha puesto de barro. */
  'puddle-muddy': { penId: PenId };
  /** El último sucio del recinto ya está limpio: el charco vuelve a agua. */
  'puddle-clean': { penId: PenId };
  /** Con un animal malito, se ha tocado la cruz: la cuidadora va andando a la clínica. */
  'clinic-requested': { residentId: string };
  /** Se entra en la clínica, con cuántos malitos hay dentro. */
  'clinic-opened': { sick: number };
  'clinic-closed': Record<string, never>;
  'cure-opened': { residentId: string };
  'cure-closed': { residentId: string; done: boolean; doses: number };
  /** Se le ha dado comida a un animal malito: «¡puaj!». */
  'sick-refused': { residentId: string; foodId: FoodId };
  /** Un animal malito ya está curado: monedas como al darle de comer. */
  'animal-cured': { penId: PenId; residentId: string; coins: number };
  /** Un animal se ha puesto malito. */
  'animal-sick': { penId: PenId; residentId: string };
  /** Una comida arrastrada y soltada fuera del animal. */
  'food-missed': { residentId: string; foodId: FoodId };
  /** La cuidadora lleva un rato junto a un recinto. */
  'pen-near': { penId: PenId; locked: boolean };
  'locked-tap': { penId: PenId };
  /** Botón de la tienda del HUD: qué hizo (sacar las huellas, apagarlas o mandar a la cuidadora andando). */
  'shop-guide': { mode: 'huellas' | 'otra-vez' | 'apagar' | 'andando' };
  /** El botón de la clínica (debajo del de la tienda): la cuidadora va andando a ella. */
  'clinic-guide': { mode: 'andando' };
  /** Se pisa la puerta de la clínica sin haberla comprado (sale «La clínica se compra en la tienda»). */
  'clinic-locked': Record<string, never>;
  // Acuario (2.13.0).
  'aquarium-locked': Record<string, never>;
  'aquarium-opened': { dolphins: number };
  'aquarium-closed': Record<string, never>;
  'tank-opened': Record<string, never>;
  'tank-closed': { seconds: number };
  'dolphin-ate': { residentId: string; coins: number };
  'dolphin-played': { residentId: string; toy: 'pelota' | 'aro' };
  /** Se toca el agua de la pecera: el delfín que se acerca (null si todos están ocupados con un juguete). */
  'tank-water-tapped': { residentId: string | null };
  /** Montar a caballo (2.13.0): la mano señala la silla la primera vez, la cuidadora se sube y se baja. */
  'saddle-hint': { residentId: string };
  'ride-started': { residentId: string; via: RideVia };
  'ride-ended': { reason: RideEnd; minutes: number };
  /** Parque (2.13.0): se toca una ardilla; se toca un pavo real (grano y moneda, o solo la cola). */
  'squirrel-tapped': Record<string, never>;
  /** Se toca a Luna en el parque (2.14.0): se pone contenta. */
  'luna-tapped': Record<string, never>;
  'peacock-tapped': { kind: 'grano' | 'cola'; coins: number };
  /** Mapa del zoo (2.13.0): se abre, se toca un sitio (la cuidadora va) o se cierra sin elegir (segundos abierto). */
  /** `from`: por dónde se abre: el botón o cuál de los tableros del parque. */
  'plan-opened': { from?: PlanFrom };
  'plan-go': { place: PlanPlace; locked: boolean };
  'plan-closed': { seconds: number };
  /** El mapa se abre solo al salir de la tienda, con tantos recintos parpadeando, y se toca uno de ellos. */
  'plan-bought': { pens: number };
  'plan-bought-go': { penId: PenId };
  /** Carteles del zoo (2.14.0): se abre uno (`recinto/cabra`, `zona/granja`), se ve la hoja de un animal, el recuento de un tipo, y se cierra. */
  'sign-opened': { sign: string };
  'sign-page': { sign: string; residentId: string };
  'sign-count': { sign: string; species: AnimalId; owned: number };
  'sign-closed': Record<string, never>;
  /** Una comida tocada sin arrastrar: la mano enseña a arrastrarla. */
  'drag-hint': { residentId: string; foodId: FoodId };
  /** Se ha pisado la puerta de la tienda sin monedas suficientes para abrirla. */
  'shop-locked': { missing: number };
  'control-used': { mode: ControlMode };
  'shop-opened': Record<string, never>;
  'shop-look': { itemId: string };
  'shop-denied': { itemId: string; missing: number };
  'purchase': { itemId: string; penId: PenId; residentId: string; cost: number };
  /** Compra de Luna (no es un animal de un recinto). */
  'pet-bought': { petId: 'luna'; cost: number };
  /** Un edificio suelto comprado en la tienda (la clínica). */
  'building-bought': { buildingId: 'clinica'; cost: number };
  /** Tutorial: sale el aviso, se contesta, empieza (desde el aviso o el menú), llega a un paso y acaba (terminado o dejado con la ✕). */
  'tutorial-offered': { lesson: LessonId };
  'tutorial-answered': { lesson: LessonId; learn: boolean };
  'tutorial-started': { from: 'aviso' | 'menu'; lesson: LessonId };
  'tutorial-step': { lesson: LessonId; step: string };
  'tutorial-ended': { lesson: LessonId; done: boolean; step: string };
  /** Se ha ensuciado o puesto malito a un animal para practicar (o ya lo estaba: `already`). */
  'tutorial-prepared': { lesson: 'limpieza' | 'clinica'; residentId: string; already: boolean };
  'shop-closed': Record<string, never>;
  'book-opened': { pageId: string };
  'book-page-shown': { pageId: string; kind: BookPageKind };
  'book-index': { chapter: string };
  'book-closed': Record<string, never>;
  'legal-opened': Record<string, never>;
  'quit-asked': Record<string, never>;
  'quit-answered': { leave: boolean };
  /** El libro se ha abierto por otra página. */
  'book-page': { pageId: string };
  'settings-changed': { settings: Settings };
  /** El guardado de la partida ha fallado o se ha tenido que recuperar (2.14.0). Una vez por motivo y sesión. */
  'save-trouble': { kind: SaveTrouble };
  /** Publicidad con premio (solo Android). `balance`: las monedas que tenía el niño al saltar el panel. */
  'ad-offered': { slot: AdSlot; coins: number; balance: number };
  /** Tocó el botón verde, o la cuenta atrás llegó a cero. */
  'ad-accepted': { slot: AdSlot; balance: number };
  /** Tocó la X. */
  'ad-declined': { slot: AdSlot; balance: number };
  /** Anuncio visto entero: se han pagado `coins`. */
  'ad-watched': { slot: AdSlot; coins: number; balance: number };
  /** Anuncio cerrado antes de tiempo. */
  'ad-cut': { slot: AdSlot };
  /** El anuncio se ha cerrado: cuántos segundos estuvo en pantalla y cómo acabó. */
  'ad-closed': { slot: AdSlot; result: 'visto' | 'cortado'; seconds: number };
  /** El anuncio no se pudo enseñar. */
  'ad-failed': { slot: AdSlot };
  /** Las reglas dejaban ofrecerlo y no había anuncio listo. */
  'ad-empty': { slot: AdSlot };
  /** Aviso arriba en el centro; `icon: 'shop'` añade la tiendita pixelada detrás del texto. */
  /** `place: 'right'` lo pone arriba a la derecha (no tapa la tienda); `ms`: cuánto se ve antes de irse (1800 por defecto);
   * `avoid`: cajas que no debe pisar (el botón de comprar y el globo del tendero). */
  toast: { text: string; icon?: 'shop'; place?: 'right'; ms?: number; avoid?: { x: number; y: number; w: number; h: number }[] };
  /** Comunidad: llegó (o falló) la respuesta del servidor; el tablón y los carteles se ponen al día. */
  'community-updated': Record<string, never>;
  /** Se abre el tablón. `phase`: la de la votación al abrir. */
  'board-opened': { phase: string };
  /** Voto aceptado por el servidor. `changed`: era un cambio de voto. */
  'board-voted': { poll: string; option: string; changed: boolean };
  /** Se ha visto la tarjeta con el QR. */
  'board-qr': Record<string, never>;
  /** El tablón se abrió sin conexión. */
  'board-offline': Record<string, never>;
  /** Ha saltado el aviso de votación nueva. */
  'poll-notice': { poll: string };
  /** Ha saltado el aviso de la ganadora. */
  'poll-winner-notice': { poll: string };
  /** Se cambia de pestaña en el tablón (votar, muro, idea). */
  'board-zone': { zone: string };
  /** Se pasa de página en el muro. `page`: la nueva, desde 1. */
  'board-page': { page: number };
  /** Sale el aviso para actualizar (la ventana suave o la pantalla de bloqueo). */
  'update-offered': { kind: UpdateKind };
  /** Pulsa «actualizar» (en la ventana suave o en el bloqueo). */
  'update-accepted': { kind: UpdateKind };
  /** Pulsa «luego» o «atrás» en la ventana suave. `deferred`: veces aplazadas ya, contando esta. */
  'update-later': { kind: UpdateKind; deferred: number };
  /** Llega la actualización obligatoria (la grande a la tercera, o la rota). */
  'update-forced': { kind: 'grande' | 'rota' };
  /** Play cancela o falla la actualización. */
  'update-failed': { kind: UpdateKind };
  /** No queda sitio en el móvil para guardar: sale la pantalla que no deja jugar. */
  'space-full': Record<string, never>;
  /** Pulsa «mirar otra vez». */
  'space-retry': Record<string, never>;
  /** Ya hay sitio: la pantalla se quita. */
  'space-freed': Record<string, never>;
  /** El juego llama a la API de reseñas de Play (no se sabe si salió la tarjeta ni si valoró). `attempt`: 1 o 2. */
  'review-requested': { attempt: number };
  /** La API de reseñas falla. El niño no ve nada. */
  'review-failed': { attempt: number };
}

export const bus = new EventBus<GameEvents>();
