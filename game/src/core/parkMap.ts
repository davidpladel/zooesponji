import type { PenId } from '../data/pens';
import type { Bench } from './benches';
import type { ParkMap } from './crowd3d';
import { rectContains } from './interaction';
import { tileCenter, type Vec } from './movement';
import { buildWalkGrid, readAquarium, readBoard, readClinic, readEnclosures, readGates, readProps, readShop, readWater, withSolidProps, type TiledMap } from './tiledmap';

/** Junto a esto trabajan los cuidadores: farolas, macetas y papeleras (las del mapa y las del parque dibujado). */
const TO_TEND = /^(lamp|farola|maceta|papelera)/;

/** Lo que la gente del parque nuevo necesita saber del mapa. `pieces`: las del parque dibujado. */
export function readParkMap(map: TiledMap, ratio: number, benches: readonly Bench[], pieces: readonly { p: string; x: number; y: number }[] = []): ParkMap & { chores: Vec[] } {
  const tile = map.tilewidth;
  const props = readProps(map);
  const pens = readEnclosures(map).map((e) => ({ id: e.penId as PenId, rect: { x: e.x, y: e.y, width: e.width, height: e.height } }));
  const buildings = [readShop(map), readClinic(map), readAquarium(map)].filter((b) => b !== null);
  const board = readBoard(map);
  const solid = [
    ...pens.map((p) => p.rect),
    ...buildings.map(({ x, y, width, height }) => ({ x, y, width, height })),
    ...readWater(map),
    ...props.flatMap((p) => (p.solid && p.block ? [p.block] : [])),
  ];
  return {
    tile,
    ratio,
    paths: withSolidProps(buildWalkGrid(map), props, tile),
    // Las puertas de recinto ocupan dos casillas.
    doors: [...readGates(map).flatMap((g) => [g.tile, { x: g.tile.x + 1, y: g.tile.y }]), ...buildings.flatMap((b) => Array.from({ length: b.doorWidth }, (_, i) => ({ x: b.door.x + i, y: b.door.y })))].map((t) => tileCenter(t, tile)),
    signs: [...props.filter((p) => p.prop === 'sign').map(({ x, y }) => ({ x, y })), ...(board ? [tileCenter(board.tile, tile)] : [])],
    pens,
    benches,
    blocked: (at) => solid.some((r) => rectContains(r, at)),
    chores: [...props.filter((p) => TO_TEND.test(p.prop)), ...pieces.filter((p) => TO_TEND.test(p.p))].map(({ x, y }) => ({ x, y })),
  };
}
