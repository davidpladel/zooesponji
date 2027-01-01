import * as Phaser from 'phaser';
import { cosasKey, getArt } from '../art/art';
import { COIN_TURN, cosaEmoji, type CosaName } from '../core/cosas';
import { newLook } from './look';
import { fitted } from './parkCut';
import { addEmoji } from './text';

/** Una cosa en 3D (`core/cosas.ts`) o, sin dibujos importados, su emoji. */
export type Cosa = Phaser.GameObjects.Image | Phaser.GameObjects.Text;

interface CosaOptions {
  /** En el zoo, donde la cámara amplía: cuántas veces más grande se pinta para que se vea nítida. */
  res?: number;
  /** El emoji de reserva, si no es el suyo. */
  emoji?: string;
}

/** Con cuántos puntos por px de mapa se pintan las que van en el zoo. */
export const WORLD_RES = 4;
/** Lo que ocupa una pieza en su casilla; el resto es margen. */
const FILL = 0.86;

/** La hoja y el recorte de una cosa. Null con los menús de siempre o sin importar. */
function cutOf(scene: Phaser.Scene, name: CosaName): { texture: string; frame: number } | null {
  if (!newLook()) return null;
  const sheets = getArt()?.cosas ?? [];
  const i = sheets.findIndex((s) => s.nombres.includes(name));
  return i >= 0 && scene.textures.exists(cosasKey(i)) ? { texture: cosasKey(i), frame: sheets[i]!.nombres.indexOf(name) } : null;
}

/** Textura de una cosa que mide `size` px de lado mayor (más su margen), o null si no está. */
export function cosaTexture(scene: Phaser.Scene, name: CosaName, size: number): string | null {
  const cut = cutOf(scene, name);
  return cut && fitted(scene, cut, size / FILL);
}

/** Una cosa centrada en (x, y), de `size` px de lado mayor. */
export function cosa(scene: Phaser.Scene, name: CosaName, x: number, y: number, size: number, o: CosaOptions = {}): Cosa {
  const res = o.res ?? 1;
  const key = cosaTexture(scene, name, size * res);
  if (key) return scene.add.image(x, y, key).setScale(1 / res);
  const emoji = o.emoji ?? cosaEmoji(name);
  if (!o.res) return addEmoji(scene, x, y, emoji, size);
  return scene.add.text(x, y, emoji, { fontSize: `${size}px` }).setOrigin(0.5).setResolution(res);
}

/** Cambia una cosa por otra en el mismo sitio. */
export function setCosa(item: Cosa, name: CosaName, size: number, res = 1): void {
  if (item instanceof Phaser.GameObjects.Text) {
    item.setText(cosaEmoji(name)).setFontSize(size).setScale(1);
    return;
  }
  const key = cosaTexture(item.scene, name, size * res);
  if (key) item.setTexture(key).setScale(1 / res);
}

/** La moneda de frente y sin margen, de `diameter` px, o null si no está. */
export function coinCosa(scene: Phaser.Scene, diameter: number): string | null {
  const cut = cutOf(scene, 'moneda0');
  if (!cut) return null;
  const texture = scene.textures.get(cut.texture);
  if (!texture.has('moneda-justa')) {
    const f = texture.get(cut.frame);
    const edge = f.cutWidth / 16;
    texture.add('moneda-justa', 0, f.cutX + edge, f.cutY + edge, f.cutWidth - 2 * edge, f.cutHeight - 2 * edge);
  }
  return fitted(scene, { texture: cut.texture, frame: 'moneda-justa' }, diameter);
}

/** Cada uso de una cosa reutilizada lleva su número: así una moneda deja de girar cuando pasa a ser un corazón. */
const uses = new WeakMap<Cosa, number>();
const nextUse = (item: Cosa): number => {
  const use = (uses.get(item) ?? 0) + 1;
  uses.set(item, use);
  return use;
};

/** Hace girar una moneda mientras se vea. El emoji no gira. */
export function spinCoin(item: Cosa, size: number, res = 1): void {
  if (item instanceof Phaser.GameObjects.Text) return;
  const { scene } = item;
  const use = nextUse(item);
  const turn = scene.tweens.addCounter({
    from: 0,
    to: COIN_TURN.length,
    duration: 700,
    repeat: -1,
    onUpdate: () => {
      if (!item.active || !item.visible || uses.get(item) !== use) {
        turn.stop();
        return;
      }
      const key = cosaTexture(scene, COIN_TURN[Math.floor(turn.getValue() ?? 0) % COIN_TURN.length]!, size * res);
      if (key && item.texture.key !== key) item.setTexture(key);
    },
  });
}

/** Cosas que salen y se van (monedas, corazones, burbujas): las ocultas se vuelven a usar, en vez de crear y destruir. */
export class CosaPool {
  private readonly items: Cosa[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly depth: number,
    private readonly res?: number,
  ) {}

  get(name: CosaName, size: number): Cosa {
    let item = this.items.find((candidate) => !candidate.visible);
    if (item) setCosa(item, name, size, this.res);
    else {
      item = cosa(this.scene, name, 0, 0, size, { res: this.res }).setDepth(this.depth);
      this.items.push(item);
    }
    nextUse(item);
    return item.setVisible(true).setAlpha(1).setAngle(0);
  }
}
