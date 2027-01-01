import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PenLife } from '../../src/core/animal3d';
import { freeSpot, penSpace } from '../../src/core/flock';
import { tappedBody } from '../../src/core/interaction';
import { Climber, climbsIn, pickClimb, TOO_LONG_MS, type Climb, type Pose } from '../../src/core/perch';
import { readEnclosures, readProps, readWater, type TiledMap } from '../../src/core/tiledmap';
import { SPECIES_3D } from '../../src/data/looks3d';
import { PERCHES } from '../../src/data/perches';
import { PENS, type PenId } from '../../src/data/pens';

const load = (name: string): TiledMap => JSON.parse(readFileSync(`public/assets/maps/${name}.tmj`, 'utf8')) as TiledMap;
const big = load('zoo-grande');
const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const T = 16;
function penOf(map: TiledMap, id: PenId) {
  const rect = readEnclosures(map).find((e) => e.penId === id)!;
  const props = readProps(map);
  return { rect, space: penSpace(rect, props, T, readWater(map)), climbs: climbsIn(rect, props, PERCHES[id] ?? {}) };
}
const ids = Object.keys(PERCHES) as PenId[];
const goats = penOf(big, 'cabra');
const mountain = goats.climbs.find((c) => c.piece === 'montana_cabras')!;
const trunk = goats.climbs.find((c) => c.piece === 'tronco_puente')!;
const STEP = 16;
/** Da pasos hasta que `until` lo diga o llegue al suelo; devuelve las poses y los ms. */
function run(c: Climber, others: readonly Climber[] = [], until: (p: Pose) => boolean = () => false, most = 120_000): { poses: Pose[]; ms: number; down: boolean } {
  const poses: Pose[] = [];
  for (let ms = 0; ms < most; ms += STEP) {
    const p = c.step(STEP, others);
    if (!p) return { poses, ms, down: true };
    poses.push(p);
    if (until(p)) return { poses, ms, down: false };
  }
  return { poses, ms: most, down: false };
}
const top = (rng = seeded(1)) => new Climber(mountain, mountain.ways[0]!, 3, rng);
const SUMMIT = mountain.ledges[5]!;
const atSummit = (p: Pose): boolean => !p.moving && p.x === SUMMIT.x && p.up === SUMMIT.up;

describe('las piezas a las que se suben', () => {
  it('en el zoo grande están todas; en el de hoy no hay ninguna y todo sigue igual', () => {
    const today = load('zoo');
    for (const id of ids) {
      expect(penOf(big, id).climbs.map((c) => c.piece).sort(), id).toEqual(Object.keys(PERCHES[id]!).sort());
      expect(penOf(today, id).climbs, id).toEqual([]);
    }
  });

  it.each(ids)('%s: las entradas y las bajadas caen en suelo libre, y desde el centro de algún lado se llega', (id) => {
    const { space, climbs } = penOf(big, id);
    for (const c of climbs)
      for (const w of c.ways) {
        expect(freeSpot(w.from, space, 4), `${c.piece} entrada ${w.from.x},${w.from.y}`).toBe(true);
        expect(freeSpot(w.to, space, 4), `${c.piece} bajada ${w.to.x},${w.to.y}`).toBe(true);
        const near = [-24, 0, 24].flatMap((x) => [-24, 0, 24].map((y) => ({ x: w.from.x + x, y: w.from.y + y }))).filter((p) => freeSpot(p, space, 4));
        expect(near.some((p) => pickClimb([c], p, [], space.obstacles, seeded(3)) !== null), c.piece).toBe(true);
      }
  });

  it('caben menos de los que viven allí: siempre queda alguien abajo', () => {
    for (const id of ['cabra', 'ovejas'] as const) for (const c of penOf(big, id).climbs) expect(c.atMost, c.piece).toBeLessThan(PENS[id].residents.length);
  });
});

describe('subir, descansar y bajar', () => {
  it('va de repisa en repisa hasta la cima, descansa entre 8 y 20 segundos y baja por donde subió', () => {
    const goat = top();
    const up = run(goat, [], atSummit);
    expect(up.down).toBe(false);
    expect(up.ms).toBeLessThan(4000);
    const heights = [...new Set(up.poses.filter((p) => !p.moving).map((p) => Math.round(p.up)))];
    expect(heights).toEqual([...heights].sort((a, b) => a - b));
    expect(heights).toHaveLength(4);
    const rest = run(goat, [], (p) => p.moving);
    expect(rest.ms).toBeGreaterThanOrEqual(7900);
    expect(rest.ms).toBeLessThanOrEqual(20_100);
    const back = run(goat);
    expect(back.down).toBe(true);
    expect(goat.landing).toEqual(mountain.ways[0]!.from);
  });

  it('no da tirones: de un fotograma a otro se mueve poco', () => {
    const { poses } = run(top());
    for (let i = 1; i < poses.length; i++) expect(Math.hypot(poses[i]!.x - poses[i - 1]!.x, poses[i]!.y - poses[i - 1]!.y, poses[i]!.up - poses[i - 1]!.up)).toBeLessThan(6);
  });

  it('el tronco se cruza: se baja por el otro lado', () => {
    const goat = new Climber(trunk, trunk.ways[0]!, 1, seeded(2));
    expect(run(goat).down).toBe(true);
    expect(goat.landing).toEqual(trunk.ways[0]!.to);
  });

  it('si está a mitad de un gesto, espera a acabarlo antes de moverse', () => {
    const goat = top();
    run(goat, [], atSummit);
    for (let ms = 0; ms < 21_000; ms += STEP) expect(goat.step(STEP, [], true)!.moving).toBe(false);
    expect(goat.step(STEP, [])!.moving).toBe(true);
  });
});

describe('casos', () => {
  it('lo llaman desde la cima: está abajo en menos de 2 segundos, donde dijo que bajaría', () => {
    const goat = top();
    run(goat, [], atSummit);
    goat.leave(true);
    const at = goat.landing;
    const { ms, down } = run(goat);
    expect([down, ms < 2000]).toEqual([true, true]);
    expect(goat.landing).toEqual(at);
  });

  it('lo llaman en cualquier momento, también a mitad de un salto: baja siempre, y en poco más de 2 segundos', () => {
    for (const c of ids.flatMap((id) => penOf(big, id).climbs))
      for (const way of c.ways)
        for (let wait = 0; wait < 12_000; wait += 370) {
          const one = new Climber(c, way, way.steps.length - 1, seeded(5));
          one.step(STEP, []);
          if (run(one, [], () => false, wait).down) continue;
          one.leave(true);
          const at = one.landing;
          const { ms, down } = run(one);
          expect([down, ms < 2400], `${c.piece} a los ${wait}`).toEqual([true, true]);
          expect(one.landing).toEqual(at);
        }
  });

  it('dos no quieren la misma repisa: el sitio se reserva al decidir', () => {
    const goat = top();
    goat.step(STEP, []);
    for (let seed = 1; seed < 60; seed++) {
      const pick = pickClimb([mountain], { x: mountain.ways[0]!.from.x, y: mountain.ways[0]!.from.y + 10 }, [goat], [], seeded(seed));
      expect(pick?.way.steps[pick.goal]!.ledge).not.toBe(5);
    }
  });

  it('llena, o con uno cruzando el tronco, no sube nadie más', () => {
    const three = [0, 1, 2].map(() => top());
    expect(pickClimb([mountain], mountain.ways[0]!.from, three, [], seeded(1))).toBeNull();
    expect(pickClimb([trunk], trunk.ways[0]!.from, [new Climber(trunk, trunk.ways[1]!, 1, seeded(1))], [], seeded(1))).toBeNull();
  });

  it('el que sube y encuentra la repisa ocupada se queda en la de antes; el que baja hace que le dejen paso', () => {
    const low = new Climber(mountain, mountain.ways[0]!, 1, seeded(1));
    run(low, [], (p) => !p.moving && p.up === mountain.ledges[1]!.up);
    const late = top(seeded(9));
    run(late, [low], () => false, 1500);
    expect(late.holds()).toEqual([0]);

    const high = top(seeded(4));
    run(high, [], atSummit);
    high.leave();
    const below = new Climber(mountain, mountain.ways[0]!, 1, () => 0.99);
    run(below, [], (p) => !p.moving && p.up === mountain.ledges[1]!.up);
    let done = [false, false];
    for (let ms = 0; ms < 8000; ms += STEP) {
      if (!done[0]) done = [high.step(STEP, done[1] ? [] : [below]) === null, done[1]!];
      if (!done[1]) done = [done[0]!, below.step(STEP, done[0] ? [] : [high]) === null];
    }
    expect(done).toEqual([true, true]);
  });

  it('si le quitan el sitio antes de despegar, sigue en el suelo por donde iba a entrar', () => {
    const first = new Climber(mountain, mountain.ways[0]!, 0, seeded(1));
    run(first, [], (p) => !p.moving);
    const second = top();
    expect(second.step(STEP, [first])).toBeNull();
    expect(second.landing).toEqual(mountain.ways[0]!.from);
  });
});

it.each(ids)('una hora en la jaula de %s: nadie pasa de 45 segundos arriba, nadie comparte repisa y todos vuelven al suelo', (id) => {
  const { space, climbs } = penOf(big, id);
  const rng = seeded(77);
  const n = PENS[id].residents.length + (PENS[id].companion ? 1 : 0);
  const herd = Array.from({ length: n }, () => ({ up: null as Climber | null, ms: 0, wait: rng() * 9000, times: 0 }));
  const visited = new Set<string>();
  let shared = 0;
  let longest = 0;
  for (let t = 0; t < 3_600_000; t += 100)
    for (const one of herd) {
      const up = herd.flatMap((h) => h.up ?? []);
      if (one.up) {
        one.ms += 100;
        longest = Math.max(longest, one.ms);
        const mates = up.filter((c) => c !== one.up && c.climb === one.up!.climb);
        for (const ledge of one.up.holds()) {
          visited.add(`${one.up.climb.piece} ${ledge}`);
          if (one.ms < TOO_LONG_MS && mates.some((m) => m.holds().includes(ledge))) shared++;
        }
        if (one.up.step(100, mates) !== null) continue;
        expect(freeSpot(one.up.landing, space, 4)).toBe(true);
        Object.assign(one, { up: null, ms: 0, wait: 3000 + rng() * 9000, times: one.times + 1 });
      } else if ((one.wait -= 100) <= 0) {
        const way = climbs.flatMap((c) => c.ways)[Math.floor(rng() * climbs.flatMap((c) => c.ways).length)]!;
        const pick = pickClimb(climbs, way.from, up, space.obstacles, rng);
        one.wait = 3000;
        if (pick) one.up = new Climber(pick.climb, pick.way, pick.goal, rng);
      }
    }
  expect(shared).toBe(0);
  expect(longest).toBeLessThan(TOO_LONG_MS + 5000);
  expect(Math.min(...herd.map((h) => h.times))).toBeGreaterThan(20);
  expect(visited.size).toBe(climbs.reduce((sum: number, c: Climb) => sum + c.ledges.length, 0));
}, 60_000);

describe('lo que se ve', () => {
  it('la cabra salta con su brinco y arriba no hace topetazos ni brincos en el sitio; al bajar vuelve a los suyos', () => {
    const life = new PenLife(SPECIES_3D.cabra!, 'cabra-chispa', seeded(8));
    life.leap = 0.5;
    expect(life.update(16, true, 'left', false).name).toBe('brinco2');
    life.leap = null;
    life.perched = true;
    const seen = new Set<string>();
    for (let t = 0; t < 600_000; t += 40) seen.add(life.update(40, false, 'left', false).name.replace(/\d+$/, ''));
    for (const no of ['topetazo', 'brinco', 'bala', 'propio', 'estornuda']) expect(seen.has(no), no).toBe(false);
    for (const yes of ['quieto', 'rumia', 'rasca', 'bosteza']) expect(seen.has(yes), yes).toBe(true);
    life.perched = false;
    for (let t = 0; t < 600_000; t += 40) seen.add(life.update(40, false, 'left', false).name.replace(/\d+$/, ''));
    expect(seen.has('topetazo')).toBe(true);
  });

  it('la oveja salta con su brinco y arriba ni pasta, ni bala, ni se sacude', () => {
    const life = new PenLife(SPECIES_3D.oveja!, 'oveja-bolita', seeded(8));
    life.leap = 0.5;
    expect(life.update(16, true, 'left', false).name).toBe('brinca2');
    life.leap = null;
    life.perched = true;
    const seen = new Set<string>();
    for (let t = 0; t < 600_000; t += 40) seen.add(life.update(40, false, 'left', false).name.replace(/\d+$/, ''));
    expect([...seen].sort()).toEqual(['bosteza', 'guino', 'parpadeo', 'pie-lado', 'quieto', 'rumia'].filter((n) => seen.has(n)));
    for (const yes of ['quieto', 'rumia', 'bosteza', 'guino']) expect(seen.has(yes), yes).toBe(true);
  });

  it('el dedo acierta donde se la ve, no en el suelo de debajo', () => {
    const goat = { x: 100, y: 200, radius: 7, tall: 20, up: 50 };
    expect(tappedBody([goat], { x: 100, y: 140 }, 8)).toBe(goat);
    expect(tappedBody([goat], { x: 100, y: 196 }, 8)).toBeNull();
    expect(tappedBody([{ ...goat, up: 0 }], { x: 100, y: 196 }, 8)).not.toBeNull();
  });
});
