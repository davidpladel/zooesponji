// Reglas sobre el manifiesto fusionado de Android (el que de verdad va en el paquete). Sin dependencias.

/** Identificador público de pruebas de Google: vale para compilar y probar, nunca para publicar. */
export const TEST_APP_ID = 'ca-app-pub-3940256099942544~3347511713';

const APP_ID = /^ca-app-pub-\d{16}~\d{10}$/;
const APP_ID_NAME = 'com.google.android.gms.ads.APPLICATION_ID';
const DELAY_NAME = 'com.google.android.gms.ads.DELAY_APP_MEASUREMENT_INIT';

function metaValue(xml: string, name: string): string | null {
  for (const [tag] of xml.matchAll(/<meta-data\b[^>]*>/g)) {
    if (!tag.includes(`android:name="${name}"`)) continue;
    return /android:value="([^"]*)"/.exec(tag)?.[1] ?? null;
  }
  return null;
}

/** Lo que incumple el manifiesto. Con `release`, además exige el identificador real de AdMob. */
export function manifestProblems(xml: string, opts: { release?: boolean } = {}): string[] {
  const problems: string[] = [];
  for (const match of xml.matchAll(/<uses-permission(?:-sdk-23)?\b[^>]*android:name="([^"]+)"/g)) {
    const name = match[1] ?? '';
    // Una app para niños no puede pedir el identificador de publicidad ni los permisos de «AdServices».
    if (/AD_ID|ADSERVICES/.test(name)) problems.push(`Permiso de publicidad que no debe estar: ${name}`);
  }
  const appId = metaValue(xml, APP_ID_NAME);
  if (appId === null) problems.push(`Falta el identificador de la app de AdMob (${APP_ID_NAME}).`);
  else if (!APP_ID.test(appId)) problems.push(`El identificador de la app de AdMob no tiene la forma esperada: ${appId}`);
  else if (opts.release && appId === TEST_APP_ID) {
    problems.push('El paquete lleva el identificador de pruebas de Google: falta android/admob.properties o la variable ZOO_ADMOB_APP_ID.');
  }
  if (metaValue(xml, DELAY_NAME) !== 'true') problems.push(`Falta retrasar la medición del SDK (${DELAY_NAME} = true).`);
  // Sin la marca de juego, Android 16 ignora en las tabletas la orientación apaisada (y el juego puede salir en vertical).
  const application = /<application\b[^>]*>/.exec(xml)?.[0] ?? '';
  if (!application.includes('android:appCategory="game"')) problems.push('Falta android:appCategory="game" en <application>.');
  return problems;
}

const UNIT = /^ca-app-pub-\d{16}\/\d{10}$/;
const TEST_PUBLISHER = 'ca-app-pub-3940256099942544';
const UNIT_KEYS = ['VITE_ADMOB_REWARDED', 'VITE_ADMOB_REWARDED_INTERSTITIAL'];

function readEnv(text: string | null): Map<string, string> {
  const env = new Map<string, string>();
  for (const line of (text ?? '').split(/\r?\n/)) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (match) env.set(match[1]!, match[2]!);
  }
  return env;
}

/** Lo que impide publicar en `.env.production.local` (`null`: no existe): anuncios de prueba encendidos o bloques reales que faltan. */
export function envProblems(text: string | null): string[] {
  const env = readEnv(text);
  const problems: string[] = [];
  if (env.get('VITE_ADMOB_TESTING') === '1') problems.push('VITE_ADMOB_TESTING=1: el paquete pediría anuncios de prueba. Quita esa línea antes de publicar.');
  const missing = UNIT_KEYS.filter((key) => {
    const unit = env.get(key) ?? '';
    return !UNIT.test(unit) || unit.startsWith(TEST_PUBLISHER);
  });
  if (missing.length > 0) problems.push(`Falta el bloque real de AdMob en .env.production.local: ${missing.join(', ')}.`);
  return problems;
}

const publisherOf = (id: string | null | undefined): string | null => /^ca-app-pub-(\d{16})[~/]\d{10}$/.exec(id ?? '')?.[1] ?? null;

/** Mezcla de cuentas de AdMob: la app, sus bloques y `app-ads.txt` tienen que ser del mismo editor. No enseña identificadores. */
export function publisherProblems(xml: string, envText: string | null, appAdsTxt: string): string[] {
  const publisher = publisherOf(metaValue(xml, APP_ID_NAME));
  // Lo que falta o está mal escrito ya lo avisan `manifestProblems` y `envProblems`.
  if (publisher === null) return [];
  const env = readEnv(envText);
  const problems: string[] = [];
  for (const key of UNIT_KEYS) {
    const unit = publisherOf(env.get(key));
    if (unit !== null && unit !== publisher) problems.push(`El bloque ${key} es de otra cuenta de AdMob que la app.`);
  }
  const listed = appAdsTxt.split(/\r?\n/).some((line) => {
    const [domain, account, relation] = line.replace(/#.*/, '').split(',').map((field) => field.trim());
    return domain?.toLowerCase() === 'google.com' && account === `pub-${publisher}` && relation?.toUpperCase() === 'DIRECT';
  });
  if (!listed) problems.push('La cuenta de AdMob de la app no está en web/public/app-ads.txt.');
  return problems;
}
