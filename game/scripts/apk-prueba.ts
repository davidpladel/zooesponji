// Uso: npm run apk:prueba [-- carpeta de salida]
// Copia de prueba para el móvil: la vista nueva, el zoo grande y anuncios de prueba, sin estadísticas ni tablón, instalada al lado del juego
// de Play («Zoo PRUEBA», `.prueba`). El APK lleva arte privado: la salida va siempre fuera del repo y no se sube a ningún sitio.
import AdmZip from 'adm-zip';
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TRIAL_MARK, aabProblems, MAPPING, R8_METADATA } from './aabRules.ts';

const VERSION = '2.14.0-prueba';
const COINS = '20000';
const ID = 'com.davidpladel.zooesponji.prueba';
const TEST_PUBLISHER = 'ca-app-pub-3940256099942544';

const GAME = fileURLToPath(new URL('..', import.meta.url));
const ANDROID = join(GAME, 'android');
const ASSETS = join(ANDROID, 'app/src/main/assets');
const SDK = process.env.ANDROID_HOME ?? join(homedir(), 'AppData/Local/Android/Sdk');
// Gradle 8.14 no arranca con el Java 25 de Android Studio.
const JAVA = process.env.JAVA_HOME ?? join(homedir(), '.jdks/jbr-21.0.11');
const out = resolve(process.argv[2] ?? 'C:/Projects/games/zooesponji-apk-prueba');
if (!relative(resolve(GAME, '..'), out).startsWith('..') && !/^[a-z]:/i.test(relative(resolve(GAME, '..'), out))) throw new Error('La salida tiene que ir fuera del repo.');
if (!existsSync(join(GAME, 'public/art/manifest.json'))) throw new Error('Faltan los dibujos: npm run art:import.');

// Lo de aquí manda sobre cualquier `.env`: ni bloques de anuncios reales, ni Matomo, ni el servidor de la comunidad.
const env: NodeJS.ProcessEnv = {
  ...process.env,
  ANDROID_HOME: SDK,
  JAVA_HOME: JAVA,
  ZOO_VERSION_PRUEBA: VERSION,
  VITE_ADMOB_TESTING: '1',
  VITE_VISTA_PRUEBA: '1',
  VITE_REGALO_PRUEBA: COINS,
  VITE_ADMOB_REWARDED: '',
  VITE_ADMOB_REWARDED_INTERSTITIAL: '',
  VITE_MATOMO_URL: '',
  VITE_MATOMO_SITE: '',
  VITE_MATOMO_DIMS: '',
  VITE_COMMUNITY_URL: '',
};

function run(command: string, cwd = GAME): void {
  console.log(`\n> ${command}`);
  const { status } = spawnSync(command, { cwd, env, stdio: 'inherit', shell: true });
  if (status !== 0) throw new Error(`Ha fallado: ${command}`);
}

function read(tool: string, args: string[]): string {
  const { status, stdout, stderr } = spawnSync(tool, args, { env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (status !== 0) throw new Error(`Ha fallado ${tool}: ${stderr}`);
  return stdout;
}

const built = join(ANDROID, 'app/build/outputs/apk/prueba/app-prueba.apk');
const mapping = join(ANDROID, 'app/build/outputs/mapping/prueba');
rmSync(built, { force: true });
rmSync(mapping, { recursive: true, force: true });
try {
  run('npx tsc --noEmit');
  // Con su propio modo no se lee `.env.production.local`.
  run('npx vite build --mode prueba --outDir dist-prueba --emptyOutDir');
  writeFileSync(join(GAME, 'dist-prueba', TRIAL_MARK), `${VERSION}\nCopia de prueba: nunca para Play.\n`);
  run('npx cap sync android');
  run('.\\gradlew.bat :app:assemblePrueba --console=plain', ANDROID);
} finally {
  // Que la siguiente compilación para Play no se encuentre el juego de prueba: obliga a repetir `cap sync`.
  rmSync(join(ASSETS, 'public'), { recursive: true, force: true });
  rmSync(join(ASSETS, 'capacitor.config.json'), { force: true });
}

// Lo que lleva el APK de verdad.
const zip = new AdmZip(built);
const entries = zip.getEntries();
const names = entries.map((entry) => entry.entryName);
const text = (name: string): string => zip.readAsText(name);
const scripts = names.filter((name) => /^assets\/public\/.*\.js$/.test(name)).map(text).join('\n');
const tools = join(SDK, 'build-tools/36.0.0');
const badging = read(join(tools, 'aapt2.exe'), ['dump', 'badging', built]);
const manifest = read(join(tools, 'aapt2.exe'), ['dump', 'xmltree', '--file', 'AndroidManifest.xml', built]);
const signer = read(join(JAVA, 'bin/java.exe'), ['-jar', join(tools, 'lib/apksigner.jar'), 'verify', '--print-certs', built]);
const publishers = [...`${scripts}\n${manifest}`.matchAll(/ca-app-pub-\d+/g)].map(([id]) => id);
const art = JSON.parse(text('assets/public/art/manifest.json')) as { parque3dGrande?: unknown; dibujos3d?: object };
const config = join(mapping, 'configuration.txt');
// Las mismas reglas de R8 que el AAB de Play; en un APK, sus dos ficheros van fuera.
const r8 = aabProblems([R8_METADATA, ...(existsSync(join(mapping, 'mapping.txt')) ? [MAPPING] : [])], existsSync(config) ? readFileSync(config, 'utf8') : null);

const checks: [string, boolean][] = [
  [`identificador ${ID}`, badging.includes(`package: name='${ID}'`)],
  ['nombre «Zoo PRUEBA»', badging.includes("application-label:'Zoo PRUEBA'")],
  [`versión ${VERSION} (Android y pie del menú)`, badging.includes(`versionName='${VERSION}'`) && scripts.includes(VERSION)],
  ['firma de pruebas, no la de Play', /CN=Android Debug/.test(signer)],
  ['código reducido con R8', r8.length === 0],
  ['no se puede depurar (como la de Play)', !badging.includes('application-debuggable')],
  ['todos los anuncios son los de prueba de Google', publishers.length > 0 && publishers.every((id) => id === TEST_PUBLISHER)],
  ['ninguna dirección de estadísticas ni de la comunidad', !/matomo\.php["'`]?\s*[,;]?\s*https|api\.zooesponji\.com/.test(scripts) && !/VITE_MATOMO_(URL|SITE):\s*["'`][^"'`]/.test(scripts)],
  ['ningún token', !/token_auth|MATOMO_TOKEN/.test(scripts)],
  ['vista nueva encendida', /VITE_VISTA_PRUEBA:\s*["'`]1/.test(scripts)],
  ['mapa grande', names.includes('assets/public/assets/maps/zoo-grande.tmj') && art.parque3dGrande !== undefined],
  ['dibujos nuevos', Object.keys(art.dibujos3d ?? {}).length > 0 && names.filter((name) => /^assets\/public\/art\/3d-.*\.webp$/.test(name)).length > 0],
];
console.log('');
for (const [what, ok] of checks) console.log(`${ok ? 'BIEN' : 'MAL '}  ${what}`);
console.log(`      versionCode ${/versionCode='(\d+)'/.exec(badging)?.[1]} · ${names.filter((name) => name.startsWith('assets/public/art/')).length} ficheros de dibujos · ${(statSync(built).size / 1_000_000).toFixed(1)} MB`);
if (checks.some(([, ok]) => !ok)) {
  console.error('\nEl APK no pasa: no se copia.');
  process.exit(1);
}
mkdirSync(out, { recursive: true });
copyFileSync(built, join(out, 'zoo-prueba.apk'));
copyFileSync(join(mapping, 'mapping.txt'), join(out, 'mapping.txt'));
copyFileSync(join(GAME, 'scripts/medir-movil.ps1'), join(out, 'medir-movil.ps1'));
console.log(`\nListo: ${join(out, 'zoo-prueba.apk')}`);
