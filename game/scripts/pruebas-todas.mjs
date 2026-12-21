// Todas las pruebas del juego, una detrás de otra, con todo lo que dicen guardado en archivos para revisarlo después
// (2026-12-21). Uso, desde game/ y con `npm run dev` abierto en otra ventana:
//
//   npm run pruebas:todas                 tipos, unitarias y todas las de juego (unas 2-3 horas)
//   npm run pruebas:todas -- tests/e2e/smoke.spec.ts   solo esas pruebas de juego (tipos y unitarias, siempre)
//
// Deja una carpeta `informe-pruebas/AAAA-MM-DD_HH-MM/` (ignorada por git) con:
//   resumen.txt        lo primero que hay que leer: qué pasa, qué falla y dónde mirar
//   tipos.txt          la salida de `tsc`
//   unitarias.json     Vitest, prueba a prueba;  unitarias.txt, la consola
//   juego.json         Playwright, prueba a prueba (con los errores);  juego.txt, la consola
//   juego-html/        el informe de Playwright para abrir en el navegador (index.html)
//   juego-fallos/      de cada prueba que falla: captura, vídeo de los últimos pasos y traza
//   textos-caben/      lo que escribe el medidor de textos, si se ha lanzado
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const pad = (n) => String(n).padStart(2, '0');
const now = new Date();
const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}`;
const out = join('informe-pruebas', stamp);
mkdirSync(out, { recursive: true });
const only = process.argv.slice(2);
const summary = [`Pruebas del ${stamp.replace('_', ' a las ').replace(/-(\d\d)$/, ':$1')}${only.length ? ` (solo ${only.join(' ')})` : ''}`, ''];
const started = Date.now();
const minutes = (ms) => `${Math.round(ms / 60000)} min`;

function run(label, command, args, logFile, env = {}) {
  console.log(`\n== ${label} ==`);
  const t0 = Date.now();
  const r = spawnSync([command, ...args].join(' '), { shell: true, encoding: 'utf8', maxBuffer: 1 << 30, env: { ...process.env, FORCE_COLOR: '0', ...env } });
  const text = `${r.stdout ?? ''}${r.stderr ?? ''}`;
  writeFileSync(join(out, logFile), text, 'utf8');
  console.log(`${label}: ${r.status === 0 ? 'bien' : 'CON FALLOS'} (${minutes(Date.now() - t0)}) -> ${join(out, logFile)}`);
  return { ok: r.status === 0, text, ms: Date.now() - t0 };
}

// 1. Tipos.
const types = run('Tipos', 'npx', ['tsc', '--noEmit', '-p', '.'], 'tipos.txt');
const typeErrors = types.text.split('\n').filter((l) => l.includes('error TS'));
summary.push(`Tipos: ${types.ok ? 'bien' : `${typeErrors.length} errores (tipos.txt)`}`);
for (const l of typeErrors.slice(0, 20)) summary.push(`  ${l.trim()}`);

// 2. Unitarias.
run('Unitarias', 'npx', ['vitest', 'run', '--reporter=default', '--reporter=json', `--outputFile.json=${join(out, 'unitarias.json')}`], 'unitarias.txt');
try {
  const u = JSON.parse(readFileSync(join(out, 'unitarias.json'), 'utf8'));
  summary.push(`Unitarias: ${u.numPassedTests} bien, ${u.numFailedTests} fallan, de ${u.numTotalTests}`);
  for (const file of u.testResults) for (const t of file.assertionResults.filter((a) => a.status === 'failed')) summary.push(`  FALLA ${file.name.replace(/.*tests[\\/]/, 'tests/')} › ${t.fullName}`);
} catch {
  summary.push('Unitarias: no se pudo leer unitarias.json (mirar unitarias.txt)');
}

// 3. Pruebas de juego, de una en una (en paralelo el PC no da abasto y salen fallos falsos).
const e2e = run('Pruebas de juego', 'npx', ['playwright', 'test', '--workers=1', '--reporter=list,json,html', ...only], 'juego.txt', {
  PLAYWRIGHT_JSON_OUTPUT_NAME: join(out, 'juego.json'),
  PLAYWRIGHT_HTML_OUTPUT_DIR: join(out, 'juego-html'),
  PLAYWRIGHT_HTML_OPEN: 'never',
});
try {
  const j = JSON.parse(readFileSync(join(out, 'juego.json'), 'utf8'));
  const s = j.stats;
  summary.push(`Pruebas de juego: ${s.expected} bien, ${s.unexpected} fallan, ${s.flaky} pasan a la segunda, ${s.skipped} saltadas (${minutes(s.duration)})`);
  const walk = (suite, path) => {
    for (const spec of suite.specs ?? []) for (const t of spec.tests) {
      const last = t.results.at(-1);
      if (t.status === 'unexpected' || t.status === 'flaky') {
        summary.push(`  ${t.status === 'flaky' ? 'A LA SEGUNDA' : 'FALLA'} ${spec.file}:${spec.line} › ${[...path, spec.title].join(' › ')}`);
        const msg = (last?.error?.message ?? '').split('\n').filter(Boolean).slice(0, 3).join(' | ');
        if (msg) summary.push(`      ${msg.slice(0, 300)}`);
      }
    }
    for (const child of suite.suites ?? []) walk(child, child.title && !child.title.endsWith('.ts') ? [...path, child.title] : path);
  };
  for (const suite of j.suites) walk(suite, []);
} catch {
  summary.push(`Pruebas de juego: ${e2e.ok ? 'bien' : 'con fallos'}; no se pudo leer juego.json (mirar juego.txt)`);
}
if (existsSync('test-results')) {
  cpSync('test-results', join(out, 'juego-fallos'), { recursive: true });
  if (existsSync('test-results/textos-caben')) cpSync('test-results/textos-caben', join(out, 'textos-caben'), { recursive: true });
}

summary.push('', `Tiempo total: ${minutes(Date.now() - started)}`, '', 'Archivos: tipos.txt, unitarias.json/.txt, juego.json/.txt, juego-html/index.html, juego-fallos/ (captura, vídeo y traza de cada fallo).');
writeFileSync(join(out, 'resumen.txt'), summary.join('\n') + '\n', 'utf8');
console.log(`\n${summary.join('\n')}\n\nInforme en ${out}`);
