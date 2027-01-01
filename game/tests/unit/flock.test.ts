import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { rectContains } from '../../src/core/interaction';
import { MIN_GAP, pickWanderTarget } from '../../src/core/obstacles';
import { behindTarget, BODY_RADIUS, fleeTarget, followTarget, gapBetween, herdTarget, isBehind, keepsNear, penSpace, spreadPositions, stepRoamer, waterEdge, type Roamer } from '../../src/core/flock';
import { ANIMALS } from '../../src/data/animals';
import { SPECIES_3D } from '../../src/data/looks3d';
import { readEnclosures, readProps, readWater, type TiledMap } from '../../src/core/tiledmap';

const url = new URL('../../public/assets/maps/zoo.tmj', import.meta.url);
const map = JSON.parse(readFileSync(fileURLToPath(url), 'utf8')) as TiledMap;

function seeded(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 9301 + 49297) % 233280) / 233280;
}

const distance = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

describe('pickWanderTarget con otros animales', () => {
  it('descarta destinos pegados a los puntos ocupados', () => {
    const area = { x: 0, y: 0, width: 100, height: 100 };
    const rng = seeded(3);
    const occupied = [{ x: 50, y: 50 }];
    for (let i = 0; i < 40; i++) {
      const p = pickWanderTarget(area, { x: 10, y: 10 }, [], rng, 8, 12, occupied);
      if (p) expect(distance(p, occupied[0]!)).toBeGreaterThanOrEqual(MIN_GAP);
    }
  });
});

describe('cinco cabras en su recinto', () => {
  const enclosure = readEnclosures(map).find((e) => e.penId === 'cabra')!;
  const space = penSpace(enclosure, readProps(map), 16);

  it('las posiciones iniciales no se solapan ni caen en obstáculos', () => {
    const points = spreadPositions(space, 5, seeded(7));
    expect(points).toHaveLength(5);
    for (const [i, p] of points.entries()) {
      expect(space.obstacles.some((r) => rectContains(r, p))).toBe(false);
      for (const q of points.slice(i + 1)) expect(distance(p, q)).toBeGreaterThanOrEqual(MIN_GAP);
    }
  });

  it('tras muchos pasos, ningún par está a menos de MIN_GAP y ninguna pisa un obstáculo', () => {
    const rng = seeded(11);
    let herd: Roamer[] = spreadPositions(space, 5, rng).map((pos) => ({ pos, target: null, rest: 0 }));
    let moved = 0;
    // Los fallos se apuntan y se comprueban al final: 45 000 `expect` dentro del bucle eran casi todo
    // el tiempo de la prueba y, con la máquina cargada, la pasaban del tope de 5 s.
    const failures: string[] = [];
    for (let step = 0; step < 3000; step++) {
      herd = herd.map((_r, i) => {
        const next = stepRoamer(herd[i]!, herd.filter((_o, j) => j !== i), space, 50, rng);
        if (next.pos.x !== herd[i]!.pos.x || next.pos.y !== herd[i]!.pos.y) moved++;
        herd[i] = next;
        return next;
      });
      for (const [i, r] of herd.entries()) {
        if (space.obstacles.some((o) => rectContains(o, r.pos))) failures.push(`paso ${step}: la cabra ${i} pisa un obstáculo`);
        for (let j = i + 1; j < herd.length; j++) {
          const d = distance(r.pos, herd[j]!.pos);
          if (!(d >= MIN_GAP - 1e-9)) failures.push(`paso ${step}: las cabras ${i} y ${j} están a ${d}`);
        }
      }
    }
    expect(failures.slice(0, 5)).toEqual([]);
    expect(moved).toBeGreaterThan(500);
  });
});

describe('animales grandes', () => {
  const space = { inner: { x: 0, y: 0, width: 200, height: 120 }, obstacles: [] };

  it('la separación entre dos animales es la suma de sus radios; sin radio, la de siempre', () => {
    expect(gapBetween({}, {})).toBe(MIN_GAP);
    expect(gapBetween({ radius: 18 }, { radius: 18 })).toBe(36);
    expect(gapBetween({ radius: 18 }, {})).toBe(18 + BODY_RADIUS);
  });

  it('dos elefantes que van uno hacia el otro se paran antes de pisarse', () => {
    const rng = seeded(5);
    let a: Roamer = { pos: { x: 40, y: 60 }, target: { x: 160, y: 60 }, rest: 0, radius: 18 };
    let b: Roamer = { pos: { x: 160, y: 60 }, target: { x: 40, y: 60 }, rest: 0, radius: 18 };
    for (let step = 0; step < 400; step++) {
      a = stepRoamer(a, [b], space, 50, rng);
      b = stepRoamer(b, [a], space, 50, rng);
      expect(distance(a.pos, b.pos)).toBeGreaterThanOrEqual(36 - 1e-9);
    }
  });

  it('un animal grande no elige destinos pegados a la valla', () => {
    const rng = seeded(9);
    let r: Roamer = { pos: { x: 100, y: 60 }, target: null, rest: 0, radius: 18 };
    for (let step = 0; step < 2000; step++) {
      r = stepRoamer(r, [], space, 50, rng);
      if (!r.target) continue;
      expect(r.target.x).toBeGreaterThanOrEqual(18);
      expect(r.target.x).toBeLessThanOrEqual(200 - 18);
      expect(r.target.y).toBeGreaterThanOrEqual(18);
      expect(r.target.y).toBeLessThanOrEqual(120 - 18);
    }
  });

  it('spreadPositions separa más si se le pide', () => {
    const points = spreadPositions(space, 2, seeded(3), 18, 54);
    expect(points).toHaveLength(2);
    expect(distance(points[0]!, points[1]!)).toBeGreaterThanOrEqual(36);
  });
});

describe('ovejas de la granja de contacto', () => {
  const space = { inner: { x: 0, y: 0, width: 160, height: 120 }, obstacles: [{ x: 100, y: 40, width: 20, height: 20 }] };

  it('se aparta en dirección contraria a quien pasa', () => {
    expect(fleeTarget({ x: 60, y: 60 }, { x: 50, y: 60 }, space)).toEqual({ x: 80, y: 60 });
  });

  it('no se sale del recinto para apartarse (los animales no cruzan la valla ni la puerta)', () => {
    expect(fleeTarget({ x: 12, y: 60 }, { x: 22, y: 60 }, space)).toBeNull();
    expect(fleeTarget({ x: 80, y: 110 }, { x: 80, y: 100 }, space)).toBeNull();
  });

  it('no se aparta hacia una roca', () => {
    expect(fleeTarget({ x: 90, y: 50 }, { x: 80, y: 50 }, space)).toBeNull();
  });

  it('se acerca a alguien quedándose a un paso', () => {
    expect(followTarget({ x: 20, y: 80 }, { x: 80, y: 80 }, space, 20)).toEqual({ x: 60, y: 80 });
  });

  it('si ya está al lado, no se mueve', () => {
    expect(followTarget({ x: 70, y: 80 }, { x: 80, y: 80 }, space, 20)).toBeNull();
  });

  it('no atraviesa una roca para acercarse', () => {
    expect(followTarget({ x: 80, y: 50 }, { x: 150, y: 50 }, space, 20)).toBeNull();
  });

  it('penSpace cuenta el agua del interior como obstáculo', () => {
    const s = penSpace({ x: 0, y: 0, width: 160, height: 160 }, [], 16, [{ kind: 'agua', x: 32, y: 32, width: 32, height: 32 }]);
    expect(s.obstacles).toContainEqual({ x: 32, y: 32, width: 32, height: 32 });
  });

  it('penSpace no cuenta el agua de fuera del recinto', () => {
    const s = penSpace({ x: 0, y: 0, width: 160, height: 160 }, [], 16, [{ kind: 'agua', x: 400, y: 32, width: 32, height: 32 }]);
    expect(s.obstacles).toEqual([]);
  });
});

describe('beber en la orilla', () => {
  const pond = { kind: 'agua' as const, x: 100, y: 40, width: 48, height: 60 };
  const spaceWith = (...more: { x: number; y: number; width: number; height: number }[]) => ({ inner: { x: 0, y: 0, width: 200, height: 140 }, obstacles: [{ x: pond.x, y: pond.y, width: pond.width, height: pond.height }, ...more] });

  it('desde la izquierda, la orilla izquierda, mirando a la derecha (hacia el agua); desde la derecha, al revés', () => {
    const left = waterEdge(spaceWith(), [pond], { x: 40, y: 70 })!;
    expect(left.side).toBe('right');
    expect(left.at.x).toBeLessThan(pond.x);
    expect(pond.x - left.at.x).toBeLessThan(20);
    const right = waterEdge(spaceWith(), [pond], { x: 180, y: 70 })!;
    expect(right.side).toBe('left');
    expect(right.at.x).toBeGreaterThan(pond.x + pond.width);
  });

  it('tan cerca que el hocico (17 px por delante) pasa el borde de tierra (8 px, pintado dentro de la charca) y toca el agua', () => {
    for (const x of [40, 180]) {
      const { at, side } = waterEdge(spaceWith(), [pond], { x, y: 70 })!;
      const gap = side === 'right' ? pond.x - at.x : at.x - (pond.x + pond.width);
      expect(gap).toBeGreaterThan(0);
      expect(17 - gap).toBeGreaterThan(8);
    }
  });

  it('la más cercana: a la altura a la que está, si hay orilla', () => {
    expect(Math.abs(waterEdge(spaceWith(), [pond], { x: 60, y: 60 })!.at.y - 60)).toBeLessThanOrEqual(8);
    expect(waterEdge(spaceWith(), [pond], { x: 60, y: 90 })!.at.y).toBeGreaterThan(waterEdge(spaceWith(), [pond], { x: 60, y: 50 })!.at.y);
  });

  it('sin agua, con el agua fuera de la jaula o sin paso, no hay orilla', () => {
    expect(waterEdge(spaceWith(), [], { x: 40, y: 70 })).toBeNull();
    expect(waterEdge(spaceWith(), [{ ...pond, x: 500 }], { x: 40, y: 70 })).toBeNull();
    expect(waterEdge(spaceWith({ x: 60, y: 0, width: 10, height: 140 }), [pond], { x: 40, y: 70 })).toBeNull();
  });

  it('un adorno pegado al agua no deja beber ahí: ni encima de él ni por encima de él', () => {
    const bush = { x: 80, y: 40, width: 18, height: 40 };
    const { at } = waterEdge(spaceWith(bush), [pond], { x: 40, y: 60 })!;
    expect(at.y).toBeGreaterThan(bush.y + bush.height);
  });

  it('no va al sitio donde ya está otra', () => {
    const first = waterEdge(spaceWith(), [pond], { x: 40, y: 70 })!;
    const second = waterEdge(spaceWith(), [pond], { x: 40, y: 70 }, [first.at])!;
    expect(distance(first.at, second.at)).toBeGreaterThanOrEqual(24);
  });

  it('en la jaula de las panteras de verdad: nunca en el agua, en un adorno ni fuera; y se llega a las dos orillas', () => {
    const enclosure = readEnclosures(map).find((e) => e.penId === 'pantera')!;
    const waters = readWater(map);
    const space = penSpace(enclosure, readProps(map), 16, waters);
    const sides = new Set<string>();
    let without = 0;
    const rng = seeded(4);
    for (let i = 0; i < 400; i++) {
      const [from] = spreadPositions(space, 1, rng);
      const edge = waterEdge(space, waters, from!);
      if (!edge) {
        without++;
        continue;
      }
      sides.add(edge.side);
      expect(space.obstacles.some((r) => rectContains(r, edge.at))).toBe(false);
      expect(edge.at.x).toBeGreaterThanOrEqual(space.inner.x + 8);
      expect(edge.at.x).toBeLessThanOrEqual(space.inner.x + space.inner.width - 8);
      expect(edge.at.y).toBeGreaterThanOrEqual(space.inner.y + 8);
      expect(edge.at.y).toBeLessThanOrEqual(space.inner.y + space.inner.height - 8);
    }
    expect(sides).toEqual(new Set(['left', 'right']));
    expect(without).toBeLessThan(200);
  });

  it('en la jaula de los pandas de verdad: siempre en seco, y con sitio para que el hocico toque el agua', () => {
    const { reach, snout } = SPECIES_3D.panda!.drinks!;
    const enclosure = readEnclosures(map).find((e) => e.penId === 'panda')!;
    const waters = readWater(map);
    const space = penSpace(enclosure, readProps(map), 16, waters);
    // El hocico pasa los 8 px de tierra pintados dentro de la charca.
    expect(snout - reach).toBeGreaterThan(8);
    const rng = seeded(4);
    let without = 0;
    for (let i = 0; i < 400; i++) {
      const [from] = spreadPositions(space, 1, rng);
      const edge = waterEdge(space, waters, from!, [], reach);
      if (!edge) {
        without++;
        continue;
      }
      expect(space.obstacles.some((r) => rectContains(r, edge.at))).toBe(false);
      expect(edge.at.x).toBeGreaterThanOrEqual(space.inner.x + 8);
      expect(edge.at.x).toBeLessThanOrEqual(space.inner.x + space.inner.width - 8);
    }
    expect(without).toBeLessThan(200);
  });

  it('en la sabana de verdad, con los otros siete dentro: la jirafa casi siempre tiene sitio, en seco, y el hocico toca el agua', () => {
    const { reach, snout } = SPECIES_3D.jirafa!.drinks!;
    expect(snout - reach).toBeGreaterThan(8);
    const enclosure = readEnclosures(map).find((e) => e.penId === 'sabana')!;
    const waters = readWater(map);
    const space = penSpace(enclosure, readProps(map), 16, waters);
    const rng = seeded(4);
    const sides = { left: 0, right: 0, none: 0 };
    for (let i = 0; i < 400; i++) {
      const [from, ...others] = spreadPositions(space, 8, rng);
      const edge = waterEdge(space, waters, from!, others, reach);
      sides[edge?.side ?? 'none']++;
      if (!edge) continue;
      expect(space.obstacles.some((r) => rectContains(r, edge.at))).toBe(false);
      expect(edge.at.x).toBeGreaterThanOrEqual(space.inner.x + 8);
      expect(edge.at.x).toBeLessThanOrEqual(space.inner.x + space.inner.width - 8);
      for (const o of others) expect(distance(edge.at, o)).toBeGreaterThanOrEqual(24);
    }
    // Aunque la acacia pequeña tapa un trozo de la orilla izquierda, se bebe por las dos.
    expect(Math.min(sides.left, sides.right)).toBeGreaterThan(20);
    expect(sides.none).toBeLessThan(200);
  });

  it('en la sabana de verdad, con los otros siete dentro: la cebra casi siempre tiene sitio, en seco, y el hocico toca el agua', () => {
    const { reach, snout } = SPECIES_3D.cebra!.drinks!;
    expect(snout - reach).toBeGreaterThan(8);
    const enclosure = readEnclosures(map).find((e) => e.penId === 'sabana')!;
    const waters = readWater(map);
    const space = penSpace(enclosure, readProps(map), 16, waters);
    const rng = seeded(4);
    const sides = { left: 0, right: 0, none: 0 };
    for (let i = 0; i < 400; i++) {
      const [from, ...others] = spreadPositions(space, 8, rng);
      const edge = waterEdge(space, waters, from!, others, reach);
      sides[edge?.side ?? 'none']++;
      if (!edge) continue;
      expect(space.obstacles.some((r) => rectContains(r, edge.at))).toBe(false);
      expect(edge.at.x).toBeGreaterThanOrEqual(space.inner.x + 8);
      expect(edge.at.x).toBeLessThanOrEqual(space.inner.x + space.inner.width - 8);
      for (const o of others) expect(distance(edge.at, o)).toBeGreaterThanOrEqual(24);
    }
    // Aunque la acacia pequeña tapa un trozo de la orilla izquierda, se bebe por las dos.
    expect(Math.min(sides.left, sides.right)).toBeGreaterThan(20);
    expect(sides.none).toBeLessThan(200);
  });

  it('en la sabana de verdad, con los otros siete dentro: la gacela casi siempre tiene sitio, en seco, y el hocico toca el agua', () => {
    const { reach, snout } = SPECIES_3D.gacela!.drinks!;
    expect(snout - reach).toBeGreaterThan(8);
    const enclosure = readEnclosures(map).find((e) => e.penId === 'sabana')!;
    const waters = readWater(map);
    const space = penSpace(enclosure, readProps(map), 16, waters);
    const rng = seeded(6);
    const sides = { left: 0, right: 0, none: 0 };
    for (let i = 0; i < 400; i++) {
      const [from, ...others] = spreadPositions(space, 8, rng);
      const edge = waterEdge(space, waters, from!, others, reach);
      sides[edge?.side ?? 'none']++;
      if (!edge) continue;
      expect(space.obstacles.some((r) => rectContains(r, edge.at))).toBe(false);
      expect(edge.at.x).toBeGreaterThanOrEqual(space.inner.x + 8);
      expect(edge.at.x).toBeLessThanOrEqual(space.inner.x + space.inner.width - 8);
      for (const o of others) expect(distance(edge.at, o)).toBeGreaterThanOrEqual(24);
    }
    // Aunque la acacia pequeña tapa un trozo de la orilla izquierda, se bebe por las dos.
    expect(Math.min(sides.left, sides.right)).toBeGreaterThan(20);
    expect(sides.none).toBeLessThan(200);
  });

  it('en los dos recintos de los elefantes de verdad: con su compañero dentro beben por la izquierda, en seco, sin pisar el charco y la trompa toca el agua', () => {
    for (const [pen, id] of [['elefantes-africanos', 'elefante-africano'], ['elefantes-asiaticos', 'elefante-asiatico']] as const) {
      const { reach, snout, room } = SPECIES_3D[id]!.drinks!;
      const radius = ANIMALS[id].radius!;
      expect(snout - reach).toBeGreaterThan(8);
      // Que quepa entero a este lado de la orilla, y que nadie lo empuje.
      expect(room).toBeGreaterThan(radius);
      const enclosure = readEnclosures(map).find((e) => e.penId === pen)!;
      const waters = readWater(map);
      const space = penSpace(enclosure, readProps(map), 16, waters);
      const rng = seeded(4);
      const sides = { left: 0, right: 0, none: 0 };
      for (let i = 0; i < 400; i++) {
        const [from, ...others] = spreadPositions(space, 2, rng);
        const edge = waterEdge(space, waters, from!, others, reach);
        sides[edge?.side ?? 'none']++;
        if (!edge) continue;
        expect(space.obstacles.some((r) => rectContains(r, edge.at))).toBe(false);
        expect(edge.at.x).toBeGreaterThanOrEqual(space.inner.x + 8);
        expect(edge.at.x).toBeLessThanOrEqual(space.inner.x + space.inner.width - 8);
        for (const o of others) expect(distance(edge.at, o)).toBeGreaterThanOrEqual(24);
      }
      expect(sides.right).toBeGreaterThan(200);
      expect(sides.left).toBe(0);
    }
  });

  it('se aparta más de un grande que bebe: la gacela no va a un sitio al que no la dejaría llegar', () => {
    const enclosure = readEnclosures(map).find((e) => e.penId === 'sabana')!;
    const waters = readWater(map);
    const space = penSpace(enclosure, readProps(map), 16, waters);
    const pond = { x: 480, y: 160 };
    const from = { x: pond.x + 48 + 20, y: pond.y + 40 };
    const giraffe = { x: pond.x + 48 + 14, y: pond.y + 8 };
    const { reach } = SPECIES_3D.gacela!.drinks!;
    const beside = (id: 'jirafa' | 'cebra') => waterEdge(space, waters, from, [{ ...giraffe, gap: BODY_RADIUS + SPECIES_3D[id]!.drinks!.room }], reach);
    expect(distance(beside('cebra')!.at, giraffe)).toBeGreaterThanOrEqual(BODY_RADIUS + SPECIES_3D.cebra!.drinks!.room);
    // Con una jirafa no cabe nadie más por ese lado: espera a que acabe, en vez de ir a empujarla.
    expect(beside('jirafa')).toBeNull();
    // Sin decir cuánto, como siempre.
    expect(distance(waterEdge(space, waters, { ...from, y: pond.y + 20 }, [giraffe], reach)!.at, giraffe)).toBeGreaterThanOrEqual(24);
  });
});

describe('ir detrás de uno más alto', () => {
  const space = { inner: { x: 0, y: 0, width: 300, height: 200 }, obstacles: [{ x: 60, y: 60, width: 40, height: 40 }] };
  const lola = { pos: { x: 200, y: 120 }, target: null, rest: 1000, radius: 16 };
  const gap = gapBetween(lola, {});
  it('se pone a un lado y por detrás: sin pisarla y con más de medio cuerpo a la vista', () => {
    for (const from of [{ x: 280, y: 30 }, { x: 120, y: 180 }, { x: 200, y: 180 }]) {
      const to = behindTarget(from, lola, [], space)!;
      expect(distance(to, lola.pos)).toBeGreaterThan(gap);
      expect(to.y).toBeLessThan(lola.pos.y);
      expect(Math.abs(to.x - lola.pos.x)).toBeGreaterThan(lola.radius);
      expect(isBehind(to, lola.pos)).toBe(true);
    }
  });
  it('si anda, va a donde ella va; lejos o por delante, todavía no está con ella', () => {
    const to = behindTarget({ x: 280, y: 100 }, { ...lola, target: { x: 250, y: 150 } }, [], space)!;
    expect(distance(to, { x: 250, y: 150 })).toBeLessThan(30);
    expect(isBehind({ x: 280, y: 100 }, lola.pos)).toBe(false);
    expect(isBehind({ x: 210, y: 145 }, lola.pos)).toBe(false);
    // Ni debajo de ella: Lola le ha pasado por encima y se tiene que apartar.
    expect(isBehind({ x: 208, y: 112 }, lola.pos)).toBe(false);
  });
  it('sin sitio, da un rodeo hacia ella, pero no se va a la otra punta', () => {
    const from = { x: 120, y: 120 };
    expect(keepsNear(from, { x: 150, y: 60 }, lola.pos)).toBe(true);
    expect(keepsNear(from, { x: 110, y: 150 }, lola.pos)).toBe(true);
    expect(keepsNear(from, { x: 20, y: 120 }, lola.pos)).toBe(false);
  });
  it('busca otro lado si el suyo está cogido, y null si no cabe o no hay paso', () => {
    const free = behindTarget({ x: 280, y: 100 }, lola, [], space)!;
    const other = behindTarget({ x: 280, y: 100 }, lola, [{ pos: free, target: null, rest: 0 }], space)!;
    expect(distance(other, free)).toBeGreaterThanOrEqual(MIN_GAP);
    expect(behindTarget({ x: 10, y: 10 }, { ...lola, pos: { x: 12, y: 12 } }, [], { inner: { x: 0, y: 0, width: 24, height: 24 }, obstacles: [] })).toBeNull();
    expect(behindTarget({ x: 40, y: 80 }, { ...lola, pos: { x: 135, y: 92 } }, [], { ...space, obstacles: [{ x: 60, y: 0, width: 20, height: 200 }] })).toBeNull();
  });
});

describe('ir en rebaño', () => {
  const space = { inner: { x: 0, y: 0, width: 224, height: 144 }, obstacles: [{ x: 100, y: 60, width: 32, height: 16 }] };
  const walker: Roamer = { pos: { x: 180, y: 110 }, target: { x: 60, y: 40 }, rest: 0 };
  const idle: Roamer = { pos: { x: 200, y: 20 }, target: null, rest: 500 };

  it('va a donde va la que está andando: cerca, sin pisar a nadie ni los obstáculos', () => {
    const rng = seeded(5);
    let found = 0;
    for (let i = 0; i < 200; i++) {
      const to = herdTarget({ x: 20, y: 100 }, [idle, walker], space, rng);
      if (!to) continue;
      found++;
      expect(distance(to, walker.target!)).toBeLessThanOrEqual(36);
      for (const p of [walker.target!, walker.pos, idle.pos]) expect(distance(to, p)).toBeGreaterThanOrEqual(MIN_GAP);
      expect(space.obstacles.some((r) => rectContains(r, to))).toBe(false);
    }
    expect(found).toBeGreaterThan(150);
  });

  it('si ninguna anda, se arrima a la más cercana; sola, o si no cabe, null', () => {
    const to = herdTarget({ x: 150, y: 30 }, [idle, { ...walker, target: null }], space, seeded(5));
    expect(distance(to!, idle.pos)).toBeLessThanOrEqual(36);
    expect(herdTarget({ x: 20, y: 100 }, [], space, seeded(5))).toBeNull();
    expect(herdTarget({ x: 5, y: 5 }, [{ ...idle, pos: { x: 10, y: 10 } }], { inner: { x: 0, y: 0, width: 20, height: 20 }, obstacles: [] }, seeded(5))).toBeNull();
  });
});
