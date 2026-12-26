import * as Phaser from 'phaser';
import type { Vec } from '../core/movement';
import { t } from '../data/strings';
import { sfx } from '../systems/audio';
import { bus } from '../systems/events';
import { newLook } from '../ui/look';
import { addPanel, addPillButton, addRibbonTitle, addVeil, restartOnResize, type PillOptions } from '../ui/widgets';

export interface QuitSceneData {
  /** Guarda y cierra la app. */
  onConfirm: () => void;
}

/** «¿Salir del zoo?»: seguir jugando (grande, verde) o salir (rojo). Se abre con atrás en Android o con «Salir» en ajustes. */
export class QuitScene extends Phaser.Scene {
  private onConfirm: () => void = () => {};
  private yes!: Phaser.GameObjects.Container;
  private stay!: Phaser.GameObjects.Container;

  constructor() {
    super('Quit');
  }

  init(data: QuitSceneData): void {
    if (data?.onConfirm) this.onConfirm = data.onConfirm;
  }

  create(): void {
    const { width, height } = this.scale;
    if (this.scene.isActive('World')) this.scene.pause('World');
    addVeil(this, () => this.close());
    const panelW = Math.min(width * 0.8, 600);
    const panelH = height * 0.56;
    const panelY = height * 0.56;
    addPanel(this, width / 2, panelY, panelW, panelH);
    addRibbonTitle(this, width / 2, panelY - panelH / 2, Math.min(panelW * 0.8, 440), Phaser.Math.Clamp(height * 0.15, 44, 84), t('quit.ask'));

    // Con los menús nuevos, ▶ grande y la puerta, sin letras (la pregunta se queda).
    const bare = newLook();
    const stayH = Phaser.Math.Clamp(height * (bare ? 0.27 : 0.19), 52, bare ? 140 : 96);
    const stayW = bare ? stayH : Math.min(panelW * 0.54, stayH * 3.8);
    const leaveH = stayH * (bare ? 0.6 : 0.78);
    const leaveW = bare ? leaveH : Math.min(panelW * 0.3, leaveH * 2.6);
    const gap = panelW * (bare ? 0.12 : 0.04);
    const left = width / 2 - (stayW + gap + leaveW) / 2;
    const y = panelY + panelH * 0.08;
    const leaveFace: Pick<PillOptions, 'icon' | 'label'> = bare ? { icon: 'door' } : { label: t('quit.leave') };
    this.stay = addPillButton(this, left + stayW / 2, y, stayW, stayH, { color: 'green', icon: 'play', ...(bare ? {} : { label: t('quit.stay') }), onTap: () => this.close() });
    this.yes = addPillButton(this, left + stayW + gap + leaveW / 2, y, leaveW, leaveH, { color: 'red', ...leaveFace, onTap: () => {
        bus.emit('quit-answered', { leave: true });
        this.onConfirm();
      },
    });
    restartOnResize(this);
  }

  /** Botón que confirma la salida. */
  yesPos(): Vec {
    return { x: this.yes.x, y: this.yes.y };
  }

  stayPos(): Vec {
    return { x: this.stay.x, y: this.stay.y };
  }

  close(): void {
    if (!this.scene.isActive()) return;
    bus.emit('quit-answered', { leave: false });
    sfx.play('tap');
    this.scene.stop();
    this.scene.resume('World');
  }
}
