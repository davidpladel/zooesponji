import type * as Phaser from 'phaser';
import { getArt } from '../art/art';
import { cosaTexture, type Cosa } from './cosas';
import { addEmoji } from './text';

const SIZE = 16;
/** Escala de la mano en las pantallas de interfaz: 64 px, como el emoji de antes. */
export const HAND_SCALE = 4;

type HandPose = 'mano' | 'mano_aprieta';
/** Lo que mide cada mano nueva: se cambia de dibujo al apretar y hay que volver a pintarla igual. */
const sizes = new WeakMap<Cosa, number>();

function pose(hand: Phaser.GameObjects.Image, name: HandPose, size: number): void {
  const key = cosaTexture(hand.scene, name, size);
  const tip = getArt()?.cosas.find((s) => s.punta[name])?.punta[name];
  if (key && hand.texture.key !== key) hand.setTexture(key).setOrigin(...(tip ?? [0.43, 0.07]));
}

/** La mano con la punta del dedo en (x, y). Sin la lámina de cosas se usa el emoji. */
export function addHand(scene: Phaser.Scene, scale = HAND_SCALE): Cosa {
  if (cosaTexture(scene, 'mano', SIZE * scale)) {
    const hand = scene.add.image(0, 0, '__WHITE');
    sizes.set(hand, SIZE * scale);
    pose(hand, 'mano', SIZE * scale);
    return hand;
  }
  const emoji = addEmoji(scene, 0, 0, '👆', 52).setOrigin(0.35, 0.05);
  emoji.setShadow(2, 3, '#00000066', 4, false, true);
  return emoji;
}

/** Aprieta o suelta: el dedo se dobla y la punta sigue en su sitio. Solo la mano nueva. */
export function pressHand(hand: Cosa, down: boolean): void {
  const size = sizes.get(hand);
  if (size !== undefined) pose(hand as Phaser.GameObjects.Image, down ? 'mano_aprieta' : 'mano', size);
}
