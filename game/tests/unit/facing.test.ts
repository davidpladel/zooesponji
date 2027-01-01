import { describe, expect, it } from 'vitest';
import { facingFromDelta, Heading, randomPointInRect } from '../../src/core/facing';

describe('facingFromDelta', () => {
  it.each([
    [1, 0, 'right'],
    [-1, 0, 'left'],
    [0, 1, 'down'],
    [0, -1, 'up'],
    [3, 1, 'right'],
    [1, -3, 'up'],
  ] as const)('(%i,%i) → %s', (dx, dy, facing) => {
    expect(facingFromDelta(dx, dy, 'down')).toBe(facing);
  });

  it('sin movimiento mantiene la orientación', () => {
    expect(facingFromDelta(0, 0, 'left')).toBe('left');
  });
});

describe('randomPointInRect', () => {
  it('queda dentro con el margen', () => {
    const rect = { x: 100, y: 50, width: 60, height: 40 };
    expect(randomPointInRect(rect, () => 0, 10)).toEqual({ x: 110, y: 60 });
    expect(randomPointInRect(rect, () => 0.999999, 10).x).toBeLessThan(150);
  });
});

describe('Heading: hacia dónde anda, en ocho direcciones', () => {
  const at = (deg: number): [number, number] => [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
  it.each([
    [0, 'right'], [45, 'down-right'], [90, 'down'], [135, 'down-left'],
    [180, 'left'], [225, 'up-left'], [270, 'up'], [315, 'up-right'], [15, 'right'], [30, 'down-right'],
  ] as const)('a %d° → %s', (deg, facing) => {
    expect(new Heading().update(...at(deg), 'down')).toBe(facing);
  });

  it('entre dos direcciones no baila: se queda en la que iba hasta pasarse de verdad', () => {
    const heading = new Heading();
    heading.update(...at(20), 'right');
    expect(heading.update(...at(25), 'right')).toBe('right');
    expect(heading.update(...at(35), 'right')).toBe('down-right');
    expect(heading.update(...at(20), 'right')).toBe('down-right');
  });

  it('al pararse sigue mirando hacia donde iba, salvo que lo vuelvan hacia otro lado', () => {
    const heading = new Heading();
    heading.update(1, 1, 'right');
    expect(heading.update(0, 0, 'right')).toBe('down-right');
    expect(heading.update(0, 0, 'left')).toBe('left');
  });
});
