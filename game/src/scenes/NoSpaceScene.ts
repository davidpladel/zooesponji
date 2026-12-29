import * as Phaser from 'phaser';
import type { Vec } from '../core/movement';
import { t } from '../data/strings';
import { sfx } from '../systems/audio';
import { askQuit } from '../systems/platform';
import { getSpaceGuard } from '../systems/spaceGuardInstall';
import { smooth } from '../ui/paint';
import { drawCall, drawFullPhone, drawRetry, type SpaceCtx } from '../ui/spaceArt';
import { addUiText } from '../ui/text';
import { markBox } from '../ui/textBox';
import { UI, inkStyle } from '../ui/theme';
import { addPanel, addPillButton, addRibbonTitle, coinImage, restartOnResize } from '../ui/widgets';
import { wrapStyle } from '../ui/wrap';

function picture(scene: Phaser.Scene, name: string, w: number, h: number, draw: (ctx: SpaceCtx, w: number, h: number) => void): Phaser.GameObjects.Image {
  const key = `ui-space-${name}-${Math.round(w)}x${Math.round(h)}`;
  if (!scene.textures.exists(key)) {
    const texture = scene.textures.createCanvas(key, Math.ceil(w), Math.ceil(h));
    if (!texture) throw new Error(`No se pudo crear la textura ${key}`);
    draw(texture.context, w, h);
    texture.refresh();
    smooth(scene, key);
  }
  return scene.add.image(0, 0, key);
}

/**
 * No queda sitio en el móvil para guardar: no se puede jugar hasta que un mayor lo arregle (David, 2026-12-29). Para el
 * niño, el dibujo; para el adulto, el texto. La abre y la cierra `SpaceGuard`. Sin botón a los ajustes del móvil: ahí un
 * niño podría borrar cosas de la familia.
 */
export class NoSpaceScene extends Phaser.Scene {
  private again: Phaser.GameObjects.Container | null = null;
  private exit: Phaser.GameObjects.Container | null = null;
  private asking = false;

  constructor() {
    super('NoSpace');
  }

  create(): void {
    this.asking = false;
    const { width, height } = this.scale;
    this.add.rectangle(0, 0, width, height, UI.veil, 1).setOrigin(0).setInteractive();
    const panelW = Math.min(width * 0.92, height * 1.9);
    const panelH = height * 0.86;
    const panelY = height * 0.55;
    const left = width / 2 - panelW / 2;
    const top = panelY - panelH / 2;
    addPanel(this, width / 2, panelY, panelW, panelH);
    const ribbonH = Phaser.Math.Clamp(height * 0.14, 44, 96);
    addRibbonTitle(this, width / 2, top, Math.min(panelW * 0.8, height * 1.3), ribbonH, t('space.title'));

    const buttonH = Phaser.Math.Clamp(panelH * 0.2, 52, 120);
    const buttonY = panelY + panelH / 2 - buttonH * 0.62;

    // Entre el título y los botones van el dibujo y el texto. Manda el texto: el dibujo se queda con lo que sobra.
    const gap = panelH * 0.02;
    const areaTop = top + ribbonH / 2 + gap;
    const area = buttonY - buttonH / 2 - gap - areaTop;
    const textW = panelW * 0.88;
    let size = Math.round(Phaser.Math.Clamp(height * 0.06, 16, 34));
    const text = addUiText(this, width / 2, 0, t('space.text'), { ...inkStyle(size), align: 'center', wordWrap: wrapStyle(textW) }).setOrigin(0.5);
    while (area - gap - text.height < panelH * 0.38 && size > 16) text.setFontSize(--size);
    const drawH = Phaser.Math.Clamp(area - gap - text.height, panelH * 0.2, panelH * 0.42);
    const textH = area - gap - drawH;
    text.setY(areaTop + drawH + gap + textH / 2);
    markBox(text, textW, textH);

    // El dibujo: el móvil lleno, la moneda que no cabe y el peque que llama a un mayor.
    const drawY = areaTop + drawH / 2;
    const phone = picture(this, 'phone', drawH * 0.62, drawH, drawFullPhone).setPosition(width / 2 - drawH * 0.62, drawY);
    picture(this, 'call', drawH * 1.3, drawH, drawCall).setPosition(width / 2 + drawH * 0.85, drawY);
    const coin = coinImage(this, Math.round(drawH * 0.3));
    coin.setPosition(phone.x - drawH * 0.85, drawY);
    // Va hacia el móvil, choca y vuelve.
    this.tweens.add({ targets: coin, x: phone.x - drawH * 0.42, duration: 520, ease: 'Quad.easeIn', yoyo: true, hold: 60, repeat: -1, repeatDelay: 700 });

    this.again = addPillButton(this, width / 2, buttonY, buttonH * 1.7, buttonH, { color: 'green', onTap: () => void this.retry() });
    this.again.add(picture(this, 'retry', buttonH * 0.66, buttonH * 0.66, drawRetry).setY(-Math.round(buttonH * 0.045)));
    // La puerta de salida: el niño nunca queda atrapado.
    const door = buttonH * 0.78;
    this.exit = addPillButton(this, left + panelW - door * 0.95, buttonY, door, door, { color: 'red', icon: 'door', onTap: () => askQuit(this.game) });
    restartOnResize(this);
  }

  /** Vuelve a mirar. Si sigue lleno, el botón dice que no con la cabeza; si ya hay sitio, el guardián cierra esta pantalla. */
  private async retry(): Promise<void> {
    if (this.asking) return;
    this.asking = true;
    sfx.play('tap');
    const free = (await getSpaceGuard()?.retry()) ?? true;
    this.asking = false;
    if (free || !this.scene.isActive() || !this.again) return;
    this.tweens.add({ targets: this.again, angle: { from: -6, to: 6 }, duration: 70, yoyo: true, repeat: 2, onComplete: () => this.again?.setAngle(0) });
  }

  // --- API para pruebas ---

  retryPos(): Vec | null {
    return this.again ? { x: this.again.x, y: this.again.y } : null;
  }

  exitPos(): Vec | null {
    return this.exit ? { x: this.exit.x, y: this.exit.y } : null;
  }
}
