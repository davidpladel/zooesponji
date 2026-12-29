import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BACKUP_KEY, BACKUP_KEY_2, defaultSave, LEGACY_COINS_KEY, SAVE_KEY, type KeyValueStore, type SaveData } from '../../src/core/save';
import { initialCounts } from '../../src/core/economy';
import { PEN_IDS } from '../../src/data/pens';
import { COPY_KEY, SaveKeeper, type SaveTrouble } from '../../src/core/saveKeeper';
import { EventBus, type GameEvents } from '../../src/systems/events';
import { Session } from '../../src/systems/session';
import { createCapacitorStore, createWebStore } from '../../src/systems/storage';

/** Que ningún niño pierda su partida (David, 2026-12-29). Spec: 2026-12-29-guardado-seguro-design.md. */

/** El almacén de Android, de mentira: se puede hacer que falle al leer, al escribir o que no conteste. */
function android(datos: Record<string, string> = {}) {
  const movil = { datos: { ...datos }, falla: { leer: false, escribir: false }, cuelga: false };
  const nunca = new Promise<never>(() => undefined);
  return Object.assign(movil, {
    get: async ({ key }: { key: string }) => {
      if (movil.cuelga) return nunca;
      if (movil.falla.leer) throw new Error('fallo al leer');
      return { value: movil.datos[key] ?? null };
    },
    set: async ({ key, value }: { key: string; value: string }) => {
      if (movil.cuelga) return nunca;
      if (movil.falla.escribir) throw new Error('disco lleno');
      movil.datos[key] = value;
    },
  });
}
/** El otro sitio del móvil (localStorage), con los mismos fallos. */
function navegador(datos: Record<string, string> = {}) {
  const sitio = { datos: { ...datos }, falla: { leer: false, escribir: false } };
  return Object.assign(sitio, {
    getItem: (k: string) => {
      if (sitio.falla.leer) throw new Error('fallo al leer');
      return sitio.datos[k] ?? null;
    },
    setItem: (k: string, v: string) => {
      if (sitio.falla.escribir) throw new Error('disco lleno');
      sitio.datos[k] = v;
    },
  });
}

const rica: SaveData = {
  ...defaultSave(),
  state: { coins: 1234, counts: { ...initialCounts(), cabra: 4, panda: 3, cerdos: 5, 'elefantes-africanos': 2 }, shopUnlocked: true, luna: true, clinic: true },
  settings: { music: false, sfx: true, joystick: true, stats: false, language: 'fr' },
  book: { seen: ['gordi', 'mochi'], hinted: true, page: 'mochi', opened: true },
  tutorial: { offered: true, cleanOffered: true, clinicOffered: true, rideOffered: false },
  shop: { visits: 7 },
  clinic: { visits: 2 },
  care: { dirty: ['morrito'], sick: ['kali'], muddy: ['cerdos'] },
};
const texto = (v: unknown) => JSON.stringify(v);
const con = (state: object) => ({ ...rica, state: { ...rica.state, ...state } });

async function abrir(movil: ReturnType<typeof android>, sitio = navegador()): Promise<Session> {
  const cargando = Session.load(createCapacitorStore(movil), new EventBus<GameEvents>(), createWebStore(sitio));
  await vi.advanceTimersByTimeAsync(20_000);
  return cargando;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('los tres fallos de la 2.13.0', () => {
  it('1. si falla la lectura al abrir, jugar y guardar no pisa la partida que había', async () => {
    const movil = android({ [SAVE_KEY]: texto(rica) });
    movil.falla.leer = true;
    const sesion = await abrir(movil);
    movil.falla.leer = false;
    await sesion.earnCoins(5);
    await sesion.save();
    expect(movil.datos[SAVE_KEY]).toBe(texto(rica));
    const luego = await abrir(movil);
    expect(luego.state).toEqual(rica.state);
    expect(luego.settings).toEqual(rica.settings);
  });

  it('2. un solo dato malo no tira la partida entera', async () => {
    const sesion = await abrir(android({ [SAVE_KEY]: texto(con({ coins: 'xx' })) }));
    expect(sesion.state).toEqual({ ...rica.state, coins: 0 });
    expect(sesion.settings).toEqual(rica.settings);
    expect(sesion.book).toEqual(rica.book);
  });

  it('3. si falla la escritura, se vuelve a intentar solo y no se pierde lo jugado', async () => {
    const movil = android({ [SAVE_KEY]: texto(rica) });
    const sitio = navegador();
    const sesion = await abrir(movil, sitio);
    movil.falla.escribir = sitio.falla.escribir = true;
    await sesion.earnCoins(66);
    movil.falla.escribir = sitio.falla.escribir = false;
    await vi.advanceTimersByTimeAsync(60_000);
    expect((await abrir(movil, sitio)).state.coins).toBe(1300);
  });
});

const MAIN = SAVE_KEY;
/** El texto de una partida ya sellada, con su número: lo que deja escrito el juego nuevo. */
async function sellada(data: SaveData, guardados = 1): Promise<string> {
  const movil = android();
  const guardian = await SaveKeeper.open(movil2(movil), createWebStore(navegador()));
  for (let i = 0; i < guardados; i++) await guardian.write(data);
  return movil.datos[MAIN]!;
}
const movil2 = (movil: ReturnType<typeof android>): KeyValueStore => createCapacitorStore(movil);
const igual = (sesion: Session, data: SaveData): void => {
  expect(sesion.state).toEqual(data.state);
  expect(sesion.settings).toEqual(data.settings);
  expect(sesion.book).toEqual(data.book);
  expect(sesion.care).toEqual(data.care);
};
async function motivos(sesion: Session): Promise<SaveTrouble[]> {
  const vistos: SaveTrouble[] = [];
  (sesion as unknown as { keeper: SaveKeeper }).keeper.listen((motivo) => vistos.push(motivo));
  return vistos;
}

describe('abrir cuando no se puede leer', () => {
  it('un fallo pasajero no se nota: se vuelve a intentar', async () => {
    const movil = android({ [MAIN]: texto(rica) });
    let fallos = 2;
    const leer = movil.get;
    movil.get = async (o) => {
      if (fallos-- > 0) throw new Error('ahora no');
      return leer(o);
    };
    igual(await abrir(movil), rica);
  });

  it('con la copia se sigue donde se estaba; la principal no se toca y, al volver, gana lo último', async () => {
    const movil = android({ [MAIN]: texto(rica) });
    const sitio = navegador();
    await abrir(movil, sitio);
    const antes = movil.datos[MAIN];
    movil.falla.leer = true;
    const sesion = await abrir(movil, sitio);
    igual(sesion, rica);
    await sesion.earnCoins(6);
    expect(movil.datos[MAIN]).toBe(antes);
    movil.falla.leer = false;
    expect((await abrir(movil, sitio)).state.coins).toBe(1240);
  });

  it('sin copia se juega una partida suelta, con las estadísticas apagadas; la de verdad gana al volver, por mucho que se juegue', async () => {
    const movil = android({ [MAIN]: texto(rica) });
    const sitio = navegador();
    movil.falla.leer = true;
    const suelta = await abrir(movil, sitio);
    expect(suelta.state).toEqual(defaultSave().state);
    expect(suelta.settings.stats).toBe(false);
    for (let i = 0; i < 40; i++) await suelta.earnCoins(100);
    expect(movil.datos).toEqual({ [MAIN]: texto(rica) });
    movil.falla.leer = false;
    igual(await abrir(movil, sitio), rica);
    // Y lo de la suelta no se tira: queda aparte.
    expect(movil.datos[BACKUP_KEY]).toContain('"coins":4010');
  });

  it('la suelta pierde también contra una principal con sello y muchos menos guardados', async () => {
    const buena = await sellada(rica, 2);
    const movil = android({ [MAIN]: buena });
    const sitio = navegador();
    movil.falla.leer = true;
    const suelta = await abrir(movil, sitio);
    for (let i = 0; i < 40; i++) await suelta.earnCoins(100);
    movil.falla.leer = false;
    igual(await abrir(movil, sitio), rica);
  });

  it('una suelta sobre otra copia que ya continuaba la principal no la pisa, y al volver sigue lo jugado', async () => {
    // Primera partida tras actualizar: la principal (sin sello) no llega al disco y la copia sí. Luego no se deja leer.
    const [disco, sitio] = [android({ [MAIN]: texto(rica) }), navegador()];
    await (await abrir(android({ [MAIN]: texto(rica) }), sitio)).earnCoins(6);
    disco.falla.leer = true;
    await (await abrir(disco, sitio)).earnCoins(1);
    disco.falla.leer = false;
    expect((await abrir(disco, sitio)).state.coins).toBe(1241);
  });

  it('si el móvil no se deja leer nunca, la partida suelta también continúa de un día para otro', async () => {
    const movil = android();
    movil.falla.leer = true;
    const sitio = navegador();
    await (await abrir(movil, sitio)).earnCoins(90);
    const otroDia = await abrir(movil, sitio);
    expect(otroDia.state.coins).toBe(100);
    await otroDia.earnCoins(1);
    expect((await abrir(movil, sitio)).state.coins).toBe(101);
  });

  it('si nada se deja leer, se juega y no se escribe en ningún sitio', async () => {
    const [movil, sitio] = [android({ [MAIN]: texto(rica) }), navegador({ [COPY_KEY]: 'lo que hubiera' })];
    movil.falla.leer = sitio.falla.leer = true;
    const sesion = await abrir(movil, sitio);
    expect(await sesion.buy('extra-cabra')).toMatchObject({ ok: true });
    expect(movil.datos).toEqual({ [MAIN]: texto(rica) });
    expect(sitio.datos).toEqual({ [COPY_KEY]: 'lo que hubiera' });
  });

  it('si solo falla la copia, todo sigue en la principal y la copia no se pisa', async () => {
    const [movil, sitio] = [android({ [MAIN]: texto(rica) }), navegador({ [COPY_KEY]: 'lo que hubiera' })];
    sitio.falla.leer = true;
    await (await abrir(movil, sitio)).earnCoins(1);
    expect(sitio.datos[COPY_KEY]).toBe('lo que hubiera');
    expect((await abrir(movil, navegador())).state.coins).toBe(1235);
  });

  it('una partida de la 1.1 que no se deja leer no queda escondida para siempre', async () => {
    const movil = android({ [LEGACY_COINS_KEY]: '58' });
    const leer = movil.get;
    movil.get = async (o) => {
      if (o.key === LEGACY_COINS_KEY) throw new Error('ahora no');
      return leer(o);
    };
    const sitio = navegador();
    await (await abrir(movil, sitio)).earnCoins(1);
    expect(movil.datos[MAIN]).toBeUndefined();
    movil.get = leer;
    expect((await abrir(movil, sitio)).state.coins).toBe(58);
  });

  it('si Android no contesta, el juego arranca antes de 10 segundos y se puede jugar sin esperas', async () => {
    const movil = android({ [MAIN]: texto(rica) });
    movil.cuelga = true;
    let sesion: Session | null = null;
    void Session.load(createCapacitorStore(movil), new EventBus<GameEvents>(), createWebStore(navegador())).then((s) => (sesion = s));
    await vi.advanceTimersByTimeAsync(10_000);
    expect(sesion).not.toBeNull();
    let hecho = false;
    void sesion!.buy('extra-cabra').then(() => (hecho = true));
    await vi.advanceTimersByTimeAsync(400);
    expect(hecho).toBe(true);
    movil.cuelga = false;
    igual(await abrir(movil), rica);
  });
});

describe('partidas dañadas', () => {
  const con3 = (cambio: (d: Record<string, any>) => void, base: string): string => {
    const d = JSON.parse(base) as Record<string, any>;
    cambio(d);
    return JSON.stringify(d);
  };
  const DANOS: [string, (d: Record<string, any>) => void][] = [
    ['monedas ilegibles', (d) => (d.state.coins = 'x')], ['monedas cambiadas', (d) => (d.state.coins = 9234)], ['sin monedas', (d) => delete d.state.coins],
    ['pandas en texto', (d) => (d.state.counts.panda = '3')], ['sin pandas', (d) => delete d.state.counts.panda], ['sin animales', (d) => delete d.state.counts],
    ['Luna rota', (d) => (d.state.luna = 1)], ['sin clínica', (d) => delete d.state.clinic], ['sin nada conseguido', (d) => delete d.state],
    ['ajustes rotos', (d) => (d.settings = null)], ['estadísticas cambiadas', (d) => (d.settings.stats = true)], ['libro vacío', (d) => (d.book.seen = [])],
    ['malitos cambiados', (d) => (d.care.sick = [])], ['sello roto', (d) => (d.stamp = 'x')], ['sello sin suma', (d) => delete d.stamp.sum], ['número roto', (d) => (d.stamp.n = 'x')],
  ];

  it.each(DANOS)('%s en la principal: se abre la copia, igual que estaba', async (_nombre, dano) => {
    const buena = await sellada(rica, 5);
    const [movil, sitio] = [android({ [MAIN]: con3(dano, buena) }), navegador({ [COPY_KEY]: buena })];
    igual(await abrir(movil, sitio), rica);
    // Y la principal queda arreglada: aunque ahora se pierda la copia, está todo.
    igual(await abrir(movil), rica);
  });

  it.each(DANOS)('%s en la copia: no afecta a nada', async (_nombre, dano) => {
    const buena = await sellada(rica, 5);
    const [movil, sitio] = [android({ [MAIN]: buena }), navegador({ [COPY_KEY]: con3(dano, buena) })];
    igual(await abrir(movil, sitio), rica);
    igual(await abrir(android(), sitio), rica);
  });

  it('si Android pierde su fichero entero (lo da por vacío, sin avisar), se sigue con la copia', async () => {
    const sitio = navegador();
    await abrir(android({ [MAIN]: texto(rica) }), sitio);
    const movil = android();
    const sesion = await abrir(movil, sitio);
    igual(sesion, rica);
    expect(await motivos(sesion)).toEqual(['copia']);
    igual(await abrir(movil), rica);
  });

  it('dañada la última, con la copia de un guardado antes: la copia, entera', async () => {
    const [antes, ultima] = [await sellada(rica, 4), await sellada(con({ coins: 1235 }) as SaveData, 5)];
    const sesion = await abrir(android({ [MAIN]: con3((d) => (d.state.coins = 'x'), ultima) }), navegador({ [COPY_KEY]: antes }));
    igual(sesion, rica);
  });

  it('dañada en los ajustes y con la copia muy atrasada: no se vuelve atrás en lo conseguido', async () => {
    const [vieja, ultima] = [await sellada(defaultSave(), 1), await sellada(rica, 50)];
    const sesion = await abrir(android({ [MAIN]: con3((d) => (d.settings = 7), ultima) }), navegador({ [COPY_KEY]: vieja }));
    expect(sesion.state).toEqual(rica.state);
    expect(sesion.settings.stats).toBe(false);
  });

  it('ilegibles las monedas y con la copia atrasada: la copia entera, nunca monedas de un sitio y animales de otro', async () => {
    const vieja = con({ coins: 5000, counts: { ...rica.state.counts, panda: 0 } }) as SaveData;
    const sesion = await abrir(android({ [MAIN]: con3((d) => (d.state.coins = 'x'), await sellada(rica, 50)) }), navegador({ [COPY_KEY]: await sellada(vieja, 9) }));
    expect(sesion.state).toEqual(vieja.state);
  });

  it('dañadas las dos: se salva la que conserve lo conseguido', async () => {
    const buena = await sellada(rica, 5);
    const sesion = await abrir(android({ [MAIN]: con3((d) => (d.state.coins = 'x'), buena) }), navegador({ [COPY_KEY]: con3((d) => (d.settings = 1), buena) }));
    expect(sesion.state).toEqual(rica.state);
  });

  it('cortada por cualquier punto, con copia: no se pierde nada', async () => {
    const buena = await sellada(rica, 5);
    for (let i = 0; i < buena.length; i += 7) {
      const keeper = await SaveKeeper.open(createCapacitorStore(android({ [MAIN]: buena.slice(0, i) })), createWebStore(navegador({ [COPY_KEY]: buena })));
      expect(keeper.data, `corte en ${i}`).toEqual(rica);
    }
  });

  it('cortada en mitad de los animales y con la copia atrasada: la copia entera, no una mezcla', async () => {
    const vieja = con({ coins: 700, counts: { ...rica.state.counts, panda: 1 } }) as SaveData;
    const [ultima, atrasada] = [await sellada(rica, 50), await sellada(vieja, 9)];
    const corte = ultima.indexOf('"panda"') + 4;
    const sesion = await abrir(android({ [MAIN]: ultima.slice(0, corte) }), navegador({ [COPY_KEY]: atrasada }));
    expect(sesion.state).toEqual(vieja.state);
  });

  it('cortada por cualquier punto, sin copia (la de la 2.13.0): lo que se salva es verdad y nunca se regala', async () => {
    const entera = texto(rica);
    const estadoAcaba = entera.indexOf(',"settings"');
    for (let i = 1; i < entera.length; i++) {
      const { data } = await SaveKeeper.open(createCapacitorStore(android({ [MAIN]: entera.slice(0, i) })), createWebStore(navegador()));
      if (i > estadoAcaba + 14) expect(data.state, `corte en ${i}`).toEqual(rica.state);
      expect([0, defaultSave().state.coins, 1234], `corte en ${i}`).toContain(data.state.coins);
      for (const [id, n] of Object.entries(data.state.counts)) expect(n, `corte en ${i}: ${id}`).toBeLessThanOrEqual(rica.state.counts[id as 'panda']);
      if (!entera.slice(0, i).includes('"settings":{')) expect(data.settings.stats, `corte en ${i}`).toBe(false);
    }
  });

  it('lo dañado se guarda aparte tal cual; otra partida mala no pisa la primera, y la misma no ocupa dos sitios', async () => {
    const primera = texto(con({ coins: 'x' }));
    const movil = android({ [MAIN]: primera });
    await abrir(movil);
    expect(movil.datos[BACKUP_KEY]).toBe(primera);
    for (const otra of ['{roto', primera, '{más roto']) {
      movil.datos[MAIN] = otra;
      await abrir(movil);
      expect(movil.datos[BACKUP_KEY_2]).toBe(otra === primera ? '{roto' : otra);
    }
    expect(movil.datos[BACKUP_KEY]).toBe(primera);
    expect(movil.datos[BACKUP_KEY_2]).toBe('{más roto');
  });

  it('si no queda nada más, se recupera la que se guardó aparte (también la que apartó la 2.13.0)', async () => {
    const apartada = texto(con({ coins: '1234' }));
    igual(await abrir(android({ [MAIN]: '{roto', [BACKUP_KEY]: apartada })), rica);
    igual(await abrir(android({ [BACKUP_KEY]: '{roto', [BACKUP_KEY_2]: apartada })), rica);
  });

  it('pero no sustituye sola a una partida que está bien', async () => {
    const nueva = { ...defaultSave(), state: { ...defaultSave().state, coins: 33 } };
    expect((await abrir(android({ [MAIN]: texto(nueva), [BACKUP_KEY]: texto(rica) }))).state.coins).toBe(33);
  });

  it('si lo dañado no se puede guardar aparte, tampoco se escribe encima', async () => {
    const danada = texto(con({ coins: 'x' }));
    const movil = android({ [MAIN]: danada });
    const sitio = navegador();
    movil.falla.escribir = true;
    const sesion = await abrir(movil, sitio);
    movil.falla.escribir = false;
    await sesion.earnCoins(3);
    expect(movil.datos[MAIN]).toBe(danada);
    const luego = await abrir(movil, sitio);
    expect(luego.state).toEqual({ ...rica.state, coins: 3 });
    expect(movil.datos[MAIN]).toContain('"coins":3');
    expect(movil.datos[BACKUP_KEY]).toBe(danada);
  });

  it('las estadísticas apagadas siguen apagadas en todos estos casos', async () => {
    const buena = await sellada(rica, 3);
    for (const main of ['{roto', texto(con({ coins: 'x' })), texto({ ...rica, settings: 5 }), texto({ ...rica, settings: { ...rica.settings, stats: 'no' } })]) {
      expect((await abrir(android({ [MAIN]: main }))).settings.stats, main).toBe(false);
      expect((await abrir(android({ [MAIN]: main }), navegador({ [COPY_KEY]: buena }))).settings.stats, main).toBe(false);
    }
  });
});

describe('guardar', () => {
  it('con el disco lleno un rato, se reintenta solo y acaba en los dos sitios', async () => {
    const [movil, sitio] = [android({ [MAIN]: texto(rica) }), navegador()];
    const sesion = await abrir(movil, sitio);
    movil.falla.escribir = sitio.falla.escribir = true;
    for (let i = 0; i < 5; i++) await sesion.earnCoins(10);
    expect(await motivos(sesion)).toEqual(['sin-guardar']);
    await vi.advanceTimersByTimeAsync(300_000);
    movil.falla.escribir = sitio.falla.escribir = false;
    await vi.advanceTimersByTimeAsync(30_000);
    expect((await abrir(movil)).state.coins).toBe(1284);
    expect((await abrir(android(), sitio)).state.coins).toBe(1284);
    // Ya guardado, deja de reintentar.
    expect(vi.getTimerCount()).toBe(0);
  });

  it('si solo falla la principal, lo jugado está en la copia y se recupera al abrir', async () => {
    const [movil, sitio] = [android({ [MAIN]: texto(rica) }), navegador()];
    const sesion = await abrir(movil, sitio);
    movil.falla.escribir = true;
    await sesion.earnCoins(6);
    expect((await abrir(movil, sitio)).state.coins).toBe(1240);
  });

  it('si Android dice que sí y no llega al disco (`apply()`), también: incluso en la primera partida tras actualizar', async () => {
    const [movil, sitio] = [android({ [MAIN]: texto(rica) }), navegador()];
    await (await abrir(movil, sitio)).earnCoins(6);
    const disco = android({ [MAIN]: texto(rica) });
    const segunda = await abrir(disco, sitio);
    expect(segunda.state.coins).toBe(1240);
    // Y otra vez seguida, sin que la principal llegue nunca a escribirse.
    await segunda.earnCoins(1);
    expect((await abrir(android({ [MAIN]: texto(rica) }), sitio)).state.coins).toBe(1241);
  });

  it('nunca hay dos escrituras a la vez y la última que se pide es la que queda', async () => {
    const orden: number[] = [];
    let dentro = 0;
    const lento: KeyValueStore & { datos: Record<string, string> } = {
      datos: {},
      get: async (k) => lento.datos[k] ?? null,
      set: async (k, v) => {
        expect(++dentro).toBe(1);
        await new Promise((r) => setTimeout(r, orden.length % 2 === 0 ? 900 : 50));
        dentro--;
        lento.datos[k] = v;
        if (k === MAIN) orden.push((JSON.parse(v) as SaveData).state.coins);
      },
    };
    const keeper = await SaveKeeper.open(lento);
    let ultima: Promise<void> = Promise.resolve();
    for (let coins = 1; coins <= 30; coins++) {
      ultima = keeper.write(con({ coins }) as SaveData);
      await vi.advanceTimersByTimeAsync(70);
    }
    await vi.advanceTimersByTimeAsync(5000);
    await ultima;
    expect(orden).toEqual([...orden].sort((a, b) => a - b));
    expect(orden.at(-1)).toBe(30);
  });

  it('con un disco lento el juego espera 0,4 segundos como mucho, y 2 al salir', async () => {
    const movil = android({ [MAIN]: texto(rica) });
    const sesion = await abrir(movil);
    movil.cuelga = true;
    const [compra, salida] = [vi.fn(), vi.fn()];
    void sesion.buy('extra-cabra').then(compra);
    void sesion.save().then(salida);
    await vi.advanceTimersByTimeAsync(400);
    expect(compra).toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1600);
    expect(salida).toHaveBeenCalled();
  });

  it('cerrado en cualquier punto de cualquier guardado, al abrir está lo último o lo de justo antes, nunca una mezcla', async () => {
    const [movil, sitio] = [android({ [MAIN]: texto({ ...rica, care: { dirty: ['morrito'], sick: ['kali'], muddy: ['cerdos'] } }) }), navegador()];
    const fotos: { datos: Record<string, string>; otro: Record<string, string>; minimo: number }[] = [];
    const historia: SaveData['state'][] = [];
    const sesion = await abrir(movil, sitio);
    historia.push(sesion.state);
    const foto = (): void => void fotos.push({ datos: { ...movil.datos }, otro: { ...sitio.datos }, minimo: historia.length - 1 });
    const [pon, ponOtro] = [movil.set, sitio.setItem];
    // Antes y después de cada escritura.
    movil.set = async (o) => {
      foto();
      await pon(o);
      foto();
      return undefined;
    };
    sitio.setItem = (k, v) => (foto(), ponOtro(k, v), foto());
    const pasos: (() => Promise<unknown>)[] = [
      () => sesion.earnCoins(400), () => sesion.buy('extra-cabra'), () => sesion.buy('pantera'), () => sesion.feed('gordi', 'zanahoria'), () => sesion.readPages(['nube']),
      () => sesion.buy('extra-pantera'), () => sesion.countShopVisit(), () => sesion.updateSettings({ language: 'ar' }),
    ];
    for (const paso of pasos) {
      const antes = sesion.state;
      await paso();
      if (sesion.state !== antes) historia.push(sesion.state);
    }
    expect(fotos.length).toBeGreaterThanOrEqual(pasos.length * 4);
    for (const f of fotos) {
      const { state } = await abrir(android(f.datos), navegador(f.otro));
      expect(historia.slice(f.minimo, f.minimo + 2)).toContainEqual(state);
    }
  });

  it('una partida estropeada en memoria no se escribe en ningún sitio', async () => {
    const [movil, sitio] = [android({ [MAIN]: texto(rica) }), navegador()];
    const sesion = await abrir(movil, sitio);
    const buenas = { ...movil.datos, ...sitio.datos };
    const dentro = sesion as unknown as { data: Record<string, any> };
    const { panda: _sin, ...sinPanda } = rica.state.counts;
    for (const state of [{ coins: Number.NaN }, { coins: -1 }, { coins: '1234' }, { counts: { ...rica.state.counts, panda: '3' } }, { counts: sinPanda }, { counts: { ...rica.state.counts, panda: 9 } }, { clinic: 1 }, { luna: undefined }]) {
      dentro.data = { ...rica, state: { ...rica.state, ...state } };
      expect(await sesion.saveIfValid(), texto(state)).toBe(false);
      await sesion.save();
      await sesion.countShopVisit();
      expect({ ...movil.datos, ...sitio.datos }).toEqual(buenas);
    }
    expect(await motivos(sesion)).toEqual(['sin-guardar']);
  });

  it('jugando al azar con fallos al azar: nunca se abre menos de lo último que se guardó en los dos sitios', async () => {
    let semilla = 11;
    const azar = (): number => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
    const [movil, sitio] = [android(), navegador()];
    let sesion = await abrir(movil, sitio);
    let seguro = 0;
    for (let i = 0; i < 400; i++) {
      movil.falla.escribir = azar() < 0.3;
      sitio.falla.escribir = azar() < 0.3;
      await sesion.earnCoins(1 + Math.floor(azar() * 5));
      if (!movil.falla.escribir || !sitio.falla.escribir) seguro = sesion.state.coins;
      if (azar() < 0.1) {
        movil.falla.leer = azar() < 0.3;
        sesion = await abrir(movil, sitio);
        if (!movil.falla.leer) expect(sesion.state.coins).toBeGreaterThanOrEqual(seguro);
        if (movil.falla.leer) {
          movil.falla.leer = false;
          sesion = await abrir(movil, sitio);
        }
        seguro = sesion.state.coins;
      }
    }
  });
});

describe('versiones', () => {
  it('la principal sigue siendo una partida de la versión 2 con todo en su sitio: solo lleva de más el sello', async () => {
    const { stamp, ...resto } = JSON.parse(await sellada(rica)) as Record<string, unknown>;
    expect(resto).toEqual(JSON.parse(texto(rica)));
    expect(stamp).toEqual({ n: 1, sum: expect.any(String) as string });
  });

  it('si se vuelve a la 2.13.0 y se juega, al actualizar otra vez manda lo jugado allí', async () => {
    const [movil, sitio] = [android({ [MAIN]: texto(rica) }), navegador()];
    await (await abrir(movil, sitio)).earnCoins(6);
    // La 2.13.0 guarda sin sello y no sabe nada de la copia.
    movil.datos[MAIN] = texto(con({ coins: 40, counts: { ...rica.state.counts, cabra: 5 } }));
    const sesion = await abrir(movil, sitio);
    expect(sesion.state).toEqual({ ...rica.state, coins: 40, counts: { ...rica.state.counts, cabra: 5 } });
    expect(movil.datos[BACKUP_KEY]).toBeUndefined();
  });

  it('una partida de una versión futura se abre con lo que se entiende y se guarda aparte tal cual', async () => {
    const futura = texto({ ...rica, version: 3, state: { ...rica.state, counts: { ...rica.state.counts, dragones: 2 } }, naves: 4 });
    const movil = android({ [MAIN]: futura });
    igual(await abrir(movil), rica);
    expect(movil.datos[BACKUP_KEY]).toBe(futura);
  });

  it('un niño nuevo no lleva sello ni copia hasta que consigue algo, y no es ningún fallo', async () => {
    const [movil, sitio] = [android(), navegador()];
    const sesion = await abrir(movil, sitio);
    expect({ ...movil.datos, ...sitio.datos }).toEqual({});
    expect(sesion.settings.stats).toBe(true);
    expect(await motivos(sesion)).toEqual([]);
    await sesion.earnCoins(1);
    expect([movil.datos[MAIN], sitio.datos[COPY_KEY]]).toEqual([expect.any(String), movil.datos[MAIN]]);
  });

  it('con una partida que ya está bien, abrir hace la copia enseguida', async () => {
    const [movil, sitio] = [android({ [MAIN]: texto(rica) }), navegador()];
    await abrir(movil, sitio);
    igual(await abrir(android(), sitio), rica);
  });
});

describe('lo que se cuenta a las estadísticas', () => {
  it.each<[string, () => Promise<Session>, SaveTrouble[]]>([
    ['todo bien', () => abrir(android({ [MAIN]: texto(rica) })), []],
    ['salvada', () => abrir(android({ [MAIN]: texto(con({ coins: 'x' })) })), ['arreglada']],
    ['nada que salvar', () => abrir(android({ [MAIN]: '{roto' })), ['perdida']],
    ['sin poder leer', () => {
      const movil = android();
      movil.falla.leer = true;
      return abrir(movil);
    }, ['sin-leer']],
  ])('%s', async (_caso, abre, esperado) => {
    expect(await motivos(await abre())).toEqual(esperado);
  });

  it('salen por el bus, una vez cada uno, también lo que pase después', async () => {
    const eventos = new EventBus<GameEvents>();
    const vistos: string[] = [];
    eventos.on('save-trouble', ({ kind }) => vistos.push(kind));
    const movil = android({ [MAIN]: texto(con({ coins: 'x' })) });
    const sesion = await Session.load(createCapacitorStore(movil), eventos, createWebStore(navegador()));
    sesion.reportSaveTroubles();
    expect(vistos).toEqual(['arreglada']);
    movil.falla.escribir = true;
    await sesion.earnCoins(1);
    await sesion.earnCoins(1);
    expect(vistos).toEqual(['arreglada', 'sin-guardar']);
  });
});

/** Revisión del 2026-12-29: dos partidas que han seguido cada una por su lado se juntan; nada más. */
describe('dos partidas que se separaron', () => {
  const { cabra, panda } = rica.state.counts;
  /** La copia se quedó atrás: ni Luna, ni pandas, ni la última cabra. */
  const atrasada: SaveData = {
    ...rica,
    state: { ...rica.state, coins: 900, counts: { ...rica.state.counts, cabra: cabra - 1, panda: 0 }, luna: false },
    settings: { ...rica.settings, stats: true },
    book: { seen: ['gordi', 'nube'], hinted: false, page: 'nube', opened: true },
    tutorial: { offered: true, cleanOffered: false, clinicOffered: false, rideOffered: true },
    shop: { visits: 3 },
    clinic: { visits: 9 },
    care: { dirty: [], sick: [], muddy: [] },
    horses: { saddleHinted: true },
    plan: { opened: true },
  };
  const sello = (raw: string | undefined): Record<string, unknown> => (JSON.parse(raw!) as { stamp: Record<string, unknown> }).stamp;
  /** Abre sin poder leer la principal, juega y la devuelve legible. */
  async function sinPrincipal(movil: ReturnType<typeof android>, sitio: ReturnType<typeof navegador>, jugar: (s: Session) => Promise<unknown>): Promise<Session> {
    movil.falla.leer = true;
    const sesion = await abrir(movil, sitio);
    await jugar(sesion);
    movil.falla.leer = false;
    return sesion;
  }
  const separadas = async () => [android({ [MAIN]: await sellada(rica, 20) }), navegador({ [COPY_KEY]: await sellada(atrasada, 10) })] as const;

  it.each([1, 3, 12])('principal 20 y copia 10, sin leer la principal y con %i guardados: al volver está lo de las dos', async (guardados) => {
    const [movil, sitio] = await separadas();
    const antes = movil.datos[MAIN];
    // Abrir ya guarda una vez.
    const jugada = await sinPrincipal(movil, sitio, async (s) => {
      for (let i = 1; i < guardados; i++) await (i === 1 ? s.buy('pantera') : s.earnCoins(100));
    });
    expect(sello(sitio.datos[COPY_KEY]).n).toBe(10 + guardados);
    expect(movil.datos[MAIN]).toBe(antes);
    const sesion = await abrir(movil, sitio);
    expect(sesion.state.coins).toBe(Math.max(1234, jugada.state.coins));
    expect(sesion.state.counts).toEqual({ ...rica.state.counts, pantera: guardados > 1 ? 1 : 0 });
    expect(sesion.state).toMatchObject({ luna: true, clinic: true, shopUnlocked: true });
  });

  it.each([1, 12])('se juntan todos los avances y ajustes, campo a campo (%i guardados)', async (guardados) => {
    const [movil, sitio] = await separadas();
    await sinPrincipal(movil, sitio, async (s) => {
      for (let i = 1; i < guardados; i++) await s.earnCoins(1);
    });
    const { data } = await SaveKeeper.open(movil2(movil), createWebStore(sitio));
    expect([...data.book.seen].sort()).toEqual(['gordi', 'mochi', 'nube']);
    expect(data.book).toMatchObject({ hinted: true, opened: true });
    expect(data.tutorial).toEqual({ offered: true, cleanOffered: true, clinicOffered: true, rideOffered: true });
    expect([data.shop, data.clinic, data.horses, data.plan]).toEqual([{ visits: 7 }, { visits: 9 }, { saddleHinted: true }, { opened: true }]);
    expect(data.settings.stats).toBe(false);
    // Lo que solo vale para ahora mismo es de la más nueva: no se mezclan malitos de dos momentos.
    expect(data.care).toEqual(guardados === 1 ? rica.care : atrasada.care);
    expect(data.book.page).toBe(guardados === 1 ? 'mochi' : 'nube');
  });

  it('el último recinto comprado no se pierde si solo lo sabe una', async () => {
    const [movil, sitio] = [android({ [MAIN]: await sellada(rica, 20) }), navegador({ [COPY_KEY]: await sellada(con({ lastPen: 'cabra' }) as SaveData, 10) })];
    await sinPrincipal(movil, sitio, async () => undefined);
    expect((await abrir(movil, sitio)).state.lastPen).toBe('cabra');
  });

  it('juntar otra vez no cambia nada, y con los dos sitios iguales ya no queda señal', async () => {
    const [movil, sitio] = await separadas();
    await sinPrincipal(movil, sitio, (s) => s.earnCoins(5));
    expect(sello(sitio.datos[COPY_KEY])).toHaveProperty('fork', 10);
    const primera = await SaveKeeper.open(movil2(movil), createWebStore(sitio));
    await vi.advanceTimersByTimeAsync(1000);
    expect(movil.datos[MAIN]).toBe(sitio.datos[COPY_KEY]);
    expect(sello(movil.datos[MAIN])).not.toHaveProperty('fork');
    const segunda = await SaveKeeper.open(movil2(movil), createWebStore(sitio));
    await vi.advanceTimersByTimeAsync(1000);
    expect(segunda.data).toEqual(primera.data);
    expect(Object.keys(sello(movil.datos[MAIN])).sort()).toEqual(['n', 'sum']);
  });

  it.each(['la principal', 'la copia'])('ya juntadas, si %s no llega al disco no se juntan otra vez: lo gastado después sigue gastado', async (cual) => {
    const [movil, sitio] = await separadas();
    await sinPrincipal(movil, sitio, (s) => s.earnCoins(330));
    const [viejaMain, viejaCopia] = [movil.datos[MAIN]!, sitio.datos[COPY_KEY]!];
    const noLlega = (): void => {
      if (cual === 'la principal') movil.datos[MAIN] = viejaMain;
      else sitio.datos[COPY_KEY] = viejaCopia;
    };
    let sesion = await abrir(movil, sitio);
    expect(await sesion.buy('pantera')).toMatchObject({ ok: true });
    const quedan = sesion.state;
    // Menos de lo que tenía cualquiera de las dos: si se juntaran otra vez, se notaría.
    expect(quedan.coins).toBeLessThan(1230);
    for (let vez = 0; vez < 3; vez++) {
      noLlega();
      sesion = await abrir(movil, sitio);
      expect(sesion.state, `vez ${vez}`).toEqual(quedan);
    }
    // Tampoco si entre medias el otro sitio no se deja leer.
    noLlega();
    const falla = cual === 'la principal' ? movil.falla : sitio.falla;
    falla.leer = true;
    await abrir(movil, sitio);
    falla.leer = false;
    expect((await abrir(movil, sitio)).state).toEqual(quedan);
  });

  it.each(['la principal', 'la copia'])('control: con las dos al día y %s sin leer, lo que se gasta sigue gastado', async (cual) => {
    const buena = await sellada(rica, 20);
    const [movil, sitio] = [android({ [MAIN]: buena }), navegador({ [COPY_KEY]: buena })];
    const falla = cual === 'la principal' ? movil.falla : sitio.falla;
    falla.leer = true;
    const sesion = await abrir(movil, sitio);
    expect(await sesion.buy('pantera')).toMatchObject({ ok: true });
    falla.leer = false;
    for (let vez = 0; vez < 2; vez++) expect((await abrir(movil, sitio)).state).toEqual(sesion.state);
    expect(movil.datos[MAIN]).toBe(sitio.datos[COPY_KEY]);
  });

  it('control: seguida la copia al día, si luego no llega al disco lo de después, tampoco se devuelve nada', async () => {
    const buena = await sellada(rica, 20);
    const [movil, sitio] = [android({ [MAIN]: buena }), navegador({ [COPY_KEY]: buena })];
    await sinPrincipal(movil, sitio, (s) => s.earnCoins(100));
    const separada = sitio.datos[COPY_KEY]!;
    const sesion = await abrir(movil, sitio);
    expect(await sesion.buy('pantera')).toMatchObject({ ok: true });
    sitio.datos[COPY_KEY] = separada;
    expect((await abrir(movil, sitio)).state).toEqual(sesion.state);
  });

  it('control: sin haberse separado, gana la más nueva entera aunque la vieja tenga más monedas', async () => {
    const gastada = con({ coins: 3 }) as SaveData;
    const [movil, sitio] = [android({ [MAIN]: await sellada(gastada, 20) }), navegador({ [COPY_KEY]: await sellada(atrasada, 10) })];
    const { data } = await SaveKeeper.open(movil2(movil), createWebStore(sitio));
    expect(data).toEqual(gastada);
  });

  it('varias veces seguidas sin leer la principal: cuenta desde la primera', async () => {
    const [movil, sitio] = [android({ [MAIN]: await sellada(rica, 12) }), navegador({ [COPY_KEY]: await sellada(atrasada, 10) })];
    for (let vez = 0; vez < 3; vez++) await sinPrincipal(movil, sitio, async (s) => [await s.earnCoins(1), await s.earnCoins(1)]);
    expect((await abrir(movil, sitio)).state).toEqual(rica.state);
  });

  it('seguida desde lo que se guardó aparte, sin poder leer la copia: al volver, las dos', async () => {
    const copia = con({ coins: 10, counts: { ...rica.state.counts, panda: 0, pantera: 1 } }) as SaveData;
    const [movil, sitio] = [android({ [BACKUP_KEY]: await sellada(rica, 5) }), navegador({ [COPY_KEY]: await sellada(copia, 3) })];
    sitio.falla.leer = true;
    await abrir(movil, sitio);
    sitio.falla.leer = false;
    expect((await abrir(movil, sitio)).state).toEqual({ ...rica.state, counts: { ...rica.state.counts, pantera: 1 } });
  });

  it('si en la que vuelve no se leen las monedas, no se junta: la otra entera', async () => {
    const [movil, sitio] = await separadas();
    const jugada = await sinPrincipal(movil, sitio, (s) => s.earnCoins(5));
    movil.datos[MAIN] = movil.datos[MAIN]!.replace('"coins":1234', '"coins":"x"');
    expect((await abrir(movil, sitio)).state).toEqual(jugada.state);
  });

  it('al revés: sin leer una copia que iba por delante, también se juntan', async () => {
    const [movil, sitio] = [android({ [MAIN]: await sellada(atrasada, 10) }), navegador({ [COPY_KEY]: await sellada(rica, 20) })];
    sitio.falla.leer = true;
    await (await abrir(movil, sitio)).buy('pantera');
    sitio.falla.leer = false;
    expect((await abrir(movil, sitio)).state).toMatchObject({ coins: 1234, luna: true, counts: { cabra, panda, pantera: 1 } });
  });

  it('lo jugado en la 2.13.0 en una principal que no se deja leer, y lo seguido en la copia: las dos', async () => {
    const [movil, sitio] = [android({ [MAIN]: texto(rica) }), navegador({ [COPY_KEY]: await sellada(atrasada, 10) })];
    await sinPrincipal(movil, sitio, (s) => s.buy('pantera'));
    expect((await abrir(movil, sitio)).state).toMatchObject({ coins: 1234, luna: true, counts: { cabra, panda, pantera: 1 } });
  });

  it('una principal de la 2.13.0 que se sigue sin leer una copia con más número: las dos', async () => {
    const [movil, sitio] = [android({ [MAIN]: texto(rica) }), navegador({ [COPY_KEY]: await sellada(atrasada, 50) })];
    sitio.falla.leer = true;
    await (await abrir(movil, sitio)).earnCoins(6);
    sitio.falla.leer = false;
    expect((await abrir(movil, sitio)).state).toMatchObject({ coins: 1240, luna: true, counts: { cabra, panda } });
  });

  it.each([3, 11, 29, 71])('al azar, sin leer o sin escribir cualquiera de los dos (semilla %i): ningún animal se pierde y nada gastado vuelve', async (semilla) => {
    const azar = (): number => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
    const buena = await sellada(con({ coins: 90_000, luna: false, clinic: false }) as SaveData, 20);
    const [movil, sitio] = [android({ [MAIN]: buena }), navegador({ [COPY_KEY]: buena })];
    const guardado = (raw: string): SaveData['state'] => (JSON.parse(raw) as SaveData).state;
    const logrado: Record<string, number> = {};
    let juntadas = 0;
    /** Cómo quedó la sesión de antes, si leyó los dos sitios y guardó en alguno. */
    let seguida: SaveData['state'] | null = null;
    for (let vez = 0; vez < 150; vez++) {
      vi.clearAllTimers(); // La sesión de antes se cerró: ya no reintenta nada.
      const sinLeer = azar();
      movil.falla.leer = sinLeer < 0.25;
      sitio.falla.leer = sinLeer > 0.75;
      const sinEscribir = azar();
      movil.falla.escribir = sinEscribir < 0.3;
      sitio.falla.escribir = sinEscribir > 0.7;
      const leidas = !movil.falla.leer && !sitio.falla.leer;
      const antes = [movil.datos[MAIN]!, sitio.datos[COPY_KEY]!].map(guardado);
      const sesion = await abrir(movil, sitio);
      if (leidas) {
        for (const [id, cuantos] of Object.entries(logrado)) expect(sesion.state.counts[id as 'cabra'], `${id}, vez ${vez}`).toBeGreaterThanOrEqual(cuantos);
        expect(sesion.state.luna, `Luna, vez ${vez}`).toBe(antes.some((state) => state.luna));
        if (seguida) expect(sesion.state, `vez ${vez}`).toEqual(seguida);
        else if (sesion.state.coins > Math.min(...antes.map((state) => state.coins))) juntadas++;
      }
      for (let i = 0; i < azar() * 4; i++) {
        if (azar() < 0.15) await sesion.buy('luna');
        else await sesion.buy(PEN_IDS[Math.floor(azar() * PEN_IDS.length)]!);
        if (azar() < 0.5) await sesion.earnCoins(1);
      }
      seguida = leidas ? sesion.state : null;
      for (const raw of [movil.datos[MAIN]!, sitio.datos[COPY_KEY]!]) {
        for (const [id, cuantos] of Object.entries(guardado(raw).counts)) logrado[id] = Math.max(logrado[id] ?? 0, cuantos);
      }
    }
    expect(juntadas).toBeGreaterThan(0);
  });

  describe('la principal con la suma mal', () => {
    const cambia = (raw: string, coins: number): string => raw.replace('"coins":1234', `"coins":${coins}`);

    it('monedas cambiadas por otro número y copia intacta atrasada: no se baja de lo que tenía la copia, tampoco al abrir dos veces', async () => {
      const copia = con({ coins: 1250, counts: { ...rica.state.counts, panda: 1 } }) as SaveData;
      const danada = cambia(await sellada(rica, 20), 50);
      const [movil, sitio] = [android({ [MAIN]: danada }), navegador({ [COPY_KEY]: await sellada(copia, 18) })];
      for (let vez = 0; vez < 2; vez++) {
        expect((await abrir(movil, sitio)).state, `vez ${vez}`).toEqual({ ...rica.state, coins: 1250 });
      }
      expect((await abrir(android(), sitio)).state.coins).toBe(1250);
      expect(movil.datos[BACKUP_KEY]).toBe(danada);
    });

    it('después de juntarlas, lo que se gasta sigue gastado', async () => {
      const [movil, sitio] = [android({ [MAIN]: cambia(await sellada(rica, 20), 50) }), navegador({ [COPY_KEY]: await sellada(con({ coins: 1250 }) as SaveData, 18) })];
      const sesion = await abrir(movil, sitio);
      expect(await sesion.buy('pantera')).toMatchObject({ ok: true });
      expect((await abrir(movil, sitio)).state).toEqual(sesion.state);
    });

    it('cortada en los ajustes: el idioma y los interruptores, de la que está entera', async () => {
      const entera = await sellada({ ...rica, settings: { ...rica.settings, stats: true } }, 20);
      const movil = android({ [MAIN]: entera.slice(0, entera.indexOf('"stats"')) });
      const { data } = await SaveKeeper.open(movil2(movil), createWebStore(navegador({ [COPY_KEY]: await sellada(rica, 10) })));
      expect(data.settings).toEqual(rica.settings);
      expect(data.state).toEqual(rica.state);
    });

    it('con una suelta no se junta nunca', async () => {
      const [movil, sitio] = [android({ [MAIN]: cambia(await sellada(rica, 20), 50) }), navegador()];
      movil.falla.leer = true;
      await (await abrir(movil, sitio)).earnCoins(500);
      movil.falla.leer = false;
      expect(sello(sitio.datos[COPY_KEY])).toHaveProperty('loose', true);
      expect((await abrir(movil, sitio)).state).toEqual({ ...rica.state, coins: 50 });
    });

    it('una de la 2.13.0 con los ajustes rotos se abre como siempre: sin sello no hay suma que falle', async () => {
      const [movil, sitio] = [android({ [MAIN]: texto({ ...con({ coins: 3 }), settings: 5 }) }), navegador({ [COPY_KEY]: await sellada(rica, 18) })];
      expect((await abrir(movil, sitio)).state.coins).toBe(3);
    });
  });

  it.each(['con sello', 'sin sello, de la 2.13.0'])('cortada por cualquier punto y sin copia (%s): las estadísticas apagadas siguen apagadas', async (cual) => {
    const entera = cual === 'con sello' ? await sellada(rica, 5) : texto(rica);
    for (let i = 0; i < entera.length; i++) {
      const { data } = await SaveKeeper.open(createCapacitorStore(android({ [MAIN]: entera.slice(0, i) })), createWebStore(navegador()));
      // Sin nada escrito es un niño nuevo o un fichero vacío: no hay de dónde saberlo, pero algo había.
      expect(data.settings.stats, `corte en ${i}`).toBe(false);
    }
  });

  it('una partida entera de antes de las estadísticas sigue como siempre: encendidas', async () => {
    const { stats: _sin, ...ajustes } = rica.settings;
    expect((await abrir(android({ [MAIN]: texto({ ...rica, settings: ajustes }) }))).settings.stats).toBe(true);
  });
});
