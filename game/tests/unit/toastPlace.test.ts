import { describe, expect, it } from 'vitest';
import { overlaps, type Rect } from '../../src/core/bubbleLayout';
import { toastPlace } from '../../src/core/toastPlace';

/** Contador con cuatro cifras y los botones de debajo, tal como salen en pantalla. */
const HUD: Rect[] = [{ x: 78, y: 38, w: 140, h: 52 }, { x: 74, y: 100, w: 136, h: 60 }, { x: 38, y: 172, w: 60, h: 60 }];
const SCREENS = [[568, 320], [800, 360], [844, 390], [1280, 800]] as const;
const TOASTS = [{ w: 240, h: 48 }, { w: 380, h: 84 }];

describe.each(SCREENS)('el aviso en %d×%d', (width, height) => {
  const screen = { width, height };
  it.each(TOASTS)('de $w×$h no pisa a la cuidadora ni los botones, y cabe', (size) => {
    // La cuidadora mide 146 px de alto como mucho; la cámara la lleva al centro, y pegada al borde del zoo sale más arriba o más abajo.
    for (const y of [0.3, 0.5, 0.75]) {
      const keeper = { x: width / 2, y: height * y, w: 60, h: 110 };
      const box = { ...toastPlace(size, screen, keeper, HUD), ...size };
      expect(overlaps(box, keeper)).toBe(false);
      for (const b of HUD) expect(overlaps(box, b)).toBe(false);
      expect(box.x - box.w / 2).toBeGreaterThanOrEqual(0);
      expect(box.x + box.w / 2).toBeLessThanOrEqual(width);
      expect(box.y - box.h / 2).toBeGreaterThanOrEqual(0);
      expect(box.y + box.h / 2).toBeLessThanOrEqual(height);
    }
  });
});

it('con sitio, arriba en el centro', () => {
  expect(toastPlace({ w: 240, h: 48 }, { width: 1280, height: 800 }, { x: 640, y: 400, w: 60, h: 110 }, HUD)).toEqual({ x: 640, y: 36 });
});
it('sin cuidadora a la vista (la tienda, la clínica), también', () => {
  expect(toastPlace({ w: 240, h: 48 }, { width: 1280, height: 800 }, null, HUD)).toEqual({ x: 640, y: 36 });
});
it('si pisaría el contador, se corre a su derecha', () => {
  const at = toastPlace({ w: 380, h: 60 }, { width: 568, height: 320 }, null, HUD);
  expect(at.x - 190).toBeGreaterThanOrEqual(148);
  expect(at.y).toBe(42);
});
