import { describe, expect, it, vi } from 'vitest';
import { createCapacitorStore, createMemoryStore, createWebStore } from '../../src/systems/storage';

function fakeWebStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
  };
}

describe('createMemoryStore', () => {
  it('guarda y lee valores', async () => {
    const store = createMemoryStore({ a: '1' });
    expect(await store.get('a')).toBe('1');
    await store.set('b', '2');
    expect(await store.get('b')).toBe('2');
    expect(store.dump()).toEqual({ a: '1', b: '2' });
  });

  it('devuelve null para claves que no existen', async () => {
    expect(await createMemoryStore().get('nada')).toBeNull();
  });
});

describe('createWebStore', () => {
  it('delega en el storage del navegador', async () => {
    const web = fakeWebStorage();
    const store = createWebStore(web);
    await store.set('k', 'v');
    expect(web.getItem('k')).toBe('v');
    expect(await store.get('k')).toBe('v');
  });

  it('si el navegador bloquea el storage, lo dice: no es lo mismo que no haber nada', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const broken = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    const store = createWebStore(broken);
    await expect(store.set('k', 'v')).rejects.toThrow('QuotaExceededError');
    await expect(store.get('k')).rejects.toThrow('SecurityError');
    vi.restoreAllMocks();
  });

  it('sin storage disponible funciona en memoria', async () => {
    const store = createWebStore(null);
    await store.set('k', 'v');
    expect(await store.get('k')).toBe('v');
  });
});

describe('createCapacitorStore', () => {
  function fakePreferences() {
    const map = new Map<string, string>();
    return {
      get: async ({ key }: { key: string }) => ({ value: map.get(key) ?? null }),
      set: async ({ key, value }: { key: string; value: string }) => void map.set(key, value),
    };
  }

  it('guarda y lee a través de Preferences', async () => {
    const store = createCapacitorStore(fakePreferences());
    await store.set('k', 'v');
    expect(await store.get('k')).toBe('v');
    expect(await store.get('nada')).toBeNull();
  });

  it('si Preferences falla, lo dice', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const store = createCapacitorStore({
      get: async () => {
        throw new Error('fallo nativo');
      },
      set: async () => {
        throw new Error('fallo nativo');
      },
    });
    await expect(store.get('k')).rejects.toThrow('fallo nativo');
    await expect(store.set('k', 'v')).rejects.toThrow('fallo nativo');
    vi.restoreAllMocks();
  });

  it('si no contesta, falla a los 3 segundos; mientras siga atascado, las siguientes esperan 0,3; al desatascarse, vuelve a lo normal', async () => {
    vi.useFakeTimers();
    try {
      const prefs = fakePreferences();
      const sueltas: (() => void)[] = [];
      let atascado = true;
      const store = createCapacitorStore({
        ...prefs,
        get: (o) => (atascado ? new Promise((resolve) => sueltas.push(() => resolve({ value: 'tarde' }))) : prefs.get(o)),
      });
      const seguir = async (ms: number, op: Promise<unknown>): Promise<string> => {
        let fin = 'esperando';
        op.then(() => (fin = 'bien'), () => (fin = 'falla'));
        await vi.advanceTimersByTimeAsync(ms);
        return fin;
      };
      expect(await seguir(2900, store.get('a'))).toBe('esperando');
      await vi.advanceTimersByTimeAsync(200);
      expect(await seguir(310, store.get('b'))).toBe('falla');
      for (const suelta of sueltas) suelta();
      await vi.advanceTimersByTimeAsync(0);
      expect(await seguir(310, store.get('c'))).toBe('esperando');
      await vi.advanceTimersByTimeAsync(3000);
      for (const suelta of sueltas) suelta();
      atascado = false;
      expect(await seguir(0, store.get('d'))).toBe('bien');
    } finally {
      vi.useRealTimers();
    }
  });
});
