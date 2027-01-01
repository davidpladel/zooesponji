import { Capacitor } from '@capacitor/core';
import * as Phaser from 'phaser';
import type { Vec } from '../core/movement';
import type { ToggleKey } from '../core/save';
import { APP_VERSION } from '../core/version';
import { STRINGS, t, type StringKey } from '../data/strings';
import { sfx } from '../systems/audio';
import { bus } from '../systems/events';
import { LANGUAGES, LANGUAGE_CHIP, getLanguage, setLanguage, type Language } from '../systems/language';
import { openLegal } from '../systems/legal';
import { askQuit } from '../systems/platform';
import { getSession } from '../systems/session';
import { menuLessons } from '../core/lessons';
import type { TutorialSceneData } from './TutorialScene';
import { newLook } from '../ui/look';
import { addIcon, type IconName } from '../ui/icons';
import { makePressable } from '../ui/press';
import { addUiText } from '../ui/text';
import { PILL, UI, textStyle, type PillColor } from '../ui/theme';
import { addCloseBadge, addHeartLine, addPanel, addPillButton, addRibbonTitle, addVeil, pillImage, restartOnResize } from '../ui/widgets';
import { markBox, markText } from '../ui/textBox';
import { wrapStyle } from '../ui/wrap';
import { pickerLayout } from '../ui/pickerLayout';

const TOGGLES: readonly { key: ToggleKey; icon: IconName; label: StringKey }[] = [
  { key: 'music', icon: 'music', label: 'settings.music' },
  { key: 'sfx', icon: 'volume', label: 'settings.sfx' },
  { key: 'joystick', icon: 'joystick', label: 'settings.joystick' },
  { key: 'stats', icon: 'chart', label: 'settings.stats' },
];

/** Ventanas que pueden estar abiertas debajo del menú; sus textos ya están pintados en el idioma anterior. */
const OVERLAYS = ['Book', 'Sign', 'Board', 'Shop', 'Feed', 'Clean', 'Cure', 'Clinic'] as const;

type ButtonKey = 'learn' | 'privacy' | 'quit';

const BUTTONS: Record<ButtonKey, { color: PillColor; icon: IconName }> = {
  learn: { color: 'green', icon: 'play' },
  privacy: { color: 'blue', icon: 'shield' },
  quit: { color: 'red', icon: 'door' },
};

/** Desplazamiento de la lista de idiomas: `apply` solo existe si la lista no cabe y se arrastra. */
interface PickerScroll {
  y: number;
  max: number;
  /** Borde de arriba y de abajo de la ventana por la que se ve la lista. */
  top: number;
  bottom: number;
  /** El dedo ha arrastrado la lista: ese toque no elige idioma. */
  dragged: boolean;
  apply?: (y: number) => void;
}

interface Chip {
  color: PillColor;
  label: string;
  icon?: IconName;
  text?: string;
  dim?: boolean;
}

/**
 * Menú de ajustes: música, sonido, joystick, estadísticas, idioma, privacidad, salir y créditos.
 * Sin puerta parental: la privacidad se lee dentro del juego y nada lleva fuera de él.
 */
export class SettingsScene extends Phaser.Scene {
  private readonly toggles = new Map<ToggleKey, Phaser.GameObjects.Container>();
  private readonly buttons = new Map<ButtonKey, Phaser.GameObjects.Container>();
  private language: Phaser.GameObjects.Container | null = null;
  /** La lista de idiomas, si está abierta: lo que hay que borrar al cerrarla y dónde está cada botón. */
  private picker: { parts: Phaser.GameObjects.GameObject[]; options: Map<Language, Phaser.GameObjects.Container>; scroll: PickerScroll } | null = null;
  /** Ya se ha pulsado el idioma: se ignoran más toques hasta que el menú se monte de nuevo. */
  private switching = false;
  /** El mundo estaba en marcha al abrir: al cerrar se reanuda. */
  private pausedWorld = false;
  /** Ancho que tiene el nombre de cada ficha. */
  private labelRoom = 100;

  constructor() {
    super('Settings');
  }

  init(data: { pausedWorld?: boolean } = {}): void {
    this.toggles.clear();
    this.buttons.clear();
    this.language = null;
    this.picker = null;
    this.switching = false;
    if (data.pausedWorld !== undefined) this.pausedWorld = data.pausedWorld;
  }

  create(): void {
    sfx.setPaused('menu', true);
    const { width, height } = this.scale;
    // Tocar fuera del panel cierra.
    addVeil(this, () => this.close());
    const panelW = Math.min(width * 0.88, height * 1.75, 820);
    const panelH = height * 0.84;
    const panelY = height * 0.55;
    const top = panelY - panelH / 2;
    addPanel(this, width / 2, panelY, panelW, panelH);
    addRibbonTitle(this, width / 2, top, Math.min(panelW * 0.5, 380), Phaser.Math.Clamp(height * 0.15, 44, 84), t('settings.title'));
    const badge = Phaser.Math.Clamp(height * 0.13, 44, 64);
    addCloseBadge(this, width / 2 + panelW / 2 - badge * 0.35, top + badge * 0.35, () => this.close(), badge);

    // Cinco fichas en fila: los cuatro interruptores y el idioma.
    const slots = TOGGLES.length + 1;
    // Cada ficha tiene su hueco a lo ancho del panel: su nombre (16 px como poco) no puede pasar de ahí.
    const pitch = Math.min((panelW - 40) / slots, 200);
    const size = Phaser.Math.Clamp(Math.min(height * 0.2, pitch * 0.75), 56, 140);
    this.labelRoom = pitch - 4;
    const slotX = (i: number): number => width / 2 + (i - (slots - 1) / 2) * pitch;
    const rowY = height * 0.36;
    TOGGLES.forEach((toggle, i) => {
      const chip = this.add.container(slotX(i), rowY).setSize(size, size);
      makePressable(chip, () => void this.flip(toggle.key));
      this.toggles.set(toggle.key, chip);
      this.renderToggle(toggle.key);
    });
    this.language = this.add.container(slotX(TOGGLES.length), rowY).setSize(size, size);
    makePressable(this.language, () => this.openPicker());
    this.paintChip(this.language, { color: 'blue', text: LANGUAGE_CHIP[getLanguage()], label: t('settings.language') });

    this.addButtons(height * 0.7, panelW);
    const creditSize = Math.round(Math.min(height * 0.045, panelW * 0.036));
    addHeartLine(this, width / 2, height * 0.82, t('credits.madeBy'), textStyle(creditSize, UI.brown, UI.cream));
    const footer = APP_VERSION ? `${t('credits.copyright')} · v${APP_VERSION}` : t('credits.copyright');
    const footerSize = Math.round(Math.max(12, Math.min(height * 0.03, panelW * 0.028)));
    // Aviso legal: para adultos, pequeño a propósito.
    markText(this.add.text(width / 2, height * 0.9, footer, { fontFamily: 'sans-serif', fontSize: `${footerSize}px`, color: '#9a7a55' }).setOrigin(0.5), { small: true });

    this.input.keyboard?.on('keydown-ESC', this.close, this);
    restartOnResize(this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.input.keyboard?.off('keydown-ESC', this.close, this));
  }

  close(): void {
    if (!this.scene.isActive()) return;
    // Con la lista de idiomas abierta, Esc (o Atrás) cierra solo la lista.
    if (this.picker) {
      this.closePicker();
      return;
    }
    sfx.play('tap');
    this.scene.stop();
    sfx.setPaused('menu', false);
    if (this.pausedWorld) this.scene.resume('World');
    this.pausedWorld = false;
  }

  /** Texto de créditos visible (para pruebas). */
  creditsText(): string {
    return t('credits.madeBy');
  }

  togglePos(key: ToggleKey): Vec | null {
    const button = this.toggles.get(key);
    return button ? { x: button.x, y: button.y } : null;
  }

  buttonPos(key: ButtonKey): Vec | null {
    const button = this.buttons.get(key);
    return button ? { x: button.x, y: button.y } : null;
  }

  languagePos(): Vec | null {
    return this.language ? { x: this.language.x, y: this.language.y } : null;
  }

  /**
   * Dónde está el botón de un idioma en la lista abierta (para pruebas). Si la lista se desplaza, antes la
   * mueve para que el botón se vea entero y devuelve dónde queda.
   */
  languageOptionPos(lang: Language): Vec | null {
    const option = this.picker?.options.get(lang);
    if (!option || !this.picker) return null;
    const scroll = this.picker.scroll;
    if (scroll.apply) {
      const half = option.height / 2;
      if (option.y - half < scroll.top) scroll.apply(scroll.y - (scroll.top - (option.y - half)));
      else if (option.y + half > scroll.bottom) scroll.apply(scroll.y + (option.y + half - scroll.bottom));
    }
    return { x: option.x, y: option.y };
  }

  /** Nombre del idioma que enseña el botón (para pruebas). */
  languageLabel(): string {
    return t('settings.language');
  }

  private async flip(key: ToggleKey): Promise<void> {
    const session = getSession();
    await session.updateSettings({ [key]: !session.settings[key] });
    sfx.play('tap');
    this.renderToggle(key);
  }

  /** Encendido: ficha verde. Apagado: gris con el icono atenuado. */
  private renderToggle(key: ToggleKey): void {
    const chip = this.toggles.get(key);
    const toggle = TOGGLES.find((x) => x.key === key);
    if (!chip || !toggle) return;
    const on = getSession().settings[key];
    this.paintChip(chip, { color: on ? 'green' : 'gray', icon: toggle.icon, label: t(toggle.label), dim: !on });
    chip.setData('on', on);
  }

  /** Raya coral de lado a lado de la rodaja. */
  private slash(size: number, cy: number): Phaser.GameObjects.Graphics {
    const r = size * 0.28;
    const g = this.add.graphics({ y: cy });
    for (const [width, color] of [[0.11, 0xffffff], [0.06, 0xe8493c]] as const) {
      g.lineStyle(size * width, color).lineBetween(-r, r, r, -r);
      g.fillStyle(color).fillCircle(-r, r, (size * width) / 2).fillCircle(r, -r, (size * width) / 2);
    }
    return g;
  }

  /** Repinta una ficha cuadrada (el contenedor se conserva: es el que recibe los toques). */
  private paintChip(chip: Phaser.GameObjects.Container, o: Chip): void {
    const size = chip.width;
    const cy = -size * 0.04;
    chip.removeAll(true);
    chip.add(pillImage(this, size, size, o.color, size * 0.26));
    if (o.icon) chip.add(addIcon(this, 0, cy, o.icon, size * 0.56).setAlpha(o.dim ? (newLook() ? 0.85 : 0.55) : 1));
    // Con los menús nuevos, lo apagado va además tachado: el gris solo no lo decía.
    if (o.dim && newLook()) chip.add(this.slash(size, cy));
    if (o.text) chip.add(addUiText(this, 0, cy, o.text, textStyle(Math.round(size * 0.4), '#ffffff', PILL[o.color].stroke)).setOrigin(0.5));
    // El nombre va debajo y, si no cabe en su hueco, en dos líneas (nunca más pequeño de 16 px).
    const labelSize = Math.max(16, Math.round(size * 0.22));
    const label = addUiText(this, 0, size * 0.56, o.label, {
      ...textStyle(labelSize, UI.brown, UI.cream),
      align: 'center',
      wordWrap: wrapStyle(this.labelRoom),
    })
      .setLineSpacing(-labelSize * 0.3)
      .setOrigin(0.5, 0);
    markBox(label, this.labelRoom);
    chip.add(label);
  }

  /**
   * La lista de idiomas, por encima del menú: cada uno escrito en su propio idioma, el actual en verde.
   * Tocar fuera la cierra sin cambiar nada.
   */
  private openPicker(): void {
    if (this.picker || this.switching) return;
    sfx.play('tap');
    const { width, height } = this.scale;
    const parts: Phaser.GameObjects.GameObject[] = [];
    const options = new Map<Language, Phaser.GameObjects.Container>();
    parts.push(addVeil(this, () => this.closePicker()).setDepth(40));
    // Las columnas según el espacio (de 3 a 6), botones de 44 px de alto como mínimo y nombres de 16 px
    // como mínimo. Solo si ni así caben, la lista se desplaza con el dedo (spec 2026-12-09, apartado 5).
    const layout = pickerLayout(width, height, LANGUAGES.length);
    const { cols, rows, btnW, btnH, gap, panelW, panelH, padY } = layout;
    const panel = addPanel(this, width / 2, height / 2, panelW, panelH).setDepth(41);
    // addPanel monta detrás una zona que se traga los toques: también es de la lista y se borra con ella.
    const blocker = this.children.list.at(-1)!;
    (blocker as Phaser.GameObjects.Zone).setDepth(41);
    parts.push(panel, blocker);
    const viewH = panelH - 2 * padY;
    const gridH = rows * btnH + (rows - 1) * gap;
    const top = height / 2 - Math.min(gridH, viewH) / 2;
    const current = getLanguage();
    const scroll = { y: 0, max: Math.max(0, gridH - viewH), top, bottom: top + viewH, dragged: false };
    const baseY = new Map<Language, number>();
    LANGUAGES.forEach((lang, i) => {
      const x = width / 2 + ((i % cols) - (cols - 1) / 2) * (btnW + gap);
      const y = top + btnH / 2 + Math.floor(i / cols) * (btnH + gap);
      const color: PillColor = lang === current ? 'green' : 'blue';
      // El botón encoge la letra hasta 16 px y, si así no cabe, parte el nombre en dos líneas.
      const button = addPillButton(this, x, y, btnW, btnH, {
        color,
        label: STRINGS[lang]['settings.language'],
        radius: btnH * 0.3,
        onTap: () => {
          // Tras arrastrar la lista, o en un botón tapado por el borde, el toque no elige.
          if (scroll.dragged || !this.optionVisible(button, btnH, scroll)) return;
          void this.switchLanguage(lang);
        },
      }).setDepth(42);
      // Cada nombre en su idioma: de derecha a izquierda solo el árabe (el botón lo toma del idioma actual).
      // `setRTL` no vuelve a pintar el texto: hace falta `updateText`.
      for (const part of button.list) if (part instanceof Phaser.GameObjects.Text) part.setRTL(lang === 'ar').updateText();
      baseY.set(lang, y);
      options.set(lang, button);
      parts.push(button);
    });
    if (layout.scroll) this.makeScrollable(parts, options, baseY, scroll, btnH);
    this.picker = { parts, options, scroll };
  }

  /** Un botón de la lista se ve entero (no lo tapa el borde de la lista al desplazarla). */
  private optionVisible(button: Phaser.GameObjects.Container, btnH: number, scroll: { top: number; bottom: number }): boolean {
    return button.y - btnH / 2 >= scroll.top - 1 && button.y + btnH / 2 <= scroll.bottom + 1;
  }

  /**
   * La lista se arrastra arriba y abajo con el dedo. Solo hace falta en pantallas más bajas que las del juego:
   * en vez de recortar (Phaser 4 no tiene máscaras sencillas en WebGL), el botón que no se ve entero se esconde.
   */
  private makeScrollable(
    parts: Phaser.GameObjects.GameObject[],
    options: Map<Language, Phaser.GameObjects.Container>,
    baseY: Map<Language, number>,
    scroll: PickerScroll,
    btnH: number,
  ): void {
    // Pieza vacía de la lista: al cerrarla se borra con las demás y suelta los avisos del dedo.
    const anchor = this.add.zone(0, 0, 0, 0);
    parts.push(anchor);
    scroll.apply = (y: number): void => {
      scroll.y = Phaser.Math.Clamp(y, 0, scroll.max);
      for (const [lang, button] of options) {
        button.y = baseY.get(lang)! - scroll.y;
        button.setVisible(this.optionVisible(button, btnH, scroll));
      }
    };
    scroll.apply(0);
    let start: { pointer: number; scroll: number } | null = null;
    const down = (pointer: Phaser.Input.Pointer): void => {
      start = pointer.y >= scroll.top && pointer.y <= scroll.bottom ? { pointer: pointer.y, scroll: scroll.y } : null;
      scroll.dragged = false;
    };
    const move = (pointer: Phaser.Input.Pointer): void => {
      if (!start || !pointer.isDown) return;
      const dy = pointer.y - start.pointer;
      if (Math.abs(dy) > 8) scroll.dragged = true;
      if (scroll.dragged) scroll.apply?.(start.scroll - dy);
    };
    // Al soltar se deja pasar el toque del botón (va antes) y luego se olvida el arrastre.
    const up = (): void => {
      start = null;
      this.time.delayedCall(0, () => (scroll.dragged = false));
    };
    this.input.on('pointerdown', down);
    this.input.on('pointermove', move);
    this.input.on('pointerup', up);
    anchor.once(Phaser.GameObjects.Events.DESTROY, () => {
      this.input.off('pointerdown', down);
      this.input.off('pointermove', move);
      this.input.off('pointerup', up);
    });
  }

  private closePicker(): void {
    if (!this.picker) return;
    sfx.play('tap');
    this.picker.parts.forEach((part) => part.destroy());
    this.picker = null;
  }

  /**
   * Cambia de idioma sin recargar. Se guarda antes de tocar nada: no se pierde partida.
   * Los rótulos del mundo se pintan una sola vez al montarlo, así que el mundo se monta de nuevo
   * (la cuidadora vuelve a la entrada) y se queda en pausa debajo del menú. El HUD no tiene textos fijos.
   */
  private async switchLanguage(next: Language): Promise<void> {
    if (this.switching) return;
    if (next === getLanguage()) {
      this.closePicker();
      return;
    }
    this.switching = true;
    await getSession().updateSettings({ language: next });
    setLanguage(next);
    sfx.play('tap');
    for (const key of OVERLAYS) {
      if (this.scene.isActive(key) || this.scene.isPaused(key)) this.scene.stop(key);
    }
    // Las operaciones de escena se aplican en orden en el siguiente paso: parar, montar, pausar.
    this.scene.stop('World');
    this.scene.launch('World');
    // Si el menú se cerró mientras se guardaba, el mundo se queda en marcha y el menú no se reabre.
    if (!this.scene.isActive()) return;
    this.scene.pause('World');
    this.scene.restart({ pausedWorld: true });
  }

  /** Aprender y Privacidad siempre; Salir solo en la app (una web no se puede cerrar a sí misma). */
  private addButtons(y: number, panelW: number): void {
    const { width, height } = this.scale;
    const keys: ButtonKey[] = Capacitor.isNativePlatform() ? ['learn', 'privacy', 'quit'] : ['learn', 'privacy'];
    const h = Phaser.Math.Clamp(height * 0.13, 44, 72);
    const w = Math.min((panelW - 48 - 24 * keys.length) / keys.length, h * 4);
    keys.forEach((key, i) => {
      const x = width / 2 + (i - (keys.length - 1) / 2) * (w + 24);
      const button = addPillButton(this, x, y, w, h, { ...BUTTONS[key], label: t(`settings.${key}`), onTap: () => this.press(key) });
      this.buttons.set(key, button);
    });
  }

  private press(key: ButtonKey): void {
    sfx.play('tap');
    if (key === 'learn') {
      // Se vuelve a ver desde el principio, sobre la partida de verdad (sin dar ni quitar monedas), y detrás,
      // seguidas, la de la limpieza y la de la clínica si ya las tiene.
      if (this.scene.isActive('Tutorial')) this.scene.stop('Tutorial');
      this.close();
      this.scene.launch('Tutorial', { from: 'menu', lessons: menuLessons(getSession().state) } satisfies TutorialSceneData);
      return;
    }
    if (key === 'privacy') {
      bus.emit('legal-opened', {});
      openLegal();
      return;
    }
    const game = this.game;
    this.close();
    askQuit(game);
  }
}
