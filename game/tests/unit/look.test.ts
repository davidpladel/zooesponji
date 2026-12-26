import { describe, expect, it } from 'vitest';
import { newLook } from '../../src/ui/look';

describe('el aspecto nuevo de los menús', () => {
  it('va con la vista tumbada del parque', () => expect(newLook('?vista=b', true)).toBe(true));
  it('con la vista de siempre, los menús de siempre', () => {
    expect(newLook('?vista=a', true)).toBe(false);
    expect(newLook('', true)).toBe(false);
  });
  it('en el juego publicado no se puede encender', () => expect(newLook('?vista=b', false)).toBe(false));
});
