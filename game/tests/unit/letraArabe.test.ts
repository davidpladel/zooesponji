import { describe, expect, it, vi } from 'vitest';
import { UiText } from '../../src/ui/text';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** El texto de Phaser, reducido a pintar sus líneas: en árabe ancla todas a la derecha. */
vi.mock('phaser', () => ({
  GameObjects: { Text: class { updateText(this: any): unknown { this.lines.forEach((line: string, i: number) => this.context.fillText(line, this.style.rtl ? 100 : 0, i * 20)); return this; } } },
  Textures: { FilterMode: { LINEAR: 0 } },
}));

/** Pinta las líneas (de 10 px por letra) como Phaser y devuelve dónde empieza y acaba cada una. */
function paint(style: { rtl: boolean; align: string }, lines: string[]): [number, number][] {
  const drawn: [number, number][] = [];
  const width = 100;
  const context = {
    measureText: (line: string) => ({ width: line.length * 10 }),
    strokeText: () => {},
    fillText: (line: string, x: number) => drawn.push(style.rtl ? [x - line.length * 10, x] : [x, x + line.length * 10]),
  };
  const own = context.fillText;
  const text: any = Object.create(UiText.prototype);
  Object.assign(text, { style, lines, context, width: width + 8, padding: { left: 4, right: 4 }, letterSpacing: 0, frame: { source: { setFilter: () => {} } } });
  text.updateText();
  // El lienzo queda como estaba.
  expect(context.fillText).toBe(own);
  return drawn;
}

describe('el texto de varias líneas en árabe', () => {
  it('centrado, cada línea va en medio', () => {
    expect(paint({ rtl: true, align: 'center' }, ['aaaaaaaaaa', 'aaaa'])).toEqual([[0, 100], [30, 70]]);
  });
  it('sin centrar, pegado a la derecha, como siempre', () => {
    expect(paint({ rtl: true, align: 'right' }, ['aaaa'])).toEqual([[60, 100]]);
  });
  it('en los demás idiomas no se toca: lo centra Phaser', () => {
    expect(paint({ rtl: false, align: 'center' }, ['aaaa'])).toEqual([[0, 40]]);
  });
});
