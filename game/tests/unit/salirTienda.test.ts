import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ShopScene } from '../../src/scenes/ShopScene';
import * as sessions from '../../src/systems/session';

// Segunda revisión de la 2.14.0 (2026-12-29).
vi.mock('phaser', async () => ({ ...(await import('./phaserMock')), Cameras: { Scene2D: { Events: {} } } }));

/* eslint-disable @typescript-eslint/no-explicit-any */
afterEach(() => vi.restoreAllMocks());

describe('salir de la tienda mientras se guarda la compra', () => {
  beforeEach(() => void vi.stubGlobal('window', { location: { search: '' } }));
  afterEach(() => void vi.unstubAllGlobals());

  function leaving() {
    const shop: any = new (ShopScene as any)();
    const later: (() => void)[] = [];
    let faded!: () => void;
    shop.init({});
    Object.assign(shop, {
      scene: { isActive: () => true, stop: vi.fn(), resume: vi.fn() },
      hint: { hide: () => {} },
      cameras: { main: { fadeOut: () => {}, once: (_e: string, f: () => void) => (faded = f) } },
      time: { delayedCall: (_ms: number, f: () => void) => void later.push(f) },
      interior: { layout: { scale: 1 } }, keeper: { feet: { x: 0, y: 0 } }, products: new Map(), shopkeeper: { hop: () => {}, say: () => {}, bubbleRect: () => null },
      renderProducts: () => {}, hideBuyBubble: () => {}, updateReach: () => {},
    });
    return { shop, fade: () => faded(), late: () => later.forEach((f) => f()) };
  }
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
  const state = (ovejas: number): any => ({ coins: 100, counts: { ovejas }, clinic: false, pet: false });

  it('espera a que esté guardada, para que el mapa señale lo comprado', async () => {
    let saved!: (r: any) => void;
    vi.spyOn(sessions, 'getSession').mockReturnValue({ state: state(0), book: {}, setBookPage: async () => {}, buy: () => new Promise((resolve) => (saved = resolve)) } as any);
    const { shop, fade } = leaving();
    void shop.onBuy({ id: 'ovejas', status: 'buy', cost: 1, kind: 'pen' });
    shop.close();
    fade();
    await settle();
    expect(shop.scene.resume).not.toHaveBeenCalled();
    saved({ ok: true, state: state(1) });
    await settle();
    expect(shop.scene.stop).toHaveBeenCalledTimes(1);
    expect(shop.scene.resume).toHaveBeenCalledWith('World', { from: 'shop', bought: ['ovejas'] });
  });

  it.each([['no contesta', () => new Promise(() => {})], ['falla', () => Promise.reject(new Error('no'))]])('si el guardado %s, se sale igual', async (_name, buy) => {
    vi.spyOn(sessions, 'getSession').mockReturnValue({ state: state(0), book: {}, buy } as any);
    const { shop, fade, late } = leaving();
    void shop.onBuy({ id: 'ovejas', status: 'buy', cost: 1, kind: 'pen' }).catch(() => {});
    shop.close();
    fade();
    late();
    await settle();
    expect(shop.scene.resume).toHaveBeenCalledWith('World', { from: 'shop', bought: [] });
  });

  it('sin comprar nada, sale sin esperar', async () => {
    vi.spyOn(sessions, 'getSession').mockReturnValue({ state: state(0) } as any);
    const { shop, fade } = leaving();
    shop.close();
    fade();
    await settle();
    expect(shop.scene.resume).toHaveBeenCalledTimes(1);
  });
});
