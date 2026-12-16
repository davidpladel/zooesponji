import type * as Phaser from 'phaser';

/** Chino, japonés y signos de ancho completo: se puede cortar la línea entre dos caracteres cualesquiera. */
const CJK = /[　-ヿ㐀-䶿一-鿿＀-￯]/;
/** Signos y kanas pequeñas que nunca empiezan una línea (van pegados al carácter de antes). */
const NO_START = /[、。，．！？）」』】〕〉》：；…ー,.!?:;)ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ]/;
/** Signos que nunca acaban una línea (van pegados al carácter de después). */
const NO_END = /[「『（【〔〈《(]/;

/** Trozos que no se pueden partir: una palabra latina con su espacio, o un carácter CJK con su puntuación. */
function pieces(paragraph: string): string[] {
  const out: string[] = [];
  for (const ch of paragraph) {
    const last = out.length - 1;
    const prev = out[last];
    if (prev !== undefined && (NO_START.test(ch) || NO_END.test(prev.slice(-1)))) out[last] = prev + ch;
    else if (CJK.test(ch) || prev === undefined || CJK.test(prev.slice(-1)) || /\s$/.test(prev)) {
      // Un espacio se queda al final del trozo anterior.
      if (/\s/.test(ch) && prev !== undefined) out[last] = prev + ch;
      else out.push(ch);
    } else out[last] = prev + ch;
  }
  return out;
}

/**
 * Parte un texto en líneas de como mucho `width` píxeles. Corta por espacios y, en chino y japonés
 * (que no los usan), entre caracteres. Una palabra que sola no cabe se parte en trozos que caben, con «-» al
 * final de cada uno menos el último (palabras largas del alemán, del ruso…).
 */
export function wrapLines(text: string, width: number, measure: (s: string) => number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (let piece of pieces(paragraph)) {
      if (measure(piece.trim()) > width) {
        // La palabra sola no cabe: se acaba la línea que había y se parte con guiones.
        if (line.trim() !== '') lines.push(line.trimEnd());
        let rest = [...piece.trimStart()];
        // Mientras lo que queda no quepa, se corta el trozo más largo que cabe con su guion.
        while (rest.length > 1 && measure(rest.join('').trimEnd()) > width) {
          let n = 1;
          while (n < rest.length - 1 && measure(`${rest.slice(0, n + 1).join('')}-`) <= width) n++;
          lines.push(`${rest.slice(0, n).join('')}-`);
          rest = rest.slice(n);
        }
        line = '';
        piece = rest.join('');
      }
      if (line !== '' && measure((line + piece).trimEnd()) > width) {
        lines.push(line.trimEnd());
        line = piece.trimStart();
      } else line += piece;
    }
    lines.push(line.trimEnd());
  }
  return lines;
}

/** `wordWrap` de Phaser que también sabe cortar chino y japonés. */
export function wrapStyle(width: number): Phaser.Types.GameObjects.Text.TextWordWrap {
  return {
    width,
    // El contorno de la letra también ocupa: se descuenta del ancho.
    callback: (text: string, object: Phaser.GameObjects.Text) =>
      wrapLines(text, width - (object.style.strokeThickness ?? 0), (s) => object.context.measureText(s).width),
  };
}
