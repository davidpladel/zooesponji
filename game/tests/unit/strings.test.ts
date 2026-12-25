import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { STRINGS, STRINGS_ES, hasKey } from '../../src/data/strings';
import { LANGUAGES } from '../../src/systems/language';

const words = (text: string): number => text.trim().split(/\s+/).length;

describe('textos del libro', () => {
  const texts = Object.entries(STRINGS_ES).filter(([key]) => /^book\.page\..+\.text$/.test(key));

  it('hay un texto por cada una de las 60 páginas y la contraportada', () => {
    expect(texts).toHaveLength(61);
  });

  // La página de Mary es de antes de esta regla (21 palabras, aprobada con el libro original).
  it.each(texts.filter(([key]) => key !== 'book.page.mary.text'))('%s tiene 20 palabras como mucho', (_key, text) => {
    expect(words(text)).toBeLessThanOrEqual(20);
  });
});

/** Quita los comentarios para no confundirlos con texto del juego. */
function withoutComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
}

/** Cadenas con dos o más palabras seguidas: eso es una frase para el jugador, no un nombre técnico. */
const PHRASE = /(['"`])((?:(?!\1)[^\\\n])*[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]{2,} [A-Za-zÁÉÍÓÚÜÑáéíóúüñ]{2,}(?:(?!\1)[^\\\n])*)\1/g;

describe('ningún texto visible fuera de strings.ts', () => {
  const files = ['scenes', 'world', 'ui'].flatMap((dir) => {
    const path = fileURLToPath(new URL(`../../src/${dir}/`, import.meta.url));
    return readdirSync(path)
      .filter((name) => name.endsWith('.ts'))
      .map((name) => [`${dir}/${name}`, readFileSync(path + name, 'utf8')] as const);
  });

  it.each(files)('%s', (_name, source) => {
    const found: string[] = [];
    for (const line of withoutComments(source).split('\n')) {
      // Los mensajes de error son para quien programa; los import, rutas; la lista de tipografías es CSS.
      if (/new Error\(|^\s*import |console\.|sans-serif/.test(line)) continue;
      for (const match of line.matchAll(PHRASE)) found.push(match[2]!);
    }
    expect(found).toEqual([]);
  });
});

describe('hasKey', () => {
  it('reconoce las claves que existen', () => {
    expect(hasKey('zone.sabana')).toBe(true);
    expect(hasKey('title.name')).toBe(true);
  });

  it('rechaza las que no existen, también las heredadas de Object', () => {
    expect(hasKey('zone.luna')).toBe(false);
    expect(hasKey('toString')).toBe(false);
    expect(hasKey('')).toBe(false);
  });
});

const ES: Record<string, string> = STRINGS_ES;
const markers = (text: string): string[] => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!).sort();
/** El nombre propio de un título: lo que va antes de la coma (latina, china, japonesa o árabe). */
const properName = (title: string): string => title.split(/[,，、،]/)[0]!.trim();
/** En chino y japonés los espacios no separan palabras: ahí no se cuentan. */
const COUNTS_WORDS = (lang: string): boolean => lang !== 'zh' && lang !== 'zh-TW' && lang !== 'ja';
const EN: Record<string, string> = STRINGS.en;
/** Más del doble de largo que en inglés: no falla, solo dice qué textos mirar primero en las capturas. */
const tooLong = (T: Record<string, string>): string[] =>
  Object.keys(EN).filter((key) => Array.from(T[key] ?? '').length > 2 * Array.from(EN[key]!).length);

describe.each(LANGUAGES.filter((lang) => lang !== 'es'))('%s', (lang) => {
  const T: Record<string, string> = STRINGS[lang];

  it('tiene exactamente las mismas claves que el español', () => {
    expect(Object.keys(T).sort()).toEqual(Object.keys(ES).sort());
  });

  it.each(Object.keys(ES))('%s: no está vacío y conserva los marcadores', (key) => {
    expect(T[key]!.trim()).not.toBe('');
    expect(markers(T[key]!)).toEqual(markers(ES[key]!));
  });

  it('avisa (sin fallar) de los textos que miden más del doble que en inglés', () => {
    const long = tooLong(T);
    if (long.length > 0) console.warn(`${lang}: más del doble que en inglés → ${long.join(', ')}`);
    expect(Array.isArray(long)).toBe(true);
  });

  it('«Zoo Esponji» no se traduce', () => {
    expect(T['title.name']).toBe('Zoo Esponji');
    expect(T['book.page.cover.title']).toContain('Zoo Esponji');
    expect(T['book.page.story.text']).toContain('Zoo Esponji');
  });

  it.each(Object.entries(T).filter(([key]) => COUNTS_WORDS(lang) && /^book\.page\..+\.text$/.test(key)))('%s tiene 20 palabras como mucho', (_key, text) => {
    expect(words(text)).toBeLessThanOrEqual(20);
  });

  // Luna es el único nombre que se traduce (Moon, Lune…): su título no entra en esta regla.
  it.each(Object.keys(ES).filter((key) => /^book\.page\..+\.title$/.test(key) && ES[key]!.includes(',') && key !== 'book.page.luna.title'))(
    '%s conserva el nombre propio',
    (key) => {
      expect(properName(T[key]!)).toBe(properName(ES[key]!));
    },
  );
});

describe('aviso de actualizar', () => {
  it('«update.title» está en los 18 idiomas, es una frase corta y no se repite el español en otros idiomas', () => {
    for (const lang of LANGUAGES) {
      const text = STRINGS[lang]['update.title'];
      expect(text, lang).toBeTruthy();
      expect(Array.from(text).length, lang).toBeLessThanOrEqual(40);
    }
    expect(STRINGS.en['update.title']).not.toBe(STRINGS.es['update.title']);
  });
});

describe('año del copyright', () => {
  it.each(LANGUAGES)('en %s empieza por «© 2026-2027 davidpladel · »', (lang) => {
    expect(STRINGS[lang]['credits.copyright']).toMatch(/^© 2026-2027 davidpladel · \S/);
  });

  // Las páginas de privacidad del juego, las de la web, la licencia y el README: el mismo año en todas.
  // El aviso legal no está en git (lleva datos privados): su año se cambia a mano en el PC de David.
  const root = new URL('../../../', import.meta.url);
  const web = readdirSync(fileURLToPath(new URL('web/paginas/', root)))
    .filter((name) => name.endsWith('.html') && !['aviso-legal.html', 'legal-notice.html'].includes(name))
    .map((name) => `web/paginas/${name}`);
  it.each(['game/public/privacidad.html', 'game/public/privacidad-en.html', 'LICENSE', 'README.md', ...web])('%s pone 2026-2027', (path) => {
    const text = readFileSync(fileURLToPath(new URL(path, root)), 'utf8');
    const marks = text.match(/(?:©|&copy;|\(C\))\s*\d{4}(?:-\d{4})?/g) ?? [];
    expect(marks.length, 'lleva su copyright').toBeGreaterThan(0);
    for (const mark of marks) expect(mark).toMatch(/2026-2027$/);
  });
});
