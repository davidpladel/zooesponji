import { describe, expect, it, vi } from 'vitest';
import { NOBODY, STOP_MAX_MS, stepStop, type StopBeast, type StopState } from '../../src/core/stopNear';
import { Pens } from '../../src/world/Pens';

vi.mock('phaser', () => import('./phaserMock'));

const her = { x: 0, y: 0 };
const beast = (id: string, x: number, can = true): StopBeast => ({ id, x, y: 0, can });
const step = (beasts: StopBeast[], state: StopState = NOBODY, ms = 16): StopState => stepStop(state, beasts, her, ms);

describe('el animal más cercano espera a la cuidadora', () => {
  it('se para el más cercano, y nadie más', () => {
    expect(step([beast('nube', 50), beast('gordi', 30), beast('tolon', 60)]).id).toBe('gordi');
  });

  it('a más de 4 casillas no se para nadie', () => {
    expect(step([beast('gordi', 64)]).id).toBe('gordi');
    expect(step([beast('gordi', 65)]).id).toBeNull();
    expect(step([]).id).toBeNull();
  });

  it('parado, aguanta hasta 5 casillas: en el borde no arranca y para', () => {
    const held = step([beast('gordi', 60)]);
    expect(step([beast('gordi', 80)], held).id).toBe('gordi');
    expect(step([beast('gordi', 81)], held).id).toBeNull();
  });

  it('entre dos a la misma distancia no va cambiando; si otro queda claramente más cerca, sí', () => {
    const held = step([beast('gordi', 40), beast('nube', 45)]);
    expect(step([beast('gordi', 42), beast('nube', 40)], held).id).toBe('gordi');
    expect(step([beast('gordi', 42), beast('nube', 20)], held).id).toBe('nube');
  });

  it('a los 8 segundos echa a andar, y no se vuelve a parar hasta que ella se aleja', () => {
    let state = step([beast('gordi', 30)]);
    state = step([beast('gordi', 30)], state, STOP_MAX_MS);
    expect(state.id).toBeNull();
    expect(step([beast('gordi', 70)], state).id).toBeNull();
    expect(step([beast('gordi', 30)], state).id).toBeNull();
    // Mientras sea el más cercano, el de al lado tampoco se para por él.
    expect(step([beast('gordi', 30), beast('nube', 50)], state).id).toBeNull();
    // Si el cansado se va y otro queda más cerca, ese sí.
    expect(step([beast('gordi', 60), beast('nube', 40)], state).id).toBe('nube');
    const away = step([beast('gordi', 90)], state);
    expect(step([beast('gordi', 30)], away).id).toBe('gordi');
  });

  it('el que nada, bebe o está a medias de algo no se para: el siguiente, sí', () => {
    expect(step([beast('pio', 10, false)]).id).toBeNull();
    expect(step([beast('pio', 10, false), beast('cuac', 30)]).id).toBe('cuac');
    expect(step([beast('pio', 10, false)], step([beast('pio', 10)])).id).toBeNull();
  });
});

/* eslint-disable @typescript-eslint/no-explicit-any */
describe('en su recinto', () => {
  function animal(id: string, x: number, extra: object = {}): any {
    const data = new Map<string, unknown>();
    const w: any = {
      residentId: id, species: 'cabra', look: 'cabra', lent: false, climber: null, sipping: false, sliding: false, wallow: 'no', landing: null,
      roam: { pos: { x, y: 50 }, target: null, rest: 0, radius: 6 }, base: { x, y: 50 }, phase: 0, moved: 0, looks: null, data,
    };
    w.walker = { x, y: 50, object: { getData: (k: string) => data.get(k), setData: (k: string, v: unknown) => data.set(k, v) }, stop: () => {}, face: (f: string) => { w.looks = f; }, moveTo: () => { w.moved += 1; } };
    return Object.assign(w, extra);
  }
  function zoo(animals: any[], shown = true): any {
    const pens: any = Object.create(Pens.prototype);
    Object.assign(pens, {
      scene: { cameras: { main: { zoomX: 1, zoomY: 1 } } },
      held: null, stop: NOBODY, boarding: new Set(), rides: [],
      pens: [{ id: 'cabra', rect: { x: 0, y: 0, width: 200, height: 100 }, animals, companion: null, petting: false, shown, toys: null, wallowRest: 0 }],
      stockSheets: () => {}, stepRides: () => {}, followCare: () => {},
    });
    return pens;
  }
  const view = { x: 0, y: 0, width: 400, height: 300 };
  const run = (pens: any, x: number): void => pens.update(0, 16, view, { keeper: { x, y: 50 }, walking: [], standing: [] });

  it('el más cercano se queda quieto y la mira; los demás siguen', () => {
    const [gordi, nube] = [animal('gordi', 60), animal('nube', 80)];
    const pens = zoo([gordi, nube]);
    run(pens, 30);
    expect(pens.stoppedAnimal()).toBe('gordi');
    expect([gordi.moved, nube.moved]).toEqual([0, 1]);
    expect(gordi.looks).toBe('left');
    expect(gordi.data.get('llamado')).toBe(true);
    // Ella se va: vuelve a andar, y a hacer sus gestos.
    run(pens, 180);
    expect(gordi.moved).toBe(1);
    expect(gordi.data.get('llamado')).toBe(false);
  });

  it('con un animal ya tocado, solo espera ese', () => {
    const [gordi, nube] = [animal('gordi', 60), animal('nube', 80)];
    const pens = zoo([gordi, nube]);
    run(pens, 30);
    pens.held = 'nube';
    run(pens, 30);
    expect(pens.stoppedAnimal()).toBeNull();
    expect([gordi.moved, nube.moved]).toEqual([1, 1]);
  });

  it('no se para el que está subido, bebiendo, rebozándose, resbalando o montado, ni los de un recinto cerrado', () => {
    for (const extra of [{ sipping: true }, { wallow: 'in' }, { sliding: true }, { lent: true }, { climber: { climb: {} } }]) {
      const pens = zoo([animal('gordi', 60, extra)]);
      pens.stopNearest(16, { x: 30, y: 50 });
      expect(pens.stoppedAnimal(), JSON.stringify(extra)).toBeNull();
    }
    const closed = zoo([animal('gordi', 60)], false);
    closed.stopNearest(16, { x: 30, y: 50 });
    expect(closed.stoppedAnimal()).toBeNull();
  });
});
