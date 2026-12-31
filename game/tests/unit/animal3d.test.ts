import { describe, expect, it } from 'vitest';
import { parseManifest } from '../../src/art/manifest';
import { CareLife, MealLife, treatFrames, PenLife, portraitPlace, sizeOf, type Species3d } from '../../src/core/animal3d';
import { BATH_FRAMES, bathGrow, bathPool, bathLook, hasBath } from '../../src/core/bath3d';
import { CLEAN_EFFORT, type CleaningState } from '../../src/core/cleaning';
import { SheetLoader } from '../../src/core/sheetLoader';
import { ANIMAL_IDS, ANIMALS, type AnimalId } from '../../src/data/animals';
import { atStart3d, HEIGHT_3D, LION_3D, look3d, SIZE_3D, species3d, SPECIES_3D } from '../../src/data/looks3d';
import { findResident, PENS } from '../../src/data/pens';

const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const run = (ms: number, step: (delta: number) => { name: string }): string[] => Array.from({ length: Math.ceil(ms / 16) }, () => step(16).name);
/** El nombre sin el número: `rasca2` → `rasca`. */
const kind = (name: string): string => name.replace(/\d+$/, '');
const isCalm = (name: string): boolean => /^(quieto|parpadeo|pie-)/.test(name);
/** Los gestos, en orden, y los ms de calma entre uno y otro. */
function gesturesOf(frames: readonly string[]): { gestures: string[]; rests: number[] } {
  const gestures: string[] = [];
  const rests: number[] = [];
  let rest = 0;
  frames.forEach((name, i) => {
    if (isCalm(name)) rest += 16;
    else if (i === 0 || isCalm(frames[i - 1]!)) {
      if (gestures.length > 0) rests.push(rest);
      gestures.push(kind(name));
      rest = 0;
    }
  });
  return { gestures, rests };
}

const goat = SPECIES_3D.cabra!;
const goats = PENS.cabra.residents.map((r) => r.look);
const species = Object.entries(SPECIES_3D) as [AnimalId, Species3d][];

describe.each(species)('%s en 3D: sus datos', (id, def) => {
  const names = (steps: Record<string, readonly (readonly [string, number])[]>): string[] => Object.values(steps).flatMap((s) => s.map(([name]) => name));

  it('todo dibujo que se pide está en su hoja, y no hay repetidos', () => {
    for (const name of [...names(def.gestures), ...names(def.own), ...names({ cuddle: def.cuddle ?? [] })]) expect(def.sheets.paseo).toContain(name);
    for (const name of names(def.soiled ?? {})) expect(def.sheets.barro).toContain(name);
    for (const name of names(def.reactions)) expect(def.sheets.comida).toContain(name);
    for (const sheet of Object.values(def.sheets)) expect(new Set(sheet).size).toBe(sheet.length);
  });

  it('cada animal de la especie tiene su gesto propio y su altura', () => {
    const looks = Object.values(PENS).flatMap((p) => p.residents).filter((r) => r.species === id).map((r) => r.look);
    for (const look of looks) {
      expect(def.own[look], look).toBeDefined();
      expect(HEIGHT_3D[look], look).toBeGreaterThan(0);
    }
  });
});

it('Galleta salta más alto que nadie: solo su salto sube del suelo más de lo que cabe en el dibujo', () => {
  const lift = goat.lift!;
  expect(Object.keys(lift)).toEqual(['cabra-galleta']);
  const used = goat.own['cabra-galleta']!.map(([name]) => name);
  for (const [name, share] of Object.entries(lift['cabra-galleta']!)) {
    expect(used).toContain(name);
    expect(share).toBeGreaterThan(0);
  }
  // Vuelve al suelo al acabar.
  expect(lift['cabra-galleta']![used.at(-1)!]).toBeUndefined();
});

describe('animal en 3D: en el recinto', () => {
  it('anda hacia donde va con los 8 pasos; a la derecha, el perfil del revés', () => {
    const life = new PenLife(goat, 'cabra', seeded(7));
    expect(new Set(run(900, (d) => life.update(d, true, 'left', false))).size).toBe(8);
    expect(life.update(16, true, 'right', false)).toMatchObject({ flip: true, name: expect.stringMatching(/^anda-lado/) });
    expect(life.update(16, true, 'left', false).flip).toBe(false);
    expect(life.update(16, true, 'up', false).name).toMatch(/^anda-arriba/);
  });

  it('en diagonal, de medio lado; hacia la derecha, el mismo dibujo del revés, y al pararse también', () => {
    const life = new PenLife(goat, 'cabra', seeded(7));
    expect(new Set(run(900, (d) => life.update(d, true, 'down-left', false)))).toEqual(new Set([0, 1, 2, 3, 4, 5, 6, 7].map((i) => `anda-bajando${i}`)));
    expect(life.update(16, true, 'down-left', false).flip).toBe(false);
    expect(life.update(16, true, 'down-right', false)).toMatchObject({ flip: true, name: expect.stringMatching(/^anda-bajando/) });
    expect(life.update(16, true, 'up-left', false)).toMatchObject({ flip: false, name: expect.stringMatching(/^anda-subiendo/) });
    expect(life.update(16, true, 'up-right', false)).toMatchObject({ flip: true, name: expect.stringMatching(/^anda-subiendo/) });
    expect(life.update(16, false, 'up-right', false)).toMatchObject({ flip: true, name: expect.stringMatching(/^pie-subiendo/) });
  });

  it('al pararse se queda de pie un momento y luego se vuelve hacia el jugador, por su mismo lado', () => {
    const life = new PenLife(goat, 'cabra', seeded(7));
    life.update(16, true, 'right', false);
    expect(life.update(16, false, 'right', false)).toMatchObject({ flip: true, name: 'pie-lado0' });
    run(500, (d) => life.update(d, false, 'right', false));
    expect(life.update(16, false, 'right', false)).toMatchObject({ flip: true, name: expect.stringMatching(/^(quieto|parpadeo)/) });
  });

  it('parpadea cada pocos segundos, aparte de los gestos', () => {
    const life = new PenLife(goat, 'cabra', seeded(7));
    const seen = run(60_000, (d) => life.update(d, false, 'down', false));
    const blinks = seen.filter((n, i) => n === 'parpadeo1' && seen[i - 1] !== 'parpadeo1').length;
    expect(blinks).toBeGreaterThan(8);
  });

  it('los gestos no se repiten hasta que han salido todos, con 10-20 s de descanso entre uno y otro', () => {
    const life = new PenLife(goat, 'cabra', seeded(7));
    const { gestures, rests } = gesturesOf(run(600_000, (d) => life.update(d, false, 'down', false)));
    const all = Object.keys(goat.gestures).length + 1;
    expect(new Set(gestures.slice(0, all)).size).toBe(all);
    expect(Math.min(...rests)).toBeGreaterThanOrEqual(9_900);
    expect(Math.max(...rests)).toBeLessThanOrEqual(20_100);
  });

  it.each(goats)('%s hace el gesto suyo, y ninguno de otra', (look) => {
    const marked: Species3d = { ...goat, own: Object.fromEntries(goats.map((l) => [l, [[`propio-${l}`, 500] as const]])) };
    const life = new PenLife(marked, look, seeded(3));
    const own = new Set(run(400_000, (d) => life.update(d, false, 'down', false)).filter((n) => n.startsWith('propio')));
    expect([...own]).toEqual([`propio-${look}`]);
  });

  const untilGesture = (life: PenLife): void => {
    for (let i = 0; i < 3000; i++) if (!isCalm(life.update(16, false, 'down', false).name)) return;
    throw new Error('No ha hecho ningún gesto');
  };

  it('andar corta el gesto en el siguiente dibujo', () => {
    const life = new PenLife(goat, 'cabra-gordi', seeded(7));
    untilGesture(life);
    expect(life.busy).toBe(true);
    expect(life.update(16, true, 'down', false).name).toMatch(/^anda-/);
    expect(life.busy).toBe(false);
  });

  it('en calma (tutorial, o van a darle de comer) corta el gesto y no empieza otro', () => {
    const life = new PenLife(goat, 'cabra-gordi', seeded(7));
    untilGesture(life);
    const seen = run(60_000, (d) => life.update(d, false, 'down', false, true));
    expect(seen.every(isCalm)).toBe(true);
  });

  it('malito: parado, solo caras de enfermo y estornudos; al curarse, vuelve a lo normal al momento', () => {
    const life = new PenLife(goat, 'cabra', seeded(7));
    run(600, (d) => life.update(d, false, 'down', false));
    const kinds = new Set(run(120_000, (d) => life.update(d, false, 'down', true)).map(kind));
    expect(kinds).toEqual(new Set(['enfermo', 'estornuda']));
    expect(life.update(16, false, 'down', false).name).toMatch(/^(quieto|parpadeo)/);
  });
});

describe('animal en 3D: comiendo', () => {
  const meal = (): MealLife => new MealLife(goat, seeded(7));
  it('sigue la comida con la mirada y abre la boca cuando está cerca', () => {
    const life = meal();
    life.look({ side: -1, near: false });
    expect(life.update(16, false).name).toBe('mira-izq');
    life.look({ side: 0, near: true });
    expect(life.update(16, false).name).toBe('abre-cen');
    life.look(null);
    expect(life.update(16, false).name).toMatch(/^(quieto|parpadeo)/);
  });

  it.each([
    ['come', ['agacha1', 'mastica0', 'mastica2', 'feliz2'], ['asco0']],
    ['especial', ['agacha1', 'mastica0', 'feliz2'], ['asco0']],
    ['rechaza', ['asco0', 'asco2'], ['agacha0', 'mastica0', 'feliz0']],
  ] as const)('%s: su cara, y después vuelve a esperar', (reaction, yes, no) => {
    const life = meal();
    life.react(reaction);
    const seen = run(goat.reactions[reaction].reduce((sum, [, ms]) => sum + ms, 0), (d) => life.update(d, false));
    for (const name of yes) expect(seen).toContain(name);
    for (const name of no) expect(seen).not.toContain(name);
    expect(life.update(16, false).name).toMatch(/^(quieto|parpadeo)/);
  });

  it('esperando hace gestos, pero solo los que trae la hoja de comida', () => {
    const life = meal();
    const seen = new Set(run(120_000, (d) => life.update(d, false)));
    expect([...seen].some((n) => n.startsWith('rasca'))).toBe(true);
    for (const name of seen) expect(goat.sheets.comida).toContain(name);
  });

  it('malito: cara pachucha aunque le acerquen comida, y asco si se la dan', () => {
    const life = meal();
    expect(life.update(16, true).name).toMatch(/^enfermo/);
    life.look({ side: 0, near: true });
    expect(life.update(16, true).name).toMatch(/^enfermo/);
    life.react('rechaza');
    expect(life.update(16, true).name).toMatch(/^asco/);
  });
});

describe('animal en 3D: en la clínica', () => {
  it('malito hasta que se cura; después, contento', () => {
    const life = new CareLife(goat, seeded(7));
    const seen = new Set(run(60_000, (d) => life.update(d)).map(kind));
    expect(seen).toEqual(new Set(['enfermo', 'estornuda']));
    life.cured();
    expect(new Set(run(3000, (d) => life.update(d)).map(kind))).toEqual(new Set(['feliz']));
  });
});

it('las alturas guardan el orden de los animales de verdad', () => {
  const order = ['gallina', 'cabra', 'leona', 'leon', 'panda', 'cebra', 'elefante-africano', 'jirafa'].map((l) => HEIGHT_3D[l]!);
  expect(order.every((h) => h > 0)).toBe(true);
  expect(order).toEqual([...new Set(order)].sort((a, b) => a - b));
  expect(HEIGHT_3D.pinguino).toBeLessThan(HEIGHT_3D.leon!);
  expect(HEIGHT_3D['cabra-chispa']).toBe(15);
});

describe('las hojas en el manifiesto', () => {
  const sheet = { file: 'x.png', frameWidth: 16, frameHeight: 16 };
  const image = { file: 'd.png', width: 16, height: 16 };
  const base = { version: 1, terrain: { file: 't.png', columns: 85 }, keeper: sheet, shopkeeper: sheet, visitors: [sheet], animals: Object.fromEntries(ANIMAL_IDS.map((id) => [id, sheet])), decor: { shop: image, fountain: image, tree: image, bush: image } };
  const parsed = (extra: object) => parseManifest({ ...base, dibujos3d: { x: { ...sheet, frames: ['quieto0'], ...extra } } });

  it('traen la altura y el suelo si los tienen; sin ellos (los leones), como siempre', () => {
    expect(parsed({ alto: 0.6, suelo: 0.8 })?.dibujos3d.x).toMatchObject({ alto: 0.6, suelo: 0.8 });
    expect(parsed({})?.dibujos3d.x).toEqual({ ...sheet, frames: ['quieto0'] });
  });
  it('con una medida imposible, el manifiesto no vale', () => {
    for (const bad of [0, 1.5, 'x']) expect(parsed({ alto: bad, suelo: 0.8 })).toBeNull();
  });
});

describe('cargar las hojas al hacer falta', () => {
  it('dos peticiones a la vez de la misma hoja la cargan una sola vez', async () => {
    const asked: string[] = [];
    const loader = new SheetLoader(async (name) => asked.push(name) > 0);
    expect(await Promise.all([loader.ensure(['a', 'b']), loader.ensure(['b'])])).toEqual([true, true]);
    expect(asked).toEqual(['a', 'b']);
  });
  it('si una falla da false (también si revienta), y la próxima vez se vuelve a intentar', async () => {
    let works = false;
    const loader = new SheetLoader(async (name) => {
      if (name === 'rota') throw new Error('sin red');
      return works;
    });
    expect(await loader.ensure(['a'])).toBe(false);
    expect(await loader.ensure(['rota'])).toBe(false);
    works = true;
    expect(await loader.ensure(['a'])).toBe(true);
  });
});

describe('retratos en 3D', () => {
  // Medidas de la pantalla de comer y de la de curar, en alturas de pantalla (cartel del nombre: de 0,05 a 0,19).
  it.each([
    ['comida', 0.37, 0.3, 0.59],
    ['cura', 0.42, 0.26, 0.61],
  ])('%s: de pie cabe entre el cartel del nombre y el borde de su ventana', (_, y, displayHeight, floor) => {
    const { feet, height } = portraitPlace({ y, displayHeight, originY: 0.5 });
    expect(feet - height).toBeGreaterThan(0.21);
    expect(feet).toBeLessThan(floor - 0.02);
  });
});

describe('leones malitos en 3D (sanos, llevan su código propio)', () => {
  it('toda cara de enfermo, de asco y de alegría está en sus hojas', () => {
    expect(LION_3D.sheets.cuidado).toEqual(goat.sheets.cuidado);
    for (const steps of Object.values(LION_3D.reactions)) for (const [name] of steps) expect(LION_3D.sheets.comida).toContain(name);
    expect(species3d('leon')).toBe(LION_3D);
    expect(species3d('cabra')).toBe(goat);
  });

  it('la leona es la acompañante: sus dibujos son los suyos, no los del león', () => {
    expect(look3d(findResident('bills')!)).toBe('leon');
    expect(look3d(findResident('sasha')!)).toBe('leona');
    expect(look3d(findResident('gordi')!)).toBe('cabra-gordi');
  });

  it('en el recinto: parado, solo caras de enfermo y estornudos; si anda, anda', () => {
    const life = new PenLife(LION_3D, 'leon', seeded(7));
    expect(new Set(run(120_000, (d) => life.update(d, false, 'down', true)).map(kind))).toEqual(new Set(['enfermo', 'estornuda']));
    expect(life.update(16, true, 'left', true).name).toMatch(/^anda-lado/);
  });

  it('comiendo: pachucho aunque le acerquen comida, y asco si se la dan', () => {
    const life = new MealLife(LION_3D, seeded(7));
    life.look({ side: 0, near: true });
    expect(life.update(16, true).name).toMatch(/^enfermo/);
    life.react('rechaza');
    expect(life.update(16, true).name).toMatch(/^asco/);
  });
});

it('al arrancar no se cargan las hojas de malito ni las de comer de los leones: se piden al hacer falta', () => {
  expect(['leon-paseo', 'leona-paseo', 'cuidadora-parque'].every(atStart3d)).toBe(true);
  expect(['leon-comida', 'leona-comida', 'leon-cuidado', 'leona-cuidado', 'cabra-paseo', 'cabra-gordi-comida'].some(atStart3d)).toBe(false);
});

describe('panteras en 3D', () => {
  const panther = SPECIES_3D.pantera!;
  const looks = ['pantera', 'pantera-sombra'];
  const shore = (life: PenLife, ms: number, side: 'left' | 'right' = 'right', state = { walking: false, sick: false, calm: false }): { name: string; flip: boolean }[] =>
    Array.from({ length: Math.ceil(ms / 16) }, () => life.update(16, state.walking, 'down', state.sick, state.calm, side));

  it('Noche y Sombra tienen cada una sus dibujos en 3D, sin cambiar el aspecto de siempre', () => {
    expect(look3d(findResident('noche')!)).toBe('pantera');
    expect(look3d(findResident('sombra')!)).toBe('pantera-sombra');
    expect(findResident('sombra')!.resident.look).toBe('pantera');
    for (const look of looks) {
      expect(HEIGHT_3D[look]).toBe(23);
      expect(panther.own[look]).toBeDefined();
    }
    expect(panther.own.pantera).not.toEqual(panther.own['pantera-sombra']);
  });

  it('beben solo las especies que lo dicen en sus datos, cada 40-80 s; cabras y leones, no', () => {
    expect(panther.drinks).toMatchObject({ every: 40_000 });
    for (const [name] of panther.drinks!.steps) expect(panther.sheets.paseo).toContain(name);
    expect(goat.drinks).toBeUndefined();
    expect(LION_3D.drinks).toBeUndefined();
  });

  it('sin estar en la orilla no bebe nunca', () => {
    const life = new PenLife(panther, 'pantera', seeded(7));
    expect(run(300_000, (d) => life.update(d, false, 'down', false)).some((n) => n.startsWith('bebe'))).toBe(false);
  });

  it('en la orilla: se para, bebe mirando al agua y se relame; después está saciada y vuelve a lo suyo', () => {
    const life = new PenLife(panther, 'pantera', seeded(7));
    expect(life.update(16, true, 'right', false, false, 'right').name).toMatch(/^anda-/);
    expect(life.sated).toBe(true);
    life.update(16, false, 'right', false);
    const seen = shore(life, 7_300);
    const sips = seen.filter((f) => f.name.startsWith('bebe'));
    expect(new Set(sips.map((f) => f.name))).toEqual(new Set(['bebe0', 'bebe1', 'bebe2', 'bebe3']));
    expect(sips.every((f) => f.flip)).toBe(true);
    expect(sips.at(-1)!.name).toBe('bebe3');
    expect(life.sated).toBe(true);
    expect(life.update(16, false, 'down', false).name).toMatch(/^(quieto|parpadeo)/);
    expect(life.sated).toBe(false);
  });

  it('en la otra orilla mira a la izquierda', () => {
    const life = new PenLife(panther, 'pantera', seeded(7));
    expect(shore(life, 2000, 'left').filter((f) => f.name.startsWith('bebe')).every((f) => !f.flip)).toBe(true);
  });

  it.each([
    ['echa a andar', { walking: true, sick: false, calm: false }, /^anda-/],
    ['viene la cuidadora', { walking: false, sick: false, calm: true }, /^(quieto|parpadeo|pie-)/],
    ['se pone malita', { walking: false, sick: true, calm: false }, /^enfermo/],
  ])('deja de beber si %s', (_, state, then) => {
    const life = new PenLife(panther, 'pantera', seeded(7));
    expect(shore(life, 1500).at(-1)!.name).toMatch(/^bebe/);
    expect(life.busy).toBe(true);
    expect(shore(life, 16, 'right', state)[0]!.name).toMatch(then);
    expect(life.busy).toBe(false);
    expect(life.sated).toBe(true);
  });
});

describe('pandas en 3D', () => {
  const panda = SPECIES_3D.panda!;
  it('Mochi, Pompón y Jose tienen cada uno sus dibujos y su gesto, sin cambiar el aspecto de siempre', () => {
    expect(['mochi', 'pompon', 'jose'].map((id) => look3d(findResident(id)!))).toEqual(['panda', 'panda-pompon', 'panda-jose']);
    expect(findResident('pompon')!.resident.look).toBe('panda');
    expect(['panda', 'panda-pompon', 'panda-jose'].map((look) => HEIGHT_3D[look])).toEqual([28, 28, 21]);
    expect(new Set(Object.values(panda.own).map((steps) => JSON.stringify(steps))).size).toBe(3);
  });

  it('descansan sentados, de frente, aunque vinieran de la derecha', () => {
    const life = new PenLife(panda, 'panda', seeded(7));
    life.update(16, true, 'right', false);
    run(500, (d) => life.update(d, false, 'right', false));
    expect(life.update(16, false, 'right', false)).toMatchObject({ flip: false, name: expect.stringMatching(/^(quieto|parpadeo)/) });
  });

  it('comen cogiendo la comida con las manos, no agachándose', () => {
    for (const reaction of ['come', 'especial'] as const) {
      const kinds = new Set(panda.reactions[reaction].map(([name]) => kind(name)));
      expect([...kinds]).toEqual(expect.arrayContaining(['coge', 'mastica', 'feliz']));
      expect(kinds).not.toContain('agacha');
    }
  });

  it('sentados encogen un poco (de cuatro patas y bebiendo, no), y Jose queda bastante más pequeño que los dos adultos', () => {
    const [mochi, pompon, jose] = ['panda', 'panda-pompon', 'panda-jose'].map((look) => SIZE_3D[look]!);
    for (const name of ['quieto0', 'propio3', 'enfermo1', 'rueda2']) expect(sizeOf(name, mochi)).toBe(mochi!.seat);
    for (const name of ['anda-lado3', 'pie-abajo0', 'bebe1']) expect(sizeOf(name, mochi)).toBe(1);
    for (const adult of [mochi!, pompon!]) {
      expect(adult.seat).toBeLessThan(1);
      expect(adult.portrait).toBeLessThan(1);
      expect(jose!.portrait / adult.portrait).toBeLessThan(0.75);
      expect((HEIGHT_3D['panda-jose']! * jose!.seat) / (28 * adult.seat)).toBeLessThan(0.76);
    }
    // Los demás, como estaban.
    expect(sizeOf('quieto0', SIZE_3D.pantera)).toBe(1);
    const base = { y: 100, displayHeight: 40, originY: 0.5 };
    expect(portraitPlace(base, 0.5)).toEqual({ feet: portraitPlace(base).feet, height: portraitPlace(base).height / 2 });
  });

  it('beben en la orilla, con su sitio y sus dibujos; la pantera sigue con lo suyo', () => {
    expect(panda.drinks!.every).toBe(40_000);
    for (const [name] of panda.drinks!.steps) expect(panda.sheets.paseo).toContain(name);
    expect(panda.drinks!.room).toBeGreaterThan(SPECIES_3D.pantera!.drinks!.room);
    const { reach, snout, room } = SPECIES_3D.pantera!.drinks!;
    expect([reach, room]).toEqual([4, 17]);
    // El hocico pasa los 8 px de tierra pintados dentro de la charca.
    expect(snout - reach).toBeGreaterThan(8);
  });
});

describe('patos en 3D', () => {
  const duck = SPECIES_3D.pato!;
  const looks = ['pato', 'pato-charco', 'pato-pluma', 'pato-remo', 'pato-pio'];
  const float = (life: PenLife, ms: number, state = { walking: false, sick: false, calm: false }, facing: 'left' | 'right' | 'down' = 'left') =>
    Array.from({ length: Math.ceil(ms / 16) }, () => life.update(16, state.walking, facing, state.sick, state.calm, null, true));

  it('cada uno con sus dibujos y su gesto; Pío, el más pequeño, y Remo, el más alto', () => {
    expect(['cuac', 'charco', 'pluma', 'remo', 'pio'].map((id) => look3d(findResident(id)!))).toEqual(looks);
    expect(new Set(Object.values(duck.own).map((steps) => JSON.stringify(steps))).size).toBe(5);
    const [cuac, , , remo, pio] = looks.map((look) => HEIGHT_3D[look]!) as [number, number, number, number, number];
    expect(pio).toBeLessThan(cuac);
    expect(remo).toBeGreaterThan(cuac);
  });

  it('todo lo que hacen en el agua está en la hoja del recinto, y cada uno tiene su gesto también ahí', () => {
    const { gestures, own } = duck.swims!;
    for (const [name] of [...Object.values(gestures).flat(), ...Object.values(own).flat()]) expect(duck.sheets.paseo).toContain(name);
    expect(Object.keys(own).sort()).toEqual([...looks].sort());
  });

  it('nadan solo ellos y los pingüinos', () => {
    expect(species.filter(([, def]) => def.swims).map(([id]) => id)).toEqual(['pato', 'pinguino']);
    expect(LION_3D.swims).toBeUndefined();
  });

  it('en el agua nadan y flotan: nunca se les ven los dibujos de tierra, ni al revés', () => {
    const life = new PenLife(duck, 'pato', seeded(7));
    expect(new Set(float(life, 900, { walking: true, sick: false, calm: false }).map((f) => kind(f.name)))).toEqual(new Set(['nada-lado']));
    expect(float(life, 16, { walking: true, sick: false, calm: false }, 'right')[0]!.flip).toBe(true);
    const wet = new Set(float(life, 300_000).map((f) => kind(f.name)));
    expect(wet).toEqual(new Set(['nada-lado', 'flota', 'flotaparpadeo', 'buzo', 'bebe', 'propioagua', 'flotasacude']));
    const dry = new Set(run(300_000, (d) => life.update(d, false, 'left', false)).map(kind));
    for (const name of dry) expect(name).not.toMatch(/^(nada|flota|buzo|bebe|propioagua)/);
  });

  it('al entrar o salir del agua corta el gesto en el siguiente dibujo', () => {
    const life = new PenLife(duck, 'pato', seeded(7));
    for (let i = 0; i < 3000 && !life.busy; i++) life.update(16, false, 'down', false);
    expect(life.busy).toBe(true);
    expect(float(life, 16)[0]!.name).toMatch(/^(nada|flota)/);
    expect(life.busy).toBe(false);
  });

  it.each([['malito', { walking: false, sick: true, calm: false }], ['si lo llaman', { walking: false, sick: false, calm: true }]])('en el agua, %s: flota sin gestos hasta que sale', (_, state) => {
    const life = new PenLife(duck, 'pato', seeded(7));
    expect(float(life, 60_000, state).every((f) => /^(nada|flota|flotaparpadeo)\D*\d$/.test(f.name) && !f.name.startsWith('flotasacude'))).toBe(true);
  });

  it('comen picando del suelo y tragan levantando el pico', () => {
    for (const reaction of ['come', 'especial'] as const) {
      const kinds = new Set(duck.reactions[reaction].map(([name]) => kind(name)));
      expect([...kinds]).toEqual(expect.arrayContaining(['agacha', 'mastica', 'traga', 'feliz']));
    }
  });

  it('Pío, al comer y al curarse, se ve más pequeño que los mayores; en el estanque, a su tamaño', () => {
    expect(SIZE_3D['pato-pio']!.portrait).toBeLessThan(0.8);
    for (const name of ['quieto0', 'flota1', 'nada-lado2']) expect(sizeOf(name, SIZE_3D['pato-pio'])).toBe(1);
    for (const look of ['pato', 'pato-charco', 'pato-pluma', 'pato-remo']) expect(SIZE_3D[look]).toBeUndefined();
  });
});

describe('ovejas en 3D', () => {
  const sheep = SPECIES_3D.oveja!;
  it('la gallina es su amiga: se frotan la cara con ella y no sale ningún dibujo de comer', () => {
    const names = sheep.reactions.especial.map(([name]) => kind(name));
    expect(names).toEqual(expect.arrayContaining(['mimo', 'feliz']));
    for (const eating of ['agacha', 'mastica', 'relame']) expect(names).not.toContain(eating);
    expect(sheep.reactions.come.map(([name]) => kind(name))).toEqual(expect.arrayContaining(['agacha', 'mastica']));
  });

  it('al acariciarla pone cara de gusto, aunque esté a mitad de un gesto, y luego sigue a lo suyo', () => {
    const life = new PenLife(sheep, 'oveja', seeded(7));
    for (let i = 0; i < 3000 && !life.busy; i++) life.update(16, false, 'down', false);
    expect(life.busy).toBe(true);
    life.petted();
    const seen = run(sheep.cuddle!.reduce((sum, [, ms]) => sum + ms, 0) - 32, (d) => life.update(d, false, 'down', false));
    expect(new Set(seen.map(kind))).toEqual(new Set(['gusto']));
    expect(life.busy).toBe(true);
    run(64, (d) => life.update(d, false, 'down', false));
    expect(life.busy).toBe(false);
    expect(life.update(16, false, 'down', false).name).toMatch(/^(quieto|parpadeo)/);
  });

  it('si la acarician llegando, espera a pararse; si se va lejos, se le pasa', () => {
    const near = new PenLife(sheep, 'oveja', seeded(7));
    near.petted();
    expect(new Set(run(600, (d) => near.update(d, true, 'left', false)).map((n) => n.slice(0, 4)))).toEqual(new Set(['anda']));
    expect(run(600, (d) => near.update(d, false, 'left', false))).toContain('gusto0');
    const far = new PenLife(sheep, 'oveja', seeded(7));
    far.petted();
    run(3000, (d) => far.update(d, true, 'left', false));
    expect(run(1500, (d) => far.update(d, false, 'left', false)).some((n) => n.startsWith('gusto'))).toBe(false);
  });

  it('echar a andar corta el gusto; malita, o si van a verla, no lo pone; y quien no tiene ese dibujo, ni caso', () => {
    const life = new PenLife(sheep, 'oveja', seeded(7));
    run(600, (d) => life.update(d, false, 'down', false));
    life.petted();
    expect(life.update(16, false, 'down', false).name).toBe('gusto0');
    expect(life.update(16, true, 'down', false).name).toMatch(/^anda-/);
    for (const [sick, calm] of [[true, false], [false, true]] as const) {
      life.petted();
      expect(run(1500, (d) => life.update(d, false, 'down', sick, calm)).some((n) => n.startsWith('gusto'))).toBe(false);
    }
    const other = new PenLife(goat, 'cabra', seeded(7));
    other.petted();
    expect(run(1500, (d) => other.update(d, false, 'down', false)).some((n) => n.startsWith('gusto'))).toBe(false);
  });
});

describe('cerdos en 3D', () => {
  const pig = SPECIES_3D.cerdo!;
  const life = (): PenLife => new PenLife(pig, 'cerdo', seeded(7));
  const roll = pig.wallows!.steps.reduce((sum, [, ms]) => sum + ms, 0);

  it('en el charco de barro se revuelca una vez, sale lleno de barro y lo deja', () => {
    const rosita = life();
    const seen = run(roll - 32, (d) => rosita.update(d, false, 'left', false, false, null, false, { wallow: true }));
    expect(new Set(seen.map(kind))).toEqual(new Set(['revuelca']));
    expect(rosita.busy).toBe(true);
    expect(rosita.rolled).toBe(false);
    run(64, (d) => rosita.update(d, false, 'left', false, false, null, false, { wallow: true, dirty: true }));
    expect(rosita.rolled).toBe(true);
    expect(rosita.update(16, false, 'left', false, false, null, false, { dirty: true }).name).toMatch(/^barro-/);
    expect(rosita.rolled).toBe(false);
  });

  it('si van a verlo, o echa a andar, deja de revolcarse', () => {
    for (const [walking, calm] of [[true, false], [false, true]] as const) {
      const rosita = life();
      run(500, (d) => rosita.update(d, false, 'left', false, false, null, false, { wallow: true }));
      expect(rosita.update(16, walking, 'left', false, calm, null, false, { wallow: true, dirty: true }).name).toMatch(/^barro-/);
      expect(rosita.rolled).toBe(true);
    }
  });

  it('sucio: todos sus dibujos llevan barro y están en su hoja; se sacude; al lavarlo, ninguno', () => {
    const rosita = life();
    const dirty = [
      ...run(2000, (d) => rosita.update(d, true, 'down-left', false, false, null, false, { dirty: true })),
      ...run(60_000, (d) => rosita.update(d, false, 'down', false, false, null, false, { dirty: true })),
    ];
    for (const name of new Set(dirty)) expect(pig.sheets.barro).toContain(name);
    expect(new Set(dirty.map(kind))).toContain('barro-sacude');
    const clean = run(60_000, (d) => rosita.update(d, false, 'down', false));
    expect(clean.some((n) => n.startsWith('barro-'))).toBe(false);
  });

  it('malito no está sucio: cara de enfermo, sin barro', () => {
    const rosita = life();
    expect(run(8000, (d) => rosita.update(d, false, 'down', true, false, null, false, { dirty: true })).some((n) => n.startsWith('barro-'))).toBe(false);
  });

  // Los elefantes, desde que David los pidió rebozándose a su manera (2026-12-25); el charco de agua es solo suyo.
  it('se revuelcan solo los que lo dicen en sus datos, y Bellota, el doble', () => {
    expect(species.filter(([, def]) => def.wallows).map(([id]) => id)).toEqual(['cerdo', 'elefante-africano', 'elefante-asiatico']);
    expect(species.filter(([, def]) => def.wallows?.water).map(([id]) => id)).toEqual(['elefante-africano', 'elefante-asiatico']);
    expect(pig.wallows!.eager).toEqual({ 'cerdo-bellota': 2 });
    for (const [name] of pig.wallows!.steps) expect(pig.sheets.paseo).toContain(name);
    expect(run(120_000, ((l) => (d: number) => l.update(d, false, 'down', false))(life())).some((n) => n.startsWith('revuelca'))).toBe(false);
  });
});

describe('caballos en 3D', () => {
  const horse = SPECIES_3D.caballo!;
  it('ni beben ni nadan ni se revuelcan en el barro; montados no hay dibujo suyo', () => {
    expect([horse.drinks, horse.swims, horse.wallows, horse.sheets.barro]).toEqual([undefined, undefined, undefined, undefined]);
  });
  it('la manzana dibujada en su boca, solo con la manzana', () => {
    const apple = (r: 'come' | 'especial' | 'rechaza'): boolean => horse.reactions[r].some(([name]) => name === 'agacha2');
    expect([apple('especial'), apple('come'), apple('rechaza')]).toEqual([true, false, false]);
  });
  it('mientras alguien lo monta (en calma) no hace gestos; al volver empieza de pie', () => {
    const canela = new PenLife(horse, 'caballo', seeded(3));
    run(3500, (d) => canela.update(d, false, 'left', false));
    const away = run(40_000, (d) => canela.update(d, false, 'left', false, true));
    expect(away.every(isCalm)).toBe(true);
    expect(canela.busy).toBe(false);
    expect(canela.update(16, true, 'left', false).name).toMatch(/^anda-lado/);
  });
});

describe('gallinas y gallo en 3D', () => {
  const hen = SPECIES_3D.gallina!;
  const cock = SPECIES_3D.gallo!;
  it('ni beben ni nadan ni se revuelcan en el barro', () => {
    for (const def of [hen, cock]) expect([def.drinks, def.swims, def.wallows, def.sheets.barro]).toEqual([undefined, undefined, undefined, undefined]);
  });
  it('de los más pequeños del zoo; el gallo, más alto que las gallinas', () => {
    expect(['gallina', 'gallina-clo', 'gallina-miga', 'gallo'].map((look) => HEIGHT_3D[look])).toEqual([13, 13, 13, 15]);
  });
  it('solo Kiko canta y presume; en lo demás hacen lo mismo', () => {
    expect(Object.keys(cock.own)).toEqual(['gallo']);
    expect(hen.own.gallo).toBeUndefined();
    expect(hen.sheets.paseo.some((name) => name.startsWith('presume'))).toBe(false);
    expect(Object.keys(cock.gestures).filter((id) => !(id in hen.gestures))).toEqual(['presume']);
  });
  it('en el recinto el primer gesto de Kiko es su canto, y salen todos los suyos', () => {
    const kiko = new PenLife(cock, 'gallo', seeded(5));
    const { gestures } = gesturesOf(run(400_000, (d) => kiko.update(d, false, 'left', false)));
    expect(gestures[0]).toBe('propio');
    expect(new Set(gestures)).toEqual(new Set(['propio', ...Object.keys(cock.gestures).map((id) => (id === 'guina' ? 'guino' : id))]));
  });
  it('a la que acarician se ahueca de gusto; malita, no', () => {
    const pet = (sick: boolean): string[] => {
      const pepa = new PenLife(hen, 'gallina', seeded(5));
      run(600, (d) => pepa.update(d, false, 'left', sick));
      pepa.petted();
      return run(1000, (d) => pepa.update(d, false, 'left', sick));
    };
    expect(pet(false)).toContain('peina2');
    expect(pet(true)).not.toContain('peina2');
  });
  it('Kiko no tiene comida favorita, y con el pan come picoteando', () => {
    expect(Object.values(ANIMALS.gallo.reactions)).not.toContain('especial');
    const meal = new MealLife(cock, seeded(2));
    meal.react(ANIMALS.gallo.reactions.pan!);
    const seen = run(2500, (d) => meal.update(d, false)).map(kind);
    expect(seen).toEqual(expect.arrayContaining(['agacha', 'mastica', 'traga']));
  });
});

describe('pingüinos en 3D', () => {
  const bird = SPECIES_3D.pinguino!;
  it('todo lo que hacen en el agua está en su hoja', () => {
    for (const [name] of Object.values(bird.swims!.gestures).flat()) expect(bird.sheets.paseo).toContain(name);
  });
  it('Hielo es el más pequeño, también en los retratos', () => {
    const others = ['pinguino', 'pinguino-copito', 'pinguino-frac', 'pinguino-tobogan'];
    for (const look of others) expect(HEIGHT_3D['pinguino-hielo']!).toBeLessThan(HEIGHT_3D[look]!);
    expect(SIZE_3D['pinguino-hielo']!.portrait).toBeLessThan(1);
  });
  it('el pescado se lo tragan entero; la piedra ni la mastican ni la tragan', () => {
    const kinds = (reaction: 'come' | 'especial'): string[] => bird.reactions[reaction].map(([name]) => kind(name));
    expect(kinds('come')).toEqual(expect.arrayContaining(['mastica', 'traga', 'feliz']));
    expect(kinds('especial')).toEqual(expect.arrayContaining(['regalo', 'feliz']));
    for (const eating of ['agacha', 'mastica', 'traga', 'relame']) expect(kinds('especial')).not.toContain(eating);
    expect([ANIMALS.pinguino.reactions.pescado, ANIMALS.pinguino.reactions.piedra]).toEqual(['come', 'especial']);
  });
  it('resbala de barriga solo si va resbalando: malito o parado, no; los que no resbalan, nunca', () => {
    const life = new PenLife(bird, 'pinguino-tobogan', seeded(3));
    life.sliding = true;
    expect(new Set(run(600, (d) => life.update(d, true, 'left', false)))).toEqual(new Set(['desliza-lado0', 'desliza-lado1']));
    expect(life.update(16, true, 'down-right', false)).toMatchObject({ name: expect.stringMatching(/^desliza-bajando/), flip: true });
    expect(life.update(16, true, 'left', true).name).toMatch(/^anda-lado/);
    expect(life.update(16, false, 'left', false).name).toMatch(/^pie-lado/);
    life.sliding = false;
    expect(life.update(16, true, 'left', false).name).toMatch(/^anda-lado/);
    const other = new PenLife(goat, 'cabra', seeded(3));
    other.sliding = true;
    expect(other.update(16, true, 'left', false).name).toMatch(/^anda-lado/);
  });
});

describe('jirafas en 3D', () => {
  const giraffe = SPECIES_3D.jirafa!;
  it('Lola y Pecas, igual de altas y las más altas del zoo, cada una con su gesto', () => {
    expect([HEIGHT_3D.jirafa, HEIGHT_3D['jirafa-pecas']]).toEqual([74, 74]);
    expect(Math.max(...Object.values(HEIGHT_3D).map((h) => h!))).toBe(74);
    expect(['lola', 'pecas'].map((id) => look3d(findResident(id)!))).toEqual(Object.keys(giraffe.own));
  });
  it('el plátano dibujado en su boca, solo con el plátano', () => {
    const banana = (food: 'platano' | 'lechuga' | 'manzana' | 'carne'): boolean => giraffe.reactions[ANIMALS.jirafa.reactions[food]!].some(([name]) => name === 'agacha2');
    expect([banana('platano'), banana('lechuga'), banana('manzana'), banana('carne')]).toEqual([true, false, false, false]);
  });
  it('van a beber la mitad que las panteras: abren las patas en dos tiempos antes de llegar al agua, y se levantan igual', () => {
    const { steps, every } = giraffe.drinks!;
    expect(every).toBe(2 * SPECIES_3D.pantera!.drinks!.every);
    const names = steps.map(([name]) => name);
    expect(names.slice(0, 3)).toEqual(['bebe0', 'bebe1', 'bebe2']);
    expect(names.slice(-3)).toEqual(['bebe1', 'bebe0', 'bebe4']);
  });
});

describe('cebras en 3D', () => {
  const zebra = SPECIES_3D.cebra!;
  it('Raya y Zigzag, igual de altas y algo menos que un caballo, cada una con su gesto', () => {
    expect([HEIGHT_3D.cebra, HEIGHT_3D['cebra-zigzag']]).toEqual([35, 35]);
    expect(HEIGHT_3D.cebra!).toBeLessThan(HEIGHT_3D.caballo!);
    expect(['raya', 'zigzag'].map((id) => look3d(findResident(id)!))).toEqual(Object.keys(zebra.own));
  });
  it('la manzana dibujada en su boca, solo con la manzana', () => {
    const apple = (food: 'manzana' | 'lechuga' | 'zanahoria' | 'piedra' | 'pescado'): boolean => zebra.reactions[ANIMALS.cebra.reactions[food]!].some(([name]) => name === 'agacha2');
    expect([apple('manzana'), apple('lechuga'), apple('zanahoria'), apple('piedra'), apple('pescado')]).toEqual([true, false, false, false, false]);
  });
  it('van a beber tanto como las panteras, y acaban contentas', () => {
    expect(zebra.drinks!.every).toBe(SPECIES_3D.pantera!.drinks!.every);
    expect(zebra.drinks!.steps.at(-1)![0]).toBe('bebe3');
  });
});

describe('gacelas en 3D', () => {
  const gazelle = SPECIES_3D.gacela!;
  const looks = ['brisa', 'salto', 'miel', 'pipa'].map((id) => look3d(findResident(id)!));
  it('las cuatro, más bajas que la cebra, con Pipa la más pequeña, y cada una con su gesto', () => {
    expect(looks).toEqual(Object.keys(gazelle.own));
    expect(looks.map((look) => HEIGHT_3D[look])).toEqual([21, 21, 20, 16]);
  });
  it('el maíz dibujado en su boca, solo con el maíz', () => {
    const corn = (food: 'maiz' | 'lechuga' | 'zanahoria' | 'carne' | 'huevo'): boolean => gazelle.reactions[ANIMALS.gacela.reactions[food]!].some(([name]) => name === 'agacha2');
    expect([corn('maiz'), corn('lechuga'), corn('zanahoria'), corn('carne'), corn('huevo')]).toEqual([true, false, false, false, false]);
  });
  it('solo Salto bota al andar, en las cinco vistas, y sin llegar a 8 px', () => {
    const walked = (look: string): [string, number][] => Object.entries(gazelle.lift![look]!).filter(([name]) => name.startsWith('anda-'));
    expect(looks.filter((look) => walked(look).length > 0)).toEqual(['gacela-salto']);
    const hops = walked('gacela-salto');
    expect(hops).toHaveLength(40);
    for (const [name] of hops) expect(gazelle.sheets.paseo).toContain(name);
    const top = Math.max(...hops.map(([, up]) => up)) * HEIGHT_3D['gacela-salto']!;
    expect(top).toBeGreaterThan(4);
    expect(top).toBeLessThan(7);
  });
  it('Brisa es la más rápida, y Pipa, y solo ella, va detrás de Lola', () => {
    expect(gazelle.walk!.gacela).toBe(1.6);
    expect(Math.max(...Object.values(gazelle.walk!))).toBe(1.6);
    expect(gazelle.follows).toEqual({ [look3d(findResident('pipa')!)]: look3d(findResident('lola')!) });
    expect(Object.entries(SPECIES_3D).filter(([, def]) => def.walk || def.follows).map(([id]) => id)).toEqual(['gacela']);
  });
});

describe('elefantes en 3D', () => {
  it('en el baño no se quedan pequeños porque su dibujo de siempre no quepa a escala entera; quien ya llena, igual', () => {
    // Pantalla de 360 y de 720: el retrato pide el 26 % del alto y el del elefante, de 48 px, se queda en 48 y en 144.
    for (const [target, height] of [[93.6, 48], [187.2, 144]] as const) expect(height * bathGrow(target, height)).toBeCloseTo(target * 0.85);
    // El de los cerdos (80 y 176) ya llena.
    expect([bathGrow(93.6, 80), bathGrow(187.2, 176)]).toEqual([1, 1]);
  });

  const african = SPECIES_3D['elefante-africano']!;
  const asian = SPECIES_3D['elefante-asiatico']!;
  const looks = (ids: string[]): string[] => ids.map((id) => look3d(findResident(id)!));
  it('los cuatro con su gesto; los africanos, más altos que los asiáticos', () => {
    expect(looks(['tembo', 'kali'])).toEqual(Object.keys(african.own));
    expect(looks(['raja', 'mali'])).toEqual(Object.keys(asian.own));
    expect(looks(['tembo', 'kali', 'raja', 'mali']).map((look) => HEIGHT_3D[look])).toEqual([49, 48, 45, 43]);
  });
  it('comen con la trompa; el plátano (africanos) y la manzana (asiáticos), dibujados solo cuando los comen', () => {
    const drawn = (id: 'elefante-africano' | 'elefante-asiatico', food: 'platano' | 'manzana' | 'lechuga'): boolean => SPECIES_3D[id]!.reactions[ANIMALS[id].reactions[food]!].some(([name]) => name === 'coge2');
    expect([drawn('elefante-africano', 'platano'), drawn('elefante-africano', 'manzana'), drawn('elefante-africano', 'lechuga')]).toEqual([true, false, false]);
    expect([drawn('elefante-asiatico', 'manzana'), drawn('elefante-asiatico', 'platano'), drawn('elefante-asiatico', 'lechuga')]).toEqual([true, false, false]);
    for (const steps of Object.values(african.reactions)) for (const [name] of steps) expect(african.sheets.comida).toContain(name);
  });
  it('beben con la trompa: la llenan en el agua, se la llevan a la boca y, al final, contentos', () => {
    for (const def of [african, asian]) {
      const names = def.drinks!.steps.map(([name]) => name);
      expect(names[0]).toBe('bebe0');
      expect(names.indexOf('bebe1')).toBeLessThan(names.indexOf('bebe3'));
      expect(names.at(-1)).toBe('bebe5');
      for (const name of names) expect(def.sheets.paseo).toContain(name);
    }
  });
  it('se bañan en 3D y, sucios, se sacuden: sus dibujos están en la hoja del barro', () => {
    for (const def of [african, asian]) {
      expect(hasBath(def)).toBe(true);
      for (const [name] of def.soiled!.sacude!) expect(def.sheets.barro).toContain(name);
    }
  });
  const total = (steps: readonly (readonly [string, number])[]): number => steps.reduce((sum, [, ms]) => sum + ms, 0);
  const bathe = (def: typeof african, look: string, wallow: true | 'water'): { life: PenLife; seen: string[] } => {
    const life = new PenLife(def, look, seeded(7));
    return { life, seen: run(12_000, (d) => life.update(d, false, 'left', false, false, null, false, life.rolled ? {} : { wallow })) };
  };
  it('en el barro, cada especie a su manera, sin voltereta de cerdo; una vez, entre 5 y 8 segundos', () => {
    for (const [def, look] of [[african, 'elefante-africano'], [asian, 'elefante-asiatico-mali']] as const) {
      const { seen } = bathe(def, look, true);
      expect(seen).toEqual(expect.arrayContaining(['tierra0', 'barrizal0', 'barrizal1', 'barrizal2', 'barrizal3']));
      expect(seen.some((n) => n.startsWith('chapotea') || n.startsWith('revuelca'))).toBe(false);
      for (const [name] of [...def.wallows!.steps, ...def.wallows!.water!]) expect(def.sheets.paseo).toContain(name);
      expect(total(def.wallows!.steps)).toBeGreaterThan(5000);
      expect(total(def.wallows!.steps)).toBeLessThan(8000);
    }
    expect(african.wallows!.steps).not.toEqual(asian.wallows!.steps);
  });
  it('en el charco de agua juegan, sin barro en ningún dibujo; un cerdo, no', () => {
    for (const [def, look] of [[african, 'elefante-africano-kali'], [asian, 'elefante-asiatico']] as const) {
      const { seen } = bathe(def, look, 'water');
      expect(seen).toEqual(expect.arrayContaining(['chapotea0', 'ducha3', 'chapotea1']));
      expect(seen.some((n) => n.startsWith('barr'))).toBe(false);
    }
    const rosita = new PenLife(SPECIES_3D.cerdo!, 'cerdo', seeded(7));
    expect(rosita.update(16, false, 'left', false, false, null, false, { wallow: 'water' }).name).not.toMatch(/^revuelca/);
    expect(rosita.rolled).toBe(true);
  });
  it('si viene la cuidadora, echa a andar o se pone malito, lo deja: en el barro y en el agua', () => {
    for (const wallow of [true, 'water'] as const) {
      for (const [walking, sick, calm] of [[true, false, false], [false, true, false], [false, false, true]] as const) {
        const tembo = new PenLife(african, 'elefante-africano', seeded(7));
        run(1500, (d) => tembo.update(d, false, 'left', false, false, null, false, { wallow }));
        expect(tembo.busy).toBe(true);
        expect(tembo.update(16, walking, 'left', sick, calm, null, false, { wallow }).name).not.toMatch(/^(barrizal|chapotea|tierra|ducha|bebe)/);
        expect(tembo.rolled).toBe(true);
      }
    }
  });
  it('Mali, y solo ella, pela el plátano; lo demás, como siempre, y sin tardar más', () => {
    const mali = 'elefante-asiatico-mali';
    const eats = (look: string, reaction: 'come' | 'especial' | 'rechaza', food?: 'platano' | 'manzana' | 'lechuga' | 'piedra'): string[] => {
      const meal = new MealLife(asian, seeded(7), look);
      meal.react(reaction, food);
      return run(2600, (d) => meal.update(d, false));
    };
    const peels = (names: string[]): boolean => names.some((n) => n.startsWith('pela'));
    const banana = eats(mali, 'come', 'platano');
    expect([...new Set(banana)].slice(0, 5)).toEqual(['pela0', 'pela1', 'pela2', 'pela3', 'mastica0']);
    expect([eats('elefante-asiatico', 'come', 'platano'), eats(mali, 'come', 'lechuga'), eats(mali, 'especial', 'manzana'), eats(mali, 'rechaza', 'piedra')].some(peels)).toBe(false);
    expect(total(asian.treats![mali]!.platano!)).toBeLessThanOrEqual(total(asian.reactions.come));
    // Los dibujos nuevos, solo en la hoja de Mali: a las demás no se les pide.
    expect(treatFrames(asian, mali)).toEqual(expect.arrayContaining(['pela0', 'pela3']));
    expect([treatFrames(asian, 'elefante-asiatico'), treatFrames(african, 'elefante-africano')]).toEqual([[], []]);
    expect(peels([...asian.sheets.comida])).toBe(false);
  });
  it('sucio en la orilla no bebe, y la deja: no se queda clavado hasta que lo bañan', () => {
    const tembo = new PenLife(african, 'elefante-africano', seeded(7));
    const seen = run(2000, (d) => tembo.update(d, false, 'left', false, false, 'left', false, { dirty: true }));
    expect(seen.every((n) => n.startsWith('barro-') && !n.includes('bebe'))).toBe(true);
    expect(tembo.sated).toBe(true);
    tembo.update(16, true, 'left', false, false, null, false, { dirty: true });
    expect(tembo.sated).toBe(false);
  });
});

describe('el baño en 3D', () => {
  const at = (step: CleaningState['step'], face: CleaningState['face'] = 'frente', progress = 0): CleaningState => ({ step, face, progress });
  it('con el cacahuete, de frente y con todo el barro', () => {
    expect(bathLook(at('cacahuete', 'frente', 100), 0, false)).toEqual({ name: 'bano-frente', flip: false, mud: 1 });
  });
  it('con el cepillo, la cara que toca; su barro se va según se frota', () => {
    expect(bathLook(at('cepillo'), 0, true)).toEqual({ name: 'bano-frente', flip: false, mud: 1 });
    expect(bathLook(at('cepillo', 'lateral-izquierdo', CLEAN_EFFORT.cepillo / 2), 0, true)).toEqual({ name: 'bano-lado', flip: false, mud: 0.5 });
    expect(bathLook(at('cepillo', 'lateral-derecho'), 0, true)).toEqual({ name: 'bano-lado', flip: true, mud: 1 });
    expect(bathLook(at('cepillo', 'culete', CLEAN_EFFORT.cepillo * 0.75), 0, true)).toEqual({ name: 'bano-culete', flip: false, mud: 0.25 });
  });
  it('con jabón, agua y toalla, de frente y limpio; si le hacen cosquillas, se ríe', () => {
    for (const step of ['jabon', 'agua', 'toalla'] as const) {
      expect(bathLook(at(step), 0, false)).toEqual({ name: 'bano-frente', flip: false, mud: 0 });
      const laughs = new Set([0, 200, 400, 600].map((ms) => bathLook(at(step), ms, true).name));
      expect(laughs).toEqual(new Set(['bano-risa0', 'bano-risa1']));
    }
  });
  it('al acabar, de fiesta; y todos sus dibujos están en la hoja', () => {
    const names = [0, 120, 240, 360].map((ms) => bathLook(at('hecho'), ms, false).name);
    expect(new Set(names)).toEqual(new Set(['feliz0', 'feliz1', 'feliz2']));
    for (const name of [...names, ...BATH_FRAMES]) expect(SPECIES_3D.cerdo!.sheets.cuidado).toContain(name);
    expect(hasBath(SPECIES_3D.cerdo!)).toBe(true);
    expect(hasBath(goat)).toBe(false);
  });
});

describe('el charco del baño con los dibujos nuevos', () => {
  it('es liso, con orilla clara y sin el borde azul oscuro de píxeles', () => {
    const layers = bathPool(100);
    expect(layers.map((l) => l.color)).not.toContain(0x3e6f9e);
    expect(layers[0].rx).toBeGreaterThan(layers[1].rx);
    // Todo queda dentro de la orilla, y es más ancho que alto.
    for (const l of layers) {
      expect(Math.abs(l.dx) + l.rx).toBeLessThanOrEqual(layers[0].rx);
      expect(Math.abs(l.dy) + l.ry).toBeLessThanOrEqual(layers[0].ry);
      expect(l.rx).toBeGreaterThan(l.ry);
    }
  });
  it('crece con el animal', () => {
    expect(bathPool(200)[1].rx).toBeCloseTo(bathPool(100)[1].rx * 2);
  });
});
