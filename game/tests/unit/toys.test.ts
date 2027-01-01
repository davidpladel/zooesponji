import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { penSpace } from '../../src/core/flock';
import { readEnclosures, readGates, readProps, readWater, type TiledMap } from '../../src/core/tiledmap';
import { Ball, BALL_RADIUS, BALL_ROLL, planPush, Swing, SWING_ROPE } from '../../src/core/toys';

const big = JSON.parse(readFileSync('public/assets/maps/zoo-grande.tmj', 'utf8')) as TiledMap;
const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const T = 16;
const rect = readEnclosures(big).find((e) => e.penId === 'panda')!;
const props = readProps(big);
const space = penSpace(rect, props, T, readWater(big));
const inPen = (prop: string) => props.filter((p) => p.prop === prop && p.x > rect.x && p.x < rect.x + rect.width && p.y > rect.y && p.y < rect.y + rect.height);
const { tile } = readGates(big).find((g) => g.penId === 'panda')!;
const gate = [{ x: tile.x * T - T, y: tile.y * T, width: T * 4, height: T * 3 }];
const open = { inner: { x: 0, y: 0, width: 300, height: 200 }, obstacles: [] };
const mid = { x: 150, y: 100 };

describe('la pelota de bambú', () => {
  it('está en la jaula de los pandas del zoo grande, con su columpio, uno de cada', () => {
    expect(inPen('pelota_bambu')).toHaveLength(1);
    expect(inPen('columpio_panda')).toHaveLength(1);
  });

  it('empujada, rueda un trecho corto, gira hacia ese lado y se para', () => {
    for (const side of [1, -1]) {
      const ball = new Ball(mid);
      expect([ball.rolling, ball.turn]).toEqual([false, 0]);
      ball.push({ x: side, y: 0 });
      const xs: number[] = [];
      const turns: number[] = [];
      for (let ms = 0; ball.rolling && ms < 5000; ms += 16) {
        ball.step(16);
        xs.push(side * (ball.pos.x - mid.x));
        turns.push(ball.turn);
      }
      expect(xs.every((x, i) => i === 0 || x >= xs[i - 1]!)).toBe(true);
      expect(xs.at(-1)).toBeCloseTo(BALL_ROLL);
      expect(turns.find((t) => t !== 0)).toBe(side === 1 ? 1 : 7);
      expect(xs.length * 16).toBeLessThan(1000);
    }
  });

  it('quieta no se mueve, y `reset` la lleva a su sitio aunque vaya rodando', () => {
    const ball = new Ball(mid);
    ball.step(5000);
    expect(ball.pos).toEqual(mid);
    ball.push({ x: 1, y: 0 });
    ball.step(300);
    ball.reset();
    expect([ball.pos, ball.rolling]).toEqual([mid, false]);
  });

  it('la empuja desde el lado en el que está, hacia el otro', () => {
    for (const x of [100, 200]) {
      const push = planPush(mid, { x, y: 100 }, open, [], 6, seeded(2))!;
      expect(Math.sign(push.dir.x)).toBe(x < 150 ? 1 : -1);
      expect(Math.sign(push.stand.x - 150)).toBe(x < 150 ? -1 : 1);
    }
  });

  it('si por ahí no cabe, por el otro lado; en un rincón sin salida, nada', () => {
    const right = { x: 285, y: 100 };
    expect(planPush(right, { x: 200, y: 100 }, open, [], 6, seeded(2))).toBeNull();
    // Desde la izquierda pero con sitio para ponerse a la derecha: la devuelve hacia dentro.
    const near = { x: 272, y: 100 };
    expect(planPush(near, { x: 200, y: 60 }, open, [], 6, seeded(2))!.dir.x).toBeLessThan(0);
  });

  it('una hora de empujones en la jaula de verdad: nunca en el agua, la puerta, una pieza ni la valla, ni escondida detrás', () => {
    const rng = seeded(11);
    const ball = new Ball({ x: inPen('pelota_bambu')[0]!.x, y: inPen('pelota_bambu')[0]!.y });
    let pushes = 0;
    let stuck = 0;
    const wrong: string[] = [];
    for (let i = 0; i < 600; i++) {
      const from = { x: ball.pos.x + (rng() < 0.5 ? -50 : 50), y: ball.pos.y + rng() * 40 - 20 };
      const push = planPush(ball.pos, from, space, gate, 8, rng);
      if (!push) {
        stuck++;
        ball.reset();
        continue;
      }
      pushes++;
      ball.push(push.dir);
      while (ball.rolling) {
        ball.step(50);
        const { x, y } = ball.pos;
        const hit = [...space.obstacles, ...gate].some((o) => x > o.x - BALL_RADIUS + 0.01 && x < o.x + o.width + BALL_RADIUS - 0.01 && y > o.y - BALL_RADIUS + 0.01 && y < o.y + o.height + BALL_RADIUS - 0.01);
        const inside = x > space.inner.x && x < space.inner.x + space.inner.width && y > space.inner.y && y < space.inner.y + space.inner.height;
        if (hit || !inside) wrong.push(`${x},${y}`);
      }
    }
    expect(wrong).toEqual([]);
    expect(pushes).toBeGreaterThan(200);
    expect(stuck).toBeLessThan(pushes);
  });
});

describe('el columpio', () => {
  const leans = (swing: Swing, ms: number, ridden: boolean, still = false): number[] =>
    Array.from({ length: Math.round(ms / 16) }, () => (swing.step(16, ridden, still), swing.lean));

  it('vacío está quieto; con alguien coge vuelo a los dos lados, y al bajarse se para solo', () => {
    const swing = new Swing();
    expect(leans(swing, 3000, false).every((l) => l === 0)).toBe(true);
    const ridden = leans(swing, 8000, true);
    expect(Math.max(...ridden)).toBeGreaterThan(0.12);
    expect(Math.min(...ridden)).toBeLessThan(-0.12);
    expect(Math.abs(ridden[5]!)).toBeLessThan(0.02);
    leans(swing, 2000, false);
    expect(swing.lean).toBe(0);
  });

  it('con «reducir movimiento», quieto aunque haya alguien', () => {
    expect(leans(new Swing(), 5000, true, true).every((l) => l === 0)).toBe(true);
  });

  it('quien va sentado se mueve con el asiento, sin salirse de los postes', () => {
    const swing = new Swing();
    let far = 0;
    for (let i = 0; i < 600; i++) {
      swing.step(16, true);
      const at = swing.carry(11, SWING_ROPE);
      expect(Math.sign(at.x)).toBe(Math.sign(swing.lean));
      far = Math.max(far, Math.abs(at.x));
    }
    expect(far).toBeGreaterThan(2);
    expect(far).toBeLessThan(5);
  });
});
