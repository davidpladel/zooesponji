/** Contorno de la barra, aire con las medicinas y margen con la madera de abajo (px). */
const BAR_LINE = 3;
const AIR = 4;
const FRAME = 11;

export interface CureLayout {
  panel: { w: number; h: number; y: number };
  labelY: number;
  bar: { x: number; y: number; w: number; h: number };
  tray: { y: number; size: number; tile: number };
}

/**
 * Dónde va cada cosa en la ventana de la cura. Las medicinas no encogen de 48 px (dedos pequeños): en pantalla baja bajan lo que deja el
 * papel, y la barra y el letrero (`labelH`, lo que mide) se quedan encima sin pisarse.
 */
export function cureLayout(width: number, height: number, labelH: number): CureLayout {
  const panel = { w: Math.min(width * 0.88, 780), h: height * 0.86, y: height * 0.55 };
  const size = Math.min(88, Math.max(48, Math.round(height * 0.11)));
  const tile = Math.round(size * 1.4);
  const barH = Math.max(10, height * 0.025);
  const above = barH + BAR_LINE + AIR;
  const lowest = panel.y + panel.h / 2 - FRAME - tile / 2;
  const trayY = Math.max(height * 0.82, Math.min(lowest, height * 0.7 + above + tile / 2));
  const barY = Math.min(height * 0.7, trayY - tile / 2 - above);
  const labelY = Math.min(height * 0.66, barY - BAR_LINE - labelH / 2);
  return { panel, labelY, bar: { x: width / 2 - panel.w * 0.25, y: barY, w: panel.w * 0.5, h: barH }, tray: { y: trayY, size, tile } };
}
