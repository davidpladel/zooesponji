import type * as Phaser from 'phaser';

/** Lo que guarda `markBox` en el texto: el sitio que tiene, en coordenadas del propio texto. */
export type TextBoxData = { width: number; height?: number; small: boolean; overlay: boolean };

/**
 * Apunta en el texto el sitio que tiene (ancho y, si importa, alto), centrado según su `origin`. Solo lo lee
 * el medidor de textos (`textReport`); no cambia cómo se pinta.
 */
export function markBox(
  text: Phaser.GameObjects.Text,
  width: number,
  height?: number,
  opts: { small?: boolean; overlay?: boolean } = {},
): void {
  const data: TextBoxData = { width, height, small: opts.small ?? false, overlay: opts.overlay ?? false };
  text.setData('box', data);
}
