import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** La pantalla de arranque de Android: en el Redmi (Android 11) el dibujo salía aplastado porque ocupaba, estirado, toda la ventana. */
const RES = new URL('../../android/app/src/main/res/', import.meta.url);
const read = (file: string): string => readFileSync(new URL(file, RES), 'utf8');
const theme = /<style name="AppTheme\.NoActionBarLaunch"[\s\S]*?<\/style>/.exec(read('values/styles.xml'))![0];
const item = (name: string): string | undefined => new RegExp(`<item name="${name}">([^<]*)</item>`).exec(theme)?.[1];

describe('pantalla de arranque de Android', () => {
  it('el tema no pone ningún dibujo de fondo a las vistas: Android lo estira', () => {
    expect(item('android:background')).toBeUndefined();
  });

  it('el fondo de la ventana es el azul con las letras centradas a su tamaño, sin nada que se estire', () => {
    expect(item('android:windowBackground')).toBe('@drawable/arranque');
    const xml = read('drawable/arranque.xml');
    expect(xml).toContain('<layer-list');
    expect(xml).toContain('#58B0F0');
    const bitmaps = xml.match(/<bitmap[^>]*>/g) ?? [];
    expect(bitmaps).toHaveLength(1);
    expect(bitmaps[0]).toContain('android:gravity="center"');
    // Un dibujo puesto en el propio `item` se estira hasta los bordes.
    expect(xml).not.toMatch(/<item[^>]*android:drawable/);
  });

  it('las letras caben en el móvil más estrecho (320 dp), de pie o tumbado', () => {
    const file = new URL('drawable-xxxhdpi/letras_arranque.png', RES);
    expect(existsSync(file)).toBe(true);
    // Ancho y alto, en la cabecera del PNG; a xxxhdpi, 4 px por dp.
    const png = readFileSync(file);
    expect(png.readUInt32BE(16) / 4).toBeLessThanOrEqual(300);
    expect(png.readUInt32BE(20) / 4).toBeLessThanOrEqual(120);
  });

  it('en Android 12 o más sigue el azul con el icono de la app', () => {
    expect(item('windowSplashScreenBackground')).toBe('#58B0F0');
    expect(item('windowSplashScreenAnimatedIcon')).toBe('@mipmap/ic_launcher_foreground');
  });
});
