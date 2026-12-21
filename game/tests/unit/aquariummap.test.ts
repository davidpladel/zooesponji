import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { findPath, isWalkable } from '../../src/core/pathfinding';
import {
  buildWalkGrid,
  readAquarium,
  readAquariumInterior,
  readClinic,
  readEnclosures,
  readProps,
  readShop,
  readSpawn,
  readWater,
  withSolidProps,
  type TiledMap,
} from '../../src/core/tiledmap';

// Bloque 1 de la 2.13.0: el acuario en el zoo (10x8 casillas, puerta de 2 abajo en el centro) y por dentro.
const load = (file: string): TiledMap =>
  JSON.parse(readFileSync(fileURLToPath(new URL(`../../public/assets/maps/${file}`, import.meta.url)), 'utf8')) as TiledMap;
const T = 16;

describe('readAquarium', () => {
  it('lee el edificio y su puerta; sin ellos, null', () => {
    const base: TiledMap = { width: 3, height: 1, tilewidth: T, tileheight: T, tilesets: [], layers: [{ type: 'tilelayer', name: 'suelo', width: 3, height: 1, data: [1, 1, 1] }] };
    expect(readAquarium(base)).toBeNull();
    const map: TiledMap = {
      ...base,
      layers: [
        ...base.layers,
        {
          type: 'objectgroup',
          name: 'objetos',
          objects: [
            { id: 1, name: 'acuario', type: 'acuario', x: 64, y: 32, width: 160, height: 128 },
            { id: 2, name: 'puerta-acuario', type: 'puertaAcuario', x: 128, y: 160, width: 32, height: 16 },
          ],
        },
      ],
    };
    expect(readAquarium(map)).toEqual({ x: 64, y: 32, width: 160, height: 128, door: { x: 8, y: 10 }, doorWidth: 2 });
  });
});

describe('el acuario en zoo.tmj', () => {
  const map = load('zoo.tmj');
  const grid = buildWalkGrid(map);
  const aq = readAquarium(map)!;
  const box = { x0: aq.x / T, y0: aq.y / T, x1: (aq.x + aq.width) / T - 1, y1: (aq.y + aq.height) / T - 1 };
  const overlaps = (r: { x: number; y: number; width: number; height: number }) =>
    r.x / T <= box.x1 && box.x0 <= (r.x + r.width) / T - 1 && r.y / T <= box.y1 && box.y0 <= (r.y + r.height) / T - 1;

  it('es un edificio de 10x8 con la puerta de 2 casillas abajo, donde el dibujo tiene la suya', () => {
    expect(aq).not.toBeNull();
    expect([aq.width / T, aq.height / T]).toEqual([10, 8]);
    expect(aq.doorWidth).toBe(2);
    // El dibujo de David tiene la puerta centrada a 64 px de su borde izquierdo: el camino llega justo a ella (2026-12-21).
    expect(aq.door).toEqual({ x: box.x0 + 3, y: box.y1 + 1 });
    expect((aq.door.x + aq.doorWidth / 2) * T - aq.x).toBe(64);
  });

  it('no se pisa y no se mete en recintos, agua, la tienda ni la clínica', () => {
    for (let y = box.y0; y <= box.y1; y++) for (let x = box.x0; x <= box.x1; x++) expect(isWalkable(grid, x, y), `(${x},${y})`).toBe(false);
    for (const e of readEnclosures(map)) expect(overlaps(e), e.penId).toBe(false);
    for (const w of readWater(map)) expect(overlaps(w), 'agua').toBe(false);
    expect(overlaps(readShop(map)!), 'tienda').toBe(false);
    expect(overlaps(readClinic(map)!), 'clínica').toBe(false);
    // Ningún adorno con su base dentro del edificio.
    for (const p of readProps(map)) {
      const tile = { x: Math.floor((p.x - 1) / T), y: Math.floor((p.y - 1) / T) };
      const inside = tile.x >= box.x0 && tile.x <= box.x1 && tile.y >= box.y0 && tile.y <= box.y1;
      expect(inside, `${p.prop} en (${tile.x},${tile.y})`).toBe(false);
    }
  });

  it('se llega andando desde el inicio hasta su puerta, por camino', () => {
    const solid = withSolidProps(grid, readProps(map), T);
    const path = findPath(solid, readSpawn(map), aq.door);
    expect(path).not.toBeNull();
    for (let i = 0; i < aq.doorWidth; i++) expect(isWalkable(grid, aq.door.x + i, aq.door.y)).toBe(true);
  });
});

describe('acuario.tmj (por dentro)', () => {
  const file = fileURLToPath(new URL('../../public/assets/maps/acuario.tmj', import.meta.url));

  it('existe', () => expect(existsSync(file)).toBe(true));

  it('mide 20x12, con puerta y exactamente un cristal (el de los delfines), que se alcanza andando desde la puerta', () => {
    const map = load('acuario.tmj');
    expect([map.width, map.height]).toEqual([20, 12]);
    const inside = readAquariumInterior(map)!;
    expect(inside).not.toBeNull();
    expect(inside.windows).toHaveLength(1);
    expect(inside.windows[0]!.tank).toBe('delfines');
    const grid = buildWalkGrid(map);
    expect(findPath(grid, inside.doorTile, inside.windows[0]!.tile)).not.toBeNull();
  });

  it('tiene dos bancos que no se pisan y visitantes mirando', () => {
    const map = load('acuario.tmj');
    const inside = readAquariumInterior(map)!;
    const grid = buildWalkGrid(map);
    expect(inside.benches).toHaveLength(2);
    for (const b of inside.benches) expect(isWalkable(grid, Math.floor(b.x / T), Math.floor((b.y - 1) / T))).toBe(false);
    expect(inside.visitors.length).toBeGreaterThan(0);
  });

  it('decoración de los packs como la tienda (palmeras, helechos, rocas y plantas) que no se pisa, y 4 sitios de visitantes', () => {
    const map = load('acuario.tmj');
    const grid = buildWalkGrid(map);
    const objects = map.layers.flatMap((l) => (l.type === 'objectgroup' ? l.objects : []));
    const decos = objects
      .filter((o) => (o.type || o.class) === 'deco')
      .map((o) => ({ piece: o.properties?.find((p) => p.name === 'pieza')?.value, x: o.x, y: o.y }));
    expect(decos.map((d) => d.piece).sort()).toEqual(['fern', 'fern', 'palm', 'palm', 'plant', 'plant', 'rock-moss-big', 'rock-moss-big']);
    for (const d of decos) expect(isWalkable(grid, Math.floor(d.x / T), Math.floor((d.y - 1) / T))).toBe(false);
    const inside = readAquariumInterior(map)!;
    expect(inside.visitors).toHaveLength(4);
    // Delante del cristal (casillas 6 a 13) y por debajo de él.
    for (const v of inside.visitors) {
      expect(v.x).toBeGreaterThan(96);
      expect(v.x).toBeLessThan(224);
      expect(v.y).toBeGreaterThan(88);
    }
    // El cristal se sigue alcanzando desde la puerta.
    expect(findPath(grid, inside.doorTile, inside.windows[0]!.tile)).not.toBeNull();
  });
});

