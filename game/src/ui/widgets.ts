import * as Phaser from 'phaser';
import type { Vec } from '../core/movement';
import { sfx } from '../systems/audio';
import { coinCosa, spinCoin, type CosaPool } from './cosas';
import { addIcon, type IconName } from './icons';
import { coinTexture, panelTexture, pillTexture, ribbonTexture, shadowOf, tileTexture } from './paint';
import { newLook } from './look';
import { makePressable } from './press';
import { addUiText } from './text';
import { markBox, markText } from './textBox';
import { wrapStyle } from './wrap';
import { PILL, UI, inkStyle, textStyle, type PillColor } from './theme';
import { WOOD_OF, boardTexture, cardTexture, counterTexture, discTexture, plankTexture, plaqueTexture } from './wood';

type Tap = (pointer: Phaser.Input.Pointer) => void;

/** Centro de la moneda del contador, en pantalla. Ahí vuelan las monedas al dar de comer. */
export const HUD_COIN: Vec = { x: 38, y: 38 };
/** Centro del botón de la tienda: debajo del contador, en su misma columna. */
export const HUD_SHOP: Vec = { x: 38, y: 100 };
/** Botón de la clínica: justo debajo del de la tienda. */
export const HUD_CLINIC: Vec = { x: 38, y: 172 };
/** Botón del mapa del zoo (2.13.0): a la derecha del de la tienda. El de bajarse del caballo va a su derecha. */
export const HUD_PLAN: Vec = { x: 110, y: 100 };

/** Las texturas llevan la sombra por debajo: el origen se sube para que (x, y) sea el centro del cuerpo. */
function centered(image: Phaser.GameObjects.Image, bodyH: number): Phaser.GameObjects.Image {
  return image.setOrigin(0.5, Math.round(bodyH) / 2 / image.height);
}

export function pillImage(scene: Phaser.Scene, w: number, h: number, color: PillColor, radius?: number): Phaser.GameObjects.Image {
  if (newLook()) {
    // Las cuadradas son rodajas; las demás, tablillas.
    const texture = Math.round(w) === Math.round(h) ? discTexture(scene, w, WOOD_OF[color]) : boardTexture(scene, w, h, WOOD_OF[color], radius);
    return centered(scene.add.image(0, 0, texture), h);
  }
  return centered(scene.add.image(0, 0, pillTexture(scene, w, h, color, radius)), h);
}

export function tileImage(scene: Phaser.Scene, w: number, h: number): Phaser.GameObjects.Image {
  return centered(scene.add.image(0, 0, newLook() ? cardTexture(scene, w, h) : tileTexture(scene, w, h)), h);
}

export function coinImage(scene: Phaser.Scene, diameter: number): Phaser.GameObjects.Image {
  const drawn = coinCosa(scene, diameter);
  if (drawn) return scene.add.image(0, 0, drawn);
  return centered(scene.add.image(0, 0, coinTexture(scene, diameter)), diameter);
}

export interface PillOptions {
  color: PillColor;
  icon?: IconName;
  label?: string;
  /** Precio: dibuja una moneda y este texto detrás de la etiqueta. */
  coin?: string;
  /** Radio de las esquinas; por defecto, píldora. */
  radius?: number;
  /** Inclinado (grados), como el sello AGOTADO: lo usa el medidor de textos (el ángulo se pone con setAngle). */
  tilt?: number;
  onTap?: Tap;
}

/** Botón píldora. El contenido (icono, texto, moneda y precio) se encoge hasta caber. */
/** Letra mínima de la interfaz: lo que lee un niño no baja de aquí. */
const MIN_TEXT = 16;

export function addPillButton(scene: Phaser.Scene, x: number, y: number, w: number, h: number, o: PillOptions): Phaser.GameObjects.Container {
  const button = scene.add.container(x, y);
  // Con los menús nuevos, un botón con solo un dibujo es una rodaja, aunque su sitio sea más ancho.
  const round = newLook() && o.icon !== undefined && o.label === undefined && o.coin === undefined;
  button.add(pillImage(scene, round ? h : w, h, o.color, o.radius));
  // Sobre papel, el texto va en tinta y sin contorno.
  const ink = newLook() && o.color === 'sand';
  const style = (size: number) => (ink ? inkStyle(size) : textStyle(size, '#ffffff', stroke));
  const cy = -Math.round(h * 0.045); // el canto de abajo sube el centro visual
  const stroke = PILL[o.color].stroke;
  const texts: Phaser.GameObjects.Text[] = [];
  const marks: Phaser.GameObjects.Image[] = [];
  const row: (Phaser.GameObjects.Text | Phaser.GameObjects.Image)[] = [];
  const text = (value: string): void => {
    const item = addUiText(scene, 0, cy, value, style(10)).setOrigin(0, 0.5);
    texts.push(item);
    row.push(item);
  };
  if (o.icon) {
    const icon = addIcon(scene, 0, cy, o.icon, 10).setOrigin(0, 0.5);
    marks.push(icon);
    row.push(icon);
  }
  if (o.label) text(o.label);
  if (o.coin !== undefined) {
    const coin = coinImage(scene, Math.round(h * 0.56));
    coin.setOrigin(0, coin.originY).setY(cy); // conserva el origen Y centrado en el cuerpo
    marks.push(coin);
    row.push(coin);
    text(o.coin);
  }
  const alone = row.length === 1 && marks.length === 1;
  let size = Math.max(MIN_TEXT, Math.round(h * (alone ? 0.58 : 0.46)));
  const lay = (): number => {
    for (const item of texts) item.setStyle(style(size));
    for (const mark of marks) mark.setScale((alone ? size : size * 1.1) / mark.width); // escala uniforme por ancho
    const gap = size * 0.3;
    const total = row.reduce((sum, item) => sum + item.displayWidth, 0) + gap * (row.length - 1);
    let cursor = -total / 2;
    for (const item of row) {
      item.setX(cursor);
      cursor += item.displayWidth + gap;
    }
    return total;
  };
  // La letra se encoge hasta 16 px como mucho (spec 2026-12-09). Si así no cabe, se quita el dibujo de al lado
  // y, si aún no cabe, el nombre va en dos líneas.
  const room = w * 0.84;
  while (lay() > room && size > MIN_TEXT) size = Math.max(MIN_TEXT, size - 2);
  if (lay() > room && o.label && o.coin === undefined && texts.length === 1) {
    for (const mark of marks) {
      row.splice(row.indexOf(mark), 1);
      mark.destroy();
    }
    marks.length = 0;
    const label = texts[0];
    if (lay() > room) {
      label.setStyle({ ...style(size), align: 'center', wordWrap: wrapStyle(room) }).setLineSpacing(-size * 0.3);
      label.setX(-label.width / 2);
    }
  }
  // Inclinado, el texto gira con la píldora y no se sale, pero su caja en pantalla es la girada: el sitio que se
  // apunta para el medidor de textos es el de la píldora girada (2026-12-20, «UITVERKOCHT» en el sello).
  const rad = ((o.tilt ?? 0) * Math.PI) / 180;
  for (const item of texts) markBox(item, o.tilt ? room * Math.cos(rad) + item.height * Math.abs(Math.sin(rad)) : room);
  button.add(row);
  button.setSize(w, h);
  if (o.onTap) makePressable(button, o.onTap);
  return button;
}

/** Panel crema. Se traga los toques para que no lleguen al velo de detrás. */
export function addPanel(scene: Phaser.Scene, x: number, y: number, w: number, h: number): Phaser.GameObjects.Image {
  const panel = centered(scene.add.image(x, y, newLook() ? plankTexture(scene, w, h) : panelTexture(scene, w, h)), h);
  // Para el medidor de textos: lo que queda debajo del panel no se ve.
  panel.setData('cover', true);
  scene.add.zone(x, y, w, h).setInteractive();
  return panel;
}

/** Cartel de título, pensado para montarse sobre el borde de arriba del panel. */
export function addRibbonTitle(scene: Phaser.Scene, x: number, y: number, w: number, h: number, text: string): Phaser.GameObjects.Container {
  const ribbon = scene.add.container(x, y);
  const plate = centered(scene.add.image(0, 0, newLook() ? plaqueTexture(scene, w, h) : ribbonTexture(scene, w, h)), h);
  ribbon.add(plate);
  const label = addUiText(scene, 0, 0, '', textStyle(10)).setOrigin(0.5);
  ribbon.add(label);
  ribbon.setSize(w, h).setData({ label, plate }).setDepth(25);
  setRibbonText(ribbon, text);
  return ribbon;
}

/** Cambia el texto del cartel y encoge la letra hasta que quepa. */
export function setRibbonText(ribbon: Phaser.GameObjects.Container, text: string): void {
  const label = ribbon.getData('label') as Phaser.GameObjects.Text;
  let size = Math.round(ribbon.height * 0.52);
  label.setText(text).setStyle(textStyle(size));
  while (label.width > ribbon.width * 0.88 && size > 12) {
    size -= 2;
    label.setStyle(textStyle(size));
  }
  markBox(label, ribbon.width * 0.88);
  if (!newLook()) return;
  // La tablilla mide lo que su texto: una tabla enorme para «Índice» pesa mucho.
  const plate = ribbon.getData('plate') as Phaser.GameObjects.Image;
  const w = Math.min(ribbon.width, Math.ceil((label.width + ribbon.height * 1.3) / 16) * 16);
  centered(plate.setTexture(plaqueTexture(ribbon.scene, w, ribbon.height)), ribbon.height);
}

/** Chapa roja de cerrar. Se ve de `size` px, pero responde en al menos 64 px. */
export function addCloseBadge(scene: Phaser.Scene, x: number, y: number, onClose: () => void, size = 52): Phaser.GameObjects.Container {
  const badge = scene.add.container(x, y);
  badge.add(pillImage(scene, size, size, 'red'));
  badge.add(addIcon(scene, 0, -Math.round(size * 0.045), 'close', size * 0.56));
  const hit = Math.max(64, size);
  badge.setSize(hit, hit).setDepth(30);
  makePressable(badge, onClose);
  return badge;
}

/** Ficha blanca; pulsable si se le pasa `onTap`. */
export function addTile(scene: Phaser.Scene, x: number, y: number, w: number, h: number, onTap?: Tap): Phaser.GameObjects.Container {
  const tile = scene.add.container(x, y);
  tile.add(tileImage(scene, w, h));
  tile.setSize(w, h);
  if (onTap) makePressable(tile, onTap);
  return tile;
}

export interface CoinCounter {
  container: Phaser.GameObjects.Container;
  set(coins: number, pop?: boolean): void;
  label(): string;
}

/** Moneda y número. (x, y) es el centro de la moneda. */
export function addCoinCounter(scene: Phaser.Scene, x: number, y: number, size = 44): CoinCounter {
  const container = scene.add.container(x, y);
  const wood = newLook();
  const text = addUiText(scene, size * 0.72, 0, '0', wood ? inkStyle(Math.round(size * 0.7)) : textStyle(Math.round(size * 0.8), '#ffffff', '#5a3210')).setOrigin(0, 0.5);
  // La pastilla de papel de detrás, que crece con el número (de 8 en 8 px, para no pintar una por cada cantidad).
  const plate = wood ? scene.add.image(-size / 2 - 2, 0, '__WHITE') : null;
  const fitPlate = (): void => {
    if (!plate) return;
    const h = size + 4;
    // Con cinco cifras o más, el número se encoge: la pastilla no crece y no tapa lo de al lado (los pósters de la tienda).
    text.setScale(Math.min(1, 4 / text.text.length));
    const w = Math.ceil((size * 1.22 + 2 + text.displayWidth + size * 0.36) / 8) * 8;
    plate.setTexture(counterTexture(scene, w, h));
    plate.setOrigin(0, h / 2 / plate.height);
  };
  fitPlate();
  container.add([...(plate ? [plate] : []), coinImage(scene, size), text]);
  return {
    container,
    set(coins, pop = false) {
      text.setText(String(coins));
      fitPlate();
      if (!pop) return;
      scene.tweens.killTweensOf(container);
      container.setScale(1);
      scene.tweens.add({ targets: container, scale: 1.3, duration: 120, yoyo: true });
    },
    label: () => text.text,
  };
}

/** Las monedas ganadas, que salen girando de `from` y van al contador. */
export function flyCoins(scene: Phaser.Scene, pool: CosaPool, count: number, from: Vec): void {
  for (let i = 0; i < count; i++) {
    const coin = pool.get('moneda0', 36).setPosition(from.x, from.y);
    spinCoin(coin, 36);
    scene.tweens.add({
      targets: coin,
      x: HUD_COIN.x,
      y: HUD_COIN.y,
      scale: 0.6,
      delay: i * 120,
      duration: 600,
      ease: 'Cubic.easeIn',
      onComplete: () => {
        coin.setVisible(false);
        sfx.play('coin');
      },
    });
  }
}

/** Velo verde oscuro translúcido que tapa el juego y bloquea los toques. */
export function addVeil(scene: Phaser.Scene, onTap?: () => void): Phaser.GameObjects.Rectangle {
  const veil = scene.add.rectangle(0, 0, scene.scale.width, scene.scale.height, UI.veil, 0.4).setOrigin(0).setInteractive();
  if (onTap) veil.on('pointerup', onTap);
  return veil;
}

/** Texto centrado en x con un corazón amarillo detrás. */
export function addHeartLine(scene: Phaser.Scene, x: number, y: number, text: string, style: Phaser.Types.GameObjects.Text.TextStyle): Phaser.GameObjects.Text {
  const size = parseInt(String(style.fontSize), 10);
  // Los créditos son para adultos: letra pequeña a propósito (mínimo 12 px).
  const label = markText(addUiText(scene, x - size * 0.6, y, text, style).setOrigin(0.5), { small: true });
  addIcon(scene, label.x + label.width / 2 + size * 0.7, y, 'heart', size * 1.1, 0xffd23c);
  return label;
}

/** Superposiciones (tienda, comida, menú): al cambiar el tamaño de la pantalla se vuelven a montar. */
export function restartOnResize(scene: Phaser.Scene, data?: () => object): void {
  // Solo si cambia el tamaño de verdad: a veces llega el aviso con el mismo tamaño (visto el 2026-11-08 tras girar
  // la pantalla) y rehacer la ventana en mitad de un arrastre soltaba la comida.
  const { width, height } = scene.scale;
  const restart = (size: Phaser.Structs.Size) => {
    if (size.width === width && size.height === height) return;
    scene.scale.off(Phaser.Scale.Events.RESIZE, restart);
    scene.scene.restart(data?.());
  };
  scene.scale.on(Phaser.Scale.Events.RESIZE, restart);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.scale.off(Phaser.Scale.Events.RESIZE, restart));
}

export { shadowOf };
