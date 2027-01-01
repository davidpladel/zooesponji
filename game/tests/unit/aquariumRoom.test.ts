import { describe, expect, it } from 'vitest';
import {
  GLASS_DOLPHINS_MAX,
  ROOM_VISITORS_MAX,
  ROOM_VISITORS_MIN,
  VISITOR_ROTATE_MS,
  glassDolphins,
  initialRoomVisitors,
  roomArrived,
  roomChange,
  roomLeft,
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

  it('con un solo sitio, siempre uno; sin sitios, nadie', () => {
    const rng = seeded(3);
    expect(initialRoomVisitors(rng, 1, 6)).toHaveLength(1);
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

// Segunda prueba de David (2026-12-20): entran por la puerta, pasean hasta el cristal, miran y salen; siempre 1 al menos.
describe('visitantes de la sala: entran, miran y salen', () => {
  it('los del principio ya están mirando, cada uno con su número', () => {
    const vs = initialRoomVisitors(seeded(5), 4, 6);
    expect(vs.every((v) => v.phase === 'mira')).toBe(true);
    expect(new Set(vs.map((v) => v.id)).size).toBe(vs.length);
  });

  it('nunca menos de 1 dentro (sin contar los que se van) ni más de 3 en la sala; cada uno entra, mira y sale', () => {
    const rng = seeded(11);
    let vs: RoomVisitor[] = initialRoomVisitors(rng, 4, 6);
    let nextId = 100;
    const trail = new Map<number, string[]>();
    const note = (list: RoomVisitor[]) => list.forEach((v) => { const t = trail.get(v.id) ?? []; if (t[t.length - 1] !== v.phase) t.push(v.phase); trail.set(v.id, t); });
    note(vs);
    const sizes = new Set<number>();
    for (let i = 0; i < 400; i++) {
      const r = rng();
      if (r < 0.4) vs = roomChange(vs, rng, 4, 6, nextId++);
      else if (r < 0.7) { const e = vs.find((v) => v.phase === 'entra'); if (e) vs = roomArrived(vs, e.id); }
      else { const l = vs.find((v) => v.phase === 'sale'); if (l) vs = roomLeft(vs, l.id); }
      note(vs);
      expect(vs.filter((v) => v.phase !== 'sale').length).toBeGreaterThanOrEqual(ROOM_VISITORS_MIN);
      expect(vs.length).toBeLessThanOrEqual(ROOM_VISITORS_MAX);
      expect(new Set(vs.map((v) => v.spot)).size).toBe(vs.length);
      sizes.add(vs.filter((v) => v.phase !== 'sale').length);
    }
    expect([...sizes].sort()).toEqual([1, 2, 3]);
    for (const [id, phases] of trail) {
      const order = id >= 100 ? ['entra', 'mira', 'sale'] : ['mira', 'sale'];
      expect(order.slice(0, phases.length)).toEqual(phases);
    }
  });

  it('cuando uno sale, puede entrar otro; con uno solo mirando, no se va', () => {
    const one: RoomVisitor[] = [{ id: 1, spot: 0, look: 0, phase: 'mira' }];
    for (let seed = 1; seed < 50; seed++) expect(roomChange(one, seeded(seed), 4, 6, 2).some((v) => v.id === 1 && v.phase === 'sale')).toBe(false);
    const full: RoomVisitor[] = [
      { id: 1, spot: 0, look: 0, phase: 'mira' },
      { id: 2, spot: 1, look: 1, phase: 'mira' },
      { id: 3, spot: 2, look: 2, phase: 'sale' },
    ];
    const after = roomChange(roomLeft(full, 3), () => 0.99, 4, 6, 4);
    expect(after.length).toBeLessThanOrEqual(3);
  });

  it('no hay dos iguales a la vez, mientras haya de sobra; con un solo aspecto, se repite', () => {
    for (let seed = 0; seed < 60; seed++) {
      let x = seed / 60;
      const rng = () => (x = (x * 9301 + 0.2113) % 1);
      let people = initialRoomVisitors(rng, 4, 6);
      for (let i = 0; i < 12; i++) {
        expect(new Set(people.map((v) => v.look)).size).toBe(people.length);
        people = roomChange(people, rng, 4, 6, 100 + i).filter((v) => v.phase !== 'sale');
      }
    }
    expect(initialRoomVisitors(() => 0.99, 4, 1).every((v) => v.look === 0)).toBe(true);
  });
});
