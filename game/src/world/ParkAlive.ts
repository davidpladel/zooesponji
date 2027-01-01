import * as Phaser from 'phaser';
import { park3dKey } from '../art/art';
import { depthForY, FLAT_DEPTH } from '../core/depth';
import { rectsOverlap, type Rect } from '../core/interaction';
import type { ParkLiveArt } from '../core/park3d';
import { alongLine, swimAt } from '../core/parkWind';
import { layFlat, standUp } from './standing';

const FOAM = 0xf0fcff;
/** Lo que corre cada tira del río, en px del mapa por segundo: a distinta velocidad parece agua, y no un dibujo que pasa. */
const FLOW = [16, 24] as const;
/** Ms que tarda una hoja en caer, y cada cuánto se suelta otra del mismo árbol. */
const LEAF_FALL_MS = 3600;
const LEAF_EVERY_MS = 8000;

/** `add` deja la pieza de la lámina con su apoyo y su tamaño, sin decir si va de pie. */
type AddPiece = (name: string, x: number, y: number) => Phaser.GameObjects.Image;

/** Quien pide menos movimiento en su móvil ve el parque quieto. */
export const wantsStill = (): boolean => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Lo que se mueve en el parque: río, cascada, patos, mariposas y hojas. Solo trabaja lo que se ve. */
export class ParkAlive {
  private readonly rivers: { strip: Phaser.GameObjects.TileSprite; area: Rect; speed: number; from: number }[] = [];
  private readonly falls: { water: Phaser.GameObjects.Image; spot: ParkLiveArt['cascadas'][number]; area: Rect; frames: number; fps: number }[] = [];
  private readonly ducks: { image: Phaser.GameObjects.Image; path: ParkLiveArt['patos'][number]; area: Rect }[] = [];
  private readonly butterflies: { image: Phaser.GameObjects.Image; home: ParkLiveArt['mariposas'][number]; area: Rect }[] = [];
  private readonly leaves: { image: Phaser.GameObjects.Image; from: ParkLiveArt['hojas'][number]; area: Rect; at: number }[] = [];
  private readonly fountains: { drops: Phaser.GameObjects.Graphics; spot: ParkLiveArt['fuentes'][number]; area: Rect }[] = [];
  /** Las ondas del agua (cascada y estelas), tumbadas. */
  private readonly ripples: Phaser.GameObjects.Graphics;
  readonly still = wantsStill();
  private drawn = false;

  constructor(
    scene: Phaser.Scene,
    live: ParkLiveArt,
    private readonly add: AddPiece,
    /** La lámina donde está cada dibujo: los de un mismo animalito pueden caer en dos. */
    private readonly pageOf: (name: string) => string,
  ) {
    const box = (x: number, y: number, rx: number, up: number, down = 12): Rect => ({ x: x - rx, y: y - up, width: rx * 2, height: up + down });
    for (const r of live.rios) {
      const [cos, sin] = [Math.abs(Math.cos(r.giro ?? 0)), Math.abs(Math.sin(r.giro ?? 0))];
      const [rx, ry] = [(r.ancho * cos + r.alto * sin) / 2, (r.ancho * sin + r.alto * cos) / 2];
      FLOW.forEach((speed, i) => {
        const strip = layFlat(scene.add.tileSprite(r.x, r.y, r.ancho, r.alto, park3dKey(`rio-${i + 1}`)))
          .setTileScale(1 / live.porPx, r.alto / live.agua[`rio-${i + 1}`]!.height)
          .setRotation(r.giro ?? 0)
          .setDepth(FLAT_DEPTH - 1);
        this.rivers.push({ strip, area: box(r.x, r.y, rx, ry, ry), speed, from: r.desde ?? 0 });
      });
    }
    this.ripples = layFlat(scene.add.graphics()).setDepth(FLAT_DEPTH - 0.5);
    for (const spot of live.cascadas) {
      const { width, height, px = width / 2, py = height, frames = 1, fps = 1 } = live.agua[spot.agua]!;
      const water = standUp(scene.add.image(spot.x, spot.y, park3dKey(spot.agua), 0)).setOrigin(px / width, py / height).setScale((spot.e ?? 1) / live.porPx).setDepth(depthForY(spot.y));
      this.falls.push({ water, spot, frames, fps, area: box(spot.x, spot.y, width / live.porPx / 2 + 40, 150, 60) });
    }
    if (this.still) return;
    for (const spot of live.fuentes) this.fountains.push({ drops: standUp(scene.add.graphics({ x: spot.x, y: spot.y })).setDepth(depthForY(spot.d) + 0.01), spot, area: box(spot.x, spot.y, 45, 100, 30) });
    for (const path of live.patos) this.ducks.push({ image: standUp(this.add(path.p[0]!, path.x, path.y)), path, area: box(path.x, path.y, path.rx + 30, 40) });
    for (const home of live.mariposas) {
      const image = standUp(this.add(home.p[0]!, home.x, home.y - home.z), home.y).setDepth(depthForY(home.y + 30));
      this.butterflies.push({ image, home, area: box(home.x, home.y, 50, 80) });
    }
    live.hojas.forEach((from, i) => {
      const image = standUp(this.add(from.p, from.x, from.y - from.z), from.y).setDepth(depthForY(from.y + 20));
      if (from.tinte !== undefined) image.setTint(from.tinte);
      this.leaves.push({ image, from, area: box(from.x + 30, from.y, 60, 120, 20), at: (i * 2900) % LEAF_EVERY_MS });
    });
  }

  update(time: number, view: Rect): void {
    const sees = (area: Rect): boolean => rectsOverlap(area, view);
    for (const r of this.rivers) {
      r.strip.setVisible(sees(r.area));
      if (r.strip.visible && !this.still) r.strip.tilePositionX = (r.from - (time / 1000) * r.speed) / r.strip.tileScaleX;
    }
    if (this.drawn) this.ripples.clear();
    this.drawn = false;
    for (const f of this.falls) {
      f.water.setVisible(sees(f.area));
      if (!f.water.visible || this.still) continue;
      f.water.setFrame(Math.floor((time / 1000) * f.fps) % f.frames);
      for (let k = 0; k < 4; k++) {
        const s = (time / 2100 + k / 4) % 1;
        this.ring(f.spot.x + 14 * s, f.spot.y + 8 + 8 * s, f.spot.ancho * 0.5 + 24 * s, 0.7 * (1 - s) * Math.min(1, s * 6));
      }
    }
    for (const f of this.fountains) {
      f.drops.setVisible(sees(f.area));
      if (f.drops.visible) this.splash(f.drops, f.spot, time);
    }
    for (const d of this.ducks) {
      d.image.setVisible(sees(d.area));
      if (!d.image.visible) continue;
      const at = swimAt(d.path, time);
      for (let k = 1; k <= 5; k++) {
        const past = swimAt(d.path, time - k * 260);
        this.ring(past.x, past.y, 4 + k * 1.7, 0.5 * (1 - k / 6));
      }
      this.pose(d.image, d.path.p, Math.floor(time / 160), !at.left);
      d.image.setPosition(at.x, at.y).setDepth(depthForY(at.y));
    }
    for (const b of this.butterflies) {
      b.image.setVisible(sees(b.area));
      if (!b.image.visible) continue;
      const u = time / 1300 + b.home.x;
      this.pose(b.image, b.home.p, Math.floor(time / 120), Math.cos(u) > 0);
      b.image.setPosition(b.home.x + 26 * Math.sin(u), b.home.y - b.home.z - 7 * Math.sin(3 * u) - 3 * Math.sin(2 * u)).setRotation(0.22 * Math.sin(u));
    }
    for (const l of this.leaves) {
      const s = ((time + l.at) % LEAF_EVERY_MS) / LEAF_FALL_MS;
      l.image.setVisible(s < 1 && sees(l.area));
      if (!l.image.visible) continue;
      l.image
        .setPosition(l.from.x + 62 * s, l.from.y - l.from.z * (1 - s) - 1.8 * Math.sin(9 * s))
        .setRotation(3.5 * s)
        .setAlpha(Math.min(1, s * 6, (1 - s) * 5));
    }
  }

  /** Para pruebas: qué se ve moviéndose. */
  report(): { still: boolean; river: number; falls: number; ducks: number; butterflies: number; leaves: number } {
    const seen = (list: { visible: boolean }[]): number => list.filter((o) => o.visible).length;
    return {
      still: this.still,
      river: seen(this.rivers.map((r) => r.strip)),
      falls: seen(this.falls.map((f) => f.water)),
      ducks: seen(this.ducks.map((d) => d.image)),
      butterflies: seen(this.butterflies.map((b) => b.image)),
      leaves: seen(this.leaves.map((l) => l.image)),
    };
  }

  /** Vetas blancas que bajan por cada chorro y, donde cae, una onda que se abre. */
  private splash(drops: Phaser.GameObjects.Graphics, { chorros, ancho, pinta }: ParkLiveArt['fuentes'][number], time: number): void {
    drops.clear();
    chorros.forEach((line, i) => {
      if (pinta) drops.lineStyle(ancho * 1.5, 0x9be8fb, 1).strokePoints(line.map(([x, z]) => new Phaser.Math.Vector2(x, -z)));
      for (let k = 0; k < 3; k++) {
        const s = (time / 900 + k / 3 + i * 0.37) % 1;
        const [[x0, z0], [x1, z1]] = [alongLine(line, s), alongLine(line, s + 0.09)];
        drops.lineStyle(ancho, 0xffffff, 0.75 * Math.min(1, s * 8, (1 - s) * 8)).lineBetween(x0, -z0, x1, -z1);
      }
      const [x, z] = line[line.length - 1]!;
      const s = (time / 800 + i * 0.31) % 1;
      drops.lineStyle(0.7, 0xffffff, 0.8 * (1 - s)).strokeEllipse(x, -z, 3 + 9 * s * ancho, 1.5 + 4.5 * s * ancho, 16);
    });
  }

  private ring(x: number, y: number, radius: number, alpha: number): void {
    if (alpha <= 0.02) return;
    this.drawn = true;
    this.ripples.lineStyle(1.1, FOAM, alpha).strokeEllipse(x, y, radius * 2, radius * 1.25, 20);
  }

  private pose(image: Phaser.GameObjects.Image, frames: readonly string[], step: number, flip: boolean): void {
    const name = frames[step % frames.length]!;
    if (image.frame.name !== name) image.setTexture(this.pageOf(name), name);
    image.setFlipX(flip);
  }
}

