import { describe, expect, it } from 'vitest';
import { MIN_BUTTON_H, MIN_BUTTON_W, pickerLayout } from '../../src/ui/pickerLayout';

describe('pickerLayout (lista de idiomas de Ajustes)', () => {
  it('pantalla baja 568×320: caben los 18 con botones de 44 px de alto como mínimo', () => {
    const l = pickerLayout(568, 320, 18);
    expect(l.btnH).toBeGreaterThanOrEqual(44);
    expect(l.cols * l.rows).toBeGreaterThanOrEqual(18);
    expect(l.btnW).toBeGreaterThanOrEqual(MIN_BUTTON_W);
  });

  it('800×360: caben los 18 sin desplazar', () => {
    const l = pickerLayout(800, 360, 18);
    expect(l.scroll).toBe(false);
    expect(l.btnH).toBeGreaterThanOrEqual(MIN_BUTTON_H);
    expect(l.btnW).toBeGreaterThanOrEqual(MIN_BUTTON_W);
  });

  it('pantalla grande 1280×720: los botones no pasan de 64 px de alto', () => {
    const l = pickerLayout(1280, 720, 18);
    expect(l.btnH).toBeLessThanOrEqual(64);
    expect(l.scroll).toBe(false);
  });

  it('escoge el menor número de columnas que cabe (de 3 a 6)', () => {
    expect(pickerLayout(1280, 720, 18).cols).toBe(3);
    expect(pickerLayout(1280, 720, 11).cols).toBe(3);
    const low = pickerLayout(568, 320, 18);
    expect(low.cols).toBeGreaterThanOrEqual(3);
    expect(low.cols).toBeLessThanOrEqual(6);
  });

  it('si ni con 6 columnas cabe, se desplaza con 3 y botones de 44 px', () => {
    const l = pickerLayout(400, 200, 18);
    expect(l.scroll).toBe(true);
    expect(l.cols).toBe(3);
    expect(l.rows).toBe(6);
    expect(l.btnH).toBe(44);
  });

  it('las filas y columnas caben en el panel cuando no hay desplazamiento', () => {
    for (const [w, h] of [[568, 320], [800, 360], [1280, 800], [1280, 720]] as const) {
      const l = pickerLayout(w, h, 18);
      if (l.scroll) continue;
      expect(l.cols * l.btnW + (l.cols - 1) * l.gap).toBeLessThanOrEqual(l.panelW - 2 * l.padX + 0.01);
      expect(l.rows * l.btnH + (l.rows - 1) * l.gap).toBeLessThanOrEqual(l.panelH - 2 * l.padY + 0.01);
    }
  });
});
