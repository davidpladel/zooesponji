import { describe, expect, it } from 'vitest';
import { OPEN_KEY, parseOpen } from '../../src/core/openWindows';

describe('ventanas abiertas al cerrar la app', () => {
  it('su clave es propia, fuera de la partida', () => {
    expect(OPEN_KEY).toBe('zooesponji_v3_open');
  });

  it('nada guardado, o algo que no se entiende: null', () => {
    for (const raw of [null, '', '{roto', '[]', 'null', '7', '{}', '{"otra":{"seconds":1}}']) expect(parseOpen(raw), String(raw)).toBeNull();
  });

  it('cada ventana, con lo suyo', () => {
    expect(parseOpen('{"shop":{"seconds":12,"bought":0}}')).toEqual({ shop: { seconds: 12, bought: 0 } });
    expect(parseOpen('{"book":{"seconds":9,"pages":2},"plan":{"seconds":0}}')).toEqual({ book: { seconds: 9, pages: 2 }, plan: { seconds: 0 } });
  });

  it('un cartel, con cuál es; con un nombre que no es de los nuestros, se tira', () => {
    expect(parseOpen('{"sign":{"seconds":6,"name":"recinto/cabra"}}')).toEqual({ sign: { seconds: 6, name: 'recinto/cabra' } });
    for (const bad of ['{"seconds":6}', '{"seconds":6,"name":7}', '{"seconds":6,"name":"otra/cosa"}', '{"seconds":-6,"name":"zona/polo"}', '{"name":"zona/polo"}']) expect(parseOpen(`{"sign":${bad}}`), bad).toBeNull();
  });

  it('una ventana con números raros se descarta; las demás, no', () => {
    expect(parseOpen('{"shop":{"seconds":-1,"bought":0},"plan":{"seconds":4}}')).toEqual({ plan: { seconds: 4 } });
    expect(parseOpen('{"shop":{"seconds":5},"book":{"seconds":"9","pages":1},"plan":{"seconds":null}}')).toBeNull();
    expect(parseOpen('{"shop":7,"book":null,"plan":[]}')).toBeNull();
  });
});
