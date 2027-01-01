import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/** El medidor del móvil (`scripts/medir-movil.ps1`) con un adb de mentira: el 2026-12-30 la copia del registro se cortó y el informe dijo «0 gráficos perdidos». */
const APP = 'com.davidpladel.zooesponji.prueba';
const line = (time: string, text: string): string => `12-30 ${time}  500  500 I Capacitor/Console: ${text}`;

/** Así sabe el guion que el proceso 500 es el juego. */
const START = `12-30 10:00:00.500  900  900 I ActivityManager: Start proc 500:${APP}/u0a1 for top-activity`;

/** Lanza el guion entero. Cada vez que pide el registro le toca el siguiente trozo, y se corta; el último se queda esperando. */
function measure(parts: string[][], end: string): { report: string; log: string } {
  const dir = mkdtempSync(join(tmpdir(), 'zoo-medir-'));
  try {
    copyFileSync(fileURLToPath(new URL('../../scripts/medir-movil.ps1', import.meta.url)), join(dir, 'medir-movil.ps1'));
    writeFileSync(join(dir, 'partes.json'), JSON.stringify(parts));
    // En lotes de Windows, que arrancan al momento; solo el registro necesita algo más.
    writeFileSync(
      join(dir, 'adb.cmd'),
      [
        '@echo off', 'set "A=%*"', 'set "A=%A:"=%"',
        'if "%1"=="logcat" goto registro',
        'if "%1"=="devices" echo abc\tdevice',
        'if not "%A:pm path=%"=="%A%" echo package:/data/app/base.apk',
        'if "%A:date =%"=="%A%" exit /b',
        // La última hora se da con el registro ya copiado entero: aquí las pausas de quien juega no existen.
        'if not exist "%~dp0hora" (echo 12-30 10:00:00.000& echo.>"%~dp0hora"& exit /b)',
        ':espera', 'if not exist "%~dp0listo" (ping -n 2 127.0.0.1 >nul& goto espera)',
        'ping -n 2 127.0.0.1 >nul', `echo 12-30 ${end}`, 'exit /b',
        ':registro', `"${process.execPath}" "%~dp0registro.cjs"`,
      ].join('\r\n'),
    );
    writeFileSync(join(dir, 'registro.cjs'), `
const fs = require('fs'), path = require('path');
const at = (f) => path.join(__dirname, f);
const n = fs.existsSync(at('n')) ? Number(fs.readFileSync(at('n'), 'utf8')) : 0;
fs.writeFileSync(at('n'), String(n + 1));
const parts = JSON.parse(fs.readFileSync(at('partes.json'), 'utf8'));
for (const l of parts[n] ?? []) console.log(l);
if (n >= parts.length - 1) fs.writeFileSync(at('listo'), '');
if (n >= parts.length - 1) setTimeout(() => {}, 5000);`);
    const run = spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', join(dir, 'medir-movil.ps1'), '-Adb', join(dir, 'adb.cmd'), '-SinPausas'], { encoding: 'utf8', timeout: 90_000 });
    const folder = readdirSync(dir).find((name) => name.startsWith('medida-'));
    if (!folder || !existsSync(join(dir, folder, 'informe.txt'))) throw new Error(run.stderr + run.stdout);
    return { report: readFileSync(join(dir, folder, 'informe.txt'), 'utf8'), log: readFileSync(join(dir, folder, 'registro.txt'), 'utf8') };
  } finally {
    rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
}

describe.skipIf(process.platform !== 'win32')('medidor del móvil: la copia del registro se corta', () => {
  it('la reanuda desde la última línea, sin repetirla, y dice que está completo', () => {
    const { report, log } = measure([[START, line('10:00:01.000', 'uno'), line('10:00:02.000', 'dos')], [line('10:00:02.000', 'dos'), line('10:00:03.000', 'WebGL Context lost')]], '10:00:05.000');
    expect(report).toContain('Registro completo');
    expect(report).toContain('Gráficos perdidos («WebGL Context lost»): 1. ');
    expect(log.match(/dos/g)).toHaveLength(1);
  }, 100_000);

  it('si se pierde un rato, lo dice y no da el cero por bueno', () => {
    const { report } = measure([[START, line('10:00:01.000', 'uno')], [line('10:08:39.000', 'dos')]], '10:20:00.000');
    expect(report).toMatch(/SIN REGISTRO de 10:00:01 a 10:08:39 \(518 s\)/);
    expect(report).toMatch(/SIN REGISTRO de 10:08:39 a 10:20:00/);
    expect(report).toContain('0 (SOLO de los ratos con registro)');
  }, 100_000);
});
