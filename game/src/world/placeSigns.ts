import * as Phaser from 'phaser';
import { signAlpha, uprightBox } from '../core/signs';
import type { Rect } from '../core/interaction';
import { footOf, ratioOf } from './standing';

/**
 * Los carteles del mapa (nombres, precios y candados) van por encima de todo para que se lean siempre. La regla, una para todos:
 * si tapan a la cuidadora, a la mascota o a un animal, se transparentan mientras esté detrás; debajo del contador de monedas, no se ven.
 */
type Body = Phaser.GameObjects.GameObject & { y: number; visible: boolean; getBounds(output?: Phaser.Geom.Rectangle): Phaser.Geom.Rectangle };
type Sign = Body & { alpha: number; setAlpha(value: number): unknown; setDepth(value: number): unknown };

export const SIGN_DEPTH = 10000;
const signs = new WeakMap<Phaser.Scene, Map<Sign, number>>();
const bounds = new Phaser.Geom.Rectangle();

export function placeSign<T extends Sign>(sign: T): T {
  const { scene } = sign;
  const known = signs.get(scene) ?? new Map<Sign, number>();
  signs.set(scene, known.set(sign, 1));
  sign.once(Phaser.GameObjects.Events.DESTROY, () => known.delete(sign));
  sign.setDepth(SIGN_DEPTH);
  return sign;
}

const boxOf = (thing: Body, ratio: number): Rect => uprightBox(thing.getBounds(bounds), footOf(thing) ?? thing.y, ratio);

/** Cada fotograma: transparenta los que tapan a alguien, esconde los que caen debajo del contador (`counter`, en medidas del suelo) y devuelve los demás a su ser. */
export function clearSigns(scene: Phaser.Scene, bodies: readonly Body[], counter: Rect | null = null): void {
  const ratio = ratioOf(scene);
  let boxes: Rect[] | null = null;
  for (const [sign, was] of signs.get(scene) ?? []) {
    if (!sign.visible) continue;
    boxes ??= bodies.filter((b) => b.visible).map((b) => boxOf(b, ratio));
    const now = signAlpha(boxOf(sign, ratio), boxes, counter);
    // Un candado que se va (recién comprado) ya lleva su propia animación.
    if (now === was || scene.tweens.getTweensOf(sign).length > 0) continue;
    signs.get(scene)!.set(sign, now);
    sign.setAlpha(now);
  }
}

/** Para pruebas: cuánto se ve de cada cartel. */
export function signAlphas(scene: Phaser.Scene): number[] {
  return [...(signs.get(scene)?.keys() ?? [])].filter((s) => s.visible).map((s) => s.alpha);
}
