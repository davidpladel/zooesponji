import * as Phaser from 'phaser';
import { aquariumKey, foodKey, getArt } from '../art/art';
import type { Vec } from '../core/movement';
import { eatSound } from '../core/sounds';
import { DOLPHIN_W_PER_H, TOYS, callDolphin, createTank, dolphinToCall, dropToy, stepTank, toysBackToTray, type TankEvent, type TankState, type Toy } from '../core/tank';
import { FOODS } from '../data/foods';
import { AQUARIUM_PEN, findResident, residentsIn } from '../data/pens';
import { placeFish, placeTank, swimFish, type TankArt } from '../core/tankPlan';
import { sfx } from '../systems/audio';
import { bus } from '../systems/events';
import { getSession } from '../systems/session';
import { CosaPool, cosa, cosaTexture } from '../ui/cosas';
import { newLook } from '../ui/look';
import { HUD_COIN, addCloseBadge, addTile, flyCoins, restartOnResize } from '../ui/widgets';
import { wantsStill } from '../world/ParkAlive';
import { awaitDrawings } from '../world/roomArt';
import { Dolphin3d, fishImage, holdTank, tank3d, tankImage, toyImage } from '../world/tank3d';
import { DOLPHIN_ROWS, addTankBackground, bigDolphinKey, dolphinTextureKey, tankDolphinHeight, toyTexture } from '../world/tankArt';

export interface TankSceneData {
  tank: 'delfines';
  /** Se vuelve a montar al cambiar el tamaño: sigue la misma visita, abierta a esta hora. */
  openedAt?: number;
}

/** Si el dedo se desplaza menos que esto, es un toque (no un arrastre). */
const TAP_MAX_DISTANCE = 12;

const TOY_EMOJI: Record<Toy, string> = { pescado: FOODS.pescado.emoji, pelota: '🏐', aro: '⭕' };

type Sprite = Phaser.GameObjects.Image | Phaser.GameObjects.Text | Phaser.GameObjects.Container;

/** Lo que se ve mientras no llega un dibujo: el agua, el aire y la bandeja, lisos. */
const PLAIN = { water: 0x2c9ccb, air: 0xbfe6f5, tray: 0x12405f, edge: 0x1f6a96 };
/** El aro del agua, algo más grande que en la bandeja: el delfín pasa por dentro. */
const HOOP_IN_WATER = 1.25;

/**
 * La pecera de los delfines vista desde el cristal (2.13.0): apaisada, con el agua ocupando toda la pantalla y
 * los juguetes abajo, que se arrastran como la comida. Solo dibuja `core/tank.ts` y traduce sus eventos.
 */
export class TankScene extends Phaser.Scene {
  private state!: TankState;
  private dolphins = new Map<string, Sprite>();
  /** Los delfines en 3D (los demás, en `dolphins`). */
  private solid = new Map<string, Dolphin3d>();
  /** La mitad de delante del aro que flota: tapa al delfín que pasa. */
  private hoopFront: Phaser.GameObjects.Image | null = null;
  private coins: CosaPool | null = null;
  private trayToys = new Map<Toy, Sprite>();
  private homes = new Map<Toy, Vec>();
  private waterToys = new Map<Toy, Sprite>();
  /** Los juguetes que no están en la bandeja (soltados en el agua). */
  private outOfTray = new Set<Toy>();
  /** Luz, brillos, burbujas y algas del agua (segunda prueba de David: también encima del dibujo). */
  private waterLife: Phaser.GameObjects.GameObject[] = [];
  private fishSeen = 0;
  private openedAt = 0;
  private closing = false;
  private closeBadge!: Phaser.GameObjects.Container;

  constructor() {
    super('Tank');
  }

  init(data?: TankSceneData): void {
    this.openedAt = data?.openedAt ?? 0;
    this.dolphins = new Map();
    this.solid = new Map();
    this.hoopFront = null;
    this.coins = null;
    this.trayToys = new Map();
    this.homes = new Map();
    this.waterToys = new Map();
    this.outOfTray = new Set();
    this.waterLife = [];
    this.closing = false;
  }

  /** Los dibujos grandes, solo de los delfines que se tienen. Mientras llegan se sigue viendo la sala. */
  preload(): void {
    if (tank3d()) awaitDrawings(this, holdTank(this, this.residents().map((d) => d.look)));
  }

  private residents(): { id: string; look: string }[] {
    return residentsIn(AQUARIUM_PEN, getSession().state.counts[AQUARIUM_PEN]).map(({ id, look }) => ({ id, look }));
  }

  create(): void {
    const { width, height } = this.scale;
    const trayH = Math.round(Phaser.Math.Clamp(height * 0.24, 76, 150));
    const tankH = height - trayH;
    const ids = this.residents().map((d) => d.id);
    // Con el alto con que se dibujan, para que nunca se tapen (revisión de David).
    this.state = createTank(ids, width, tankH, Math.random, this.dolphinSize());
    this.drawWater(width, tankH);
    for (const d of this.state.dolphins) this.dolphins.set(d.id, this.addDolphin(d.id));
    this.drawTray(width, height, trayH);
    // Tocar el agua: el delfín más cercano se acerca al dedo.
    const water = this.add.zone(0, 0, width, tankH).setOrigin(0).setInteractive().setDepth(-1);
    water.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (p.getDistance() > TAP_MAX_DISTANCE || this.closing) return;
      bus.emit('tank-water-tapped', { residentId: dolphinToCall(this.state, p.x, p.y) });
      this.state = callDolphin(this.state, p.x, p.y);
    });
    this.closeBadge = addCloseBadge(this, width - 16 - 32, 16 + 32, () => this.close(), 56).setDepth(4000);
    this.input.keyboard?.on('keydown-ESC', this.close, this);
    this.input.on('dragstart', this.onDragStart, this);
    this.input.on('drag', this.onDrag, this);
    this.input.on('dragend', this.onDragEnd, this);
    // Al girar el móvil, se vuelve a montar (los juguetes del agua vuelven a la bandeja).
    const again = this.openedAt > 0;
    if (!again) this.openedAt = this.game.loop.time;
    restartOnResize(this, () => ({ tank: 'delfines', openedAt: this.openedAt }) satisfies TankSceneData);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.off('keydown-ESC', this.close, this);
      this.input.off('dragstart', this.onDragStart, this);
      this.input.off('drag', this.onDrag, this);
      this.input.off('dragend', this.onDragEnd, this);
    });
    this.cameras.main.fadeIn(250, 0, 0, 0);
    if (!again) bus.emit('tank-opened', {});
  }

  update(_time: number, delta: number): void {
    if (this.closing) return;
    const result = stepTank(this.state, delta, Math.random);
    this.state = result.state;
    for (const e of result.events) this.onEvent(e);
    this.render(delta);
  }

  close(): void {
    if (!this.scene.isActive() || this.closing) return;
    this.closing = true;
    bus.emit('tank-closed', { seconds: Math.round((this.game.loop.time - this.openedAt) / 1000) });
    this.cameras.main.fadeOut(160, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.stop();
      this.scene.resume('Aquarium');
    });
  }

  // --- Lo que pasa en el agua ---

  private onEvent(e: TankEvent): void {
    const sprite = this.dolphins.get(e.dolphinId);
    const at = sprite ? { x: sprite.x, y: sprite.y } : { x: this.scale.width / 2, y: this.state.surfaceY };
    if (e.kind === 'come') {
      sfx.play(eatSound('pescado'));
      void getSession()
        .feed(e.dolphinId, 'pescado')
        .then((r) => {
          bus.emit('dolphin-ate', { residentId: e.dolphinId, coins: r.coins });
          this.flyCoins(at, r.coins);
        });
      this.hearts(at);
    } else if (e.kind === 'pelota' || e.kind === 'aro') {
      sfx.play('especial');
      bus.emit('dolphin-played', { residentId: e.dolphinId, toy: e.kind });
      this.splash({ x: at.x, y: this.state.surfaceY });
    } else {
      this.splash({ x: at.x, y: this.state.surfaceY });
    }
  }

  private render(delta: number): void {
    const tall = this.dolphinSize();
    for (const d of this.state.dolphins) {
      const solid = this.solid.get(d.id);
      if (solid) {
        const toy = this.state.toys.find((t) => t.toy === d.target);
        solid.update(d, delta, toy && Math.hypot(toy.x - d.x, toy.y - d.y) / tall);
        continue;
      }
      const sprite = this.dolphins.get(d.id);
      if (!sprite) continue;
      sprite.setPosition(d.x, d.y);
      // Con dibujo: la fila de su estado y el fotograma que toca (la cola sube y baja).
      if (sprite instanceof Phaser.GameObjects.Image && sprite.texture.key !== '__MISSING') {
        const row = d.state === 'salta' ? DOLPHIN_ROWS.salta : d.state === 'come' ? DOLPHIN_ROWS.come : d.state === 'empuja' ? DOLPHIN_ROWS.empuja : DOLPHIN_ROWS.nada;
        const frame = row * 4 + (Math.floor(this.time.now / 160) % 4);
        if (sprite.frame.name !== String(frame)) sprite.setFrame(frame);
      }
      const left = d.vx < 0;
      const base = Math.abs(sprite.scaleX);
      sprite.setScale(left ? -base : base, Math.abs(sprite.scaleY));
      // Al subir y al saltar se inclina hacia donde va; al empujar la pelota, un poco hacia ella.
      sprite.setAngle(d.state === 'salta' || d.state === 'sube' ? (left ? 1 : -1) * Phaser.Math.Clamp(-d.vy / 8, -30, 30) : d.state === 'empuja' ? (left ? 25 : -25) : 0);
    }
    const inWater = new Set(this.state.toys.map((t) => t.toy));
    for (const t of this.state.toys) {
      let sprite = this.waterToys.get(t.toy);
      if (!sprite) {
        sprite = this.waterToy(t.toy);
        this.waterToys.set(t.toy, sprite);
      }
      sprite.setPosition(t.x, t.y);
      if (t.toy === 'aro') this.hoopFront?.setPosition(t.x, t.y);
    }
    for (const [toy, sprite] of this.waterToys) {
      if (inWater.has(toy)) continue;
      sprite.destroy();
      this.waterToys.delete(toy);
      if (toy !== 'aro') continue;
      this.hoopFront?.destroy();
      this.hoopFront = null;
    }
    // Vuelve a la bandeja (también el que se usó antes de llegar a pintarse en el agua).
    for (const toy of toysBackToTray(this.outOfTray, this.state)) {
      this.outOfTray.delete(toy);
      const home = this.homes.get(toy);
      const tray = this.trayToys.get(toy);
      if (home && tray) {
        tray.setVisible(true).setPosition(home.x, home.y).setAlpha(0);
        this.tweens.add({ targets: tray, alpha: 1, duration: 250 });
      }
    }
  }

  // --- Arrastrar los juguetes ---

  private onDragStart(_p: Phaser.Input.Pointer, obj: Sprite): void {
    if (!obj.getData('toy')) return;
    this.tweens.killTweensOf(obj);
    // Cogido mientras reaparece en la bandeja: entero, no a medio transparente.
    obj.setAlpha(1).setDepth(30);
    sfx.play('tap');
  }

  private onDrag(_p: Phaser.Input.Pointer, obj: Sprite, x: number, y: number): void {
    if (obj.getData('toy')) obj.setPosition(x, y);
  }

  private onDragEnd(pointer: Phaser.Input.Pointer, obj: Sprite): void {
    const toy = obj.getData('toy') as Toy | undefined;
    if (!toy) return;
    const home = this.homes.get(toy)!;
    const result = dropToy(this.state, toy, pointer.x, pointer.y);
    if (!result.accepted || this.closing) {
      // Fuera del agua (o ya hay uno igual): vuelve a su sitio, como la comida.
      this.tweens.add({ targets: obj, x: home.x, y: home.y, duration: 250, ease: 'Back.easeOut', onComplete: () => obj.setDepth(10) });
      return;
    }
    this.state = result.state;
    this.outOfTray.add(toy);
    obj.setVisible(false).setDepth(10).setPosition(home.x, home.y);
    this.splash({ x: pointer.x, y: Math.max(this.state.surfaceY, pointer.y) }, 0.5);
  }

  // --- Dibujo ---

  /** El agua en 3D, por capas: el aire de la cúpula, el fondo, las algas que se mecen, los corales de las esquinas y la línea del agua. */
  private drawWater3d(width: number, tankH: number, surface: number): boolean {
    const art = tank3d();
    if (!art) return false;
    this.add.rectangle(0, 0, width, surface, PLAIN.air).setOrigin(0).setDepth(-12);
    this.add.rectangle(0, surface, width, tankH - surface, PLAIN.water).setOrigin(0).setDepth(-12);
    for (const p of placeTank(art, width, tankH, surface)) {
      const key = tankImage(this, art.capas[p.layer].file, Math.max(p.w, p.h));
      if (!key) continue;
      const image = this.add.image(p.x, p.y, key).setOrigin(0.5, 1).setDisplaySize(p.w, p.h);
      const weed = p.layer.startsWith('alga');
      image.setDepth(weed ? -6 : p.layer.startsWith('coral') ? -5 : p.layer === 'aire' ? -10 : -11);
      if (!weed) continue;
      this.tweens.add({ targets: image, angle: { from: -3.5, to: 3.5 }, duration: 2200 + p.h * 3, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      this.waterLife.push(image);
    }
    // El aire y el fondo se salen por arriba de su parte: el aire tapa lo que sube el fondo.
    const line = art.capas.superficie;
    const h = Math.max(10, Math.round(tankH * 0.05));
    const key = tankImage(this, line.file, (line.width * h) / line.height);
    if (key) {
      const wave = this.add.tileSprite(0, surface - h * 0.45, width, this.textures.get(key).getSourceImage().height, key).setOrigin(0).setDepth(-4);
      this.tweens.add({ targets: wave, tilePositionX: this.textures.get(key).getSourceImage().width, duration: 14_000, repeat: -1 });
      this.waterLife.push(wave);
    }
    this.drawFish(art, width, tankH, surface);
    this.drawLight(width, tankH, surface);
    this.drawBubbles(width, tankH, surface);
    return true;
  }

  /** Los peces de fondo van y vienen despacio, por detrás de los delfines, los corales y los juguetes. No se tocan. */
  private drawFish(art: TankArt, width: number, tankH: number, surface: number): void {
    const shoal = placeFish(art, width, tankH, surface).flatMap((fish) => {
      const image = fishImage(this, fish.name, fish.w);
      // Miran a la izquierda.
      return image ? [{ fish, image: image.setPosition(fish.x, fish.y).setFlipX(fish.dir > 0).setDepth(-7) }] : [];
    });
    this.fishSeen = shoal.length;
    if (shoal.length === 0 || wantsStill()) return;
    let clock = 0;
    const swim = (_time: number, delta: number): void => {
      clock += delta;
      shoal.forEach((one, i) => {
        one.fish = swimFish(one.fish, width, delta);
        one.image.setPosition(one.fish.x, one.fish.y + Math.sin(clock / 900 + i) * tankH * 0.006).setFlipX(one.fish.dir > 0);
      });
    };
    this.events.on(Phaser.Scenes.Events.UPDATE, swim);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off(Phaser.Scenes.Events.UPDATE, swim));
  }

  /** Para pruebas: cuántos peces de fondo hay. */
  fishCount(): number {
    return this.fishSeen;
  }

  private drawWater(width: number, tankH: number): void {
    const surface = this.state.surfaceY;
    if (this.drawWater3d(width, tankH, surface)) return;
    // El dibujo final de la pecera (si lo hay) cubre todo el agua; si no, se pinta aquí.
    const img = addTankBackground(this);
    if (img) {
      img.setPosition(width / 2, tankH).setOrigin(0.5, 1).setDepth(-10);
      img.setScale(Math.max(width / img.width, tankH / img.height));
      this.drawWaterLife(width, tankH, surface);
      return;
    }
    const g = this.add.graphics().setDepth(-10);
    // Cielo del techo del acuario por encima del agua.
    g.fillStyle(0x0f2240).fillRect(0, 0, width, surface);
    // Agua en 4 franjas, de claro arriba a oscuro abajo.
    const bands = [0x58b7e8, 0x3c97d2, 0x2a78b8, 0x1d5b96];
    const bandH = (tankH - surface) / bands.length;
    bands.forEach((c, i) => g.fillStyle(c).fillRect(0, surface + i * bandH, width, bandH + 1));
    // La superficie: una línea clara con ondas.
    g.fillStyle(0xbfe8ff).fillRect(0, surface - 2, width, 4);
    for (let x = 0; x < width; x += 24) g.fillStyle(0xe8f8ff).fillRect(x + 6, surface - 4, 10, 2);
    // Rocas y algas abajo a los lados, el centro despejado.
    const floor = tankH;
    g.fillStyle(0x414040).fillRect(0, floor - 34, width * 0.16 + 2, 36).fillRect(width * 0.82 - 2, floor - 44, width * 0.18 + 2, 46);
    g.fillStyle(0x5d6d7e).fillRect(0, floor - 32, width * 0.16, 32).fillRect(width * 0.82, floor - 42, width * 0.18, 42);
    g.fillStyle(0x7f8c9b).fillRect(8, floor - 32, width * 0.08, 6).fillRect(width * 0.84, floor - 42, width * 0.09, 6);
    this.drawWaterLife(width, tankH, surface);
  }

  /**
   * El agua viva, encima del fondo (el de David o el pintado): rayos de luz que se mueven despacio, brillos en la
   * superficie, burbujas que suben y algas que se mecen en las esquinas de abajo. Detrás de los delfines y los juguetes,
   * y solo con tweens (nada por fotograma): no resta soltura en pantalla baja.
   */
  private drawWaterLife(width: number, tankH: number, surface: number): void {
    const life = (o: Phaser.GameObjects.GameObject): void => void this.waterLife.push(o);
    this.drawLight(width, tankH, surface);
    for (let i = 0; i < 7; i++) {
      const glint = this.add.rectangle(width * (0.08 + i * 0.13), surface + 2, 10, 2, 0xffffff, 0.7).setDepth(-7);
      this.tweens.add({ targets: glint, alpha: 0.1, x: glint.x + 6, duration: 900 + (i % 3) * 300, delay: i * 170, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      life(glint);
    }
    this.drawBubbles(width, tankH, surface);
    // En el fondo vivo ya se mecen las algas del dibujo.
    if (this.textures.exists(aquariumKey('pecera-viva'))) return;
    for (const [x, h] of [[width * 0.05, 60], [width * 0.1, 42], [width * 0.92, 70], [width * 0.96, 48]] as const) {
      const weed = this.add.rectangle(x, tankH, 6, h, 0x2e8b57).setStrokeStyle(1, 0x1d5e3a).setOrigin(0.5, 1).setDepth(-5);
      this.tweens.add({ targets: weed, angle: { from: -6, to: 6 }, duration: 1800 + h * 10, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      life(weed);
    }
  }

  private drawLight(width: number, tankH: number, surface: number): void {
    for (let i = 0; i < 4; i++) {
      const ray = this.add.rectangle(width * (0.15 + i * 0.23), surface, width * 0.05, tankH - surface, 0xffffff, 0.08).setOrigin(0.5, 0).setAngle(10).setDepth(-8);
      this.tweens.add({ targets: ray, x: ray.x + width * 0.04, alpha: 0.02, duration: 3000 + i * 600, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      this.waterLife.push(ray);
    }
  }

  private drawBubbles(width: number, tankH: number, surface: number): void {
    for (let i = 0; i < 10; i++) {
      const at = width * (0.05 + i * 0.1);
      const key = tank3d() && cosaTexture(this, 'burbuja', 8 + (i % 3) * 3);
      const b = (key ? this.add.image(at, tankH, key) : this.add.circle(at, tankH, 2 + (i % 2), 0xe3f6ff, 0.6).setStrokeStyle(1, 0xffffff, 0.8)).setDepth(-4);
      this.tweens.add({ targets: b, y: surface + 4, duration: 3500 + (i % 4) * 700, delay: i * 400, repeat: -1 });
      this.waterLife.push(b);
    }
  }

  /** Alto (px) con que se dibuja un delfín, el mismo para todos: su hoja ampliada a un número entero, o el emoji. */
  private dolphinSize(): number {
    if (!getArt() || tank3d()) return Phaser.Math.Clamp(this.scale.height * 0.16, 44, 110);
    return tankDolphinHeight(this.scale.height, bigDolphinKey(this, 'delfin') !== null);
  }

  private addDolphin(id: string): Sprite {
    const size = this.dolphinSize();
    const d = this.state.dolphins.find((one) => one.id === id)!;
    const look = findResident(id)?.resident.look;
    const solid = look ? Dolphin3d.add(this, look, size * DOLPHIN_W_PER_H, false, d, this.solid.size) : null;
    if (solid) {
      this.solid.set(id, solid);
      return solid.image.setDepth(10);
    }
    const key = dolphinTextureKey(this, id);
    if (key) {
      const img = this.add.image(0, 0, key, 0).setDepth(10);
      img.setScale(Math.max(1, Math.round(size / img.height)));
      return img;
    }
    return this.add.text(0, 0, '🐬', { fontSize: `${Math.round(size)}px` }).setOrigin(0.5).setDepth(10);
  }

  /** El juguete ya en el agua. El aro, en dos mitades: el delfín pasa entre ellas. */
  private waterToy(toy: Toy): Sprite {
    const size = this.toySize() * HOOP_IN_WATER;
    const [back, front] = toy === 'aro' ? [toyImage(this, 'aro_detras', size), toyImage(this, 'aro_delante', size)] : [null, null];
    if (!back || !front) return this.toySprite(toy, 0, 0).setDepth(20);
    this.hoopFront = this.add.image(0, 0, front).setDepth(11);
    return this.add.image(0, 0, back).setDepth(9);
  }

  private toySize(): number {
    return Phaser.Math.Clamp(this.scale.height * 0.14, 44, 96);
  }

  private toy3d(toy: Toy, x: number, y: number, size: number): Sprite | null {
    if (toy === 'pescado') {
      return cosaTexture(this, toy, size) ? cosa(this, toy, x, y, size) : null;
    }
    if (toy === 'pelota') {
      const ball = toyImage(this, 'pelota', size);
      return ball ? this.add.image(x, y, ball) : null;
    }
    const [back, front] = [toyImage(this, 'aro_detras', size), toyImage(this, 'aro_delante', size)];
    if (!back || !front) return null;
    return this.add.container(x, y, [this.add.image(0, 0, back), this.add.image(0, 0, front)]).setSize(size, size);
  }

  private toySprite(toy: Toy, x: number, y: number): Sprite {
    const size = this.toySize();
    const solid = tank3d() && this.toy3d(toy, x, y, size);
    if (solid) return solid;
    const tex = toyTexture(this, toy);
    if (tex) {
      const img = this.add.image(x, y, tex.key, tex.frame);
      return img.setScale(Math.max(1, Math.round(size / img.height)));
    }
    const art = toy === 'pescado' ? getArt()?.foods.pescado : undefined;
    if (art) {
      const img = this.add.image(x, y, foodKey('pescado'));
      return img.setScale(Math.max(1, Math.round(size / img.height)));
    }
    return this.add.text(x, y, TOY_EMOJI[toy], { fontSize: `${Math.round(size)}px` }).setOrigin(0.5);
  }

  private drawTray(width: number, height: number, trayH: number): void {
    const g = this.add.graphics().setDepth(0);
    const wood = newLook();
    g.fillStyle(wood ? PLAIN.tray : 0x0b1424).fillRect(0, height - trayH, width, trayH);
    g.fillStyle(wood ? PLAIN.edge : 0x2b3a52).fillRect(0, height - trayH, width, 4);
    const tile = Math.round(trayH * 0.78);
    const y = height - trayH / 2;
    const gap = Math.min(width * 0.22, tile * 1.5);
    TOYS.forEach((toy, i) => {
      const x = width / 2 + (i - (TOYS.length - 1) / 2) * gap;
      addTile(this, x, y, tile, tile);
      const sprite = this.toySprite(toy, x, y).setDepth(10);
      sprite.setInteractive({ draggable: true, useHandCursor: true });
      sprite.setData('toy', toy);
      this.trayToys.set(toy, sprite);
      this.homes.set(toy, { x, y });
    });
  }

  private splash(at: Vec, scale = 1): void {
    sfx.play('limpiar-agua');
    for (let i = 0; i < 6; i++) {
      const drop = this.add.circle(at.x, at.y, 4 * scale, 0xe3f6ff, 0.9).setDepth(25);
      const a = -Math.PI * (0.15 + 0.7 * (i / 5));
      this.tweens.add({ targets: drop, x: at.x + Math.cos(a) * 40 * scale, y: at.y + Math.sin(a) * 40 * scale, alpha: 0, duration: 500, onComplete: () => drop.destroy() });
    }
  }

  private hearts(at: Vec): void {
    const heart = (newLook() ? cosa(this, 'corazon_azul', at.x, at.y - 30, 30) : this.add.text(at.x, at.y - 30, '💙', { fontSize: '28px' }).setOrigin(0.5)).setDepth(26);
    this.tweens.add({ targets: heart, y: at.y - 80, alpha: 0, duration: 900, onComplete: () => heart.destroy() });
  }

  private flyCoins(from: Vec, count: number): void {
    if (newLook()) {
      flyCoins(this, (this.coins ??= new CosaPool(this, 40)), Math.min(count, 12), from);
      return;
    }
    for (let i = 0; i < Math.min(count, 12); i++) {
      const coin = this.add.text(from.x, from.y, '🪙', { fontSize: '30px' }).setOrigin(0.5).setDepth(40);
      this.tweens.add({
        targets: coin,
        x: HUD_COIN.x,
        y: HUD_COIN.y,
        scale: 0.6,
        delay: i * 60,
        duration: 600,
        ease: 'Cubic.easeIn',
        onComplete: () => {
          coin.destroy();
          sfx.play('coin');
        },
      });
    }
  }

  // --- Pruebas ---

  /** El dibujo que lleva puesto un delfín en 3D; null, si no va en 3D. */
  dolphinFrame(id: string): string | null {
    return this.solid.get(id)?.frame ?? null;
  }

  /** Animaciones del agua en marcha. */
  waterAnimations(): number {
    return this.waterLife.filter((o) => o.active && this.tweens.isTweening(o)).length;
  }

  dolphinIds(): string[] {
    return this.state.dolphins.map((d) => d.id);
  }

  dolphinArt(): { key: string; height: number; scale: number }[] {
    return this.state.dolphins.flatMap((d) => {
      const s = this.dolphins.get(d.id);
      return s && !(s instanceof Phaser.GameObjects.Container) ? [{ key: s.texture.key, height: s.displayHeight, scale: Math.abs(s.scaleX) }] : [];
    });
  }

  toyTrayPos(toy: Toy): Vec | null {
    return this.homes.get(toy) ?? null;
  }

  toyOnTray(toy: Toy): boolean {
    return this.trayToys.get(toy)?.visible ?? false;
  }

  dolphinPos(id: string): Vec | null {
    const d = this.state.dolphins.find((x) => x.id === id);
    return d ? { x: d.x, y: d.y } : null;
  }

  toysInWater(): Toy[] {
    return this.state.toys.map((t) => t.toy);
  }

  airPos(): Vec {
    return { x: this.scale.width * 0.4, y: Math.max(4, this.state.surfaceY / 2) };
  }

  waterPos(): Vec {
    return { x: this.scale.width * 0.5, y: (this.state.surfaceY + this.state.height) / 2 };
  }

  closePos(): Vec {
    return { x: this.closeBadge.x, y: this.closeBadge.y };
  }
}
