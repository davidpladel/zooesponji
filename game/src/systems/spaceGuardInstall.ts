import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import type * as Phaser from 'phaser';
import { bus } from './events';
import { androidFreeSpace, type FreeSpace } from './freeSpace';
import { SpaceGuard } from './spaceGuard';

let current: SpaceGuard | null = null;

/** `null` fuera de Android: no se mira nada y se juega. */
export function getSpaceGuard(): SpaceGuard | null {
  return current;
}

/** Monta el guardián con quien dice cuánto sitio queda (en las pruebas, uno falso). */
export function startSpaceGuard(game: Phaser.Game, free: FreeSpace): SpaceGuard {
  current = new SpaceGuard({
    free,
    events: bus,
    onTitle: () => game.scene.isActive('Title'),
    show: () => {
      game.scene.run('NoSpace');
      game.scene.bringToTop('NoSpace');
      // Con el móvil de pie, «gira el móvil» sigue encima.
      if (game.scene.isActive('Rotate')) game.scene.bringToTop('Rotate');
    },
    close: () => {
      if (game.scene.isActive('Quit')) game.scene.stop('Quit');
      game.scene.stop('NoSpace');
    },
  });
  return current;
}

/** Solo en Android (o con `?movil-lleno` en `npm run dev`). Nunca lanza: si no se puede mirar, se juega. */
export function installSpaceGuard(game: Phaser.Game): void {
  try {
    if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('movil-lleno')) {
      startSpaceGuard(game, async () => 0);
      return;
    }
    if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') return;
    startSpaceGuard(game, androidFreeSpace());
    void App.addListener('appStateChange', ({ isActive }) => {
      if (isActive) void current?.back();
    });
  } catch {
    current = null;
  }
}
