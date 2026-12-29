import { expect, it, vi } from 'vitest';
import * as texts from '../../src/ui/text';
import { FONT_STACK } from '../../src/ui/theme';
import { Shopkeeper } from '../../src/world/Shopkeeper';

/* eslint-disable @typescript-eslint/no-explicit-any */
vi.mock('phaser', () => import('./phaserMock'));

it('el tendero habla con la letra del juego, y su globo mide lo que pide el texto', () => {
  const made: any[] = [];
  vi.spyOn(texts, 'addUiText').mockImplementation(((_s: unknown, _x: number, _y: number, _t: string, style: unknown) => {
    const text: any = { width: 200, height: 60, setOrigin: () => text };
    made.push(style);
    return text;
  }) as any);
  const chain = (): any => new Proxy(function () {}, { get: () => () => chain(), apply: () => chain() });
  const plain = vi.fn(() => ({ setOrigin: () => ({ width: 1, height: 1 }) }));
  const k: any = Object.create(Shopkeeper.prototype);
  Object.assign(k, {
    bubble: null, avoid: null, feet: { x: 100, y: 300 }, height: 80, interior: { layout: { scale: 2 } },
    scene: { scale: { width: 1280, height: 720 }, add: { text: plain, graphics: chain, container: chain }, tweens: { add: () => {} }, time: { delayedCall: () => {} } },
  });
  k.say('¡Hola!', 100);
  expect(plain).not.toHaveBeenCalled();
  expect(made[0]).toMatchObject({ fontFamily: FONT_STACK, align: 'center' });
  expect(k.home).toMatchObject({ w: 224, h: 76 });
});
