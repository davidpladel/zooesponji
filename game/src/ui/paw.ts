import type * as Phaser from 'phaser';
import { pawCount, pawLayout } from '../core/pawCount';
import { ensure } from './paint';

/** Con cuántos puntos por px se pintan: así, al encogerlas, los bordes salen lisos. */
const RES = 2;
const OUTLINE = '#4e342e';
/** De la almohadilla a los dedos de los lados, en la unidad de `pawPath`. */
const REACH = 2.03;

/** Traza una huella centrada: la almohadilla y sus cuatro dedos. `unit` da el tamaño; `grow` la engorda (para el contorno). */
export function pawPath(ctx: CanvasRenderingContext2D, x: number, y: number, unit: number, grow = 0): void {
  ctx.beginPath();
  const oval = (dx: number, dy: number, rx: number, ry: number): void => {
    ctx.moveTo(x + dx * unit + rx * unit + grow, y + dy * unit);
    ctx.ellipse(x + dx * unit, y + dy * unit, rx * unit + grow, ry * unit + grow, 0, 0, Math.PI * 2);
  };
  oval(0, 0.75, 1.25, 1);
  for (const [dx, dy] of [[-1.55, -0.35], [-0.6, -1.3], [0.6, -1.3], [1.55, -0.35]] as const) oval(dx, dy, 0.475, 0.6);
}

/** Una huellita con contorno: rellena, o vacía si falta ese animal. */
function pawTexture(scene: Phaser.Scene, size: number, on: boolean): string {
  return ensure(scene, `ui-huellita-${size}-${on ? 'llena' : 'vacia'}`, size * RES, size * RES, (ctx) => {
    ctx.scale(RES, RES);
    const line = Math.max(0.8, size * 0.07);
    const unit = (size / 2 - line) / REACH;
    ctx.fillStyle = OUTLINE;
    pawPath(ctx, size / 2, size / 2, unit, line);
    ctx.fill();
    if (!on) {
      // Vacía: se ve lo de detrás, un poco aclarado.
      ctx.globalCompositeOperation = 'destination-out';
      pawPath(ctx, size / 2, size / 2, unit);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.fillStyle = on ? '#ffb300' : 'rgba(255, 248, 225, 0.45)';
    pawPath(ctx, size / 2, size / 2, unit);
    ctx.fill();
  });
}

/** Cuántos animales se tienen de los que caben, en huellitas y sin texto. (x, y): centro de arriba; `room`, el ancho que hay. */
export function addPawCount(scene: Phaser.Scene, x: number, y: number, have: number, max: number, room: number, rtl: boolean): Phaser.GameObjects.Container {
  const { size, gap } = pawLayout(max, room);
  const step = size + gap;
  const paws = pawCount(have, max, rtl).flatMap((row, j) =>
    row.map((on, i) => scene.add.image((i - (row.length - 1) / 2) * step, size / 2 + j * step, pawTexture(scene, size, on)).setScale(1 / RES)),
  );
  return scene.add.container(x, y, paws);
}
