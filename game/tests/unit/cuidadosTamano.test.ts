import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CURE_DOSES } from '../../src/core/care';
import { startCleaning } from '../../src/core/cleaning';
import { CleanScene } from '../../src/scenes/CleanScene';
import { CureScene } from '../../src/scenes/CureScene';
import * as sessions from '../../src/systems/session';

// Arreglado en la 2.14.0 (plan 2026-12-23-arreglos-2-14.md, tarea 2). Lo que se ve, en `tests/e2e/arreglos-214.spec.ts`.
vi.mock('phaser', () => import('./phaserMock'));

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Cambio de tamaño: la escena se vuelve a montar con lo que ella misma da a `restartOnResize`. */
describe('la cura al cambiar el tamaño de la pantalla', () => {
  const mount = (data: any): any => {
    const scene: any = new (CureScene as any)();
    scene.init(data);
    return scene;
  };

  it('sigue con las medicinas dadas, y con el mismo animal', () => {
    const before = mount({ residentId: 'sasha' });
    before.doses = 2;
    const after = mount(before.resizeData());
    expect([after.residentId, after.doses, after.done]).toEqual(['sasha', 2, false]);
  });

  it('ya curado, sigue curado', () => {
    const before = mount({ residentId: 'canela' });
    before.doses = CURE_DOSES;
    before.done = true;
    expect(mount(before.resizeData()).done).toBe(true);
  });

  it('otro animal después empieza de cero, también en la misma escena', () => {
    const scene = mount({ residentId: 'canela' });
    scene.doses = 3;
    scene.init(scene.resizeData());
    scene.init({ residentId: 'sasha' });
    expect([scene.residentId, scene.doses, scene.done]).toEqual(['sasha', 0, false]);
  });
});

describe('la limpieza al cambiar el tamaño de la pantalla', () => {
  const mount = (data: any): any => {
    const scene: any = new (CleanScene as any)();
    scene.init(data);
    return scene;
  };

  it('sigue en el mismo paso, con la misma barra y la misma cara', () => {
    const before = mount({ residentId: 'rosita' });
    before.cleaning = { step: 'cepillo', progress: 90, face: 'culete' };
    const after = mount(before.resizeData());
    expect(after.residentId).toBe('rosita');
    expect(after.cleaning).toEqual({ step: 'cepillo', progress: 90, face: 'culete' });
    expect(after.finished).toBe(false);
  });

  it('ya limpio, sigue acabada', () => {
    const before = mount({ residentId: 'rosita' });
    before.cleaning = { step: 'hecho', progress: 0, face: 'frente' };
    expect(mount(before.resizeData()).finished).toBe(true);
  });

  it('otro animal después empieza de cero, también en la misma escena', () => {
    const scene = mount({ residentId: 'rosita' });
    scene.cleaning = { step: 'agua', progress: 10, face: 'frente' };
    scene.init(scene.resizeData());
    scene.init({ residentId: 'morrito' });
    expect(scene.cleaning).toEqual(startCleaning());
  });
});

/** El cambio de tamaño llega mientras se guarda la cura o la limpieza: la ventana de antes ya no puede tocar nada. */
describe('acabar justo cuando cambia el tamaño', () => {
  let release: () => void;
  beforeEach(() => {
    const saving = new Promise<number>((resolve) => { release = () => resolve(5); });
    vi.spyOn(sessions, 'getSession').mockReturnValue({ cureAnimal: () => saving, cleanAnimal: () => saving } as any);
  });
  afterEach(() => vi.restoreAllMocks());

  const target = () => ({ x: 0, y: 0, setScale() { return this; }, setPosition() { return this; }, setText: vi.fn() });

  it.each([['cura', CureScene], ['limpieza', CleanScene]] as const)('la %s no programa otro cierre ni pinta en la ventana nueva', async (name, Scene) => {
    const scene: any = new (Scene as any)();
    scene.init({ residentId: name === 'cura' ? 'canela' : 'rosita' });
    scene.scene = { isActive: () => true };
    scene.scale = { width: 860, height: 400 };
    scene.tweens = { add: vi.fn(), killTweensOf: vi.fn() };
    scene.time = { delayedCall: vi.fn(), now: 0 };
    scene.animal = target();
    scene.sad = target();
    scene.label = target();
    scene.pooled = vi.fn(target);
    const finishing = scene.finish();
    const painted = scene.tweens.add.mock.calls.length;
    scene.init(scene.resizeData());
    release();
    await finishing;
    expect(scene.time.delayedCall).not.toHaveBeenCalled();
    expect(scene.tweens.add).toHaveBeenCalledTimes(painted);
    expect(scene.pooled).not.toHaveBeenCalled();
  });
});
