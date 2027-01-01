import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { lookoutView, readLookouts } from '../../src/core/lookout';
import { isWalkable } from '../../src/core/pathfinding';
import { buildWalkGrid, type TiledMap } from '../../src/core/tiledmap';

const map = JSON.parse(readFileSync('public/assets/maps/zoo-grande.tmj', 'utf8')) as TiledMap;
const RATIO = 0.68;
const FALLS = readLookouts(map)[0]!;
const PHONES = [[800, 360, 2], [844, 390, 2], [915, 412, 2], [1280, 800, 5]] as const;

const see = (at: { x: number; y: number }, w: number, h: number, zoom: number) => {
  const v = lookoutView(at, FALLS, { width: w, height: h }, zoom, RATIO) ?? { zoom, ...at };
  const sx = (x: number) => (x - v.x) * v.zoom + w / 2;
  const sy = (y: number, up = 0) => ((y - v.y) * RATIO - up) * v.zoom + h / 2;
  return { zoom: v.zoom, left: sx(FALLS.x - FALLS.left), right: sx(FALLS.x + FALLS.right), top: sy(FALLS.y, FALLS.up), feetX: sx(at.x), feetY: sy(at.y) };
};

describe('la cascada grande, vista desde el camino', () => {
  const grid = buildWalkGrid(map);
  const front: { x: number; y: number }[] = [];
  for (let y = 21; y < 30; y++) for (let x = 151; x <= 161; x++) if (isWalkable(grid, x, y)) front.push({ x: x * 16 + 8, y: y * 16 + 8 });

  it('el camino pasa por delante', () => expect(front.length).toBeGreaterThan(20));

  for (const [w, h, zoom] of PHONES) {
    it(`cabe entera, con la cuidadora, en ${w}×${h}`, () => {
      for (const at of front) {
        const s = see(at, w, h, zoom);
        expect(s.top).toBeGreaterThanOrEqual(0);
        expect(s.left).toBeGreaterThanOrEqual(0);
        expect(s.right).toBeLessThanOrEqual(w);
        expect(s.feetY).toBeLessThanOrEqual(h - 20);
        expect(s.feetX).toBeGreaterThan(40);
        expect(s.feetX).toBeLessThan(w - 40);
      }
    });
    it(`en ${w}×${h} no da saltos al acercarse, y lejos es la cámara de siempre`, () => {
      let before = see({ x: 2100, y: 440 }, w, h, zoom);
      expect(lookoutView({ x: 2100, y: 440 }, FALLS, { width: w, height: h }, zoom, RATIO)).toBeNull();
      for (let x = 2102; x < 2900; x += 2) {
        const now = see({ x, y: 420 + 20 * Math.sin(x / 90) }, w, h, zoom);
        expect(Math.abs(now.zoom - before.zoom)).toBeLessThan(0.02 * zoom);
        expect(Math.abs(now.feetY - before.feetY)).toBeLessThan(6 * zoom);
        before = now;
      }
      expect(lookoutView({ x: 2900, y: 440 }, FALLS, { width: w, height: h }, zoom, RATIO)).toBeNull();
    });
  }
  it('el mapa de hoy no tiene nada que mirar: la cámara no cambia', () => {
    expect(readLookouts(JSON.parse(readFileSync('public/assets/maps/zoo.tmj', 'utf8')) as TiledMap)).toEqual([]);
  });
  it('desde detrás no hace nada', () => expect(lookoutView({ x: 2496, y: 200 }, FALLS, { width: 844, height: 390 }, 2, RATIO)).toBeNull());
});
