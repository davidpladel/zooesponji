import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { benchDoorstep, Benches, benchOf, seatDepth, type Bench } from '../../src/core/benches';
import { Crowd, hides, lookouts, quietTiles, type CrowdNow, type ParkMap, type Petting } from '../../src/core/crowd3d';
import { fenceOrder, HandDraw, KEEP_OFF, Party, SIDE_PX, type Member, type PartyNow } from '../../src/core/group';
import { rectContains } from '../../src/core/interaction';
import { tileCenter, worldToTile, type Vec } from '../../src/core/movement';
import { readParkMap } from '../../src/core/parkMap';
import { penSpace } from '../../src/core/flock';
import { withPenInteriors } from '../../src/core/penGrid';
import { createGrid, findPath, isWalkable, type WalkGrid } from '../../src/core/pathfinding';
import { readEnclosures, readProps, readWater, type TiledMap } from '../../src/core/tiledmap';
import { HAND_APART, PARTIES, partiesFor, VISITORS_MAX, type PartyCard } from '../../src/data/visitors3d';

const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const T = 16;
const RATIO = 0.68;
const MS = 32;
const dist = (a: Vec, b: Vec): number => Math.hypot(a.x - b.x, a.y - b.y);
const cardOf = (who: string): PartyCard => PARTIES.find((p) => p.rows.flat().some((c) => c.who === who))!;
const KIDS = 'duo3-nino';
const COUPLES = ['duo-mujer', 'duo2-rizos', 'mayores-ella', KIDS];
const TEAM = 'grupo-nina';
const at = (x: number, y: number): Vec => tileCenter({ x, y }, T);

/** Un camino de `ancho` casillas en forma de L: a la derecha por arriba y luego hacia abajo. */
const elbow = (width: number): WalkGrid => createGrid(40, 40, (x, y) => (y >= 2 && y < 2 + width && x >= 1 && x < 30 + width) || (x >= 30 && x < 30 + width && y >= 2 && y < 38));
const nowOf = (grid: WalkGrid, rest: Partial<PartyNow> = {}): PartyNow => ({ grid, tile: T, ratio: RATIO, doors: [], keeper: null, seen: () => true, calm: false, handsReady: false, ...rest });
const routeOf = (grid: WalkGrid, from: Vec, to: Vec): Vec[] => findPath(grid, worldToTile(from, T), worldToTile(to, T))!.map((t) => tileCenter(t, T));
const onPath = (grid: WalkGrid, m: Member): boolean => { const t = worldToTile(m.pos, T); return isWalkable(grid, t.x, t.y); };
/** Cada niño, con un adulto de los suyos cerca; los dos que van sin adultos, cerca el uno del otro. */
const kidsSafe = (p: Party): boolean => p.members.every((m) => m.card.child) ? p.members.some((m) => m.riding) || dist(p.members[0]!.pos, p.members.at(-1)!.pos) <= 48 : p.members.filter((m) => m.card.child && !m.riding).every((k) => p.members.some((a) => !a.card.child && dist(a.pos, k.pos) <= 48));

describe('andar juntos', () => {
  it.each(COUPLES)('%s: al lado en los dos tramos, nunca por el césped ni uno encima del otro', (who) => {
    for (const width of [1, 2]) {
      const grid = elbow(width);
      const p = new Party(cardOf(who), at(3, 2), seeded(4));
      p.go(routeOf(grid, at(3, 2), at(30, 36)), { kind: 'paseo' });
      let beside = 0, all = 0;
      for (let i = 0; i < 3000 && !p.idle; i++) {
        p.update(MS, nowOf(grid));
        const [a, b] = p.members;
        if (p.goal === null) continue;
        all++;
        for (const m of p.members) expect(onPath(grid, m)).toBe(true);
        if (i > 40) expect(dist(a!.pos, b!.pos)).toBeGreaterThan(4);
        expect(dist(a!.pos, b!.pos)).toBeLessThan(40);
        if (Math.abs(dist(a!.pos, b!.pos) - SIDE_PX) < 1) beside++;
      }
      expect(p.goal).toBeNull();
      expect(beside / all).toBeGreaterThan(0.85);
    }
  });

  it.each(['mayores-ella', KIDS])('%s: de lado, quien es más bajo va por abajo de la pantalla', (who) => {
    const grid = elbow(2);
    const p = new Party(cardOf(who), at(3, 2), seeded(4));
    p.go(routeOf(grid, at(3, 2), at(25, 2)), { kind: 'paseo' });
    for (let i = 0; i < 200; i++) p.update(MS, nowOf(grid));
    expect(p.members[0]!.pos.y).toBeGreaterThan(p.members[1]!.pos.y + 10);
  });

  it('por una puerta, en fila de uno, y otra vez al lado', () => {
    const grid = elbow(2);
    const door = at(16, 2);
    const p = new Party(cardOf('duo-mujer'), at(3, 2), seeded(4));
    p.go(routeOf(grid, at(3, 2), at(28, 2)), { kind: 'paseo' });
    const gaps: { x: number; dy: number }[] = [];
    for (let i = 0; i < 1200 && p.goal; i++) {
      p.update(MS, nowOf(grid, { doors: [door] }));
      gaps.push({ x: p.at.x, dy: Math.abs(p.members[0]!.pos.y - p.members[1]!.pos.y) });
    }
    expect(gaps.find((g) => g.x > door.x - 80)!.dy).toBeGreaterThan(12);
    expect(gaps.find((g) => g.x > door.x)!.dy).toBeLessThan(4);
    expect(gaps.find((g) => g.x > door.x + 90)!.dy).toBeGreaterThan(12);
  });

  it('si la cuidadora viene de frente, fila de uno; si va por delante en el mismo sentido, no', () => {
    const grid = elbow(2);
    const start = (): Party => { const p = new Party(cardOf(TEAM), at(3, 2), seeded(4)); p.go(routeOf(grid, at(3, 2), at(28, 2)), { kind: 'paseo' }); for (let i = 0; i < 200; i++) p.update(MS, nowOf(grid)); return p; };
    for (const [step, file] of [[-1, true], [1, false]] as const) {
      const p = start();
      p.update(MS, nowOf(grid, { keeper: { at: { x: p.at.x + 30, y: p.at.y }, step: { x: step, y: 0 } } }));
      expect(p.inFile).toBe(file);
    }
  });

  it('quien guía espera a quien se retrasa', () => {
    const grid = elbow(2);
    for (const who of ['duo-mujer', TEAM]) {
      const p = new Party(cardOf(who), at(10, 2), seeded(4));
      p.go(routeOf(grid, at(10, 2), at(28, 2)), { kind: 'paseo' });
      for (let i = 0; i < 100; i++) p.update(MS, nowOf(grid));
      const late = p.members.at(-1)!;
      late.pos = { x: late.pos.x - 70, y: late.pos.y };
      const before = p.at.x;
      p.update(MS, nowOf(grid));
      expect(p.at.x).toBe(before);
      for (let i = 0; i < 200; i++) p.update(MS, nowOf(grid));
      expect(p.at.x).toBeGreaterThan(before + 20);
    }
  });

  it('se paran y salen a la vez', () => {
    const grid = elbow(2);
    const p = new Party(cardOf('duo2-rizos'), at(3, 2), seeded(4));
    p.go(routeOf(grid, at(3, 2), at(12, 2)), { kind: 'paseo' });
    for (let i = 0; i < 2000 && !p.idle; i++) p.update(MS, nowOf(grid));
    expect(p.idle).toBe(true);
    expect(p.members.some((m) => m.walking)).toBe(false);
    p.go(routeOf(grid, p.at, at(24, 2)), { kind: 'paseo' });
    p.update(MS, nowOf(grid));
    p.update(MS, nowOf(grid));
    expect(p.members.every((m) => m.walking)).toBe(true);
  });

  it('el grupo de cuatro va dos y dos con los niños delante; subiendo un tramo largo, los adultos', () => {
    const grid = createGrid(40, 40, (x, y) => x >= 10 && x < 12 && y >= 1 && y < 39);
    const go = (from: Vec, to: Vec, steps: number): Party => { const p = new Party(cardOf(TEAM), from, seeded(4)); p.go(routeOf(grid, from, to), { kind: 'paseo' }); for (let i = 0; i < steps; i++) p.update(MS, nowOf(grid)); return p; };
    const lead = (p: Party, way: 1 | -1): boolean => { const y = (kid: boolean) => p.members.filter((m) => (m.card.child ?? false) === kid).reduce((s, m) => s + m.pos.y, 0) / 2; return (y(true) - y(false)) * way > 8; };
    expect(lead(go(at(10, 3), at(10, 35), 300), 1)).toBe(true);
    // Hacia arriba, los niños quedan por debajo (delante para quien mira).
    expect(lead(go(at(10, 36), at(10, 4), 400), 1)).toBe(true);
    // Un tramo corto: no se cruzan, los niños siguen delante.
    expect(lead(go(at(10, 36), at(10, 31), 50), -1)).toBe(true);
  });

  it('sin camino hasta los suyos, a los 10 s aparece a su lado si no se ve; si se ve, espera', () => {
    const grid = createGrid(40, 6, (x, y) => y === 2 && x !== 20);
    for (const seen of [true, false]) {
      const p = new Party(cardOf('duo-mujer'), at(5, 2), seeded(4));
      p.rest(1e9);
      p.members[1]!.pos = at(30, 2);
      for (let t = 0; t < 9000; t += MS) p.update(MS, nowOf(grid, { seen: () => seen }));
      expect(p.members[1]!.pos).toEqual(at(30, 2));
      for (let t = 0; t < 2000; t += MS) p.update(MS, nowOf(grid, { seen: () => seen }));
      expect(dist(p.members[1]!.pos, p.at) < 30).toBe(!seen);
    }
  });
});

describe('de la mano', () => {
  const grid = elbow(2);
  /** Pasea hasta que toque ir de la mano. */
  const stroll = (who: string, rest: Partial<PartyNow> = {}, each?: (p: Party) => Partial<PartyNow> | void): number => {
    let held = 0;
    const p = new Party(cardOf(who), at(3, 2), seeded(11));
    for (let turn = 0; turn < 12; turn++) {
      p.go(routeOf(grid, p.at, turn % 2 ? at(3, 2) : at(30, 30)), { kind: 'paseo' });
      for (let i = 0; i < 4000 && p.goal; i++) {
        p.update(MS, nowOf(grid, { handsReady: true, ...rest, ...(each?.(p) ?? {}) }));
        const holding = p.members.filter((m) => m.hand !== null);
        if (holding.length === 0) continue;
        held++;
        // Siempre los dos, con el mismo paso y la misma vista, y a la distancia de los dibujos.
        expect(holding).toHaveLength(2);
        const [a, b] = holding as [Member, Member];
        expect(a.hand).toBe(b.hand);
        expect(a.facing).toBe(b.facing);
        const [x, y] = HAND_APART[a.facing === 'left' || a.facing === 'right' ? 'lado' : a.facing === 'up' ? 'arriba' : 'abajo']!;
        expect(Math.abs(b.pos.x - a.pos.x - (a.facing === 'right' ? -x : x))).toBeLessThan(2);
        expect(Math.abs((b.pos.y - a.pos.y) * RATIO - y)).toBeLessThan(2);
        expect(a.walking && b.walking && a.pose === 'libre').toBe(true);
      }
      for (const m of p.members) expect(p.goal !== null || m.hand === null || m.walking).toBe(true);
      for (let i = 0; i < 400 && !p.idle; i++) p.update(MS, nowOf(grid, { handsReady: true, ...rest }));
      expect(p.members.every((m) => m.hand === null)).toBe(true);
    }
    return held;
  };
  it.each([...COUPLES, TEAM, 'trio-nino'])('%s: de vez en cuando, y siempre los dos', (who) => {
    expect(stroll(who)).toBeGreaterThan(60);
  });
  it('sin la hoja de los dos, en el tutorial o cruzando una puerta, no', () => {
    expect(stroll('duo-mujer', { handsReady: false })).toBe(0);
    expect(stroll('duo-mujer', { calm: true })).toBe(0);
    expect(stroll('duo-mujer', {}, (p) => ({ doors: [p.at] }))).toBe(0);
  });
  it('si uno se queda atrás se sueltan', () => {
    const p = new Party(cardOf('duo-mujer'), at(3, 2), () => 0.01);
    p.go(routeOf(grid, at(3, 2), at(28, 2)), { kind: 'paseo' });
    for (let i = 0; i < 100; i++) p.update(MS, nowOf(grid, { handsReady: true }));
    expect(p.members.every((m) => m.hand !== null)).toBe(true);
    p.members[1]!.pos = { x: p.members[1]!.pos.x - 10, y: p.members[1]!.pos.y };
    p.update(MS, nowOf(grid, { handsReady: true }));
    expect(p.members.every((m) => m.hand === null)).toBe(true);
  });
  it('uno de cada tres paseos, y nunca más de dos seguidos', () => {
    const draw = new HandDraw(seeded(7));
    const all = Array.from({ length: 900 }, () => draw.next());
    const share = all.filter(Boolean).length / all.length;
    expect(share).toBeGreaterThan(0.25);
    expect(share).toBeLessThan(0.38);
    expect(all.some((y, i) => y && all[i + 1] && all[i + 2])).toBe(false);
  });
});

const load = (name: string): TiledMap => JSON.parse(readFileSync(`public/assets/maps/${name}.tmj`, 'utf8')) as TiledMap;
/** Los bancos no están en el mapa sino en el parque dibujado: aquí, de mentira, junto a un camino. */
const benchesFor = (map: ParkMap): Bench[] => {
  const quiet = quietTiles(map).map((t) => tileCenter(t, T));
  const out: Bench[] = [];
  for (const q of quiet) {
    const spot = { p: 'banco_leon', x: q.x, y: q.y - 20 };
    const t = worldToTile(spot, T);
    if (isWalkable(map.paths, t.x, t.y) || map.blocked(spot) || out.some((b) => dist(b, spot) < 300)) continue;
    const bench = benchOf(spot)!;
    if (benchDoorstep(bench, quiet, map.blocked)) out.push(bench);
  }
  return out;
};
const world = (name: string) => {
  const tmj = load(name);
  const bare = readParkMap(tmj, RATIO, []);
  const map: ParkMap = { ...bare, benches: benchesFor(bare) };
  const props = readProps(tmj);
  const spaces = readEnclosures(tmj).filter((e) => e.penId === 'ovejas' || e.penId === 'establo').map((e) => ({ id: e.penId, space: penSpace(e, props, T, readWater(tmj)) }));
  const grid = withPenInteriors(map.paths, spaces.map((s) => s.space), T);
  const pettings: Petting[] = spaces.map(({ id, space }) => {
    const pen = map.pens.find((p) => p.id === id)!;
    const door = map.doors.find((d) => rectContains(pen.rect, d, T))!;
    const inside: Vec[] = [];
    for (let y = 0; y < grid.height; y++) for (let x = 0; x < grid.width; x++) if (isWalkable(grid, x, y) && rectContains(space.inner, at(x, y))) inside.push(at(x, y));
    inside.sort((a, b) => dist(a, door) - dist(b, door));
    return { penId: pen.id, area: pen.rect, spots: () => [inside[8]!, inside[20]!, inside.at(-1)!] };
  });
  return { map, grid, pettings };
};
const worlds = { zoo: world('zoo'), 'zoo-grande': world('zoo-grande') };
const calmNow = (rest: Partial<CrowdNow> = {}): CrowdNow => ({ keeper: null, seen: () => true, calm: false, ...rest });
const crowdIn = (name: keyof typeof worlds, seed: number, cards: readonly PartyCard[] = partiesFor(VISITORS_MAX)): Crowd => {
  const w = worlds[name];
  const c = new Crowd(w.map, cards, seeded(seed));
  c.setGrid(w.grid);
  c.setPetting(w.pettings);
  return c;
};

describe.each(['zoo', 'zoo-grande'] as const)('en el mapa %s', (name) => {
  const { map, grid, pettings } = worlds[name];

  it.each([1, 2, 3, 4])('hay sitios para mirar jaulas %i juntos: por arriba, por abajo y de lado, lejos de puertas y carteles', (n) => {
    const spots = lookouts(map, n);
    expect(new Set(spots.map((s) => s.side)).size).toBeGreaterThanOrEqual(3);
    expect(new Set(spots.map((s) => s.center.x)).size).toBeGreaterThanOrEqual(n > 2 ? 5 : 8);
    for (const s of spots) for (const p of s.row) {
      for (const o of [...map.doors, ...map.signs]) expect(dist(o, p)).toBeGreaterThanOrEqual(KEEP_OFF);
      const t = worldToTile(p, T);
      expect(isWalkable(map.paths, t.x, t.y)).toBe(true);
    }
  });

  it('cinco minutos de paseo: nadie se separa, nunca más de 3 dentro y nadie parado en una puerta', () => {
    const crowd = crowdIn(name, 21);
    const did = new Set<string>();
    let far = 0, frames = 0;
    for (let t = 0; t < 300_000; t += 50) {
      crowd.update(50, calmNow());
      for (const p of pettings) expect(crowd.members.filter((m) => rectContains(p.area, m.pos)).length).toBeLessThanOrEqual(3);
      for (const party of crowd.parties) {
        for (const m of party.members) did.add(m.pose);
        if (party.size === 1) continue;
        frames++;
        if (!kidsSafe(party)) far++;
        const inside = party.members.filter((m) => !party.isOutside(m));
        if (party.goal === null && !party.members.some((m) => m.walking)) for (const m of inside) if (party.doing !== 'acaricia') expect(map.doors.every((d) => dist(d, m.pos) > 12)).toBe(true);
      }
    }
    expect(far / frames).toBeLessThan(0.002);
    expect([...did].sort()).toEqual(expect.arrayContaining(['acaricia', 'libre', 'mira', 'sentado']));
  });

  it('nunca hay dos parejas de la mano a la vez en pantalla', () => {
    const crowd = crowdIn(name, 5, PARTIES.filter((p) => p.couple !== undefined));
    let held = 0;
    for (let t = 0; t < 200_000; t += 50) {
      crowd.update(50, calmNow());
      const holding = crowd.parties.filter((p) => p.members.some((m) => m.hand !== null));
      expect(holding.length).toBeLessThanOrEqual(1);
      held += holding.length;
    }
    expect(held).toBeGreaterThan(50);
  });

  it('en el tutorial solo pasean', () => {
    const crowd = crowdIn(name, 8);
    for (let t = 0; t < 60_000; t += 50) {
      crowd.update(50, calmNow({ calm: true }));
      for (const m of crowd.members) {
        expect(m.pose).toBe('libre');
        expect(m.hand).toBeNull();
      }
    }
  });

  it.each([0, 1, 2, 3])('con %i dentro de la granja: solo entran los que caben', (inside) => {
    for (const [who, size] of [['duo-mujer', 2], [KIDS, 2], ['trio-nino', 3], [TEAM, 3], ['kofi', 1]] as const) {
      const singles = PARTIES.filter((p) => p.rows.flat().length === 1 && p !== cardOf('kofi')).slice(0, inside);
      const crowd = crowdIn(name, 3, [cardOf(who), ...singles]);
      const pet = pettings[0]!;
      crowd.parties.slice(1).forEach((p) => { p.place(pet.spots()[1]!); p.rest(1e9); });
      crowd.parties[0]!.place(tileCenter(quietTiles(map).find((t) => dist(tileCenter(t, T), crowd.parties[0]!.at) > 0)!, T));
      expect(crowd.order(crowd.parties[0]!, { pet })).toBe(size + inside <= 3);
    }
  });

  it('el grupo de cuatro entra con un adulto y el otro espera fuera, junto a la valla; luego se juntan', () => {
    const crowd = crowdIn(name, 3, [cardOf(TEAM)]);
    const party = crowd.parties[0]!;
    const pet = pettings.find((p) => p.penId === 'ovejas')!;
    expect(crowd.order(party, { pet })).toBe(true);
    let most = 0;
    for (let i = 0; i < 20_000 && party.goal; i++) crowd.update(50, calmNow());
    for (let i = 0; i < 60; i++) { crowd.update(50, calmNow()); most = Math.max(most, party.members.filter((m) => rectContains(pet.area, m.pos)).length); }
    expect(most).toBe(3);
    const out = party.members.find((m) => !rectContains(pet.area, m.pos))!;
    expect(out.card.child ?? false).toBe(false);
    expect(map.doors.every((d) => dist(d, out.pos) >= KEEP_OFF - 1)).toBe(true);
    for (let i = 0; i < 20_000 && party.doing === 'acaricia'; i++) crowd.update(50, calmNow());
    for (let i = 0; i < 1200; i++) crowd.update(50, calmNow());
    expect(Math.max(...party.members.map((m) => dist(m.pos, party.at)))).toBeLessThan(60);
  });
});

describe('ante una jaula', () => {
  const { map } = worlds.zoo;
  it.each(['up', 'down', 'left', 'right'] as const)('con la jaula hacia %s, una fila a lo largo de la valla, los niños en medio y todos mirándola', (side) => {
    const crowd = crowdIn('zoo', 3, [cardOf(TEAM)]);
    const party = crowd.parties[0]!;
    const spot = lookouts(map, 4).find((s) => s.side === side);
    if (!spot) return expect(['left', 'right']).toContain(side);
    party.place(spot.at);
    party.go([spot.at], { kind: 'jaula', spot });
    for (let i = 0; i < 170; i++) crowd.update(MS, calmNow());
    const line = [...party.members].sort((a, b) => a.pos.x + a.pos.y - b.pos.x - b.pos.y);
    expect(line.map((m) => m.card.child ?? false)).toEqual([false, true, true, false]);
    expect(new Set(party.members.map((m) => Math.round(side === 'up' || side === 'down' ? m.pos.y : m.pos.x))).size).toBe(1);
    for (const m of party.members) expect(m).toMatchObject({ facing: side, pose: 'mira', walking: false });
  });
  it('no se ponen delante de un animal pegado a la valla de detrás', () => {
    const spot = lookouts(map, 4).find((s) => s.side === 'up')!;
    expect(hides(spot, [{ x: spot.at.x, y: spot.at.y - 30 }])).toBe(true);
    expect(hides(spot, [{ x: spot.at.x, y: spot.at.y - 90 }])).toBe(false);
    expect(hides({ ...spot, side: 'down' }, [{ x: spot.at.x, y: spot.at.y - 30 }])).toBe(false);
  });
  it('los niños, en medio también en la familia; la pareja, tal cual', () => {
    const line = (who: string) => fenceOrder(cardOf(who).rows.flat().map((card) => ({ card }))).map((p) => p.card.child ?? false);
    expect(line('trio-nino')).toEqual([false, true, false]);
    expect(line('duo-mujer')).toEqual([false, false]);
    expect(line(KIDS)).toEqual([true, true]);
  });
});

describe('montar', () => {
  const inPen = (who: string) => {
    const crowd = crowdIn('zoo', 3, [cardOf(who)]);
    const party = crowd.parties[0]!;
    const pet = worlds.zoo.pettings.find((p) => p.penId === 'establo')!;
    party.place(pet.spots()[1]!);
    party.rest(1e9);
    for (let i = 0; i < 40; i++) crowd.update(MS, calmNow());
    return { crowd, party, pet };
  };
  it.each(['iker', 'wen'])('%s no sube nunca', (who) => {
    const { crowd, party } = inPen(who);
    expect(crowd.rider(party.members[0]!.pos, 30)).toBeNull();
  });
  it.each([['duo-mujer', 0], ['duo-mujer', 1], [KIDS, 0], [KIDS, 1]] as const)('%s: sube la persona %i y la otra espera mirándola; no se van hasta que baja, y luego se juntan', (who, i) => {
    const { crowd, party } = inPen(who);
    const rider = party.members[i]!;
    const other = party.members[1 - i]!;
    expect(party.canRide(rider)).toBe(true);
    party.mount(rider);
    const was = { ...other.pos };
    for (let k = 0; k < 600; k++) crowd.update(MS, calmNow());
    expect(other).toMatchObject({ pos: was, walking: false, pose: 'espera' });
    expect(party.idle).toBe(false);
    party.dismount(rider, { x: rider.pos.x + 20, y: rider.pos.y });
    expect(party.canRide(rider)).toBe(false);
    for (let k = 0; k < 400; k++) crowd.update(MS, calmNow());
    expect(dist(rider.pos, other.pos)).toBeLessThan(40);
  });
  it.each(['duo-mujer', KIDS])('%s: pueden montar los dos a la vez; el grupo, de uno en uno', (who) => {
    const pair = inPen(who).party;
    pair.mount(pair.members[0]!);
    expect(pair.canRide(pair.members[1]!)).toBe(true);
    pair.mount(pair.members[1]!);
    pair.dismount(pair.members[0]!, pair.at);
    pair.rest(0);
    expect(pair.idle).toBe(false);
    const team = inPen(TEAM).party;
    team.mount(team.members[0]!);
    expect(team.members.some((m) => team.canRide(m))).toBe(false);
    team.dismount(team.members[0]!, team.at);
    expect(team.canRide(team.members[1]!)).toBe(true);
    expect(team.canRide(team.members[0]!)).toBe(false);
  });
});

describe('bancos', () => {
  it('mira y asientos salen de la pieza del parque', () => {
    expect(benchOf({ p: 'banco_leon', x: 100, y: 100 })).toMatchObject({ faces: 'down', seats: [{ x: 92 }, { x: 108 }] });
    expect(benchOf({ p: 'banco_leon-espalda', x: 100, y: 100 })!.faces).toBe('up');
    expect(benchOf({ p: 'banco_leon-perfil', x: 100, y: 100 })).toMatchObject({ faces: 'right', seats: [{ y: 108 }, { y: 92 }] });
    expect(benchOf({ p: 'banco_leon-perfil', x: 100, y: 100, f: 1 })!.faces).toBe('left');
    expect(benchOf({ p: 'columpio_banco', x: 100, y: 100 })).toBeNull();
  });
  it('de espaldas, el respaldo por delante; si no, la persona, y la de más abajo tapa a la otra', () => {
    for (const p of ['banco_a', 'banco_a-espalda', 'banco_a-perfil']) {
      const bench = benchOf({ p, x: 50, y: 60 })!;
      const orders = bench.seats.map((s) => s.y + seatDepth(bench, s));
      for (const o of orders) expect(o < bench.y).toBe(bench.faces === 'up');
      const [a, b] = bench.seats;
      if (a.y !== b.y) expect(Math.sign(orders[0]! - orders[1]!)).toBe(Math.sign(a.y - b.y));
    }
  });
  const three = [1, 2, 3, 4].map((i) => benchOf({ p: 'banco_x', x: i * 500, y: 50 })!);
  it('un sitio, una persona; las parejas solo en uno vacío; y como mucho la mitad con gente', () => {
    const b = new Benches(three);
    const [one, two, pair] = [{}, {}, {}];
    expect(b.take(three[0]!, one, 1)).toHaveLength(1);
    expect(b.take(three[0]!, pair, 2)).toBeNull();
    const second = b.take(three[0]!, two, 1)!;
    expect(second).toHaveLength(1);
    expect(b.free(three[0]!, 1)).toBe(false);
    expect(b.take(three[1]!, pair, 2)).toHaveLength(2);
    expect(b.free(three[2]!, 1)).toBe(false);
    b.leave(one);
    b.leave(two);
    expect(b.free(three[2]!, 1)).toBe(true);
  });
  it('lejos del camino, o con algo en medio, no se usa', () => {
    const bench = benchOf({ p: 'banco_x', x: 100, y: 100 })!;
    expect(benchDoorstep(bench, [{ x: 100, y: 120 }, { x: 100, y: 128 }], () => false)).toEqual({ x: 100, y: 120 });
    expect(benchDoorstep(bench, [{ x: 100, y: 140 }], () => false)).toBeNull();
    expect(benchDoorstep(bench, [{ x: 100, y: 120 }], (p) => p.y > 104 && p.y < 112)).toBeNull();
  });
  const sit = (who: string, blocked = false) => {
    const crowd = crowdIn('zoo', 3, [cardOf(who)]);
    const party = crowd.parties[0]!;
    const { bench } = (crowd as unknown as { doorsteps: { bench: Bench; at: Vec }[] }).doorsteps[0]!;
    expect(crowd.order(party, { bench })).toBe(true);
    if (blocked) (crowd as unknown as { map: ParkMap }).map.blocked = () => true;
    for (let i = 0; i < 40_000 && party.goal; i++) crowd.update(50, calmNow());
    for (let i = 0; i < 60; i++) crowd.update(50, calmNow());
    return { crowd, party, bench };
  };
  it.each(['mayores-ella', KIDS])('%s: se sientan mirando al camino y se levantan a la vez', (who) => {
    const { crowd, party, bench } = sit(who);
    for (const m of party.members) expect(m).toMatchObject({ pose: 'sentado', facing: bench.faces, bench });
    let together = true;
    for (let i = 0; i < 400 && party.members.some((m) => m.pose === 'sentado'); i++) {
      crowd.update(50, calmNow());
      together &&= new Set(party.members.map((m) => m.pose === 'sentado')).size === 1;
    }
    expect(together).toBe(true);
    expect(party.members.some((m) => m.pose === 'sentado')).toBe(false);
    for (let i = 0; i < 200; i++) crowd.update(50, calmNow());
    expect(party.members.every((m) => onPath(worlds.zoo.grid, m))).toBe(true);
  });
  it('en el grupo se sientan los niños, y los adultos se quedan de pie a los lados', () => {
    const { party } = sit(TEAM);
    for (const m of party.members) expect(m.pose).toBe(m.card.child ? 'sentado' : 'espera');
    const xs = [...party.members].sort((a, b) => a.pos.x - b.pos.x).map((m) => m.card.child ?? false);
    expect(xs).toEqual([false, true, true, false]);
  });
  it('en la familia, el niño y un adulto', () => {
    expect(sit('trio-nino').party.members.map((m) => m.pose).sort()).toEqual(['espera', 'sentado', 'sentado']);
  });
  it('la silla de ruedas se para al lado, mirando igual, y no quita sitio', () => {
    const { crowd, party, bench } = sit('iker');
    expect(party.members[0]).toMatchObject({ pose: 'espera', facing: bench.faces, bench: null });
    expect((crowd as unknown as { benches: Benches }).benches.free(bench, 2)).toBe(true);
  });
});
