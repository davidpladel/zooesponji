import { describe, expect, it } from 'vitest';
import { wrapLines } from '../../src/ui/wrap';

/** Cada carácter mide 1. */
const measure = (s: string) => [...s].length;

describe('wrapLines', () => {
  it('corta por espacios en idiomas latinos', () => {
    expect(wrapLines('hola qué tal estás', 8, measure)).toEqual(['hola qué', 'tal', 'estás']);
  });

  it('corta el chino entre caracteres sin desbordar', () => {
    const lines = wrapLines('我是 Mary。我给动物喂食，为它们找个家。', 8, measure);
    expect(lines.every((l) => measure(l) <= 8)).toBe(true);
    expect(lines.join('').replace(/ /g, '')).toBe('我是Mary。我给动物喂食，为它们找个家。');
  });

  it('la puntuación no empieza una línea', () => {
    const lines = wrapLines('我给动物喂食。好', 6, measure);
    expect(lines.some((l) => l.startsWith('。'))).toBe(false);
  });

  it('respeta los saltos de línea', () => {
    expect(wrapLines('a\nb', 10, measure)).toEqual(['a', 'b']);
  });

  // Spec 2026-12-09-siete-idiomas-nuevos (tarea 4). Cada carácter mide 10.
  const m10 = (s: string) => [...s].length * 10;

  it('una palabra que sola no cabe se parte con guion', () => {
    const lines = wrapLines('Tierpflegerinnenhaus', 100, m10);
    expect(lines).toEqual(['Tierpfleg-', 'erinnenha-', 'us']);
    expect(lines.every((l) => m10(l) <= 100)).toBe(true);
  });

  it('las palabras que caben no se parten', () => {
    expect(wrapLines('Der Elefant', 100, m10)).toEqual(['Der', 'Elefant']);
  });

  it('el coreano se corta solo por los espacios', () => {
    expect(wrapLines('사자에게 먹이를 주세요', 60, m10)).toEqual(['사자에게', '먹이를', '주세요']);
  });

  it('chino tradicional: ninguna línea empieza por 。 ni por ！', () => {
    const lines = wrapLines('獅子餓了。給牠吃肉吧！', 50, m10);
    expect(lines.some((l) => l.startsWith('。') || l.startsWith('！'))).toBe(false);
    expect(lines.join('')).toBe('獅子餓了。給牠吃肉吧！');
  });

  it('un signo de abrir no se queda solo al final de una línea', () => {
    const lines = wrapLines('我说「你好」', 30, m10);
    expect(lines.some((l) => l.endsWith('「'))).toBe(false);
    expect(lines.join('')).toBe('我说「你好」');
  });

  it('japonés: una línea no empieza por una kana pequeña (ッ, ィ…)', () => {
    const lines = wrapLines('ジョイスティック', 50, m10);
    expect(lines.some((l) => /^[ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ]/.test(l))).toBe(false);
    expect(lines.join('')).toBe('ジョイスティック');
  });
});
