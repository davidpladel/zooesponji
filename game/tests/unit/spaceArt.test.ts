import { describe, expect, it } from 'vitest';
import { drawCall, drawFullPhone, drawRetry, type SpaceCtx } from '../../src/ui/spaceArt';

/** Un contexto falso que apunta por dónde pasa el dibujo. */
function fakeCtx() {
  const xs: number[] = [];
  const ys: number[] = [];
  let saved = 0;
  const at = (x: number, y: number, r = 0): void => void (xs.push(x - r, x + r), ys.push(y - r, y + r));
  const ctx = {
    fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: 'butt', lineJoin: 'miter',
    beginPath() {}, closePath() {}, fill() {}, stroke() {},
    moveTo: at, lineTo: at,
    quadraticCurveTo: (cx: number, cy: number, x: number, y: number) => (at(cx, cy), at(x, y)),
    arc: (x: number, y: number, r: number) => at(x, y, r),
    save: () => void saved++, restore: () => void saved--,
  } as unknown as SpaceCtx;
  return { ctx, box: () => [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] as const, saved: () => saved };
}

describe('dibujos del móvil sin sitio', () => {
  it.each([48, 96, 240])('caben en su cuadro (%i px)', (size) => {
    for (const [draw, w, h] of [[drawFullPhone, size * 0.62, size], [drawCall, size * 1.3, size], [drawRetry, size, size]] as const) {
      const fake = fakeCtx();
      draw(fake.ctx, w, h);
      const [left, top, right, bottom] = fake.box();
      expect(left, draw.name).toBeGreaterThanOrEqual(0);
      expect(top, draw.name).toBeGreaterThanOrEqual(0);
      expect(right, draw.name).toBeLessThanOrEqual(w);
      expect(bottom, draw.name).toBeLessThanOrEqual(h);
      expect(fake.saved()).toBe(0);
    }
  });
});
