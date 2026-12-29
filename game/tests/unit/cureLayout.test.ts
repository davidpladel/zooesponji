import { describe, expect, it } from 'vitest';
import { cureLayout } from '../../src/core/cureLayout';

describe('la ventana de la cura', () => {
  it.each([[568, 320], [640, 360], [844, 390], [1000, 460], [1280, 720], [1280, 800], [2560, 1600]])(
    'a %i×%i: ni la barra pisa las medicinas, ni el letrero la barra, y todo cabe en el papel',
    (width, height) => {
      const labelH = Math.round(Math.min(26, Math.max(15, height * 0.045)) * 1.15 * 1.3);
      const l = cureLayout(width, height, labelH);
      const tileTop = l.tray.y - l.tray.tile / 2;
      // La barra lleva 3 px de contorno.
      expect(l.bar.y + l.bar.h + 3).toBeLessThanOrEqual(tileTop - 3);
      expect(l.labelY + labelH / 2).toBeLessThanOrEqual(l.bar.y - 3);
      expect(l.tray.y + l.tray.tile / 2).toBeLessThanOrEqual(l.panel.y + l.panel.h / 2 - 10);
      // El letrero puede asomar un poco sobre la hierba del dibujo, pero no subir hasta el animal.
      expect(l.labelY - labelH / 2).toBeGreaterThanOrEqual(height * 0.58);
    },
  );

  it('con sitio de sobra, todo sigue donde estaba', () => {
    const l = cureLayout(1280, 800, 34);
    expect(l.tray.y).toBeCloseTo(656);
    expect(l.bar.y).toBeCloseTo(560);
    expect(l.labelY).toBeCloseTo(528);
  });
});
