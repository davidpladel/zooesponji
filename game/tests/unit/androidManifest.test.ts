import { describe, expect, it } from 'vitest';
import { TEST_APP_ID, envProblems, manifestProblems, publisherProblems } from '../../scripts/manifestRules.ts';

const manifest = (inside: string, permissions = '', application = '<application android:appCategory="game">'): string =>
  `<manifest xmlns:android="http://schemas.android.com/apk/res/android">${application}${inside}</application>${permissions}</manifest>`;
const appId = (value: string): string => `<meta-data android:name="com.google.android.gms.ads.APPLICATION_ID" android:value="${value}" />`;
const DELAY = '<meta-data android:name="com.google.android.gms.ads.DELAY_APP_MEASUREMENT_INIT" android:value="true" />';
const REAL = 'ca-app-pub-1234567890123456~1234567890';
const permission = (name: string): string => `<uses-permission android:name="${name}" />`;

describe('manifiesto fusionado de Android', () => {
  it('un manifiesto correcto no tiene problemas', () => {
    expect(manifestProblems(manifest(appId(REAL) + DELAY, permission('android.permission.INTERNET')), { release: true })).toEqual([]);
  });

  it.each([
    'com.google.android.gms.permission.AD_ID',
    'android.permission.ACCESS_ADSERVICES_AD_ID',
    'android.permission.ACCESS_ADSERVICES_ATTRIBUTION',
    'android.permission.ACCESS_ADSERVICES_TOPICS',
  ])('rechaza el permiso %s', (name) => {
    const problems = manifestProblems(manifest(appId(REAL) + DELAY, permission(name)));
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain(name);
  });

  it('rechaza el permiso también en su forma «sdk-23»', () => {
    const xml = manifest(appId(REAL) + DELAY, '<uses-permission-sdk-23 android:name="com.google.android.gms.permission.AD_ID" />');
    expect(manifestProblems(xml)).toHaveLength(1);
  });

  it('exige el identificador de la app de AdMob', () => {
    expect(manifestProblems(manifest(DELAY))).toHaveLength(1);
    expect(manifestProblems(manifest(appId('${admobAppId}') + DELAY))).toHaveLength(1);
  });

  it('lee el identificador aunque el valor vaya antes que el nombre', () => {
    const swapped = `<meta-data android:value="${REAL}" android:name="com.google.android.gms.ads.APPLICATION_ID" />`;
    expect(manifestProblems(manifest(swapped + DELAY))).toEqual([]);
  });

  it('el identificador de pruebas vale para probar, no para publicar', () => {
    const xml = manifest(appId(TEST_APP_ID) + DELAY);
    expect(manifestProblems(xml)).toEqual([]);
    expect(manifestProblems(xml, { release: true })).toHaveLength(1);
  });

  it('exige retrasar la medición del SDK', () => {
    expect(manifestProblems(manifest(appId(REAL)))).toHaveLength(1);
  });

  it('exige la marca de juego en <application>', () => {
    const problems = manifestProblems(manifest(appId(REAL) + DELAY, '', '<application android:label="Zoo">'));
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('appCategory');
  });
});

describe('configuración de anuncios al publicar (.env.production.local)', () => {
  const REWARDED = 'VITE_ADMOB_REWARDED=ca-app-pub-1234567890123456/1111111111';
  const INTERSTITIAL = 'VITE_ADMOB_REWARDED_INTERSTITIAL=ca-app-pub-1234567890123456/2222222222';

  it('con los dos bloques reales no hay problemas', () => {
    expect(envProblems(`# anuncios\r\n${REWARDED}\r\n${INTERSTITIAL}\r\nVITE_ADMOB_TESTING=\r\n`)).toEqual([]);
  });

  it('rechaza publicar con los anuncios de prueba encendidos', () => {
    const problems = envProblems(`${REWARDED}\n${INTERSTITIAL}\nVITE_ADMOB_TESTING=1\n`);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('VITE_ADMOB_TESTING');
  });

  it.each([
    ['sin archivo', null],
    ['vacío', ''],
    ['bloques sin valor', 'VITE_ADMOB_REWARDED=\nVITE_ADMOB_REWARDED_INTERSTITIAL=\n'],
    ['bloque mal escrito', 'VITE_ADMOB_REWARDED=ca-app-pub-123/456\n'],
    ['bloque de prueba de Google', 'VITE_ADMOB_REWARDED=ca-app-pub-3940256099942544/5224354917\n'],
  ])('rechaza publicar sin ningún bloque real (%s)', (_label, text) => {
    expect(envProblems(text)).toHaveLength(1);
  });

  it('avisa si solo hay uno de los dos huecos', () => {
    expect(envProblems(`${REWARDED}\n`)).toHaveLength(1);
  });
});

describe('una sola cuenta de AdMob al publicar', () => {
  const env = (rewarded = '1234567890123456', interstitial = '1234567890123456'): string =>
    `VITE_ADMOB_REWARDED=ca-app-pub-${rewarded}/1111111111\r\nVITE_ADMOB_REWARDED_INTERSTITIAL=ca-app-pub-${interstitial}/2222222222\r\n`;
  const OTHER = '6543210987654321';
  const line = (publisher: string): string => `google.com, pub-${publisher}, DIRECT, f08c47fec0942fa0\n`;
  const ADS = line(OTHER) + line('1234567890123456');
  const xml = manifest(appId(REAL) + DELAY);

  it('app, bloques y app-ads.txt de la misma cuenta: sin problemas', () => {
    expect(publisherProblems(xml, env(), ADS)).toEqual([]);
  });

  it.each([
    ['tienda de otra cuenta', env(OTHER), ADS, /VITE_ADMOB_REWARDED\b(?!_)/],
    ['pausa de otra cuenta', env(undefined, OTHER), ADS, /VITE_ADMOB_REWARDED_INTERSTITIAL/],
    ['la cuenta no está en app-ads.txt', env(), line(OTHER), /app-ads\.txt/],
    ['la cuenta solo está en un comentario', env(), `# ${line('1234567890123456')}`, /app-ads\.txt/],
    ['sin app-ads.txt', env(), '', /app-ads\.txt/],
  ])('avisa sin enseñar identificadores: %s', (_label, text, ads, expected) => {
    const problems = publisherProblems(xml, text, ads);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(expected);
    expect(problems.join()).not.toMatch(/\d{10}/);
  });

  it('lo que falta ya lo avisan las otras reglas', () => {
    expect(publisherProblems(xml, null, ADS)).toEqual([]);
    expect(publisherProblems(manifest(DELAY), env(), ADS)).toEqual([]);
  });
});
