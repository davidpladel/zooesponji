import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FOOD_IDS } from '../../src/data/foods';
import { allLooks } from '../../src/data/pens';

interface Look {
  zip: string;
  file: string;
  edits?: { swap?: Record<string, string>; dots?: [number, number, string][]; rows?: number[]; area?: number[] }[];
}
const config = JSON.parse(readFileSync(new URL('../../art/art-pixeles.config.json', import.meta.url), 'utf8')) as {
  zips: Record<string, string>;
  animals: Record<string, Look>;
  foods: Record<string, unknown>;
  props: Record<string, Record<string, unknown> & { edits?: { swap?: Record<string, string> }[] }>;
};
const HEX = /^[0-9a-f]{6}$/;

describe('configuración de arte: aspectos', () => {
  it.each(allLooks())('el aspecto %s está en art-pixeles.config.json y su zip existe', (look) => {
    const entry = config.animals[look];
    expect(entry).toBeDefined();
    expect(config.zips[entry!.zip]).toBeTruthy();
  });

  it('los retoques usan colores bien escritos, filas 0–3 y zonas de 4 números', () => {
    for (const [look, entry] of Object.entries(config.animals)) {
      for (const edit of entry.edits ?? []) {
        for (const [from, to] of Object.entries(edit.swap ?? {})) {
          expect(HEX.test(from), `${look}: ${from}`).toBe(true);
          expect(HEX.test(to), `${look}: ${to}`).toBe(true);
        }
        for (const [, , color] of edit.dots ?? []) expect(HEX.test(color), `${look}: ${color}`).toBe(true);
        for (const row of edit.rows ?? []) expect([0, 1, 2, 3]).toContain(row);
        if (edit.area) expect(edit.area).toHaveLength(4);
      }
    }
  });
});

describe('configuración de arte: comidas', () => {
  it.each(FOOD_IDS)('la comida %s tiene icono en art-pixeles.config.json', (id) => {
    expect(config.foods[id]).toBeDefined();
  });
});

describe('configuración de arte: charcos de barro', () => {
  /** Los azules del agua animada del pack (relleno, orilla oscura, onda y brillo). */
  const WATER_BLUES = ['85c9d6', '56b1c3', 'a4dde8', 'c8e7fb'];

  it.each([['pond-grassland'], ['water-savannah']])('%s tiene su versión de barro: la misma charca animada con los azules cambiados', (name) => {
    const water = config.props[name];
    const mud = config.props[`${name}-mud`];
    expect(water).toBeDefined();
    expect(mud).toBeDefined();
    const { edits, ...rest } = mud!;
    expect(rest).toEqual(water);
    const swap = Object.assign({}, ...(edits ?? []).map((e) => e.swap ?? {})) as Record<string, string>;
    for (const blue of WATER_BLUES) {
      expect(HEX.test(swap[blue] ?? ''), `${name}-mud: falta cambiar ${blue}`).toBe(true);
      expect(WATER_BLUES).not.toContain(swap[blue]);
    }
  });
});

describe('configuración de arte: acuario (2.13.0)', () => {
  const PNG_SIZE = (file: string) => {
    const buf = readFileSync(new URL(`../../art/acuario/${file}`, import.meta.url));
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  };
  const acuario = (JSON.parse(readFileSync(new URL('../../art/art-pixeles.config.json', import.meta.url), 'utf8')) as {
    acuario?: Record<string, { file?: string; w: number; h: number; override: string }>;
  }).acuario;

  it('declara la fachada, la pecera, los 4 delfines y los juguetes, cada uno con el dibujo final que lo sustituye', () => {
    expect(Object.keys(acuario ?? {}).sort()).toEqual(
      ['delfin', 'delfin-ola', 'delfin-perla', 'delfin-salpicon', 'delfin-grande', 'delfin-ola-grande', 'delfin-perla-grande', 'delfin-salpicon-grande', 'fachada', 'juguetes', 'pecera', 'pecera-viva'].sort(),
    );
    expect(acuario!.fachada).toMatchObject({ w: 160, h: 128, override: 'acuario-fuera.png' });
    expect(acuario!.pecera).toMatchObject({ w: 320, h: 180, override: 'pecera-delfines.png' });
    // Corales y algas que se mecen: 8 fotogramas del fondo, uno debajo de otro; sin ellos, el fondo quieto.
    expect(acuario!['pecera-viva']).toEqual({ w: 320, h: 1440, override: 'pecera-viva.png' });
    expect(acuario!.juguetes).toMatchObject({ w: 64, h: 16, override: 'juguetes.png' });
    for (const [look, name] of [['delfin', 'burbuja'], ['delfin-ola', 'ola'], ['delfin-perla', 'perla'], ['delfin-salpicon', 'salpicon']]) {
      expect(acuario![look]).toMatchObject({ w: 192, h: 128, override: `delfin-${name}.png` });
    }
    // La pecera y el libro, con el doble de detalle. Sin provisional.
    for (const [look, name] of [['delfin', 'burbuja'], ['delfin-ola', 'ola'], ['delfin-perla', 'perla'], ['delfin-salpicon', 'salpicon']]) {
      expect(acuario![`${look}-grande`]).toEqual({ w: 384, h: 256, override: `delfin-${name}-grande.png` });
    }
  });

  it('los provisionales (delfines y juguetes) existen y miden lo declarado; fachada y pecera se pintan por código', () => {
    expect(acuario!.fachada!.file).toBeUndefined();
    expect(acuario!.pecera!.file).toBeUndefined();
    for (const piece of ['delfin', 'delfin-ola', 'delfin-perla', 'delfin-salpicon', 'juguetes']) {
      const p = acuario![piece]!;
      expect(p.file, piece).toBeDefined();
      expect(PNG_SIZE(p.file!), piece).toEqual({ width: p.w, height: p.h });
    }
  });
});

describe('configuración de arte: caballos (2.13.0)', () => {
  const caballos = (JSON.parse(readFileSync(new URL('../../art/art-pixeles.config.json', import.meta.url), 'utf8')) as {
    caballos?: Record<string, { file?: string; w: number; h: number; override: string }>;
  }).caballos;

  it('la silla (sola y en la valla, 32×16), con el dibujo de David que la sustituye', () => {
    expect(Object.keys(caballos ?? {}).filter((k) => !k.startsWith('visitante-'))).toEqual(['silla', 'silla-grande', 'silla-tronco', 'aviso-montar', 'montada', 'montada-lucero', 'montada-tizon', 'montada-mancha']);
    // La silla sobre su tronco dentro del establo (prompt 13): sin provisional, el juego la compone por código.
    expect(caballos!['silla-tronco']).toEqual({ w: 32, h: 32, override: 'silla-tronco.png' });
    // La silla sola con todos los cuadraditos del original de David (22×24): sin ella, la pequeña de 16×16.
    expect(caballos!['silla-grande']).toEqual({ w: 24, h: 24, override: 'silla-grande.png' });
    // El icono del aviso de aprender a montar (prompt 9): sin provisional, el caballo del juego con la silla en el lomo.
    expect(caballos!['aviso-montar']).toEqual({ w: 48, h: 48, override: 'aviso-montar.png' });
    expect(caballos!.silla).toMatchObject({ file: 'silla.png', w: 32, h: 16, override: 'silla.png' });
    const buf = readFileSync(new URL('../../art/caballos/silla.png', import.meta.url));
    expect({ width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) }).toEqual({ width: 32, height: 16 });
  });

  it('la cuidadora montada: un dibujo de David por caballo (3×4 de 32×48), sin provisional (sin él, por capas)', () => {
    expect(caballos!.montada).toEqual({ w: 96, h: 192, override: 'cuidadora-montada.png' });
    for (const h of ['lucero', 'tizon', 'mancha']) {
      expect(caballos![`montada-${h}`]).toEqual({ w: 96, h: 192, override: `cuidadora-montada-${h}.png` });
    }
  });

  it('los 8 visitantes montados: una hoja por visitante y caballo (3×4 de 32×48), sin provisional (sin ella, por capas)', () => {
    const horses = { canela: '', lucero: '-lucero', tizon: '-tizon', mancha: '-mancha' };
    const expected: string[] = [];
    for (let n = 1; n <= 8; n++) {
      for (const [name, suffix] of Object.entries(horses)) {
        expected.push(`visitante-${n}${suffix}`);
        expect(caballos![`visitante-${n}${suffix}`]).toEqual({ w: 96, h: 192, override: `visitante-${n}-montado-${name}.png` });
      }
    }
    expect(Object.keys(caballos ?? {}).filter((k) => k.startsWith('visitante-'))).toEqual(expected);
  });
});

describe('configuración de arte: parque (2.13.0)', () => {
  const parque = (JSON.parse(readFileSync(new URL('../../art/art-pixeles.config.json', import.meta.url), 'utf8')) as {
    parque?: Record<string, { file?: string; zip?: string; w?: number; h?: number; override?: string }>;
  }).parque;

  it('el pavo real provisional (3×5 fotogramas de 32×32), con el dibujo de David que lo sustituye', () => {
    expect(parque!.pavo).toMatchObject({ file: 'pavo.png', w: 96, h: 160, override: 'pavo-real.png' });
    const buf = readFileSync(new URL('../../art/parque/pavo.png', import.meta.url));
    expect({ width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) }).toEqual({ width: 96, height: 160 });
  });

  it('el icono del botón del mapa (prompt 10), sin provisional: sin él, el de píxeles de siempre', () => {
    expect(parque!['icono-mapa']).toEqual({ w: 36, h: 36, override: 'icono-mapa.png' });
  });

  it('las ardillas salen del pack (solo en local, nunca al repo)', () => {
    expect(parque!.ardilla).toMatchObject({ zip: 'biomeA', file: 'Original/16x16/temperate_forest/sprites/fauna/$squirrel.png' });
    expect(parque!['ardilla-roja']).toMatchObject({ zip: 'biomeA', file: 'Original/16x16/boreal_forest/sprites/fauna/$squirrel_red.png' });
  });
});
