// Dibuja el arte provisional del acuario (2.13.0) en game/art/acuario/: los 4 delfines (hoja de 192×128, 4×4
// fotogramas de 48×32 mirando a la derecha) y los juguetes (64×16: pez, pelota, aro y grano). Dibujo propio, así
// que va al repo público. Los dibujos de David (ChatGPT) lo sustituyen con `override` en art.config.json.
// Pixel art con contorno #414040, colores planos y sin semitransparencia.
// Uso: npm run make:aquarium-art
import { PNG } from 'pngjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

type Rgb = [number, number, number];
const hex = (h: string): Rgb => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
const OUTLINE = hex('414040');

const outDir = resolve(dirname(fileURLToPath(import.meta.url)), '../art/acuario');
mkdirSync(outDir, { recursive: true });

/** Lienzo de colores (null = transparente). */
class Canvas {
  px: (Rgb | null)[];
  readonly w: number;
  readonly h: number;
  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.px = new Array(w * h).fill(null);
  }
  get(x: number, y: number): Rgb | null {
    return x < 0 || y < 0 || x >= this.w || y >= this.h ? null : this.px[y * this.w + x]!;
  }
  set(x: number, y: number, c: Rgb | null): void {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = c;
  }
  /** Contorno de 1 px alrededor de lo pintado. */
  outline(): void {
    const add: [number, number][] = [];
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        if (this.get(x, y)) continue;
        if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => this.get(x + dx!, y + dy!) && this.get(x + dx!, y + dy!) !== OUTLINE)) add.push([x, y]);
      }
    for (const [x, y] of add) this.set(x, y, OUTLINE);
  }
  blit(into: PNG, ox: number, oy: number): void {
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        const c = this.get(x, y);
        const i = ((oy + y) * into.width + (ox + x)) * 4;
        into.data[i] = c ? c[0] : 0;
        into.data[i + 1] = c ? c[1] : 0;
        into.data[i + 2] = c ? c[2] : 0;
        into.data[i + 3] = c ? 255 : 0;
      }
  }
}

// --- Delfines ---

interface DolphinLook {
  file: string;
  body: Rgb;
  dark: Rgb;
  belly: Rgb;
  /** Muesca en la aleta de arriba (Ola). */
  notch?: boolean;
  /** Mejillas rosadas (Perla). */
  cheek?: Rgb;
  /** Manchitas en el lomo y cola más grande (Salpicón). */
  spots?: Rgb;
  bigTail?: boolean;
}

const LOOKS: DolphinLook[] = [
  { file: 'delfin.png', body: hex('7d9bb5'), dark: hex('5f7d97'), belly: hex('f2f6f8') }, // Burbuja
  { file: 'delfin-ola.png', body: hex('56677a'), dark: hex('3f4e5f'), belly: hex('eef2f5'), notch: true },
  { file: 'delfin-perla.png', body: hex('d7dde3'), dark: hex('b7c0c9'), belly: hex('ffffff'), cheek: hex('f29bb2') },
  { file: 'delfin-salpicon.png', body: hex('7d9bb5'), dark: hex('5f7d97'), belly: hex('f2f6f8'), spots: hex('4f6a85'), bigTail: true },
];

interface Pose {
  /** Giro en grados (positivo: morro hacia arriba). */
  angle: number;
  /** Cola: -1 abajo, 0 en medio, 1 arriba. */
  tail: number;
  mouth?: boolean;
  happy?: boolean;
  dy?: number;
}

const POSES: Pose[][] = [
  // Nadando: la cola sube y baja.
  [{ angle: 0, tail: 0 }, { angle: 0, tail: 1 }, { angle: 0, tail: 0 }, { angle: 0, tail: -1 }],
  // Saltando en arco: saliendo, arriba, bajando, entrando.
  [{ angle: 25, tail: -1 }, { angle: 8, tail: 0 }, { angle: -12, tail: 1 }, { angle: -25, tail: 1 }],
  // Atrapar (boca abierta, 2) y contento (2).
  [{ angle: 5, tail: 0, mouth: true }, { angle: 8, tail: 1, mouth: true }, { angle: 0, tail: 0, mouth: true, happy: true }, { angle: 0, tail: 1, mouth: true, happy: true }],
  // Empujando con el morro hacia arriba.
  [{ angle: 22, tail: -1, dy: 1 }, { angle: 26, tail: 0, dy: 0 }, { angle: 22, tail: 1, dy: -1 }, { angle: 26, tail: 0, dy: 0 }],
];

/** Color del delfín en el punto (u, v) de su cuerpo: u a lo largo (morro en +), v hacia abajo. Mide unos 42 px. */
function dolphinAt(u: number, v: number, look: DolphinLook, pose: Pose): Rgb | null {
  const span = look.bigTail ? 7 : 5.5;
  const c = pose.tail * 2; // la cola sube o baja
  // Ojo: punto oscuro de 2x2 (contento: rayita cerrada).
  if (pose.happy ? u >= 8 && u < 11 && v >= -3 && v < -2 : u >= 8.5 && u < 10.5 && v >= -3 && v < -1) return OUTLINE;
  // Cuerpo: elipse con la frente (melón) alta delante.
  const bu = (u - 1) / 14;
  const top = -7.2 * Math.sqrt(Math.max(0, 1 - bu * bu));
  const bottom = 6 * Math.sqrt(Math.max(0, 1 - bu * bu));
  if (Math.abs(bu) <= 1 && v >= top && v <= bottom) {
    if (look.cheek && u > 9 && u < 12.5 && v > 0 && v < 2) return look.cheek;
    if (look.spots && [[-7, -4.5], [-3, -5.5], [1, -5], [-9, -2.5], [4, -5]].some(([su, sv]) => Math.abs(u - su!) < 1 && Math.abs(v - sv!) < 0.9)) return look.spots;
    if (v > 1.2 && u > -9) return look.belly;
    if (v < top * 0.5) return look.dark;
    return look.body;
  }
  // Morro (pico corto), con la boca abierta al comer.
  if (u > 14 && u <= 19) {
    if (pose.mouth) {
      if (v >= -0.5 && v < 0.8) return look.body;
      if (v >= 0.8 && v < 2.2 && u < 18.5) return hex('b8475f');
      if (v >= 2.2 && v <= 3.2 && u < 18) return look.belly;
    } else if (v >= -0.5 && v <= 2) return v > 0.8 ? look.belly : look.body;
  }
  // Pedúnculo: se afina hacia la cola y la sigue al subir o bajar.
  if (u < -12 && u >= -19) {
    const k = (-12 - u) / 7; // 0..1
    const mid = c * k * 0.6;
    if (Math.abs(v - mid) <= 4 - 2.6 * k) return look.body;
  }
  // Aleta de la cola: abanico en V que se abre hacia atrás, con una muesca en el centro.
  if (u < -18 && u >= -24) {
    const k = (-18 - u) / 6; // 0..1
    const d = Math.abs(v - c);
    if (d <= 1.4 + span * k && !(k > 0.7 && d < 1.2)) return look.dark;
  }
  // Aleta de arriba, curvada hacia atrás (con muesca en Ola).
  if (v < -6 && v >= -12.5) {
    const h = -6 - v; // 0..6.5
    const back = -4 - h * 0.85;
    const front = 3 - h * 1.1;
    if (u >= back && u <= front) {
      if (look.notch && h > 2.5 && h < 4.2 && u > front - 2.2) return null;
      return look.dark;
    }
  }
  // Aleta del costado.
  if (v > 3.5 && v < 9 && u > -1 && u < 5 && u - 1 > (v - 3.5) * 0.7) return look.dark;
  return null;
}

function dolphinFrame(look: DolphinLook, pose: Pose): Canvas {
  const c = new Canvas(48, 32);
  const rad = (pose.angle * Math.PI) / 180;
  const cx = 25.5;
  const cy = 17 + (pose.dy ?? 0);
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 48; x++) {
      // Del píxel al cuerpo: girando al revés (con el morro hacia arriba si el ángulo es positivo).
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const u = dx * Math.cos(rad) - dy * Math.sin(rad);
      const v = dx * Math.sin(rad) + dy * Math.cos(rad);
      // Un poco más pequeño que el fotograma (escala 1/1.1): ni al saltar toca el borde.
      c.set(x, y, dolphinAt(u * 1.1, v * 1.1, look, pose));
    }
  c.outline();
  return c;
}

for (const look of LOOKS) {
  const sheet = new PNG({ width: 192, height: 128 });
  POSES.forEach((row, r) => row.forEach((pose, col) => dolphinFrame(look, pose).blit(sheet, col * 48, r * 32)));
  writeFileSync(join(outDir, look.file), PNG.sync.write(sheet));
  console.log('  ', look.file);
}

// --- Juguetes (y el grano del bloque 3) ---

function toy(draw: (c: Canvas) => void): Canvas {
  const c = new Canvas(16, 16);
  draw(c);
  c.outline();
  return c;
}
const disc = (c: Canvas, cx: number, cy: number, r: number, color: (x: number, y: number) => Rgb | null) => {
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= r) c.set(x, y, color(x, y));
};

const fish = toy((c) => {
  const silver = hex('c9d4dc');
  const dark = hex('8fa3b3');
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const u = x + 0.5 - 8.5;
      const v = y + 0.5 - 8;
      if ((u / 5.2) ** 2 + (v / 3) ** 2 <= 1) c.set(x, y, v < -0.5 ? dark : silver);
      if (u <= -4.5 && u >= -7 && Math.abs(v) <= (-4.5 - u) * 1.3 + 0.5) c.set(x, y, dark);
    }
  c.set(11, 7, OUTLINE);
});

const ball = toy((c) => {
  const red = hex('e53935');
  const yellow = hex('fdd835');
  const blue = hex('1e88e5');
  const white = hex('ffffff');
  disc(c, 8, 8, 6.4, (x, y) => {
    const a = Math.atan2(y + 0.5 - 8, x + 0.5 - 8);
    if (Math.hypot(x + 0.5 - 8, y + 0.5 - 8) < 1.6) return white;
    const seg = Math.floor(((a + Math.PI) / (2 * Math.PI)) * 6) % 6;
    return [red, white, yellow, white, blue, white][seg]!;
  });
});

const ring = toy((c) => {
  const orange = hex('fb8c00');
  const white = hex('ffffff');
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const d = Math.hypot(x + 0.5 - 8, y + 0.5 - 8);
      if (d <= 6.8 && d >= 3.6) {
        const a = Math.atan2(y + 0.5 - 8, x + 0.5 - 8);
        c.set(x, y, Math.floor(((a + Math.PI) / (2 * Math.PI)) * 8) % 2 === 0 ? orange : white);
      }
    }
});

const corn = toy((c) => {
  const yellow = hex('fbc02d');
  const light = hex('ffe082');
  for (const [x, y] of [[5, 11], [8, 11], [11, 11], [6, 9], [9, 9], [7, 7], [10, 8], [4, 12], [12, 12]] as const) {
    c.set(x, y, yellow);
    c.set(x + 1, y, yellow);
    c.set(x, y + 1, light);
    c.set(x + 1, y + 1, yellow);
  }
});

const toys = new PNG({ width: 64, height: 16 });
[fish, ball, ring, corn].forEach((t, i) => t.blit(toys, i * 16, 0));
writeFileSync(join(outDir, 'juguetes.png'), PNG.sync.write(toys));
console.log('   juguetes.png');
console.log('Arte provisional del acuario en', outDir);
