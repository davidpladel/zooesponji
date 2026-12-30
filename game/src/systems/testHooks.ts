import { t, type StringKey } from '../data/strings';
import type { LessonId } from '../core/tutorial';
import type * as Phaser from 'phaser';
import { getArt } from '../art/art';
import { AD_SLOTS } from '../core/adPacing';
import { COMMUNITY_KEY } from '../core/community';
import { fallSick, makeMuddy, soil, isMudPen, type CareState, type MedicineId } from '../core/care';
import type { CleaningState } from '../core/cleaning';
import { openPens } from '../core/economy';
import type { Vec } from '../core/movement';
import type { Settings, ToggleKey } from '../core/save';
import { BOOK_CHAPTERS } from '../data/book';
import type { FoodId } from '../data/foods';
import { findResident, isPenId, type PenId } from '../data/pens';
import type { AdOfferScene } from '../scenes/AdOfferScene';
import type { BoardScene, BoardZone, PollView } from '../scenes/BoardScene';
import type { CleanScene } from '../scenes/CleanScene';
import type { ClinicScene } from '../scenes/ClinicScene';
import type { AquariumScene } from '../scenes/AquariumScene';
import type { TankScene } from '../scenes/TankScene';
import type { Toy } from '../core/tank';
import { isPageUnlocked } from '../core/book';
import { BOOK_PAGES } from '../data/book';
import type { CureScene } from '../scenes/CureScene';
import type { FeedScene } from '../scenes/FeedScene';
import { PollNoticeScene } from '../scenes/PollNoticeScene';
import type { PlanScene } from '../scenes/PlanScene';
import type { PlanPlace } from '../core/zooPlan';
import type { HudScene } from '../scenes/HudScene';
import type { BookScene } from '../scenes/BookScene';
import type { SignScene } from '../scenes/SignScene';
import { isZoneId, type SignRef } from '../core/signPages';
import type { QuitScene } from '../scenes/QuitScene';
import type { SettingsScene } from '../scenes/SettingsScene';
import type { ShopScene } from '../scenes/ShopScene';
import type { TitleScene } from '../scenes/TitleScene';
import type { TutorialOfferScene } from '../scenes/TutorialOfferScene';
import type { TutorialScene } from '../scenes/TutorialScene';
import type { WorldScene } from '../scenes/WorldScene';
import { getAds } from './ads';
import { startAds } from './adsInstall';
import { getReview } from './review';
import { startReview } from './reviewInstall';
import { getCommunity } from './community';
import { startCommunity } from './communityInstall';
import { createFakePlayUpdater, type PlayUpdateResult } from './appUpdate';
import { getUpdateNotice, startUpdateNotice } from './updateNoticeInstall';
import type { UpdateMemory } from '../core/updatePolicy';
import type { UpdateNoticeScene } from '../scenes/UpdateNoticeScene';
import type { NoSpaceScene } from '../scenes/NoSpaceScene';
import { getSpaceGuard, startSpaceGuard } from './spaceGuardInstall';
import { bus, type GameEvents } from './events';
import { sfx } from './audio';
import { getLanguage, isLanguage } from './language';
import type { Platform } from './platform';
import { getSession } from './session';
import type { TextInfo } from '../core/textCheck';
import type { TouchInfo } from '../core/touchCheck';
import { animating, textReport } from './textReport';
import { touchReport } from './touchReport';

export interface ZooTestApi {
  activeScenes(): string[];
  /** Los textos que se ven en las escenas activas, para el medidor de textos. */
  textReport(): TextInfo[];
  /** Lo que se puede tocar en las escenas activas, para el medidor de botones. */
  touchReport(): TouchInfo[];
  /** Hay animaciones de entrada todavía en marcha (se espera a que acaben antes de medir). */
  animating(): boolean;
  keeperPosition(): Vec | null;
  /** Casilla de la cuidadora (null fuera del mapa). */
  keeperTile(): { x: number; y: number } | null;
  /** Puntos para recorrer a pie todos los caminos o, con `withPens`, el interior de los recintos abiertos. */
  tourWaypoints(maxStep: number, withPens: boolean): { x: number; y: number }[];
  /** Piezas que se pisan dibujadas encima de la cuidadora o de Luna (vacío = bien). */
  walkPropsAbove(): string[];
  tileToScreen(x: number, y: number): Vec | null;
  addCoins(amount: number): Promise<void>;
  /** Compra un artículo sin pasar por la tienda (para llegar rápido a un recinto en las pruebas). */
  buy(itemId: string): Promise<boolean>;
  hudCoinsText(): string | null;
  /** Botones del aviso de aprender a jugar. */
  tutorialOfferPos(which: 'learn' | 'skip'): Vec | null;
  /** Qué lección ofrece el aviso abierto (null si no hay aviso). */
  tutorialOfferLesson(): LessonId | null;
  /** La textura del dibujo del aviso (null si es un emoji). */
  tutorialOfferPicture(): string | null;
  /** Abre el tutorial como el botón Aprender del menú (por defecto, solo la lección de inicio). */
  openTutorial(lessons?: LessonId[]): void;
  /** Paso del tutorial en marcha (null si no lo está). */
  tutorialStep(): string | null;
  /** Lección del tutorial en marcha (null si no lo está). */
  tutorialLesson(): LessonId | null;
  /** La lección en marcha y las que quedan detrás en la cola. */
  tutorialLessons(): LessonId[];
  /** El animal con el que se practica la limpieza o la clínica. */
  tutorialPractice(): string | null;
  /** Dónde está la mano del tutorial, si se ve. */
  tutorialHand(): Vec | null;
  /** Dónde está la ✕ del tutorial. */
  tutorialClosePos(): Vec | null;
  /** ¿Se ve la ✕ del tutorial? (se esconde con la comida abierta) */
  tutorialCloseVisible(): boolean;
  /** ¿El tutorial enseña el bocadillo del borde (sitio del mapa fuera de la pantalla)? */
  tutorialEdgeBubble(): boolean;
  /** Botón de la tienda del HUD: dónde está, si se ve. */
  hudShopButtonPos(): Vec | null;
  /** Botón de la clínica (debajo del de la tienda), o null si no se ve. */
  hudClinicButtonPos(): Vec | null;
  /** ¿Se ve el bocadillo del borde que señala la tienda? */
  hudShopEdgeVisible(): boolean;
  /** El animal que se ha parado a esperar a la cuidadora (null si ninguno). */
  stoppedAnimal(): string | null;
  /** Huellitas de una peana de la tienda (rellenas o no) y lo que ocupan. Null si no lleva. */
  shopPaws(itemId: string): { filled: boolean[]; rect: { x: number; y: number; width: number; height: number } } | null;
  /** Dónde está el bocadillo del borde que señala la tienda (null si no se ve). */
  hudShopEdgePos(): Vec | null;
  /** Aviso de arriba del HUD: texto y si lleva la tiendita. Null si no se ve. */
  hudToast(): { text: string; shopIcon: boolean } | null;
  /** Casillas con huellas de Luna hasta la tienda. */
  shopTrailTiles(): { x: number; y: number }[];
  /** Casillas con huella hasta el animal que señala el tutorial. */
  tutorialTrailTiles(): { x: number; y: number }[];
  /** Ruta que andaría la cuidadora hasta la puerta de la tienda. */
  shopRoute(): { x: number; y: number }[];
  /** Mano que enseña a arrastrar en la ventana de comer (null si no se ve). */
  feedDragHint(): Vec | null;
  /** Dónde está Luna en el mapa (null si no se ha comprado). */
  petPosition(): Vec | null;
  /** Dónde está Luna dentro de la tienda (px del interior). */
  shopPetPosition(): Vec | null;
  /** Dónde está Luna dentro de la clínica, o null. */
  clinicPetPosition(): Vec | null;
  /** El engranaje de ajustes se ve (solo andando por el zoo). */
  hudGearVisible(): boolean;
  openFeed(residentId: string): void;
  /** Prueba del león en 3D: el dibujo que se ve en el recinto y al comer (null = el de siempre). */
  penLion3d(residentId: string): string | null;
  feedLion3d(): string | null;
  /** Dibujo del amigo que sale a saludar al darle de comer (el conejo); null si no hay o es el quieto. */
  feedFriend3d(): string | null;
  keeper3d(): string | null;
  /** Dibujo 3D que lleva Luna donde esté (parque, tienda o clínica); null si no se ve. */
  luna3d(): string | null;
  /** Cura a un animal al momento, sin ir a la clínica. */
  cureResident(residentId: string): Promise<void>;
  /** El dibujo 3D del animal de una camilla de la clínica, y del que se está curando (null = el de siempre). */
  clinicAnimal3d(index: number): string | null;
  cureAnimal3d(): string | null;
  feedTargets(): { animal: Vec; foods: Partial<Record<FoodId, Vec>> } | null;
  /** Suciedad, enfermedades y charcos tal como están guardados. */
  care(): CareState;
  /** Pone de barro el charco de un recinto (sin esperar sus minutos). */
  forceMuddy(penId: PenId): Promise<void>;
  /**
   * Mancha a un animal como si hubiera pisado el barro (pone el charco de barro si no lo estaba). Con `natural`,
   * avisa también como cuando pasa jugando (sonido, estadísticas).
   */
  forceSoil(residentId: string, natural?: boolean): Promise<void>;
  /** Pone malito a un animal (sin esperar al azar). Con `natural`, avisa como cuando pasa jugando. */
  forceSick(residentId: string, natural?: boolean): Promise<void>;
  /** Los últimos efectos de sonido que ha pedido el juego, y vaciarlos. */
  soundsPlayed(): string[];
  clearSounds(): void;
  /** ¿Se ven en el mundo las manchas o la carita de enfermo de un animal? */
  careMarks(residentId: string): { mud: boolean; sick: boolean } | null;
  /** El charco de un recinto en el mundo. */
  puddleOf(penId: PenId): { x: number; y: number; rx: number; ry: number; muddy: boolean } | null;
  /** En la comida de un animal malito: dónde está la cruz (null si aún no ha salido). */
  feedCrossPos(): Vec | null;
  /** Puerta de la clínica en el mapa. */
  clinicDoorTile(): { x: number; y: number } | null;
  /** Acuario (2.13.0): su puerta en el mapa, si sigue cerrado, y entrar sin andar. */
  aquariumDoorTile(): { x: number; y: number } | null;
  /** Montar a caballo (2.13.0): la montura en curso, subirse sin la silla, reloj falso y quién está en el establo. */
  ride(): { residentId: string; via: 'comida' | 'valla'; elapsedMs: number; returning: boolean } | null;
  mount(residentId: string, via: 'comida' | 'valla'): boolean;
  advanceRide(ms: number): void;
  horsesInStable(): string[];
  keeperSpeed(): number;
  /** La silla de la comida (y si salió su mano), la de la valla y el botón de bajarse. */
  feedSaddlePos(): Vec | null;
  feedSaddleHint(): boolean;
  fenceSaddleTile(): { x: number; y: number } | null;
  fenceSaddlePos(): Vec | null;
  dismountButtonPos(): Vec | null;
  /** Parque (2.13.0): ardillas y pavos, sacar una ardilla, dónde tocarlos, reloj falso y traer un pavo cerca. */
  park(): { squirrels: { x: number; y: number; state: string }[]; peacocks: { x: number; y: number; state: string; canFeed: boolean }[] };
  spawnSquirrel(): boolean;
  squirrelScreenPos(): Vec | null;
  peacockScreenPos(i: number): Vec | null;
  advancePark(ms: number): void;
  bringPeacock(i: number): void;
  /** Mapa del zoo (2.13.0). */
  openPlan(): void;
  planButtonPos(): Vec | null;
  planButtonPulsing(): boolean;
  plan(): { places: { place: string; locked: boolean; x: number; y: number; size: number }[]; keeper: { x: number; y: number; riding: boolean } } | null;
  planPlacePos(place: string): Vec | null;
  planClosePos(): Vec | null;
  planOutsidePos(): Vec | null;
  /** Un punto del recinto o edificio de un sitio lejos de su icono. */
  planPlaceCornerPos(place: string): Vec | null;
  /** Los tableros del parque con el mapa dibujado: dónde pisan y su centro en pantalla. */
  mapBoards(): { id: string; x: number; y: number; screen: Vec }[];
  /** Un punto de césped del mapa, fuera de los sitios. */
  planGrassPos(): Vec | null;
  /** Un punto de camino del mapa, lejos de los sitios y de la cuidadora, con su casilla. */
  planPathPos(): { pos: Vec; tile: { x: number; y: number } } | null;
  planOpened(): boolean;
  /** Recintos que parpadean en el mapa abierto. */
  planBlinking(): string[];
  /** Monedas de la partida. */
  coins(): number;
  /** ¿Va sentada en el caballo? (no aparcada dentro de un sitio ni subiéndose) */
  riderSeated(): boolean;
  /** El caballo de la montura: dónde está, si la espera (ella a pie) y si pisa un recinto o la puerta de un edificio. */
  rideHorse(): { x: number; y: number; waiting: boolean; inPen: boolean; pen: string | null; onDoor: boolean } | null;
  /** ¿Se ve la cuidadora a pie? */
  keeperVisible(): boolean;
  /** Cómo se ve la cuidadora montada: el dibujo (`caballos-montada…`) o por capas, y dónde, frente al caballo. */
  riderLook(): {
    piece: string | null;
    horseVisible: boolean;
    riderVisible: boolean;
    x: number;
    horseBottom: number;
    drawnX: number | null;
    drawnBottom: number | null;
    horseFrame: string;
    drawnFrame: string | null;
    /** El dibujo del caballo montado en 3D; null si va con el de siempre. */
    horse3d: string | null;
    /** El dibujo de la jinete en 3D (`pie-…`, `trota-…`, o `silla-…` si el caballo la espera), o null. */
    rider3d: string | null;
    /** ¿Se ve ahora el caballo de siempre, suelto o con ella encima? */
    classic: boolean;
  } | null;
  /** Visitantes a caballo en el establo: los caballos que han montado y los paseos en marcha. */
  visitorRideHorses(): string[];
  visitorRidesNow(): number;
  /** Cómo se ve cada visitante montado ahora (como `riderLook`): su dibujo (`caballos-visitante-…`) o por capas. */
  visitorRideLooks(): NonNullable<ReturnType<ZooTestApi['riderLook']>>[];
  /** Con el parque nuevo: cada visitante, su grupo, dónde está y qué dibujo lleva; y los dos cuidadores. */
  visitors3d(): ReturnType<WorldScene['visitors3d']>;
  staff3d(): ReturnType<WorldScene['staff3d']>;
  /** Ese visitante, con los suyos, va a sentarse a un banco. */
  sendVisitorToBench(who: string): boolean;
  aquariumLocked(): boolean;
  openAquarium(): void;
  /** Dentro del acuario: dónde tocar el cristal y la puerta. */
  aquariumGlassPos(): Vec | null;
  aquariumDoorPos(): Vec | null;
  /** Sala del acuario (revisión de David): visitantes ahora (sitio y aspecto), o null fuera de la sala. */
  aquariumVisitors(): { id: number; spot: number; look: number; phase: string }[] | null;
  /** Adelanta el reloj de la gente de la sala (ms). */
  aquariumAdvanceRoom(ms: number): void;
  /** Delfines del cristal: la hoja de cada uno (null = emoji). */
  aquariumGlassDolphins(): (string | null)[] | null;
  /** Hace saltar a un delfín del cristal; los visitantes reaccionan. */
  aquariumGlassJump(): boolean;
  /** Veces que los visitantes han saltado con carita. */
  aquariumReactions(): number;
  /** La pecera abierta: delfines, juguetes en el agua y dónde tocar. */
  tankDolphins(): string[] | null;
  /** El dibujo, el alto y la ampliación de cada delfín de la pecera. */
  tankDolphinArt(): { key: string; height: number; scale: number }[] | null;
  /** El dibujo que lleva un delfín en 3D (`nada3`, `salta1`…); null si no va en 3D. */
  tankDolphinFrame(id: string): string | null;
  /** Las piezas de la sala del acuario en 3D y si algo se mueve; null, sala de siempre. */
  aquariumRoom(): { pieces: string[]; moving: boolean } | null;
  /** Peces de fondo de la pecera en 3D (0: la de siempre). */
  tankFish(): number | null;
  tankToysInWater(): Toy[] | null;
  tankToyPos(toy: Toy): Vec | null;
  /** El juguete se ve en la bandeja (se puede volver a arrastrar). */
  tankToyOnTray(toy: Toy): boolean | null;
  /** Dónde está ahora un delfín de la pecera. */
  tankDolphinPos(id: string): Vec | null;
  tankAirPos(): Vec | null;
  tankWaterPos(): Vec | null;
  tankClosePos(): Vec | null;
  /** Animaciones del agua en marcha (luz, brillos, burbujas y algas) en la pecera y en el cristal de la sala. */
  tankWaterAnimations(): number;
  aquariumGlassAnimations(): number;
  /** Pone cuántos animales hay en cada recinto (sin pagar) y refresca el zoo. */
  setCounts(counts: Partial<Record<PenId, number>>): Promise<void>;
  /** El aviso de acuario cerrado, sin andar hasta su puerta (medidor de textos). */
  toastAquariumLocked(): void;
  /** Página del libro: bloqueada o no (sin abrir el libro). */
  bookPageState(pageId: string): 'locked' | 'unlocked' | null;
  /** Lo que la partida guarda del libro: por dónde iba y lo ya visto. */
  bookState(): unknown;
  /** Da la clínica como comprada (sin pasar por la tienda ni pagar). */
  giveClinic(): Promise<void>;
  /** Entra en la clínica sin andar hasta su puerta. */
  openClinic(): void;
  /** Quién hay en cada camilla de la clínica abierta. */
  clinicBeds(): (string | null)[] | null;
  /** La clínica por dentro en 3D: piezas puestas y si se mueve algún adorno. Null: sala lisa, o cerrada. */
  clinicRoom(): ReturnType<ClinicScene['roomSeen']>;
  /** Dónde tocar una camilla de la clínica abierta. */
  clinicBedPos(index: number): Vec | null;
  /** En la cura abierta: dosis dadas, y dónde están el animal y las medicinas. */
  cureDoses(): number | null;
  /** Con la clínica abierta: abre la cura de ese animal, sin ir andando a su camilla. */
  openCure(residentId: string): void;
  cureTargets(): { animal: Vec; medicines: Partial<Record<MedicineId, Vec>> } | null;
  /** Abre la limpieza de un animal sin andar hasta él. */
  openClean(residentId: string): void;
  /** Paso de la limpieza abierta (null si no lo está). */
  cleanState(): CleaningState | null;
  /** Dónde están el animal y la herramienta que toca en la limpieza. */
  /** En la limpieza: el dibujo en 3D y cuánto barro lleva; null con el de siempre. */
  cleanAnimal3d(): { name: string; mud: number } | null;
  cleanTargets(): { animal: Vec; tool: Vec | null } | null;
  isFeedBusy(): boolean;
  feedFoodsHome(): boolean;
  openShop(): void;
  shopCardScreenPos(itemId: string): Vec | null;
  shopCardStatus(itemId: string): string | null;
  shopPedestals(): ReturnType<ShopScene['pedestalsSeen']>;
  shopBubble(): string | null;
  shopDoorScreenPos(): Vec | null;
  shopKeeperScreenPos(): Vec | null;
  shopBuyBubblePos(): Vec | null;
  shopBuyBubbleRect(): { x: number; y: number; w: number; h: number } | null;
  shopBubbleRect(): { x: number; y: number; w: number; h: number } | null;
  /** Lo que ocupa cada animal de las peanas de la tienda. */
  shopAnimalRects(): { x: number; y: number; w: number; h: number }[];
  shopBubbleAbove(): boolean;
  /** El tendero dice el mensaje `key` (con `params`), para revisar todos sus mensajes. */
  shopSay(key: string, params?: Record<string, number>): void;
  hudToastRect(): { x: number; y: number; w: number; h: number } | null;
  /** Lanza un aviso normal de arriba (sin colocación especial). */
  emitToast(text: string): void;
  shopHintVisible(): boolean;
  shopActiveItem(): string | null;
  shopBookPos(): Vec | null;
  shopBookOut(): boolean;
  /** El libro está a la vista parpadeando (3.ª visita sin haberlo abierto). */
  shopBookNotice(): boolean;
  /** Lo que se ve en la tienda en 3D; null con la de siempre o la lisa. */
  shopRoom(): ReturnType<ShopScene['roomSeen']>;
  bookPage(): string | null;
  bookText(): string | null;
  bookNext(): void;
  /** Abre el libro por una página, sin pasar por la estantería de la tienda. */
  openBook(page?: string): void;
  /** Carteles del zoo: abrir uno, dónde está en pantalla, sus hojas, la abierta y, si es un recuento, sus dibujos. */
  openSign(kind: SignRef['kind'], id: string): void;
  signPos(kind: SignRef['kind'], id: string): Vec | null;
  signPages(): string[];
  signPage(): string | null;
  signText(): string | null;
  signNext(): void;
  signCount(): ReturnType<SignScene['countSheet']>;
  /** Con el índice abierto: dónde tocar para abrir un capítulo. */
  bookIndexPos(chapter: string): Vec | null;
  unlocked(): string[];
  /** Simula el botón atrás de Android; devuelve la acción aplicada. */
  back(): Promise<string>;
  /** Provoca un error no controlado (para probar la pantalla de error). */
  crash(): void;
  openSettings(): void;
  settingsTogglePos(key: ToggleKey): Vec | null;
  settings(): Settings;
  /** Idioma activo: 'es' o 'en'. */
  language(): string;
  titlePlayLabel(): string | null;
  titlePlayPos(): Vec | null;
  settingsLanguagePos(): Vec | null;
  settingsLanguageOptionPos(lang: string): Vec | null;
  settingsLanguageLabel(): string | null;
  settingsCredits(): string | null;
  settingsButtonPos(key: 'learn' | 'privacy' | 'quit'): Vec | null;
  /** Con «¿Salir?» abierto: dónde está el botón de seguir jugando. */
  quitStayPos(): Vec | null;
  counts(): Record<PenId, number>;
  animalsInPen(penId: PenId): number;
  /** Manda a la cuidadora a dar de comer a un animal (lo mismo que tocarlo). */
  feedResident(residentId: string): boolean;
  residentScreenPos(residentId: string): Vec | null;
  keeperInPen(penId: PenId): boolean;
  visitorsInPen(penId: PenId): number;
  /** Un visitante aparece delante de la puerta del recinto y entra a acariciar. Con la vista nueva, `who` (y los suyos). */
  sendVisitorInside(penId: PenId, who?: string): boolean;
  petHearts(): number;
  goToTile(x: number, y: number): boolean;
  artMode(): boolean;
  gateApproachTile(penId: string): { x: number; y: number } | null;
  /** ¿Cae esa casilla dentro del recinto? */
  tileInPen(penId: string, x: number, y: number): boolean;
  shopDoorTile(): { x: number; y: number } | null;
  /** Centra la cámara en una casilla (deja de seguir a la cuidadora). */
  lookAtTile(x: number, y: number): void;
  spawnTile(): { x: number; y: number } | null;
  /** Monta la publicidad con un proveedor falso. `outcome`: qué pasa al enseñar el anuncio; `ready`: si hay anuncio que cargar. */
  /** Monta la valoración con un Play falso: `ok` termina en seguida, `fallo` rechaza, `colgada` no contesta nunca. */
  reviewFake(result: 'ok' | 'fallo' | 'colgada', playSeconds?: number): Promise<void>;
  /** Suma segundos de juego a la valoración. */
  reviewAdvance(seconds: number): void;
  /** Marca el aviso del tutorial como ya ofrecido (como si se hubiera saltado). */
  tutorialOffered(): Promise<void>;
  /** Veces que se ha llamado al Play falso. */
  reviewCalls(): number;
  /** La tarjeta (falsa) está abierta. */
  reviewOpen(): boolean;
  adsFake(outcome: 'visto' | 'cortado' | 'fallo', ready?: boolean): Promise<void>;
  /** Hace pasar segundos de juego para la publicidad y espera a que terminen las cargas. */
  adsAdvance(seconds: number): Promise<void>;
  /** Con el panel del anuncio abierto: dónde están el botón verde y la X. */
  adOfferPos(key: 'yes' | 'no'): Vec | null;
  adOfferAmount(): number | null;
  /** Si se ve la X de la tienda (aunque la tienda esté en pausa debajo del panel del anuncio). */
  shopCloseVisible(): boolean;
  /** Toca la X y, en el mismo instante, la pantalla cambia de tamaño (como al volver de un anuncio a pantalla completa). */
  adOfferDeclineAndResize(): void;
  /** Milisegundos que quedan de cuenta atrás; `null` si no hay panel o no la tiene. */
  adOfferCountdown(): number | null;
  /** Nombres de los eventos de estadísticas que ha emitido el juego, en orden. */
  busLog(): string[];
  /** Monta el tablón contra un servidor (en las pruebas, uno falso con `page.route`). */
  communityStart(baseUrl: string): Promise<void>;
  communityPhase(): string | null;
  /** Vuelve a pedir el estado al servidor (como hace el tablón), sin reiniciar nada más. */
  communityRefresh(): Promise<void>;
  /** Aviso de actualizar con un Play falso (en el navegador no hay Play). `results`: lo que devuelve cada intento (el último se repite). */
  updateFake(o?: { available?: boolean; allowed?: boolean; versionCode?: number; results?: PlayUpdateResult[]; today?: string }): void;
  /** Cambia el día del móvil que ve el aviso (`AAAA-MM-DD`). */
  updateSetToday(day: string): void;
  updateCheck(): Promise<void>;
  updateState(): { mode: 'suave' | 'bloqueo' | null; memory: UpdateMemory | null; immediate: PlayUpdateResult[] };
  updatePos(key: 'yes' | 'no' | 'exit'): Vec | null;
  /** Sitio libre de mentira, en bytes (`null` = el móvil no contesta), y se mira al momento. */
  spaceFake(bytes: number | null): Promise<void>;
  /** Como volver al juego desde otra app, con otro sitio libre. */
  spaceBack(bytes: number | null): Promise<void>;
  spacePos(key: 'retry' | 'exit'): Vec | null;
  updateTitleFit(): { width: number; max: number; size: number } | null;
  boardTile(): { x: number; y: number } | null;
  boardScreenPos(): Vec | null;
  boardSparkling(): boolean;
  openBoard(): void;
  boardView(): PollView | null;
  boardZone(): BoardZone | null;
  boardZonePos(zone: BoardZone): Vec | null;
  boardOptionPos(id: string): Vec | null;
  boardConfirmPos(): Vec | null;
  boardChangePos(): Vec | null;
  boardPicked(): string | null;
  pollNoticePos(key: 'yes' | 'no'): Vec | null;
  /** Con el tablón abierto, la pantalla cambia de tamaño (girar el móvil). */
  boardResize(): void;
}

declare global {
  interface Window {
    __ZOO__?: ZooTestApi;
    /** Solo en desarrollo, para depurar desde la consola. */
    __GAME__?: Phaser.Game;
  }
}

/** Solo en desarrollo: API para Playwright y depuración. Nunca en la build de producción. */
/** Play falso del aviso de actualizar: día que ve y lo que ha devuelto cada intento. */
let updateToday = '2026-11-20';
const updateCalls: PlayUpdateResult[] = [];

export function installTestHooks(game: Phaser.Game, platform: Platform): void {
  if (!import.meta.env.DEV) return;

  const activeScene = <T extends Phaser.Scene>(key: string): T | null =>
    game.scene.isActive(key) ? (game.scene.getScene(key) as T) : null;

  const logged: (keyof GameEvents)[] = [
    'animal-tapped', 'feed-opened', 'animal-fed', 'food-missed', 'feed-closed', 'pen-near', 'locked-tap', 'shop-locked',
    'control-used', 'shop-opened', 'shop-look', 'shop-denied', 'purchase', 'shop-closed', 'book-opened', 'book-page-shown',
    'book-index', 'book-closed', 'legal-opened', 'quit-asked', 'quit-answered',
    'review-requested', 'review-failed', 'ad-offered', 'ad-accepted', 'ad-declined', 'ad-watched', 'ad-cut', 'ad-failed', 'ad-empty', 'ad-closed',
    'board-opened', 'board-voted', 'board-qr', 'board-offline', 'poll-notice', 'poll-winner-notice',
    'update-offered', 'update-accepted', 'update-later', 'update-forced', 'update-failed',
    'space-full', 'space-retry', 'space-freed',
    'tutorial-offered', 'tutorial-answered', 'tutorial-started', 'tutorial-step', 'tutorial-ended', 'tutorial-prepared',
    'plan-opened', 'plan-go', 'plan-closed', 'plan-bought', 'plan-bought-go',
    'sign-opened', 'sign-page', 'sign-count', 'sign-closed',
    'saddle-hint', 'ride-started', 'ride-ended', 'squirrel-tapped', 'luna-tapped', 'peacock-tapped',
    'aquarium-locked', 'aquarium-opened', 'aquarium-closed', 'tank-opened', 'tank-closed', 'dolphin-ate', 'dolphin-played', 'tank-water-tapped',
  ];
  const busLog: string[] = [];
  let reviewCalls = 0;
  let freeBytes: number | null = null;
  for (const name of logged) bus.on(name, () => busLog.push(name));

  window.__GAME__ = game;
  window.__ZOO__ = {
    activeScenes: () => game.scene.getScenes(true).map((scene) => scene.scene.key),
    textReport: () => textReport(game),
    touchReport: () => touchReport(game),
    animating: () => animating(game),
    keeperPosition: () => activeScene<WorldScene>('World')?.keeperPosition() ?? null,
    keeperTile: () => activeScene<WorldScene>('World')?.keeperTile() ?? null,
    tourWaypoints: (maxStep, withPens) => game.scene.getScene<WorldScene>('World').tourWaypoints(maxStep, withPens),
    walkPropsAbove: () => activeScene<WorldScene>('World')?.walkPropsAbove() ?? [],
    tileToScreen: (x, y) => activeScene<WorldScene>('World')?.tileToScreen({ x, y }) ?? null,
    addCoins: (amount) => getSession().earnCoins(amount),
    buy: async (itemId) => {
      const result = await getSession().buy(itemId);
      game.scene.getScene<WorldScene>('World').refresh();
      return result.ok;
    },
    petPosition: () => (game.scene.isActive('World') || game.scene.isPaused('World') ? game.scene.getScene<WorldScene>('World').petPosition() : null),
    shopPetPosition: () => activeScene<ShopScene>('Shop')?.petPosition() ?? null,
    clinicPetPosition: () => activeScene<ClinicScene>('Clinic')?.petPosition() ?? null,
    tutorialOfferPos: (which) => {
      const offer = activeScene<TutorialOfferScene>('TutorialOffer');
      return (which === 'learn' ? offer?.learnPos() : offer?.skipPos()) ?? null;
    },
    tutorialOfferLesson: () => activeScene<TutorialOfferScene>('TutorialOffer')?.currentLesson() ?? null,
    tutorialOfferPicture: () => activeScene<TutorialOfferScene>('TutorialOffer')?.pictureTexture() ?? null,
    openTutorial: (lessons) => {
      if (game.scene.isActive('Tutorial')) game.scene.stop('Tutorial');
      game.scene.start('Tutorial', { from: 'menu', lessons });
    },
    tutorialStep: () => activeScene<TutorialScene>('Tutorial')?.currentStep() ?? null,
    tutorialLesson: () => activeScene<TutorialScene>('Tutorial')?.currentLesson() ?? null,
    tutorialLessons: () => activeScene<TutorialScene>('Tutorial')?.lessons() ?? [],
    tutorialPractice: () => activeScene<TutorialScene>('Tutorial')?.practiceResident() ?? null,
    tutorialClosePos: () => activeScene<TutorialScene>('Tutorial')?.closePos() ?? null,
    tutorialHand: () => activeScene<TutorialScene>('Tutorial')?.handPos() ?? null,
    tutorialCloseVisible: () => activeScene<TutorialScene>('Tutorial')?.closeVisible() ?? false,
    tutorialEdgeBubble: () => activeScene<TutorialScene>('Tutorial')?.edgeBubbleVisible() ?? false,
    hudShopButtonPos: () => {
      const hud = activeScene<HudScene>('Hud');
      return hud?.shopButtonVisible() ? hud.shopButtonPos() : null;
    },
    hudClinicButtonPos: () => activeScene<HudScene>('Hud')?.clinicButtonPos() ?? null,
    stoppedAnimal: () => activeScene<WorldScene>('World')?.stoppedAnimal() ?? null,
    shopPaws: (itemId) => activeScene<ShopScene>('Shop')?.pawsOf(itemId) ?? null,
    hudShopEdgePos: () => activeScene<HudScene>('Hud')?.shopEdgePos() ?? null,
    hudShopEdgeVisible: () => activeScene<HudScene>('Hud')?.shopEdgeVisible() ?? false,
    hudToast: () => activeScene<HudScene>('Hud')?.toastShown() ?? null,
    hudToastRect: () => activeScene<HudScene>('Hud')?.toastRect() ?? null,
    emitToast: (text) => bus.emit('toast', { text }),
    shopTrailTiles: () => activeScene<WorldScene>('World')?.shopTrailTiles() ?? [],
    tutorialTrailTiles: () => activeScene<WorldScene>('World')?.residentTrailTiles() ?? [],
    shopRoute: () => activeScene<WorldScene>('World')?.shopRoute() ?? [],
    feedDragHint: () => activeScene<FeedScene>('Feed')?.dragHintPos() ?? null,
    hudCoinsText: () => activeScene<HudScene>('Hud')?.coinsLabel() ?? null,
    hudGearVisible: () => activeScene<HudScene>('Hud')?.gearVisible() ?? false,
    openFeed: (residentId) => {
      if (game.scene.isActive('World')) game.scene.pause('World');
      game.scene.start('Feed', { residentId });
    },
    penLion3d: (residentId) => game.scene.getScene<WorldScene>('World').penLion3d(residentId),
    luna3d: () => (activeScene<ShopScene>('Shop') ?? activeScene<ClinicScene>('Clinic') ?? activeScene<WorldScene>('World'))?.luna3d() ?? null,
    keeper3d: () => activeScene<WorldScene>('World')?.keeper3d() ?? null,
    feedLion3d: () => activeScene<FeedScene>('Feed')?.lion3d() ?? null,
    feedFriend3d: () => activeScene<FeedScene>('Feed')?.friend3d() ?? null,
    feedTargets: () => activeScene<FeedScene>('Feed')?.targetsOnScreen() ?? null,
    care: () => getSession().care,
    forceMuddy: async (penId) => {
      if (isMudPen(penId)) await getSession().setCare(makeMuddy(getSession().care, penId));
    },
    forceSoil: async (residentId, natural) => {
      const penId = findResident(residentId)?.penId;
      if (!penId || !isMudPen(penId)) return;
      await getSession().setCare(soil(makeMuddy(getSession().care, penId), penId, residentId));
      if (natural) bus.emit('animal-soiled', { penId, residentId });
    },
    forceSick: async (residentId, natural) => {
      await getSession().setCare(fallSick(getSession().care, residentId));
      const penId = findResident(residentId)?.penId;
      if (natural && penId) bus.emit('animal-sick', { penId, residentId });
    },
    soundsPlayed: () => [...sfx.recent],
    clearSounds: () => {
      sfx.recent.length = 0;
    },
    careMarks: (residentId) => game.scene.getScene<WorldScene>('World').careMarks(residentId),
    puddleOf: (penId) => game.scene.getScene<WorldScene>('World').puddleOf(penId),
    feedCrossPos: () => activeScene<FeedScene>('Feed')?.crossScreenPos() ?? null,
    clinicDoorTile: () => game.scene.getScene<WorldScene>('World').clinicDoorTile(),
    aquariumDoorTile: () => game.scene.getScene<WorldScene>('World').aquariumDoorTile(),
    ride: () => game.scene.getScene<WorldScene>('World').riding(),
    mount: (residentId, via) => game.scene.getScene<WorldScene>('World').mount(residentId, via),
    advanceRide: (ms) => game.scene.getScene<WorldScene>('World').advanceRide(ms),
    horsesInStable: () => game.scene.getScene<WorldScene>('World').horsesInStable(),
    keeperSpeed: () => game.scene.getScene<WorldScene>('World').keeperSpeed(),
    feedSaddlePos: () => activeScene<FeedScene>('Feed')?.saddleScreenPos() ?? null,
    feedSaddleHint: () => activeScene<FeedScene>('Feed')?.saddleHintShown() ?? false,
    fenceSaddleTile: () => game.scene.getScene<WorldScene>('World').fenceSaddleTile(),
    fenceSaddlePos: () => game.scene.getScene<WorldScene>('World').fenceSaddleScreenPos(),
    visitorRideHorses: () => game.scene.getScene<WorldScene>('World').visitorRideHorses(),
    visitorRidesNow: () => game.scene.getScene<WorldScene>('World').visitorRidesNow(),
    visitorRideLooks: () => game.scene.getScene<WorldScene>('World').visitorRideLooks(),
    visitors3d: () => activeScene<WorldScene>('World')?.visitors3d() ?? [],
    staff3d: () => activeScene<WorldScene>('World')?.staff3d() ?? [],
    sendVisitorToBench: (who) => activeScene<WorldScene>('World')?.sendVisitorToBench(who) ?? false,
    riderSeated: () => game.scene.getScene<WorldScene>('World').riderSeated(),
    rideHorse: () => game.scene.getScene<WorldScene>('World').rideHorse(),
    keeperVisible: () => game.scene.getScene<WorldScene>('World').keeperVisible(),
    riderLook: () => game.scene.getScene<WorldScene>('World').riderLook(),
    park: () => game.scene.getScene<WorldScene>('World').parkSnapshot(),
    spawnSquirrel: () => game.scene.getScene<WorldScene>('World').spawnSquirrel(),
    squirrelScreenPos: () => game.scene.getScene<WorldScene>('World').squirrelScreenPos(),
    peacockScreenPos: (i) => game.scene.getScene<WorldScene>('World').peacockScreenPos(i),
    advancePark: (ms) => game.scene.getScene<WorldScene>('World').advancePark(ms),
    bringPeacock: (i) => game.scene.getScene<WorldScene>('World').bringPeacock(i),
    openPlan: () => game.scene.getScene<WorldScene>('World').openPlan(),
    planButtonPos: () => activeScene<HudScene>('Hud')?.planButtonPos() ?? null,
    planButtonPulsing: () => activeScene<HudScene>('Hud')?.planButtonPulsing() ?? false,
    plan: () => activeScene<PlanScene>('Plan')?.snapshot() ?? null,
    planPlacePos: (place) => activeScene<PlanScene>('Plan')?.placeScreenPos(place as PlanPlace) ?? null,
    planClosePos: () => activeScene<PlanScene>('Plan')?.closeScreenPos() ?? null,
    planOutsidePos: () => activeScene<PlanScene>('Plan')?.outsidePos() ?? null,
    planPlaceCornerPos: (place) => activeScene<PlanScene>('Plan')?.placeCornerPos(place as PlanPlace) ?? null,
    mapBoards: () => game.scene.getScene<WorldScene>('World').mapBoardSpots(),
    planGrassPos: () => activeScene<PlanScene>('Plan')?.grassScreenPos() ?? null,
    planPathPos: () => activeScene<PlanScene>('Plan')?.pathScreenPos() ?? null,
    planOpened: () => getSession().plan.opened,
    planBlinking: () => activeScene<PlanScene>('Plan')?.blinking() ?? [],
    coins: () => getSession().state.coins,
    dismountButtonPos: () => activeScene<HudScene>('Hud')?.dismountButtonPos() ?? null,
    aquariumLocked: () => getSession().state.counts.acuario === 0,
    openAquarium: () => game.scene.getScene<WorldScene>('World').openAquarium(),
    aquariumGlassPos: () => activeScene<AquariumScene>('Aquarium')?.glassScreenPos() ?? null,
    aquariumDoorPos: () => activeScene<AquariumScene>('Aquarium')?.doorScreenPos() ?? null,
    aquariumVisitors: () => activeScene<AquariumScene>('Aquarium')?.roomVisitors() ?? null,
    aquariumAdvanceRoom: (ms) => activeScene<AquariumScene>('Aquarium')?.advanceRoom(ms),
    aquariumGlassDolphins: () => activeScene<AquariumScene>('Aquarium')?.glassDolphinKeys() ?? null,
    aquariumGlassJump: () => activeScene<AquariumScene>('Aquarium')?.glassJump() ?? false,
    aquariumReactions: () => activeScene<AquariumScene>('Aquarium')?.visitorReactions() ?? 0,
    tankDolphins: () => activeScene<TankScene>('Tank')?.dolphinIds() ?? null,
    tankDolphinArt: () => activeScene<TankScene>('Tank')?.dolphinArt() ?? null,
    tankDolphinFrame: (id) => activeScene<TankScene>('Tank')?.dolphinFrame(id) ?? null,
    tankFish: () => activeScene<TankScene>('Tank')?.fishCount() ?? null,
    aquariumRoom: () => activeScene<AquariumScene>('Aquarium')?.room3d() ?? null,
    tankToysInWater: () => activeScene<TankScene>('Tank')?.toysInWater() ?? null,
    tankToyPos: (toy) => activeScene<TankScene>('Tank')?.toyTrayPos(toy) ?? null,
    tankToyOnTray: (toy) => activeScene<TankScene>('Tank')?.toyOnTray(toy) ?? null,
    tankDolphinPos: (id) => activeScene<TankScene>('Tank')?.dolphinPos(id) ?? null,
    tankAirPos: () => activeScene<TankScene>('Tank')?.airPos() ?? null,
    tankWaterPos: () => activeScene<TankScene>('Tank')?.waterPos() ?? null,
    tankClosePos: () => activeScene<TankScene>('Tank')?.closePos() ?? null,
    tankWaterAnimations: () => activeScene<TankScene>('Tank')?.waterAnimations() ?? 0,
    aquariumGlassAnimations: () => activeScene<AquariumScene>('Aquarium')?.glassAnimations() ?? 0,
    setCounts: async (counts) => {
      await getSession().update((s) => ({ ...s, counts: { ...s.counts, ...counts } }));
      game.scene.getScene<WorldScene>('World').refresh();
    },
    toastAquariumLocked: () => bus.emit('toast', { text: t('toast.needAquarium'), icon: 'shop' }),
    bookState: () => getSession().book,
    bookPageState: (pageId) => {
      const page = BOOK_PAGES.find((p) => p.id === pageId);
      if (!page) return null;
      return isPageUnlocked(getSession().state, page) ? 'unlocked' : 'locked';
    },
    giveClinic: async () => {
      await getSession().update((s) => ({ ...s, clinic: true }));
    },
    openClinic: () => game.scene.getScene<WorldScene>('World').openClinic(),
    clinicBeds: () => activeScene<ClinicScene>('Clinic')?.bedResidents() ?? null,
    clinicRoom: () => activeScene<ClinicScene>('Clinic')?.roomSeen() ?? null,
    clinicBedPos: (index) => activeScene<ClinicScene>('Clinic')?.bedScreenPos(index) ?? null,
    openCure: (id) => activeScene<ClinicScene>('Clinic')?.openCure(id),
    cureResident: async (residentId) => void (await getSession().cureAnimal(residentId)),
    clinicAnimal3d: (index) => activeScene<ClinicScene>('Clinic')?.animal3d(index) ?? null,
    cureAnimal3d: () => activeScene<CureScene>('Cure')?.animal3d() ?? null,
    cureDoses: () => activeScene<CureScene>('Cure')?.dosesGiven() ?? null,
    cureTargets: () => activeScene<CureScene>('Cure')?.targetsOnScreen() ?? null,
    openClean: (residentId) => {
      if (game.scene.isActive('World')) game.scene.pause('World');
      game.scene.start('Clean', { residentId });
    },
    cleanState: () => activeScene<CleanScene>('Clean')?.state() ?? null,
    cleanAnimal3d: () => activeScene<CleanScene>('Clean')?.animal3d() ?? null,
    cleanTargets: () => activeScene<CleanScene>('Clean')?.targetsOnScreen() ?? null,
    isFeedBusy: () => activeScene<FeedScene>('Feed')?.isBusy() ?? false,
    feedFoodsHome: () => activeScene<FeedScene>('Feed')?.foodsAtHome() ?? false,
    openShop: () => {
      if (game.scene.isActive('World')) game.scene.pause('World');
      game.scene.start('Shop', {});
    },
    shopCardScreenPos: (itemId) => activeScene<ShopScene>('Shop')?.cardScreenPos(itemId) ?? null,
    shopCardStatus: (itemId) => activeScene<ShopScene>('Shop')?.cardStatus(itemId) ?? null,
    shopPedestals: () => activeScene<ShopScene>('Shop')?.pedestalsSeen() ?? [],
    shopBubble: () => activeScene<ShopScene>('Shop')?.bubbleText() ?? null,
    shopDoorScreenPos: () => activeScene<ShopScene>('Shop')?.doorScreenPos() ?? null,
    shopKeeperScreenPos: () => activeScene<ShopScene>('Shop')?.keeperScreenPos() ?? null,
    shopBuyBubblePos: () => activeScene<ShopScene>('Shop')?.buyBubblePos() ?? null,
    shopBuyBubbleRect: () => activeScene<ShopScene>('Shop')?.buyBubbleRect() ?? null,
    shopBubbleRect: () => activeScene<ShopScene>('Shop')?.keeperBubbleRect() ?? null,
    shopAnimalRects: () => activeScene<ShopScene>('Shop')?.animalBoxes() ?? [],
    shopBubbleAbove: () => activeScene<ShopScene>('Shop')?.keeperBubbleAbove() ?? false,
    shopSay: (key, params) => activeScene<ShopScene>('Shop')?.keeperSay(key as StringKey, params),
    shopHintVisible: () => activeScene<ShopScene>('Shop')?.hintVisible() ?? false,
    shopActiveItem: () => activeScene<ShopScene>('Shop')?.activeItem() ?? null,
    shopBookPos: () => activeScene<ShopScene>('Shop')?.bookScreenPos() ?? null,
    shopBookOut: () => activeScene<ShopScene>('Shop')?.bookIsOut() ?? false,
    shopBookNotice: () => activeScene<ShopScene>('Shop')?.bookNotice() ?? false,
    shopRoom: () => activeScene<ShopScene>('Shop')?.roomSeen() ?? null,
    bookPage: () => activeScene<BookScene>('Book')?.pageId() ?? null,
    bookText: () => activeScene<BookScene>('Book')?.pageText() ?? null,
    bookNext: () => activeScene<BookScene>('Book')?.next(),
    openSign: (kind, id) => {
      const ref: SignRef | null = kind === 'zone' ? (isZoneId(id) ? { kind: 'zone', id } : null) : isPenId(id) ? { kind: 'pen', id } : null;
      if (ref) activeScene<WorldScene>('World')?.openSign(ref);
    },
    signPos: (kind, id) => activeScene<WorldScene>('World')?.signScreenPos(kind, id) ?? null,
    signPages: () => activeScene<SignScene>('Sign')?.pageIds() ?? [],
    signPage: () => activeScene<SignScene>('Sign')?.pageId() ?? null,
    signText: () => activeScene<SignScene>('Sign')?.pageText() ?? null,
    signNext: () => activeScene<SignScene>('Sign')?.next(),
    signCount: () => activeScene<SignScene>('Sign')?.countSheet() ?? null,
    openBook: (page) => {
      if (game.scene.isActive('World')) game.scene.pause('World');
      game.scene.start('Book', { page });
    },
    bookIndexPos: (chapter) => {
      const id = BOOK_CHAPTERS.find((c) => c === chapter);
      return id ? (activeScene<BookScene>('Book')?.indexPos(id) ?? null) : null;
    },
    openSettings: () => game.scene.getScene<HudScene>('Hud').openSettings(),
    settingsTogglePos: (key) => activeScene<SettingsScene>('Settings')?.togglePos(key) ?? null,
    settings: () => ({ ...getSession().settings }),
    settingsCredits: () => activeScene<SettingsScene>('Settings')?.creditsText() ?? null,
    language: () => getLanguage(),
    titlePlayPos: () => activeScene<TitleScene>('Title')?.playPos() ?? null,
    titlePlayLabel: () => activeScene<TitleScene>('Title')?.playLabel() ?? null,
    settingsLanguagePos: () => activeScene<SettingsScene>('Settings')?.languagePos() ?? null,
    settingsLanguageOptionPos: (lang) => (isLanguage(lang) ? activeScene<SettingsScene>('Settings')?.languageOptionPos(lang) ?? null : null),
    settingsLanguageLabel: () => activeScene<SettingsScene>('Settings')?.languageLabel() ?? null,
    quitStayPos: () => activeScene<QuitScene>('Quit')?.stayPos() ?? null,
    settingsButtonPos: (key) => activeScene<SettingsScene>('Settings')?.buttonPos(key) ?? null,
    back: () => platform.back(),
    crash: () => {
      setTimeout(() => {
        throw new Error('Error de prueba');
      });
    },
    unlocked: () => openPens(getSession().state),
    counts: () => ({ ...getSession().state.counts }),
    animalsInPen: (penId) => game.scene.getScene<WorldScene>('World').animalsInPen(penId),
    feedResident: (residentId) => activeScene<WorldScene>('World')?.feedResident(residentId) ?? false,
    residentScreenPos: (residentId) => activeScene<WorldScene>('World')?.residentScreenPos(residentId) ?? null,
    // Con getScene: se consulta también con el mundo en pausa (ventana de comer abierta).
    keeperInPen: (penId) => game.scene.getScene<WorldScene>('World').keeperInPen(penId),
    visitorsInPen: (penId) => activeScene<WorldScene>('World')?.visitorsInPen(penId) ?? 0,
    sendVisitorInside: (penId, who) => activeScene<WorldScene>('World')?.sendVisitorInside(penId, who) ?? false,
    petHearts: () => activeScene<WorldScene>('World')?.petHearts() ?? 0,
    goToTile: (x, y) => activeScene<WorldScene>('World')?.goToTile(x, y) ?? false,
    artMode: () => getArt() !== null,
    gateApproachTile: (penId) => activeScene<WorldScene>('World')?.gateApproachTile(penId) ?? null,
    tileInPen: (penId, x, y) => game.scene.getScene<WorldScene>('World').tileInPen(penId, x, y),
    lookAtTile: (x, y) => activeScene<WorldScene>('World')?.lookAtTile({ x, y }),
    shopDoorTile: () => activeScene<WorldScene>('World')?.shopDoorTile() ?? null,
    spawnTile: () => activeScene<WorldScene>('World')?.spawnTile() ?? null,
    reviewFake: async (result, playSeconds) => {
      reviewCalls = 0;
      await startReview(
        game,
        {
          request: () => {
            reviewCalls++;
            if (result === 'fallo') return Promise.reject(new Error('Play falso: fallo'));
            return result === 'colgada' ? new Promise<void>(() => undefined) : new Promise<void>((resolve) => setTimeout(resolve, 300));
          },
        },
        { playSeconds },
      );
    },
    reviewAdvance: (seconds) => {
      const review = getReview();
      for (let i = 0; i < seconds; i++) review?.tick(1);
    },
    reviewCalls: () => reviewCalls,
    tutorialOffered: () => getSession().markLessonOffered('inicio'),
    reviewOpen: () => getReview()?.open ?? false,
    adsFake: async (outcome, ready = true) => {
      await startAds(
        game,
        { load: async () => ready, show: async () => ({ shown: outcome !== 'fallo', rewarded: outcome === 'visto' }) },
        AD_SLOTS,
      );
    },
    adsAdvance: async (seconds) => {
      const ads = getAds();
      if (!ads) return;
      ads.tick(seconds);
      await ads.settled();
    },
    adOfferPos: (key) => {
      const scene = activeScene<AdOfferScene>('AdOffer');
      return (key === 'yes' ? scene?.yesPos() : scene?.noPos()) ?? null;
    },
    adOfferDeclineAndResize: () => {
      const scene = activeScene<AdOfferScene>('AdOffer');
      if (!scene) return;
      scene.decline();
      const { gameSize, baseSize, displaySize } = game.scale;
      game.scale.emit('resize', gameSize, baseSize, displaySize, 0, 0);
    },
    shopCloseVisible: () => (game.scene.getScene('Shop') as ShopScene).closeVisible(),
    adOfferAmount: () => activeScene<AdOfferScene>('AdOffer')?.offeredAmount() ?? null,
    adOfferCountdown: () => activeScene<AdOfferScene>('AdOffer')?.countdownLeft() ?? null,
    busLog: () => [...busLog],
    communityRefresh: async () => {
      await getCommunity()?.refresh();
    },
    communityStart: async (baseUrl) => {
      PollNoticeScene.shownFor = null;
      PollNoticeScene.kindFor = null;
      // Como un jugador que ya jugó otro día: el aviso no sale el primer día de juego.
      try {
        if (!window.localStorage.getItem(COMMUNITY_KEY)) window.localStorage.setItem(COMMUNITY_KEY, JSON.stringify({ firstDay: '2000-01-01' }));
      } catch {
        // Sin almacén, la prueba que lo necesite lo dirá.
      }
      await startCommunity(baseUrl);
    },
    communityPhase: () => getCommunity()?.phase() ?? null,
    updateFake: (o = {}) => {
      updateToday = o.today ?? '2026-11-20';
      updateCalls.length = 0;
      startUpdateNotice(game, createFakePlayUpdater(o, (result) => updateCalls.push(result)), { today: () => updateToday });
    },
    updateSetToday: (day) => { updateToday = day; },
    updateCheck: async () => { await getUpdateNotice()?.check(); },
    updateState: () => ({
      mode: activeScene<UpdateNoticeScene>('UpdateNotice')?.mode ?? null,
      memory: getUpdateNotice()?.memory ?? null,
      immediate: [...updateCalls],
    }),
    updateTitleFit: () => activeScene<UpdateNoticeScene>('UpdateNotice')?.titleFit() ?? null,
    spaceFake: async (bytes) => {
      freeBytes = bytes;
      await (getSpaceGuard() ?? startSpaceGuard(game, async () => freeBytes)).check();
    },
    spaceBack: async (bytes) => {
      freeBytes = bytes;
      await getSpaceGuard()?.back();
    },
    spacePos: (key) => {
      const scene = activeScene<NoSpaceScene>('NoSpace');
      return (key === 'retry' ? scene?.retryPos() : scene?.exitPos()) ?? null;
    },
    updatePos: (key) => {
      const scene = activeScene<UpdateNoticeScene>('UpdateNotice');
      if (!scene) return null;
      return key === 'yes' ? scene.yesPos() : key === 'no' ? scene.noPos() : scene.exitPos();
    },
    boardTile: () => game.scene.getScene<WorldScene>('World').boardTile(),
    boardScreenPos: () => activeScene<WorldScene>('World')?.boardScreenPos() ?? null,
    boardSparkling: () => game.scene.getScene<WorldScene>('World').boardSparkling(),
    openBoard: () => activeScene<WorldScene>('World')?.openBoard(),
    boardView: () => activeScene<BoardScene>('Board')?.pollView() ?? null,
    boardZone: () => activeScene<BoardScene>('Board')?.zone() ?? null,
    boardZonePos: (zone) => activeScene<BoardScene>('Board')?.zonePos(zone) ?? null,
    boardOptionPos: (id) => activeScene<BoardScene>('Board')?.optionPos(id) ?? null,
    boardConfirmPos: () => activeScene<BoardScene>('Board')?.confirmPos() ?? null,
    boardChangePos: () => activeScene<BoardScene>('Board')?.changePos() ?? null,
    boardPicked: () => activeScene<BoardScene>('Board')?.picked() ?? null,
    pollNoticePos: (key) => {
      const scene = activeScene<PollNoticeScene>('PollNotice');
      return (key === 'yes' ? scene?.yesPos() : scene?.noPos()) ?? null;
    },
    boardResize: () => {
      const { gameSize, baseSize, displaySize } = game.scale;
      game.scale.emit('resize', gameSize, baseSize, displaySize, 0, 0);
    },
  };
}

