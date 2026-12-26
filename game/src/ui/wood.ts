import type * as Phaser from 'phaser';
import { ensure, fill, roundedPath, shadowOf, vertical } from './paint';
import { WOOD, WOOD_FILL, type PillColor, type WoodColor } from './theme';

/**
 * Las piezas de los menús nuevos (`newLook`): rodajas de madera, ventanas de tablas con papel dentro, tablillas y la pastilla del contador.
 * Se pintan por código, como las de `paint.ts`, y con la misma regla: el cuerpo arriba y la sombra colgando debajo.
 */

/** El color de siempre de cada botón, en los de ahora. */
export const WOOD_OF: Record<PillColor, WoodColor> = { yellow: 'amarillo', green: 'verde', blue: 'azul', red: 'coral', gray: 'gris', sand: 'papel' };

/** Lo que ocupa el centro de la rodaja, de lado a lado, respecto a la rodaja entera. */
export const DISC_CENTER = 0.8;

type Ctx = CanvasRenderingContext2D;

/** Vetas a lo largo de una tabla de alto `h`, con una junta cada `plank` px. */
function grain(ctx: Ctx, w: number, h: number, plank: number): void {
  ctx.fillStyle = vertical(ctx, 0, h, WOOD.light, WOOD.mid);
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(91,58,34,0.28)';
  for (let y = plank; y < h; y += plank) ctx.fillRect(0, y, w, Math.max(1, plank * 0.08));
  ctx.fillStyle = 'rgba(255,240,210,0.16)';
  for (let y = 0; y < h; y += plank) ctx.fillRect(0, y + plank * 0.14, w, Math.max(1, plank * 0.07));
}

/** Rodaja de madera con el centro de papel o de color: los botones redondos. */
export function discTexture(scene: Phaser.Scene, diameter: number, center: WoodColor): string {
  const D = Math.round(diameter);
  const s = Math.max(3, Math.round(D * 0.07));
  return ensure(scene, `madera-disco-${center}-${D}`, D, D + s, (ctx) => {
    const c = D / 2;
    const disc = (r: number, style: string | CanvasGradient, cy = c): void => {
      ctx.fillStyle = style;
      ctx.beginPath();
      ctx.arc(c, cy, r, 0, Math.PI * 2);
      ctx.fill();
    };
    disc(c, WOOD.shadow, c + s);
    // El canto del tronco se ve por debajo.
    disc(c, WOOD.edge, c + s * 0.55);
    disc(c, WOOD.edge);
    const line = Math.max(1.5, D * 0.035);
    disc(c - line, WOOD.mid);
    ctx.fillStyle = WOOD.dark;
    const steps = 40;
    for (let i = 0; i < steps; i += 2) {
      ctx.beginPath();
      ctx.moveTo(c, c);
      ctx.arc(c, c, c - line, (i / steps) * Math.PI * 2, ((i + 1) / steps) * Math.PI * 2);
      ctx.fill();
    }
    const r = c * DISC_CENTER;
    disc(r + Math.max(1, D * 0.015), 'rgba(91,58,34,0.55)');
    const color = WOOD_FILL[center];
    const light = ctx.createRadialGradient(c, c * 0.75, 0, c, c, r);
    light.addColorStop(0, color.top);
    light.addColorStop(1, color.bottom);
    disc(r, light);
  });
}

/** Lo que mide el marco de una ventana de ese tamaño: el papel empieza ahí. */
export const plankFrame = (w: number, h: number): number => Math.max(8, Math.round(Math.min(w, h) * 0.036));

/** Ventana: marco de tablas con una bola amarilla en cada esquina, y papel dentro. */
export function plankTexture(scene: Phaser.Scene, w: number, h: number): string {
  const W = Math.round(w);
  const H = Math.round(h);
  const s = Math.max(4, Math.round(Math.min(W, H) * 0.02));
  return ensure(scene, `madera-ventana-${W}x${H}`, W, H + s, (ctx) => {
    const frame = plankFrame(W, H);
    const line = Math.max(2, Math.round(frame * 0.2));
    const r = frame * 1.1;
    fill(ctx, WOOD.shadow, 0, s, W, H, r);
    fill(ctx, WOOD.edge, 0, 0, W, H, r);
    ctx.save();
    roundedPath(ctx, line, line, W - 2 * line, H - 2 * line, r - line);
    ctx.clip();
    grain(ctx, W, H, Math.max(12, frame * 1.7));
    ctx.restore();
    const paper = (inset: number, style: string | CanvasGradient): void => fill(ctx, style, inset, inset, W - 2 * inset, H - 2 * inset, frame * 0.7);
    paper(frame - 2, 'rgba(91,58,34,0.6)');
    paper(frame, WOOD.line);
    const inside = ctx.createLinearGradient(0, frame, 0, H - frame);
    inside.addColorStop(0, WOOD.paperTop);
    inside.addColorStop(0.6, WOOD.paper);
    inside.addColorStop(1, WOOD.paperLow);
    paper(frame + 2, inside);
    const ball = frame * 0.42;
    for (const x of [frame * 0.62, W - frame * 0.62])
      for (const y of [frame * 0.62, H - frame * 0.62]) {
        ctx.fillStyle = WOOD.edge;
        ctx.beginPath();
        ctx.arc(x, y, ball + Math.max(1, line * 0.6), 0, Math.PI * 2);
        ctx.fill();
        const shine = ctx.createRadialGradient(x - ball * 0.35, y - ball * 0.35, 0, x, y, ball);
        shine.addColorStop(0, '#ffe98a');
        shine.addColorStop(0.7, WOOD.yellow);
        shine.addColorStop(1, '#d99a12');
        ctx.fillStyle = shine;
        ctx.beginPath();
        ctx.arc(x, y, ball, 0, Math.PI * 2);
        ctx.fill();
      }
  });
}

/** Un trozo de mesa de tablas, para repetirlo detrás del mapa. */
export function tableTexture(scene: Phaser.Scene): string {
  return ensure(scene, 'madera-mesa', 512, 160, (ctx) => grain(ctx, 512, 160, 40));
}

/** Sello redondo: ✓ blanco sobre verde (hecho) o estrella blanca sobre amarillo (elegido). */
export function stampTexture(scene: Phaser.Scene, diameter: number, done: boolean): string {
  const D = Math.round(diameter);
  return ensure(scene, `madera-sello-${done ? 'hecho' : 'elegido'}-${D}`, D, D, (ctx) => {
    const c = D / 2;
    const disc = (r: number, color: string): void => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(c, c, r, 0, Math.PI * 2);
      ctx.fill();
    };
    disc(c, WOOD.edge);
    disc(c * 0.9, done ? WOOD_FILL.verde.bottom : WOOD_FILL.amarillo.bottom);
    ctx.beginPath();
    if (done) {
      ctx.moveTo(D * 0.27, D * 0.53);
      ctx.lineTo(D * 0.44, D * 0.69);
      ctx.lineTo(D * 0.74, D * 0.34);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = D * 0.13;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
      return;
    }
    for (let i = 0; i < 10; i++) {
      const r = c * (i % 2 ? 0.3 : 0.68);
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      ctx.lineTo(c + Math.cos(a) * r, c * 1.03 + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  });
}

/** Tablilla de madera: títulos y avisos, con letra blanca encima. */
export function plaqueTexture(scene: Phaser.Scene, w: number, h: number): string {
  const W = Math.round(w);
  const H = Math.round(h);
  const s = shadowOf(H);
  return ensure(scene, `madera-tablilla-${W}x${H}`, W, H + s, (ctx) => {
    const r = Math.min(H * 0.26, 18);
    const line = Math.max(2, Math.round(H * 0.06));
    fill(ctx, WOOD.shadow, 0, s, W, H, r);
    fill(ctx, WOOD.edge, 0, 0, W, H, r);
    ctx.save();
    roundedPath(ctx, line, line, W - 2 * line, H - 2 * line, r - line);
    ctx.clip();
    grain(ctx, W, H, Math.max(14, H * 0.34));
    ctx.restore();
  });
}

/** Tablilla con borde de madera y el cuerpo de color o de papel: botones con letras, filas y barras. */
export function boardTexture(scene: Phaser.Scene, w: number, h: number, color: WoodColor, radius = h * 0.32): string {
  const W = Math.round(w);
  const H = Math.round(h);
  const R = Math.round(Math.min(radius, H / 2));
  const s = shadowOf(H);
  return ensure(scene, `madera-boton-${color}-${W}x${H}-${R}`, W, H + s, (ctx) => {
    const line = Math.max(1, Math.round(H * 0.045));
    const rim = line + Math.max(2, Math.round(H * 0.075));
    fill(ctx, WOOD.shadow, 0, s, W, H, R);
    fill(ctx, WOOD.edge, 0, 0, W, H, R);
    fill(ctx, vertical(ctx, line, H - line, WOOD.light, WOOD.dark), line, line, W - 2 * line, H - 2 * line, R - line);
    const c = WOOD_FILL[color];
    fill(ctx, 'rgba(91,58,34,0.5)', rim - 1, rim - 1, W - 2 * rim + 2, H - 2 * rim + 2, R - rim + 1);
    fill(ctx, vertical(ctx, rim, H - rim, c.top, c.bottom), rim, rim, W - 2 * rim, H - 2 * rim, Math.max(2, R - rim));
  });
}

/** Ficha de papel: fotos, comidas y capítulos. */
export function cardTexture(scene: Phaser.Scene, w: number, h: number): string {
  const W = Math.round(w);
  const H = Math.round(h);
  const side = Math.min(W, H);
  const s = Math.max(2, Math.round(side * 0.04));
  return ensure(scene, `madera-ficha-${W}x${H}`, W, H + s, (ctx) => {
    const r = side * 0.13;
    const line = Math.max(2, Math.round(side * 0.03));
    fill(ctx, '#c39b5c', 0, s, W, H, r);
    fill(ctx, WOOD.line, 0, 0, W, H, r);
    fill(ctx, vertical(ctx, line, H - line, WOOD.paperTop, WOOD.paper), line, line, W - 2 * line, H - 2 * line, r - line);
  });
}

/** Pastilla de papel del contador de monedas. */
export function counterTexture(scene: Phaser.Scene, w: number, h: number): string {
  const W = Math.round(w);
  const H = Math.round(h);
  const s = shadowOf(H);
  return ensure(scene, `madera-contador-${W}x${H}`, W, H + s, (ctx) => {
    const line = Math.max(2, Math.round(H * 0.07));
    fill(ctx, WOOD.shadow, 0, s, W, H, H / 2);
    fill(ctx, WOOD.edge, 0, 0, W, H, H / 2);
    fill(ctx, WOOD.light, line * 0.5, line * 0.5, W - line, H - line, H / 2);
    fill(ctx, vertical(ctx, line, H - line, WOOD.paperTop, WOOD.paperLow), line * 1.4, line * 1.4, W - line * 2.8, H - line * 2.8, H / 2);
  });
}
