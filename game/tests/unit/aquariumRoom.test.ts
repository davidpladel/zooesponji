import { describe, expect, it } from 'vitest';
import {
  GLASS_DOLPHINS_MAX,
  ROOM_VISITORS_MAX,
  ROOM_VISITORS_MIN,
  VISITOR_ROTATE_MS,
  glassDolphins,
  initialRoomVisitors,
  rotateRoomVisitors,
  type RoomVisitor,
} from '../../src/core/aquariumRoom';

// Revisión de David de la 2.13.0 (fase B): la sala del acuario con visitantes del juego que rotan y los delfines
// del cristal con su dibujo, tantos como se tienen.

/** Azar repetible. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const key = (vs: RoomVisitor[]) => vs.map((v) => `${v.spot}:${v.look}`).sort().join(',');

describe('visitantes de la sala del acuario', () => {
  it('empiezan de 1 a 3, en sitios distintos y con aspectos del juego', () => {
    const counts = new Set<number>();
    for (let seed = 1; seed < 200; seed++) {
      const vs = initialRoomVisitors(seeded(seed), 4, 6);
      expect(vs.length).toBeGreaterThanOrEqual(ROOM_VISITORS_MIN);
      expect(vs.length).toBeLessThanOrEqual(ROOM_VISITORS_MAX);
      expect(new Set(vs.map((v) => v.spot)).size).toBe(vs.length);
      for (const v of vs) {
        expect(v.spot).toBeGreaterThanOrEqual(0);
        expect(v.spot).toBeLessThan(4);
        expect(v.look).toBeGreaterThanOrEqual(0);
        expect(v.look).toBeLessThan(6);
      }
      counts.add(vs.length);
    }
    expect([...counts].sort()).toEqual([1, 2, 3]);
  });

  it('rotan: cada cambio deja de 1 a 3, distintos de antes, y con el tiempo cambia cuántos hay', () => {
    const rng = seeded(7);
    let vs = initialRoomVisitors(rng, 4, 6);
    const sizes = new Set<number>();
    for (let i = 0; i < 100; i++) {
      const next = rotateRoomVisitors(vs, rng, 4, 6);
      expect(next.length).toBeGreaterThanOrEqual(1);
      expect(next.length).toBeLessThanOrEqual(3);
      expect(new Set(next.map((v) => v.spot)).size).toBe(next.length);
      expect(key(next)).not.toBe(key(vs));
      sizes.add(next.length);
      vs = next;
    }
    expect([...sizes].sort()).toEqual([1, 2, 3]);
  });

  it('con un solo sitio, siempre uno (cambia de aspecto); sin sitios, nadie', () => {
    const rng = seeded(3);
    const one = initialRoomVisitors(rng, 1, 6);
    expect(one).toHaveLength(1);
    const next = rotateRoomVisitors(one, rng, 1, 6);
    expect(next).toHaveLength(1);
    expect(next[0]!.look).not.toBe(one[0]!.look);
    expect(initialRoomVisitors(rng, 0, 6)).toEqual([]);
  });

  it('cambian cada poco (ni a cada momento ni nunca)', () => {
    expect(VISITOR_ROTATE_MS.min).toBeGreaterThanOrEqual(5000);
    expect(VISITOR_ROTATE_MS.max).toBeLessThanOrEqual(30000);
    expect(VISITOR_ROTATE_MS.min).toBeLessThan(VISITOR_ROTATE_MS.max);
  });
});

describe('delfines del cristal', () => {
  it('tantos como se tienen, como mucho 4 y al menos 1', () => {
    expect(GLASS_DOLPHINS_MAX).toBe(4);
    expect(glassDolphins(0)).toBe(1);
    expect(glassDolphins(1)).toBe(1);
    expect(glassDolphins(3)).toBe(3);
    expect(glassDolphins(4)).toBe(4);
    expect(glassDolphins(9)).toBe(4);
  });
});
