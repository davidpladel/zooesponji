import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { rectContains } from '../../src/core/interaction';
import { gapBetween, penSpace, ROAM_SPEED, type Roamer } from '../../src/core/flock';
import { followSpot, isAfloat, isAshore, isSpot, landing, padInFront, poolOf, slidesTo, stepSwimmer, type SwimStyle } from '../../src/core/swim';
import { readEnclosures, readProps, readWater, type TiledMap } from '../../src/core/tiledmap';
import { SPECIES_3D } from '../../src/data/looks3d';

const map = JSON.parse(readFileSync(fileURLToPath(new URL('../../public/assets/maps/zoo.tmj', import.meta.url)), 'utf8')) as TiledMap;
const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const far = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.hypot(a.x - b.x, a.y - b.y);
const enclosure = (id: string) => readEnclosures(map).find((e) => e.penId === id)!;
const waters = readWater(map);
const pool = poolOf(enclosure('estanque'), readProps(map), 16, waters)!;
const space = penSpace(enclosure('estanque'), readProps(map), 16, waters);
const at = (x: number, y: number, more: Partial<Roamer> = {}): Roamer => ({ pos: { x, y }, target: null, rest: 0, radius: 7, ...more });
const MIDDLE = { x: 1616, y: 528 };

describe('el estanque de los patos', () => {
  it('es el agua del mapa; sin agua en el recinto, no hay estanque', () => {
    expect(pool.water).toEqual({ x: 1568, y: 480, width: 96, height: 96 });
    expect(poolOf(enclosure('cabra'), readProps(map), 16, waters)).toBeNull();
  });

  it('el agua deja de ser obstáculo solo ahí: el recinto que usan los demás (y la cuidadora) la sigue teniendo', () => {
    expect(pool.open.obstacles.some((r) => rectContains(r, MIDDLE))).toBe(false);
    expect(space.obstacles.some((r) => rectContains(r, MIDDLE))).toBe(true);
  });

  it('nada con todo el cuerpo dentro; en la orilla de tierra ni nada ni se para', () => {
    expect(isAfloat(pool, MIDDLE)).toBe(true);
    expect(isAshore(pool, MIDDLE)).toBe(false);
    const bank = { x: 1572, y: 528 };
    expect([isAfloat(pool, bank), isAshore(pool, bank), isSpot(pool, bank)]).toEqual([false, false, false]);
    const grass = { x: 1700, y: 528 };
    expect([isAfloat(pool, grass), isAshore(pool, grass), isSpot(pool, grass)]).toEqual([false, true, true]);
  });

  it('un nenúfar tapa al pato que pasa por detrás, no al que pasa por delante ni al que está lejos', () => {
    expect(pool.pads).toHaveLength(3);
    const pad = pool.pads[0]!;
    expect(padInFront(pool, { x: pad.x, y: pad.y - 20 })).toBe(true);
    expect(padInFront(pool, { x: pad.x, y: pad.y })).toBe(false);
    expect(padInFront(pool, { x: pad.x - 22, y: pad.y - 20 })).toBe(false);
  });
});

describe('nadar a su aire', () => {
  const STYLE: SwimStyle = { share: 0.8 };
  /** Cinco patos sueltos `ms`: dónde ha estado cada uno. */
  function free(ms: number, seed: number, styles: SwimStyle[] = Array<SwimStyle>(5).fill(STYLE)) {
    const rng = seeded(seed);
    let ducks = [at(1690, 500), at(1720, 560), at(1740, 600), at(1600, 610), at(1650, 620)];
    const seen = ducks.map(() => ({ wet: 0, crossings: 0, fast: 0, bank: 0 }));
    let closest = Number.POSITIVE_INFINITY;
    let outside = 0;
    for (let t = 0; t < ms; t += 33) {
      ducks = ducks.map((duck, i) => {
        const next = stepSwimmer(duck, ducks.filter((_, j) => j !== i), pool, 33, rng, styles[i]!);
        const was = isAfloat(pool, duck.pos);
        const is = isAfloat(pool, next.pos);
        const s = seen[i]!;
        if (is) s.wet += 33;
        if (is !== was) s.crossings++;
        if (is && was) s.fast = Math.max(s.fast, (far(duck.pos, next.pos) * 1000) / 33);
        if (next.target === null && next.rest > 100 && !isSpot(pool, next.pos)) s.bank++;
        if (!rectContains(pool.open.inner, next.pos)) outside++;
        return next;
      });
      for (let i = 0; i < 5; i++) for (let j = 0; j < i; j++) closest = Math.min(closest, far(ducks[i]!.pos, ducks[j]!.pos) - gapBetween(ducks[i]!, ducks[j]!));
    }
    return { seen, closest, outside };
  }

  it.each([3, 11, 42])('pasan más rato en el agua que en tierra, entran y salen, y nunca se salen ni se pisan (semilla %i)', (seed) => {
    const { seen, closest, outside } = free(600_000, seed);
    for (const s of seen) {
      expect(s.crossings).toBeGreaterThan(2);
      expect(s.bank).toBe(0);
    }
    expect(seen.reduce((sum, s) => sum + s.wet, 0) / (5 * 600_000)).toBeGreaterThan(0.55);
    expect(closest).toBeGreaterThan(-1);
    expect(outside).toBe(0);
  });

  it('al cruzar la orilla cambia de andar a nadar una sola vez: no parpadea', () => {
    for (const [from, to] of [[{ x: 1700, y: 528 }, MIDDLE], [MIDDLE, { x: 1700, y: 540 }], [{ x: 1600, y: 600 }, { x: 1640, y: 520 }]] as const) {
      let duck: Roamer = { ...at(from.x, from.y), target: { ...to } };
      let changes = 0;
      for (let i = 0; i < 2000 && duck.target; i++) {
        const next = stepSwimmer(duck, [], pool, 16, seeded(1), STYLE);
        if (isAfloat(pool, next.pos) !== isAfloat(pool, duck.pos)) changes++;
        duck = next;
      }
      expect(changes).toBe(1);
      expect(duck.pos).toEqual(to);
    }
  });

  it('Remo nada más rápido que nadie; andando, como todos', () => {
    const swims = SPECIES_3D.pato!.swims!;
    const speeds = PATOS.map((look) => swims.speed[look] ?? 1);
    expect(Math.max(...speeds)).toBe(swims.speed['pato-remo']);
    expect(speeds.filter((s) => s === swims.speed['pato-remo'])).toHaveLength(1);
    const step = (from: { x: number; y: number }, speed: number): number => far(from, stepSwimmer({ ...at(from.x, from.y), target: { x: from.x + 30, y: from.y } }, [], pool, 1000, seeded(1), { share: 0.8, speed }).pos);
    expect(step(MIDDLE, swims.speed['pato-remo']!)).toBeCloseTo(ROAM_SPEED * swims.speed['pato-remo']!);
    expect(step({ x: 1700, y: 528 }, swims.speed['pato-remo']!)).toBeCloseTo(ROAM_SPEED);
  });
});

const PATOS = ['pato', 'pato-charco', 'pato-pluma', 'pato-remo', 'pato-pio'];

describe('Pío detrás de Cuac', () => {
  it('es un dato: solo Pío, y solo a Cuac', () => {
    expect(SPECIES_3D.pato!.swims!.follows).toEqual({ 'pato-pio': 'pato' });
  });

  it.each([5, 23, 77])('lo sigue dentro y fuera del agua, sin empujarlo (semilla %i)', (seed) => {
    const rng = seeded(seed);
    let cuac = at(1700, 520);
    let pio = at(1740, 620);
    let near = 0;
    let steps = 0;
    let closest = Number.POSITIVE_INFINITY;
    let wetTogether = 0;
    let dryTogether = 0;
    for (let t = 0; t < 600_000; t += 33) {
      cuac = stepSwimmer(cuac, [pio], pool, 33, rng, { share: 0.6 });
      pio = stepSwimmer(pio, [cuac], pool, 33, rng, { share: 0.8, leader: cuac.pos, speed: 1.4, walk: 1.4 });
      const d = far(cuac.pos, pio.pos);
      closest = Math.min(closest, d);
      if (t < 20_000) continue;
      steps++;
      if (d < 45) near++;
      if (isAfloat(pool, cuac.pos) && isAfloat(pool, pio.pos)) wetTogether++;
      if (isAshore(pool, cuac.pos) && isAshore(pool, pio.pos)) dryTogether++;
    }
    expect(near / steps).toBeGreaterThan(0.95);
    expect(closest).toBeGreaterThan(13);
    expect(wetTogether).toBeGreaterThan(0);
    expect(dryTogether).toBeGreaterThan(0);
  });

  it('con otro pato parado en medio, lo rodea', () => {
    const cuac = { x: 1740, y: 540 };
    const parked = at(1716, 540);
    let pio = at(1690, 540);
    const rng = seeded(9);
    for (let t = 0; t < 30_000; t += 33) pio = stepSwimmer(pio, [parked, at(cuac.x, cuac.y)], pool, 33, rng, { share: 0.8, leader: cuac });
    expect(far(pio.pos, cuac)).toBeLessThan(31);
  });

  it('nunca se queda parado en el borde de tierra, esté donde esté Cuac', () => {
    const rng = seeded(4);
    const { inner } = pool.open;
    let none = 0;
    for (let i = 0; i < 2000; i++) {
      const leader = { x: inner.x + 8 + rng() * (inner.width - 16), y: inner.y + 8 + rng() * (inner.height - 16) };
      const from = { x: inner.x + 8 + rng() * (inner.width - 16), y: inner.y + 8 + rng() * (inner.height - 16) };
      const spot = followSpot(pool, from, leader);
      if (!spot) {
        none++;
        continue;
      }
      expect(isSpot(pool, spot)).toBe(true);
      expect(far(spot, leader)).toBeGreaterThanOrEqual(14);
    }
    expect(none).toBe(0);
  });
});

describe('salir a la orilla cuando va la cuidadora', () => {
  it('desde cualquier sitio del agua: siempre hay orilla, en seco, dentro del recinto y donde ella pisa', () => {
    for (let x = pool.water.x; x <= pool.water.x + 96; x += 4) {
      for (let y = pool.water.y; y <= pool.water.y + 96; y += 4) {
        const to = landing(pool, { x, y });
        expect(isAshore(pool, to)).toBe(true);
        expect(space.obstacles.some((r) => rectContains(r, to))).toBe(false);
        expect(rectContains(space.inner, to)).toBe(true);
        // La casilla en la que cae se pisa: la cuidadora puede llegar a su lado.
        const tile = { x: Math.floor(to.x / 16) * 16 + 8, y: Math.floor(to.y / 16) * 16 + 8 };
        expect(rectContains(space.inner, tile) && !space.obstacles.some((r) => rectContains(r, tile))).toBe(true);
        expect(far(to, { x, y })).toBeLessThan(80);
      }
    }
  });

  it('no sale encima de otro si hay sitio al lado; si no lo hay, sale igual', () => {
    const first = landing(pool, MIDDLE);
    expect(far(first, landing(pool, MIDDLE, [first]))).toBeGreaterThanOrEqual(14);
    const all = Array.from({ length: 40 }, (_, i) => Array.from({ length: 40 }, (_, j) => ({ x: 1552 + i * 6, y: 464 + j * 5 }))).flat();
    expect(isAshore(pool, landing(pool, MIDDLE, all))).toBe(true);
  });
});

describe('la charca de los pingüinos', () => {
  const props = readProps(map);
  const ice = poolOf(enclosure('pinguinos'), props, 16, waters)!;
  const FALL = { x: 280, y: 530 };
  const swims = SPECIES_3D.pinguino!.swims!;
  const LOOKS = ['pinguino', 'pinguino-copito', 'pinguino-frac', 'pinguino-tobogan', 'pinguino-hielo'];

  it('es la charca, no la catarata de hielo, que sigue sin poderse pisar', () => {
    expect(ice.water).toEqual({ x: 256, y: 576, width: 48, height: 48 });
    expect(ice.open.obstacles.some((r) => rectContains(r, FALL))).toBe(true);
    expect(isAfloat(ice, { x: 280, y: 599 })).toBe(true);
  });

  it.each([3, 11, 42])('nadan por turnos: nunca más de dos dentro, todos entran, y nadie sube por la catarata (semilla %i)', (seed) => {
    const rng = seeded(seed);
    let birds = [at(110, 510), at(150, 600), at(190, 520), at(200, 620), at(230, 560)];
    const wet = birds.map(() => 0);
    let most = 0;
    let climbed = 0;
    for (let t = 0; t < 900_000; t += 33) {
      birds = birds.map((bird, i) =>
        stepSwimmer(bird, birds.filter((_, j) => j !== i), ice, 33, rng, { share: swims.share, atMost: swims.atMost, speed: swims.speed[LOOKS[i]!], extraRest: 3000 }),
      );
      const inside = birds.filter((b) => !isAshore(ice, b.pos));
      most = Math.max(most, inside.length);
      birds.forEach((b, i) => {
        if (isAfloat(ice, b.pos)) wet[i]!++;
        if (rectContains({ x: 256, y: 496, width: 48, height: 79 }, b.pos)) climbed++;
      });
    }
    expect(most).toBe(2);
    expect(climbed).toBe(0);
    for (const frames of wet) expect(frames).toBeGreaterThan(0);
  });

  it('desde cualquier sitio de la charca hay orilla para salir cuando va la cuidadora', () => {
    const walk = penSpace(enclosure('pinguinos'), props, 16, waters);
    for (let x = 256; x <= 304; x += 4) {
      for (let y = 576; y <= 624; y += 4) {
        const to = landing(ice, { x, y });
        expect(isAshore(ice, to)).toBe(true);
        expect(rectContains(walk.inner, to) && !walk.obstacles.some((r) => rectContains(r, to))).toBe(true);
      }
    }
  });

  it('resbalan de barriga solo si van lejos y por la nieve; Tobogán, la mitad de las veces', () => {
    const { usual, share, far: away } = SPECIES_3D.pinguino!.slides!;
    const often = (part: number, from: { x: number; y: number }, to: { x: number; y: number }): number => {
      const rng = seeded(8);
      return Array.from({ length: 2000 }, () => slidesTo(ice, from, to, { share: part, far: away }, rng)).filter(Boolean).length / 2000;
    };
    const [a, b] = [{ x: 110, y: 620 }, { x: 230, y: 620 }];
    expect(often(share['pinguino-tobogan']!, a, b)).toBeCloseTo(0.5, 1);
    expect(often(usual, a, b)).toBeCloseTo(1 / 6, 1);
    expect(often(1, a, { x: 140, y: 620 })).toBe(0);
    expect(often(1, b, { x: 280, y: 600 })).toBe(0);
    expect(often(1, { x: 230, y: 600 }, { x: 312, y: 600 })).toBe(0);
  });
});
