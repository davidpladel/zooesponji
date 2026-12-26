import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseManifest } from '../../src/art/manifest';
import { LUNA_FRAMES, LUNA_RUN_FRAMES, LunaLife, type LunaNow } from '../../src/core/luna3d';

const DT = 16;
/** Pasa un rato y devuelve los dibujos que se han visto, en orden y sin repetir los seguidos. */
function live(life: LunaLife, ms: number, now: LunaNow): string[] {
  const seen: string[] = [];
  for (let t = 0; t < ms; t += DT) {
    const { name } = life.update(DT, now);
    if (seen[seen.length - 1] !== name) seen.push(name);
  }
  return seen;
}
const at = (speed: number, more: Partial<LunaNow> = {}): LunaNow => ({ moved: (speed * DT) / 1000, facing: 'left', canRun: true, ...more });
const stopped = (more: Partial<LunaNow> = {}): LunaNow => at(0, more);
const only = (names: string[], what: RegExp): void => expect(names.filter((n) => !what.test(n))).toEqual([]);

describe('Luna en 3D', () => {
  it('no hay dibujos repetidos y están todos en sus hojas importadas', () => {
    expect(new Set(LUNA_FRAMES).size).toBe(LUNA_FRAMES.length);
    const file = 'public/art/manifest.json';
    if (!existsSync(file)) return; // GitHub no tiene los dibujos.
    const sheets = parseManifest(JSON.parse(readFileSync(file, 'utf8')))?.dibujos3d;
    expect(sheets?.['luna-paseo']?.frames).toEqual(expect.arrayContaining([...LUNA_FRAMES]));
    expect(sheets?.['luna-corre']?.frames).toEqual(expect.arrayContaining([...LUNA_RUN_FRAMES]));
  });

  it.each([
    ['left', 'lado', false], ['right', 'lado', true], ['down', 'abajo', false], ['up', 'arriba', false],
    ['down-left', 'bajando', false], ['down-right', 'bajando', true], ['up-left', 'subiendo', false], ['up-right', 'subiendo', true],
  ] as const)('hacia %s anda con las seis patas de su vista, y a la derecha, del revés', (facing, view, flip) => {
    const life = new LunaLife();
    const seen = new Set(live(life, 700, at(80, { facing })));
    expect([...seen].sort()).toEqual(Array.from({ length: 6 }, (_, i) => `anda-${view}${i}`));
    expect(life.update(DT, at(80, { facing })).flip).toBe(flip);
  });

  it('detrás de la cuidadora corriendo o a caballo, corre; al frenar, vuelve a andar', () => {
    // Va pegada a ella: lo que avanza Luna es lo que avanza la cuidadora (90 corriendo, 144 al trote, 64 andando).
    for (const lead of [90, 144]) {
      const life = new LunaLife();
      const seen = live(life, 900, at(lead, { lead }));
      only(seen, /^corre-lado/);
      expect(new Set(seen).size).toBe(6);
      // La cuidadora se para: ella llega corriendo. Si sigue andando, anda.
      only(live(life, 160, at(112, { lead: 0 })), /^corre-lado/);
      only(live(life, 500, at(64, { lead: 64 })), /^anda-lado/);
    }
  });

  it('alcanzando a la cuidadora que anda, y suelta por una sala, no corre', () => {
    only(live(new LunaLife(), 1000, at(80, { lead: 64 })), /^anda-/);
    only(live(new LunaLife(), 1000, at(80)), /^anda-/);
  });

  it('sin la hoja de correr, anda deprisa; nunca pide un dibujo que no está', () => {
    only(live(new LunaLife(), 1500, at(144, { lead: 144, canRun: false })), /^anda-/);
  });

  it('a tirones (un fotograma sí y otro no) no corta el paso', () => {
    const life = new LunaLife();
    for (let i = 0; i < 100; i++) expect(life.update(DT, i % 3 === 0 ? { ...at(80), moved: 3 } : stopped()).name).toMatch(/^anda-/);
  });

  it('si la cambian de sitio de golpe, no da un paso', () => {
    expect(new LunaLife().update(DT, { moved: 300, facing: 'left' }).name).toBe('pie-lado0');
  });

  it('parada: mira, menea el rabo, se sienta, se tumba y se duerme; si se mueve, se levanta', () => {
    const life = new LunaLife();
    live(life, 300, at(80));
    only(live(life, 600, stopped()).slice(-1), /^pie-lado0$/);
    const order = [...new Set(live(life, 40_000, stopped()).map((n) => n.replace(/\d+$/, '')))];
    expect(order).toEqual(['pie-lado', 'quieto', 'sienta', 'sentada', 'tumbada', 'duerme']);
    expect(life.update(DT, at(80)).name).toMatch(/^anda-/);
  });

  it('esperando en una puerta se sienta enseguida, y al volver la cuidadora se pone contenta', () => {
    const life = new LunaLife();
    live(life, 300, at(80));
    only(live(life, 6000, stopped({ waiting: true })).slice(-1), /^sentada/);
    only(live(life, 1500, stopped()), /^contenta/);
    // Se acaba, y sigue a lo suyo.
    only(live(life, 1500, stopped()).slice(-1), /^quieto/);
  });

  it('si solo ha entrado y salido, no hay fiesta', () => {
    const life = new LunaLife();
    live(life, 1500, stopped({ waiting: true }));
    expect(live(life, 1500, stopped()).some((n) => n.startsWith('contenta'))).toBe(false);
  });

  it('la alegría espera a que se pare, y si tarda mucho se olvida', () => {
    const life = new LunaLife();
    life.cheer();
    only(live(life, 1000, at(80)), /^anda-/);
    expect(live(life, 600, stopped()).some((n) => n.startsWith('contenta'))).toBe(true);
    const late = new LunaLife();
    late.cheer();
    live(late, 6000, at(80));
    expect(live(late, 1500, stopped()).some((n) => n.startsWith('contenta'))).toBe(false);
  });

  it('parada mira hacia el lado al que iba, también si la vuelven de frente', () => {
    const life = new LunaLife();
    live(life, 300, at(80, { facing: 'right' }));
    live(life, 2000, stopped({ facing: 'right' }));
    expect(life.update(DT, stopped({ facing: 'down' })).flip).toBe(true);
  });

  it('nunca pide un dibujo que no exista', () => {
    const known = new Set([...LUNA_FRAMES, ...LUNA_RUN_FRAMES]);
    const life = new LunaLife();
    const all = (['left', 'right', 'up', 'down', 'up-left', 'down-right'] as const).flatMap((facing) => [...live(life, 1500, at(144, { lead: 144, facing })), ...live(life, 30_000, stopped({ facing }))]);
    expect(all.filter((n) => !known.has(n))).toEqual([]);
  });
});
