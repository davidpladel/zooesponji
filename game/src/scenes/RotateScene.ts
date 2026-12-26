import * as Phaser from 'phaser';
import { getArt } from '../art/art';
import { holdPortraits, portraitImage } from '../ui/bookArt';

/** Capa "gira el móvil" (solo web; en Android la orientación está bloqueada): un móvil que gira, sin texto. */
export class RotateScene extends Phaser.Scene {
  /** Sale también mientras carga el juego: el león se pide en cuanto se sabe qué dibujos hay. */
  private asked = false;
  private addLion: () => void = () => undefined;

  constructor() {
    super('Rotate');
  }

  create(): void {
    const { width, height } = this.scale;
    this.add.rectangle(0, 0, width, height, 0x1d2b1f, 1).setOrigin(0).setInteractive();
    const phoneH = Math.min(width, height) * 0.4;
    const phoneW = phoneH * 0.55;
    const phone = this.add.container(width / 2, height / 2);
    phone.add(this.add.rectangle(0, 0, phoneW, phoneH, 0x263238).setStrokeStyle(6, 0xffd54a));
    phone.add(this.add.rectangle(0, 0, phoneW * 0.8, phoneH * 0.75, 0x5fa84a));
    phone.add(this.add.circle(0, phoneH * 0.43, phoneW * 0.06, 0xffd54a));
    this.asked = false;
    this.addLion = () => {
      const lion = portraitImage(this, 'leon', 0, phoneW * 0.36, phoneW * 0.72);
      if (lion) phone.add(lion);
    };
    this.turnArrow(width / 2 + phoneH * 0.55, height / 2 - phoneH * 0.55, phoneH * 0.17);
    // Vertical → horizontal, en bucle.
    this.tweens.add({ targets: phone, angle: -90, duration: 900, hold: 700, repeatDelay: 500, ease: 'Cubic.easeInOut', repeat: -1 });
  }

  override update(): void {
    if (this.asked || !getArt()) return;
    this.asked = true;
    holdPortraits(this, this.addLion);
    this.addLion();
  }

  /** Flecha que da casi una vuelta, hacia donde gira el móvil. */
  private turnArrow(x: number, y: number, r: number): void {
    const g = this.add.graphics({ x, y });
    g.lineStyle(r * 0.3, 0xffd54a).beginPath();
    g.arc(0, 0, r, Phaser.Math.DegToRad(-60), Phaser.Math.DegToRad(200)).strokePath();
    // La punta, donde empieza el arco: va hacia la izquierda, al revés que las agujas del reloj.
    g.fillStyle(0xffd54a).fillTriangle(r * 0.74, -r * 1.28, r * 0.26, -r * 0.45, -r * 0.18, -r * 1.26);
  }
}
