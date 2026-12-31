import { describe, expect, it } from 'vitest';
import { newLook } from '../../src/ui/look';

describe('el aspecto nuevo de los menús', () => {
  it('va con la vista tumbada del parque', () => expect(newLook('?vista=b', true)).toBe(true));
  it('con la vista de siempre, los menús de siempre', () => {
    expect(newLook('?vista=a', true)).toBe(false);
  });
  it('en el juego publicado, siempre los nuevos: no se pueden apagar', () => {
    expect(newLook('', false)).toBe(true);
    expect(newLook('?vista=a', false)).toBe(true);
  });
});
