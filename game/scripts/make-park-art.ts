// Dibuja el pavo real provisional (2.13.0, bloque 3) en game/art/parque/pavo.png: hoja de 3 columnas × 5 filas de
// 32×32 (96×160), como pide el prompt 5 de la spec. Filas 1–4: andando de frente, a la izquierda, a la derecha y de
// espaldas (el fotograma del centro, quieto); fila 5: de frente abriendo la cola (cerrada, a medias y abierta).
// Dibujo propio, va al repo público. El de David (`pavo-real.png`) lo sustituye con `override` en art.config.json.
// Contorno #414040 automático alrededor de todo, colores planos y sin semitransparencia.
// Uso: npm run make:park-art
import { PNG } from 'pngjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const F = 32;
const COLORS = {
  o: '414040', // contorno
  b: '1f64c8', // cuerpo azul
  B: '164a96', // alas, más oscuro
  n: '3a9be8', // cuello claro
  y: 'f0c040', // pico y oro de los ojos de la cola
  l: '9a7a50', // patas
  w: 'ffffff', // ojo
  g: '2e9a5a', // cola
  G: '1f6b40', // cola oscura
  e: '2a4fd0', // centro de los ojos de la cola
  t: '58c070', // borde claro de la cola
} as const;
type Color = keyof typeof COLORS;

class Frame {
  readonly px: (Color | null)[] = new Array(F * F).fill(null);
  set(x: number, y: number, c: Color): void {
    if (x >= 0 && y >= 0 && x < F && y < F) this.px[y * F + x] = c;
  }
  rect(x0: number, y0: number, x1: number, y1: number, c: Color): void {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.set(x, y, c);
  }
  ellipse(cx: number, cy: number, rx: number, ry: number, c: Color): void {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++)
        if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) this.set(x, y, c);
  }
  /** Contorno de 1 píxel alrededor de lo pintado (también por dentro, donde toca el hueco). */
  outline(): void {
    const filled = this.px.map((c) => c !== null && c !== 'o');
    for (let y = 0; y < F; y++)
      for (let x = 0; x < F; x++) {
        if (filled[y * F + x]) continue;
        const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
          const nx = x + dx!;
          const ny = y + dy!;
          return nx >= 0 && ny >= 0 && nx < F && ny < F && filled[ny * F + nx];
        });
        if (near) this.px[y * F + x] = 'o';
      }
  }
  mirrored(): Frame {
    const m = new Frame();
    for (let y = 0; y < F; y++) for (let x = 0; x < F; x++) m.px[y * F + (F - 1 - x)] = this.px[y * F + x]!;
    return m;
  }
}

/** Patas: `step` -1, 0 o 1 sube una u otra (paso). Tocan la fila 30 (el contorno, la 31: el borde de abajo). */
function legs(f: Frame, xs: [number, number], top: number, step: number): void {
  xs.forEach((x, i) => {
    const lift = (step === -1 && i === 0) || (step === 1 && i === 1) ? 1 : 0;
    f.rect(x, top, x, 30 - lift, 'l');
    f.set(x + (i === 0 ? -1 : 1), 30 - lift, 'l');
  });
}

function crest(f: Frame, cx: number, top: number): void {
  f.set(cx - 1, top, 'n');
  f.set(cx, top - 1, 'n');
  f.set(cx + 1, top, 'n');
}

function front(step: number): Frame {
  const f = new Frame();
  // La cola cerrada asoma por detrás, a los lados de las patas.
  f.rect(12, 24, 19, 28, 'G');
  legs(f, [13, 18], 25, step);
  f.ellipse(15.5, 21, 5, 5, 'b');
  f.rect(10, 19, 11, 24, 'B');
  f.rect(20, 19, 21, 24, 'B');
  f.rect(15, 12, 16, 17, 'n');
  f.ellipse(15.5, 11, 2.2, 2.2, 'b');
  f.set(14, 11, 'w');
  f.set(17, 11, 'w');
  f.set(15, 13, 'y');
  f.set(16, 13, 'y');
  crest(f, 15, 7);
  crest(f, 16, 7);
  f.outline();
  return f;
}

function back(step: number): Frame {
  const f = new Frame();
  legs(f, [13, 18], 26, step);
  f.ellipse(15.5, 20, 5, 5, 'B');
  // La cola cerrada cae hacia quien mira.
  f.rect(13, 23, 18, 29, 'g');
  f.rect(15, 24, 16, 29, 'G');
  f.set(14, 28, 'e');
  f.set(17, 28, 'e');
  f.rect(15, 12, 16, 16, 'n');
  f.ellipse(15.5, 11, 2.2, 2.2, 'b');
  crest(f, 15, 7);
  crest(f, 16, 7);
  f.outline();
  return f;
}

function right(step: number): Frame {
  const f = new Frame();
  // Cola larga hacia atrás (izquierda), afinándose.
  f.rect(2, 21, 10, 24, 'g');
  f.rect(1, 22, 3, 23, 'G');
  f.set(4, 22, 'e');
  f.set(8, 22, 'e');
  f.rect(2, 24, 9, 24, 'G');
  legs(f, [13, 17], 25, step);
  f.ellipse(14, 21, 6, 4, 'b');
  f.ellipse(12.5, 21, 3.5, 2.5, 'B');
  f.rect(18, 13, 19, 19, 'n');
  f.ellipse(20, 12, 2.2, 2.2, 'b');
  f.set(21, 11, 'w');
  f.set(23, 12, 'y');
  crest(f, 20, 8);
  f.outline();
  return f;
}

/** De frente con la cola abierta: `open` 0 cerrada, 1 a medias, 2 del todo. */
function fan(open: 0 | 1 | 2): Frame {
  if (open === 0) return front(0);
  const f = new Frame();
  const r = open === 1 ? 9 : 14.5;
  const cy = open === 1 ? 19 : 16;
  f.ellipse(15.5, cy, r, r * (open === 1 ? 0.8 : 0.95), 'g');
  f.ellipse(15.5, cy, r - 1.5, (r - 1.5) * (open === 1 ? 0.8 : 0.95), 'G');
  f.ellipse(15.5, cy, r - 3, (r - 3) * (open === 1 ? 0.8 : 0.95), 'g');
  // Ojos de las plumas: oro con el centro azul, en dos anillos.
  const rings = open === 1 ? [7] : [12, 7.5];
  for (const ring of rings) {
    const count = ring > 10 ? 9 : 6;
    for (let i = 0; i < count; i++) {
      const a = Math.PI * (1 + (i + 0.5) / count) - 0.15 + 0.3 * (i / (count - 1));
      const x = Math.round(15.5 + Math.cos(a) * ring);
      const y = Math.round(cy + Math.sin(a) * ring * 0.95);
      if (y > 22) continue;
      f.set(x, y, 'y');
      f.set(x + 1, y, 'y');
      f.set(x, y + 1, 'e');
      f.set(x + 1, y + 1, 'y');
    }
  }
  // Delante, el pavo de frente (sin la cola cerrada).
  const body = new Frame();
  legs(body, [13, 18], 25, 0);
  body.ellipse(15.5, 21, 5, 5, 'b');
  body.rect(10, 19, 11, 24, 'B');
  body.rect(20, 19, 21, 24, 'B');
  body.rect(15, 12, 16, 17, 'n');
  body.ellipse(15.5, 11, 2.2, 2.2, 'b');
  body.set(14, 11, 'w');
  body.set(17, 11, 'w');
  body.set(15, 13, 'y');
  body.set(16, 13, 'y');
  crest(body, 15, 7);
  crest(body, 16, 7);
  body.outline();
  // La cola, también con su contorno, y el cuerpo encima.
  f.outline();
  body.px.forEach((c, i) => {
    if (c) f.px[i] = c;
  });
  return f;
}

const rows: Frame[][] = [
  [front(-1), front(0), front(1)],
  [right(-1).mirrored(), right(0).mirrored(), right(1).mirrored()],
  [right(-1), right(0), right(1)],
  [back(-1), back(0), back(1)],
  [fan(0), fan(1), fan(2)],
];

const png = new PNG({ width: F * 3, height: F * 5 });
rows.forEach((row, r) =>
  row.forEach((frame, c) =>
    frame.px.forEach((color, i) => {
      if (!color) return;
      const x = c * F + (i % F);
      const y = r * F + Math.floor(i / F);
      const at = (y * F * 3 + x) * 4;
      const hex = COLORS[color];
      png.data[at] = parseInt(hex.slice(0, 2), 16);
      png.data[at + 1] = parseInt(hex.slice(2, 4), 16);
      png.data[at + 2] = parseInt(hex.slice(4, 6), 16);
      png.data[at + 3] = 255;
    }),
  ),
);

const outDir = resolve(dirname(fileURLToPath(import.meta.url)), '../art/parque');
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'pavo.png'), PNG.sync.write(png));
console.log('art/parque/pavo.png (96×160)');
