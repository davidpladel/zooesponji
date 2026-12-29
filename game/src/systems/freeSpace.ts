import { registerPlugin } from '@capacitor/core';
import { MIN_FREE_BYTES } from '../core/space';

/** La parte de Android (`FreeSpacePlugin.java`): cuántos bytes quedan. Con menos de `need`, antes intenta que Android borre cachés. */
export interface FreeSpaceLike {
  free(options: { need: number }): Promise<{ bytes: number }>;
}

/** Pregunta el sitio que queda. Nunca lanza: `null` es que no se sabe. */
export type FreeSpace = () => Promise<number | null>;

/** Lo que se espera la respuesta. Si una vez no llegó, las siguientes casi nada: el niño está esperando para jugar. */
const ANSWER_MS = 1500;
const STUCK_ANSWER_MS = 300;

export function createFreeSpace(plugin: FreeSpaceLike): FreeSpace {
  let stuck = false;
  return async () => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const late = new Promise<null>((resolve) => {
        timer = setTimeout(() => {
          stuck = true;
          resolve(null);
        }, stuck ? STUCK_ANSWER_MS : ANSWER_MS);
      });
      const answer = await Promise.race([plugin.free({ need: MIN_FREE_BYTES }), late]);
      const bytes: unknown = answer?.bytes;
      return typeof bytes === 'number' ? bytes : null;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  };
}

/** Con el plugin de verdad; solo tiene sentido en Android. */
export function androidFreeSpace(): FreeSpace {
  return createFreeSpace(registerPlugin<FreeSpaceLike>('FreeSpace'));
}
