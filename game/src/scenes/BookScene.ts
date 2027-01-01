import { bigDolphinKey, dolphinLookKey } from '../world/tankArt';
import * as Phaser from 'phaser';
import { ART_KEYS, animalKey, companionKey, foodKey, getArt, idleFrame, lookOr, propKey } from '../art/art';
import { bookStartPage, chapterProgress, isBookComplete, isContentPage, isPageUnlocked, pageCoins, pageDots, type PageCoins } from '../core/book';
import type { Vec } from '../core/movement';
import { ANIMALS, isTankSpecies } from '../data/animals';
import { onlyNew, standImage } from '../world/standIn';
import { FOODS } from '../data/foods';
import { BOOK_BACK_ID, BOOK_CHAPTERS, BOOK_PAGES, CHAPTER_PENS, chapterPageId, chapterTitleKey, type BookPage, type ChapterId } from '../data/book';
import { PEN_GROUND, penOfPage, portraitOf } from '../core/bookGround';
import { penCount } from '../core/economy';
import { findResident, type PenId } from '../data/pens';
import { t, type StringKey } from '../data/strings';
import { sfx } from '../systems/audio';
import { bus, type BookPageKind } from '../systems/events';
import { getLanguage, isRtl } from '../systems/language';
import { getSession } from '../systems/session';
import { FOOT, addDots, addProgressBar, groundTexture, holdPortraits, keeperPortrait, penMedal, portraitImage } from '../ui/bookArt';
import { cosa, cosaTexture, type Cosa } from '../ui/cosas';
import { addIcon } from '../ui/icons';
import { newLook } from '../ui/look';
import { fitted, parkCut } from '../ui/parkCut';
import { makePressable } from '../ui/press';
import { textStyle } from '../ui/theme';
import { addUiText } from '../ui/text';
import { wrapStyle } from '../ui/wrap';
import { addCloseBadge, addPanel, addPillButton, addRibbonTitle, addVeil, coinImage, pillImage, restartOnResize, setRibbonText, tileImage } from '../ui/widgets';
import { markText } from '../ui/textBox';

export interface BookSceneData {
  /** Página por la que se abre (id). Sin ella: donde se quedó, o la portada. */
  page?: string;
}

/** Un deslizamiento de más de esto (px) pasa página. */
const SWIPE_PX = 50;
/** El texto se encoge hasta este tamaño mínimo si no cabe (idiomas que alargan). */
const MIN_TEXT_PX = 16;

export const pageTitleKey = (id: string): StringKey => `book.page.${id}.title` as StringKey;
export const pageTextKey = (id: string): StringKey => `book.page.${id}.text` as StringKey;

/** Páginas que se pueden hojear: las del libro y, con todo conseguido, la contraportada. */
function bookPages(): BookPage[] {
  const pages = [...BOOK_PAGES];
  if (isBookComplete(getSession().state)) pages.push({ id: BOOK_BACK_ID, chapter: 'inicio', picture: { kind: 'gate' } });
  return pages;
}

/**
 * El libro del zoo: una página por pantalla, dibujo grande, poco texto y flechas grandes. Los carteles del zoo abren las mismas hojas en
 * `SignScene`, que cambia solo lo `protected`: qué hojas salen y lo que es propio del libro (por dónde iba, lo leído y sus avisos).
 */
export class BookScene extends Phaser.Scene {
  protected pages: BookPage[] = [];
  protected index = 0;
  protected content: Phaser.GameObjects.GameObject[] = [];
  protected panel!: Phaser.Geom.Rectangle;
  private swipeStart: { x: number; y: number } | null = null;
  private arrows: Phaser.GameObjects.Container[] = [];
  private ribbon!: Phaser.GameObjects.Container;
  /** Con el índice abierto: dónde está en pantalla la fila de cada capítulo. */
  private readonly indexRows = new Map<ChapterId, Vec>();
  /** ¿La página abierta era nueva al llegar a ella? Se pinta su ✨ aunque se repinte. */
  private isNew = false;

  constructor(key = 'Book') {
    super(key);
  }

  init(data: BookSceneData = {}): void {
    this.pages = bookPages();
    this.content = [];
    const session = getSession();
    const target = data.page ?? bookStartPage(session.book);
    this.index = Math.max(0, this.pages.findIndex((p) => p.id === target));
  }

  create(): void {
    sfx.setPaused('menu', true);
    this.opened();
    const { width, height } = this.scale;
    addVeil(this);

    const panelH = height * 0.84;
    // Libro abierto: dos hojas, dibujo a un lado y texto al otro.
    const panelW = Math.min(width * 0.8, panelH * 2.1);
    const panelY = height * 0.55;
    this.panel = new Phaser.Geom.Rectangle(width / 2 - panelW / 2, panelY - panelH / 2, panelW, panelH);
    addPanel(this, width / 2, panelY, panelW, panelH);
    // El encabezado de cada página va en el cartel.
    this.ribbon = addRibbonTitle(this, width / 2, this.panel.y, panelW * 0.76, Phaser.Math.Clamp(height * 0.14, 40, 80), '');

    const arrowSize = Math.round(Phaser.Math.Clamp(height * 0.14, 48, 88));
    this.arrows = [
      addPillButton(this, this.panel.x - arrowSize * 0.7, height / 2, arrowSize, arrowSize, { color: 'blue', icon: 'left', onTap: () => this.turn(-1) }).setDepth(20),
      addPillButton(this, this.panel.right + arrowSize * 0.7, height / 2, arrowSize, arrowSize, { color: 'blue', icon: 'right', onTap: () => this.turn(1) }).setDepth(20),
    ];

    const badge = Phaser.Math.Clamp(height * 0.13, 44, 64);
    addCloseBadge(this, this.panel.right - badge * 0.35, this.panel.y + badge * 0.35, () => this.close(), badge);
    const keyboard = this.input.keyboard;
    keyboard?.on('keydown-ESC', this.close, this);
    keyboard?.on('keydown-LEFT', this.prev, this);
    keyboard?.on('keydown-RIGHT', this.next, this);
    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onDown, this);
    this.input.on(Phaser.Input.Events.POINTER_UP, this.onUp, this);
    restartOnResize(this, () => this.whereItWas());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      keyboard?.off('keydown-ESC', this.close, this);
      keyboard?.off('keydown-LEFT', this.prev, this);
      keyboard?.off('keydown-RIGHT', this.next, this);
      this.input.off(Phaser.Input.Events.POINTER_DOWN, this.onDown, this);
      this.input.off(Phaser.Input.Events.POINTER_UP, this.onUp, this);
    });
    this.showPage();
    // Los retratos llegan enseguida: mientras, las figuritas. Al llegar se repinta la página, sin contarla otra vez.
    holdPortraits(this, () => this.paintPage());
  }

  close(): void {
    if (!this.scene.isActive()) return;
    sfx.play('tap');
    this.closing();
    this.scene.stop();
    sfx.setPaused('menu', false);
    this.goBack();
  }

  // --- Lo que es solo del libro ---

  protected opened(): void {
    // Abierto una vez, el libro deja de enseñarse a la vista en la tienda.
    void getSession().markBookOpened();
    if (this.scene.isActive('Shop')) this.scene.pause('Shop');
  }

  /** Con qué se vuelve a montar al cambiar el tamaño de la pantalla. */
  protected whereItWas(): object {
    return { page: this.pages[this.index]?.id } satisfies BookSceneData;
  }

  /** Se llega a una página. Devuelve si es nueva: se le pone su ✨ y queda leída. */
  protected shown(page: BookPage): boolean {
    void getSession().setBookPage(page.id);
    // La portada lleva el logo, no un personaje: no cuenta como página leída.
    const passing = !isContentPage(page) || page.picture.kind === 'logo';
    const kind: BookPageKind = passing ? 'paso' : isPageUnlocked(getSession().state, page) ? 'contenido' : 'bloqueada';
    bus.emit('book-page-shown', { pageId: page.id, kind });
    return kind !== 'bloqueada' && isContentPage(page) && !getSession().book.seen.includes(page.id);
  }

  protected closing(): void {
    bus.emit('book-closed', {});
  }

  protected goBack(): void {
    if (this.scene.isPaused('Shop')) this.scene.resume('Shop');
  }

  next(): void {
    this.turn(1);
  }

  prev(): void {
    this.turn(-1);
  }

  // --- API para pruebas ---

  pageId(): string | null {
    return this.pages[this.index]?.id ?? null;
  }

  pageText(): string {
    const page = this.pages[this.index];
    if (!page) return '';
    if (page.role === 'index') return t('book.index.title');
    if (page.role === 'divider') return t(chapterTitleKey(page.chapter));
    return isPageUnlocked(getSession().state, page) ? `${t(pageTitleKey(page.id))} ${t(pageTextKey(page.id))}` : t('book.locked');
  }

  /** Centro en pantalla de la fila de un capítulo en el índice (null si el índice no está abierto). */
  indexPos(chapter: ChapterId): Vec | null {
    return this.indexRows.get(chapter) ?? null;
  }

  // --- Páginas ---

  private turn(step: number): void {
    const to = this.index + step;
    if (to < 0 || to >= this.pages.length) return;
    this.index = to;
    sfx.play('tap');
    this.showPage();
  }

  /** Va directamente a una página (desde el índice). */
  private goTo(id: string): void {
    const to = this.pages.findIndex((p) => p.id === id);
    if (to < 0 || to === this.index) return;
    this.index = to;
    sfx.play('tap');
    this.showPage();
  }

  private showPage(): void {
    const page = this.pages[this.index]!;
    this.isNew = this.shown(page);
    this.paintPage();
    if (this.isNew) void getSession().readPages([page.id]);
    if (page.id === BOOK_BACK_ID) this.confetti();
  }

  private paintPage(): void {
    for (const obj of this.content) {
      this.tweens.killTweensOf(obj);
      obj.destroy();
    }
    this.content = [];
    this.indexRows.clear();
    this.ribbon.setVisible(true);
    const page = this.pages[this.index]!;
    // Sin flecha hacia donde no hay más páginas.
    this.arrows[0]?.setVisible(this.index > 0);
    this.arrows[1]?.setVisible(this.index < this.pages.length - 1);
    this.paintSheet(page);
  }

  protected paintSheet(page: BookPage): void {
    if (page.role === 'index') this.showIndex();
    else if (page.role === 'divider') this.showDivider(page);
    else this.showContent(page);
  }

  protected titleSize(): number {
    return Math.round(Phaser.Math.Clamp(this.panel.height * 0.075, 20, 44));
  }

  protected heading(text: string): void {
    setRibbonText(this.ribbon, text);
  }

  /** Índice: una fila grande por capítulo, con lo que llevas conseguido. Tocarla abre ese capítulo. */
  private showIndex(): void {
    const p = this.panel;
    const size = this.titleSize();
    const state = getSession().state;
    this.heading(t('book.index.title'));
    const chapters = BOOK_CHAPTERS.filter((chapter) => CHAPTER_PENS[chapter].length > 0);
    if (newLook() && parkCut(this, 'acuario_fachada')) {
      this.showCards(chapters);
      return;
    }
    // Con más de 5 capítulos (el acuario, 2.13.0), en dos columnas: en una, la letra no cabía en pantallas bajas.
    const cols = chapters.length > 5 ? 2 : 1;
    const rows = Math.ceil(chapters.length / cols);
    const rowH = (p.height * 0.78) / rows;
    const colW = (p.width * 0.86) / cols;
    const rowW = cols === 1 ? p.width * 0.82 : colW * 0.94;
    const top = p.y + p.height * 0.14;
    chapters.forEach((chapter, i) => {
      const col = cols === 1 ? 0 : Math.floor(i / rows);
      const y = top + (i % rows) * rowH + rowH / 2;
      const x = cols === 1 ? p.centerX : p.centerX + (col - (cols - 1) / 2) * colW;
      const { n, total } = chapterProgress(state, chapter);
      const row = this.add.container(x, y).setSize(rowW, rowH * 0.82);
      row.add(pillImage(this, rowW, rowH * 0.82, 'sand'));
      const edge = rowW / 2 - rowW * 0.07;
      const rowSize = Math.round(Math.min(size * 0.85, rowH * 0.4));
      row.add(addUiText(this, -edge, 0, t(chapterTitleKey(chapter)), textStyle(rowSize, '#5d4037', '#ffe9b8')).setOrigin(0, 0.5));
      row.add(markText(addUiText(this, edge, 0, t('book.count', { n, total }), textStyle(Math.round(rowSize * 0.75), '#8d6e63', '#ffe9b8')).setOrigin(1, 0.5), { small: true }));
      // Un deslizamiento pasa página; solo un toque abre el capítulo.
      makePressable(row, (pointer) => {
        if (pointer.getDistance() > SWIPE_PX) return;
        bus.emit('book-index', { chapter });
        this.goTo(chapterPageId(chapter));
      });
      this.content.push(row);
      this.indexRows.set(chapter, { x, y });
    });
  }

  /** Índice sin letras: una ficha por capítulo con el medallón de su primer recinto y una barra que se llena. En gris, si aún no hay nadie. */
  private showCards(chapters: readonly ChapterId[]): void {
    const p = this.panel;
    const state = getSession().state;
    const cols = 3;
    const rows = Math.ceil(chapters.length / cols);
    const rtl = isRtl(getLanguage());
    const stepX = (p.width * 0.9) / cols;
    const stepY = (p.height * 0.8) / rows;
    const [w, h] = [stepX * 0.92, stepY * 0.88];
    chapters.forEach((chapter, i) => {
      const x = p.centerX + ((i % cols) - (cols - 1) / 2) * stepX * (rtl ? -1 : 1);
      const y = p.y + p.height * 0.13 + (Math.floor(i / cols) + 0.5) * stepY;
      const { n, total } = chapterProgress(state, chapter);
      const card = this.add.container(x, y).setSize(w, h);
      const medal = penMedal(this, CHAPTER_PENS[chapter][0]!, h * 0.62, n === 0)!;
      card.add([tileImage(this, w, h), medal.setY(-h * 0.12), addProgressBar(this, 0, h * 0.34, w * 0.76, Math.max(8, h * 0.1), n / total, rtl)]);
      // Un deslizamiento pasa página; solo un toque abre el capítulo.
      makePressable(card, (pointer) => {
        if (pointer.getDistance() > SWIPE_PX) return;
        bus.emit('book-index', { chapter });
        this.goTo(chapterPageId(chapter));
      });
      this.content.push(card);
      this.indexRows.set(chapter, { x, y });
    });
  }

  /** Portadilla con los medallones de todos sus recintos (en gris, los que faltan), el nombre y la barra. Falso si no hay medallones. */
  private showMedals(page: BookPage): boolean {
    const pens = CHAPTER_PENS[page.chapter];
    if (!newLook() || !parkCut(this, 'acuario_fachada')) return false;
    const p = this.panel;
    const state = getSession().state;
    const rtl = isRtl(getLanguage());
    const step = Math.min((p.width * 0.86) / pens.length, p.height * 0.62);
    const size = Math.min(step * 0.86, p.height * (pens.length === 1 ? 0.54 : 0.46));
    pens.forEach((penId, i) => {
      const medal = penMedal(this, penId, size, penCount(state, penId) === 0);
      if (medal) this.content.push(medal.setPosition(p.centerX + (i - (pens.length - 1) / 2) * step * (rtl ? -1 : 1), p.y + p.height * 0.42));
    });
    const { n, total } = chapterProgress(state, page.chapter);
    this.content.push(addProgressBar(this, p.centerX, p.y + p.height * 0.82, p.width * 0.5, Math.max(12, p.height * 0.05), n / total, rtl));
    return true;
  }

  /** Portadilla de un capítulo: su nombre, su primer animal y cuántos amigos tienes ya en él. */
  private showDivider(page: BookPage): void {
    const chapter = t(chapterTitleKey(page.chapter));
    this.heading(chapter);
    if (this.showMedals(page)) return;
    this.spread(page, true, chapter, t('book.chapter.count', chapterProgress(getSession().state, page.chapter)));
  }

  private showContent(page: BookPage): void {
    const session = getSession();
    const unlocked = isPageUnlocked(session.state, page);
    // El cartel dice en qué capítulo estás; el nombre del animal va en la hoja del texto.
    this.heading(t(chapterTitleKey(page.chapter)));
    this.medal(page);
    const tile = this.spread(
      page,
      unlocked,
      unlocked ? t(pageTitleKey(page.id)) : t('book.locked'),
      unlocked ? t(pageTextKey(page.id)) : t('book.lockedHint'),
    );

    if (this.isNew) {
      // En la esquina de la ficha del dibujo, por encima de ella.
      const corner = tile.getTopRight();
      const badge = cosa(this, 'brillo', corner.x - 6, corner.y + 6, this.titleSize() * 1.3).setDepth(tile.depth + 2);
      this.tweens.add({ targets: badge, scale: 1.3, duration: 500, yoyo: true, repeat: -1 });
      this.content.push(badge);
    }
  }

  /** Con los menús nuevos, arriba va el medallón del recinto en vez del nombre del capítulo. */
  private medal(page: BookPage): void {
    const pen = penOfPage(page);
    if (pen) this.penMedal(pen);
  }

  protected penMedal(pen: PenId): void {
    if (!newLook()) return;
    const medal = penMedal(this, pen, Phaser.Math.Clamp(this.scale.height * 0.19, 56, 110));
    if (!medal) return;
    this.ribbon.setVisible(false);
    this.content.push(medal.setPosition(this.panel.centerX, this.panel.y + this.panel.height * 0.01).setDepth(25));
  }

  /**
   * Doble página: el dibujo en la hoja izquierda y, en la derecha, el título, el texto y, con los menús nuevos, los puntitos. Sin número de
   * página en ningún sitio (David, 2026-12-28).
   * Devuelve la ficha del dibujo.
   */
  private spread(page: BookPage, unlocked: boolean, title: string, text: string): Phaser.GameObjects.Image {
    const wood = newLook();
    const dots = wood ? pageDots(page) : null;
    const p = this.panel;
    const size = this.titleSize();
    const leftX = p.x + p.width * 0.27;
    const rightX = p.x + p.width * 0.72;
    const columnW = p.width * 0.42;
    // Lomo del libro.
    if (wood) this.spine();
    else this.content.push(this.add.rectangle(p.centerX, p.y + p.height * 0.54, Math.max(2, p.width * 0.005), p.height * 0.74, 0xf0d9a8));

    // Con monedas (páginas de un animal), el dibujo sube y debajo van sus monedas.
    const coins = pageCoins(page);
    const pictureObjects = wood
      ? this.photo(page, leftX, p.y + p.height * (coins ? 0.41 : 0.5), p.width * 0.4, p.height * (coins ? 0.58 : 0.74), unlocked)
      : this.picture(page, leftX, p.y + p.height * (coins ? 0.45 : 0.54), p.height * (coins ? 0.44 : 0.5), unlocked, p.width * 0.36);
    this.content.push(...pictureObjects);
    if (coins) this.coinRows(coins, unlocked, leftX, p.y + p.height * 0.78, p.y + p.height * 0.88, Math.round(size * 0.95));

    // Lo que falta: un candado y la tiendita, que es donde se consigue.
    const signs = wood && !unlocked ? this.lockedSigns(rightX, p.y + p.height * 0.27, p.height * 0.24) : 0;
    const heading = addUiText(this, rightX, p.y + p.height * 0.17 + signs, title, {
      ...textStyle(Math.round(size * 1.15), '#5d4037'),
      strokeThickness: 0,
      align: 'center',
      wordWrap: wrapStyle(columnW),
    }).setOrigin(0.5, 0);
    const textTop = heading.y + heading.height + p.height * 0.03;
    const textBottom = p.bottom - p.height * (dots ? 0.14 : 0.07);
    this.content.push(heading, this.fitText(text, rightX, textTop, columnW, textBottom - textTop, size));
    if (dots) this.content.push(addDots(this, rightX, p.bottom - p.height * 0.09, Math.max(9, p.height * 0.032), dots));
    return pictureObjects[0] as Phaser.GameObjects.Image;
  }

  /**
   * Las monedas del animal, sin palabras (cabe en todos los idiomas): «🪙 8» y, si tiene comida especial, su dibujo
   * y lo que da de más («🐇 +1 🪙»). Bloqueado, la comida va tapada con una estrella: no se desvela qué come.
   */
  private coinRows(coins: PageCoins, unlocked: boolean, x: number, y1: number, y2: number, size: number): void {
    const label = (text: string): Phaser.GameObjects.Text => addUiText(this, 0, 0, text, { ...textStyle(size, '#5d4037'), strokeThickness: 0 }).setOrigin(0.5);
    this.row(x, y1, size, [coinImage(this, size), label(String(coins.come))]);
    if (!coins.special) return;
    const { foodId, extra } = coins.special;
    const art = getArt()?.foods[foodId];
    const food: Cosa = !unlocked
      ? cosa(this, 'estrella', 0, 0, size * 1.1)
      : art && !cosaTexture(this, foodId, size * 1.4)
        ? this.add.image(0, 0, foodKey(foodId)).setScale(Math.max(2, Math.round((size * 1.2) / art.height)))
        : cosa(this, foodId, 0, 0, size * 1.4);
    // «+1» siempre de izquierda a derecha: en árabe, sin aislarlo, sale «1+». Aislado con LRI…PDI (U+2066, U+2069).
    const LTR_START = String.fromCodePoint(0x2066);
    const LTR_END = String.fromCodePoint(0x2069);
    this.row(x, y2, size, [food, label(`${LTR_START}+${extra}${LTR_END}`), coinImage(this, size)]);
  }

  /** Pone unas piezas en fila, centradas en `x`, con un hueco entre ellas. */
  private row(x: number, y: number, size: number, parts: (Phaser.GameObjects.Image | Phaser.GameObjects.Text)[]): void {
    const gap = size * 0.25;
    const total = parts.reduce((sum, part) => sum + part.displayWidth, 0) + gap * (parts.length - 1);
    let left = x - total / 2;
    for (const part of parts) {
      part.setPosition(left + part.displayWidth * part.originX, y);
      left += part.displayWidth + gap;
      this.content.push(part);
    }
  }

  /** Texto de la página, sin contorno (marrón sobre crema se lee mejor limpio): si no cabe (p. ej. en otro idioma), encoge la letra hasta un mínimo. */
  private fitText(text: string, x: number, y: number, width: number, maxHeight: number, size: number): Phaser.GameObjects.Text {
    const label = addUiText(this, x, y, text, { ...textStyle(size, '#3e2723'), strokeThickness: 0, align: 'center', wordWrap: wrapStyle(width), lineSpacing: 4 }).setOrigin(0.5, 0);
    for (let s = size; label.height > maxHeight && s > MIN_TEXT_PX; s -= 2) label.setFontSize(s - 2);
    return label;
  }

  /** El pliegue entre las dos hojas. */
  private spine(): void {
    const p = this.panel;
    const g = this.add.graphics();
    const top = p.y + p.height * 0.05;
    const h = p.height * 0.9;
    const w = p.width * 0.035;
    g.fillGradientStyle(0x7a4a1c, 0x7a4a1c, 0x7a4a1c, 0x7a4a1c, 0, 0.3, 0, 0.3).fillRect(p.centerX - w, top, w, h);
    g.fillGradientStyle(0x7a4a1c, 0x7a4a1c, 0x7a4a1c, 0x7a4a1c, 0.3, 0, 0.3, 0).fillRect(p.centerX, top, w, h);
    this.content.push(g);
  }

  /** Candado y tiendita, uno al lado del otro. Devuelve lo que baja el texto. */
  private lockedSigns(x: number, y: number, size: number): number {
    const shop = parkCut(this, 'tienda_fachada');
    this.content.push(cosaTexture(this, 'candado', size * 0.8) ? cosa(this, 'candado', shop ? x - size * 0.72 : x, y, size * 0.8) : addIcon(this, shop ? x - size * 0.72 : x, y, 'lock', size * 0.62, 0x8d6e4a));
    if (shop) this.content.push(this.add.image(x + size * 0.42, y, fitted(this, shop, size * 1.25)));
    return this.panel.height * 0.24;
  }

  /**
   * La foto de la página con los menús nuevos: el animal en 3D sobre el suelo de su recinto (o su silueta, si falta). Sin su
   * retrato (aún llega, o ha fallado), su figurita y, si tampoco está, solo el suelo: nunca el de píxeles.
   */
  protected photo(page: BookPage, x: number, y: number, w: number, h: number, unlocked: boolean): Phaser.GameObjects.GameObject[] {
    const pic = page.picture;
    if (pic.kind === 'logo') return this.picture(page, x, y, h * 0.8, unlocked, w * 0.86);
    const pen = penOfPage(page);
    const frame = this.add.image(x, y, groundTexture(this, pen ? PEN_GROUND[pen] : 'hierba', w, h));
    const foot = y - h / 2 + h * FOOT;
    const arch = pic.kind === 'gate' ? parkCut(this, 'arco') : null;
    const size = Math.min(w * 0.96, h * 0.9);
    const look = portraitOf(page);
    const drawn =
      pic.kind === 'keeper'
        ? keeperPortrait(this, x, foot, h * 0.74)
        : arch
          ? this.add.image(x, foot, fitted(this, arch, Math.min(w * 0.88, h * 0.95))).setOrigin(0.5, 1)
          : portraitImage(this, look, x, foot, size) ?? (look && onlyNew() ? standImage(this, look, x, foot, size) : null);
    // Los delfines no tienen otro.
    if (!drawn && (onlyNew() || (pic.kind === 'animal' && isTankSpecies(pic.animalId)))) return [frame];
    if (!drawn) {
      const [old, obj] = this.picture(page, x, y, h * 0.7, unlocked, w * 0.8);
      old!.destroy();
      return [frame, obj!];
    }
    if (!unlocked) drawn.setTint(0x7a6248).setTintMode(Phaser.TintModes.FILL);
    // Respira, sin despegarse del suelo.
    else if (!arch) this.tweens.add({ targets: drawn, scaleY: drawn.scaleY * 1.02, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    return [frame, drawn];
  }

  /** Dibujo grande de la página. Bloqueada: silueta oscura, como en las colecciones de otros juegos. */
  protected picture(page: BookPage, x: number, y: number, maxH: number, unlocked: boolean, maxW: number): Phaser.GameObjects.GameObject[] {
    const art = getArt();
    const pic = page.picture;
    let obj: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image | Phaser.GameObjects.Text;
    // Cada página enseña a su animal, no a uno cualquiera de la especie (los delfines, sin hoja de andar: su emoji).
    const look = pic.kind === 'animal' ? lookOr(findResident(page.id)?.resident.look ?? pic.animalId, pic.animalId) : '';
    const tankKey = pic.kind === 'animal' && isTankSpecies(pic.animalId) ? dolphinLookKey(this, findResident(page.id)?.resident.look ?? pic.animalId) : null;
    const luna = pic.kind === 'pet' ? portraitImage(this, portraitOf(page), x, y, Math.min(maxH, maxW)) : null;
    if (tankKey) {
      // El dibujo con más detalle si cabe entero; si no, el normal.
      const big = bigDolphinKey(this, findResident(page.id)?.resident.look ?? 'delfin');
      const frame = big ? this.textures.getFrame(big, 0) : null;
      obj = this.add.sprite(x, y, big && frame && frame.width <= maxW && frame.height <= maxH ? big : tankKey, 0);
    } else if (art && pic.kind === 'animal' && art.animals[look]) {
      obj = this.add.sprite(x, y, animalKey(look), idleFrame('right'));
    } else if (art && pic.kind === 'companion' && art.companions[pic.animalId]) {
      obj = this.add.sprite(x, y, companionKey(pic.animalId), idleFrame('left'));
    } else if (luna) {
      obj = luna.setOrigin(0.5).setData('entera', true);
      if (!unlocked) luna.setTint(0x4e342e).setTintMode(Phaser.TintModes.FILL);
    } else if (art && pic.kind === 'keeper') {
      obj = this.add.sprite(x, y, ART_KEYS.keeper, idleFrame('down'));
    } else if (pic.kind === 'logo' && this.textures.exists('logo')) {
      obj = this.add.image(x, y, 'logo');
    } else if (art && pic.kind === 'gate' && this.textures.exists(propKey('park-gate'))) {
      obj = this.add.image(x, y, propKey('park-gate'));
    } else {
      const side = Math.min(maxH, maxW) * 0.8;
      // Sin dibujo de esa página: la incógnita si falta y, si es un sitio, un cuadro.
      const instead = !unlocked ? 'pregunta' : pic.kind === 'gate' || pic.kind === 'pet' ? 'cuadro' : null;
      const drawn = instead && cosaTexture(this, instead, side);
      const emoji = pic.kind === 'animal' || pic.kind === 'companion' ? ANIMALS[pic.animalId].emoji : pic.kind === 'pet' ? '' : pic.kind === 'keeper' ? '👩‍🌾' : pic.kind === 'logo' ? '🦁' : '🏞️';
      obj = drawn ? this.add.image(x, y, drawn).setData('entera', true) : this.add.text(x, y, emoji, { fontSize: `${Math.round(side)}px` }).setOrigin(0.5);
    }
    if (!(obj instanceof Phaser.GameObjects.Text) && !obj.getData('entera')) {
      // Escala entera: el pixel art se ve nítido.
      // El logo es un dibujo liso: se ajusta al hueco. El pixel art, a escala entera para verse nítido.
      const fit = Math.min(maxH / obj.height, maxW / obj.width);
      if (pic.kind === 'logo') obj.setScale(fit);
      else obj.setScale(Math.max(1, Math.floor(fit)));
      if (!unlocked) obj.setTint(0x4e342e).setTintMode(Phaser.TintModes.FILL);
    } else if (!unlocked && obj instanceof Phaser.GameObjects.Text) {
      obj.setText('❔');
    }
    // Cromo: ficha blanca un poco girada detrás del dibujo.
    const frame = tileImage(this, obj.displayWidth + 30, obj.displayHeight + 30).setPosition(x, y).setAngle(-3);
    this.children.moveBelow(frame, obj);
    if (unlocked) this.tweens.add({ targets: obj, y: y - 4, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    return [frame, obj];
  }

  private confetti(): void {
    const colors = [0xf48fb1, 0xfff176, 0x80cbc4, 0x81d4fa, 0xce93d8, 0xffab91];
    for (let i = 0; i < 40; i++) {
      const bit = this.add
        .rectangle(Phaser.Math.Between(0, this.scale.width), -10, 8, 12, colors[i % colors.length]!)
        .setAngle(Phaser.Math.Between(0, 360))
        .setDepth(40);
      this.content.push(bit);
      this.tweens.add({
        targets: bit,
        y: this.scale.height + 20,
        angle: bit.angle + 360,
        duration: Phaser.Math.Between(1400, 2600),
        delay: Phaser.Math.Between(0, 600),
        onComplete: () => bit.destroy(),
      });
    }
  }

  private onDown(pointer: Phaser.Input.Pointer): void {
    this.swipeStart = { x: pointer.x, y: pointer.y };
  }

  private onUp(pointer: Phaser.Input.Pointer): void {
    const start = this.swipeStart;
    this.swipeStart = null;
    if (!start) return;
    const dx = pointer.x - start.x;
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(pointer.y - start.y)) this.turn(dx < 0 ? 1 : -1);
  }
}
