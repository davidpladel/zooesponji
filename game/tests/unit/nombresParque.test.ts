import { readFileSync, readdirSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { getLanguage, setLanguage } from '../../src/systems/language';
import { placeLabel, textStyle } from '../../src/ui/theme';

const before = getLanguage();
afterEach(() => setLanguage(before));

// Phaser pinta fuera del dibujo el texto con `rtl` si lleva `setResolution`: el nombre salía vacío (visto el 2026-12-29).
describe('los nombres del parque en árabe', () => {
  it('van sin `rtl`; los textos de la interfaz lo siguen llevando', () => {
    setLanguage('ar');
    expect(placeLabel().rtl).toBe(false);
    expect(textStyle(20).rtl).toBe(true);
  });
  it('en el parque, ningún texto con más resolución usa la letra de la interfaz', () => {
    const dir = new URL('../../src/world/', import.meta.url);
    const bad = readdirSync(dir).filter((file) => {
      if (!file.endsWith('.ts')) return false;
      const code = readFileSync(new URL(file, dir), 'utf8');
      return code.includes('.setResolution(') && code.includes('textStyle(');
    });
    expect(bad).toEqual([]);
  });
});
