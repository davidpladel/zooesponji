import * as Phaser from 'phaser';
import { ART_KEYS, getArt, idleFrame } from '../art/art';
import { ATTENDANT_FRAMES, AttendantLife } from '../core/attendant';
import type { Facing } from '../core/facing';
import type { Point } from '../core/pathfinding';
import type { ShopInterior } from './ShopInterior';
import { cosa } from '../ui/cosas';
import { addUiText } from '../ui/text';
import { inkStyle } from '../ui/theme';
import { HUD_COIN } from '../ui/widgets';
import { wrapStyle } from '../ui/wrap';
import { firstFree, placeClear, type Rect } from '../core/bubbleLayout';

/** Borde de abajo del contador de monedas (moneda de 44 px centrada en HUD_COIN) y un poco de aire. */
const COIN_CLEAR_Y = HUD_COIN.y + 22 + 6;

/** Anchos que prueba para el texto del globo cuando sube junto a las monedas (px de la sala). */
const RAISED_WRAPS = [110, 150, 190, 230] as const;

/** El globo va por encima del bocadillo de comprar (3100). */
const BUBBLE_DEPTH = 3200;

/** Cuánto se aparta la cuidadora (px de pantalla por unidad de escala) antes de que el tendero gire la cabeza. */
const LOOK_MARGIN = 10;

/** Dibujos en 3D de quien atiende, en la lámina de su sala: `<prefix>quieto0`… (`core/attendant.ts`). */
export interface AttendantSkin {
  prefix: string;
  /** Lo que mide de pie (px de la sala). */
  height: number;
}
/** En su cuadro de 144x192, de pie mide 140 y pisa a 184 (`tendero.py`). */
const SKIN_TALL = 140;
const SKIN_GROUND = 184 / 192;

/** El tendero tras el mostrador: respira, mira a la cuidadora, saluda y habla con bocadillos. */
export class Shopkeeper {
  private readonly sprite: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image | Phaser.GameObjects.Text;
  /** Con dibujos en 3D: qué hace. */
  private readonly life: AttendantLife | null = null;
  /** Alto en pantalla, sin el aire de su cuadro. */
  private readonly height: number;
  private lastX: number | null = null;
  private readonly feet: Point;
  private facing: Facing = 'down';
  private bubble: Phaser.GameObjects.Container | null = null;
  private current: string | null = null;
  /** Caja que el globo no debe pisar (el bocadillo de comprar). */
  private avoid: Rect | null = null;
  /** Posición de siempre del globo, antes de apartarlo. */
  private home: Rect | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly interior: ShopInterior,
    /** Otro sitio u otro dibujo (los veterinarios de la clínica): pies en px de interior, hoja de sprites y emoji sin arte. */
    look: { at?: Point; texture?: string; emoji?: string; skin?: AttendantSkin } = {},
    /** Lo que el globo no tapa si puede (los animales y la ✕), y dónde acaba el contador de monedas. */
    private readonly around: (() => { clear: readonly Rect[]; coinRight: number }) | null = null,
  ) {
    const s = interior.layout.scale;
    const at = look.at ?? interior.spots.shopkeeper;
    this.feet = interior.screen(at);
    const { room } = interior;
    if (look.skin && room) {
      const { prefix, height } = look.skin;
      const drawn = ATTENDANT_FRAMES.every((name) => room.has(prefix + name));
      this.height = height * s;
      // Con la sala lisa (no llegaron los dibujos) no se ve, pero sigue hablando.
      this.sprite = scene.add
        .image(this.feet.x, this.feet.y, drawn ? room.sheet : '__DEFAULT', drawn ? `${prefix}quieto0` : undefined)
        .setOrigin(0.5, SKIN_GROUND)
        .setScale((height * s) / SKIN_TALL)
        .setDepth(at.y)
        .setVisible(drawn);
      if (drawn) this.life = this.live(prefix, room.has(`${prefix}pie-bajando0`));
      return;
    }
    // Algo más grande que el mobiliario: es el personaje que atiende y tiene que verse bien tras el mostrador.
    this.sprite = getArt()
      ? scene.add.sprite(this.feet.x, this.feet.y, look.texture ?? ART_KEYS.shopkeeper, idleFrame('down')).setOrigin(0.5, 1).setScale(Math.round(s * 1.6))
      : scene.add.text(this.feet.x, this.feet.y, look.emoji ?? '🧑‍🌾', { fontSize: `${Math.round(34 * s)}px` }).setOrigin(0.5, 1);
    this.sprite.setDepth(at.y);
    this.height = this.sprite.displayHeight;
    // Respira: sube y baja un pelín.
    scene.tweens.add({ targets: this.sprite, scaleY: this.sprite.scaleY * 1.04, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  }

  private live(prefix: string, turns: boolean): AttendantLife {
    const life = new AttendantLife(turns);
    const image = this.sprite as Phaser.GameObjects.Image;
    const tick = (_time: number, delta: number): void => {
      const { name, flip } = life.update(delta);
      image.setFrame(prefix + name, false, false).setFlipX(flip);
    };
    this.scene.events.on(Phaser.Scenes.Events.UPDATE, tick);
    this.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scene.events.off(Phaser.Scenes.Events.UPDATE, tick));
    return life;
  }

  /** Texto del bocadillo que se ve ahora (null si no habla). */
  get message(): string | null {
    return this.current;
  }

  /** Gira la cabeza hacia una x de pantalla (izquierda, de frente o derecha). */
  lookAt(x: number): void {
    const dx = x - this.feet.x;
    const margin = LOOK_MARGIN * this.interior.layout.scale;
    if (this.life) {
      // La sigue con la mirada mientras anda; parada, vuelve a mirar al frente.
      if (this.lastX !== null && Math.abs(x - this.lastX) > 0.5) this.life.lookAt(dx > margin * 4 ? 'right' : dx < -margin ? 'left' : null);
      this.lastX = x;
      return;
    }
    if (!(this.sprite instanceof Phaser.GameObjects.Sprite)) return;
    const facing: Facing = dx > margin * 4 ? 'right' : dx < -margin ? 'left' : 'down';
    if (facing === this.facing) return;
    this.facing = facing;
    this.sprite.setFrame(idleFrame(facing));
  }

  hop(): void {
    const s = this.interior.layout.scale;
    const y = this.feet.y;
    this.scene.tweens.add({ targets: this.sprite, y: y - 6 * s, duration: 140, yoyo: true, repeat: 1, ease: 'Quad.Out', onComplete: () => this.sprite.setY(y) });
  }

  /** Saluda con la mano: la suya o, si no tiene ese dibujo, una manita que se balancea junto a su cabeza. */
  wave(): void {
    if (this.life) {
      this.life.wave();
      return;
    }
    const s = this.interior.layout.scale;
    const hand = cosa(this.scene, 'saludo', this.feet.x + 9 * s, this.feet.y - this.height * 0.8, Math.round(9 * s), { res: 1 })
      .setOrigin(0.5, 1)
      .setDepth(1900)
      .setScale(0);
    this.scene.tweens.chain({
      targets: hand,
      tweens: [
        { scale: 1, duration: 160, ease: 'Back.Out' },
        { angle: { from: -20, to: 20 }, duration: 180, yoyo: true, repeat: 2, ease: 'Sine.InOut' },
        { alpha: 0, duration: 200, onComplete: () => hand.destroy() },
      ],
    });
  }

  /** Bocadillo encima de su cabeza durante `ms`. */
  say(message: string, ms: number): void {
    this.hideBubble();
    const s = this.interior.layout.scale;
    const text = addUiText(this.scene, 0, 0, message, { ...inkStyle(Math.round(Math.max(16, 6.5 * s))), align: 'center', wordWrap: wrapStyle(110 * s) }).setOrigin(0.5);
    const raised = this.raise(text);
    const w = text.width + 12 * s;
    const h = text.height + 8 * s;
    const g = this.scene.add.graphics();
    g.fillStyle(0xffffff, 1).lineStyle(Math.max(2, s * 0.75), 0x5d4037, 1);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, 4 * s).strokeRoundedRect(-w / 2, -h / 2, w, h, 4 * s);
    // Punta abajo a la izquierda: el globo va a la derecha de la tendera.
    g.fillTriangle(-w / 2 + 6 * s, h / 2 - 1, -w / 2 + 14 * s, h / 2 - 1, -w / 2 + 2 * s, h / 2 + 6 * s);
    // A la derecha de la tendera, a la altura de su cabeza, y siempre por debajo del contador de monedas (arriba a
    // la izquierda) para no taparlo.
    const x = Math.min(this.scene.scale.width - w / 2 - 8, this.feet.x + 10 * s + w / 2);
    const y = Math.max(h / 2 + COIN_CLEAR_Y, this.feet.y - this.height - 2 * s - h / 2);
    this.home = raised ?? { x, y, w, h };
    // Por encima del bocadillo de comprar (3100) y apartado de él si se cruzan: lo que dice no queda tapado.
    const at = this.clearSpot();
    const bubble = this.scene.add.container(at.x, at.y, [g, text]).setDepth(BUBBLE_DEPTH).setScale(0);
    this.bubble = bubble;
    this.current = message;
    this.scene.tweens.add({ targets: bubble, scale: 1, duration: 220, ease: 'Back.Out' });
    this.scene.time.delayedCall(ms, () => {
      if (this.bubble === bubble) this.hideBubble();
    });
  }

  /**
   * Si el globo taparía a un animal, su sitio en la franja de arriba, a la derecha de las monedas; más ancho si hace falta, para que baje
   * menos. Null: se queda junto a su cabeza, con el ancho de siempre.
   */
  private raise(text: Phaser.GameObjects.Text): Rect | null {
    if (!this.around) return null;
    const s = this.interior.layout.scale;
    const { width, height } = this.scene.scale;
    const { clear, coinRight } = this.around();
    const taken = this.avoid ? [...clear, this.avoid] : clear;
    const size = () => ({ w: text.width + 12 * s, h: text.height + 8 * s });
    const beside = size();
    const x = Math.min(width - beside.w / 2 - 8, this.feet.x + 10 * s + beside.w / 2);
    const y = Math.max(beside.h / 2 + COIN_CLEAR_Y, this.feet.y - this.height - 2 * s - beside.h / 2);
    if (firstFree([{ x, y, ...beside }], taken, { width, height, minY: 0 })) return null;
    for (const wrap of RAISED_WRAPS) {
      text.setWordWrapCallback(wrapStyle(wrap * s).callback!);
      const box = size();
      const spot = firstFree([{ x: Math.max(coinRight + 6, this.feet.x + 10 * s) + box.w / 2, y: 4 + box.h / 2, ...box }], taken, { width, height, minY: 0 });
      if (spot) return spot;
    }
    text.setWordWrapCallback(wrapStyle(110 * s).callback!);
    return null;
  }

  hideBubble(): void {
    this.bubble?.destroy();
    this.bubble = null;
    this.current = null;
    this.home = null;
  }

  /** Caja que el globo no debe pisar (null: ninguna). Recoloca el globo que se esté viendo. */
  setAvoid(rect: Rect | null): void {
    this.avoid = rect;
    if (!this.bubble) return;
    const at = this.clearSpot();
    this.bubble.setPosition(at.x, at.y);
  }

  /** Caja del globo en pantalla (para las pruebas). */
  bubbleRect(): Rect | null {
    return this.bubble && this.home ? { ...this.home, x: this.bubble.x, y: this.bubble.y } : null;
  }

  bubbleDepth(): number {
    return this.bubble?.depth ?? 0;
  }

  private clearSpot(): { x: number; y: number } {
    const home = this.home!;
    const s = this.interior.layout.scale;
    const bounds = { width: this.scene.scale.width, height: this.scene.scale.height, minY: COIN_CLEAR_Y };
    return placeClear(home, this.avoid, bounds, 4 * s);
  }
}
