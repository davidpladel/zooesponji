import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import type { KeyValueStore } from '../core/save';
import { createCapacitorStore, createWebStore } from './storage';

let shared: KeyValueStore | null = null;

/** El almacén del juego, uno para todos: si no contesta, todos lo saben y nadie vuelve a esperar de más. */
export function createStore(): KeyValueStore {
  return (shared ??= Capacitor.isNativePlatform() ? createCapacitorStore(Preferences) : createWebStore());
}

/**
 * Dónde va la copia de la partida: en Android, en el localStorage del WebView. Las claves de Preferences comparten un solo
 * fichero, así que una copia ahí se perdería con la principal.
 */
export function createCopyStore(): KeyValueStore {
  return Capacitor.isNativePlatform() ? createWebStore() : createStore();
}
