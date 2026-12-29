import type * as Phaser from 'phaser';
import { ensure, fill } from './paint';
import { pawPath } from './paw';

/** El verde de la cruz de la clínica (David, 2026-12-26: la roja está protegida y no se usa en ningún sitio). */
export const CLINIC_GREEN = 0x2e9650;
const GREEN = '#2e9650';
const WHITE = '#ffffff';
const OUTLINE = '#4e342e';
/** Con cuántos puntos por px se pinta: los bordes salen lisos, también cuando late o se inclina. */
const RES = 2;

/** Dibujo suavizado de `side` px de lado, pintado desde su centro. */
function drawn(scene: Phaser.Scene, key: string, side: number, x: number, y: number, draw: (ctx: CanvasRenderingContext2D) => void): Phaser.GameObjects.Image {
  const texture = ensure(scene, key, side * RES, side * RES, (ctx) => {
    ctx.scale(RES, RES);
    ctx.translate(side / 2, side / 2);
    draw(ctx);
  });
  return scene.add.image(x, y, texture).setScale(1 / RES);
}

/**
 * Cruz de la clínica: verde, redondeada y con una huella blanca, con borde blanco y contorno oscuro para que se vea sobre cualquier fondo. No
 * hace falta arte. `x`, `y` es el centro; `size`, el ancho total de la cruz. Con `bare`, solo la cruz: para ponerla sobre un fondo blanco.
 */
export function addClinicCross(scene: Phaser.Scene, x: number, y: number, size: number, bare = false): Phaser.GameObjects.Container {
  const arm = size * 0.48;
  const border = Math.max(1, size / 16);
  const box = size + 2 * border;
  const cross = drawn(scene, `ui-cruz-${size.toFixed(1)}${bare ? '-sola' : ''}`, Math.ceil(box), 0, 0, (ctx) => {
    const plus = (inset: number, color: string): void => {
      const round = Math.max(1, arm * 0.3 - inset * 0.5);
      fill(ctx, color, -arm / 2 + inset, -size / 2 + inset, arm - 2 * inset, size - 2 * inset, round);
      fill(ctx, color, -size / 2 + inset, -arm / 2 + inset, size - 2 * inset, arm - 2 * inset, round);
    };
    if (!bare) {
      plus(-border, OUTLINE);
      plus(0, WHITE);
    }
    plus(bare ? 0 : border, GREEN);
    ctx.fillStyle = WHITE;
    pawPath(ctx, 0, 0, size * 0.115);
    ctx.fill();
  });
  return scene.add.container(x, y, [cross]).setSize(box, box);
}

/** Radio del botón redondo respecto al ancho de la cruz que lleva dentro. */
export const CROSS_BUTTON_RADIUS = 0.65;

/**
 * Cruz con aspecto de botón: disco blanco con borde verde, sombra y un aro que parpadea, con la cruz dentro.
 * Es redondo y la zona táctil es justo el disco (`Phaser.Geom.Circle`), para que no se pulse por accidente al lado.
 * `x`, `y` es el centro; `size`, el ancho de la cruz. Devuelve el botón y el aro (para que la escena lo haga latir).
 */
export function addClinicCrossButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  size: number,
): { button: Phaser.GameObjects.Container; ring: Phaser.GameObjects.Image; radius: number } {
  const radius = Math.round(size * CROSS_BUTTON_RADIUS);
  const disc = (part: string, r: number, dy: number, color: string, edge?: { width: number; outline: number }): Phaser.GameObjects.Image =>
    drawn(scene, `ui-cruz-${part}-${radius}`, 2 * Math.ceil(r + (edge?.width ?? 0) + 2), 0, dy, (ctx) => {
      const circle = (at: number): void => {
        ctx.beginPath();
        ctx.arc(0, 0, at, 0, Math.PI * 2);
      };
      ctx.fillStyle = color;
      circle(r);
      ctx.fill();
      if (!edge) return;
      ctx.strokeStyle = GREEN;
      ctx.lineWidth = edge.width;
      circle(r);
      ctx.stroke();
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2;
      circle(edge.outline);
      ctx.stroke();
    });
  const shadow = disc('sombra', radius, Math.max(3, radius * 0.1), 'rgba(0, 0, 0, 0.28)');
  const ring = disc('aro', radius * 1.18, 0, 'rgba(255, 255, 255, 0.55)');
  const face = disc('disco', radius, 0, WHITE, { width: Math.max(3, Math.round(radius * 0.14)), outline: radius + Math.max(2, Math.round(radius * 0.06)) });
  const cross = addClinicCross(scene, 0, 0, size * 0.84, true);
  const button = scene.add.container(x, y, [shadow, ring, face, cross]).setSize(radius * 2, radius * 2);
  return { button, ring, radius };
}
