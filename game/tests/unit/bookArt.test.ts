import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseManifest } from '../../src/art/manifest';
import { pageDots } from '../../src/core/book';
import { PEN_GROUND, penOfPage, portraitOf } from '../../src/core/bookGround';
import { BOOK_PAGES } from '../../src/data/book';
import { HEIGHT_3D } from '../../src/data/looks3d';
import { PENS, type PenId } from '../../src/data/pens';

const page = (id: string) => BOOK_PAGES.find((p) => p.id === id)!;

describe('los retratos del libro', () => {
  const animals = BOOK_PAGES.filter((p) => !p.role && (p.picture.kind === 'animal' || p.picture.kind === 'companion'));

  it('cada animal tiene el suyo, también los delfines', () => {
    for (const p of animals) {
      if (penOfPage(p) === 'acuario') expect(portraitOf(p), p.id).toMatch(/^delfin(-(ola|perla|salpicon))?$/);
      else expect(HEIGHT_3D[portraitOf(p)!], p.id).toBeGreaterThan(0);
    }
  });
  it('quien se llama distinto que su dibujo de siempre sale con el suyo', () => {
    expect(portraitOf(page('sasha'))).toBe('leona');
    expect(portraitOf(page('sombra'))).toBe('pantera-sombra');
    expect(portraitOf(page('pompon'))).toBe('panda-pompon');
    expect(portraitOf(page('luna'))).toBe('luna');
    expect(portraitOf(page('mary'))).toBeNull();
  });
  it('están todos en la lámina importada', () => {
    const file = 'public/art/manifest.json';
    if (!existsSync(file)) return; // GitHub no tiene los dibujos.
    const sheet = parseManifest(JSON.parse(readFileSync(file, 'utf8')))?.retratos;
    if (!sheet) return;
    for (const p of animals) if (portraitOf(p)) expect(sheet.nombres).toContain(portraitOf(p));
    // Luna, el del libro y el de su peana en la tienda.
    expect(sheet.nombres).toEqual(expect.arrayContaining(['luna', 'luna-tienda']));
  });
  it('cada recinto tiene su suelo', () => {
    for (const pen of Object.keys(PENS) as PenId[]) expect(PEN_GROUND[pen]).toBeTruthy();
  });
});

describe('los puntitos', () => {
  it('en un capítulo corto, los del capítulo', () => expect(pageDots(page('gordi'))).toEqual({ n: 1, total: 5 }));
  it('en uno largo, los de su recinto', () => {
    const farm = BOOK_PAGES.filter((p) => penOfPage(p) === 'ovejas');
    expect(pageDots(farm[1]!)).toEqual({ n: 2, total: farm.length });
  });
  it('nunca más de 8, y ninguno en el índice y las portadillas', () => {
    for (const p of BOOK_PAGES) {
      const dots = pageDots(p);
      if (p.role) expect(dots).toBeNull();
      else if (dots) expect(dots.total).toBeLessThanOrEqual(8);
    }
  });
});
