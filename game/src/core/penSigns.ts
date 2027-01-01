import { isPenId } from '../data/pens';
import type { Rect } from './interaction';
import { MEDALLION } from './medallion';
import type { Vec } from './movement';
import type { Park3dArt } from './park3d';
import { isZoneId, type SignRef } from './signPages';
import { readEnclosures, readProps, type EnclosureInfo, type PropInfo, type TiledMap } from './tiledmap';
import { besideStanding } from './vista';

/** Algo de pie que se puede tocar: dónde pisa y lo que mide (px del mapa). */
export interface StandingSpot {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Un cartel del zoo que se puede tocar, y de quién es. */
export interface SignSpot extends StandingSpot {
  ref: SignRef;
}

/** Un tablero con el mapa del zoo dibujado, de los que hay por los caminos: tocarlo abre el mapa. */
export interface MapBoard extends StandingSpot {
  id: 'entrada' | 'cascada' | 'mar' | 'granja';
}

/** Alto total del cartel redondo de siempre (medallón y poste), en px. */
export const MEDALLION_HEIGHT = MEDALLION.size + MEDALLION.post - 2;
/** Lo que mide el cartel de zona de siempre, con el nombre encima. */
const ZONE_SIZE = { width: 24, height: 26 };
/** Alrededor del cartel también vale, si ahí no hay otra cosa que tocar. */
export const SIGN_MARGIN = 4;

function nearestEnclosure(enclosures: readonly EnclosureInfo[], x: number, y: number): EnclosureInfo | null {
  let best: EnclosureInfo | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const e of enclosures) {
    const d = Math.hypot(e.x + e.width / 2 - x, e.y + e.height / 2 - y);
    if (d < bestDistance) {
      best = e;
      bestDistance = d;
    }
  }
  return best;
}

/** De qué recinto o zona es un cartel del mapa: lo que diga él o, si no dice nada, el recinto que tiene más cerca. Null si no es un cartel. */
export function signOf(p: PropInfo, enclosures: readonly EnclosureInfo[]): SignRef | null {
  if (p.prop === 'sign-zone') return p.zone && isZoneId(p.zone) ? { kind: 'zone', id: p.zone } : null;
  if (p.prop !== 'sign') return null;
  const id = p.pen ?? nearestEnclosure(enclosures, p.x, p.y)?.penId;
  return id && isPenId(id) ? { kind: 'pen', id } : null;
}

const same = (a: SignRef, b: SignRef): boolean => a.kind === b.kind && a.id === b.id;

/** Los carteles del zoo. Con el parque en 3D puesto, cada uno donde lo ha dibujado Blender, que a los de zona los aparta un poco. */
export function readSigns(map: TiledMap, park: Pick<Park3dArt, 'puestos' | 'piezas' | 'porPx'> | null = null): SignSpot[] {
  const enclosures = readEnclosures(map);
  const drawn = (park?.puestos ?? []).flatMap((s): SignSpot[] => {
    const piece = park!.piezas[s.p]!;
    const size = { x: s.x, y: s.y, width: piece.w / park!.porPx, height: piece.py / park!.porPx };
    if (s.rol === 'cartel' && s.de && isPenId(s.de)) return [{ ref: { kind: 'pen', id: s.de }, ...size }];
    if (s.rol === 'zona' && s.de && isZoneId(s.de)) return [{ ref: { kind: 'zone', id: s.de }, ...size }];
    return [];
  });
  return readProps(map).flatMap((p): SignSpot[] => {
    const ref = signOf(p, enclosures);
    if (!ref) return [];
    const size = ref.kind === 'zone' ? ZONE_SIZE : { width: MEDALLION.size, height: MEDALLION_HEIGHT };
    return [drawn.find((d) => same(d.ref, ref)) ?? { ref, x: p.x, y: p.y, ...size }];
  });
}

export const MAP_BOARD = 'tablero_mapa';

/** Los tableros con el mapa, donde los puso Blender: uno en cada punta del parque, y de ahí su nombre. Con el parque de siempre no hay. */
export function readMapBoards(park: Pick<Park3dArt, 'puestos' | 'piezas' | 'porPx'> | null, mapWidth: number, mapHeight: number): MapBoard[] {
  const piece = park?.piezas[MAP_BOARD];
  if (!park || !piece) return [];
  return (park.puestos ?? [])
    .filter((s) => s.p === MAP_BOARD)
    .map(({ x, y }) => ({
      id: x < mapWidth / 4 ? 'mar' : y < mapHeight / 2 ? 'cascada' : x > (mapWidth * 2) / 3 ? 'granja' : 'entrada',
      x,
      y,
      width: piece.w / park.porPx,
      height: piece.py / park.porPx,
    }));
}

/** Su caja, de pie, en las medidas del cartel (`besideStanding` pasa a ellas el dedo). */
export const signBox = (s: StandingSpot): Rect => ({ x: s.x - s.width / 2, y: s.y - s.height, width: s.width, height: s.height });

/** El cartel que hay bajo el dedo, o a `margin` px; entre dos, el más cercano. */
export function signAt<T extends StandingSpot>(signs: readonly T[], at: Vec, ratio: number, margin = 0): T | null {
  let best: T | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const sign of signs) {
    const p = besideStanding(at, sign.y, ratio);
    const box = signBox(sign);
    if (p.x < box.x - margin || p.x > box.x + box.width + margin || p.y < box.y - margin || p.y > box.y + box.height + margin) continue;
    const d = Math.hypot(p.x - sign.x, p.y - (box.y + box.height / 2));
    if (d < bestDistance) {
      best = sign;
      bestDistance = d;
    }
  }
  return best;
}
