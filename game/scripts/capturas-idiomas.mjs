// Capturas de todas las pantallas del recorrido de textos (tests/e2e/textos-caben.spec.ts), para revisarlas a ojo.
//
//   npm run capturas-idiomas
//   npm run capturas-idiomas -- --salida D:\capturas --idiomas de,ko --medidas baja,tableta
//
// Por defecto: los 7 idiomas nuevos de la 2.12.0, en las dos medidas de móvil (baja 568×320 y alargada 800×360),
// guardadas fuera del repo. Deja `<salida>/<idioma>/<medida>-<nn>-<pantalla>.png`. Playwright arranca el juego solo.
// De uno en uno (--workers=1): es una tanda pesada.
import { spawnSync } from 'node:child_process';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};

const salida = resolve(option('salida', join(homedir(), 'Documents', 'zooesponji-capturas', 'idiomas-2.12.0')));
const idiomas = option('idiomas', 'de,nl,pl,tr,id,ko,zh-TW').split(',');
const medidas = option('medidas', 'baja,alargada').split(',');

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// El título de cada prueba es «<idioma> <medida> › los textos caben (<idioma>, <medida>)».
const grep = `\\((${idiomas.map(escape).join('|')}), (${medidas.map(escape).join('|')})\\)`;

console.log(`Capturas en ${salida}\nIdiomas: ${idiomas.join(', ')} · medidas: ${medidas.join(', ')}\n`);
// Sin consola de por medio (la «|» del filtro la tomaría como tubería): node lanza Playwright directamente.
const cli = join(import.meta.dirname, '..', 'node_modules', '@playwright', 'test', 'cli.js');
const run = spawnSync(process.execPath, [cli, 'test', 'tests/e2e/textos-caben.spec.ts', '--workers=1', '-g', grep], {
  cwd: join(import.meta.dirname, '..'),
  stdio: 'inherit',
  env: { ...process.env, ZOO_CAPTURAS: salida },
});
console.log(`\nCapturas en ${salida}`);
process.exit(run.status ?? 1);
