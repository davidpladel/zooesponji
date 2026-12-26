import * as Phaser from 'phaser';
import { aquariumKey, getArt } from '../art/art';
import { depthForY } from '../core/depth';
import type { GameState } from '../core/economy';
import type { AquariumInfo } from '../core/tiledmap';
import { AQUARIUM_PEN, PENS } from '../data/pens';
import type { Rect } from '../core/interaction';
import { addPillButton } from '../ui/widgets';
import { parkPiece } from './Park3d';
import { placeSign } from './placeSigns';
import { facadeOf, standUp } from './standing';

const OUTLINE = 0x414040;
const WALL = 0xe6e9ec;
const WALL_SHADE = 0xc9ced4;
const GLASS = 0x1f3f73;
const GLASS_LIGHT = 0x2f5d9e;
const FRAME = 0xb8c7d9;
const DOOR_GLASS = 0x6fa8dc;
const DOLPHIN = 0x8ecbf0;
const DOLPHIN_DARK = 0x4f8fbf;
const BELLY = 0xf4fbff;

/** Delfín saltando (de lado, mirando a la derecha), a píxeles: `#` cuerpo, `b` tripa, `o` ojo, `d` aleta. */
export const DOLPHIN_ART = [
  '..........dd..........',
  '.........ddd..........',
  '....######dd######....',
  '..##########d#######..',
  '.###########o########.',
  '##########bbbbbb######',
  'dd#####bbbbbbbbbbb###.',
  'ddd##bbbbbbbbb......##',
  'dd...bbbbbb...........',
];

/**
 * El acuario en el mapa (2.13.0): un edificio moderno de cristal azul oscuro con rejilla clara, paredes gris
 * claro, puerta de cristal y un delfín saltando encima (en lugar de la palabra: sin texto en el mundo).
 * Mientras no se compra, el candado con su precio, como la clínica. Si existe el arte final (`acuario-fuera`),
 * se usa la imagen en vez del dibujo.
 */
export class AquariumBuilding {
  private readonly lock: Phaser.GameObjects.Container;

  /** Lo que se ve del edificio: tocarlo lleva a su puerta. */
  readonly facade: Rect;

  constructor(
    scene: Phaser.Scene,
    readonly info: AquariumInfo,
    state: GameState,
    zoom = 1,
  ) {
    const { x, y, width: w, height: h } = info;
    const art = getArt();
    this.facade = facadeOf(info);
    const front3d = parkPiece(scene, 'acuario_fachada', x + w / 2, y + h);
    if (front3d) {
      this.facade = facadeOf(info, front3d);
    } else if (art?.acuario?.fachada) {
      const front = standUp(scene.add.image(x + w / 2, y + h, aquariumKey('fachada'))).setOrigin(0.5, 1).setDepth(depthForY(y + h));
      this.facade = facadeOf(info, front);
    } else {
      this.paint(scene, info);
    }
    const cost = PENS[AQUARIUM_PEN].cost ?? 0;
    // El candado, delante de la puerta.
    this.lock = placeSign(standUp(addPillButton(scene, (info.door.x + info.doorWidth / 2) * 16, y + h + 6, 48 * zoom, 15 * zoom, { color: 'gray', icon: 'lock', coin: String(cost) })))
      .setScale(1 / zoom)
      .setVisible(state.counts[AQUARIUM_PEN] === 0);
  }

  get locked(): boolean {
    return this.lock.visible;
  }

  private paint(scene: Phaser.Scene, info: AquariumInfo): void {
    const { x, y, width: w, height: h } = info;
    const g = standUp(scene.add.graphics(), y + h).setDepth(depthForY(y + h));
    const roofH = 10;
    const glassTop = y + roofH + 26;
    // Sombra en el suelo.
    g.fillStyle(0x000000, 0.18).fillRect(x + 3, y + h - 2, w - 2, 4);
    // Cuerpo: paredes gris claro con el lado derecho más oscuro.
    g.fillStyle(OUTLINE).fillRect(x + 1, y + roofH - 1, w - 2, h - roofH + 1);
    g.fillStyle(WALL).fillRect(x + 2, y + roofH, w - 4, h - roofH - 1);
    g.fillStyle(WALL_SHADE).fillRect(x + w - 12, y + roofH, 10, h - roofH - 1);
    // Tejado plano con cornisa.
    g.fillStyle(OUTLINE).fillRect(x, y + 2, w, roofH);
    g.fillStyle(0x9aa7b4).fillRect(x + 1, y + 3, w - 2, roofH - 2);
    g.fillStyle(0xd5dde5).fillRect(x + 1, y + 3, w - 2, 2);
    // Fachada de cristal azul oscuro con rejilla de marcos claros (deja sitio arriba para el delfín).
    const gx = x + 8;
    const gw = w - 16;
    const gh = y + h - 4 - glassTop;
    g.fillStyle(OUTLINE).fillRect(gx - 1, glassTop - 1, gw + 2, gh + 2);
    g.fillStyle(GLASS).fillRect(gx, glassTop, gw, gh);
    for (let i = 0; i < 6; i++) g.fillStyle(GLASS_LIGHT).fillRect(gx + 4 + i * 22, glassTop + 3, 6, Math.max(4, gh - 30));
    g.fillStyle(FRAME);
    for (let fx = gx + 18; fx < gx + gw; fx += 18) g.fillRect(fx, glassTop, 2, gh);
    for (let fy = glassTop + 18; fy < glassTop + gh; fy += 18) g.fillRect(gx, fy, gw, 2);
    // Puerta de cristal grande sobre las 2 casillas de la puerta del mapa.
    const doorX = info.door.x * 16;
    const doorW = info.doorWidth * 16;
    g.fillStyle(OUTLINE).fillRect(doorX - 1, y + h - 30, doorW + 2, 30);
    g.fillStyle(FRAME).fillRect(doorX, y + h - 29, doorW, 29);
    g.fillStyle(DOOR_GLASS).fillRect(doorX + 2, y + h - 27, doorW / 2 - 3, 27).fillRect(doorX + doorW / 2 + 1, y + h - 27, doorW / 2 - 3, 27);
    g.fillStyle(0xffffff, 0.6).fillRect(doorX + 4, y + h - 25, 2, 10).fillRect(doorX + doorW / 2 + 3, y + h - 25, 2, 10);
    // El delfín saltando encima de la puerta, en la pared: se reconoce de lejos y no hay que leer.
    const px = 2;
    const artW = DOLPHIN_ART[0]!.length * px;
    const ax = doorX + doorW / 2 - artW / 2;
    const ay = y + roofH + 4;
    // Con el dibujo del delfín (provisional o el de David), el letrero es ese delfín saltando.
    if (scene.textures.exists(aquariumKey('delfin'))) {
      standUp(scene.add.image(doorX + doorW / 2, ay + 13, aquariumKey('delfin'), 5), y + h).setDepth(depthForY(y + h) + 0.1);
      return;
    }
    DOLPHIN_ART.forEach((row, ry) => {
      [...row].forEach((c, rx) => {
        if (c === '.') return;
        const color = c === 'b' ? BELLY : c === 'o' ? OUTLINE : c === 'd' ? DOLPHIN_DARK : DOLPHIN;
        g.fillStyle(color).fillRect(ax + rx * px, ay + ry * px, px, px);
      });
    });
    // Unas gotas saliendo del agua bajo el delfín.
    g.fillStyle(DOLPHIN).fillRect(ax - 4, ay + 16, 2, 2).fillRect(ax + artW + 2, ay + 14, 2, 2).fillRect(ax + artW + 6, ay + 18, 2, 2);
  }

  /** Recién comprado: el candado se va. */
  sync(state: GameState): void {
    if (state.counts[AQUARIUM_PEN] === 0 || !this.lock.visible) return;
    this.lock.scene.tweens.add({ targets: this.lock, scale: this.lock.scale * 1.8, alpha: 0, duration: 400, onComplete: () => this.lock.setVisible(false) });
  }
}

/** El delfín del letrero sin el edificio, en una textura (icono del acuario en el mapa del zoo). */
export function dolphinSignTexture(scene: Phaser.Scene): string {
  const key = 'acuario-letrero-delfin';
  if (scene.textures.exists(key)) return key;
  const w = DOLPHIN_ART[0]!.length;
  const canvas = scene.textures.createCanvas(key, w, DOLPHIN_ART.length);
  if (!canvas) throw new Error(`No se pudo crear ${key}`);
  const ctx = canvas.getContext();
  const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
  DOLPHIN_ART.forEach((row, y) =>
    [...row].forEach((c, x) => {
      if (c === '.') return;
      ctx.fillStyle = hex(c === 'b' ? BELLY : c === 'o' ? OUTLINE : c === 'd' ? DOLPHIN_DARK : DOLPHIN);
      ctx.fillRect(x, y, 1, 1);
    }),
  );
  canvas.refresh();
  return key;
}
