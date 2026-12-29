/** Dibujos propios de «no queda sitio» (Canvas 2D, sin arte de terceros): el móvil lleno, el peque que llama a un mayor y «mirar otra vez». */
export type SpaceCtx = Pick<
  CanvasRenderingContext2D,
  'beginPath' | 'moveTo' | 'lineTo' | 'closePath' | 'fill' | 'stroke' | 'arc' | 'quadraticCurveTo' | 'save' | 'restore' | 'fillStyle' | 'strokeStyle' | 'lineWidth' | 'lineCap' | 'lineJoin'
>;

const RED = '#e8503f';

function box(ctx: SpaceCtx, x: number, y: number, w: number, h: number, r: number, fill: string): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  ctx.fill();
}

function disc(ctx: SpaceCtx, x: number, y: number, r: number, fill: string): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function shape(ctx: SpaceCtx, points: readonly (readonly [number, number])[], fill: string): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

function line(ctx: SpaceCtx, points: readonly (readonly [number, number])[], width: number, color: string): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();
}

const TILES = ['#7dd3f5', '#ffdf6b', '#ff9484', '#8fd84e', '#c9a2ee'];

/** Un móvil con la pantalla llena de cosas hasta arriba y un aviso rojo en la esquina. */
export function drawFullPhone(ctx: SpaceCtx, w: number, h: number): void {
  ctx.save();
  const badge = w * 0.2;
  const left = w * 0.06;
  const top = badge * 0.7;
  const bodyW = w * 0.8;
  const bodyH = h - top - h * 0.02;
  box(ctx, left, top, bodyW, bodyH, w * 0.13, '#3f4a5a');
  const sx = left + bodyW * 0.08;
  const sy = top + bodyH * 0.07;
  const sw = bodyW * 0.84;
  const sh = bodyH * 0.86;
  box(ctx, sx, sy, sw, sh, w * 0.05, '#fff8e6');
  const cols = 3;
  const rows = 5;
  const gap = sw * 0.035;
  const tw = (sw - gap * (cols + 1)) / cols;
  const th = (sh - gap * (rows + 1)) / rows;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = sx + gap + col * (tw + gap);
      const y = sy + gap + row * (th + gap);
      box(ctx, x, y, tw, th, Math.min(tw, th) * 0.2, TILES[(row * 2 + col) % TILES.length]!);
      const kind = (row + col * 2) % 3;
      // Una foto, un vídeo o una canción.
      if (kind === 0) {
        shape(ctx, [[x + tw * 0.14, y + th * 0.82], [x + tw * 0.42, y + th * 0.36], [x + tw * 0.6, y + th * 0.62], [x + tw * 0.7, y + th * 0.5], [x + tw * 0.88, y + th * 0.82]], '#ffffff');
        disc(ctx, x + tw * 0.74, y + th * 0.28, Math.min(tw, th) * 0.1, '#ffffff');
      } else if (kind === 1) shape(ctx, [[x + tw * 0.34, y + th * 0.24], [x + tw * 0.74, y + th * 0.5], [x + tw * 0.34, y + th * 0.76]], '#ffffff');
      else {
        disc(ctx, x + tw * 0.38, y + th * 0.7, Math.min(tw, th) * 0.14, '#ffffff');
        line(ctx, [[x + tw * 0.5, y + th * 0.7], [x + tw * 0.5, y + th * 0.26], [x + tw * 0.7, y + th * 0.34]], Math.min(tw, th) * 0.09, '#ffffff');
      }
    }
  }
  const bx = w - badge * 1.05;
  const by = badge * 1.05;
  disc(ctx, bx, by, badge, '#ffffff');
  disc(ctx, bx, by, badge * 0.84, RED);
  line(ctx, [[bx, by - badge * 0.42], [bx, by + badge * 0.08]], badge * 0.24, '#ffffff');
  disc(ctx, bx, by + badge * 0.44, badge * 0.14, '#ffffff');
  ctx.restore();
}

interface Person {
  skin: string;
  hair: string;
  shirt: string;
  legs: string;
  /** Tamaño de la cabeza en partes de su altura: los peques la tienen más grande. */
  head: number;
}

/** Cuerpo, piernas y cabeza de un muñeco de `tall` de alto con los pies en `foot`. Da dónde están los hombros y la cara. */
function person(ctx: SpaceCtx, x: number, foot: number, tall: number, p: Person): { shoulder: number; half: number; face: number; r: number } {
  const r = tall * p.head;
  const face = foot - tall + r * 1.12;
  const shoulder = face + r * 1.05;
  const half = tall * 0.13;
  const hip = foot - tall * 0.27;
  for (const side of [-1, 1]) line(ctx, [[x + side * half * 0.5, hip], [x + side * half * 0.5, foot - tall * 0.05]], half * 0.8, p.legs);
  box(ctx, x - half, shoulder - r * 0.15, half * 2, hip - shoulder + r * 0.3, half * 0.5, p.shirt);
  disc(ctx, x, face - r * 0.12, r, p.hair);
  disc(ctx, x, face + r * 0.08, r * 0.88, p.skin);
  // Flequillo.
  ctx.fillStyle = p.hair;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.84, face - r * 0.1);
  ctx.quadraticCurveTo(x - r * 0.2, face - r * 0.35, x + r * 0.1, face - r * 0.72);
  ctx.quadraticCurveTo(x + r * 0.4, face - r * 0.3, x + r * 0.84, face - r * 0.1);
  ctx.quadraticCurveTo(x + r * 0.7, face - r, x, face - r);
  ctx.quadraticCurveTo(x - r * 0.7, face - r, x - r * 0.84, face - r * 0.1);
  ctx.fill();
  for (const side of [-1, 1]) disc(ctx, x + side * r * 0.34, face + r * 0.14, r * 0.11, '#3b2616');
  return { shoulder: shoulder + tall * 0.03, half, face, r };
}

/** Un peque con los brazos en alto que llama, y un mayor que le hace caso. */
export function drawCall(ctx: SpaceCtx, w: number, h: number): void {
  ctx.save();
  const foot = h * 0.97;
  const kidX = w * 0.24;
  const kidTall = h * 0.62;
  const kidLook: Person = { skin: '#f6c9a0', hair: '#7a4a1c', shirt: '#ffc62e', legs: '#3f7fc4', head: 0.2 };
  const kid = person(ctx, kidX, foot, kidTall, kidLook);
  for (const side of [-1, 1]) {
    const hand: [number, number] = [kidX + side * kid.half * 2.3, kid.face - kid.r * 0.55];
    line(ctx, [[kidX + side * kid.half * 0.8, kid.shoulder], hand], kid.half * 0.55, kidLook.shirt);
    disc(ctx, hand[0], hand[1], kid.half * 0.4, kidLook.skin);
  }
  // La boca abierta de quien llama.
  disc(ctx, kidX, kid.face + kid.r * 0.52, kid.r * 0.22, '#a8322a');

  const bigX = w * 0.76;
  const bigLook: Person = { skin: '#e9b48a', hair: '#4a3323', shirt: '#4fae6a', legs: '#6b5a8e', head: 0.135 };
  const big = person(ctx, bigX, foot, h * 0.93, bigLook);
  const elbow: [number, number] = [bigX - big.half * 1.7, big.shoulder + big.half * 1.1];
  const palm: [number, number] = [bigX - big.half * 2.5, big.shoulder + big.half * 0.2];
  line(ctx, [[bigX - big.half * 0.8, big.shoulder + big.half * 0.1], elbow, palm], big.half * 0.5, bigLook.shirt);
  disc(ctx, palm[0], palm[1], big.half * 0.38, bigLook.skin);
  line(ctx, [[bigX + big.half * 0.85, big.shoulder + big.half * 0.1], [bigX + big.half * 1.3, big.shoulder + big.half * 2.2]], big.half * 0.5, bigLook.shirt);
  disc(ctx, bigX + big.half * 1.3, big.shoulder + big.half * 2.4, big.half * 0.36, bigLook.skin);
  ctx.strokeStyle = '#a8322a';
  ctx.lineCap = 'round';
  ctx.lineWidth = big.r * 0.1;
  ctx.beginPath();
  ctx.moveTo(bigX - big.r * 0.3, big.face + big.r * 0.44);
  ctx.quadraticCurveTo(bigX, big.face + big.r * 0.72, bigX + big.r * 0.3, big.face + big.r * 0.44);
  ctx.stroke();

  // Las ondas de la voz, del peque hacia el mayor.
  ctx.strokeStyle = RED;
  ctx.lineCap = 'round';
  ctx.lineWidth = h * 0.024;
  const voice = kid.face - kid.r * 1.5;
  for (const r of [0.05, 0.1, 0.15]) {
    ctx.beginPath();
    ctx.arc(w * 0.36, voice, h * r, -1.15, 0.15);
    ctx.stroke();
  }
  ctx.restore();
}

/** Flecha que da la vuelta: mirar otra vez. */
export function drawRetry(ctx: SpaceCtx, w: number, h: number, color = '#ffffff'): void {
  ctx.save();
  const size = Math.min(w, h);
  const c = size / 2;
  const r = size * 0.32;
  const end = -0.55;
  ctx.strokeStyle = color;
  ctx.lineWidth = size * 0.13;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(c, c, r, end - 4.9, end - 0.25);
  ctx.stroke();
  // La punta, en el final del arco y mirando hacia donde gira.
  const x = c + Math.cos(end) * r;
  const y = c + Math.sin(end) * r;
  const go = end + Math.PI / 2;
  const at = (along: number, side: number): [number, number] => [x + Math.cos(go) * along + Math.cos(end) * side, y + Math.sin(go) * along + Math.sin(end) * side];
  shape(ctx, [at(size * 0.18, 0), at(-size * 0.12, size * 0.17), at(-size * 0.12, -size * 0.19)], color);
  ctx.restore();
}

