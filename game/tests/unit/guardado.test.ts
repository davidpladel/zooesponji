import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BACKUP_KEY, BACKUP_KEY_2, defaultSave, LEGACY_COINS_KEY, SAVE_KEY, type KeyValueStore, type SaveData } from '../../src/core/save';
import { initialCounts } from '../../src/core/economy';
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
