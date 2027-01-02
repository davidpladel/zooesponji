import * as Phaser from 'phaser';
import { artUrl, park3d, park3dKey } from '../art/art';
import { depthForY, FLAT_DEPTH } from '../core/depth';
import type { Rect } from '../core/interaction';
import { boardHop, cellsNear, gateOpen, type Park3dArt, type ParkSpot, type ParkWave } from '../core/park3d';
import { windAt } from '../core/parkWind';
import { MAP_BOARD } from '../core/penSigns';
import { smoothOnce } from '../core/leon3d';
import { SheetUse } from '../core/sheetUse';
import { PENS, isPenId, type PenId } from '../data/pens';
import { hasKey, t } from '../data/strings';
import { placeLabel } from '../ui/theme';
import { openImage } from './openImage';
import { ParkAlive } from './ParkAlive';
import { layFlat, standUp } from './standing';

/** Rejilla de las piezas: solo están en la escena las de los cuadros cercanos (hay más de mil). */
const CELL = { ancho: 234, alto: 200 };
/** Lo que puede asomar una pieza lejos de su pie: 90 px de alto son 132 del mapa. */
const PIECE_REACH = 140;
/** Encima del suelo en pequeño y debajo de todo lo demás. */
const CHUNK_DEPTH = 0.5;
/** Lo que se espera para volver a pedir un trozo que no ha llegado. */
const RETRY_MS = 2000;

/** Los dibujos en 3D van suaves: con el filtro del juego (pixelArt) se verían los bordes a escalones. */
const { LINEAR } = Phaser.Textures.FilterMode;

/** Los trozos de suelo se comparten entre escenas: al volver al parque aún pueden estar. */
let loader: { textures: Phaser.Textures.TextureManager; chunks: SheetUse } | null = null;

function chunksOf(scene: Phaser.Scene): SheetUse {
  const { textures } = scene;
  if (loader?.textures === textures) return loader.chunks;
  const load = async (name: string): Promise<boolean> => {
    const key = park3dKey(name);
    if (textures.exists(key)) return true;
    const info = park3d()?.suelo.trozos[Number(name)];
    if (!info) return false;
    const image = await openImage(artUrl(info.file));
    if (!textures.exists(key)) textures.addImage(key, image as HTMLImageElement)?.setFilter(LINEAR);
    return textures.exists(key);
  };
  const free = (name: string): void => {
    const key = park3dKey(name);
    if (!textures.exists(key)) return;
    const image = textures.get(key).source[0]?.image as unknown;
    textures.remove(key);
    if (typeof ImageBitmap === 'function' && image instanceof ImageBitmap) image.close();
  };
  loader = { textures, chunks: new SheetUse(load, free) };
  return loader.chunks;
}

/** Apunta cada pieza como un recorte de su lámina, una sola vez. */
function cutPieces(scene: Phaser.Scene, park: Park3dArt): void {
  for (const name of ['lejos', ...park.laminas.map((_, i) => `lamina-${i}`), ...Object.keys(park.vivo?.agua ?? {})]) smoothOnce(scene.textures.get(park3dKey(name)), LINEAR);
  for (const [name, p] of Object.entries(park.piezas)) {
    const texture = scene.textures.get(park3dKey(`lamina-${p.l}`));
    if (!texture.has(name)) texture.add(name, 0, p.x, p.y, p.w, p.h);
  }
}

/** Una pieza del parque en (x, y), de pie o, con `flat`, tumbada en el suelo; null si el parque nuevo no está puesto o no trae esa pieza. */
export function parkPiece(scene: Phaser.Scene, name: string, x: number, y: number, flat = false): Phaser.GameObjects.Image | null {
  const park = park3d();
  const p = park?.piezas[name];
  if (!park || !p) return null;
  cutPieces(scene, park);
  const image = scene.add.image(x, y, park3dKey(`lamina-${p.l}`), name);
  return (flat ? layFlat(image) : standUp(image))
    .setOrigin(p.px / p.w, p.py / p.h)
    .setScale(1 / park.porPx)
    .setDepth(depthForY(y));
}

/** Cambia una pieza ya puesta por otra: puede estar en otra lámina. */
export function dressPiece(image: Phaser.GameObjects.Image, name: string): void {
  const p = park3d()?.piezas[name];
  if (p && image.frame.name !== name) image.setTexture(park3dKey(`lamina-${p.l}`), name).setOrigin(p.px / p.w, p.py / p.h);
}

interface Gate {
  image: Phaser.GameObjects.Image;
  spot: ParkSpot;
  open: boolean;
}

/** El exterior del parque en 3D: suelo en trozos y piezas de pie, solo lo que está cerca de la pantalla. */
export class Park3d {
  private readonly chunks: SheetUse;
  private readonly grid: { columnas: number; filas: number; ancho: number; alto: number };
  private readonly cells: Phaser.GameObjects.GameObject[][];
  private readonly shownChunks = new Map<number, Phaser.GameObjects.Image | null>();
  private shownCells = new Set<number>();
  private readonly gates: Gate[] = [];
  private readonly boards: { image: Phaser.GameObjects.Image; spot: ParkSpot }[] = [];
  private readonly groundPieces: { name: string; piece: Phaser.GameObjects.Image }[] = [];
  /** Por cuadro, lo que mueve el viento y lo que flota. */
  private readonly moving: { image: Phaser.GameObjects.Image; lean: number; floats: boolean; turns: number; waves: ParkWave | null; y: number }[][];
  private readonly alive: ParkAlive | null = null;
  /** El parque se ha cerrado: lo que siga llegando ya no es suyo. */
  private gone = false;

  /** Null si el parque nuevo no está puesto: se pinta el de siempre. */
  static build(scene: Phaser.Scene): Park3d | null {
    const park = park3d();
    return park ? new Park3d(scene, park) : null;
  }

  private constructor(
    private readonly scene: Phaser.Scene,
    private readonly park: Park3dArt,
  ) {
    const { suelo } = park;
    const width = suelo.columnas * suelo.ancho;
    const height = suelo.filas * suelo.alto;
    this.grid = { columnas: Math.ceil(width / CELL.ancho), filas: Math.ceil(height / CELL.alto), ...CELL };
    this.cells = Array.from({ length: this.grid.columnas * this.grid.filas }, () => []);
    this.moving = this.cells.map(() => []);
    this.chunks = chunksOf(scene);
    cutPieces(scene, park);
    layFlat(scene.add.image(0, 0, park3dKey('lejos'))).setOrigin(0).setDisplaySize(width, height).setDepth(0);
    for (const spot of park.puestos) this.place(spot);
    if (park.vivo) this.alive = new ParkAlive(scene, park.vivo, (name, x, y) => this.cut(name, x, y), (name) => park3dKey(`lamina-${park.piezas[name]!.l}`));
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.gone = true;
      this.chunks.drop(this);
    });
  }

  /** Los nombres de jaulas y zonas. */
  readonly names: Phaser.GameObjects.Text[] = [];

  /** Piezas que deben quedar por debajo de los personajes. */
  flatPieces(): readonly { name: string; piece: Phaser.GameObjects.Image }[] {
    return this.groundPieces.filter(({ piece }) => piece.displayList !== null);
  }

  update(time: number, view: Rect, keeper: { x: number; y: number }, isOpen: (pen: PenId) => boolean): void {
    this.showChunks(new Set(cellsNear(view, this.park.suelo)));
    this.showCells(new Set(cellsNear(view, this.grid, PIECE_REACH)));
    this.alive?.update(time, view);
    if (this.alive && !this.alive.still) this.sway(time);
    // Con «reducir movimiento», los tableros tampoco saltan.
    if (!this.alive?.still) for (const { image, spot } of this.boards) image.setY(spot.y - boardHop(time, Math.hypot(keeper.x - spot.x, keeper.y - spot.y)));
    for (const gate of this.gates) {
      const pen = gate.spot.de;
      const open = pen !== undefined && isPenId(pen) && isOpen(pen) && gateOpen(gate.spot, [keeper]);
      if (open !== gate.open) this.swing(gate, open);
    }
  }

  /** Para pruebas: trozos de suelo ya pintados, piezas en la escena y puertas abiertas. */
  report(): { chunks: number[]; pieces: number; openGates: string[]; alive: ReturnType<ParkAlive['report']> | null } {
    return {
      alive: this.alive?.report() ?? null,
      chunks: [...this.shownChunks].filter(([, image]) => image !== null).map(([i]) => i),
      pieces: [...this.shownCells].reduce((sum, i) => sum + this.cells[i]!.length, 0),
      openGates: this.gates.filter((g) => g.open).map((g) => g.spot.de ?? ''),
    };
  }

  private showChunks(wanted: Set<number>): void {
    for (const [i, image] of this.shownChunks) {
      if (wanted.has(i)) continue;
      image?.destroy();
      this.shownChunks.delete(i);
      this.chunks.drop(this, [String(i)]);
    }
    for (const i of wanted) {
      if (this.shownChunks.has(i)) continue;
      this.shownChunks.set(i, null);
      void this.chunks.hold(this, [String(i)]).then((ok) => {
        // Mientras llegaba se ha podido alejar la cámara, o empezar otra vez el parque: si lo pintara el viejo, nadie lo quitaría
        // y al soltarse su dibujo saldría ahí el suelo de otra zona. En pausa sí se pinta.
        if (this.gone || this.shownChunks.get(i) !== null) return;
        if (ok) this.shownChunks.set(i, this.paintChunk(i));
        else this.retry(i);
      });
    }
  }

  /** Se olvida del trozo un rato después, y `showChunks` lo pide otra vez si aún hace falta. */
  private retry(i: number): void {
    setTimeout(() => {
      if (this.gone || this.shownChunks.get(i) !== null) return;
      this.shownChunks.delete(i);
      this.chunks.drop(this, [String(i)]);
    }, RETRY_MS);
  }

  private paintChunk(i: number): Phaser.GameObjects.Image {
    const { columnas, ancho, alto, solape } = this.park.suelo;
    return layFlat(this.scene.add.image((i % columnas) * ancho, Math.floor(i / columnas) * alto, park3dKey(i)))
      .setOrigin(0)
      .setDisplaySize(ancho + solape, alto + solape)
      .setDepth(CHUNK_DEPTH + i / 1000);
  }

  private showCells(wanted: Set<number>): void {
    for (const i of this.shownCells) if (!wanted.has(i)) for (const o of this.cells[i]!) o.removeFromDisplayList();
    for (const i of wanted) if (!this.shownCells.has(i)) for (const o of this.cells[i]!) o.addToDisplayList();
    this.shownCells = wanted;
  }

  /** El viento dobla cada planta desde el pie; lo que flota se mece. Solo lo que está cerca. */
  private sway(time: number): void {
    for (const i of this.shownCells)
      for (const m of this.moving[i]!) {
        if (m.floats) m.image.setY(m.y + 0.7 * Math.sin(time / 640)).setRotation(0.025 * Math.sin(time / 900));
        else if (m.waves) this.wave(m.image, m.waves, time);
        else if (m.turns) m.image.setRotation(Phaser.Math.DegToRad((time / 1000) * m.turns));
        else m.image.setRotation(Phaser.Math.DegToRad(m.lean * windAt(m.image.x, m.y, time)));
      }
  }

  /** La tela que ondea: sus dibujos, uno detrás de otro; cada una lleva su paso, para que no vayan todas a la vez. */
  private wave(image: Phaser.GameObjects.Image, { p, ms }: ParkWave, time: number): void {
    const name = p[Math.floor(time / ms + image.x * 0.37) % p.length]!;
    if (image.frame.name === name) return;
    const cut = this.park.piezas[name]!;
    // Con su lámina: los dibujos de una misma tela pueden caer en dos, y en la que no es sale la primera pieza que haya.
    image.setTexture(park3dKey(`lamina-${cut.l}`), name).setOrigin(cut.px / cut.w, cut.py / cut.h);
  }

  private cut(name: string, x: number, y: number, flip = false, size = 1): Phaser.GameObjects.Image {
    const p = this.park.piezas[name]!;
    return this.scene.add
      .image(x, y, park3dKey(`lamina-${p.l}`), name)
      .setOrigin(flip ? 1 - p.px / p.w : p.px / p.w, p.py / p.h)
      .setScale(size / this.park.porPx)
      .setFlipX(flip);
  }

  private place(spot: ParkSpot): void {
    const image = this.cut(spot.p, spot.x, spot.y - (spot.z ?? 0), spot.f === 1, spot.e);
    if (spot.t) {
      layFlat(image).setDepth(FLAT_DEPTH);
      this.groundPieces.push({ name: spot.p, piece: image });
    }
    else standUp(image, spot.y).setDepth(depthForY(spot.d ?? spot.y));
    if (spot.rol === 'puerta' && spot.abierta) this.gates.push({ image, spot, open: false });
    if (spot.p === MAP_BOARD) this.boards.push({ image, spot });
    this.keep(spot, image);
    const floats = this.park.vivo?.flota.includes(spot.p) ?? false;
    const lean = this.park.vivo?.dobla[spot.p] ?? 0;
    const turns = this.park.vivo?.gira[spot.p] ?? 0;
    const waves = this.park.vivo?.ondea[spot.p] ?? null;
    if (floats || lean > 0 || turns > 0 || waves) this.moving[this.cellOf(spot)]!.push({ image, lean, floats, turns, waves, y: spot.y });
    const name = this.nameOf(spot);
    if (!name) return;
    const label = this.label(spot, name, spot.y - this.park.piezas[spot.p]!.py * image.scaleY - 1);
    this.names.push(label);
    this.keep(spot, label);
  }

  private keep(spot: ParkSpot, object: Phaser.GameObjects.GameObject): void {
    this.cells[this.cellOf(spot)]!.push(object);
    object.removeFromDisplayList();
  }

  private cellOf(spot: ParkSpot): number {
    return cellsNear({ x: spot.x, y: spot.y, width: 0, height: 0 }, this.grid, 0)[0]!;
  }

  /** El nombre que ya llevaban el cartel de la jaula y el de la zona. */
  private nameOf(spot: ParkSpot): string | null {
    const { rol, de = '' } = spot;
    if (rol === 'cartel' && isPenId(de)) return t(PENS[de].nameKey);
    const key = `zone.${de}`;
    return rol === 'zona' && hasKey(key) ? t(key) : null;
  }

  private label(spot: ParkSpot, text: string, y: number): Phaser.GameObjects.Text {
    return standUp(this.scene.add.text(spot.x, y, text, placeLabel()), spot.y)
      .setOrigin(0.5, 1)
      .setResolution(4)
      .setDepth(depthForY(spot.y) + 1);
  }

  private swing(gate: Gate, open: boolean): void {
    const name = open ? gate.spot.abierta! : gate.spot.p;
    const p = this.park.piezas[name]!;
    gate.open = open;
    gate.image.setTexture(park3dKey(`lamina-${p.l}`), name).setOrigin(p.px / p.w, p.py / p.h);
  }
}
