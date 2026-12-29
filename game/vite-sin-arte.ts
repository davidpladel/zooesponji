import { statSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import type { Connect, Plugin } from 'vite';

/**
 * Lo que se pide de `/art/` y no está responde 404. Vite, si no, contesta 200 con la página del juego: sin los dibujos importados (GitHub),
 * las pruebas creerían que `manifest.json` existe. Solo en `npm run dev` y `npm run preview`: no toca lo que se compila.
 */
export function missingArt(dir: string): Connect.NextHandleFunction {
  const art = resolve(dir, 'art') + sep;
  return (req, res, next) => {
    const path = new URL(req.url ?? '/', 'http://localhost').pathname;
    if (!path.startsWith('/art/')) return next();
    let file: string;
    try {
      file = resolve(dir, `.${decodeURIComponent(path)}`);
    } catch {
      file = '';
    }
    if (file.startsWith(art) && statSync(file, { throwIfNoEntry: false })?.isFile()) return next();
    res.statusCode = 404;
    res.end();
  };
}

export const artOr404 = (): Plugin => ({
  name: 'arte-o-404',
  configureServer: (server) => void server.middlewares.use(missingArt(server.config.publicDir)),
  configurePreviewServer: (server) => void server.middlewares.use(missingArt(resolve(server.config.root, server.config.build.outDir))),
});
