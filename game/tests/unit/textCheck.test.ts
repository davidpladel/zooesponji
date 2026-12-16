import { describe, expect, it } from 'vitest';
import { findTextProblems, type TextInfo } from '../../src/core/textCheck';

const screen = { w: 568, h: 320 };

/** Un texto de 16 px, sin recuadro, que no se pisa con nada. */
function info(over: Partial<TextInfo> = {}): TextInfo {
  return {
    scene: 'Prueba',
    text: 'Hola',
    size: 16,
    rect: { x: 10, y: 10, w: 100, h: 20 },
    box: null,
    small: false,
    overlay: false,
    ...over,
  };
}

const kinds = (infos: TextInfo[]) => findTextProblems(infos, screen).map((p) => p.kind);

describe('findTextProblems', () => {
  it('un texto que cabe no da problemas', () => {
    expect(kinds([info()])).toEqual([]);
  });

  it('se sale de la pantalla por la derecha (con 1 px de margen)', () => {
    expect(kinds([info({ rect: { x: 470, y: 10, w: 100, h: 20 } })])).toEqual(['fuera-pantalla']);
    expect(kinds([info({ rect: { x: 469, y: 10, w: 100, h: 20 } })])).toEqual([]);
  });

  it('se sale de la pantalla por arriba', () => {
    expect(kinds([info({ rect: { x: 10, y: -5, w: 100, h: 20 } })])).toEqual(['fuera-pantalla']);
  });

  it('se sale de su recuadro', () => {
    const box = { x: 10, y: 10, w: 100, h: 20 };
    expect(kinds([info({ rect: { x: 5, y: 10, w: 110, h: 20 }, box })])).toEqual(['fuera-recuadro']);
    expect(kinds([info({ rect: { x: 10, y: 10, w: 100, h: 20 }, box })])).toEqual([]);
  });

  it('letra pequeña: 16 px como mínimo, 12 px en los textos pequeños a propósito', () => {
    expect(kinds([info({ size: 15 })])).toEqual(['letra-pequena']);
    expect(kinds([info({ size: 15, small: true })])).toEqual([]);
    expect(kinds([info({ size: 11, small: true })])).toEqual(['letra-pequena']);
  });

  it('dos textos que se pisan más de 2 px', () => {
    const a = info({ text: 'A', rect: { x: 10, y: 10, w: 100, h: 20 } });
    const b = info({ text: 'B', rect: { x: 105, y: 10, w: 100, h: 20 } });
    expect(kinds([a, b])).toEqual(['encima']);
    const c = info({ text: 'C', rect: { x: 108, y: 10, w: 100, h: 20 } });
    expect(kinds([a, c])).toEqual([]);
  });

  it('un texto que va encima a propósito no cuenta como pisado', () => {
    const a = info({ text: 'A', rect: { x: 10, y: 10, w: 100, h: 20 } });
    const b = info({ text: 'B', rect: { x: 50, y: 10, w: 100, h: 20 }, overlay: true });
    expect(kinds([a, b])).toEqual([]);
  });

  it('textos de escenas distintas no se comparan entre sí', () => {
    const a = info({ text: 'A', scene: 'Uno' });
    const b = info({ text: 'B', scene: 'Dos' });
    expect(kinds([a, b])).toEqual([]);
  });

  it('devuelve todos los fallos, no solo el primero', () => {
    const problems = findTextProblems(
      [
        info({ text: 'fuera', rect: { x: 500, y: 10, w: 100, h: 20 } }),
        info({ text: 'pequeña', size: 10, rect: { x: 10, y: 100, w: 50, h: 20 } }),
        info({ text: 'recuadro', rect: { x: 10, y: 200, w: 120, h: 20 }, box: { x: 10, y: 200, w: 100, h: 20 } }),
      ],
      screen,
    );
    expect(problems.map((p) => p.kind).sort()).toEqual(['fuera-pantalla', 'fuera-recuadro', 'letra-pequena']);
    expect(problems.every((p) => p.scene === 'Prueba' && p.detail.length > 0)).toBe(true);
  });
});
