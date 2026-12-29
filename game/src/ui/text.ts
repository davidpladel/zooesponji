import * as Phaser from 'phaser';
import { markBox } from './textBox';

/**
 * Texto de la interfaz nueva. El juego usa pixelArt, y Phaser vuelve a subir la textura del texto a la
 * GPU con filtro «vecino» cada vez que se actualiza (setText, setStyle...), así que el filtro lineal hay
 * que reponerlo después de cada pintado: así no tiembla mientras un botón late o se encoge.
 * El redondeo de vértices se deja como viene (safeAuto): quieto se ajusta a píxeles enteros y se ve
 * nítido; mientras se escala, Phaser ya no lo redondea.
 */
export class UiText extends Phaser.GameObjects.Text {
  constructor(scene: Phaser.Scene, x: number, y: number, text: string, style: Phaser.Types.GameObjects.Text.TextStyle) {
    super(scene, x, y, text, style);
  }

  override updateText(): this {
    this.centerRtl(() => super.updateText());
    // La textura del texto es propia de este objeto: se puede tocar su filtro sin afectar a nadie.
    this.frame.source.setFilter(Phaser.Textures.FilterMode.LINEAR);
    return this;
  }

  /** Phaser no centra las líneas escritas de derecha a izquierda (árabe): las pega todas a la derecha. Aquí se ponen en medio al pintarlas. */
  private centerRtl(paint: () => void): void {
    const { context, style } = this;
    if (!style.rtl || style.align !== 'center') {
      paint();
      return;
    }
    const { fillText, strokeText } = context;
    // En árabe, `x` es donde empieza la línea: su borde derecho.
    const start = (line: string): number => Math.round((this.width - (this.padding.left ?? 0) - (this.padding.right ?? 0) + context.measureText(line).width) / 2);
    context.fillText = (line, _x, y) => fillText.call(context, line, start(line), y);
    context.strokeText = (line, _x, y) => strokeText.call(context, line, start(line), y);
    try {
      paint();
    } finally {
      context.fillText = fillText;
      context.strokeText = strokeText;
    }
  }
}

/** Crea un texto de la interfaz (suave al escalar) y lo añade a la escena. */
export function addUiText(scene: Phaser.Scene, x: number, y: number, text: string, style: Phaser.Types.GameObjects.Text.TextStyle): UiText {
  return scene.add.existing(new UiText(scene, x, y, text, style));
}

/**
 * Un emoji dibujado como texto. Las fuentes de emoji se salen de la línea por arriba y por abajo: sin
 * margen, Phaser los recorta. Va centrado en (x, y).
 */
export function addEmoji(scene: Phaser.Scene, x: number, y: number, emoji: string, size: number): Phaser.GameObjects.Text {
  const pad = Math.round(size * 0.3);
  return scene.add
    .text(x, y, emoji, { fontFamily: 'sans-serif', fontSize: `${Math.round(size)}px`, padding: { top: pad, bottom: pad, left: pad, right: pad } })
    .setOrigin(0.5);
}

/** Encoge el texto hasta que quepa en `maxWidth`. Ningún texto se sale de su sitio, en ningún idioma. */
export function fitText<T extends Phaser.GameObjects.Text>(text: T, maxWidth: number, minSize = 9): T {
  let size = Number.parseInt(String(text.style.fontSize), 10);
  while (text.width > maxWidth && size > minSize) {
    size -= 1;
    text.setFontSize(size);
  }
  markBox(text, maxWidth);
  return text;
}
