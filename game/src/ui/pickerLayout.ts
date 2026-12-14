/** Alto mínimo de un botón de la lista: el dedo de un niño (spec 2026-12-09, apartado 5). */
export const MIN_BUTTON_H = 44;
/** Alto máximo: en pantallas grandes los botones no crecen sin fin. */
export const MAX_BUTTON_H = 64;
/**
 * Ancho mínimo de un botón para que el nombre de idioma más largo quepa a 16 px. La palabra más ancha es
 * «Nederlands»: 84 px a 16 px en Baloo 2 (medido en el navegador), más 3 px de contorno, y el botón deja al
 * texto el 84 % de su ancho (`addPillButton`): 87 / 0,84 ≈ 104, con margen 108. Los nombres de dos palabras
 * («Português (Portugal)», «Bahasa Indonesia») van en dos líneas.
 */
export const MIN_BUTTON_W = 108;

export interface PickerLayout {
  cols: number;
  rows: number;
  btnW: number;
  btnH: number;
  /** Las filas no caben en el panel: la lista se desplaza con el dedo. */
  scroll: boolean;
  panelW: number;
  panelH: number;
  /** Margen del panel a los lados y arriba/abajo. */
  padX: number;
  padY: number;
  /** Hueco entre botones, igual en las dos direcciones. */
  gap: number;
}

/**
 * La rejilla de la lista de idiomas: el menor número de columnas (de 3 a 6) con el que los botones miden
 * `MIN_BUTTON_H` de alto como mínimo y `MIN_BUTTON_W` de ancho. Si ni con 6 cabe, 3 columnas y desplazamiento.
 */
export function pickerLayout(width: number, height: number, count: number): PickerLayout {
  const panelW = Math.min(width * 0.92, 780);
  const panelH = height * 0.9;
  const padX = 24;
  const padY = 14;
  const gap = 8;
  const innerW = panelW - 2 * padX;
  const innerH = panelH - 2 * padY;
  const widthFor = (cols: number): number => (innerW - gap * (cols - 1)) / cols;
  for (let cols = 3; cols <= 6; cols++) {
    const rows = Math.ceil(count / cols);
    const btnW = widthFor(cols);
    const btnH = Math.min(MAX_BUTTON_H, (innerH - gap * (rows - 1)) / rows);
    if (btnH >= MIN_BUTTON_H && btnW >= MIN_BUTTON_W) return { cols, rows, btnW, btnH, scroll: false, panelW, panelH, padX, padY, gap };
  }
  const cols = 3;
  return { cols, rows: Math.ceil(count / cols), btnW: widthFor(cols), btnH: MIN_BUTTON_H, scroll: true, panelW, panelH, padX, padY, gap };
}
