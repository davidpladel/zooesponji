import type * as Phaser from 'phaser';
import { ART_KEYS, animalKey, aquariumKey, idleFrame, key3d, lookOr, park3d } from '../art/art';
import { TEXTURES } from '../config';
import { MEDALLION, medallionAnimal, type Pixels } from '../core/medallion';
import type { PlanPlace } from '../core/zooPlan';
import { ANIMALS } from '../data/animals';
import { PENS, isBuildingPen } from '../data/pens';
import { dolphinSignTexture } from '../world/AquariumBuilding';
import { smooth } from './paint';
import { WOOD } from './theme';
import { fitted, parkCut, type Cut } from './parkCut';
import { clinicIconTexture, shopIconTexture } from './pixelArt';

/**
 * Iconos del mapa del zoo (2.13.0): la cara del animal del cartel de su recinto (sin el medallón), la tiendita, la
 * cruz, el delfín del letrero del acuario y la cuidadora. Con contorno oscuro para que se vean sobre el verde, y en
 * gris lo que aún no se tiene.
 */

const OUTLINE: [number, number, number] = [0x41, 0x40, 0x40];

function framePixels(scene: Phaser.Scene, key: string, frame?: number | string): Pixels | null {
  if (!scene.textures.exists(key)) return null;
  const f = scene.textures.getFrame(key, frame);
  const image = f?.source.image as CanvasImageSource | undefined;
  if (!f || !image) return null;
  const canvas = document.createElement('canvas');
  canvas.width = f.cutWidth;
  canvas.height = f.cutHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(image, f.cutX, f.cutY, f.cutWidth, f.cutHeight, 0, 0, f.cutWidth, f.cutHeight);
  const data = ctx.getImageData(0, 0, f.cutWidth, f.cutHeight);
  return { width: data.width, height: data.height, data: data.data };
}

/** Recorta lo transparente de alrededor. */
function trim(src: Pixels): Pixels {
  let x0 = src.width;
  let y0 = src.height;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < src.height; y++)
    for (let x = 0; x < src.width; x++) {
      if (src.data[(y * src.width + x) * 4 + 3]! === 0) continue;
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  if (x1 < 0) return src;
  const width = x1 - x0 + 1;
  const height = y1 - y0 + 1;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const from = ((y + y0) * src.width + x + x0) * 4;
      data.set(src.data.subarray(from, from + 4), (y * width + x) * 4);
    }
  return { width, height, data };
}

/** Textura con el dibujo, un contorno de 1 px alrededor y, si `gray`, en gris claro. */
function outlined(scene: Phaser.Scene, key: string, src: Pixels, gray: boolean): string {
  if (scene.textures.exists(key)) return key;
  const w = src.width + 2;
  const h = src.height + 2;
  const canvas = scene.textures.createCanvas(key, w, h);
  if (!canvas) throw new Error(`No se pudo crear ${key}`);
  const ctx = canvas.getContext();
  const image = ctx.createImageData(w, h);
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < src.width && y < src.height && src.data[(y * src.width + x) * 4 + 3]! > 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const sx = x - 1;
      const sy = y - 1;
      if (solid(sx, sy)) {
        const j = (sy * src.width + sx) * 4;
        let [r, g, b] = [src.data[j]!, src.data[j + 1]!, src.data[j + 2]!];
        if (gray) {
          const l = Math.round(0.3 * r + 0.59 * g + 0.11 * b);
          r = g = b = Math.round(150 + l * 0.35);
        }
        image.data.set([r, g, b, 255], i);
      } else if (solid(sx - 1, sy) || solid(sx + 1, sy) || solid(sx, sy - 1) || solid(sx, sy + 1)) {
        image.data.set([...OUTLINE, 255], i);
      }
    }
  ctx.putImageData(image, 0, 0);
  canvas.refresh();
  return key;
}

/** El tablón en pequeño, como en el zoo: dos postes y el tablero de madera con dos papeles clavados. */
function boardIconTexture(scene: Phaser.Scene): string {
  const key = 'plano-tablon';
  if (scene.textures.exists(key)) return key;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  g.fillStyle(0x414040).fillRect(4, 16, 5, 8).fillRect(19, 16, 5, 8);
  g.fillStyle(0x6b4423).fillRect(5, 16, 3, 7).fillRect(20, 16, 3, 7);
  g.fillStyle(0x414040).fillRoundedRect(0, 0, 28, 19, 3);
  g.fillStyle(0x8b5a2b).fillRoundedRect(1, 1, 26, 17, 2);
  g.fillStyle(0xfff6d8).fillRect(4, 4, 9, 11);
  g.fillStyle(0xd8f0ff).fillRect(15, 5, 9, 10);
  g.fillStyle(0xe03c31).fillCircle(8, 4, 1.5).fillCircle(19, 5, 1.5);
  g.generateTexture(key, 28, 24);
  g.destroy();
  return key;
}

/** La pieza del parque nuevo de ese sitio: la cara redonda del cartel de su jaula o la fachada. Null con el parque de siempre. */
function parkIcon(scene: Phaser.Scene, place: PlanPlace): Cut | null {
  const name = place === 'tienda' || place === 'clinica' ? `${place}_fachada` : place === 'tablon' || place === 'camino' ? 'tablon' : isBuildingPen(place) ? 'acuario_fachada' : `jaula_${place}`;
  return parkCut(scene, name);
}

/** Textura del icono de un sitio, o el emoji que lo representa si no hay dibujo cargado. `frame`: del parque nuevo, un recorte de su lámina, en color aunque esté cerrado. */
export function placeIcon(scene: Phaser.Scene, place: PlanPlace, locked: boolean): { texture: string; frame?: string } | { emoji: string } {
  const drawn = parkIcon(scene, place);
  if (drawn) return drawn;
  const suffix = locked ? 'gris' : 'color';
  if (place === 'tienda' || place === 'clinica') {
    const base = place === 'tienda' ? shopIconTexture(scene) : clinicIconTexture(scene);
    const src = framePixels(scene, base);
    return src ? { texture: outlined(scene, `plano-${place}-${suffix}`, src, locked) } : { emoji: place === 'tienda' ? '🏪' : '🐾' };
  }
  if (place === 'tablon' || place === 'camino') return { texture: boardIconTexture(scene) };
  if (isBuildingPen(place)) {
    // El delfín del letrero: el del dibujo si está cargado (fotograma 5, saltando), o el de píxeles.
    const art = framePixels(scene, aquariumKey('delfin'), 5);
    const src = art ? trim(art) : framePixels(scene, dolphinSignTexture(scene));
    return src ? { texture: outlined(scene, `plano-${place}-${suffix}`, src, locked) } : { emoji: '🐬' };
  }
  const species = PENS[place].residents[0]!.species;
  const frame = framePixels(scene, animalKey(lookOr(species, species)), idleFrame('down'));
  if (!frame) return { emoji: ANIMALS[species].emoji };
  return { texture: outlined(scene, `plano-${place}-${suffix}`, medallionAnimal(frame, MEDALLION.inner), locked) };
}

/** La cabeza de la cuidadora nueva en un círculo de papel con aro amarillo, de `size` px. Null sin su dibujo. Es lo de arriba de su primer dibujo de pie. */
function keeperHead(scene: Phaser.Scene, size: number): string | null {
  const sheet = key3d('cuidadora-parque');
  if (!scene.textures.exists(sheet)) return null;
  const D = Math.round(size);
  const key = `${sheet}-cabeza-${D}`;
  if (scene.textures.exists(key)) return key;
  const src = framePixels(scene, sheet, 0);
  const canvas = src && scene.textures.createCanvas(key, D, D);
  if (!canvas) return null;
  const body = trim(src);
  const small = document.createElement('canvas');
  small.width = body.width;
  small.height = body.height;
  small.getContext('2d')!.putImageData(new ImageData(body.data as Uint8ClampedArray<ArrayBuffer>, body.width, body.height), 0, 0);
  const ctx = canvas.getContext();
  const c = D / 2;
  const disc = (r: number, color: string): void => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.fill();
  };
  disc(c, WOOD.edge);
  disc(c * 0.96, WOOD.yellow);
  disc(c * 0.82, WOOD.paper);
  ctx.save();
  ctx.beginPath();
  ctx.arc(c, c, c * 0.82, 0, Math.PI * 2);
  ctx.clip();
  const head = body.height * 0.56;
  const k = (D * 0.86) / Math.max(body.width, head);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(small, 0, 0, body.width, head, c - (body.width * k) / 2, D * 0.94 - head * k, body.width * k, head * k);
  ctx.restore();
  canvas.refresh();
  smooth(scene, key);
  return key;
}

/** Con los menús nuevos, la cabeza de la cuidadora y, montada, la cara redonda de su caballo al lado. Null si falta el dibujo. */
export function keeperBadge(scene: Phaser.Scene, size: number, riding: boolean): { head: string; horse: string | null } | null {
  const head = keeperHead(scene, size);
  if (!head) return null;
  const cut = riding ? parkCut(scene, 'jaula_establo') : null;
  return { head, horse: cut && fitted(scene, cut, size * 0.8) };
}

/** La cuidadora de frente (y debajo el caballo de lado, que de frente casi no se ve, si va montada). */
export function keeperIcon(scene: Phaser.Scene, horseLook: string | null): { keeper: string; keeperFrame?: number; horse?: string; horseFrame?: number } {
  const art = scene.textures.exists(ART_KEYS.keeper);
  const keeper = art ? { keeper: ART_KEYS.keeper, keeperFrame: idleFrame('down') } : { keeper: TEXTURES.keeper };
  const dressed = key3d('cuidadora-parque');
  // A caballo sigue la de siempre, como en el zoo.
  if (!horseLook) return park3d() && scene.textures.exists(dressed) ? { keeper: dressed, keeperFrame: 0 } : keeper;
  const horse = animalKey(lookOr(horseLook, 'caballo'));
  return scene.textures.exists(horse) ? { ...keeper, horse, horseFrame: idleFrame('right') } : keeper;
}
