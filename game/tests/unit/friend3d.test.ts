import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseManifest } from '../../src/art/manifest';
import { FRIEND_FRAMES, FRIEND_HOPS, FRIEND_IN_MS, FRIEND_HOP_MS, FRIEND_PLAY, friendPlace, friendSheet } from '../../src/core/friend3d';
import { FOODS, type FoodId } from '../../src/data/foods';

const sheet = { file: 'x.webp', frameWidth: 320, frameHeight: 320, frames: [...FRIEND_FRAMES], alto: 0.5, suelo: 0.8 };
const names = FRIEND_PLAY.map(([name]) => name);
const msOf = (steps: typeof FRIEND_PLAY): number => steps.reduce((sum, [, ms]) => sum + ms, 0);

describe('el conejo amigo en 3D', () => {
  it('solo pide dibujos de su lista, sin repetir ninguno, y los usa todos', () => {
    expect(new Set(FRIEND_FRAMES).size).toBe(FRIEND_FRAMES.length);
    expect([...new Set(names)].sort()).toEqual([...FRIEND_FRAMES].sort());
  });

  it('están todos en su hoja importada', () => {
    const file = 'public/art/manifest.json';
    if (!existsSync(file)) return; // GitHub no tiene los dibujos.
    const real = parseManifest(JSON.parse(readFileSync(file, 'utf8')))?.dibujos3d['conejo-amigo'];
    if (real) expect(real.frames).toEqual(expect.arrayContaining([...FRIEND_FRAMES]));
  });

  it('sale quieto, da tres saltos a la vez que el animal, y acaba de pie saludando', () => {
    const first = names.indexOf('salta0');
    expect(msOf(FRIEND_PLAY.slice(0, first))).toBe(FRIEND_IN_MS);
    expect(names.slice(0, first).every((n) => /^(quieto|parpadeo)/.test(n))).toBe(true);
    const jumps = FRIEND_PLAY.filter(([name]) => name.startsWith('salta'));
    expect(jumps).toHaveLength(FRIEND_HOPS * 4);
    for (let i = 0; i < FRIEND_HOPS; i++) {
      const hop = jumps.slice(i * 4, i * 4 + 4);
      expect(hop.map(([name]) => name)).toEqual(['salta0', 'salta1', 'salta2', 'salta3']);
      expect(msOf(hop)).toBe(FRIEND_HOP_MS);
    }
    expect(names.at(-1)).toMatch(/^saluda/);
  });

  it('solo se mueve el conejo, y solo si su hoja está entera', () => {
    expect(friendSheet('conejo', { 'conejo-amigo': sheet })).toBe('conejo-amigo');
    expect(friendSheet('conejo', {})).toBeNull();
    expect(friendSheet('conejo', { 'conejo-amigo': { ...sheet, frames: sheet.frames.slice(1) } })).toBeNull();
    for (const id of Object.keys(FOODS) as FoodId[]) if (id !== 'conejo') expect(friendSheet(id, { 'conejo-amigo': sheet })).toBeNull();
  });

  it('mide lo que se le pide, sentado, y pisa donde acaban sus patas', () => {
    expect(friendPlace(sheet, 80)).toEqual({ scale: 0.5, originY: 0.8 });
    // Una hoja sin medidas: el cuadro entero.
    expect(friendPlace({ ...sheet, alto: undefined, suelo: undefined }, 160)).toEqual({ scale: 0.5, originY: 1 });
  });
});
