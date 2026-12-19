// Genera public/assets/maps/acuario.tmj: el acuario por dentro (20x12), con la misma forma que la clínica
// (make-clinic-map.mjs) para andar igual. Lógico (suelo/pared/mueble); el arte lo pone AquariumScene.
// Sala oscura: en la pared de fondo, el cristal grande de los delfines (casillas 6-13). En esta versión solo hay
// un cristal; a los lados de la pared queda sitio para más (peces, tiburones) en el futuro (spec 2026-12-19).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const W = 20;
const H = 12;
const T = 16;
const FLOOR = 1;
const WALL = 2;
const FURNITURE = 3;

const data = new Array(W * H).fill(FLOOR);
const fill = (x0, y0, x1, y1, gid) => {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) data[y * W + x] = gid;
};
fill(0, 0, W - 1, 3, WALL); // pared de fondo (64 px), con el cristal pintado encima
fill(5, 8, 6, 8, FURNITURE); // banco de la izquierda (el banco del pack, 32 px)
fill(13, 8, 14, 8, FURNITURE); // banco de la derecha
fill(0, 4, 1, 4, FURNITURE); // palmera de la izquierda
fill(18, 4, 19, 4, FURNITURE); // palmera de la derecha
fill(3, 4, 5, 4, FURNITURE); // helecho y roca grande, a la izquierda del cristal
fill(14, 4, 16, 4, FURNITURE); // roca grande y helecho, a la derecha
fill(0, 11, 0, 11, FURNITURE); // planta de la esquina izquierda
fill(19, 11, 19, 11, FURNITURE); // planta de la esquina derecha

const objects = [];
let nextId = 1;
const point = (type, x, y, properties = []) =>
  objects.push({ id: nextId++, name: `${type}-${nextId}`, type, point: true, x, y, width: 0, height: 0, rotation: 0, visible: true, properties });
const deco = (piece, x, y) => point('deco', x, y, [{ name: 'pieza', type: 'string', value: piece }]);

point('puertaInterior', 160, 186);
// El sitio delante del cristal: al llegar la cuidadora, se abre la pecera.
point('cristal', 160, 88, [{ name: 'pecera', type: 'string', value: 'delfines' }]);
// Bancos (base: centro abajo).
point('banco', 96, 144);
point('banco', 224, 144);
// Sitios de los visitantes (revisión de David): de 1 a 3 a la vez, de espaldas mirando el cristal, rotando.
point('visitante', 116, 102);
point('visitante', 138, 106);
point('visitante', 184, 106);
point('visitante', 206, 102);
// Decoración de los packs (como la tienda): palmeras, helechos y rocas a los lados del cristal, plantas en las
// esquinas. Sin arte, ShopInterior las pinta con colores (dibujo por código de respaldo).
deco('palm', 16, 80);
deco('palm', 304, 80);
deco('fern', 56, 80);
deco('fern', 264, 80);
deco('rock-moss-big', 80, 80);
deco('rock-moss-big', 240, 80);
deco('plant', 10, 190);
deco('plant', 308, 190);

const walkable = [{ name: 'walkable', type: 'bool', value: true }];
const map = {
  compressionlevel: -1, width: W, height: H, tilewidth: T, tileheight: T, infinite: false,
  orientation: 'orthogonal', renderorder: 'right-down', tiledversion: '1.11.0', type: 'map', version: '1.10',
  nextlayerid: 3, nextobjectid: nextId,
  layers: [
    { id: 1, name: 'suelo', type: 'tilelayer', width: W, height: H, x: 0, y: 0, opacity: 1, visible: true, data },
    { id: 2, name: 'objetos', type: 'objectgroup', draworder: 'topdown', x: 0, y: 0, opacity: 1, visible: true, objects },
  ],
  tilesets: [{
    firstgid: 1, name: 'interior', image: '../tiles/placeholder.png', imagewidth: T * 3, imageheight: T,
    tilewidth: T, tileheight: T, tilecount: 3, columns: 3, margin: 0, spacing: 0,
    tiles: [{ id: FLOOR - 1, properties: walkable }],
  }],
};

const out = resolve(dirname(fileURLToPath(import.meta.url)), '../public/assets/maps/acuario.tmj');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(map, null, 1) + '\n');
console.log('Mapa generado en', out);
