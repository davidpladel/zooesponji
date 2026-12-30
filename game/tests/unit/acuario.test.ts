import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MUD_PENS, emptyCare, sickCandidates } from '../../src/core/care';
import { buyExtra, initialState, purchase, type GameState } from '../../src/core/economy';
import { defaultSave, parseSave } from '../../src/core/save';
import { shopEntries } from '../../src/core/shopEntries';
import { ANIMALS } from '../../src/data/animals';
import { BOOK_CHAPTERS, BOOK_PAGES, CHAPTER_PENS } from '../../src/data/book';
import { AQUARIUM_PEN, PEN_IDS, PENS, isBuildingPen, penCapacity } from '../../src/data/pens';

// Bloque 1 de la 2.13.0 (spec 2026-12-19): el acuario es un recinto más en los datos, pero sin cerca.
const withCoins = (coins: number, counts: Partial<GameState['counts']> = {}): GameState => ({
  ...initialState(),
  coins,
  shopUnlocked: true,
  luna: true,
  clinic: true,
  counts: { ...initialState().counts, ...counts },
});

describe('acuario: datos', () => {
  it('va el último de los recintos, cuesta 2000 y trae a Burbuja, Ola, Perla y Salpicón, todos delfines', () => {
    expect(AQUARIUM_PEN).toBe('acuario');
    expect(PEN_IDS[PEN_IDS.length - 1]).toBe('acuario');
    expect(PENS.acuario.cost).toBe(2000);
    expect(PENS.acuario.residents.map((r) => r.id)).toEqual(['burbuja', 'ola', 'perla', 'salpicon']);
    expect(PENS.acuario.residents.every((r) => r.species === 'delfin')).toBe(true);
    expect(penCapacity('acuario')).toBe(4);
  });

  it('solo el acuario es un edificio sin cerca', () => {
    expect(isBuildingPen('acuario')).toBe(true);
    for (const id of PEN_IDS.filter((p) => p !== 'acuario')) expect(isBuildingPen(id)).toBe(false);
  });

  it('el delfín come pescado y da 12; cada delfín extra cuesta 250', () => {
    expect(ANIMALS.delfin.reactions.pescado).toBe('come');
    expect(ANIMALS.delfin.coins).toEqual({ come: 12 });
    expect(ANIMALS.delfin.extraCost).toBe(250);
    expect(ANIMALS.delfin.extraNameKey).toBe('shop.extra.delfin');
  });
});

describe('acuario: compra', () => {
  it('con 1999 no llega', () => {
    expect(purchase(withCoins(1999), 'acuario')).toEqual({ ok: false, error: 'not-enough-coins' });
  });

  it('con 2000 se compra, con un delfín y sin monedas', () => {
    const result = purchase(withCoins(2000), 'acuario');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.counts.acuario).toBe(1);
    expect(result.state.coins).toBe(0);
  });

  it('los extras cuestan 250 y no pasan de 4', () => {
    const one = buyExtra(withCoins(260, { acuario: 1 }), 'acuario');
    expect(one.ok && one.state.counts.acuario).toBe(2);
    expect(one.ok && one.state.coins).toBe(10);
    expect(buyExtra(withCoins(1000, { acuario: 4 }), 'acuario')).toEqual({ ok: false, error: 'pen-full' });
  });

  it('en la tienda sale detrás de los elefantes asiáticos', () => {
    const done = { cabra: 5, pantera: 2, panda: 3, estanque: 5, ovejas: 5, cerdos: 5, establo: 8, pinguinos: 5, sabana: 8, 'elefantes-africanos': 2 };
    const ids = shopEntries(withCoins(0, done)).map((e) => e?.id);
    expect(ids.indexOf('elefantes-asiaticos')).toBeGreaterThanOrEqual(0);
    expect(ids.indexOf('acuario')).toBe(ids.indexOf('elefantes-asiaticos') + 1);
  });
});

describe('acuario: libro', () => {
  it('su capítulo va el último y tiene las 4 páginas, que se abren con 1 a 4 delfines', () => {
    expect(BOOK_CHAPTERS[BOOK_CHAPTERS.length - 1]).toBe('acuario');
    expect(CHAPTER_PENS.acuario).toEqual(['acuario']);
    const pages = BOOK_PAGES.filter((p) => p.chapter === 'acuario' && !p.role);
    // El id guardado no cambia (partidas de antes); el nombre que se lee, sí: Sam (David, 2026-12-21).
    expect(pages.map((p) => p.id)).toEqual(['burbuja', 'ola', 'perla', 'salpicon']);
    expect(pages.map((p) => p.unlock)).toEqual([1, 2, 3, 4].map((count) => ({ penId: 'acuario', count })));
  });
});

describe('acuario: cuidados', () => {
  it('los delfines nunca se ponen malitos ni el acuario tiene barro', () => {
    const state = { ...withCoins(0, { acuario: 4 }), counts: { ...initialState().counts, leon: 0, cabra: 0, acuario: 4 } };
    expect(sickCandidates(emptyCare(), state)).toEqual([]);
    expect((MUD_PENS as readonly string[]).includes('acuario')).toBe(false);
  });
});

describe('acuario: guardado', () => {
  const roundTrip = (data: unknown) => parseSave(JSON.parse(JSON.stringify(data)));

  it('una partida de la 2.12.0 (sin acuario) se lee con 0 delfines y sin perder nada', () => {
    const data = defaultSave();
    const { acuario: _omit, ...counts } = { ...data.state.counts, pantera: 2, sabana: 5 };
    const loaded = roundTrip({ ...data, state: { ...data.state, coins: 777, counts } })!;
    expect(loaded.state.counts.acuario).toBe(0);
    expect(loaded.state.counts.pantera).toBe(2);
    expect(loaded.state.counts.sabana).toBe(5);
    expect(loaded.state.coins).toBe(777);
  });

  it('más de 4 delfines se queda en 4', () => {
    const data = defaultSave();
    expect(roundTrip({ ...data, state: { ...data.state, counts: { ...data.state.counts, acuario: 9 } } })!.state.counts.acuario).toBe(4);
  });
});

describe('acuario: arte de los animales que andan', () => {
  it('los delfines no andan: no se les pide hoja de andar, y un manifiesto sin ellos sigue valiendo', async () => {
    const { parseManifest } = await import('../../src/art/manifest');
    const { WALKING_ANIMAL_IDS, isTankSpecies } = await import('../../src/data/animals');
    const { allLooks } = await import('../../src/data/pens');
    expect(isTankSpecies('delfin')).toBe(true);
    expect(WALKING_ANIMAL_IDS).not.toContain('delfin');
    expect(allLooks().filter((l) => l.startsWith('delfin'))).toEqual([]);
    const sheet = { file: 'x.png', frameWidth: 16, frameHeight: 16 };
    const image = { file: 'd.png', width: 16, height: 16 };
    const m = parseManifest({
      version: 1,
      terrain: { file: 't.png', columns: 85 },
      keeper: sheet,
      shopkeeper: sheet,
      visitors: [sheet],
      animals: Object.fromEntries(WALKING_ANIMAL_IDS.map((id) => [id, sheet])),
      decor: { shop: image, fountain: image, tree: image, bush: image },
    });
    expect(m).not.toBeNull();
  });
});

describe('acuario: arte en el manifiesto', () => {
  it('lee las piezas del acuario si las hay, y sin ellas sigue valiendo (vacío)', async () => {
    const { parseManifest } = await import('../../src/art/manifest');
    const { WALKING_ANIMAL_IDS } = await import('../../src/data/animals');
    const sheet = { file: 'x.png', frameWidth: 16, frameHeight: 16 };
    const image = { file: 'd.png', width: 16, height: 16 };
    const base = {
      version: 1,
      terrain: { file: 't.png', columns: 85 },
      keeper: sheet,
      shopkeeper: sheet,
      visitors: [sheet],
      animals: Object.fromEntries(WALKING_ANIMAL_IDS.map((id) => [id, sheet])),
      decor: { shop: image, fountain: image, tree: image, bush: image },
    };
    expect(parseManifest(base)?.acuario).toEqual({});
    const m = parseManifest({ ...base, acuario: { delfin: { file: 'acuario-delfin.png', width: 192, height: 128 } } });
    expect(m?.acuario.delfin).toEqual({ file: 'acuario-delfin.png', width: 192, height: 128 });
    expect(parseManifest({ ...base, acuario: { delfin: { file: 3 } } })).toBeNull();
  });
});

describe('el cuarto delfín se llama Sam (David, 2026-12-21)', () => {
  it('en los 18 idiomas, en el título y en el texto de su página; el nombre de antes no queda en ninguno', () => {
    const files = readdirSync(new URL('../../src/data/strings/', import.meta.url)).filter((f) => f !== 'index.ts');
    expect(files).toHaveLength(18);
    for (const f of files) {
      const text = readFileSync(new URL(`../../src/data/strings/${f}`, import.meta.url), 'utf8');
      expect(text, f).not.toContain('Salpicón');
      const lines = text.split('\n').filter((l) => l.includes("'book.page.salpicon."));
      expect(lines, f).toHaveLength(2);
      for (const l of lines) expect(l, f).toContain('Sam');
    }
  });
});

describe('tamaño de los delfines en la pecera (2026-12-21)', () => {
  it('siempre a un número entero de puntos: 64 en los móviles, igual con la hoja de 32 que con la de 64', async () => {
    const { tankDolphinHeight } = await import('../../src/world/tankArt');
    for (const h of [320, 360, 412, 500]) expect(tankDolphinHeight(h, true), `${h}`).toBe(64);
    expect(tankDolphinHeight(800, true)).toBe(128);
    for (let h = 280; h <= 1200; h += 20) expect(tankDolphinHeight(h, true) % 64, `${h}`).toBe(0);
  });

  it('sin las hojas grandes, como hasta ahora: múltiplos de 32', async () => {
    const { tankDolphinHeight } = await import('../../src/world/tankArt');
    expect(tankDolphinHeight(360, false)).toBe(64);
    expect(tankDolphinHeight(800, false)).toBe(96);
  });
});
