// Genera public/assets/maps/zoo-grande.tmj: el zoo grande (184x111, David 2026-12-25), lógico (césped/camino/valla/puerta/edificio).
// Sale de make-zoo-map.mjs con las medidas nuevas; al encender el parque en 3D sustituye a ese y a zoo.tmj.
// El arte real lo pone el autotiler en el juego; este mapa también sirve en modo provisional.
//
// Trazado del 2026-11-06 (plaza grande y recintos de al menos 14x9 por dentro): el parque del centro pasó de
// 48x35 a 55x49 casillas, con una plaza de 15x13 en el cruce. Lo de fuera (sabana arriba, polo a la izquierda,
// granja a la derecha) conserva su sitio respecto al parque; las avenidas y atajos se alargan con él.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PUESTAS, TAPADA, casillaTapada, fachadas } from './tapada.ts';

const W = 184;
const H = 111;
const T = 16;
/** El parque del centro: sus cosas se escriben en coordenadas propias (0,0 = esquina de arriba a la izquierda). */
const OX = 37;
const OY = 31;
const PW = 81;
const PH = 70;
/** Cruce del parque: columna y fila del centro de los dos caminos que llegan a la plaza (3 de ancho). */
const CX = 35;
const CY = 36;
const GRASS = 1;
const PATH = 2;
const FENCE = 3;
const GATE = 4;
const BUILDING = 5;

const data = new Array(W * H).fill(GRASS);
const set = (x, y, gid) => {
  data[y * W + x] = gid;
};
const fill = (x0, y0, x1, y1, gid) => {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, gid);
};
/** Igual, en coordenadas del parque. */
const pfill = (x0, y0, x1, y1, gid) => fill(x0 + OX, y0 + OY, x1 + OX, y1 + OY, gid);

// Parque. Anillo de 2 de ancho y una cruz de 3 de ancho: son los caminos que llegan a la plaza.
// Entrada: de la esquina de abajo de la cruz baja hasta el portón, en el borde de abajo del mapa (2 de ancho).
fill(CX - 1 + OX, PH - 2 + OY, CX + 1 + OX, H - 1, PATH);
// Plaza de la fuente (15x13) con las esquinas recortadas en diagonal, y la isla de la fuente (5x4, el tamaño
// del dibujo) en medio: queda una vuelta de 4 casillas (5 a los lados y abajo).
const PLAZA = { x0: CX - 9, y0: CY - 7, x1: CX + 9, y1: CY + 7 };
const ISLAND = { x0: CX - 2, y0: CY - 2, x1: CX + 2, y1: CY + 1 };
pfill(PLAZA.x0, PLAZA.y0, PLAZA.x1, PLAZA.y1, PATH);
for (const [cx, cy, sx, sy] of [[PLAZA.x0, PLAZA.y0, 1, 1], [PLAZA.x1, PLAZA.y0, -1, 1], [PLAZA.x0, PLAZA.y1, 1, -1], [PLAZA.x1, PLAZA.y1, -1, -1]]) {
  for (const [dx, dy] of [[0, 0], [1, 0], [0, 1]]) pfill(cx + dx * sx, cy + dy * sy, cx + dx * sx, cy + dy * sy, GRASS);
}
pfill(ISLAND.x0, ISLAND.y0, ISLAND.x1, ISLAND.y1, GRASS);

// Las columnas y filas de fuera del parque, en el mapa.
const LEFT = 3; // camino del borde izquierdo (3-4)
const RIGHT = W - 12; // camino del borde derecho
const NORTH = 27; // avenida de arriba (17-18)
const MID = CY - 1 + OY; // avenidas del polo y de la granja: siguen la cruz del parque (2 de ancho)
const RING_L = OX + 2;
const RING_R = OX + PW - 5;
const RING_B = OY + PH - 5; // fila de arriba del anillo de abajo
const SPINE = OX + CX - 1; // columna izquierda del camino del centro (de la avenida de arriba al parque)

// Avenidas a las zonas de fuera.
const U = { x0: SPINE - 10, x1: SPINE + 2, top: 10 };

const objects = [];
let nextId = 1;
/** Recinto del parque, en sus coordenadas. */
const park = (e) => ({ ...e, x: e.x + OX, y: e.y + OY, gateX: e.gateX + OX, gateRow: e.gateRow + OY, link: [e.link[0] + OY, e.link[1] + OY] });
// ew/eh: ancho y alto con la valla (al menos 16x11: 14x9 por dentro); gateRow: fila de la valla con la puerta;
// link: filas de camino de la puerta a la avenida. Los cuatro del parque se apartan de la plaza: entre ellos y
// la cruz quedan 2 casillas de césped para ver el interior al pasar. La cabra no se mueve de al lado de la tienda.
const enclosures = [
  park({ penId: 'leon', biome: 'savannah', x: 9, y: 10, ew: 20, eh: 14, gateX: 18, gateRow: 23, link: [24, 24] }),
  park({ penId: 'cabra', biome: 'alpine', x: 48, y: 6, ew: 26, eh: 18, gateX: 60, gateRow: 23, link: [24, 24] }),
  park({ penId: 'pantera', biome: 'rainforest', x: 7, y: 45, ew: 24, eh: 18, gateX: 11, gateRow: 45, link: [44, 44] }),
  park({ penId: 'panda', biome: 'bamboo', x: 47, y: 45, ew: 24, eh: 17, gateX: 58, gateRow: 45, link: [44, 44] }),
  { penId: 'sabana', biome: 'savannah', x: 14, y: 3, ew: 42, eh: 22, gateX: 34, gateRow: 24, link: [25, 25] },
  { penId: 'elefantes-africanos', biome: 'savannah', x: U.x1 + 4, y: 6, ew: 28, eh: 19, gateX: U.x1 + 13, gateRow: 24, link: [25, 25] },
  { penId: 'elefantes-asiaticos', biome: 'savannah', x: U.x1 + 35, y: 6, ew: 28, eh: 19, gateX: U.x1 + 44, gateRow: 24, link: [25, 25] },
  { penId: 'pinguinos', biome: 'tundra', x: 8, y: MID - 20, ew: 28, eh: 19, gateX: 14, gateRow: MID - 2, link: [MID - 1, MID - 1] },
  { penId: 'ovejas', biome: 'grassland', x: RING_R + 5, y: MID - 17, ew: 24, eh: 16, gateX: RING_R + 16, gateRow: MID - 2, link: [MID - 1, MID - 1] },
  { penId: 'estanque', biome: 'grassland', x: RING_R + 31, y: MID - 20, ew: 26, eh: 19, gateX: RING_R + 43, gateRow: MID - 2, link: [MID - 1, MID - 1] },
  { penId: 'establo', biome: 'grassland', x: RING_R + 5, y: MID + 4, ew: 28, eh: 20, gateX: RING_R + 18, gateRow: MID + 4, link: [MID + 3, MID + 3] },
  { penId: 'cerdos', biome: 'grassland', x: RING_R + 35, y: MID + 4, ew: 22, eh: 16, gateX: RING_R + 45, gateRow: MID + 4, link: [MID + 3, MID + 3] },
];
for (const e of enclosures) {
  const EW = e.ew;
  const EH = e.eh;
  fill(e.x, e.y, e.x + EW - 1, e.y, FENCE);
  fill(e.x, e.y + EH - 1, e.x + EW - 1, e.y + EH - 1, FENCE);
  fill(e.x, e.y, e.x, e.y + EH - 1, FENCE);
  fill(e.x + EW - 1, e.y, e.x + EW - 1, e.y + EH - 1, FENCE);
  fill(e.gateX, e.gateRow, e.gateX + 1, e.gateRow, GATE);
  fill(e.gateX, e.link[0], e.gateX + 1, e.link[1], PATH);
  const penProp = [{ name: 'penId', type: 'string', value: e.penId }];
  objects.push({
    id: nextId++, name: `recinto-${e.penId}`, type: 'recinto',
    x: e.x * T, y: e.y * T, width: EW * T, height: EH * T, rotation: 0, visible: true,
    properties: [...penProp, { name: 'biome', type: 'string', value: e.biome }],
  });
  objects.push({
    id: nextId++, name: `puerta-${e.penId}`, type: 'puerta',
    x: e.gateX * T, y: e.gateRow * T, width: 2 * T, height: T, rotation: 0, visible: true, properties: penProp,
  });
}

// Tienda: puesto de mercado 5x5 pegado a las cabras, con la puerta (2 casillas) debajo y un camino a la plaza.
// El dibujo tiene el mostrador con fruta en las casillas 2-3 y la puerta en la 4 (px 48-64): la puerta del mapa
// empieza en la 4 (2026-11-07; antes caía bajo el mostrador). Es de 2 casillas, como el camino que baja de ella.
const SHOP = { x: 39, y: 16 };
/** Primera casilla (en el parque) de la puerta de la tienda y del camino que baja de ella. */
const SHOP_DOOR_X = SHOP.x + 3;
pfill(SHOP.x, SHOP.y, SHOP.x + 4, SHOP.y + 4, BUILDING);
pfill(SHOP_DOOR_X, SHOP.y + 5, SHOP_DOOR_X + 1, SHOP.y + 5, GATE);
pfill(SHOP_DOOR_X, SHOP.y + 6, SHOP_DOOR_X + 1, PLAZA.y0 - 1, PATH);
// Abajo cae sobre la esquina recortada de la plaza: un codo de 2 de alto lo lleva a la izquierda, donde ya es plaza.
pfill(SHOP_DOOR_X - 2, PLAZA.y0 - 2, SHOP_DOOR_X - 1, PLAZA.y0 - 1, PATH);
objects.push({ id: nextId++, name: 'tienda', type: 'tienda', x: (SHOP.x + OX) * T, y: (SHOP.y + OY) * T, width: 5 * T, height: 5 * T, rotation: 0, visible: true });
objects.push({ id: nextId++, name: 'puerta-tienda', type: 'puertaTienda', x: (SHOP_DOOR_X + OX) * T, y: (SHOP.y + 5 + OY) * T, width: 2 * T, height: T, rotation: 0, visible: true });

// Clínica (2026-11-09): como la tienda, en el césped junto a la plaza y no dentro de ella (David). Va a la derecha
// de la plaza, entre ella y el camino de las cabras, encima del camino de la derecha: 5x4 casillas con la puerta
// (2) debajo y un tramo corto de camino que baja al camino de la derecha, nada más salir de la plaza.
const CLINIC = { x: PLAZA.x1 + 2, y: 28 };
const CLINIC_DOOR_X = CLINIC.x + 1;
pfill(CLINIC.x, CLINIC.y, CLINIC.x + 4, CLINIC.y + 3, BUILDING);
pfill(CLINIC_DOOR_X, CLINIC.y + 4, CLINIC_DOOR_X + 1, CLINIC.y + 4, GATE);
pfill(CLINIC_DOOR_X, CLINIC.y + 5, CLINIC_DOOR_X + 1, CY - 3, PATH);
objects.push({ id: nextId++, name: 'clinica', type: 'clinica', x: (CLINIC.x + OX) * T, y: (CLINIC.y + OY) * T, width: 5 * T, height: 4 * T, rotation: 0, visible: true });
objects.push({ id: nextId++, name: 'puerta-clinica', type: 'puertaClinica', x: (CLINIC_DOOR_X + OX) * T, y: (CLINIC.y + 4 + OY) * T, width: 2 * T, height: T, rotation: 0, visible: true });

// Acuario: el edificio más grande del zoo (cúpula con su estanque alrededor, David 2026-12-26), en el césped entre la avenida
// del polo y el atajo de abajo. 14x12 casillas; la puerta (2), en el centro de abajo, y su camino baja recto hasta el atajo.
const AQUARIUM = { x: 13, y: 74, w: 14, h: 12 };
const AQUARIUM_DOOR_X = AQUARIUM.x + 6;
fill(AQUARIUM.x, AQUARIUM.y, AQUARIUM.x + AQUARIUM.w - 1, AQUARIUM.y + AQUARIUM.h - 1, BUILDING);
fill(AQUARIUM_DOOR_X, AQUARIUM.y + AQUARIUM.h, AQUARIUM_DOOR_X + 1, AQUARIUM.y + AQUARIUM.h, GATE);
objects.push({ id: nextId++, name: 'acuario', type: 'acuario', x: AQUARIUM.x * T, y: AQUARIUM.y * T, width: AQUARIUM.w * T, height: AQUARIUM.h * T, rotation: 0, visible: true });
objects.push({ id: nextId++, name: 'puerta-acuario', type: 'puertaAcuario', x: AQUARIUM_DOOR_X * T, y: (AQUARIUM.y + AQUARIUM.h) * T, width: 2 * T, height: T, rotation: 0, visible: true });

// Avenidas y anillo en curva (David: nada de caminos rectos). Puntos en casillas del mapa y ancho; solo pisan césped.
const RUTAS = [
  [3.4, [4.5, 33], [10, 28.4], [24, 28.6], [34, 27.4], [50, 28.6], [61, 27.4], [72, 28.4], [84, 27.6], [100, 28.6], [114, 27.8], [128, 27.8], [139, 28], [148, 26.3], [156, 25.6], [164, 26.3], [170.4, 29.6], [173.6, 35]],
  [3.4, [40, 29], [41.2, 36], [39.4, 48], [40.6, 60], [40, 67], [42, 78], [39.4, 88], [41, 97]],
  [3.4, [41, 36], [47, 34.2], [58, 35], [72, 34.4], [88, 34.2], [104, 34.6], [111, 34.4], [113.6, 38]],
  [3.4, [114, 29], [112.8, 38], [115, 50], [114, 60], [114, 67], [115.4, 78], [113, 88], [114.4, 97]],
  [5.2, [72, 29], [71, 39], [71.6, 49], [72, 60]], [5.2, [72, 74], [74, 82], [71, 90], [72, 97]],
  [3.4, [4.5, 33], [5.4, 42], [3.8, 53], [4.8, 66], [5.6, 77], [4, 87], [6.4, 94.6], [13, 97]],
  [5.2, [40, 67], [50, 65.8], [63, 67]], [5.2, [81, 67], [98, 68.2], [114, 67]],
  [3.4, [4.8, 67], [14, 66.8], [24, 70], [33, 69], [40, 67]], [3.4, [114, 67], [128, 67.3], [146, 66.8], [160, 67.3], [173, 67]],
  [3.4, [173.6, 35], [172.6, 46], [174.2, 57], [173, 67], [174.4, 79], [172.4, 89], [168, 95.6]],
  [3.4, [13, 97], [27, 95.6], [41, 97], [56, 98], [72, 97], [90, 98], [103, 96], [114, 97], [132, 95.4], [150, 97.4], [168, 95.6]],
  [3.4, [62.4, 28], [61.8, 20], [63.4, 13], [67.6, 11.4], [71.6, 13.4], [72.6, 21], [72, 28]],
];
objects.push({ id: nextId++, name: 'cascada', type: 'mirador', x: 156 * T, y: Math.round(20.2 * T), width: 0, height: 0, rotation: 0, visible: true, properties: [['left', 152], ['right', 156], ['up', 141]].map(([name, value]) => ({ name, type: 'float', value })) });      // lo que se mira desde el camino: el pie del dibujo y lo que ocupa
const MIRADOR = { x: 149, y: 23 };      // el banco, a un lado de la poza: el anillo pasa por delante de la cascada
for (const [ancho, ...p] of RUTAS) for (let i = 0; i < p.length - 1; i++) for (let k = 0; k <= 60; k++) {
  const q = [p[Math.max(0, i - 1)], p[i], p[i + 1], p[Math.min(p.length - 1, i + 2)]], t = k / 60;
  const [cx, cy] = [0, 1].map((e) => 0.5 * (2 * q[1][e] + (q[2][e] - q[0][e]) * t + (2 * q[0][e] - 5 * q[1][e] + 4 * q[2][e] - q[3][e]) * t * t + (3 * q[1][e] - q[0][e] - 3 * q[2][e] + q[3][e]) * t * t * t));
  for (let y = Math.floor(cy - ancho); y <= cy + ancho; y++) for (let x = Math.floor(cx - ancho); x <= cx + ancho; x++)
    if (Math.hypot(x - cx, y - cy) <= ancho / 2 && x > 1 && x < W - 2 && data[y * W + x] === GRASS) set(x, y, PATH);
}
pfill(ISLAND.x0, ISLAND.y0, ISLAND.x1, ISLAND.y1, GRASS);
for (const e of [...enclosures, { gateX: AQUARIUM_DOOR_X, gateRow: AQUARIUM.y + AQUARIUM.h, y: 0 }, { gateX: CLINIC_DOOR_X + OX, gateRow: CLINIC.y + 4 + OY, y: 0 }]) {
  const d = e.gateRow === e.y ? -1 : 1;
  let fin = 0;
  for (const x of [e.gateX, e.gateX + 1]) { let n = e.link ? 2 : 1; while (data[(e.gateRow + n * d) * W + x] !== PATH) n++; fin = Math.max(fin, n); }
  for (const x of [e.gateX, e.gateX + 1]) for (let n = 1; n < fin; n++) set(x, e.gateRow + n * d, PATH);
}
/** La casilla de césped más cercana, sin camino pegado si se puede. */
const cesped = (x, y) => { for (let r = 0; r < 9; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.max(Math.abs(i), Math.abs(j)) === r && data[(y + j) * W + x + i] === GRASS) return [x + i, y + j]; throw new Error('sin cesped'); };

// Tablón de la comunidad: en la esquina de arriba a la izquierda de la plaza, junto al recorte. El objeto marca
// la casilla del camino que se pisa para abrirlo; el tablón se dibuja en el césped de encima.
objects.push({ id: nextId++, name: 'tablon', type: 'tablon', x: (PLAZA.x0 + 2 + OX) * T, y: (PLAZA.y0 + OY) * T, width: T, height: T, rotation: 0, visible: true });

// Props de decoración: x,y = punto de apoyo (centro de la base) en px.
// blockW/blockH: rectángulo que el animal no puede pisar (centrado en la base); solid: tampoco lo pisan la
// cuidadora ni los visitantes (casillas que toca el rectángulo); flat: pieza plana
// (agua, meseta) que se dibuja pegada al suelo, por debajo de animales y personas; zone: zona que
// anuncia un cartel de zona.
/**
 * Regla de pisar (David, 2026-11-06): todo lo que no sea agua se puede subir; árboles, troncos, arbustos y
 * bambú no se atraviesan. Lo que casa con esto se pisa: no lleva `block` y se dibuja por debajo de quien
 * lo pisa (propiedad `walk`).
 */
const WALK = /^(grass|flowers|sunflowers|rock|boulder|plateau|cave|lilypad|pebble|daisies|fern|cattails|reeds)/;
const prop = (name, px, py, { block = null, flat = false, z = 0, zone = null, pen = null, solid = false, flip = false } = {}) => {
  const walk = WALK.test(name);
  if (walk && block) throw new Error(`"${name}" se pisa: no puede llevar block`);
  const properties = [
    { name: 'prop', type: 'string', value: name },
    { name: 'blocks', type: 'bool', value: block !== null },
    { name: 'flat', type: 'bool', value: flat },
    { name: 'z', type: 'int', value: z },
  ];
  if (walk) properties.push({ name: 'walk', type: 'bool', value: true });
  if (solid) properties.push({ name: 'solid', type: 'bool', value: true });
  if (block) properties.push({ name: 'blockW', type: 'int', value: block[0] }, { name: 'blockH', type: 'int', value: block[1] });
  if (zone) properties.push({ name: 'zone', type: 'string', value: zone });
  if (pen) properties.push({ name: 'pen', type: 'string', value: pen });
  if (flip) properties.push({ name: 'flip', type: 'bool', value: true });
  objects.push({ id: nextId++, name: `${name}-${nextId}`, type: 'prop', x: px, y: py, width: 0, height: 0, rotation: 0, visible: true, properties });
};
/**
 * Zona de agua (o barro) en casillas del mapa, inclusivo. El agua no la pisa nadie: ni animales ni
 * cuidadora. Las piezas de agua son planas y sin `block`: lo que no se pisa lo dice esta zona, así en
 * el risco de la pantera la roca se pisa y la cascada no. `kind`: 'agua' o 'barro' (charca de los cerdos).
 */
const water = (kind, x0, y0, x1, y1) => {
  objects.push({
    id: nextId++, name: `${kind}-${nextId}`, type: 'agua',
    x: x0 * T, y: y0 * T, width: (x1 - x0 + 1) * T, height: (y1 - y0 + 1) * T, rotation: 0, visible: true,
    properties: [{ name: 'kind', type: 'string', value: kind }],
  });
};
/**
 * Farola en la casilla (tx,ty). El dibujo mide 32 px con el poste a la izquierda y el brazo hacia la derecha:
 * se apoya en el borde derecho de la casilla para que el pie del poste caiga entero en ella (en el césped) y
 * no en la tierra del camino de al lado. Si el camino queda a su izquierda (y no a su derecha), se dibuja
 * volteada (`flip`): el poste sigue en la misma casilla y el farol cuelga sobre el camino (David, 2026-11-07).
 */
const isPathTile = (x, y) => x >= 0 && y >= 0 && x < W && y < H && (data[y * W + x] === PATH || data[y * W + x] === GATE);
// Qué farola según dónde va el camino (David, 2026-11-08, con las 4 del pack):
// - a un lado: la de brazo, con el farol hacia él (D, o B volteada);
// - por debajo: la de frente (C), el farol hacia el camino;
// - por encima: la de espaldas (A), el farol hacia atrás, sobre el camino.
const lampAt = (tx, ty) => {
  const left = isPathTile(tx - 1, ty);
  const right = isPathTile(tx + 1, ty);
  if (left || right) return prop('lamp', (tx + 1) * T, (ty + 1) * T, { flip: left && !right });
  const below = [1, 2, 3].find((d) => isPathTile(tx, ty + d)) ?? Infinity;
  const above = [1, 2, 3].find((d) => isPathTile(tx, ty - d)) ?? Infinity;
  return at(above < below ? 'lamp-back' : 'lamp-front', tx, ty);
};
/** Prop apoyado en la casilla (tx,ty) del mapa: centro horizontal de la casilla, borde inferior. */
const at = (name, tx, ty, opts) => prop(name, tx * T + T / 2, (ty + 1) * T, opts);
/** Lo mismo, en coordenadas del parque de siempre. */
const pat = (name, tx, ty, opts) => at(name, tx + OX, ty + OY, opts);
const pprop = (name, px, py, opts) => prop(name, px + OX * T, py + OY * T, opts);
/** Ancho (px) de las piezas con volumen que no dan su bloqueo: se bloquea su base (ancho × 1 casilla). */
const BASE_W = {
  'pine-small': 16, 'jungle-tree': 32, 'bush-jungle': 32, 'pine-snow-small': 16, stump: 32, bush: 16,
  'log-savannah': 48, 'log-alpine': 48, 'log-moss': 48, 'tree-grassland': 16, 'jungle-tree-vines': 32,
  shelter: 48, trough: 16, barrel: 16, pumpkin: 16, scarecrow: 16, well: 16,
};
/**
 * Igual, en coordenadas del interior de un recinto (0,0 = primera casilla dentro de la valla).
 * Dentro de un recinto toda pieza no plana bloquea (su base), salvo las que se pisan (`WALK`).
 */
const inPen = (e) => (name, cx, cy, opts = {}) => {
  const solid = !opts.flat && !WALK.test(name) && !opts.block;
  if (solid && !BASE_W[name]) throw new Error(`Falta el ancho de la base de "${name}" en BASE_W`);
  at(name, e.x + 1 + cx, e.y + 1 + cy, solid ? { ...opts, block: [BASE_W[name], T] } : opts);
};

const [leon, cabra, pantera, panda, sabana, africanos, asiaticos, pinguinos, ovejas, estanque, establo, cerdos] = enclosures.map(inPen);
/**
 * Charca de 48x48 (pieza plana y animada) con su zona de agua de 3x3 casillas, en coordenadas del interior.
 * `rows`: alto del agua en casillas (la cascada de hielo mide 5).
 */
const pondIn = (e, place) => (name, cx, cy, rows = 3) => {
  place(name, cx, cy, { flat: true });
  water('agua', e.x + 1 + cx - 1, e.y + 1 + cy - rows + 1, e.x + 1 + cx + 1, e.y + 1 + cy);
};
const pond = Object.fromEntries(enclosures.map((e, i) => [e.penId, pondIn(e, [leon, cabra, pantera, panda, sabana, africanos, asiaticos, pinguinos, ovejas, estanque, establo, cerdos][i])]));

// Paisaje de cada especie (2026-11-06). Interior de 14x9 casillas salvo la sabana (20x10), la pantera
// (14x10) y el estanque (14x11). Criterios: sombra (árbol) en una esquina del fondo, un sitio alto (rocas,
// meseta) que se vea desde el camino, el agua lejos de la puerta, la puerta y su frente despejados, y lo alto
// (bambú, árboles) al fondo para no tapar a los animales. El fondo es el lado contrario a la puerta.

const AGUAS = {'pantera': [[12, 6, 19, 9], [7, 8, 11, 10], [2, 10, 4, 11]], 'panda': [[15, 8, 20, 12]], 'sabana': [[24, 12, 33, 16], [30, 9, 37, 14]], 'elefantes-africanos': [[1, 3, 11, 11], [9, 2, 13, 7], [3, 11, 7, 13]], 'elefantes-asiaticos': [[13, 3, 24, 9], [18, 9, 24, 12]], 'pinguinos': [[8, 4, 24, 14]], 'estanque': [[2, 2, 16, 12]]};
for (const e of enclosures) for (const [x0, y0, x1, y1] of AGUAS[e.penId] ?? []) water('agua', e.x + 1 + x0, e.y + 1 + y0, e.x + 1 + x1, e.y + 1 + y1);
const DENTRO = {"leon": [["roca_leones", 92, 92, 1.05, [64, 32]], ["acacia", 246, 92, 1, [16, 16]], ["acacia", 40, 176, 0.7, [16, 16]], ["tronco_caido", 246, 168, 1.35, [32, 16]], ["roca_arena", 180, 60, 1.3, [16, 16]]], "cabra": [["montana_cabras", 118, 138, 1, [144, 56]], ["cueva_honda", 318, 108, 1, [88, 32]], ["tronco_puente", 316, 196, 0.9, [64, 16]], ["roca", 70, 214, 1.3, [16, 16]], ["roca", 236, 78, 1.1, [16, 16]], ["pino", 384, 176, 0.8, [16, 16]], ["pino", 34, 86, 0.7, [16, 16]], ["tocon", 140, 226, 1.2, [16, 16]]], "pantera": [["risco_selva", 272, 112, 1, [144, 64]], ["arbol_selva", 34, 112, 0.85, [16, 16]], ["arbol_selva", 150, 104, 0.8, [16, 16]], ["palmera", 358, 172, 0.95, [16, 16]], ["palmera", 176, 254, 0.8, [16, 16]], ["arbol_selva", 350, 246, 0.8, [16, 16]], ["tronco_caido", 254, 236, 1.5, [32, 16]], ["roca_musgo_grande", 100, 250, 1, [32, 16]], ["boca_rio", 40, 192, 0.86, [48, 32]], ["piedras_vado", 112, 176, 0.9, null], ["roca_musgo", 186, 134, 0.9, null], ["roca_musgo", 356, 190, 0.8, null]], "panda": [["bambu", 30, 92, 0.95, [16, 16]], ["bambu", 54, 82, 0.85, [16, 16]], ["bambu", 78, 90, 0.95, [16, 16]], ["bambu", 102, 80, 0.8, [16, 16]], ["bambu", 126, 90, 0.9, [16, 16]], ["bambu", 32, 134, 0.8, [16, 16]], ["bambu", 352, 92, 0.9, [16, 16]], ["bambu", 330, 82, 0.8, [16, 16]], ["plataforma_panda", 104, 186, 1, [96, 24]], ["columpio_panda", 260, 118, 1, [48, 16]], ["pelota_bambu", 196, 168, 1, null], ["tronco_puente", 206, 228, 0.75, [48, 16]], ["roca_musgo", 352, 134, 0.9, null]], "sabana": [["acacia_alta", 112, 150, 1, [16, 16]], ["acacia_alta2", 246, 122, 0.9, [16, 16]], ["acacia", 48, 226, 0.75, [16, 16]], ["roca_rey", 312, 206, 0.7, [48, 16]], ["termitero", 372, 94, 1, [16, 16]], ["tronco_caido", 176, 266, 1.4, [32, 16]], ["acacia_alta", 470, 144, 0.92, [16, 16]], ["acacia", 634, 108, 0.55, [16, 16]], ["roca_arena", 388, 292, 1.4, [16, 16]], ["juncos", 640, 226, 0.9, null], ["juncos", 486, 306, 0.8, null], ["juncos", 388, 226, 0.75, null]], "elefantes-africanos": [["acacia", 384, 122, 1.1, [16, 16]], ["acacia", 414, 240, 0.65, [16, 16]], ["termitero", 312, 86, 0.9, [16, 16]], ["roca_rey", 268, 172, 0.65, [48, 16]], ["tronco_caido", 256, 250, 1.3, [32, 16]], ["bano_tierra", 350, 190, 1, null], ["juncos", 252, 112, 0.9, null], ["juncos", 40, 230, 0.8, null]], "elefantes-asiaticos": [["arbol_selva", 58, 108, 0.95, [16, 16]], ["arbol_selva", 116, 86, 0.7, [16, 16]], ["bambu", 164, 82, 0.85, [16, 16]], ["bambu", 188, 92, 0.7, [16, 16]], ["palmera", 36, 216, 0.9, [16, 16]], ["palmera", 262, 238, 0.75, [16, 16]], ["tronco_caido", 362, 262, 1.4, [32, 16]], ["roca_musgo_grande", 118, 186, 0.9, [32, 16]], ["bano_tierra", 206, 208, 1, null], ["juncos", 210, 136, 0.9, null], ["juncos", 288, 204, 0.8, null]], "pinguinos": [["nidos_nieve", 178, 78, 0.8, [64, 16]], ["risco_hielo", 284, 80, 1, [112, 48]], ["tobogan_hielo", 380, 76, 1, [32, 16]], ["pino_nevado", 38, 92, 0.9, [16, 16]], ["pino_nevado", 70, 78, 0.65, [16, 16]], ["pino_nevado", 34, 236, 0.7, [16, 16]], ["placa_hielo", 350, 196, 0.95, null], ["placa_hielo", 220, 220, 0.7, null], ["roca_nieve", 122, 200, 1.1, null], ["roca_nieve_alta", 128, 140, 1.1, null]], "ovejas": [["loma_ovejas", 104, 152, 1, [80, 32]], ["arbol", 34, 88, 0.7, [16, 16]], ["refugio", 206, 82, 0.95, [48, 16]], ["fardos", 304, 110, 1, [48, 16]], ["arbol", 350, 206, 0.95, [16, 16]], ["salto_troncos", 252, 172, 1, [32, 16]], ["pelota_lana", 182, 172, 0.9, null], ["abrevadero", 290, 224, 0.9, [16, 16]], ["girasoles", 32, 206, 0.7, [16, 16]]], "estanque": [["juncos", 36, 100, 0.95, null], ["juncos", 300, 120, 0.9, null], ["juncos", 38, 190, 0.8, null], ["nenufar", 100, 96, 0.7, null], ["nenufar", 236, 188, 0.65, null], ["nenufar", 252, 92, 0.6, null], ["arbol", 366, 110, 0.95, [16, 16]], ["tronco_caido", 340, 226, 1.2, [32, 16]], ["roca_musgo", 302, 206, 0.9, null], ["girasoles", 390, 176, 0.7, [16, 16]]], "establo": [["refugio", 66, 108, 1.3, [64, 16]], ["abrevadero", 156, 124, 1, [16, 16]], ["arbol", 408, 116, 0.95, [16, 16]], ["arbol", 38, 262, 0.8, [16, 16]], ["barril", 116, 112, 1, [16, 16]], ["calabaza", 330, 98, 1, [16, 16]], ["calabaza", 352, 106, 0.8, [16, 16]], ["tocon", 300, 244, 1.3, [16, 16]], ["girasoles", 414, 214, 0.75, [16, 16]]], "cerdos": [["barrizal", 196, 150, 1, null], ["refugio", 58, 100, 1.15, [48, 16]], ["barril", 110, 94, 1, [16, 16]], ["abrevadero", 252, 84, 0.95, [16, 16]], ["rascador", 312, 124, 1, [32, 16]], ["tronco_hueco", 54, 200, 1, [32, 16]], ["pelota_cerdos", 116, 216, 0.9, null], ["manzanas", 300, 214, 1, [32, 16]], ["espantapajaros", 326, 176, 0.8, [16, 16]], ["calabaza", 232, 222, 1, [16, 16]], ["calabaza", 250, 228, 0.8, [16, 16]]]};
for (const e of enclosures) for (const [n, x, y, , b] of DENTRO[e.penId]) prop(n, e.x * T + x, e.y * T + y, { block: b, flat: n === 'nenufar' || n === 'placa_hielo' });
// Parque.
// La fuente animada en el centro de la plaza (80x64): su isla de césped es del mismo tamaño, así que su bloqueo
// (sólida: la cuidadora no se mete en el agua) no tapa camino.
pprop('fountain', (ISLAND.x0 + ISLAND.x1 + 1) / 2 * T, (ISLAND.y1 + 1) * T, { block: [80, 64], solid: true });
// Plaza: una farola en cada esquina recortada y dos bancos a cada lado, en el césped junto al borde.
// Arriba van en la casilla de debajo de la esquina (también recortada): en la esquina misma la farola, que mide
// 3 de alto, se montaría sobre la valla de los leones y de las cabras.
for (const [x, y] of [[PLAZA.x0, PLAZA.y0 + 1], [PLAZA.x1, PLAZA.y0 + 1]]) lampAt(x + OX, y + OY);
// Abajo, en la casilla de al lado de la esquina, con el farol hacia la plaza: la izquierda mira a la derecha (D) y
// la derecha, volteada, a la izquierda (B) (David, 2026-11-08).
prop('lamp', (PLAZA.x0 + 1 + OX + 1) * T, (PLAZA.y1 + OY + 1) * T);
prop('lamp', (PLAZA.x1 - 1 + OX + 1) * T, (PLAZA.y1 + OY + 1) * T, { flip: true });
// El de arriba a la derecha quedaba bajo la clínica: baja 1 casilla y se queda junto a su puerta.
for (const [x, y] of [[PLAZA.x0 - 2, PLAZA.y0 + 2], [PLAZA.x0 - 2, PLAZA.y1 - 2], [PLAZA.x1 + 1, PLAZA.y0 + 3], [PLAZA.x1 + 1, PLAZA.y1 - 2]]) {
  pprop('bench', (x + 1) * T, (y + 1) * T);
}
// Cartel de cada recinto junto a su puerta (a la izquierda del camino que sale de ella) y cartel de zona a la
// entrada de cada zona de fuera.
for (const e of enclosures) {
  const bottom = e.gateRow === e.y + e.eh - 1;
  at('sign', e.gateX - 1, bottom ? e.gateRow + 1 : e.gateRow - 1);
}
at('sign-zone', ...cesped(SPINE + 2, NORTH + 3), { zone: 'sabana' });
at('sign-zone', ...cesped(RING_L - 2, MID - 1), { zone: 'polo' });
at('sign-zone', ...cesped(RING_R + 2, MID - 1), { zone: 'granja' });
// Jardín dentro de la U, como lo dibujó David: cerezos a los dos lados, por dentro del pasillo, y arbustos de
// flores rosas en medio. Solo decora.
for (const [name, x, y] of [
  ['cherry-tree', U.x0 + 4, 16], ['cherry-tree', U.x0 + 4, 19], ['cherry-tree', U.x0 + 4, 22],
  ['cherry-tree', U.x1 - 4, 16], ['cherry-tree', U.x1 - 4, 19], ['cherry-tree', U.x1 - 4, 22],
  ['pink-star', U.x0 + 6, 16], ['pink-star', U.x0 + 6, 18], ['pink-star', U.x0 + 6, 20], ['pink-star', U.x0 + 6, 22],
]) at(name, x, y);
at('bench', MIRADOR.x, MIRADOR.y);      // de espaldas a nosotros, mirando la cascada

// Entrada: una farola a cada lado del camino nada más pasar el portón, con el farol hacia el camino (David,
// 2026-11-08: la que salía detrás del portón no pegaba). Con ellas, el reparto de abajo ya no pone otra allí.
// Una casilla apartadas del camino, como las de los cruces: el farol cuelga sobre el césped de su borde.
prop('lamp', (CX - 3 + OX + 1) * T, (PH + OY + 1) * T);
prop('lamp', (CX + 3 + OX + 1) * T, (PH + OY + 1) * T, { flip: true });

// Farolas por todo el zoo (David, 2026-11-06: «si hay farolas en la plaza, hay que poner más por los caminos»).
// Se reparten solas: recorriendo los caminos, donde no hay ninguna farola a 7 casillas se pone una en el césped
// de al lado, fuera de los recintos, lejos del muro y sin pegarse a otro adorno.
{
  const isPath = isPathTile;
  const tileOf = (o) => ({ x: Math.floor((o.x - 1) / T), y: Math.floor((o.y - 1) / T) });
  const props = objects.filter((o) => o.type === 'prop').map(tileOf);
  const lamps = objects.filter((o) => o.type === 'prop' && o.properties[0].value.startsWith('lamp')).map(tileOf);
  const pens = enclosures.map((e) => ({ x0: e.x, y0: e.y, x1: e.x + e.ew - 1, y1: e.y + e.eh - 1 }));
  // El acuario cuenta como un recinto más: ninguna farola delante de su fachada (2.13.0).
  pens.push({ x0: AQUARIUM.x - 1, y0: AQUARIUM.y, x1: AQUARIUM.x + AQUARIUM.w, y1: AQUARIUM.y + AQUARIUM.h - 1 });
  const board = objects.find((o) => o.type === 'tablon');
  const boardStand = { x: Math.floor(board.x / T), y: Math.floor(board.y / T) - 1 };
  const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
  const free = (x, y) =>
    // Con su dibujo (2x3 casillas) lejos del muro: a la derecha cabe del todo, arriba no toca la fila del muro.
    x >= 2 && x + 1 <= W - 3 && y >= 4 && y <= H - 3 &&
    data[y * W + x] === GRASS &&
    !(x > U.x0 + 2 && x < U.x1 - 2 && y > U.top + 2 && y < NORTH) && // el jardín de la U es solo de flores
    // Ni dentro de un recinto ni con su valla encima: el dibujo mide 3 de alto y el brazo sale hacia un lado.
    !pens.some((r) => x + 1 >= r.x0 && x <= r.x1 && y >= r.y0 && y - 2 <= r.y1) && // ocupa su casilla y la de la derecha
    !props.some((p) => cheb(p, { x, y }) <= 2) &&
    cheb(boardStand, { x, y }) > 1;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!isPath(x, y) || lamps.some((l) => cheb(l, { x, y }) <= 7)) continue;
      const spot = [[0, -1], [-1, 0], [1, 0], [0, 1]].map(([dx, dy]) => ({ x: x + dx, y: y + dy })).find((c) => free(c.x, c.y));
      if (!spot) continue;
      lampAt(spot.x, spot.y);
      lamps.push(spot);
      props.push(spot);
    }
  // Segunda pasada: los tramos que quedaron lejos de toda farola (puertas entre vallas) la buscan a 3 casillas
  // del camino, en el césped que dejen libre.
  const touchesPath = (c) => [-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => isPath(c.x + dx, c.y + dy)));
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!isPath(x, y) || lamps.some((l) => cheb(l, { x, y }) <= 8)) continue;
      const near = [];
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) near.push({ x: x + dx, y: y + dy });
      const spot = near
        .filter((c) => free(c.x, c.y) && touchesPath(c))
        .sort((a, b) => cheb(a, { x, y }) - cheb(b, { x, y }))[0];
      if (!spot) continue;
      lampAt(spot.x, spot.y);
      lamps.push(spot);
      props.push(spot);
    }
}

// Muro del parque (madera sobre piedra) alrededor de todo, con el portón abajo, donde acaba el camino central.
const gatePx = (CX + OX) * T + T / 2;
for (let x = 0; x < W * T; x += 32) prop('park-wall', x + 16, 2 * T);
// Abajo, los tramos (32 px) salen de los dos lados del portón (64 px), pegados a él: en la rejilla fija de 32 px
// quedaba un hueco de media pieza junto al portón (David, 2026-11-08).
const GATE_HALF = 32;
for (let x = gatePx - GATE_HALF - 16; x > -16; x -= 32) prop('park-wall', x, H * T);
for (let x = gatePx + GATE_HALF + 16; x < W * T + 16; x += 32) prop('park-wall', x, H * T);
for (let y = 3; y <= H - 3; y++) {
  prop('park-wall-side', T, y * T);
  prop('park-wall-side', (W - 1) * T, y * T);
}
prop('park-gate', gatePx, H * T);

objects.push({
  id: nextId++, name: 'inicio', type: 'punto', point: true,
  x: (CX + OX) * T + T / 2, y: (RING_B + 4) * T + T / 2, width: 0, height: 0, rotation: 0, visible: true,
});

// El cartel redondo del acuario, que al ser un edificio no tiene cerca: el mapa dice de quién es. A la derecha del camino de su puerta (David,
// 2026-12-28), entre el arbusto y las flores del parque en 3D. El último, para no mover el reparto de las farolas ni los demás números.
prop('sign', 380, (AQUARIUM.y + AQUARIUM.h + 3) * T, { pen: 'acuario' });

// Donde quedaría metida en un dibujo (detrás de la roca de los leones, de un refugio, de la fuente…) no se pisa (David, 2026-12-29). Sale de lo que
// ocupa cada pieza (`tapada.ts`), no de una lista: si cambia el parque, se vuelve a medir con `medir-cuerpos.py` y se rehace el mapa. En los caminos
// la casilla pasa a césped; en las jaulas se cierra con `tapa`, que no tiene dibujo, y tampoco entran los animales. Va al final: no mueve nada.
{
  const macizas = [...PUESTAS, ...fachadas(objects)];
  const metida = (x, y) => casillaTapada(x, y, macizas, T) > TAPADA;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (data[y * W + x] === PATH && metida(x, y)) data[y * W + x] = GRASS;
  const value = (o, name) => o.properties?.find((q) => q.name === name)?.value;
  const cerradas = objects.flatMap((o) => {
    if (o.type === 'agua') return [{ agua: true, x0: o.x, y0: o.y, x1: o.x + o.width, y1: o.y + o.height }];
    const [w, h] = [value(o, 'blockW'), value(o, 'blockH')];
    return w ? [{ x0: o.x - w / 2, y0: o.y - h, x1: o.x + w / 2, y1: o.y }] : [];
  });
  const tapa = (x, y, r) => (x + 0.5) * T >= r.x0 && (x + 0.5) * T <= r.x1 && (y + 0.5) * T >= r.y0 && (y + 0.5) * T <= r.y1;
  const yaCerrada = (x, y) => cerradas.some((r) => tapa(x, y, r));
  const enAgua = (x, y) => cerradas.some((r) => r.agua && tapa(x, y, r));
  for (const e of enclosures) {
    const dentro = (x, y) => x > e.x && x < e.x + e.ew - 1 && y > e.y && y < e.y + e.eh - 1;
    const libre = (x, y) => dentro(x, y) && !metida(x, y) && !yaCerrada(x, y);
    // Lo que se alcanza desde la puerta: un hueco que se quede aislado detrás de lo cerrado se cierra también.
    const paso = e.gateRow === e.y ? 1 : -1;
    const llega = new Set();
    const cola = [e.gateX, e.gateX + 1].map((x) => [x, e.gateRow + paso]).filter(([x, y]) => libre(x, y));
    for (const [x, y] of cola) {
      if (llega.has(`${x},${y}`)) continue;
      llega.add(`${x},${y}`);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (libre(x + dx, y + dy)) cola.push([x + dx, y + dy]);
    }
    for (let y = e.y + 1; y < e.y + e.eh - 1; y++)
      for (let x = e.x + 1; x < e.x + e.ew - 1; x++) {
        // También la que ya cierra a medias una roca, si no tiene al lado ninguna que se alcance: por la rendija cabría un animal.
        const vecina = (cx) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => llega.has(`${cx + dx},${y + dy}`));
        const cerrar = (cx) => dentro(cx, y) && !llega.has(`${cx},${y}`) && !enAgua(cx, y) && (!yaCerrada(cx, y) || !vecina(cx));
        if (!cerrar(x)) continue;
        const x0 = x;
        while (cerrar(x + 1)) x++;
        prop('tapa', ((x0 + x + 1) / 2) * T, (y + 1) * T, { block: [(x - x0 + 1) * T, T] });
      }
  }
}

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
    firstgid: 1, name: 'placeholder', image: '../tiles/placeholder.png', imagewidth: T * 5, imageheight: T,
    tilewidth: T, tileheight: T, tilecount: 5, columns: 5, margin: 0, spacing: 0,
    tiles: [{ id: PATH - 1, properties: walkable }, { id: GATE - 1, properties: walkable }],
  }],
};

const out = resolve(dirname(fileURLToPath(import.meta.url)), '../public/assets/maps/zoo-grande.tmj');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(map, null, 1) + '\n');
console.log('Mapa generado en', out);
