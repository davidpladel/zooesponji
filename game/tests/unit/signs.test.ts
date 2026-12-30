import { describe, expect, it } from 'vitest';
import { covers, SIGN_SEE_THROUGH, signAlpha, uprightBox } from '../../src/core/signs';

/** Los nombres, precios y candados del mapa no tapan a nadie: se transparentan cuando hay alguien detrás. */
describe('carteles que no tapan', () => {
  const price = uprightBox({ x: 100, y: 88, width: 44, height: 15 }, 97, 1);

  it('la cuidadora delante de la puerta, con el precio encima: la tapa', () => {
    expect(covers(price, uprightBox({ x: 112, y: 70, width: 20, height: 30 }, 100, 1))).toBe(true);
  });

  it('al lado, encima o debajo, sin tocarlo: no la tapa', () => {
    for (const [x, y] of [[60, 70], [150, 70], [112, 40], [112, 110]] as const) {
      expect(covers(price, uprightBox({ x, y, width: 20, height: 30 }, y + 30, 1)), `${x},${y}`).toBe(false);
    }
  });

  it('rozarlo con el aire de los lados del dibujo no cuenta', () => {
    expect(covers(price, uprightBox({ x: 81, y: 70, width: 20, height: 30 }, 100, 1))).toBe(false);
  });

  it('con la vista tumbada, lo que está de pie llega más arriba en el suelo de detrás', () => {
    const name = uprightBox({ x: 100, y: 40, width: 60, height: 10 }, 100, 0.68);
    expect(name.y).toBeCloseTo(100 - 60 / 0.68);
    const behind = { x: 120, y: 0, width: 20, height: 22 };
    expect(covers(name, uprightBox(behind, 22, 0.68))).toBe(true);
    expect(covers(uprightBox({ x: 100, y: 40, width: 60, height: 10 }, 100, 1), uprightBox(behind, 22, 1))).toBe(false);
  });
});

/** David, en el S25 (2026-12-29): el 650 de una jaula asomaba debajo del contador de monedas y parecía suyo. */
describe('los carteles que pasan por debajo del contador de monedas', () => {
  const sign = { x: 100, y: 100, width: 44, height: 15 };
  const keeper = { x: 112, y: 90, width: 20, height: 30 };
  const far = { x: 0, y: 0, width: 60, height: 20 };

  it('debajo del contador no se ve, ni entero ni a medias, aunque tape a alguien', () => {
    expect(signAlpha(sign, [], { x: 90, y: 90, width: 80, height: 40 })).toBe(0);
    expect(signAlpha(sign, [], { x: 60, y: 90, width: 50, height: 40 })).toBe(0);
    expect(signAlpha(sign, [keeper], { x: 60, y: 90, width: 50, height: 40 })).toBe(0);
  });

  it('fuera del contador, o sin contador, como siempre', () => {
    expect(signAlpha(sign, [], far)).toBe(1);
    expect(signAlpha(sign, [], null)).toBe(1);
    expect(signAlpha(sign, [keeper], far)).toBe(SIGN_SEE_THROUGH);
  });
});
