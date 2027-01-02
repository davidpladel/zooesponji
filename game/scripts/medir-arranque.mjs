// Cuánto tarda en salir el botón de jugar y qué se ha cargado hasta entonces, de una o varias compilaciones (para comparar antes y después).
// Uso (desde game/): node scripts/medir-arranque.mjs <carpeta> [<carpeta>…]    Repeticiones: VECES=5
// Sirve para comparar, no como tiempo de un móvil: es el Chrome del PC con el procesador frenado a la mitad (lo más parecido al Redmi Note 8T) y las 6 descargas a la vez de Android.
// La portada, al salir, vuelve a pedir los retratos: esa segunda petición es la marca de que ya está.
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve } from 'node:path';
import { chromium } from '@playwright/test';

const VECES = Number(process.env.VECES ?? 5);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.mp3': 'audio/mpeg' };
const folders = process.argv.slice(2).map((f) => resolve(f));
if (folders.length === 0) throw new Error('Falta la carpeta de la compilación.');

const serve = (root) =>
  new Promise((done) => {
    const server = createServer((req, res) => {
      const file = join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
      const at = existsSync(file) && statSync(file).isDirectory() ? join(file, 'index.html') : file;
      if (!at.startsWith(root) || !existsSync(at)) return void res.writeHead(404).end();
      res.writeHead(200, { 'Content-Type': TYPES[extname(at)] ?? 'application/octet-stream', 'Content-Length': statSync(at).size, 'Cache-Control': 'no-store' });
      createReadStream(at).pipe(res);
    }).listen(0, '127.0.0.1', () => done({ server, url: `http://127.0.0.1:${server.address().port}/` }));
  });

/** En la página: suma lo que se sube a la gráfica. */
const watch = () => {
  // El navegador solo apunta 250 ficheros si no se le dice otra cosa.
  performance.setResourceTimingBufferSize(3000);
  window.__subido = 0;
  for (const kind of [WebGLRenderingContext, WebGL2RenderingContext]) {
    const usual = kind.prototype.texImage2D;
    kind.prototype.texImage2D = function (...a) {
      const image = a.length === 6 ? a[5] : null;
      window.__subido += image ? image.width * image.height * 4 : a.length >= 9 && a[8] ? a[3] * a[4] * 4 : 0;
      return usual.apply(this, a);
    };
  }
};

const browser = await chromium.launch({ channel: process.env.CI ? undefined : 'chrome', args: ['--ignore-gpu-blocklist'] });
const sites = await Promise.all(folders.map(serve));
const results = folders.map(() => []);
for (let i = 0; i < VECES; i++) {
  for (const [f, { url }] of sites.entries()) {
    const context = await browser.newContext({ viewport: { width: 851, height: 393 }, locale: 'es-ES', userAgent: 'Mozilla/5.0 (Linux; Android 11; Redmi Note 8T) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36' });
    await context.route('**/*', (route) => route.request().url().startsWith(url) ? route.continue() : route.abort());
    const page = await context.newPage();
    await page.addInitScript(watch);
    await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: 2 });
    await page.goto(url, { waitUntil: 'commit' });
    await page.waitForFunction(() => performance.getEntriesByName(performance.getEntriesByType('resource').find((e) => e.name.includes('art/retratos'))?.name ?? '-').length > 1, undefined, { timeout: 30_000, polling: 100 });
    results[f].push(
      await page.evaluate(() => {
        const all = performance.getEntriesByType('resource');
        const title = all.filter((e) => e.name.includes('art/retratos'))[1].startTime;
        const before = all.filter((e) => e.startTime < title);
        const start = (part) => Math.round(all.find((e) => e.name.includes(part))?.startTime ?? -1);
        return { portada: Math.round(title), manifiesto: start('art/manifest'), ficheros: before.length, mb: before.reduce((n, e) => n + e.encodedBodySize, 0) / 1e6, grafica: window.__subido / 1e6 };
      }),
    );
    await context.close();
  }
}
await browser.close();
for (const { server } of sites) server.close();
const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
for (const [f, runs] of results.entries()) {
  const of = (key) => median(runs.map((r) => r[key]));
  console.log(`${folders[f]}\n  portada a los ${of('portada')} ms (${runs.map((r) => r.portada).join(', ')}); dibujos desde los ${of('manifiesto')} ms\n  ${of('ficheros')} ficheros, ${of('mb').toFixed(1)} MB leídos, ${of('grafica').toFixed(0)} MB en la gráfica`);
}
