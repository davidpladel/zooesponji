import * as Phaser from 'phaser';
import { aquariumKey, foodKey, getArt } from '../art/art';
import type { Vec } from '../core/movement';
import { eatSound } from '../core/sounds';
import { TOYS, callDolphin, createTank, dolphinToCall, dropToy, stepTank, toysBackToTray, type TankEvent, type TankState, type Toy } from '../core/tank';
import { FOODS } from '../data/foods';
import { AQUARIUM_PEN, residentsIn } from '../data/pens';
import { sfx } from '../systems/audio';
import { bus } from '../systems/events';
import { getSession } from '../systems/session';
import { HUD_COIN, addCloseBadge, addTile, restartOnResize } from '../ui/widgets';
import { DOLPHIN_ROWS, addTankBackground, bigDolphinKey, dolphinTextureKey, tankDolphinHeight, toyTexture } from '../world/tankArt';

export interface TankSceneData {
  tank: 'delfines';
  /** Se vuelve a montar al cambiar el tamaño: sigue la misma visita, abierta a esta hora. */
  openedAt?: number;
}

/** Si el dedo se desplaza menos que esto, es un toque (no un arrastre). */
const TAP_MAX_DISTANCE = 12;

const TOY_EMOJI: Record<Toy, string> = { pescado: FOODS.pescado.emoji, pelota: '🏐', aro: '⭕' };

type Sprite = Phaser.GameObjects.Image | Phaser.GameObjects.Text;

/**
 * La pecera de los delfines vista desde el cristal (2.13.0): apaisada, con el agua ocupando toda la pantalla y
 * los juguetes abajo, que se arrastran como la comida. Solo dibuja `core/tank.ts` y traduce sus eventos.
 */
export class TankScene extends Phaser.Scene {
  private state!: TankState;
  private dolphins = new Map<string, Sprite>();
  private trayToys = new Map<Toy, Sprite>();
  private homes = new Map<Toy, Vec>();
  private waterToys = new Map<Toy, Sprite>();
  /** Los juguetes que no están en la bandeja (soltados en el agua). */
  private outOfTray = new Set<Toy>();
  /** Luz, brillos, burbujas y algas del agua (segunda prueba de David: también encima del dibujo). */
  private waterLife: Phaser.GameObjects.GameObject[] = [];
  private openedAt = 0;
  private closing = false;
  private closeBadge!: Phaser.GameObjects.Container;

  constructor() {
    super('Tank');
  }

  init(data?: TankSceneData): void {
    this.openedAt = data?.openedAt ?? 0;
    this.dolphins = new Map();
    this.trayToys = new Map();
    this.homes = new Map();
    this.waterToys = new Map();
    this.outOfTray = new Set();
    this.waterLife = [];
    this.closing = false;
  }

  create(): void {
    const { width, height } = this.scale;
    const trayH = Math.round(Phaser.Math.Clamp(height * 0.24, 76, 150));
    const tankH = height - trayH;
    const ids = residentsIn(AQUARIUM_PEN, getSession().state.counts[AQUARIUM_PEN]).map((r) => r.id);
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
    this.render();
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

  private render(): void {
    for (const d of this.state.dolphins) {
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
        sprite = this.toySprite(t.toy, 0, 0).setDepth(20);
        this.waterToys.set(t.toy, sprite);
      }
      sprite.setPosition(t.x, t.y);
    }
    for (const [toy, sprite] of this.waterToys) {
      if (inWater.has(toy)) continue;
      sprite.destroy();
      this.waterToys.delete(toy);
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

  private drawWater(width: number, tankH: number): void {
    const surface = this.state.surfaceY;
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
    for (let i = 0; i < 4; i++) {
      const ray = this.add.rectangle(width * (0.15 + i * 0.23), surface, width * 0.05, tankH - surface, 0xffffff, 0.08).setOrigin(0.5, 0).setAngle(10).setDepth(-8);
      this.tweens.add({ targets: ray, x: ray.x + width * 0.04, alpha: 0.02, duration: 3000 + i * 600, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      life(ray);
    }
    for (let i = 0; i < 7; i++) {
      const glint = this.add.rectangle(width * (0.08 + i * 0.13), surface + 2, 10, 2, 0xffffff, 0.7).setDepth(-7);
      this.tweens.add({ targets: glint, alpha: 0.1, x: glint.x + 6, duration: 900 + (i % 3) * 300, delay: i * 170, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      life(glint);
    }
    for (let i = 0; i < 10; i++) {
      const b = this.add.circle(width * (0.05 + i * 0.1), tankH, 2 + (i % 2), 0xe3f6ff, 0.6).setStrokeStyle(1, 0xffffff, 0.8).setDepth(-4);
      this.tweens.add({ targets: b, y: surface + 4, duration: 3500 + (i % 4) * 700, delay: i * 400, repeat: -1 });
      life(b);
    }
    // En el fondo vivo ya se mecen las algas del dibujo.
    if (this.textures.exists(aquariumKey('pecera-viva'))) return;
    for (const [x, h] of [[width * 0.05, 60], [width * 0.1, 42], [width * 0.92, 70], [width * 0.96, 48]] as const) {
      const weed = this.add.rectangle(x, tankH, 6, h, 0x2e8b57).setStrokeStyle(1, 0x1d5e3a).setOrigin(0.5, 1).setDepth(-5);
      this.tweens.add({ targets: weed, angle: { from: -6, to: 6 }, duration: 1800 + h * 10, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      life(weed);
    }
  }

  /** Alto (px) con que se dibuja un delfín, el mismo para todos: su hoja ampliada a un número entero, o el emoji. */
  private dolphinSize(): number {
    if (!getArt()) return Phaser.Math.Clamp(this.scale.height * 0.16, 44, 110);
    return tankDolphinHeight(this.scale.height, bigDolphinKey(this, 'delfin') !== null);
  }

  private addDolphin(id: string): Sprite {
    const size = this.dolphinSize();
    const key = dolphinTextureKey(this, id);
    if (key) {
      const img = this.add.image(0, 0, key, 0).setDepth(10);
      img.setScale(Math.max(1, Math.round(size / img.height)));
      return img;
    }
    return this.add.text(0, 0, '🐬', { fontSize: `${Math.round(size)}px` }).setOrigin(0.5).setDepth(10);
  }

  private toySprite(toy: Toy, x: number, y: number): Sprite {
    const size = Phaser.Math.Clamp(this.scale.height * 0.14, 44, 96);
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
    g.fillStyle(0x0b1424).fillRect(0, height - trayH, width, trayH);
    g.fillStyle(0x2b3a52).fillRect(0, height - trayH, width, 4);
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
    const heart = this.add.text(at.x, at.y - 30, '💙', { fontSize: '28px' }).setOrigin(0.5).setDepth(26);
    this.tweens.add({ targets: heart, y: at.y - 80, alpha: 0, duration: 900, onComplete: () => heart.destroy() });
  }

  private flyCoins(from: Vec, count: number): void {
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
      return s ? [{ key: s.texture.key, height: s.displayHeight, scale: Math.abs(s.scaleX) }] : [];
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
