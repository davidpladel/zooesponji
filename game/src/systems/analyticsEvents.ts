// game/src/systems/analyticsEvents.ts
import { dayKey, type ActivityFlag } from '../core/activity';
import { isBookComplete } from '../core/book';
import { STARTING_COINS, boughtAnimal, openPens, type GameState } from '../core/economy';
import {
  animalsBucket, bookBucket, coinsBucket, feedsBucket, pagesBucket, part, reachAction, residentName,
  type ActionOf, type Category, type ReachKind, type Step,
} from '../core/eventCatalog';
import { OPEN_KEY, parseOpen, type OpenWindows } from '../core/openWindows';
import { REACH_KEY, addPlay, emptyReach, markEver, markReach, markStep, parseReach, seedSteps, type ReachState } from '../core/reach';
import { lessonStepName } from '../core/tutorial';
import { planPlaceName } from '../core/zooPlan';
import type { BookProgress, KeyValueStore, Settings } from '../core/save';
import { BOOK_BACK_ID } from '../data/book';
import { PEN_IDS, PENS, findResident, penCapacity } from '../data/pens';
import type { AnalyticsHooks } from './analytics';
import type { BookPageKind, EventBus, GameEvents } from './events';

/** Lo que el tracker necesita de `Analytics`. */
export interface EventSink {
  readonly active: boolean;
  event<C extends Category>(category: C, action: ActionOf<C>, name?: string, value?: number): void;
}

export interface TrackerDeps {
  sink: EventSink;
  events: EventBus<GameEvents>;
  store: KeyValueStore;
  now: () => Date;
  state: () => GameState;
  settings: () => Settings;
  book: () => BookProgress;
}

/** Menos de esto en una página es pasar la hoja, no leerla. */
const READ_MS = 1000;
const REACH_SCREENS: readonly string[] = ['tienda', 'libro', 'ajustes', 'tablon', 'clinica'];
/** Nombre en Matomo de lo que se compra que no es un animal: el mismo al mirarlo, al no llegar y al comprarlo. */
const EXTRA_NAMES: Readonly<Record<string, string>> = { clinic: 'edificio/clinica', luna: 'mascota/luna' };
const SETTING_LABELS = [['music', 'musica'], ['sfx', 'sonidos'], ['joystick', 'joystick']] as const;

function zooComplete(state: GameState): boolean {
  return PEN_IDS.every((id) => state.counts[id] >= penCapacity(id));
}

/** Pasos del embudo que una partida ya empezada tiene dados: se apuntan sin avisar, para no falsear tiempos. */
export function knownSteps(state: GameState, book: BookProgress): Step[] {
  const bought = boughtAnimal(state);
  const steps: Step[] = [];
  // Desde el 2026-11-08 se empieza con STARTING_COINS: tener otras monedas (más o menos) es que ya se ha jugado.
  const played = state.coins !== STARTING_COINS || bought || state.luna || state.clinic;
  if (played) steps.push('primer-paso', 'primer-toque-animal', 'primera-ventana', 'primera-comida');
  // Desde el 2026-11-02 la tienda está abierta de inicio: el paso «tienda-abierta» ya no se da (se marca como dado).
  steps.push('tienda-abierta');
  if (bought) steps.push('primera-tienda', 'primera-compra');
  if (book.seen.length > 0) steps.push('primer-libro');
  if (isBookComplete(state)) steps.push('libro-completo');
  if (zooComplete(state)) steps.push('zoo-completo');
  return steps;
}

/**
 * Traduce lo que pasa en el juego (eventos del bus) a eventos del catálogo, y lleva las cuentas que
 * hacen falta para ello: la ventana de comer abierta, la visita a la tienda, la lectura del libro,
 * el rato de juego y el alcance guardado en el dispositivo.
 */
export class GameTracker implements AnalyticsHooks {
  /** `null` si el almacén ha fallado: sin él no se sabe qué es «primera vez» y no se cuenta. */
  private reach: ReachState | null = null;
  private started = false;
  private stretchAt = 0;
  /** Instante en que el juego se fue a segundo plano; `null` en primer plano. */
  private awayAt: number | null = null;
  private feeds = 0;
  private readonly fedAnimals = new Set<string>();
  private readonly controls = new Set<string>();
  private feedWindow: { residentId: string; at: number; given: number } | null = null;
  private shop: { at: number; bought: number; looked: Set<string> } | null = null;
  /** Cuándo empezó el tutorial en marcha (ms), o null. */
  private tutorialAt: number | null = null;
  /** Limpieza o cura abiertas: de quién y desde cuándo (para su tiempo). */
  private cleaning: { residentId: string; at: number } | null = null;
  private curing: { residentId: string; at: number } | null = null;
  private reading: { at: number; read: Set<string>; page: { id: string; kind: BookPageKind; at: number } | null } | null = null;

  /** Cuándo se abrió el mapa del zoo (ms), o null. */
  private planAt: number | null = null;
  /** El cartel del zoo abierto: cuál, desde cuándo y qué hojas suyas ya se han contado. */
  private sign: { name: string; at: number; seen: Set<string> } | null = null;
  /** Lo que quedó abierto cuando se cerró la app la vez anterior: sale al empezar la primera sesión. */
  private pending: OpenWindows | null = null;
  /** Hay algo guardado en `OPEN_KEY` que habrá que borrar. */
  private openSaved = false;

  constructor(private readonly deps: TrackerDeps) {}

  async start(): Promise<void> {
    if (this.started) return;
    this.started = true;
    const { events, store } = this.deps;
    this.stretchAt = this.time();
    // Los avisos se registran antes de esperar al almacén: lo que pase mientras carga no se pierde.
    const on = <K extends keyof GameEvents>(event: K, handler: (payload: GameEvents[K]) => void): void => {
      events.on(event, (payload) => {
        this.safely(() => {
          if (!this.deps.sink.active) {
            // Nada de ventanas a medias de antes de apagar: no deben cerrarse al volver a encender.
            this.feedWindow = null;
            this.shop = null;
            this.reading = null;
            this.cleaning = null;
            this.curing = null;
            this.planAt = null;
            this.sign = null;
            return;
          }
          handler(payload);
        });
      });
    };

    on('animal-tapped', ({ residentId }) => {
      this.send('comer', 'toca-animal', residentName(residentId));
      this.step('primer-toque-animal');
    });
    on('feed-opened', ({ residentId }) => {
      this.feedWindow = { residentId, at: this.time(), given: 0 };
      this.send('comer', 'ventana', residentName(residentId));
      this.step('primera-ventana');
    });
    on('animal-fed', (fed) => this.onFed(fed));
    on('food-missed', ({ residentId, foodId }) => this.send('comer', 'fuera', part(residentName(residentId), foodId)));
    on('feed-closed', () => this.closeFeed());

    on('pen-near', ({ penId, locked }) => {
      this.send('mapa', locked ? 'cerca-cerrado' : 'cerca', penId);
      if (!locked) this.touch('recinto', penId);
    });
    on('locked-tap', ({ penId }) => this.send('mapa', 'toca-cerrado', penId));
    on('shop-locked', ({ missing }) => this.send('mapa', 'tienda-cerrada', undefined, missing));
    on('shop-guide', ({ mode }) => this.send('mapa', 'boton-tienda', mode));
    on('clinic-guide', ({ mode }) => this.send('mapa', 'boton-clinica', mode));
    on('clinic-locked', () => this.send('mapa', 'clinica-cerrada'));
    // Acuario (2.13.0, spec 2026-12-19). La compra, `tiene` y `progreso` salen solos: es un recinto.
    on('aquarium-locked', () => this.send('mapa', 'acuario-cerrado'));
    on('aquarium-opened', ({ dolphins }) => this.send('acuario', 'acuario-entra', undefined, dolphins));
    on('tank-opened', () => this.send('acuario', 'cristal-abre', 'delfines'));
    on('dolphin-ate', ({ residentId, coins }) => this.send('acuario', 'delfin-come', residentName(residentId), coins));
    on('dolphin-played', ({ residentId, toy }) => this.send('acuario', 'delfin-juega', `${residentName(residentId)}/${toy}`));
    on('tank-water-tapped', ({ residentId }) => this.send('acuario', 'agua-toca', residentId ? residentName(residentId) : undefined));
    on('tank-closed', ({ seconds }) => this.send('acuario', 'cristal-fin', 'delfines', seconds));
    on('saddle-hint', ({ residentId }) => this.send('caballos', 'silla-pista', residentName(residentId)));
    on('ride-started', ({ residentId, via }) => this.send('caballos', 'monta', `${residentName(residentId)}/${via}`));
    on('ride-ended', ({ reason, minutes }) => this.send('caballos', 'desmonta', reason, minutes));
    on('squirrel-tapped', () => this.send('parque', 'ardilla-toca'));
    on('luna-tapped', () => this.send('parque', 'luna-toca'));
    on('peacock-tapped', ({ kind, coins }) => this.send('parque', 'pavo-toca', kind, coins));
    on('plan-opened', ({ from }) => {
      this.planAt = this.time();
      this.send('plano', 'plano-abre', from);
    });
    on('plan-go', ({ place, locked }) => {
      this.planAt = null;
      this.send('plano', 'plano-va', planPlaceName(place, locked));
    });
    on('plan-closed', ({ seconds }) => {
      // Con su propia cuenta, que no suma el rato en segundo plano; si no se vio abrir, la que trae el aviso.
      this.sendClosed({ plan: { seconds: this.planAt === null ? seconds : this.secondsSince(this.planAt) } });
      this.planAt = null;
    });
    on('plan-bought', ({ pens }) => {
      this.planAt = this.time();
      this.send('plano', 'plano-compra', undefined, pens);
    });
    on('plan-bought-go', ({ penId }) => this.send('plano', 'plano-compra-va', penId));
    // Carteles (2.14.0): siempre con cuál es. Nada de esto cuenta en el libro.
    on('sign-opened', ({ sign }) => {
      this.sign = { name: sign, at: this.time(), seen: new Set() };
      this.send('cartel', 'cartel-abre', sign);
    });
    on('sign-page', ({ sign, residentId }) => {
      if (this.firstSeen(residentId)) this.send('cartel', 'cartel-pagina', part(sign, residentId));
    });
    on('sign-count', ({ sign, species, owned }) => {
      if (this.firstSeen(`count-${species}`)) this.send('cartel', 'cartel-recuento', part(sign, species), owned);
    });
    on('sign-closed', () => {
      const { sign } = this;
      this.sign = null;
      if (sign) this.sendClosed({ sign: { seconds: this.secondsSince(sign.at), name: sign.name } });
    });
    on('drag-hint', ({ residentId, foodId }) => this.send('comer', 'pista-arrastrar', part(residentName(residentId), foodId)));
    on('control-used', ({ mode }) => {
      if (this.controls.has(mode)) return;
      this.controls.add(mode);
      this.send('mapa', 'control', mode);
      this.step('primer-paso');
    });

    on('shop-unlocked', () => this.step('tienda-abierta'));
    on('shop-opened', () => {
      this.shop = { at: this.time(), bought: 0, looked: new Set() };
      this.step('primera-tienda');
    });
    on('shop-look', ({ itemId }) => {
      if (this.shop?.looked.has(itemId)) return;
      this.shop?.looked.add(itemId);
      this.send('tienda', 'mira', itemId === 'clinic' ? EXTRA_NAMES.clinic : itemId);
    });
    on('shop-denied', ({ itemId, missing }) => this.send('tienda', 'sin-monedas', itemId === 'clinic' ? EXTRA_NAMES.clinic : itemId, missing));
    on('purchase', ({ itemId, penId, residentId, cost }) => {
      if (this.shop) this.shop.bought += 1;
      this.send('tienda', 'compra', part(penId, residentId), cost);
      // El estado del día ya salió al empezar: sin esto, lo comprado hoy se alimenta sin constar como tenido.
      if (itemId === penId) this.send('tiene', 'tiene-recinto', penId, 1);
      this.send('tiene', 'tiene-animal', part(penId, residentId));
      this.step('primera-compra');
      if (zooComplete(this.deps.state())) this.step('zoo-completo');
    });
    // Cada evento lleva su lección (`inicio`, `limpieza`, `clinica`); los de antes, sin nombre, eran de `inicio`.
    on('tutorial-offered', ({ lesson }) => this.send('tutorial', 'tutorial-ofrece', lesson));
    on('tutorial-answered', ({ lesson, learn }) => this.send('tutorial', learn ? 'tutorial-aprende' : 'tutorial-salta', lesson));
    on('tutorial-started', ({ from, lesson }) => {
      // Los segundos son de esa lección, no de todo el encadenado del menú.
      this.tutorialAt = this.time();
      if (from === 'menu') this.send('tutorial', 'tutorial-menu', lesson);
    });
    // Cada paso al que se llega, con los segundos desde el principio: donde se corta la cuenta, ahí se atascan.
    on('tutorial-step', ({ lesson, step }) => this.send('tutorial', 'tutorial-paso', lessonStepName(lesson, step), this.tutorialSeconds()));
    on('tutorial-ended', ({ lesson, done, step }) => {
      if (done) this.send('tutorial', 'tutorial-fin', lesson, this.tutorialSeconds());
      else this.send('tutorial', 'tutorial-deja', lessonStepName(lesson, step), this.tutorialSeconds());
      this.tutorialAt = null;
    });
    on('tutorial-prepared', ({ lesson, residentId, already }) =>
      this.send('tutorial', 'tutorial-prepara', part(lesson, already ? 'ya-estaba' : residentName(residentId))),
    );
    on('pet-bought', ({ petId, cost }) => {
      if (this.shop) this.shop.bought += 1;
      this.send('tienda', 'compra', part('mascota', petId), cost);
      this.send('tiene', 'tiene-extra', part('mascota', petId));
      this.step('primera-compra');
    });
    on('building-bought', ({ buildingId, cost }) => {
      if (this.shop) this.shop.bought += 1;
      this.send('tienda', 'compra', part('edificio', buildingId), cost);
      this.send('tiene', 'tiene-extra', part('edificio', buildingId));
      this.step('primera-compra');
    });

    // Cuidados: el animal con su recinto delante, como al comer.
    on('puddle-muddy', ({ penId }) => this.send('cuidados', 'barro', penId));
    on('animal-soiled', ({ residentId }) => this.send('cuidados', 'mancha', residentName(residentId)));
    on('puddle-clean', ({ penId }) => this.send('cuidados', 'charco-limpio', penId));
    on('clean-opened', ({ residentId }) => {
      this.cleaning = { residentId, at: this.time() };
      this.send('cuidados', 'limpia-abre', residentName(residentId));
    });
    on('animal-cleaned', ({ residentId, coins }) => this.send('cuidados', 'limpia', residentName(residentId), coins));
    on('clean-closed', ({ residentId, done, step }) => {
      const open = this.cleaning;
      this.cleaning = null;
      const seconds = open ? this.secondsSince(open.at) : 0;
      // A medias, en qué paso se quedó: si se atascan siempre en el mismo, es que no se entiende.
      if (!done) this.send('cuidados', 'limpia-deja', part(residentName(residentId), step), seconds);
      this.send('cuidados', 'limpia-tiempo', residentName(residentId), seconds);
    });
    on('animal-sick', ({ residentId }) => this.send('cuidados', 'enferma', residentName(residentId)));
    on('sick-refused', ({ residentId, foodId }) => {
      // Como un «rechaza»: se le dio comida, así que su ventana no cuenta como vacía.
      if (this.feedWindow) this.feedWindow.given += 1;
      this.send('cuidados', 'puaj', part(residentName(residentId), foodId));
    });
    on('clinic-requested', ({ residentId }) => this.send('cuidados', 'cruz', residentName(residentId)));
    on('clinic-opened', ({ sick }) => this.send('cuidados', 'clinica-abre', undefined, sick));
    on('cure-opened', ({ residentId }) => {
      this.curing = { residentId, at: this.time() };
      this.send('cuidados', 'cura-abre', residentName(residentId));
    });
    on('animal-cured', ({ residentId, coins }) => this.send('cuidados', 'cura', residentName(residentId), coins));
    on('cure-closed', ({ residentId, done, doses }) => {
      const open = this.curing;
      this.curing = null;
      if (!done) this.send('cuidados', 'cura-deja', residentName(residentId), doses);
      this.send('cuidados', 'cura-tiempo', residentName(residentId), open ? this.secondsSince(open.at) : 0);
    });

    on('shop-closed', () => {
      const shop = this.shop;
      this.shop = null;
      if (shop) this.sendClosed({ shop: { seconds: this.secondsSince(shop.at), bought: shop.bought } });
    });

    on('book-opened', ({ pageId }) => {
      this.reading = { at: this.time(), read: new Set(), page: null };
      this.send('libro', 'abre', pageId);
      this.step('primer-libro');
    });
    on('book-page-shown', ({ pageId, kind }) => this.showPage(pageId, kind));
    on('book-index', ({ chapter }) => this.send('libro', 'indice', chapter));
    on('book-closed', () => {
      this.leavePage();
      const reading = this.reading;
      this.reading = null;
      if (reading) this.sendClosed({ book: { seconds: this.secondsSince(reading.at), pages: reading.read.size } });
    });

    on('legal-opened', () => this.send('ajustes', 'privacidad'));
    on('quit-asked', () => this.send('ajustes', 'salir-pregunta'));
    on('quit-answered', ({ leave }) => this.send('ajustes', leave ? 'salir-si' : 'salir-no'));
    // Publicidad: el hueco y el tramo de saldo viajan juntos en el nombre, para leer el cruce sin segmentos.
    const adName = (slot: string, balance: number): string => part(slot, coinsBucket(balance));
    on('ad-offered', ({ slot, coins, balance }) => this.send('anuncio', 'anuncio-ofrece', adName(slot, balance), coins));
    on('ad-accepted', ({ slot, balance }) => this.send('anuncio', 'anuncio-acepta', adName(slot, balance)));
    on('ad-declined', ({ slot, balance }) => this.send('anuncio', 'anuncio-no', adName(slot, balance)));
    on('ad-watched', ({ slot, coins, balance }) => this.send('anuncio', 'anuncio-visto', adName(slot, balance), coins));
    on('ad-cut', ({ slot }) => this.send('anuncio', 'anuncio-cortado', slot));
    on('ad-closed', ({ slot, result, seconds }) => this.send('anuncio', 'anuncio-segundos', part(slot, result), seconds));
    on('ad-failed', ({ slot }) => this.send('anuncio', 'anuncio-fallo', slot));
    on('ad-empty', ({ slot }) => this.send('anuncio', 'anuncio-vacio', slot));

    // Tablón: el voto viaja como «votación/opción»; nunca nombres ni textos del servidor.
    on('board-opened', ({ phase }) => this.send('tablon', 'tablon-abre', phase));
    on('poll-notice', ({ poll }) => this.send('tablon', 'tablon-aviso', poll));
    on('board-voted', ({ poll, option }) => this.send('tablon', 'tablon-vota', part(poll, option)));
    on('board-qr', () => this.send('tablon', 'tablon-qr'));
    on('board-offline', () => this.send('tablon', 'tablon-sin-red'));
    on('poll-winner-notice', ({ poll }) => this.send('tablon', 'tablon-aviso-ganadora', poll));
    on('board-zone', ({ zone }) => this.send('tablon', 'tablon-pestana', zone));
    on('board-page', ({ page }) => this.send('tablon', 'tablon-pagina', undefined, page));

    // Guardado de la partida: solo el motivo.
    on('save-trouble', ({ kind }) => this.send('calidad', 'guardado-fallo', kind));

    // Aviso de actualizar: el tipo (pequena, grande o rota) en el nombre; en «luego», las veces aplazadas ya.
    on('space-full', () => this.send('espacio', 'espacio-lleno'));
    on('space-retry', () => this.send('espacio', 'espacio-otra-vez'));
    on('space-freed', () => this.send('espacio', 'espacio-libre'));
    on('update-offered', ({ kind }) => this.send('actualizacion', 'actualizacion-ofrece', kind));
    on('update-accepted', ({ kind }) => this.send('actualizacion', 'actualizacion-acepta', kind));
    on('update-later', ({ kind, deferred }) => this.send('actualizacion', 'actualizacion-luego', kind, deferred));
    on('update-forced', ({ kind }) => this.send('actualizacion', 'actualizacion-obliga', kind));
    on('update-failed', ({ kind }) => this.send('actualizacion', 'actualizacion-fallo', kind));
    on('review-requested', ({ attempt }) => this.send('valoracion', 'valoracion-solicitada', String(attempt)));
    on('review-failed', ({ attempt }) => this.send('valoracion', 'valoracion-fallo', String(attempt)));

    try {
      const saved = parseReach(await store.get(REACH_KEY));
      this.reach = saved ?? seedSteps(emptyReach(this.today()), knownSteps(this.deps.state(), this.deps.book()));
    } catch {
      this.reach = null;
    }
    try {
      const raw = await store.get(OPEN_KEY);
      this.openSaved = Boolean(raw);
      this.pending = parseOpen(raw);
    } catch {
      this.pending = null;
    }
    // Con las estadísticas apagadas no empieza ninguna sesión: se tira aquí, para que no salga si las encienden luego.
    if (!this.deps.sink.active) {
      this.pending = null;
      this.forgetOpen();
    }
  }

  // --- Avisos de Analytics ---

  sessionStarted(flags: readonly ActivityFlag[]): void {
    this.safely(() => {
      // Una ausencia larga vuelve por aquí y no por `resumed`.
      this.skipAway();
      const pending = this.pending;
      this.pending = null;
      this.forgetOpen();
      if (pending && this.deps.sink.active) this.sendClosed(pending);
      this.stretchAt = this.time();
      this.controls.clear();
      this.feeds = 0;
      this.fedAnimals.clear();
      if (this.deps.sink.active && flags.includes('dia')) this.dailyState();
    });
  }

  goingBackground(seconds: number): void {
    this.safely(() => {
      this.awayAt = this.time();
      if (!this.deps.sink.active) return;
      this.saveOpen();
      this.send('sesion', 'rato-comidas', feedsBucket(this.feeds), this.feeds);
      this.send('sesion', 'rato-animales', animalsBucket(this.fedAnimals.size), this.fedAnimals.size);
      this.feeds = 0;
      this.fedAnimals.clear();
      if (this.reach) {
        this.reach = addPlay(this.reach, seconds);
        this.save();
      }
      this.stretchAt = this.time();
    });
  }

  resumed(): void {
    this.safely(() => {
      this.skipAway();
      // La app no se cerró: lo que estaba abierto sigue abierto y contará al cerrarse.
      this.forgetOpen();
      this.stretchAt = this.time();
    });
  }

  screenShown(name: string): void {
    this.safely(() => {
      if (this.deps.sink.active && REACH_SCREENS.includes(name)) this.touch('pantalla', name);
    });
  }

  // --- Por dentro ---

  /**
   * El rato en segundo plano no es tiempo de ventana, de tienda ni de lectura: lo que estuviera abierto
   * empieza tanto más tarde como se haya estado fuera. Una tableta bloqueada horas no hincha las medias.
   */
  private skipAway(): void {
    const since = this.awayAt;
    this.awayAt = null;
    if (since === null) return;
    const away = this.time() - since;
    if (away <= 0) return;
    if (this.feedWindow) this.feedWindow.at += away;
    if (this.shop) this.shop.at += away;
    if (this.cleaning) this.cleaning.at += away;
    if (this.curing) this.curing.at += away;
    if (this.planAt !== null) this.planAt += away;
    if (this.sign) this.sign.at += away;
    if (this.reading) {
      this.reading.at += away;
      if (this.reading.page) this.reading.page.at += away;
    }
  }

  /** ¿Es la primera vez que se ve esa hoja desde que se abrió el cartel? */
  private firstSeen(id: string): boolean {
    if (!this.sign || this.sign.seen.has(id)) return false;
    this.sign.seen.add(id);
    return true;
  }

  /** Cierre de la tienda, el libro, el mapa o un cartel: el normal y el que quedó pendiente al cerrarse la app salen por aquí. */
  private sendClosed({ shop, book, plan, sign }: OpenWindows): void {
    if (shop) {
      this.send('tienda', 'tienda-fin', undefined, shop.seconds);
      if (shop.bought === 0) this.send('tienda', 'tienda-sin-compra');
    }
    if (book) this.send('libro', 'libro-fin', pagesBucket(book.pages), book.seconds);
    if (plan) this.send('plano', 'plano-cierra', undefined, plan.seconds);
    if (sign) this.send('cartel', 'cartel-cierra', sign.name, sign.seconds);
  }

  /** Lo que está abierto ahora mismo, con sus segundos; null si no hay nada. */
  private openNow(): OpenWindows | null {
    const { shop, reading, planAt, sign } = this;
    if (!shop && !reading && planAt === null && !sign) return null;
    const open: OpenWindows = {};
    if (shop) open.shop = { seconds: this.secondsSince(shop.at), bought: shop.bought };
    if (reading) {
      const pages = new Set(reading.read);
      // La página que se estaba mirando cuenta si dio tiempo a leerla. No se manda su «lee»: aún puede seguir leyéndola.
      const page = reading.page;
      if (page?.kind === 'contenido' && this.time() - page.at >= READ_MS) pages.add(page.id);
      open.book = { seconds: this.secondsSince(reading.at), pages: pages.size };
    }
    if (planAt !== null) open.plan = { seconds: this.secondsSince(planAt) };
    if (sign) open.sign = { seconds: this.secondsSince(sign.at), name: sign.name };
    return open;
  }

  private saveOpen(): void {
    const open = this.openNow();
    if (!open) return;
    this.openSaved = true;
    this.store(OPEN_KEY, JSON.stringify(open));
  }

  private forgetOpen(): void {
    if (!this.openSaved) return;
    this.openSaved = false;
    this.store(OPEN_KEY, '');
  }

  private onFed({ residentId, foodId, reaction, coins }: GameEvents['animal-fed']): void {
    const resident = residentName(residentId);
    this.send('comer', reaction, part(resident, foodId), reaction === 'rechaza' ? undefined : coins);
    if (this.feedWindow) this.feedWindow.given += 1;
    this.feeds += 1;
    this.fedAnimals.add(residentId);
    this.touch('animal', resident);
    this.touch('comida', foodId);
    this.step('primera-comida');
    if (reaction !== 'especial' || !this.reach) return;
    const species = findResident(residentId)?.resident.species;
    if (!species) return;
    const combo = part(species, foodId);
    const { state, first } = markEver(this.reach, `especial:${combo}`);
    if (!first) return;
    this.reach = state;
    this.send('alcance', 'vida-especial', combo);
    this.save();
  }

  private closeFeed(): void {
    const open = this.feedWindow;
    this.feedWindow = null;
    if (!open) return;
    const resident = residentName(open.residentId);
    this.send('comer', 'ventana-fin', resident, open.given);
    this.send('comer', 'ventana-tiempo', resident, this.secondsSince(open.at));
    if (open.given === 0) this.send('comer', 'ventana-vacia', resident);
  }

  private showPage(pageId: string, kind: BookPageKind): void {
    // El libro también se abre sin pasar por la estantería (pruebas): la lectura empieza aquí.
    this.reading ??= { at: this.time(), read: new Set(), page: null };
    if (this.reading.page?.id === pageId) return;
    this.leavePage();
    this.reading.page = { id: pageId, kind, at: this.time() };
    if (kind === 'bloqueada') this.send('libro', 'bloqueada', pageId);
    if (pageId === BOOK_BACK_ID) this.step('libro-completo');
  }

  private leavePage(): void {
    const reading = this.reading;
    const page = reading?.page;
    if (!reading || !page) return;
    reading.page = null;
    if (page.kind !== 'contenido') return;
    const ms = this.time() - page.at;
    if (ms < READ_MS) {
      this.send('libro', 'hojea', page.id);
      return;
    }
    this.send('libro', 'lee', page.id, Math.round(ms / 1000));
    reading.read.add(page.id);
    this.touch('pagina', page.id);
  }

  /** Lo que tiene el jugador hoy: el denominador para comparar cada animal solo entre quienes lo tienen. */
  private dailyState(): void {
    const state = this.deps.state();
    const settings = this.deps.settings();
    for (const penId of openPens(state)) {
      this.send('tiene', 'tiene-recinto', penId, state.counts[penId]);
      // Uno por animal: el quinto de un recinto lo tienen menos jugadores que el primero.
      for (const resident of PENS[penId].residents.slice(0, state.counts[penId])) this.send('tiene', 'tiene-animal', part(penId, resident.id));
    }
    if (state.clinic) this.send('tiene', 'tiene-extra', EXTRA_NAMES.clinic);
    if (state.luna) this.send('tiene', 'tiene-extra', EXTRA_NAMES.luna);
    this.send('tiene', 'tiene-saldo', coinsBucket(state.coins));
    this.send('tiene', 'tiene-paginas', bookBucket(this.deps.book().seen.length));
    for (const [key, label] of SETTING_LABELS) this.send('tiene', 'tiene-ajuste', `${label}-${settings[key] ? 'on' : 'off'}`);
  }

  private touch(kind: ReachKind, id: string): void {
    if (!this.reach) return;
    const { state, scopes } = markReach(this.reach, kind, id, this.today());
    if (scopes.length === 0) return;
    this.reach = state;
    for (const scope of scopes) this.send('alcance', reachAction(scope, kind), id);
    this.save();
  }

  private step(step: Step): void {
    if (!this.reach) return;
    const { state, first } = markStep(this.reach, step);
    if (!first) return;
    this.reach = state;
    this.send('embudo', step, undefined, Math.floor((state.playSeconds + this.secondsSince(this.stretchAt)) / 60));
    this.save();
  }

  private save(): void {
    if (this.reach) this.store(REACH_KEY, JSON.stringify(this.reach));
  }

  private store(key: string, value: string): void {
    try {
      void this.deps.store.set(key, value).catch(() => {});
    } catch {
      // Medir nunca rompe el juego.
    }
  }

  /** Medir nunca rompe el juego: lo que falle aquí se descarta. */
  private safely(fn: () => void): void {
    try {
      fn();
    } catch {
      // Descartado a propósito.
    }
  }

  private send<C extends Category>(category: C, action: ActionOf<C>, name?: string, value?: number): void {
    this.deps.sink.event(category, action, name, value);
  }

  /** Segundos desde que empezó el tutorial en marcha. */
  private tutorialSeconds(): number {
    return this.tutorialAt === null ? 0 : Math.round((this.time() - this.tutorialAt) / 1000);
  }

  private time(): number {
    return this.deps.now().getTime();
  }

  private today(): string {
    return dayKey(this.deps.now());
  }

  private secondsSince(at: number): number {
    return Math.max(0, Math.round((this.time() - at) / 1000));
  }
}
