import * as Phaser from 'phaser';
import { park3d, park3dKey } from '../art/art';
import { MAPS } from '../config';
import type { Vec } from '../core/movement';
import { readEnclosures, readProps, type TiledMap } from '../core/tiledmap';
import {
  PLAN_MARGIN,
  PLAN_SIDE,
  planCells,
  planDestination,
  planTileAt,
  planIconCenters,
  planIconSize,
  planLayout,
  planPlaceRect,
  planPlaces,
  planToScreen,
  type PlanCell,
  type PlanPlace,
  type PlanRect,
  planNearestPath,
  type PlanFrom,
} from '../core/zooPlan';
import type { PenId } from '../data/pens';
import { sfx } from '../systems/audio';
import { bus } from '../systems/events';
import { getSession } from '../systems/session';
import { cosa, cosaTexture } from '../ui/cosas';
import { addIcon } from '../ui/icons';
import { smooth } from '../ui/paint';
import { newLook } from '../ui/look';
import { tableTexture } from '../ui/wood';
import { keeperBadge, keeperIcon, placeIcon } from '../ui/planIcons';
import { addEmoji } from '../ui/text';
import { addCloseBadge, addVeil, restartOnResize } from '../ui/widgets';
import type { WorldScene } from './WorldScene';

/** Colores planos del mapa **[decisión mía]**. */
const CELL_COLORS: Record<PlanCell, string> = {
  hierba: '#8cc56a',
  camino: '#e8d6a0',
  agua: '#5fa8e0',
  recinto: '#b7dc8f',
  edificio: '#c9a27a',
};
const FENCE = 0x7b5039;
const FRAME = 0x5b3a2e;
const TREE = 0x3f7f3a;
const TREE_PROPS = new Set(['tree', 'cherry-tree', 'pine', 'palm', 'bush']);
/** Lo cerrado, con los dibujos del parque nuevo: apagado. */
const LOCKED_TINT = 0x9aa3a8;
/** Con los menús nuevos se aclara: se tiene que reconocer quién vive ahí. */
const LOCKED_WOOD = 0xc4cace;
/** El latido alrededor de la cuidadora. */
const RING = 0xffd23c;
/** El de lo recién comprado: coral, para que no se confunda con ella. */
const NEWS = 0xe8493c;

export interface PlanSceneData {
  /** Se vuelve a montar al cambiar de tamaño: no cuenta como abrirlo otra vez. */
  again?: boolean;
  /** Se abre solo al salir de la tienda: no cuenta como descubrir el botón. */
  bought?: boolean;
  /** Por dónde se ha abierto. */
  from?: PlanFrom;
  openedAt?: number;
}

interface PlacedIcon {
  place: PlanPlace;
  locked: boolean;
  x: number;
  y: number;
  size: number;
}

/**
 * El mapa del zoo (2.13.0): el zoo entero en pequeño, en colores planos, con un icono por sitio y la cuidadora.
 * Tocar un sitio cierra el mapa y la manda allí; la X, tocar fuera del zoo o atrás lo cierran.
 */
export class PlanScene extends Phaser.Scene {
  private openedAt = 0;
  private again = false;
  private bought = false;
  private from: PlanFrom = 'boton';
  /** Recintos con algo recién comprado, que parpadean. */
  private news: PenId[] = [];
  private icons: PlacedIcon[] = [];
  /** El recinto o edificio entero de cada sitio, en pantalla. */
  private zones: { place: PlanPlace; rect: PlanRect }[] = [];
  /** Un punto de césped lejos de los sitios (para las pruebas). */
  private grassAt: Vec | null = null;
  private pathAt: { pos: Vec; tile: Vec } | null = null;
  private keeperAt: Vec = { x: 0, y: 0 };
  private riding = false;
  private closeAt: Vec = { x: 0, y: 0 };
  private mapBox = new Phaser.Geom.Rectangle();
  private leaving = false;

  constructor() {
    super('Plan');
  }

  init(data: PlanSceneData = {}): void {
    this.again = data.again === true;
    this.bought = data.bought === true;
    this.from = data.from ?? 'boton';
    this.news = [];
    this.openedAt = data.openedAt ?? Date.now();
    this.icons = [];
    this.zones = [];
    this.grassAt = null;
    this.pathAt = null;
    this.leaving = false;
  }

  create(): void {
    const { width, height } = this.scale;
    const world = this.scene.get<WorldScene>('World');
    const map = this.cache.tilemap.get(MAPS.zoo).data as TiledMap;
    const layout = planLayout(map.width, map.height, width, height);
    const tile = map.tilewidth;

    // Por encima del contador de monedas: nada tapa el mapa.
    this.scene.bringToTop();
    // Fuera del zoo: tocar cierra.
    addVeil(this, () => this.close());
    const wood = newLook();
    // Con los menús nuevos, el mapa está sobre una mesa. No se toca: los toques de fuera los sigue cogiendo el velo.
    if (wood) this.add.tileSprite(0, 0, width, height, tableTexture(this)).setOrigin(0);

    // El zoo dibujado o, sin el parque nuevo, una casilla por píxel, ampliado.
    const drawn = park3d()?.plano !== undefined;
    const key = drawn ? park3dKey('plano') : 'plano-zoo';
    if (drawn) smooth(this, key);
    else if (!this.textures.exists(key)) {
      const canvas = this.textures.createCanvas(key, map.width, map.height);
      if (!canvas) throw new Error('No se pudo crear el mapa del zoo');
      const ctx = canvas.getContext();
      planCells(map).forEach((cell, i) => {
        ctx.fillStyle = CELL_COLORS[cell];
        ctx.fillRect(i % map.width, Math.floor(i / map.width), 1, 1);
      });
      canvas.refresh();
    }
    const zooW = map.width * layout.scale;
    const zooH = map.height * layout.scale;
    this.mapBox.setTo(layout.x, layout.y, zooW, zooH);
    // Dentro del zoo, tocar un camino lleva allí (segunda prueba de David); con el dibujo de siempre, el césped o el agua no hacen nada (ni cierran).
    const cellsOfMap = planCells(map);
    if (wood) {
      const edge = this.add.graphics();
      edge.fillStyle(0x3a2010, 0.35).fillRoundedRect(layout.x - 7, layout.y - 3, zooW + 14, zooH + 16, 10);
      edge.fillStyle(0x5b3a22).fillRoundedRect(layout.x - 7, layout.y - 7, zooW + 14, zooH + 14, 10);
      edge.fillStyle(0xc9945c).fillRoundedRect(layout.x - 5, layout.y - 5, zooW + 10, zooH + 10, 8);
    }
    const zooImage = this.add.image(layout.x, layout.y, key).setOrigin(0).setDisplaySize(zooW, zooH).setInteractive();
    zooImage.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      // Con el zoo grande las casillas son diminutas: tocar cerca de un camino, o el césped, lleva al camino más cercano.
      const at = { x: pointer.x, y: pointer.y };
      const dest = wood
        ? planNearestPath(cellsOfMap, map.width, { x: (at.x - layout.x) / layout.scale, y: (at.y - layout.y) / layout.scale })
        : planDestination(cellsOfMap, map.width, planTileAt(layout, at));
      if (dest) this.go('camino', false, dest.tile);
    });
    const g = this.add.graphics();
    g.lineStyle(Math.max(1, layout.scale * 0.35), FENCE, 1);
    // El dibujo ya trae sus vallas y sus árboles.
    for (const pen of drawn ? [] : readEnclosures(map)) {
      const at = planToScreen(layout, { x: pen.x / tile, y: pen.y / tile });
      g.strokeRect(at.x, at.y, (pen.width / tile) * layout.scale, (pen.height / tile) * layout.scale);
    }
    g.fillStyle(TREE, 1);
    for (const prop of drawn ? [] : readProps(map)) {
      if (!TREE_PROPS.has(prop.prop)) continue;
      const at = planToScreen(layout, { x: prop.x / tile, y: prop.y / tile - 0.5 });
      g.fillCircle(at.x, at.y, Math.max(1.5, layout.scale * 0.6));
    }
    if (!wood) g.lineStyle(3, FRAME, 1).strokeRect(layout.x - 1.5, layout.y - 1.5, zooW + 3, zooH + 3);

    // Un icono por sitio, sin pisarse.
    // El tablón, solo si está en el zoo (con la comunidad en marcha).
    const places = planPlaces(map, getSession().state).filter((p) => p.place !== 'tablon' || world.boardTile() !== null);
    const size = planIconSize(layout.scale);
    const centers = planIconCenters(places.map((p) => p.tile), layout, size, width, height);
    // El recinto o el edificio entero también lleva allí (revisión de David); el icono queda encima.
    for (const p of places) {
      const rect = planPlaceRect(p.rect, layout);
      this.zones.push({ place: p.place, rect });
      const area = this.add.zone(rect.x, rect.y, rect.width, rect.height).setOrigin(0).setInteractive();
      area.on('pointerup', () => this.go(p.place, p.locked));
    }
    places.forEach((p, i) => {
      const c = centers[i]!;
      const icon = placeIcon(this, p.place, p.locked);
      if ('texture' in icon) {
        const img = this.add.image(c.x, c.y, icon.texture, icon.frame);
        if (icon.frame && p.locked) img.setTint(wood ? LOCKED_WOOD : LOCKED_TINT).setAlpha(0.8);
        const k = (size * 0.9) / Math.max(img.width, img.height);
        // A escala entera si cabe (píxeles nítidos).
        img.setScale(k >= 1 ? Math.floor(k) : k);
      } else {
        addEmoji(this, c.x, c.y, icon.emoji, size * 0.7).setOrigin(0.5).setAlpha(p.locked ? 0.55 : 1);
      }
      if (p.locked && wood && cosaTexture(this, 'candado', size * 0.5)) {
        cosa(this, 'candado', c.x + size * 0.28, c.y + size * 0.26, size * 0.5);
      } else if (p.locked && wood) {
        this.add.circle(c.x + size * 0.28, c.y + size * 0.28, size * 0.22, 0x4a4f55).setStrokeStyle(2, 0xffffff);
        addIcon(this, c.x + size * 0.28, c.y + size * 0.27, 'lock', size * 0.28);
      } else if (p.locked) addIcon(this, c.x + size * 0.32, c.y + size * 0.3, 'lock', size * 0.42, 0x5b6770);
      const hit = this.add.zone(c.x, c.y, size, size).setInteractive();
      hit.on('pointerup', () => this.go(p.place, p.locked));
      this.icons.push({ place: p.place, locked: p.locked, x: c.x, y: c.y, size });
    });

    this.news = world.newPens().filter((pen) => this.icons.some((i) => i.place === pen));
    for (const pen of this.news) this.blink(this.icons.find((i) => i.place === pen)!);

    // Para las pruebas: una casilla de césped fuera de los sitios y lejos de los iconos.
    const cells = planCells(map);
    for (let i = 0; i < cells.length && !this.grassAt; i++) {
      if (cells[i] !== 'hierba') continue;
      const at = planToScreen(layout, { x: (i % map.width) + 0.5, y: Math.floor(i / map.width) + 0.5 });
      if (this.zones.some((z) => inRect(z.rect, at, size * 0.2))) continue;
      if (this.icons.some((c) => Math.abs(c.x - at.x) < size && Math.abs(c.y - at.y) < size)) continue;
      this.grassAt = at;
    }

    // Para las pruebas: una casilla de camino lejos de los sitios, de los iconos y de la cuidadora.
    const meTile = world.planKeeper().world;
    for (let i = 0; i < cells.length && !this.pathAt; i++) {
      if (cells[i] !== 'camino') continue;
      const tileAt = { x: i % map.width, y: Math.floor(i / map.width) };
      if (Math.abs(tileAt.x - meTile.x / tile) + Math.abs(tileAt.y - meTile.y / tile) < 12) continue;
      const at = planToScreen(layout, { x: tileAt.x + 0.5, y: tileAt.y + 0.5 });
      if (this.zones.some((z) => inRect(z.rect, at, size * 0.2))) continue;
      if (this.icons.some((c) => Math.abs(c.x - at.x) < size && Math.abs(c.y - at.y) < size)) continue;
      this.pathAt = { pos: at, tile: tileAt };
    }

    // La cuidadora, con un aro que late (y el caballo debajo si va montada).
    const me = world.planKeeper();
    this.riding = me.horseLook !== null;
    this.keeperAt = planToScreen(layout, { x: me.world.x / tile, y: me.world.y / tile });
    const ring = this.add.circle(this.keeperAt.x, this.keeperAt.y, size * 0.45).setStrokeStyle(4, RING);
    this.tweens.add({ targets: ring, scale: 1.5, alpha: 0, duration: 900, repeat: -1 });
    this.addKeeper(size, me.horseLook);

    // La X, en la franja de la derecha.
    const badge = Phaser.Math.Clamp(height * 0.13, 44, 56);
    this.closeAt = { x: width - PLAN_MARGIN - Math.max(badge, PLAN_SIDE) / 2, y: PLAN_MARGIN + badge / 2 };
    addCloseBadge(this, this.closeAt.x, this.closeAt.y, () => this.close(), badge);

    restartOnResize(this, () => ({ again: true, bought: this.bought, openedAt: this.openedAt }));
    if (!this.again && this.bought) bus.emit('plan-bought', { pens: this.news.length });
    else if (!this.again) {
      bus.emit('plan-opened', { from: this.from });
      void getSession().markPlanOpened();
    }
  }

  /** Aro coral con un latido suave (nunca un destello); con «reducir movimiento», quieto. */
  private blink(icon: PlacedIcon): void {
    const ring = this.add.circle(icon.x, icon.y, icon.size * 0.56).setStrokeStyle(5, NEWS);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    this.tweens.add({ targets: ring, scale: 1.28, alpha: 0.45, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  blinking(): PenId[] {
    return [...this.news];
  }

  /** La cuidadora en su sitio: su cabeza en un círculo o, sin los menús nuevos (o su dibujo), de cuerpo entero con el caballo debajo. */
  private addKeeper(size: number, horseLook: string | null): void {
    const { x, y } = this.keeperAt;
    const badge = newLook() ? keeperBadge(this, size * 1.05, horseLook !== null) : null;
    if (badge) {
      if (badge.horse) this.add.image(x + size * 0.72, y + size * 0.12, badge.horse);
      this.add.image(x, y, badge.head);
      return;
    }
    const art = keeperIcon(this, horseLook);
    const figure = size * 0.95;
    if (art.horse) {
      const horse = this.add.image(x, y + figure * 0.1, art.horse, art.horseFrame);
      horse.setScale(figure / Math.max(horse.width, horse.height));
    }
    const keeper = this.add.image(x, y - (art.horse ? figure * 0.2 : 0), art.keeper, art.keeperFrame);
    keeper.setScale((art.horse ? figure * 0.8 : figure) / Math.max(keeper.width, keeper.height));
    this.tweens.add({ targets: keeper, y: keeper.y - 3, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  /** Se cierra sin elegir sitio (X, fuera del zoo o atrás). */
  close(): void {
    if (this.leaving || !this.scene.isActive()) return;
    sfx.play('tap');
    bus.emit('plan-closed', { seconds: Math.round((Date.now() - this.openedAt) / 1000) });
    this.finish(null);
  }

  /** Se toca un sitio: se cierra el mapa y la cuidadora va. */
  go(place: PlanPlace, locked: boolean, tile: Vec | null = null): void {
    if (this.leaving || !this.scene.isActive()) return;
    sfx.play('tap');
    bus.emit('plan-go', { place, locked });
    const pen = this.news.find((p) => p === place);
    if (pen) bus.emit('plan-bought-go', { penId: pen });
    this.finish(place, tile);
  }

  private finish(place: PlanPlace | null, tile: Vec | null = null): void {
    this.leaving = true;
    this.scene.stop();
    if (this.scene.isPaused('World')) this.scene.resume('World', { from: 'plan', go: place, tile });
  }

  /** Para pruebas: un punto de camino lejos de los sitios, de los iconos y de la cuidadora, y su casilla. */
  pathScreenPos(): { pos: Vec; tile: Vec } | null {
    return this.pathAt;
  }

  // --- Para las pruebas ---

  snapshot(): { places: PlacedIcon[]; keeper: { x: number; y: number; riding: boolean } } {
    return { places: this.icons.map((i) => ({ ...i })), keeper: { ...this.keeperAt, riding: this.riding } };
  }

  placeScreenPos(place: PlanPlace): Vec | null {
    const icon = this.icons.find((i) => i.place === place);
    return icon ? { x: icon.x, y: icon.y } : null;
  }

  /** Un punto del recinto o edificio de un sitio lejos de su icono (la esquina más lejana) y de los demás. */
  placeCornerPos(place: PlanPlace): Vec | null {
    const zone = this.zones.find((z) => z.place === place);
    const icon = this.icons.find((i) => i.place === place);
    if (!zone || !icon) return null;
    const r = zone.rect;
    const corners = [
      { x: r.x + 2, y: r.y + 2 },
      { x: r.x + r.width - 2, y: r.y + 2 },
      { x: r.x + 2, y: r.y + r.height - 2 },
      { x: r.x + r.width - 2, y: r.y + r.height - 2 },
    ].filter((c) => !this.icons.some((i) => Math.abs(i.x - c.x) <= i.size / 2 && Math.abs(i.y - c.y) <= i.size / 2));
    corners.sort((a, b) => Math.hypot(b.x - icon.x, b.y - icon.y) - Math.hypot(a.x - icon.x, a.y - icon.y));
    return corners[0] ?? null;
  }

  grassScreenPos(): Vec | null {
    return this.grassAt ? { ...this.grassAt } : null;
  }

  closeScreenPos(): Vec {
    return { ...this.closeAt };
  }

  /** Un punto fuera del zoo (debajo a la izquierda o en el borde de la izquierda). */
  outsidePos(): Vec {
    return { x: Math.max(2, this.mapBox.x / 2), y: this.scale.height / 2 };
  }
}

/** Dentro de un rectángulo, con `pad` px de margen alrededor. */
function inRect(r: PlanRect, at: Vec, pad = 0): boolean {
  return at.x >= r.x - pad && at.x <= r.x + r.width + pad && at.y >= r.y - pad && at.y <= r.y + r.height + pad;
}
