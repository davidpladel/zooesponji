import { describe, expect, it } from 'vitest';
import { covers, nameAlpha, nameCut, SIGN_SEE_THROUGH, signAlpha, uprightBox } from '../../src/core/signs';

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

/** David, en el Redmi (2026-12-30): «Estanque» asomaba a trozos detrás del contador y de los botones redondos. */
describe('los nombres de jaulas y zonas que pasan por detrás del contador y los botones', () => {
  const name = { x: 100, y: 100, width: 80, height: 16 };
  const counter = { x: 0, y: 90, width: 120, height: 40 };
  const button = (x: number, y: number) => ({ x, y, r: 32 });

  it('tapado en parte por el contador o por un botón, no se deja a trozos', () => {
    expect(nameCut(name, [counter])).toBe(true);
    expect(nameCut(name, [button(200, 108)])).toBe(true);
    expect(nameCut(name, [button(140, 108)])).toBe(true);
    expect(nameCut(name, [{ x: 0, y: 0, width: 10, height: 10 }, button(200, 108)])).toBe(true);
  });

  it('entre dos botones, o rozando la esquina que un círculo no llena, se lee y se queda', () => {
    expect(nameCut(name, [button(60, 108), button(220, 108)])).toBe(false);
    expect(nameCut(name, [button(206, 142)])).toBe(false);
    expect(nameCut(name, [])).toBe(false);
  });

  it('se va y vuelve poco a poco, sin pasarse', () => {
    const going = nameAlpha(1, true, 16);
    expect(going).toBeGreaterThan(0.8);
    expect(going).toBeLessThan(1);
    expect(nameAlpha(0.05, true, 16)).toBe(0);
    expect(nameAlpha(0.95, false, 16)).toBe(1);
    expect(nameAlpha(0, false, 16)).toBeGreaterThan(0);
  });
});
