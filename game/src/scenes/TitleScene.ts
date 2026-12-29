import * as Phaser from 'phaser';
import { t } from '../data/strings';
import { sfx } from '../systems/audio';
import { getSpaceGuard } from '../systems/spaceGuardInstall';
import { getUpdateNotice } from '../systems/updateNoticeInstall';
import { textStyle } from '../ui/theme';
import { holdPortraits, portraitImage } from '../ui/bookArt';
import { TITLE_BG_3D, addTitleBackdrop, newCover, titleLayout } from '../ui/titleBackdrop';
import { markText } from '../ui/textBox';
import { addHeartLine, addPillButton, restartOnResize } from '../ui/widgets';

/** Quién saluda en la portada nueva: su sitio desde el centro (en altos de pantalla), dónde pisa y su tamaño. */
const GREETERS = [
  { look: 'leon', x: -0.62, foot: 0.6, size: 0.36 },
  { look: 'cabra', x: -0.36, foot: 0.62, size: 0.26 },
  { look: 'pinguino', x: 0.38, foot: 0.62, size: 0.26 },
  { look: 'panda', x: 0.64, foot: 0.6, size: 0.36 },
];

export class TitleScene extends Phaser.Scene {
  private started = false;

  constructor() {
    super('Title');
  }

  init(): void {
    this.started = false;
  }

  /** Texto del botón de jugar (para pruebas). */
  playLabel(): string {
    return t('title.play');
  }

  create(): void {
    const { width, height } = this.scale;
    const layout = addTitleBackdrop(this);
    const cover = newCover(this);
    if (cover) {
      holdPortraits(this, () => this.greet());
      this.greet();
    }

    // El botón va dentro de un contenedor que late; así el latido no pelea con el efecto al pulsar.
    const pulse = this.add.container(width / 2, layout.buttonY).setScale(0.8);
    const big = height * 0.27;
    pulse.add(
      cover
        ? addPillButton(this, 0, 0, big, big, { color: 'green', icon: 'play', onTap: () => this.play() })
        : addPillButton(this, 0, 0, layout.buttonW, layout.buttonH, { color: 'yellow', icon: 'play', label: t('title.play'), onTap: () => this.play() }),
    );
    this.tweens.add({
      targets: pulse,
      scale: 1,
      duration: 200,
      ease: 'Back.easeOut',
      onComplete: () => this.tweens.add({ targets: pulse, scale: 1.04, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.InOut' }),
    });

    const creditSize = Math.round(Math.max(16, height * 0.05));
    addHeartLine(this, width / 2, height * 0.89, t('title.credits'), textStyle(creditSize, '#ffffff', '#5a3210'));
    const copySize = Math.round(Math.max(12, height * 0.032));
    // El aviso legal es pequeño a propósito (lo lee un adulto).
    markText(
      this.add
        .text(width / 2, height * 0.89 + creditSize * 1.15, t('credits.copyright'), { ...textStyle(copySize, '#ffffff', '#5a3210'), fontFamily: 'sans-serif', fontStyle: 'normal' })
        .setOrigin(0.5),
      { small: true },
    );
    restartOnResize(this);
    // El título es el momento seguro para el aviso de actualizar (si toca y Play lo permite).
    void getUpdateNotice()?.check();
    // Y para ver si queda sitio donde guardar.
    void getSpaceGuard()?.check();
  }

  /** Para las pruebas: dónde está el botón de jugar. */
  playPos(): { x: number; y: number } {
    const { width, height } = this.scale;
    return { x: width / 2, y: titleLayout(width, height, newCover(this)).buttonY };
  }

  /** Cuatro animales junto al arco, dando saltitos cada uno a su ritmo. Los que no caben a los lados, no salen. */
  private greet(): void {
    const { width, height } = this.scale;
    GREETERS.forEach(({ look, x, foot, size }, i) => {
      const at = width / 2 + x * height;
      const px = size * height;
      if (at - px / 2 < 0 || at + px / 2 > width) return;
      const animal = portraitImage(this, look, at, foot * height, px);
      if (animal) this.tweens.add({ targets: animal, y: animal.y - px * 0.05, duration: 420 + i * 45, delay: i * 160, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    });
  }

  private play(): void {
    if (this.started) return;
    this.started = true;
    sfx.unlock();
    const space = getSpaceGuard();
    if (!space) return this.enter();
    // Se mira otra vez al pulsar: sin sitio para guardar no se entra, y la pantalla que lo explica ya está abierta.
    void space.check().then((ok) => {
      if (!this.started) return;
      if (ok && this.scene.isActive()) this.enter();
      else this.started = false;
    });
  }

  private enter(): void {
    // El fondo de la portada no hace falta en el parque.
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.textures.exists(TITLE_BG_3D) && this.textures.remove(TITLE_BG_3D));
    this.scene.start('World');
    this.scene.launch('Hud');
  }
}
