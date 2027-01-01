import type { CapacitorConfig } from '@capacitor/cli';

// Solo la pone `npm run apk:prueba`: otra carpeta y, para medir en el móvil, los avisos del juego en el registro y la inspección desde Chrome.
const trial = process.env.ZOO_VERSION_PRUEBA !== undefined;

const config: CapacitorConfig = {
  appId: 'com.davidpladel.zooesponji',
  appName: 'Zoo Esponji',
  webDir: trial ? 'dist-prueba' : 'dist',
  ...(trial ? { loggingBehavior: 'production' as const } : {}),
  // Azul cielo: es lo que se ve en el WebView antes de que pinte la página (sin saltos al verde oscuro).
  android: { backgroundColor: '#58b0f0', ...(trial ? { webContentsDebuggingEnabled: true } : {}) },
  // Las barras se ocultan desde MainActivity (modo inmersivo); el plugin por defecto las volvería a mostrar al cargar.
  plugins: { SystemBars: { hidden: true } },
};

export default config;
