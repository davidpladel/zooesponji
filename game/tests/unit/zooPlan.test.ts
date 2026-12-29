import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { initialState, type GameState } from '../../src/core/economy';
import { readBoard, readEnclosures, readShop, readSpawn, readWater, type TiledMap } from '../../src/core/tiledmap';
import {
  PLAN_MIN_ICON,
  planCells,
  planIconSize,
  planLayout,
  planToScreen,
  planPlaceName,
  planPlaces,
  planIconCenters,
  planPlaceRect,
  planPlaceAt,
  planDestination,
  planNearestPath,
  planTileAt,
} from '../../src/core/zooPlan';
import { PEN_IDS, type PenId } from '../../src/data/pens';

const url = new URL('../../public/assets/maps/zoo.tmj', import.meta.url);
const map = JSON.parse(readFileSync(fileURLToPath(url), 'utf8')) as TiledMap;
const TILE = map.tilewidth;

const everything = (): GameState => ({
  ...initialState(),
  counts: Object.fromEntries(PEN_IDS.map((id) => [id, 1])) as Record<PenId, number>,
  clinic: true,
});

describe('mapa del zoo: colores de las casillas', () => {
  const cells = planCells(map);
  const at = (x: number, y: number) => cells[y * map.width + x];

  it('una por casilla', () => expect(cells).toHaveLength(map.width * map.height));

  it('la tienda es edificio, el agua es agua y la entrada es camino', () => {
    const shop = readShop(map)!;
    expect(at(Math.floor((shop.x + shop.width / 2) / TILE), Math.floor((shop.y + shop.height / 2) / TILE))).toBe('edificio');
    const lake = readWater(map).find((w) => w.kind === 'agua')!;
    expect(at(Math.floor((lake.x + lake.width / 2) / TILE), Math.floor((lake.y + lake.height / 2) / TILE))).toBe('agua');
    const spawn = readSpawn(map);
    expect(at(spawn.x, spawn.y)).toBe('camino');
    expect(cells).toContain('recinto');
    expect(cells).toContain('hierba');
  });
});

describe('mapa del zoo: sitios', () => {
  it('partida de inicio: los 13 recintos, la tienda, la clínica y el tablón; clínica y acuario cerrados', () => {
    const places = planPlaces(map, initialState());
    expect(places).toHaveLength(PEN_IDS.length + 3);
    expect(places.map((p) => p.place)).toEqual(expect.arrayContaining([...PEN_IDS, 'tienda', 'clinica', 'tablon']));
    const of = (id: string) => places.find((p) => p.place === id)!;
    expect(of('clinica').locked).toBe(true);
    expect(of('acuario').locked).toBe(true);
    expect(of('tienda').locked).toBe(false);
    expect(of('cabra').locked).toBe(false);
  });

  it('todo comprado: ninguno cerrado', () => {
    expect(planPlaces(map, everything()).filter((p) => p.locked)).toEqual([]);
  });

  it('cada sitio cae dentro del mapa', () => {
    for (const p of planPlaces(map, initialState())) {
      expect(p.tile.x).toBeGreaterThan(0);
      expect(p.tile.x).toBeLessThan(map.width);
      expect(p.tile.y).toBeGreaterThan(0);
      expect(p.tile.y).toBeLessThan(map.height);
    }
  });
});

describe('mapa del zoo: cabe en la pantalla', () => {
  for (const [w, h] of [[568, 320], [800, 360], [1280, 800]] as const) {
    it(`${w}×${h}: el zoo entero dentro, los iconos sin pisarse y del tamaño del dedo`, () => {
      const layout = planLayout(map.width, map.height, w, h);
      expect(layout.x).toBeGreaterThanOrEqual(0);
      expect(layout.y).toBeGreaterThanOrEqual(0);
      expect(layout.x + map.width * layout.scale).toBeLessThanOrEqual(w);
      expect(layout.y + map.height * layout.scale).toBeLessThanOrEqual(h);
      const size = planIconSize(layout.scale);
      expect(size).toBeGreaterThanOrEqual(PLAN_MIN_ICON);
      const centers = planIconCenters(planPlaces(map, initialState()).map((p) => p.tile), layout, size, w, h);
      for (const c of centers) {
        expect(c.x - size / 2).toBeGreaterThanOrEqual(0);
        expect(c.y - size / 2).toBeGreaterThanOrEqual(0);
        expect(c.x + size / 2).toBeLessThanOrEqual(w);
        expect(c.y + size / 2).toBeLessThanOrEqual(h);
      }
      for (let i = 0; i < centers.length; i++)
        for (let j = i + 1; j < centers.length; j++) {
          const a = centers[i]!;
          const b = centers[j]!;
          const overlap = Math.abs(a.x - b.x) < size && Math.abs(a.y - b.y) < size;
          expect(overlap, `iconos ${i} y ${j} se pisan`).toBe(false);
        }
    });
  }
});

describe('mapa del zoo: nombre para las estadísticas', () => {
  it('con /cerrado si no se tiene', () => {
    expect(planPlaceName('acuario', true)).toBe('acuario/cerrado');
    expect(planPlaceName('clinica', false)).toBe('clinica');
    expect(planPlaceName('tienda', false)).toBe('tienda');
    expect(planPlaceName('cerdos', true)).toBe('cerdos/cerrado');
  });
});

describe('mapa del zoo: iconos apartados', () => {
  it('los que no se pisan se quedan en el centro de su sitio', () => {
    const layout = planLayout(map.width, map.height, 1280, 800);
    const places = planPlaces(map, initialState());
    const size = planIconSize(layout.scale);
    const centers = planIconCenters(places.map((p) => p.tile), layout, size, 1280, 800);
    const leon = places.findIndex((p) => p.place === 'leon');
    expect(centers[leon]!.x).toBeCloseTo(layout.x + places[leon]!.tile.x * layout.scale, 5);
  });
  it('dos encima: se separan', () => {
    const [a, b] = planIconCenters([{ x: 10, y: 10 }, { x: 10, y: 10.2 }], { scale: 4, x: 0, y: 0 }, 36, 568, 320);
    expect(Math.abs(a!.y - b!.y) >= 36 || Math.abs(a!.x - b!.x) >= 36).toBe(true);
  });
});

describe('mapa del zoo: se toca el sitio entero, no solo el icono (revisión de David)', () => {
  const layout = planLayout(map.width, map.height, 800, 360);
  const places = planPlaces(map, initialState());
  const leon = places.find((p) => p.place === 'leon')!;
  const pen = readEnclosures(map).find((e) => e.penId === 'leon')!;

  it('planPlaceRect del león cubre su recinto entero', () => {
    const r = planPlaceRect(leon.rect, layout);
    expect(r.x).toBeCloseTo(layout.x + (pen.x / TILE) * layout.scale);
    expect(r.y).toBeCloseTo(layout.y + (pen.y / TILE) * layout.scale);
    expect(r.width).toBeCloseTo((pen.width / TILE) * layout.scale);
    expect(r.height).toBeCloseTo((pen.height / TILE) * layout.scale);
  });

  it('una esquina del recinto, lejos del icono, es del león; el césped de fuera no es de nadie', () => {
    const r = planPlaceRect(leon.rect, layout);
    const corner = { x: r.x + 1, y: r.y + r.height - 1 };
    const icon = planToScreen(layout, leon.tile);
    expect(Math.hypot(corner.x - icon.x, corner.y - icon.y)).toBeGreaterThan(planIconSize(layout.scale) / 2);
    expect(planPlaceAt(places, layout, corner)?.place).toBe('leon');
    // Una casilla de hierba no es de ningún sitio.
    const cells = planCells(map);
    const i = cells.findIndex((c) => c === 'hierba');
    const grass = planToScreen(layout, { x: (i % map.width) + 0.5, y: Math.floor(i / map.width) + 0.5 });
    expect(planPlaceAt(places, layout, grass)).toBeNull();
  });

  it('cada sitio tiene su zona: la de los recintos, su cerca; la de los edificios, su edificio', () => {
    for (const p of planPlaces(map, everything())) {
      const r = planPlaceRect(p.rect, layout);
      expect(r.width).toBeGreaterThan(0);
      expect(r.height).toBeGreaterThan(0);
      const c = planToScreen(layout, p.tile);
      expect(planPlaceAt([p], layout, c)?.place).toBe(p.place);
    }
  });
});

// Segunda prueba de David (2026-12-20): el tablón sale en el mapa y tocar un camino lleva allí.
describe('mapa del zoo: el tablón y los caminos', () => {
  it('el tablón es un sitio del mapa (abierto), en su casilla', () => {
    const board = readBoard(map)!;
    const p = planPlaces(map, initialState()).find((x) => x.place === 'tablon');
    expect(p).toBeDefined();
    expect(p!.locked).toBe(false);
    expect(Math.floor(p!.tile.x)).toBe(board.tile.x);
    expect(Math.abs(p!.tile.y - board.tile.y)).toBeLessThanOrEqual(1);
  });

  it('una casilla de camino lleva a esa casilla; el césped y el agua, a ninguna parte', () => {
    const cells = planCells(map);
    const spawn = readSpawn(map);
    expect(planDestination(cells, map.width, spawn)).toEqual({ place: 'camino', tile: spawn });
    const grass = cells.findIndex((c) => c === 'hierba');
    expect(planDestination(cells, map.width, { x: grass % map.width, y: Math.floor(grass / map.width) })).toBeNull();
    const water = cells.findIndex((c) => c === 'agua');
    expect(planDestination(cells, map.width, { x: water % map.width, y: Math.floor(water / map.width) })).toBeNull();
    expect(planDestination(cells, map.width, { x: -1, y: 3 })).toBeNull();
  });

  it('de un punto de la pantalla del mapa a su casilla', () => {
    const layout = planLayout(map.width, map.height, 800, 360);
    const at = planToScreen(layout, { x: 10.5, y: 7.5 });
    expect(planTileAt(layout, at)).toEqual({ x: 10, y: 7 });
  });
});

/** David (2026-12-29): «antes podías pinchar en un punto cualquiera, jaula o camino, y la chica iba; ahora solo se puede pinchar en jaulas». */
describe('tocar cerca de un camino, en el zoo grande', () => {
  const big = JSON.parse(readFileSync(fileURLToPath(new URL('../../public/assets/maps/zoo-grande.tmj', import.meta.url)), 'utf8')) as TiledMap;
  const cells = planCells(big);
  const W = big.width;

  it('en el camino, esa casilla; en el césped o el agua, el camino más cercano; fuera del mapa, nada', () => {
    const at = { x: 72, y: 97 };
    expect(cells[at.y * W + at.x]).toBe('camino');
    expect(planNearestPath(cells, W, { x: 72.5, y: 97.5 })).toEqual({ place: 'camino', tile: at });
    for (const kind of ['hierba', 'agua'] as const) {
      const i = cells.lastIndexOf(kind, W * 90);
      const from = { x: (i % W) + 0.5, y: Math.floor(i / W) + 0.5 };
      const to = planNearestPath(cells, W, from)!.tile;
      expect(cells[to.y * W + to.x]).toBe('camino');
      const away = Math.hypot(to.x + 0.5 - from.x, to.y + 0.5 - from.y);
      cells.forEach((c, j) => c === 'camino' && expect(Math.hypot((j % W) + 0.5 - from.x, Math.floor(j / W) + 0.5 - from.y)).toBeGreaterThanOrEqual(away));
    }
    for (const out of [{ x: -1, y: 5 }, { x: 5, y: -1 }, { x: W, y: 5 }, { x: 5, y: big.height }]) expect(planNearestPath(cells, W, out)).toBeNull();
  });
});
