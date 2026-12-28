import type { KeyValueStore } from '../core/save';

export type WebStorageLike = Pick<Storage, 'getItem' | 'setItem'>;

export function createMemoryStore(
  initial: Record<string, string> = {},
): KeyValueStore & { dump(): Record<string, string> } {
  const map = new Map(Object.entries(initial));
  return {
    async get(key) {
      return map.get(key) ?? null;
    },
    async set(key, value) {
      map.set(key, value);
    },
    dump() {
      return Object.fromEntries(map);
    },
  };
}

function browserLocalStorage(): WebStorageLike | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

/** Store sobre localStorage. Sin él (`null`), en memoria. Un fallo al leer o escribir se dice: `null` es solo «no hay nada». */
export function createWebStore(storage: WebStorageLike | null = browserLocalStorage()): KeyValueStore {
  if (!storage) return createMemoryStore();
  return {
    async get(key) {
      return storage.getItem(key);
    },
    async set(key, value) {
      try {
        storage.setItem(key, value);
      } catch (error) {
        console.error('[storage] no se pudo guardar', key, error);
        throw error;
      }
    },
  };
}

export interface PreferencesLike {
  get(options: { key: string }): Promise<{ value: string | null }>;
  set(options: { key: string; value: string }): Promise<void>;
}

/** Lo que se espera a que conteste Android. Con una respuesta ya pendiente, poco: nada de esto puede parar el juego. */
const ANSWER_MS = 3000;
const STUCK_ANSWER_MS = 300;

/**
 * Store sobre @capacitor/preferences (almacenamiento nativo; Android no lo borra como el del WebView). Un fallo se dice,
 * y no contestar es un fallo. Guardar «bien» es que Android lo ha aceptado: lo pasa al disco después (`apply()`).
 */
export function createCapacitorStore(preferences: PreferencesLike): KeyValueStore {
  let unanswered = 0;
  const ask = <T>(answer: Promise<T>): Promise<T> =>
    new Promise((resolve, reject) => {
      let late = false;
      const timer = setTimeout(() => {
        late = true;
        unanswered++;
        reject(new Error('el almacén no contesta'));
      }, unanswered > 0 ? STUCK_ANSWER_MS : ANSWER_MS);
      const settle = (): void => {
        clearTimeout(timer);
        if (late) unanswered--;
      };
      answer.then((value) => (settle(), resolve(value)), (error: unknown) => (settle(), reject(error)));
    });
  return {
    async get(key) {
      return (await ask(preferences.get({ key }))).value;
    },
    async set(key, value) {
      try {
        await ask(preferences.set({ key, value }));
      } catch (error) {
        console.error('[storage] no se pudo guardar (nativo)', key, error);
        throw error;
      }
    },
  };
}
