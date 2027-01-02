import { cpSync, readFileSync } from 'node:fs';
import { resolve, relative, sep } from 'node:path';
import { defineConfig } from 'vite';
import { artOr404 } from './vite-sin-arte';
import { isDevelopmentMap } from './src/art/publicFiles';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };
let publicDir: string;

export default defineConfig({
  // Rutas relativas: funciona en davidpladel.com/zoo/ y dentro de Capacitor.
  base: './',
  // Versión de la compilación: se añade a arte, audio y mapa (?v=) para saltarse cachés viejas.
  define: { __BUILD_ID__: JSON.stringify(Date.now().toString(36)), __APP_VERSION__: JSON.stringify(process.env.ZOO_VERSION_PRUEBA ?? version) },
  plugins: [
    artOr404(),
    {
      name: 'recursos-publicados',
      apply: 'build',
      configResolved(config) {
        publicDir = config.publicDir;
      },
      writeBundle({ dir }) {
        if (!publicDir || !dir) return;
        cpSync(publicDir, resolve(dir), {
          recursive: true,
          filter: (file) => !isDevelopmentMap(relative(publicDir, file).split(sep).join('/')),
        });
      },
    },
  ],
  server: { port: 5173, strictPort: true },
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 2000, copyPublicDir: false },
});
