import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseManifest } from '../../src/art/manifest';
import { MEDICINES } from '../../src/core/care';
import { CLEAN_STEPS } from '../../src/core/cleaning';
import { COIN_TURN, COSAS, HEARTS, MEDICINE_COSA, REACTION_COSA, TOOL_COSA, TRAIL_COSA, cosaEmoji } from '../../src/core/cosas';
import { FOOD_IDS } from '../../src/data/foods';

describe('las cosas en 3D', () => {
  it('cada comida, herramienta, medicina y carita tiene la suya', () => {
    expect(COSAS).toEqual(expect.arrayContaining([...FOOD_IDS]));
    for (const step of CLEAN_STEPS) expect(COSAS).toEqual(expect.arrayContaining([TOOL_COSA[step], TRAIL_COSA[step]]));
    for (const id of MEDICINES) expect(COSAS).toContain(MEDICINE_COSA[id]);
    expect(COSAS).toEqual(expect.arrayContaining([...HEARTS, ...COIN_TURN, ...Object.values(REACTION_COSA)]));
  });
  it('ningún nombre repetido, y todas con su emoji de reserva', () => {
    expect(new Set(COSAS).size).toBe(COSAS.length);
    for (const name of COSAS) expect(cosaEmoji(name), name).toBeTruthy();
  });
  it('lo que suelta cada paso de la limpieza se distingue', () => expect(new Set(Object.values(TRAIL_COSA)).size).toBe(CLEAN_STEPS.length));
  it('están todas en las hojas importadas, y las manos con su punta', () => {
    const file = 'public/art/manifest.json';
    if (!existsSync(file)) return; // GitHub no tiene los dibujos.
    const sheets = parseManifest(JSON.parse(readFileSync(file, 'utf8')))?.cosas ?? [];
    if (!sheets.length) return;
    const names = sheets.flatMap((s) => s.nombres);
    for (const name of COSAS) expect(names, name).toContain(name);
    const tips = Object.assign({}, ...sheets.map((s) => s.punta)) as Record<string, [number, number]>;
    // Al apretar, el dedo se encoge: la punta baja.
    expect(tips.mano_aprieta![1]).toBeGreaterThan(tips.mano![1]);
  });
});
