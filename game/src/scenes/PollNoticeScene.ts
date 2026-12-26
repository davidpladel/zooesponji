import * as Phaser from 'phaser';
import type { Vec } from '../core/movement';
import { sfx } from '../systems/audio';
import { getCommunity } from '../systems/community';
import { bus } from '../systems/events';
import { cosa } from '../ui/cosas';
import { addUiText } from '../ui/text';
import { markBox } from '../ui/textBox';
import { wrapStyle } from '../ui/wrap';
import { localized } from '../core/community';
import { getLanguage } from '../systems/language';
import { textStyle, UI } from '../ui/theme';
import { t } from '../data/strings';
import { addCloseBadge, addPanel, addPillButton, addVeil } from '../ui/widgets';
import type { WorldScene } from './WorldScene';

/** Panel grande de «¡hay votación!»: una urna, un botón verde que lleva al tablón y una X. Sin leer. */
export class PollNoticeScene extends Phaser.Scene {
  /** Aviso ya contado (`tipo:votación`): al reiniciar por cambio de tamaño no se cuenta dos veces. */
  static shownFor: string | null = null;
  /** Qué panel se decidió para cada votación: al reiniciar por cambio de tamaño se repite el mismo. */
  static kindFor: { poll: string; kind: 'winner' | 'vote' } | null = null;

  private yes: Phaser.GameObjects.Container | null = null;
  private no: Phaser.GameObjects.Container | null = null;
  private done = false;

  constructor() {
    super('PollNotice');
  }

  init(): void {
    this.yes = null;
    this.no = null;
    this.done = false;
  }

  create(): void {
    const community = getCommunity();
    const poll = community?.status?.votacion;
    if (!community || !poll) {
      this.finish(false);
      return;
    }
    const kept = PollNoticeScene.kindFor?.poll === poll.id ? PollNoticeScene.kindFor.kind : null;
    const kind = kept ?? community.noticeKind();
    const win = kind === 'winner' ? poll.opciones.find((o) => o.id === poll.ganadora) : undefined;
    if (!kind || (kind === 'winner' && !win) || (kind === 'vote' && community.phase() !== 'open')) {
      this.finish(false);
      return;
    }
    PollNoticeScene.kindFor = { poll: poll.id, kind };
    const { width, height } = this.scale;
    addVeil(this);
    const panelW = Math.min(width * 0.62, 520);
    const panelH = Math.min(height * 0.8, 420);
    const cx = width / 2;
    const cy = height / 2;
    addPanel(this, cx, cy, panelW, panelH);
    const button = Phaser.Math.Clamp(panelH * 0.24, 60, 110);
    if (win) {
      // Ganadora: copa, nombre de la idea y botón que lleva al tablón a verla.
      cosa(this, 'copa', cx, cy - panelH * 0.22, panelH * 0.3);
      // Si el nombre es largo va en dos líneas: la letra no baja de 16 px.
      const room = panelW * 0.86;
      const name = addUiText(this, cx, cy + panelH * 0.04, `${t('board.winner')} ${localized(win.titulo, getLanguage())}`, {
        ...textStyle(Math.max(16, Math.round(panelH * 0.09)), UI.brown, UI.cream),
        align: 'center',
        wordWrap: wrapStyle(room),
      })
        .setLineSpacing(-4)
        .setOrigin(0.5);
      markBox(name, room);
      this.yes = addPillButton(this, cx, cy + panelH * 0.3, Math.min(panelW * 0.8, button * 3), button, { color: 'green', icon: 'play', label: t('board.see'), onTap: () => this.finish(true) });
      community.markWinnerNoticed();
      if (PollNoticeScene.shownFor !== `winner:${poll.id}`) {
        PollNoticeScene.shownFor = `winner:${poll.id}`;
        bus.emit('poll-winner-notice', { poll: poll.id });
      }
    } else {
      cosa(this, 'urna', cx, cy - panelH * 0.14, panelH * 0.36);
      // Botón con texto («¡A votar!»): el ▶ solo no decía qué hacía.
      this.yes = addPillButton(this, cx, cy + panelH * 0.3, Math.min(panelW * 0.8, button * 3), button, { color: 'green', icon: 'play', label: t('board.goVote'), onTap: () => this.finish(true) });
      community.markNoticed();
    }
    this.no = addCloseBadge(this, cx + panelW / 2 - 18, cy - panelH / 2 + 18, () => this.decline(), 52);
    if (win) {
      sfx.play('coin');
      this.scale.once(Phaser.Scale.Events.RESIZE, this.onResize, this);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, this.onResize, this));
      return;
    }
    if (PollNoticeScene.shownFor !== `vote:${poll.id}`) {
      PollNoticeScene.shownFor = `vote:${poll.id}`;
      bus.emit('poll-notice', { poll: poll.id });
    }
    sfx.play('coin');
    this.scale.once(Phaser.Scale.Events.RESIZE, this.onResize, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, this.onResize, this));
  }

  private onResize(): void {
    if (this.scene.isActive()) this.scene.restart();
  }

  decline(): void {
    if (!this.scene.isActive()) return;
    sfx.play('tap');
    this.finish(false);
  }

  private finish(openBoard: boolean): void {
    if (this.done) return;
    this.done = true;
    // Cerrado de verdad (no un reinicio por giro): la próxima vez se vuelve a decidir qué toca.
    PollNoticeScene.kindFor = null;
    this.scene.stop();
    this.scene.resume('World', { from: 'notice' });
    if (openBoard) this.scene.get<WorldScene>('World').openBoard();
  }

  // --- API para pruebas ---

  yesPos(): Vec | null {
    return this.yes ? { x: this.yes.x, y: this.yes.y } : null;
  }

  noPos(): Vec | null {
    return this.no ? { x: this.no.x, y: this.no.y } : null;
  }
}
