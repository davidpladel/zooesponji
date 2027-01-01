import type { BookPage } from '../data/book';
import { chapterTitleKey } from '../data/book';
import { isContentPage } from '../core/book';
import { isCountPage, signName, signPages, speciesNameKey, type CountPage, type SignRef } from '../core/signPages';
import { t } from '../data/strings';
import { sfx } from '../systems/audio';
import { bus } from '../systems/events';
import { getLanguage, isRtl } from '../systems/language';
import { getSession } from '../systems/session';
import { newLook } from '../ui/look';
import { addUiText } from '../ui/text';
import { textStyle } from '../ui/theme';
import { BookScene } from './BookScene';

export interface SignSceneData {
  sign: SignRef;
  /** Hoja por la que se abre (id). Sin ella, la primera. */
  page?: string;
  /** Se vuelve a montar porque ha cambiado el tamaño de la pantalla: no es abrirlo otra vez. */
  resized?: boolean;
}

/** Los dibujos se reparten como si fueran al menos estos: si son dos, no salen gigantes. */
const ROW = 5;

/**
 * Lo que abre un cartel del zoo: las hojas del libro de los animales de esa jaula, o de esa zona, y cuántos se tienen de cada tipo. No toca
 * nada del libro: ni por dónde iba, ni lo leído, ni sus estadísticas.
 */
export class SignScene extends BookScene {
  private sign!: SignRef;
  private resized = false;
  /** Con un recuento abierto: qué dibujos hay y dónde (para pruebas). */
  private drawings: { id: string; owned: boolean; x: number; y: number; width: number; height: number }[] = [];

  constructor() {
    super('Sign');
  }

  override init(data: Partial<SignSceneData> = {}): void {
    this.sign = data.sign ?? { kind: 'pen', id: 'leon' };
    this.resized = data.resized ?? false;
    this.pages = signPages(this.sign, getSession().state);
    this.content = [];
    this.index = Math.max(0, this.pages.findIndex((p) => p.id === data.page));
  }

  /** El recuento abierto: qué animales salen, en color o en silueta, y dónde. Null en las demás hojas. */
  countSheet(): { species: string; drawings: readonly { id: string; owned: boolean; x: number; y: number; width: number; height: number }[] } | null {
    const page = this.pages[this.index];
    return page && isCountPage(page) ? { species: page.species, drawings: this.drawings } : null;
  }

  pageIds(): string[] {
    return this.pages.map((p) => p.id);
  }

  override pageText(): string {
    const page = this.pages[this.index];
    return page && isCountPage(page) ? `${t(speciesNameKey(page.species))} ${this.countText(page)}` : super.pageText();
  }

  protected override opened(): void {
    if (this.resized) return;
    sfx.play('tap');
    bus.emit('sign-opened', { sign: signName(this.sign) });
  }

  protected override whereItWas(): object {
    return { sign: this.sign, page: this.pages[this.index]?.id, resized: true } satisfies SignSceneData;
  }

  /** Aquí no hay páginas nuevas: el ✨ y el quedar leída son del libro. */
  protected override shown(page: BookPage): boolean {
    const sign = signName(this.sign);
    if (isCountPage(page)) bus.emit('sign-count', { sign, species: page.species, owned: page.animals.filter((a) => a.owned).length });
    else if (isContentPage(page)) bus.emit('sign-page', { sign, residentId: page.id });
    return false;
  }

  protected override closing(): void {
    bus.emit('sign-closed', {});
  }

  protected override goBack(): void {
    this.scene.resume('World', { from: 'sign' });
  }

  protected override paintSheet(page: BookPage): void {
    this.drawings = [];
    if (isCountPage(page)) this.showCount(page);
    else super.paintSheet(page);
  }

  private countText(page: CountPage): string {
    return t('book.count', { n: page.animals.filter((a) => a.owned).length, total: page.animals.length });
  }

  /** El nombre del animal, un dibujo por cada uno (en silueta los que faltan) y, grande, «3 de 5». */
  private showCount(page: CountPage): void {
    const p = this.panel;
    const size = this.titleSize();
    this.heading(t(chapterTitleKey(page.chapter)));
    this.penMedal(page.penId);
    const text = (y: number, label: string, px: number, maxW: number): void => {
      const object = addUiText(this, p.centerX, y, label, { ...textStyle(px, '#5d4037'), strokeThickness: 0 }).setOrigin(0.5);
      for (let s = px; object.width > maxW && s > 16; s -= 2) object.setFontSize(s - 2);
      this.content.push(object);
    };
    text(p.y + p.height * 0.2, t(speciesNameKey(page.species)), Math.round(size * 1.3), p.width * 0.8);
    const step = (p.width * 0.92) / Math.max(ROW, page.animals.length);
    const w = step * 0.9;
    const h = Math.min(p.height * 0.44, w * 1.25);
    const y = p.y + p.height * 0.53;
    const dir = isRtl(getLanguage()) ? -1 : 1;
    page.animals.forEach((animal, i) => {
      const x = p.centerX + (i - (page.animals.length - 1) / 2) * step * dir;
      const drawn = newLook() ? this.photo(animal.page, x, y, w, h, animal.owned) : this.picture(animal.page, x, y, h * 0.8, animal.owned, w - 34);
      this.content.push(...drawn);
      this.drawings.push({ id: animal.page.id, owned: animal.owned, x, y, width: w, height: h });
    });
    text(p.y + p.height * 0.87, this.countText(page), Math.round(size * 1.7), p.width * 0.8);
  }
}
