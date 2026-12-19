// Dibuja el arte provisional de montar a caballo (2.13.0) en game/art/caballos/: la silla de montar (32×16: sola a
// la izquierda y apoyada en la valla a la derecha), desde los píxeles de src/art/saddlePixels.ts. Dibujo propio, va
// al repo público. El dibujo de David (prompt 6, `silla.png`) lo sustituye con `override` en art.config.json.
// Uso: npm run make:horse-art
import { PNG } from 'pngjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SADDLE_ALONE, SADDLE_ON_FENCE, SADDLE_PALETTE } from '../src/art/saddlePixels.ts';

const outDir = resolve(dirname(fileURLToPath(import.meta.url)), '../art/caballos');
mkdirSync(outDir, { recursive: true });

const png = new PNG({ width: 32, height: 16 });
[SADDLE_ALONE, SADDLE_ON_FENCE].forEach((rows, frame) => {
  rows.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      const i = (y * 32 + frame * 16 + x) * 4;
      const hex = SADDLE_PALETTE[ch];
      if (!hex) return;
      png.data[i] = parseInt(hex.slice(0, 2), 16);
      png.data[i + 1] = parseInt(hex.slice(2, 4), 16);
      png.data[i + 2] = parseInt(hex.slice(4, 6), 16);
      png.data[i + 3] = 255;
    });
  });
});
writeFileSync(join(outDir, 'silla.png'), PNG.sync.write(png));
console.log('art/caballos/silla.png (32×16)');
