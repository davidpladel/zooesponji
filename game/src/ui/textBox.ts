import type * as Phaser from 'phaser';

/** Lo que guarda `markBox`/`markText` en el texto, para el medidor de textos. */
export type TextBoxData = { width?: number; height?: number; small: boolean; overlay: boolean };

type Opts = { small?: boolean; overlay?: boolean };

function merge(text: Phaser.GameObjects.Text, patch: Partial<TextBoxData>): void {
  const prev = text.getData('box') as TextBoxData | undefined;
  text.setData('box', { small: false, overlay: false, ...prev, ...patch });
}

/**
 * Apunta en el texto el sitio que tiene (ancho y, si importa, alto), centrado según su `origin`. Solo lo lee
 * el medidor de textos (`textReport`); no cambia cómo se pinta.
 */
export function markBox(text: Phaser.GameObjects.Text, width: number, height?: number, opts: Opts = {}): void {
  merge(text, { width, height, ...opts });
}

/**
 * Apunta cómo es el texto para el medidor: `small`, pequeño a propósito (mínimo 12 px en vez de 16);
 * `overlay`, va encima de otros a propósito (no cuenta como pisado).
 */
export function markText<T extends Phaser.GameObjects.Text>(text: T, opts: Opts): T {
  merge(text, opts);
  return text;
}
