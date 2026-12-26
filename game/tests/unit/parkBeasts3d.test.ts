import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Facing8 } from '../../src/core/facing';
import { CROWN_AT } from '../../src/core/park';
import { climbed, FAN_MS, fanFrame, hiddenRows, NIBBLE_MS, PEACOCK_FRAMES, PeacockLife, PECK_MS, SQUIRREL_FRAMES, SquirrelLife, type PeacockState } from '../../src/core/parkBeasts3d';

const DT = 16;
const FACINGS: readonly Facing8[] = ['down', 'left', 'right', 'up', 'down-left', 'down-right', 'up-left', 'up-right'];
/** Sin repetir los seguidos. */
const steps = (names: readonly string[]): string[] => names.filter((n, i) => n !== names[i - 1]);

describe('la cola del pavo', () => {
  const all = Array.from({ length: FAN_MS / 10 }, (_, i) => fanFrame(i * 10));
  it('se abre en seis dibujos, tiembla y se cierra por donde se abrió', () => {
    const order = steps(all);
    expect(order.slice(0, 6)).toEqual(['cola0', 'cola1', 'cola2', 'cola3', 'cola4', 'cola5']);
    expect(order.slice(-4)).toEqual(['cola3', 'cola2', 'cola1', 'cola0']);
    expect(new Set(order.slice(6, -4))).toEqual(new Set(['tiembla0', 'tiembla1']));
  });
  it('con «reducir movimiento», abierta y quieta', () => {
    for (let ms = 0; ms < FAN_MS; ms += 50) expect(fanFrame(ms, true)).toBe('cola5');
  });
  it('un tirón largo no pide un dibujo que no existe', () => {
    for (const ms of [-40, FAN_MS, FAN_MS + 900]) expect(PEACOCK_FRAMES).toContain(fanFrame(ms));
  });
});

describe('pavo', () => {
  const now = (facing: Facing8, moved = 0, since = 0) => ({ facing, moved, since });
  it('picotea hacia el lado del grano, baje por donde baje', () => {
    for (const grain of ['left', 'right'] as const) {
      const life = new PeacockLife();
      const seen = Array.from({ length: PECK_MS / DT }, (_, i) => life.update(DT, 'come', now('up', 0, i * DT), grain));
      expect(steps(seen.map((f) => f.name))).toEqual(['pica0', 'pica1', 'pica2', 'pica1', 'pica2', 'pica3']);
      expect(seen.every((f) => f.flip === (grain === 'right'))).toBe(true);
    }
  });
  it('anda con sus seis pasos; al parar mira un momento hacia donde iba y luego respira y parpadea', () => {
    const life = new PeacockLife();
    const walk = Array.from({ length: 200 }, () => life.update(DT, 'anda', now('right', 0.3)));
    expect(new Set(walk.map((f) => f.name)).size).toBe(6);
    expect(life.update(DT, 'quieto', now('right'))).toEqual({ name: 'pie-lado0', flip: true });
    const rest = Array.from({ length: 600 }, () => life.update(DT, 'quieto', now('down')));
    expect(new Set(rest.slice(60).map((f) => f.name))).toEqual(new Set(['quieto0', 'quieto1', 'parpadeo0']));
    expect(rest.at(-1)!.flip).toBe(true);
  });
  it('si lo cambian de sitio de golpe, no da un paso', () => {
    expect(new PeacockLife().update(DT, 'anda', now('left', 300)).name).toBe('anda-lado0');
  });
  it('en cualquier estado y mirando a cualquier lado, sus dibujos existen', () => {
    for (const state of ['anda', 'quieto', 'espera', 'come', 'cola'] as PeacockState[])
      for (const facing of FACINGS) {
        const life = new PeacockLife();
        for (let i = 0; i < 300; i++) expect(PEACOCK_FRAMES).toContain(life.update(DT, state, now(facing, state === 'anda' ? 0.4 : 0, i * DT)).name);
      }
  });
});

describe('ardilla', () => {
  it('en cualquier estado y mirando a cualquier lado, sus dibujos existen; en diagonal va de lado', () => {
    for (const state of ['come', 'corre', 'huye', 'trepa'] as const)
      for (const facing of FACINGS) {
        const life = new SquirrelLife();
        for (let i = 0; i < 200; i++) expect(SQUIRREL_FRAMES).toContain(life.update(state, { facing, moved: 1.4, since: i * DT }).name);
      }
    expect(new SquirrelLife().update('corre', { facing: 'up-right', moved: 1, since: 0 })).toEqual({ name: 'corre-lado0', flip: true });
  });
  it('come sus 1,2 segundos', () => expect(NIBBLE_MS).toBe(1200));

  it.each(Object.entries(CROWN_AT))('%s: sube por el tronco, se esconde tras la copa y desaparece cuando ya no se la ve', (_, crown) => {
    const FOOT = 80;
    const SCALE = 0.23;
    let last = 0;
    for (let ms = 0; ; ms += DT) {
      const { up, gone } = climbed(ms, crown);
      const rows = hiddenRows(up, crown, FOOT, SCALE);
      expect(rows).toBeGreaterThanOrEqual(last);
      last = rows;
      if (ms === 0) expect(rows).toBeLessThan(FOOT - 12 / SCALE + 1);
      if (gone) {
        expect(rows).toBeGreaterThanOrEqual(FOOT);
        expect(ms).toBeLessThan(700);
        return;
      }
    }
  });
});

it('las dos listas, sin repetidos y con los que saca Blender: 50 y 26', () => {
  expect([new Set(PEACOCK_FRAMES).size, PEACOCK_FRAMES.length]).toEqual([50, 50]);
  expect([new Set(SQUIRREL_FRAMES).size, SQUIRREL_FRAMES.length]).toEqual([26, 26]);
});

// GitHub no tiene los dibujos, y hasta que salgan de Blender tampoco están aquí.
const sheets = existsSync('public/art/manifest.json') ? (JSON.parse(readFileSync('public/art/manifest.json', 'utf8')) as { dibujos3d?: Record<string, { frames: string[] }> }).dibujos3d ?? {} : {};
it.each([['pavo-paseo', PEACOCK_FRAMES], ['ardilla-paseo', SQUIRREL_FRAMES], ['ardilla-roja-paseo', SQUIRREL_FRAMES]] as const)('%s: si está importada, trae todos sus dibujos', (name, frames) => {
  const sheet = sheets[name];
  if (sheet) expect(frames.filter((f) => !sheet.frames.includes(f))).toEqual([]);
});
