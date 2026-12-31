import { describe, expect, it } from 'vitest';
import { tappedBody } from '../../src/core/interaction';
import { stepAlongPath, tryMove, walkBy } from '../../src/core/movement';
import type { WalkGrid } from '../../src/core/pathfinding';
import { PET_GAP, followTrail } from '../../src/core/petFollow';
import { GROUND_RATIO, RATIO_B, besideStanding, groundRatio, mapToScreen, seenDistance, stepOnMap, trialView, uprightMatrix, zooMapFile } from '../../src/core/vista';

const EIGHT = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]] as const;

describe('qué vista toca', () => {
  it('la del juego es la nueva, para todos', () => {
    expect(GROUND_RATIO).toBe(RATIO_B);
    expect(groundRatio('', true)).toBe(GROUND_RATIO);
    expect(groundRatio('', false)).toBe(GROUND_RATIO);
  });
  it('en desarrollo se puede probar la B y la de siempre', () => {
    expect(groundRatio('?vista=b', true)).toBe(RATIO_B);
    expect(groundRatio('?sin-tutorial&vista=a', true)).toBe(1);
    expect(groundRatio('?vista=z', true)).toBe(GROUND_RATIO);
  });
  it('en el juego publicado no se puede cambiar', () => expect(groundRatio('?vista=b', false)).toBe(GROUND_RATIO));
});

describe('la versión de prueba para el móvil', () => {
  it('lleva la vista nueva y el zoo grande', () => {
    const trial = trialView({ VITE_ADMOB_TESTING: '1', VITE_VISTA_PRUEBA: '1' });
    expect(trial).toBe(true);
    expect(groundRatio('', false, trial)).toBe(RATIO_B);
    expect(zooMapFile('', false, trial)).toBe('zoo-grande');
  });
  it.each([
    ['nada', {}],
    ['solo la vista, sin anuncios de prueba', { VITE_VISTA_PRUEBA: '1' }],
    ['la vista con los anuncios de verdad', { VITE_ADMOB_TESTING: '0', VITE_VISTA_PRUEBA: '1' }],
    ['solo los anuncios de prueba', { VITE_ADMOB_TESTING: '1' }],
    ['un valor raro', { VITE_ADMOB_TESTING: '1', VITE_VISTA_PRUEBA: 'true' }],
  ])('con %s no es la copia de prueba, y el juego es el mismo', (_name, env) => {
    const trial = trialView(env);
    expect(trial).toBe(false);
    expect(groundRatio('', false, trial)).toBe(GROUND_RATIO);
    expect(zooMapFile('', false, trial)).toBe('zoo-grande');
  });
  it('una compilación normal, que no pasa nada, la lleva encendida', () => {
    expect(groundRatio('', false)).toBe(RATIO_B);
    expect(zooMapFile('', false)).toBe('zoo-grande');
  });
});

describe.each([1, RATIO_B])('con el suelo a %d', (ratio) => {
  const view = { x: 100, y: 200, zoomX: 4, zoomY: 4 * ratio };

  it('un punto del suelo va a la pantalla y vuelve', () => {
    const s = mapToScreen({ x: 150, y: 260 }, view);
    expect(s.x).toBeCloseTo(200);
    expect(s.y / view.zoomY + view.y).toBeCloseTo(260);
  });

  it('lo que está de pie mide lo suyo, y sus pies no se mueven', () => {
    const foot = 300;
    const [, , , d, , f] = uprightMatrix(foot, ratio);
    const onScreen = (y: number): number => mapToScreen({ x: 0, y: d * y + f }, view).y;
    expect(onScreen(foot)).toBeCloseTo(mapToScreen({ x: 0, y: foot }, view).y);
    expect(onScreen(foot) - onScreen(foot - 40)).toBeCloseTo(40 * 4);
  });

  it('el dedo en la cara de una jirafa la toca, y por encima de la cabeza no', () => {
    const jirafa = { x: 50, y: 300, radius: 10, tall: 60 };
    const finger = (up: number) => ({ x: 50, y: 300 - up / ratio });
    expect(besideStanding(finger(57), 300, ratio).y).toBeCloseTo(243);
    expect(tappedBody([jirafa], finger(57), 4, ratio)).toBe(jirafa);
    expect(tappedBody([jirafa], finger(85), 4, ratio)).toBeNull();
  });

  it.each(EIGHT)('con el joystick hacia (%d, %d) se anda lo mismo en pantalla', (x, y) => {
    const step = stepOnMap({ x, y }, 10, ratio);
    expect(seenDistance(step.x, step.y, ratio)).toBeCloseTo(10);
    // Y hacia donde apunta el dedo, tal como se ve.
    expect(Math.atan2(step.y * ratio, step.x)).toBeCloseTo(Math.atan2(y, x));
  });

  it('por una ruta también se avanza lo mismo en pantalla', () => {
    for (const [x, y] of EIGHT) {
      const { pos } = stepAlongPath({ x: 0, y: 0 }, [{ x: x * 100, y: y * 100 }], 64, 500, ratio);
      expect(seenDistance(pos.x, pos.y, ratio)).toBeCloseTo(32);
    }
  });

  it('Luna se queda a la misma distancia en pantalla, vaya hacia donde vaya', () => {
    for (const [x, y] of EIGHT) {
      const trail = Array.from({ length: 20 }, (_, i) => ({ x: x * 5 * (i + 1), y: y * 5 * (i + 1) }));
      const end = trail[trail.length - 1]!;
      const { pos } = followTrail({ x: 0, y: 0 }, trail, 60000, 80, ratio);
      expect(seenDistance(end.x - pos.x, end.y - pos.y, ratio)).toBeCloseTo(PET_GAP);
    }
  });
});

it('con el dedo quieto no se anda', () => expect(stepOnMap({ x: 0, y: 0 }, 10, RATIO_B)).toEqual({ x: 0, y: 0 }));

describe('un tirón largo no salta una valla', () => {
  // Una fila de vallas en la casilla 2, con césped a los dos lados.
  const grid: WalkGrid = { width: 1, height: 6, cells: Uint8Array.of(1, 1, 0, 1, 1, 1) };
  it('de una vez la saltaría; a trozos se queda delante', () => {
    const from = { x: 8, y: 24 };
    expect(tryMove(grid, 16, from, 0, 40).y).toBeGreaterThan(48);
    expect(walkBy(grid, 16, from, 0, 40).y).toBeLessThan(32);
  });
});
