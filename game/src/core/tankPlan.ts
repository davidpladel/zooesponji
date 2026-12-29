/** Los dibujos de la pecera en 3D y cómo se reparten por la pantalla (sin Phaser). Los escribe `art-work/interiores-3d/acuario` en `pecera.json`. */

export interface TankImage {
  file: string;
  width: number;
  height: number;
}

export interface TankSheet {
  file: string;
  frameWidth: number;
  frameHeight: number;
  frames: string[];
}

/** La hoja de un delfín: la grande, la pequeña del cristal de la sala y dónde cae el morro en cada dibujo que toca un juguete. */
export interface DolphinSheet extends TankSheet {
  mini: TankSheet;
  morro: Record<string, [number, number]>;
}

export const LAYERS = ['aire', 'fondo', 'superficie', 'coral_izq', 'coral_der', 'alga1', 'alga2', 'alga3'] as const;
export type Layer = (typeof LAYERS)[number];

/** Un alga: `x` y `alto`, en parte del ancho y del alto del agua. */
interface Weed {
  pieza: Layer;
  x: number;
  alto: number;
}

export interface TankArt {
  delfines: Record<string, DolphinSheet>;
  capas: Record<Layer, TankImage>;
  /** Tres cuadros seguidos: la pelota y las dos mitades del aro. */
  juguetes: TankImage & { lado: number; orden: string[] };
  /** El cristal de la sala, ya montado. */
  cristal: TankImage;
  /** El de la izquierda y el de la derecha no son iguales. */
  corales: { alto: number; ancho_max: number };
  corales_der: { alto: number; ancho_max: number };
  algas: Weed[];
  /** Los peces de fondo, uno por cuadro; `ancho`, en parte de lo ancho que se ve el mar. */
  peces: TankSheet & { ancho: Record<string, number> };
}

type Loose = Record<string, unknown>;
const isObject = (v: unknown): v is Loose => typeof v === 'object' && v !== null && !Array.isArray(v);
const isSize = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;
const isNames = (v: unknown): v is string[] => Array.isArray(v) && v.length > 0 && v.every((n) => typeof n === 'string');
const isImage = (v: unknown): v is TankImage => isObject(v) && typeof v.file === 'string' && isSize(v.width) && isSize(v.height);
const isSheet = (v: unknown): v is TankSheet => isObject(v) && typeof v.file === 'string' && isSize(v.frameWidth) && isSize(v.frameHeight) && isNames(v.frames);
const isTip = (v: unknown): boolean => Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === 'number' && Number.isFinite(n));

/** Los dibujos, o null si falta algo: no se mezclan nuevos y viejos. */
export function parseTank(value: unknown): TankArt | null {
  if (!isObject(value)) return null;
  const { delfines, capas, juguetes, cristal, corales, corales_der, algas, peces } = value;
  if (!isObject(delfines) || !delfines.delfin || !Object.values(delfines).every((d) => isSheet(d) && isSheet((d as unknown as Loose).mini) && isObject((d as unknown as Loose).morro) && Object.values((d as unknown as Loose).morro as Loose).every(isTip))) return null;
  if (!isObject(capas) || !LAYERS.every((l) => isImage(capas[l])) || !isImage(cristal)) return null;
  if (!isImage(juguetes) || !isSize((juguetes as unknown as Loose).lado) || !isNames((juguetes as unknown as Loose).orden)) return null;
  if (![corales, corales_der].every((c) => isObject(c) && isSize(c.alto) && isSize(c.ancho_max))) return null;
  if (!isSheet(peces) || !isObject((peces as unknown as Loose).ancho) || !peces.frames.every((f) => isSize((peces as TankArt['peces']).ancho[f]))) return null;
  if (!Array.isArray(algas) || !algas.every((a) => isObject(a) && LAYERS.includes(a.pieza as Layer) && isSize(a.x) && isSize(a.alto))) return null;
  return value as unknown as TankArt;
}

/** Una capa en su sitio: (x, y) es el centro de su lado de abajo. */
export interface Placed {
  layer: Layer;
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * La pecera en `width` x `height` con el agua desde `surface`: el aire y el fondo cubren su parte sin deformarse, los corales van pegados a las
 * esquinas (también de pie) y las algas, detrás de ellos.
 */
export function placeTank(art: TankArt, width: number, height: number, surface: number): Placed[] {
  const water = height - surface;
  const cover = (layer: Layer, bottom: number, tall: number): Placed => {
    const { width: w, height: h } = art.capas[layer];
    const k = Math.max(width / w, tall / h);
    return { layer, x: width / 2, y: bottom, w: w * k, h: h * k };
  };
  const coral = (layer: Layer, right: boolean): Placed => {
    const { width: w, height: h } = art.capas[layer];
    const { alto, ancho_max } = right ? art.corales_der : art.corales;
    const k = Math.min((water * alto) / h, (width * ancho_max) / w);
    return { layer, x: right ? width - (w * k) / 2 : (w * k) / 2, y: height, w: w * k, h: h * k };
  };
  const weeds = art.algas.map(({ pieza, x, alto }): Placed => {
    const { width: w, height: h } = art.capas[pieza];
    // De pie no crecen con el alto del agua: se comerían el centro.
    const tall = Math.min(water, width * 0.8) * alto;
    const wide = (w * tall) / h;
    return { layer: pieza, x: Math.min(width - wide / 2, Math.max(wide / 2, width * x)), y: height, w: wide, h: tall };
  });
  return [cover('aire', surface, surface), cover('fondo', height, water), ...weeds, coral('coral_izq', false), coral('coral_der', true)];
}

/** Dónde empiezan los peces de fondo (en parte del ancho y del alto del agua) y hacia dónde van: dos parejas y cuatro sueltos, sin tapar el centro. */
const SHOAL: readonly [name: string, x: number, y: number, dir: 1 | -1][] = [
  ['amarillo', 0.3, 0.54, 1], ['amarillo', 0.34, 0.6, 1], ['rosa', 0.73, 0.2, -1], ['rosa', 0.77, 0.16, -1],
  ['azul', 0.8, 0.51, -1], ['menta', 0.62, 0.76, 1], ['payaso', 0.15, 0.66, 1], ['tortuga', 0.82, 0.34, -1],
];

export interface Fish {
  name: string;
  x: number;
  y: number;
  /** Ancho del cuadro. */
  w: number;
  dir: 1 | -1;
  /** Px por segundo: los pequeños, más deprisa que la tortuga. */
  speed: number;
}

/** Los peces de fondo de una pecera de `width` x `height` con el agua desde `surface`. */
export function placeFish(art: TankArt, width: number, height: number, surface: number): Fish[] {
  return SHOAL.flatMap(([name, x, y, dir]) => {
    const part = art.peces.ancho[name];
    if (!part) return [];
    const w = Math.max(width, height * 1.2) * part;
    return [{ name, x: width * x, y: surface + (height - surface) * y, w, dir, speed: width * (name === 'tortuga' ? 0.012 : 0.022) }];
  });
}

/** Va de lado a lado sin salirse: al llegar al borde se da la vuelta. */
export function swimFish(fish: Fish, width: number, ms: number): Fish {
  const [low, high] = [fish.w / 2, width - fish.w / 2];
  const x = fish.x + (fish.dir * fish.speed * ms) / 1000;
  return x > high ? { ...fish, x: high, dir: -1 } : x < low ? { ...fish, x: low, dir: 1 } : { ...fish, x };
}

/** Ancho y alto con que se pinta la hoja de un delfín que mide `width` de ancho. */
export const frameSize = (sheet: TankSheet, width: number): [number, number] => [Math.max(1, Math.round(width)), Math.max(1, Math.round((width * sheet.frameHeight) / sheet.frameWidth))];
