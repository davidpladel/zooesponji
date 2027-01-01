import { describe, expect, it } from 'vitest';
import { STARTING_COINS, initialCounts } from '../../src/core/economy';
import {
  BACKUP_KEY,
  LEGACY_COINS_KEY,
  LEGACY_PURCHASES_KEY,
  SAVE_KEY,
  SAVE_VERSION,
  defaultSave,
  migrateLegacy,
  parseSave,
  clinicVisited,
  shopVisited,
  readSave,
  type SaveData,
} from '../../src/core/save';
import { SaveKeeper } from '../../src/core/saveKeeper';
import { createMemoryStore } from '../../src/systems/storage';
import { LANGUAGES } from '../../src/systems/language';
import type { KeyValueStore } from '../../src/core/save';

const loadSave = async (store: KeyValueStore): Promise<SaveData> => (await SaveKeeper.open(store)).data;
const writeSave = async (store: KeyValueStore, data: SaveData): Promise<void> => (await SaveKeeper.open(store)).write(data);

describe('parseSave', () => {
  it('acepta una partida válida', () => {
    const data = defaultSave();
    expect(parseSave(JSON.parse(JSON.stringify(data)))).toEqual(data);
  });

  it.each([
    ['null', null], ['un número', 7], ['una lista', [1]], ['un texto', 'hola'], ['un objeto vacío', {}], ['otra cosa', { version: 2, cosa: {} }],
  ])('rechaza lo que no se parece a una partida: %s', (_label, value) => {
    expect(readSave(value)).toBeNull();
  });

  // Hasta la 2.13.0 cualquiera de estos tiraba la partida entera (David, 2026-12-29): ahora se dice qué está mal y se salva el resto.
  const rica = {
    ...defaultSave(),
    state: { coins: 1234, counts: { ...initialCounts(), cabra: 4, panda: 3, cerdos: 5 }, shopUnlocked: true, luna: true, clinic: true },
    settings: { music: false, sfx: true, joystick: true, stats: false },
    book: { seen: ['gordi', 'mochi'], hinted: true, page: 'mochi', opened: true },
    shop: { visits: 4 },
  };
  const estado = (cambio: object) => ({ ...rica, state: { ...rica.state, ...cambio } });
  it.each([
    ['monedas negativas', { coins: -3 }, 'coins', { coins: 0 }],
    ['monedas con decimales', { coins: 1.5 }, 'coins', { coins: 1 }],
    ['monedas en texto', { coins: '1234' }, 'coins', {}],
    ['monedas ilegibles', { coins: 'muchas' }, 'coins', { coins: 0 }],
    ['sin monedas', { coins: undefined }, 'coins', { coins: 0 }],
    ['monedas nulas', { coins: null }, 'coins', { coins: 0 }],
    ['monedas fuera de precisión', { coins: 2 ** 60 }, 'coins', { coins: Number.MAX_SAFE_INTEGER }],
    ['pandas en texto', { counts: { ...rica.state.counts, panda: '3' } }, 'counts', {}],
    ['pandas ilegibles', { counts: { ...rica.state.counts, panda: 'tres' } }, 'counts', { counts: { ...rica.state.counts, panda: 0 } }],
    ['más pandas de los que caben', { counts: { ...rica.state.counts, panda: 40 } }, 'counts', {}],
    ['sin animales', { counts: undefined }, 'counts', { counts: initialCounts() }],
    ['Luna rota', { luna: 1 }, 'luna', { luna: false }],
    ['clínica rota', { clinic: 'si' }, 'clinic', { clinic: false }],
  ])('un dato malo no tira los demás: %s', (_label, roto, aviso, queda) => {
    const read = readSave(estado(roto))!;
    expect(read.bad).toEqual([aviso]);
    expect(read.data).toEqual({ ...rica, state: { ...rica.state, ...queda } });
  });

  it('la última jaula en la que se compró: se guarda, y una partida vieja o un dato raro se leen sin ella', () => {
    expect(readSave(estado({ lastPen: 'panda' }))).toEqual({ data: { ...rica, state: { ...rica.state, lastPen: 'panda' } }, bad: [] });
    for (const roto of [undefined, null, 7, 'dragones', 'sabana']) {
      const read = readSave(estado({ lastPen: roto }))!;
      expect(read.bad).toEqual([]);
      expect(read.data.state.lastPen).toBeUndefined();
      expect(read.data).toEqual(rica);
    }
  });

  it.each([
    ['settings', { settings: 3 }], ['book', { book: 'x' }], ['tutorial', { tutorial: 1 }], ['shop', { shop: [] }], ['clinic', { clinic: 'x' }],
    ['care', { care: 9 }], ['horses', { horses: null }], ['plan', { plan: 'x' }],
  ])('un apartado roto (%s) no toca monedas, animales, Luna ni clínica', (_label, roto) => {
    const read = readSave({ ...rica, ...roto })!;
    expect(read.data.state).toEqual(rica.state);
    expect(read.bad).toHaveLength(1);
  });

  it('sin el apartado de lo conseguido, se salvan los ajustes y el libro', () => {
    const { state: _fuera, ...resto } = rica;
    const read = readSave(resto)!;
    expect(read.bad).toEqual(['state']);
    expect(read.data.state).toEqual(defaultSave().state);
    expect(read.data.settings).toEqual(rica.settings);
    expect(read.data.book).toEqual(rica.book);
  });

  it('v1 sin lista de desbloqueados: se quedan las monedas', () => {
    const read = readSave({ version: 1, state: { coins: 7 }, settings: {} })!;
    expect(read.bad).toEqual(['counts']);
    expect(read.data.state).toEqual({ ...defaultSave().state, coins: 7 });
  });

  it.each([[99], ['2'], [undefined]])('de una versión que no se conoce (%s) se lee todo lo que se entiende', (version) => {
    const read = readSave({ ...rica, version, cosaNueva: { a: 1 } })!;
    expect(read.bad).toEqual(['version']);
    expect(read.data).toEqual(rica);
  });

  it('una partida de la 2.2 (solo 4 recintos) se lee sin perder nada y con los recintos nuevos cerrados', () => {
    const old = {
      version: 2,
      state: { coins: 321, counts: { leon: 1, cabra: 4, pantera: 2, panda: 1 }, shopUnlocked: true },
      settings: { music: false, sfx: true, joystick: true },
      book: { seen: ['cover', 'bills'], hinted: true, page: 'bills' },
    };
    const parsed = parseSave(old)!;
    expect(parsed.state.coins).toBe(321);
    expect(parsed.state.counts).toEqual({ ...initialCounts(), leon: 1, cabra: 4, pantera: 2, panda: 1 });
    expect(parsed.state.counts.sabana).toBe(0);
    expect(parsed.book).toEqual({ ...old.book, opened: true });
  });

  it('migra un guardado v1 real: cada desbloqueado cuenta 1 (y descarta desconocidos)', () => {
    const parsed = parseSave({
      version: 1,
      state: { coins: 5, unlocked: ['leon', 'cabra', 'panda', 'tigre'], shopUnlocked: true },
      settings: { music: true, sfx: false, joystick: false },
    });
    expect(parsed).toEqual({
      version: 2,
      state: { coins: 5, counts: { ...initialCounts(), leon: 1, cabra: 1, pantera: 0, panda: 1 }, shopUnlocked: true, luna: false, clinic: false },
      settings: { music: true, sfx: false, joystick: false, stats: true },
      book: { seen: [], hinted: false, page: null, opened: false },
      tutorial: { offered: false, cleanOffered: false, clinicOffered: false, rideOffered: false },
      // Tenía el panda (de compra): ya había entrado en la tienda.
      shop: { visits: 1 },
      clinic: { visits: 0 },
      care: { dirty: [], sick: [], muddy: [] },
      horses: { saddleHinted: false },
      plan: { opened: false },
    });
  });

  it('libro: partidas sin libro empiezan vacías; se guardan solo ids sin repetir', () => {
    const base = { version: 2, state: { coins: 0, counts: {}, shopUnlocked: false }, settings: {} };
    expect(parseSave(base)?.book).toEqual({ seen: [], hinted: false, page: null, opened: false });
    expect(parseSave({ ...base, book: { seen: ['mary', 'mary', 3, 'noche'], hinted: true, page: 'mary' } })?.book).toEqual({
      seen: ['mary', 'noche'],
      hinted: true,
      page: 'mary',
      opened: true,
    });
  });

  it('v2: recorta al máximo, ignora basura y siempre incluye los animales de inicio', () => {
    const parsed = parseSave({
      version: 2,
      state: { coins: 0, counts: { ...initialCounts(), leon: 0, cabra: 9, pantera: 2, panda: -1, tigre: 3 }, shopUnlocked: true },
      settings: {},
    });
    expect(parsed?.state.counts).toEqual({ ...initialCounts(), leon: 1, cabra: 5, pantera: 2, panda: 0 });
  });

  it('rellena ajustes que falten con los valores por defecto', () => {
    const parsed = parseSave({
      version: 2,
      state: { coins: 0, counts: {}, shopUnlocked: false },
      settings: { music: false },
    });
    expect(parsed?.settings).toEqual({ music: false, sfx: true, joystick: false, stats: true });
  });

  it('una partida de la 2.2.0 se lee igual tras separar recintos y especies', () => {
    const old = {
      version: 2,
      state: { coins: 77, counts: { ...initialCounts(), leon: 1, cabra: 3, pantera: 2, panda: 0 }, shopUnlocked: true },
      settings: { music: false, sfx: true, joystick: true },
      book: { seen: ['cover', 'gordi'], hinted: true, page: 'gordi' },
    };
    expect(parseSave(old)).toEqual({
      ...old,
      state: { ...old.state, luna: false, clinic: false },
      settings: { ...old.settings, stats: true },
      book: { ...old.book, opened: true },
      tutorial: { offered: false, cleanOffered: false, clinicOffered: false, rideOffered: false },
      shop: { visits: 1 },
      clinic: { visits: 0 },
      care: { dirty: [], sick: [], muddy: [] },
      horses: { saddleHinted: false },
      plan: { opened: false },
    });
  });
});

describe('migrateLegacy (partidas de la v1.1)', () => {
  it('sin datos antiguos devuelve null', () => {
    expect(migrateLegacy(null, null)).toBeNull();
  });

  it('trae monedas y compras', () => {
    const migrated = migrateLegacy('37', JSON.stringify({ shop: true, pantera: true }));
    expect(migrated?.state).toEqual({ coins: 37, counts: { ...initialCounts(), leon: 1, cabra: 1, pantera: 1, panda: 0 }, shopUnlocked: true, luna: false, clinic: false });
  });

  it('abre la tienda si ya había 20 monedas aunque no la comprara', () => {
    expect(migrateLegacy('25', null)?.state.shopUnlocked).toBe(true);
  });

  it('ignora valores corruptos', () => {
    const migrated = migrateLegacy('abc', 'no-es-json');
    expect(migrated?.state).toEqual({ coins: 0, counts: { ...initialCounts(), leon: 1, cabra: 1, pantera: 0, panda: 0 }, shopUnlocked: true, luna: false, clinic: false });
  });

  it('una partida de antes con la tienda cerrada la tiene abierta', () => {
    const old = { version: 2, state: { coins: 3, counts: {}, shopUnlocked: false }, settings: {} };
    expect(parseSave(old)!.state.shopUnlocked).toBe(true);
  });
});

describe('loadSave / writeSave', () => {
  it('sin nada guardado devuelve la partida por defecto', async () => {
    expect(await loadSave(createMemoryStore())).toEqual(defaultSave());
  });

  it('lo que se escribe se vuelve a leer igual', async () => {
    const store = createMemoryStore();
    const data = { ...defaultSave(), state: { coins: 42, counts: { ...initialCounts(), leon: 1, cabra: 3, pantera: 0, panda: 0 }, shopUnlocked: true, luna: false, clinic: false }, shop: { visits: 2 } };
    await writeSave(store, data);
    expect(await loadSave(store)).toEqual(data);
  });

  it('partida ilegible: la guarda aparte y empieza de cero, con las estadísticas apagadas (no se sabe si lo estaban)', async () => {
    const store = createMemoryStore({ [SAVE_KEY]: '{esto no es json' });
    expect(await loadSave(store)).toEqual({ ...defaultSave(), settings: { ...defaultSave().settings, stats: false } });
    expect(await store.get(BACKUP_KEY)).toBe('{esto no es json');
  });

  it('sin partida v3 migra la de la v1.1', async () => {
    const store = createMemoryStore({
      [LEGACY_COINS_KEY]: '12',
      [LEGACY_PURCHASES_KEY]: JSON.stringify({ panda: true }),
    });
    const loaded = await loadSave(store);
    expect(loaded.state.coins).toBe(12);
    expect(loaded.state.counts.panda).toBe(1);
  });

  it('si hay partida v3, ignora la de la v1.1', async () => {
    const store = createMemoryStore({ [LEGACY_COINS_KEY]: '99' });
    await writeSave(store, defaultSave());
    expect((await loadSave(store)).state.coins).toBe(STARTING_COINS);
  });
});

describe('ajustes: idioma', () => {
  const withLanguage = (language: unknown) => ({ ...defaultSave(), settings: { ...defaultSave().settings, language } });

  it('sin idioma guardado queda en automático (el campo no existe)', () => {
    const parsed = parseSave(JSON.parse(JSON.stringify(defaultSave())))!;
    expect(parsed.settings.language).toBeUndefined();
    expect('language' in parsed.settings).toBe(false);
  });

  it.each(LANGUAGES)('acepta %s', (language) => {
    expect(parseSave(withLanguage(language))?.settings.language).toBe(language);
  });

  // Idiomas nuevos de la 2.12.0 y el chino de antes, que sigue siendo el simplificado.
  it.each([['ko'], ['zh-TW'], ['de'], ['zh']])('lee %s tal cual', (language) => {
    expect(parseSave(withLanguage(language))?.settings.language).toBe(language);
  });

  it.each([['xx'], ['sv'], ['zh-HK'], ['pt'], ['EN'], ['es-ES'], [3], [null], [true]])('ignora %j y queda en automático', (language) => {
    const parsed = parseSave(withLanguage(language))!;
    expect(parsed.settings.language).toBeUndefined();
    expect(parsed.settings.music).toBe(true);
  });

  it('ida y vuelta: lo que se escribe se vuelve a leer', async () => {
    const store = createMemoryStore();
    await writeSave(store, { ...defaultSave(), settings: { ...defaultSave().settings, language: 'en' } });
    expect((await loadSave(store)).settings.language).toBe('en');
  });

  it('no cambia la versión del guardado', () => {
    expect(SAVE_VERSION).toBe(2);
  });
});

describe('ajuste de estadísticas', () => {
  const withStats = (stats: unknown) => ({ ...defaultSave(), settings: { ...defaultSave().settings, stats } });

  it('por defecto están encendidas', () => {
    expect(defaultSave().settings.stats).toBe(true);
  });

  it('un guardado antiguo sin el ajuste las deja encendidas', () => {
    const old = { version: 2, state: { coins: 0, counts: {}, shopUnlocked: false }, settings: { music: false } };
    expect(parseSave(old)?.settings.stats).toBe(true);
  });

  it('se respeta el apagado', () => {
    expect(parseSave(withStats(false))?.settings.stats).toBe(false);
  });

  it.each([['no'], [0], [null]])('un valor roto (%s) cuenta como apagado: no se sabe si lo estaban', (stats) => {
    expect(parseSave(withStats(stats))?.settings.stats).toBe(false);
  });
});

describe('guardado de Luna, el tutorial, las visitas a la tienda y el libro', () => {
  const roundTrip = (data: unknown) => parseSave(JSON.parse(JSON.stringify(data)));

  it('una partida nueva: sin Luna, aviso del tutorial pendiente, 0 visitas y libro sin abrir', () => {
    const data = defaultSave();
    expect(data.state.luna).toBe(false);
    expect(data.tutorial).toEqual({ offered: false, cleanOffered: false, clinicOffered: false, rideOffered: false });
    expect(data.shop).toEqual({ visits: 0 });
    expect(data.book.opened).toBe(false);
  });

  it('la clínica: una partida nueva no ha entrado nunca; las de antes de contarlo, tampoco', () => {
    expect(defaultSave().clinic).toEqual({ visits: 0 });
    expect(clinicVisited(defaultSave().clinic)).toBe(false);
    const { clinic: _none, ...old } = defaultSave();
    expect(roundTrip(old)!.clinic).toEqual({ visits: 0 });
  });

  it('la clínica: guarda cuántas veces se ha entrado; un dato roto cuenta como ninguna', () => {
    expect(roundTrip({ ...defaultSave(), clinic: { visits: 3 } })!.clinic).toEqual({ visits: 3 });
    expect(clinicVisited({ visits: 3 })).toBe(true);
    for (const visits of [-1, 1.5, '2', null]) expect(roundTrip({ ...defaultSave(), clinic: { visits } })!.clinic).toEqual({ visits: 0 });
  });

  it('ida y vuelta conserva todo', () => {
    const data = defaultSave();
    const full = { ...data, state: { ...data.state, luna: true }, tutorial: { offered: true, cleanOffered: true, clinicOffered: false, rideOffered: false }, shop: { visits: 4 }, clinic: { visits: 2 }, book: { ...data.book, opened: true } };
    expect(roundTrip(full)).toEqual(full);
  });

  it('una partida de antes de esta versión: el aviso sale también a quien ya jugaba y el libro cuenta como abierto si hay páginas leídas', () => {
    const old = {
      version: 2,
      state: { coins: 50, counts: { leon: 1, cabra: 2 }, shopUnlocked: true },
      settings: {},
      book: { seen: ['cover'], hinted: true, page: 'cover' },
    };
    const parsed = roundTrip(old)!;
    expect(parsed.state.luna).toBe(false);
    expect(parsed.tutorial).toEqual({ offered: false, cleanOffered: false, clinicOffered: false, rideOffered: false });
    // Tenía 2 cabras (una comprada): cuenta como que ya entró en la tienda.
    expect(parsed.shop).toEqual({ visits: 1 });
    expect(parsed.book.opened).toBe(true);
  });

  it('tienda ya visitada: las partidas viejas con compras o con Luna cuentan; las que no, no', () => {
    const base = { version: 2, settings: {} };
    const parse = (state: object, shop?: object) => parseSave({ ...base, state: { coins: 0, shopUnlocked: true, ...state }, ...(shop ? { shop } : {}) })!;
    expect(shopVisited(parse({ counts: initialCounts() }).shop)).toBe(false);
    expect(shopVisited(parse({ counts: initialCounts(), luna: true }).shop)).toBe(true);
    expect(shopVisited(parse({ counts: { ...initialCounts(), cabra: 2 } }).shop)).toBe(true);
    expect(shopVisited(parse({ counts: { ...initialCounts(), pantera: 1 } }).shop)).toBe(true);
    // Las visitas contadas mandan.
    expect(parse({ counts: initialCounts(), luna: true }, { visits: 5 }).shop).toEqual({ visits: 5 });
    expect(shopVisited(parse({ counts: initialCounts() }, { visits: 1 }).shop)).toBe(true);
  });

  it('sin páginas leídas, el libro no cuenta como abierto (la página se pone sola al comprar)', () => {
    const old = { version: 2, state: { coins: 0, counts: {}, shopUnlocked: false }, settings: {}, book: { seen: [], hinted: false, page: 'nube' } };
    expect(roundTrip(old)!.book.opened).toBe(false);
  });

  it('una partida de antes sin cleanOffered ni clinicOffered los lee como false', () => {
    expect(roundTrip({ ...defaultSave(), tutorial: { offered: true } })!.tutorial).toEqual({ offered: true, cleanOffered: false, clinicOffered: false, rideOffered: false });
  });

  it('guarda y lee los tres avisos', () => {
    const tutorial = { offered: true, cleanOffered: true, clinicOffered: false, rideOffered: false };
    expect(roundTrip({ ...defaultSave(), tutorial })!.tutorial).toEqual(tutorial);
  });

  it('una partida v1 carga con el aviso pendiente', () => {
    const parsed = roundTrip({ version: 1, state: { coins: 30, unlocked: ['leon', 'cabra', 'pantera'], shopUnlocked: true }, settings: {} })!;
    expect(parsed.tutorial.offered).toBe(false);
    expect(parsed.state.luna).toBe(false);
  });

  it.each([[-1], [2.5], ['3']])('visitas a la tienda no válidas (%s) cuentan como 0', (visits) => {
    expect(roundTrip({ ...defaultSave(), shop: { visits } })!.shop.visits).toBe(0);
  });

  it('migrateLegacy trae los campos nuevos por defecto', () => {
    const data = migrateLegacy('25', null)!;
    expect(data.state.luna).toBe(false);
    expect(data.tutorial.offered).toBe(false);
    expect(data.shop.visits).toBe(0);
    expect(data.book.opened).toBe(false);
  });
});

describe('guardado de la clínica', () => {
  const roundTrip = (data: unknown) => parseSave(JSON.parse(JSON.stringify(data)));

  it('una partida sin clínica guardada carga sin ella', () => {
    const data = defaultSave();
    const { clinic: _omit, ...state } = data.state;
    expect(roundTrip({ ...data, state })!.state.clinic).toBe(false);
    expect(defaultSave().state.clinic).toBe(false);
    expect(migrateLegacy('25', null)!.state.clinic).toBe(false);
  });

  it('comprada se conserva', () => {
    const data = defaultSave();
    expect(roundTrip({ ...data, state: { ...data.state, clinic: true } })!.state.clinic).toBe(true);
  });

  it.each([['si'], [1], [null]])('un valor que no es sí o no (%s) cuenta como no comprada', (clinic) => {
    const data = defaultSave();
    expect(roundTrip({ ...data, state: { ...data.state, clinic } })!.state.clinic).toBe(false);
  });
});

describe('guardado de la suciedad y las enfermedades', () => {
  const roundTrip = (data: unknown) => parseSave(JSON.parse(JSON.stringify(data)));

  it('una partida sin cuidados guardados carga con todo limpio y sano', () => {
    const { care: _omit, ...data } = defaultSave();
    expect(roundTrip(data)!.care).toEqual({ dirty: [], sick: [], muddy: [] });
    expect(defaultSave().care).toEqual({ dirty: [], sick: [], muddy: [] });
    expect(migrateLegacy('25', null)!.care).toEqual({ dirty: [], sick: [], muddy: [] });
  });

  it('ida y vuelta conserva sucios, enfermos y charcos', () => {
    const data = defaultSave();
    const full = {
      ...data,
      state: { ...data.state, clinic: true, counts: { ...data.state.counts, cerdos: 3, 'elefantes-africanos': 2 } },
      shop: { visits: 3 },
      care: { dirty: ['morrito'], sick: ['kali'], muddy: ['cerdos'] },
    };
    expect(roundTrip(full)).toEqual(full);
  });
});

describe('guardado de la silla de montar (2.13.0)', () => {
  const roundTrip = (data: unknown) => parseSave(JSON.parse(JSON.stringify(data)));

  it('una partida de la 2.12.0 (sin el dato) carga con la silla sin enseñar', () => {
    const { horses: _omit, ...old } = defaultSave();
    expect(roundTrip(old)!.horses).toEqual({ saddleHinted: false });
    expect(defaultSave().horses).toEqual({ saddleHinted: false });
    expect(migrateLegacy('25', null)!.horses).toEqual({ saddleHinted: false });
  });

  it('ya enseñada se conserva; un valor raro cuenta como no enseñada', () => {
    expect(roundTrip({ ...defaultSave(), horses: { saddleHinted: true } })!.horses.saddleHinted).toBe(true);
    expect(roundTrip({ ...defaultSave(), horses: { saddleHinted: 'si' } })!.horses.saddleHinted).toBe(false);
    expect(roundTrip({ ...defaultSave(), horses: null })!.horses.saddleHinted).toBe(false);
  });
});

describe('guardado del mapa del zoo (2.13.0)', () => {
  const roundTrip = (data: unknown) => parseSave(JSON.parse(JSON.stringify(data)));

  it('una partida de la 2.12.0 (sin el dato) carga con el mapa sin abrir', () => {
    const { plan: _omit, ...old } = defaultSave();
    expect(roundTrip(old)!.plan).toEqual({ opened: false });
    expect(defaultSave().plan).toEqual({ opened: false });
    expect(migrateLegacy('25', null)!.plan).toEqual({ opened: false });
  });

  it('ya abierto se conserva; un valor raro cuenta como no abierto', () => {
    expect(roundTrip({ ...defaultSave(), plan: { opened: true } })!.plan.opened).toBe(true);
    expect(roundTrip({ ...defaultSave(), plan: { opened: 'si' } })!.plan.opened).toBe(false);
    expect(roundTrip({ ...defaultSave(), plan: null })!.plan.opened).toBe(false);
  });
});

describe('tutorial de montar (2.13.0, revisión de David)', () => {
  const roundTrip = (data: unknown) => parseSave(JSON.parse(JSON.stringify(data)));
  it('una partida vieja (2.12.0, sin rideOffered) lo lee como false: le sale el aviso', () => {
    const old = { ...defaultSave(), tutorial: { offered: true, cleanOffered: true, clinicOffered: true } };
    expect(roundTrip(old)!.tutorial).toEqual({ offered: true, cleanOffered: true, clinicOffered: true, rideOffered: false });
  });

  it('se guarda y se lee', () => {
    const data = { ...defaultSave(), tutorial: { offered: true, cleanOffered: false, clinicOffered: false, rideOffered: true } };
    expect(roundTrip(data)!.tutorial.rideOffered).toBe(true);
  });
});
