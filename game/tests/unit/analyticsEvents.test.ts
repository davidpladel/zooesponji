// game/tests/unit/analyticsEvents.test.ts
import { describe, expect, it } from 'vitest';
import { initialState, type GameState } from '../../src/core/economy';
import { REACH_KEY } from '../../src/core/reach';
import { defaultBook, defaultSettings, type KeyValueStore } from '../../src/core/save';
import { GameTracker, knownSteps } from '../../src/systems/analyticsEvents';
import { EventBus, type GameEvents } from '../../src/systems/events';
import { createMemoryStore } from '../../src/systems/storage';
import { residentsIn } from '../../src/data/pens';

function setup(opts: { state?: GameState; store?: KeyValueStore; active?: boolean; throwing?: boolean } = {}) {
  const events = new EventBus<GameEvents>();
  const store = opts.store ?? createMemoryStore();
  const clock = { time: new Date(2026, 9, 7, 10, 0, 0).getTime() };
  const sent: string[] = [];
  const values = new Map<string, number | undefined>();
  const sink = {
    active: opts.active ?? true,
    event(category: string, action: string, name?: string, value?: number): void {
      if (opts.throwing) throw new Error('colaborador roto');
      const key = [category, action, ...(name === undefined ? [] : [name])].join(' | ');
      sent.push(key);
      values.set(key, value);
    },
  };
  const state = opts.state ?? initialState();
  const tracker = new GameTracker({
    sink,
    events,
    store,
    now: () => new Date(clock.time),
    state: () => state,
    settings: defaultSettings,
    book: defaultBook,
  });
  const fed = (residentId: string, foodId: GameEvents['animal-fed']['foodId'], reaction: GameEvents['animal-fed']['reaction'], coins: number) =>
    events.emit('animal-fed', { penId: 'cabra', residentId, foodId, reaction, coins });
  return { tracker, events, store, clock, sent, values, fed, sink };
}

describe('GameTracker: comer', () => {
  it('una ventana con comidas cuenta cada comida, el total y el tiempo', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('animal-tapped', { residentId: 'gordi' });
    t.events.emit('feed-opened', { residentId: 'gordi' });
    t.fed('gordi', 'zanahoria', 'come', 1);
    t.fed('gordi', 'carne', 'rechaza', 0);
    t.events.emit('food-missed', { residentId: 'gordi', foodId: 'lechuga' });
    t.clock.time += 12_000;
    t.events.emit('feed-closed', { residentId: 'gordi' });

    expect(t.sent).toEqual(expect.arrayContaining([
      'comer | toca-animal | cabra/gordi',
      'comer | ventana | cabra/gordi',
      'comer | come | cabra/gordi/zanahoria',
      'comer | rechaza | cabra/gordi/carne',
      'comer | fuera | cabra/gordi/lechuga',
      'comer | ventana-fin | cabra/gordi',
      'comer | ventana-tiempo | cabra/gordi',
    ]));
    expect(t.values.get('comer | come | cabra/gordi/zanahoria')).toBe(1);
    expect(t.values.get('comer | rechaza | cabra/gordi/carne')).toBeUndefined();
    expect(t.values.get('comer | ventana-fin | cabra/gordi')).toBe(2);
    expect(t.values.get('comer | ventana-tiempo | cabra/gordi')).toBe(12);
    expect(t.sent).not.toContain('comer | ventana-vacia | cabra/gordi');
  });

  it('cerrar sin dar nada es una ventana vacía', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('feed-opened', { residentId: 'bills' });
    t.events.emit('feed-closed', { residentId: 'bills' });
    expect(t.sent).toContain('comer | ventana-vacia | leon/bills');
    expect(t.values.get('comer | ventana-fin | leon/bills')).toBe(0);
  });

  it('la reacción especial se descubre una vez por especie y comida', async () => {
    const t = setup();
    await t.tracker.start();
    t.fed('gordi', 'conejo', 'especial', 2);
    t.fed('gordi', 'conejo', 'especial', 2);
    expect(t.sent.filter((k) => k === 'alcance | vida-especial | cabra/conejo')).toHaveLength(1);
  });
});

describe('GameTracker: alcance y embudo', () => {
  it('la primera comida del día a un animal cuenta una vez; al día siguiente, otra vez para el día', async () => {
    const t = setup();
    await t.tracker.start();
    t.fed('gordi', 'zanahoria', 'come', 1);
    t.fed('gordi', 'zanahoria', 'come', 1);
    expect(t.sent.filter((k) => k === 'alcance | dia-animal | cabra/gordi')).toHaveLength(1);
    expect(t.sent).toEqual(expect.arrayContaining([
      'alcance | semana-animal | cabra/gordi', 'alcance | vida-animal | cabra/gordi',
      'alcance | dia-comida | zanahoria', 'embudo | primera-comida',
    ]));
    t.clock.time += 24 * 3_600_000;
    t.fed('gordi', 'zanahoria', 'come', 1);
    expect(t.sent.filter((k) => k === 'alcance | dia-animal | cabra/gordi')).toHaveLength(2);
    expect(t.sent.filter((k) => k === 'alcance | vida-animal | cabra/gordi')).toHaveLength(1);
    expect(t.sent.filter((k) => k === 'embudo | primera-comida')).toHaveLength(1);
  });

  it('el paso del embudo lleva los minutos de juego acumulados', async () => {
    const t = setup();
    await t.tracker.start();
    t.tracker.sessionStarted([]);
    t.clock.time += 100_000;
    t.tracker.goingBackground(100);
    t.tracker.resumed();
    t.clock.time += 50_000;
    t.fed('gordi', 'zanahoria', 'come', 1);
    expect(t.values.get('embudo | primera-comida')).toBe(2);
  });

  it('lo guardado se recuerda al volver a abrir', async () => {
    const store = createMemoryStore();
    const first = setup({ store });
    await first.tracker.start();
    first.fed('gordi', 'zanahoria', 'come', 1);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(await store.get(REACH_KEY)).toContain('animal:cabra/gordi');

    const second = setup({ store });
    await second.tracker.start();
    second.fed('gordi', 'zanahoria', 'come', 1);
    expect(second.sent).not.toContain('alcance | dia-animal | cabra/gordi');
    expect(second.sent).toContain('comer | come | cabra/gordi/zanahoria');
  });

  it('si el almacén falla no hay alcance ni embudo, pero sí el detalle', async () => {
    const store: KeyValueStore = { get: () => Promise.reject(new Error('roto')), set: () => Promise.resolve() };
    const t = setup({ store });
    await t.tracker.start();
    t.fed('gordi', 'zanahoria', 'come', 1);
    expect(t.sent).toEqual(['comer | come | cabra/gordi/zanahoria']);
  });

  it('en una partida que ya iba avanzada, los pasos ya dados no se avisan', async () => {
    const state: GameState = { ...initialState(), coins: 30, shopUnlocked: true };
    expect(knownSteps(state, defaultBook())).toEqual(['primer-paso', 'primer-toque-animal', 'primera-ventana', 'primera-comida', 'tienda-abierta']);
    const t = setup({ state });
    await t.tracker.start();
    t.fed('gordi', 'zanahoria', 'come', 1);
    t.events.emit('shop-unlocked', {});
    expect(t.sent.some((k) => k.startsWith('embudo'))).toBe(false);
  });

  it('una partida nueva solo tiene dado el de la tienda abierta (abierta de inicio desde el 2026-11-02)', () => {
    expect(knownSteps(initialState(), defaultBook())).toEqual(['tienda-abierta']);
  });
});

describe('GameTracker: mapa', () => {
  it('visitas, recintos cerrados, puerta de la tienda y forma de moverse', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('pen-near', { penId: 'leon', locked: false });
    t.events.emit('pen-near', { penId: 'panda', locked: true });
    t.events.emit('locked-tap', { penId: 'panda' });
    t.events.emit('shop-locked', { missing: 14 });
    t.events.emit('control-used', { mode: 'toque' });
    t.events.emit('control-used', { mode: 'toque' });
    expect(t.sent).toEqual(expect.arrayContaining([
      'mapa | cerca | leon', 'alcance | dia-recinto | leon', 'mapa | cerca-cerrado | panda',
      'mapa | toca-cerrado | panda', 'mapa | tienda-cerrada', 'mapa | control | toque', 'embudo | primer-paso',
    ]));
    expect(t.sent).not.toContain('alcance | dia-recinto | panda');
    expect(t.values.get('mapa | tienda-cerrada')).toBe(14);
    expect(t.sent.filter((k) => k === 'mapa | control | toque')).toHaveLength(1);
  });

  it('botón de la tienda y pista de arrastrar la comida (2026-11-08)', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('shop-guide', { mode: 'huellas' });
    t.events.emit('shop-guide', { mode: 'andando' });
    t.events.emit('shop-guide', { mode: 'otra-vez' });
    t.events.emit('drag-hint', { residentId: 'gordi', foodId: 'zanahoria' });
    expect(t.sent).toEqual(expect.arrayContaining([
      'mapa | boton-tienda | huellas', 'mapa | boton-tienda | andando', 'mapa | boton-tienda | otra-vez', 'comer | pista-arrastrar | cabra/gordi/zanahoria',
    ]));
  });
});

describe('GameTracker: tienda', () => {
  it('mirar, no llegar, comprar y salir', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('shop-opened', {});
    t.events.emit('shop-look', { itemId: 'pantera' });
    t.events.emit('shop-look', { itemId: 'pantera' });
    t.events.emit('shop-denied', { itemId: 'panda', missing: 40 });
    t.events.emit('purchase', { itemId: 'pantera', penId: 'pantera', residentId: 'noche', cost: 50 });
    t.clock.time += 30_000;
    t.events.emit('shop-closed', {});
    expect(t.sent.filter((k) => k === 'tienda | mira | pantera')).toHaveLength(1);
    expect(t.values.get('tienda | sin-monedas | panda')).toBe(40);
    expect(t.values.get('tienda | compra | pantera/noche')).toBe(50);
    expect(t.values.get('tienda | tienda-fin')).toBe(30);
    expect(t.sent).toEqual(expect.arrayContaining(['embudo | primera-tienda', 'embudo | primera-compra']));
    expect(t.sent).not.toContain('tienda | tienda-sin-compra');
  });

  it('comprar un recinto lo apunta ese mismo día entre lo que se tiene, con su primer animal', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('purchase', { itemId: 'pantera', penId: 'pantera', residentId: 'noche', cost: 50 });
    expect(t.sent).toEqual(expect.arrayContaining(['tiene | tiene-animal | pantera/noche', 'tiene | tiene-recinto | pantera']));
    expect(t.values.get('tiene | tiene-recinto | pantera')).toBe(1);
  });

  it('tutorial: aviso, cómo se abre, cada paso con sus segundos, y si se termina o se deja', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('tutorial-offered', { lesson: 'inicio' });
    t.events.emit('tutorial-answered', { lesson: 'inicio', learn: true });
    t.events.emit('tutorial-started', { from: 'aviso', lesson: 'inicio' });
    t.events.emit('tutorial-step', { lesson: 'inicio', step: 'move' });
    t.clock.time += 12_000;
    t.events.emit('tutorial-step', { lesson: 'inicio', step: 'tap-animal' });
    t.clock.time += 30_000;
    t.events.emit('tutorial-ended', { lesson: 'inicio', done: true, step: 'shop' });
    expect(t.sent).toEqual(expect.arrayContaining([
      'tutorial | tutorial-ofrece | inicio', 'tutorial | tutorial-aprende | inicio',
      'tutorial | tutorial-paso | moverse', 'tutorial | tutorial-paso | tocar-animal', 'tutorial | tutorial-fin | inicio',
    ]));
    expect(t.values.get('tutorial | tutorial-paso | tocar-animal')).toBe(12);
    expect(t.values.get('tutorial | tutorial-fin | inicio')).toBe(42);

    t.events.emit('tutorial-answered', { lesson: 'inicio', learn: false });
    t.events.emit('tutorial-started', { from: 'menu', lesson: 'inicio' });
    t.events.emit('tutorial-step', { lesson: 'inicio', step: 'move' });
    t.clock.time += 5_000;
    t.events.emit('tutorial-ended', { lesson: 'inicio', done: false, step: 'move' });
    expect(t.sent).toEqual(expect.arrayContaining(['tutorial | tutorial-salta | inicio', 'tutorial | tutorial-menu | inicio', 'tutorial | tutorial-deja | moverse']));
    expect(t.values.get('tutorial | tutorial-deja | moverse')).toBe(5);
  });

  it('lección de limpieza: pasos con su lección delante, segundos de la lección, y qué se prepara', async () => {
    const t = setup();
    await t.tracker.start();
    const pig = residentsIn('cerdos', 1)[0]!.id;
    t.events.emit('tutorial-started', { from: 'aviso', lesson: 'limpieza' });
    t.clock.time += 5_000;
    t.events.emit('tutorial-step', { lesson: 'limpieza', step: 'cepillo' });
    t.events.emit('tutorial-prepared', { lesson: 'limpieza', residentId: pig, already: false });
    t.events.emit('tutorial-prepared', { lesson: 'clinica', residentId: pig, already: true });
    t.clock.time += 3_000;
    t.events.emit('tutorial-ended', { lesson: 'limpieza', done: false, step: 'jabon' });
    expect(t.values.get('tutorial | tutorial-paso | limpieza/cepillo')).toBe(5);
    expect(t.sent).toEqual(expect.arrayContaining([
      `tutorial | tutorial-prepara | limpieza/cerdos/${pig}`, 'tutorial | tutorial-prepara | clinica/ya-estaba',
    ]));
    expect(t.values.get('tutorial | tutorial-deja | limpieza/jabon')).toBe(8);
  });

  it('lección de montar (2.13.0): aviso, salto, pasos con su lección delante, fin y dejarla', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('tutorial-offered', { lesson: 'montar' });
    t.events.emit('tutorial-answered', { lesson: 'montar', learn: true });
    t.events.emit('tutorial-started', { from: 'aviso', lesson: 'montar' });
    t.events.emit('tutorial-step', { lesson: 'montar', step: 'saddle' });
    t.clock.time += 4_000;
    t.events.emit('tutorial-step', { lesson: 'montar', step: 'dismount' });
    t.clock.time += 6_000;
    t.events.emit('tutorial-ended', { lesson: 'montar', done: true, step: 'dismount' });
    t.events.emit('tutorial-answered', { lesson: 'montar', learn: false });
    t.events.emit('tutorial-started', { from: 'menu', lesson: 'montar' });
    t.clock.time += 2_000;
    t.events.emit('tutorial-ended', { lesson: 'montar', done: false, step: 'saddle' });
    expect(t.sent).toEqual(expect.arrayContaining([
      'tutorial | tutorial-ofrece | montar', 'tutorial | tutorial-aprende | montar', 'tutorial | tutorial-salta | montar',
      'tutorial | tutorial-menu | montar', 'tutorial | tutorial-paso | montar/silla',
    ]));
    expect(t.values.get('tutorial | tutorial-paso | montar/bajar')).toBe(4);
    expect(t.values.get('tutorial | tutorial-fin | montar')).toBe(10);
    expect(t.values.get('tutorial | tutorial-deja | montar/silla')).toBe(2);
  });

  it('comprar a Luna se cuenta como compra de mascota', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('pet-bought', { petId: 'luna', cost: 67 });
    expect(t.values.get('tienda | compra | mascota/luna')).toBe(67);
    expect(t.sent).toContain('embudo | primera-compra');
  });

  it('comprar un animal extra apunta el animal, no otra vez el recinto', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('purchase', { itemId: 'extra-cabra', penId: 'cabra', residentId: 'nube', cost: 10 });
    expect(t.sent).toContain('tiene | tiene-animal | cabra/nube');
    expect(t.sent.some((k) => k.startsWith('tiene | tiene-recinto'))).toBe(false);
  });

  it('el tiempo en la tienda no cuenta el rato fuera, aunque al volver sea otra sesión', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('shop-opened', {});
    t.clock.time += 10_000;
    t.tracker.goingBackground(10);
    t.clock.time += 3 * 3_600_000;
    t.tracker.sessionStarted([]);
    t.clock.time += 5_000;
    t.events.emit('shop-closed', {});
    expect(t.values.get('tienda | tienda-fin')).toBe(15);
  });

  it('salir sin comprar', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('shop-opened', {});
    t.events.emit('shop-closed', {});
    expect(t.sent).toContain('tienda | tienda-sin-compra');
  });
});

describe('GameTracker: libro', () => {
  it('leer, hojear, páginas bloqueadas y cierre', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('book-opened', { pageId: 'cover' });
    t.events.emit('book-page-shown', { pageId: 'index', kind: 'paso' });
    t.events.emit('book-index', { chapter: 'centro' });
    t.events.emit('book-page-shown', { pageId: 'bills', kind: 'contenido' });
    // La misma página otra vez (al girar el móvil la escena se monta de nuevo): no cuenta.
    t.events.emit('book-page-shown', { pageId: 'bills', kind: 'contenido' });
    t.clock.time += 5_400;
    t.events.emit('book-page-shown', { pageId: 'sasha', kind: 'contenido' });
    t.clock.time += 400;
    t.events.emit('book-page-shown', { pageId: 'noche', kind: 'bloqueada' });
    t.clock.time += 3_000;
    t.events.emit('book-closed', {});

    expect(t.sent).toEqual(expect.arrayContaining([
      'libro | abre | cover', 'libro | indice | centro', 'libro | lee | bills', 'libro | hojea | sasha',
      'libro | bloqueada | noche', 'libro | libro-fin | 1', 'alcance | dia-pagina | bills', 'embudo | primer-libro',
    ]));
    expect(t.values.get('libro | lee | bills')).toBe(5);
    expect(t.values.get('libro | libro-fin | 1')).toBe(9);
    expect(t.sent).not.toContain('libro | lee | noche');
    expect(t.sent).not.toContain('alcance | dia-pagina | sasha');
  });
});

describe('GameTracker: el segundo plano no cuenta como tiempo', () => {
  it('una página con la tableta bloqueada tres horas se lee lo que se leyó', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('book-opened', { pageId: 'bills' });
    t.events.emit('book-page-shown', { pageId: 'bills', kind: 'contenido' });
    t.clock.time += 3_000;
    t.tracker.goingBackground(3);
    t.clock.time += 3 * 3_600_000;
    t.tracker.resumed();
    t.clock.time += 2_000;
    t.events.emit('book-page-shown', { pageId: 'sasha', kind: 'contenido' });
    t.clock.time += 4_000;
    t.events.emit('book-closed', {});
    expect(t.values.get('libro | lee | bills')).toBe(5);
    expect(t.values.get('libro | lee | sasha')).toBe(4);
    expect(t.values.get('libro | libro-fin | 2-3')).toBe(9);
  });

  it('la ventana de comer tampoco cuenta el rato fuera', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('feed-opened', { residentId: 'gordi' });
    t.clock.time += 4_000;
    t.tracker.goingBackground(4);
    t.clock.time += 20 * 60_000;
    t.tracker.resumed();
    t.clock.time += 6_000;
    t.events.emit('feed-closed', { residentId: 'gordi' });
    expect(t.values.get('comer | ventana-tiempo | cabra/gordi')).toBe(10);
  });

  it('los minutos de juego del embudo siguen sin contar el rato fuera', async () => {
    const t = setup();
    await t.tracker.start();
    t.tracker.sessionStarted([]);
    t.clock.time += 100_000;
    t.tracker.goingBackground(100);
    t.clock.time += 3 * 3_600_000;
    t.tracker.resumed();
    t.clock.time += 50_000;
    t.fed('gordi', 'zanahoria', 'come', 1);
    expect(t.values.get('embudo | primera-comida')).toBe(2);
  });
});

describe('GameTracker: sesión', () => {
  it('el primer rato del día cuenta lo que tiene el jugador', async () => {
    const t = setup({ state: { ...initialState(), coins: 60 } });
    await t.tracker.start();
    t.tracker.sessionStarted(['dia']);
    expect(t.sent).toEqual(expect.arrayContaining([
      'tiene | tiene-recinto | leon', 'tiene | tiene-recinto | cabra', 'tiene | tiene-animal | leon/bills',
      'tiene | tiene-animal | cabra/gordi', 'tiene | tiene-saldo | 50-149',
      'tiene | tiene-paginas | cero', 'tiene | tiene-ajuste | musica-on', 'tiene | tiene-ajuste | sonidos-on',
    ]));
    expect(t.values.get('tiene | tiene-recinto | cabra')).toBe(1);
    expect(t.sent.some((k) => k.startsWith('tiene | tiene-recinto | panda'))).toBe(false);
    expect(t.sent).not.toContain('tiene | tiene-animal | cabra/nube');
  });

  it('una sesión que no es la primera del día no lo repite', async () => {
    const t = setup();
    await t.tracker.start();
    t.tracker.sessionStarted([]);
    expect(t.sent).toEqual([]);
  });

  it('al irse resume el rato: comidas y animales distintos', async () => {
    const t = setup();
    await t.tracker.start();
    t.tracker.sessionStarted([]);
    t.fed('gordi', 'zanahoria', 'come', 1);
    t.fed('gordi', 'lechuga', 'come', 1);
    t.fed('bills', 'carne', 'come', 1);
    t.tracker.goingBackground(40);
    expect(t.values.get('sesion | rato-comidas | 3-5')).toBe(3);
    expect(t.values.get('sesion | rato-animales | 2-3')).toBe(2);
    t.tracker.resumed();
    t.tracker.goingBackground(5);
    expect(t.values.get('sesion | rato-comidas | cero')).toBe(0);
  });

  it('las pantallas de tienda, libro y ajustes cuentan para el alcance; el mapa no', async () => {
    const t = setup();
    await t.tracker.start();
    t.tracker.screenShown('mapa');
    t.tracker.screenShown('libro');
    expect(t.sent).toEqual(['alcance | dia-pantalla | libro', 'alcance | semana-pantalla | libro', 'alcance | vida-pantalla | libro']);
  });

  it('apagada no cuenta ni guarda nada', async () => {
    const t = setup({ active: false });
    await t.tracker.start();
    t.fed('gordi', 'zanahoria', 'come', 1);
    t.tracker.goingBackground(10);
    t.tracker.screenShown('libro');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(t.sent).toEqual([]);
    expect(await t.store.get(REACH_KEY)).toBeNull();
  });
});

describe('GameTracker: ajustes y salida', () => {
  it('privacidad y la pregunta de salir', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('legal-opened', {});
    t.events.emit('quit-asked', {});
    t.events.emit('quit-answered', { leave: false });
    t.events.emit('quit-answered', { leave: true });
    expect(t.sent).toEqual(['ajustes | privacidad', 'ajustes | salir-pregunta', 'ajustes | salir-no', 'ajustes | salir-si']);
  });
});

describe('GameTracker: nunca rompe el juego', () => {
  it('si el colaborador lanza, ni el bus ni los avisos lanzan', async () => {
    const t = setup({ throwing: true });
    await t.tracker.start();
    expect(() => t.fed('gordi', 'zanahoria', 'come', 1)).not.toThrow();
    expect(() => t.tracker.sessionStarted(['dia'])).not.toThrow();
    expect(() => t.tracker.goingBackground(10)).not.toThrow();
    expect(() => t.tracker.resumed()).not.toThrow();
    expect(() => t.tracker.screenShown('libro')).not.toThrow();
  });

  it('un evento justo después de start() sin esperar sigue dando su detalle', () => {
    const t = setup();
    void t.tracker.start();
    t.fed('gordi', 'zanahoria', 'come', 1);
    expect(t.sent).toContain('comer | come | cabra/gordi/zanahoria');
  });

  it('llamar a start() dos veces no duplica eventos', async () => {
    const t = setup();
    await t.tracker.start();
    await t.tracker.start();
    t.fed('gordi', 'zanahoria', 'come', 1);
    expect(t.sent.filter((k) => k === 'comer | come | cabra/gordi/zanahoria')).toHaveLength(1);
  });

  it('con la estadística apagada la sesión no manda el estado del día', async () => {
    const t = setup({ active: false });
    await t.tracker.start();
    t.tracker.sessionStarted(['dia']);
    expect(t.sent).toEqual([]);
  });

  it('al apagar y volver a encender no sobrevive una ventana abierta', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('feed-opened', { residentId: 'gordi' });
    t.sink.active = false;
    t.events.emit('feed-closed', { residentId: 'gordi' });
    t.sink.active = true;
    t.sent.length = 0;
    t.events.emit('feed-closed', { residentId: 'gordi' });
    expect(t.sent).toEqual([]);
  });
});

describe('GameTracker: publicidad', () => {
  it('cada paso del panel se cuenta con el hueco y el saldo que tenía el niño', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('ad-offered', { slot: 'tienda', coins: 25, balance: 120 });
    t.events.emit('ad-accepted', { slot: 'tienda', balance: 120 });
    t.events.emit('ad-watched', { slot: 'tienda', coins: 25, balance: 120 });
    t.events.emit('ad-declined', { slot: 'pausa', balance: 0 });

    expect(t.sent).toEqual([
      'anuncio | anuncio-ofrece | tienda/50-149',
      'anuncio | anuncio-acepta | tienda/50-149',
      'anuncio | anuncio-visto | tienda/50-149',
      'anuncio | anuncio-no | pausa/0-19',
    ]);
    expect(t.values.get('anuncio | anuncio-ofrece | tienda/50-149')).toBe(25);
    expect(t.values.get('anuncio | anuncio-visto | tienda/50-149')).toBe(25);
    expect(t.values.get('anuncio | anuncio-acepta | tienda/50-149')).toBeUndefined();
  });

  it('cortado, fallo y vacío llevan solo el hueco', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('ad-cut', { slot: 'pausa' });
    t.events.emit('ad-failed', { slot: 'tienda' });
    t.events.emit('ad-empty', { slot: 'tienda' });
    expect(t.sent).toEqual(['anuncio | anuncio-cortado | pausa', 'anuncio | anuncio-fallo | tienda', 'anuncio | anuncio-vacio | tienda']);
  });

  it('con las estadísticas apagadas no se cuenta nada', async () => {
    const t = setup({ active: false });
    await t.tracker.start();
    t.events.emit('ad-offered', { slot: 'tienda', coins: 25, balance: 120 });
    expect(t.sent).toEqual([]);
  });
});

describe('GameTracker: segundos con el anuncio en pantalla', () => {
  it('van como valor, con el hueco y cómo acabó en el nombre', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('ad-closed', { slot: 'tienda', result: 'visto', seconds: 42 });
    t.events.emit('ad-closed', { slot: 'pausa', result: 'cortado', seconds: 7 });
    expect(t.sent).toEqual(['anuncio | anuncio-segundos | tienda/visto', 'anuncio | anuncio-segundos | pausa/cortado']);
    expect(t.values.get('anuncio | anuncio-segundos | tienda/visto')).toBe(42);
    expect(t.values.get('anuncio | anuncio-segundos | pausa/cortado')).toBe(7);
  });
});

describe('GameTracker: tablón', () => {
  it('abrir, aviso, voto, QR y sin red', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('board-opened', { phase: 'open' });
    t.events.emit('poll-notice', { poll: '2026-11-a' });
    t.events.emit('board-voted', { poll: '2026-11-a', option: 'delfines', changed: false });
    t.events.emit('board-qr', {});
    t.events.emit('board-offline', {});
    expect(t.sent).toEqual([
      'tablon | tablon-abre | open',
      'tablon | tablon-aviso | 2026-11-a',
      'tablon | tablon-vota | 2026-11-a/delfines',
      'tablon | tablon-qr',
      'tablon | tablon-sin-red',
    ]);
  });

  it('la pantalla del tablón cuenta para el alcance', async () => {
    const t = setup();
    await t.tracker.start();
    t.tracker.screenShown('tablon');
    expect(t.sent).toEqual(['alcance | dia-pantalla | tablon', 'alcance | semana-pantalla | tablon', 'alcance | vida-pantalla | tablon']);
  });
});

describe('GameTracker: fallos al guardar la partida', () => {
  it('cuenta el motivo, sin nada de la partida', async () => {
    const t = setup();
    await t.tracker.start();
    for (const kind of ['copia', 'arreglada', 'perdida', 'sin-leer', 'sin-guardar'] as const) t.events.emit('save-trouble', { kind });
    expect(t.sent).toEqual(['copia', 'arreglada', 'perdida', 'sin-leer', 'sin-guardar'].map((kind) => `calidad | guardado-fallo | ${kind}`));
  });
});

describe('GameTracker: móvil sin sitio', () => {
  it('cuenta que sale, que se vuelve a mirar y que ya hay sitio, sin decir cuánto', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('space-full', {});
    t.events.emit('space-retry', {});
    t.events.emit('space-freed', {});
    expect(t.sent).toEqual(['espacio | espacio-lleno', 'espacio | espacio-otra-vez', 'espacio | espacio-libre']);
  });
});

describe('GameTracker: aviso de actualizar', () => {
  it('ofrece, acepta, luego (con las veces aplazadas), obliga y fallo; el tipo va en el nombre', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('update-offered', { kind: 'pequena' });
    t.events.emit('update-accepted', { kind: 'grande' });
    t.events.emit('update-later', { kind: 'grande', deferred: 2 });
    t.events.emit('update-forced', { kind: 'rota' });
    t.events.emit('update-failed', { kind: 'rota' });
    expect(t.sent).toEqual([
      'actualizacion | actualizacion-ofrece | pequena',
      'actualizacion | actualizacion-acepta | grande',
      'actualizacion | actualizacion-luego | grande',
      'actualizacion | actualizacion-obliga | rota',
      'actualizacion | actualizacion-fallo | rota',
    ]);
    expect(t.values.get('actualizacion | actualizacion-luego | grande')).toBe(2);
  });
});

describe('GameTracker: valoración en Play', () => {
  it('solicitada y fallo, con el número de intento en el nombre', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('review-requested', { attempt: 1 });
    t.events.emit('review-failed', { attempt: 1 });
    t.events.emit('review-requested', { attempt: 2 });
    expect(t.sent).toEqual([
      'valoracion | valoracion-solicitada | 1',
      'valoracion | valoracion-fallo | 1',
      'valoracion | valoracion-solicitada | 2',
    ]);
  });
});

describe('GameTracker: cuidados (cerdos, limpieza y clínica)', () => {
  it('comprar la clínica se cuenta como compra de edificio y da la primera compra', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('shop-opened', {});
    t.events.emit('building-bought', { buildingId: 'clinica', cost: 650 });
    t.events.emit('shop-closed', {});
    expect(t.values.get('tienda | compra | edificio/clinica')).toBe(650);
    expect(t.sent).toContain('embudo | primera-compra');
    expect(t.sent).not.toContain('tienda | tienda-sin-compra');
  });

  it('el charco y la suciedad: barro, mancha y charco limpio, con el animal tras su recinto', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('puddle-muddy', { penId: 'cerdos' });
    t.events.emit('animal-soiled', { penId: 'cerdos', residentId: 'rosita' });
    t.events.emit('puddle-clean', { penId: 'cerdos' });
    expect(t.sent).toEqual(expect.arrayContaining(['cuidados | barro | cerdos', 'cuidados | mancha | cerdos/rosita', 'cuidados | charco-limpio | cerdos']));
  });

  it('una limpieza acabada: abre, limpia con sus monedas y su tiempo; no cuenta como dejada', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('clean-opened', { residentId: 'rosita' });
    t.clock.time += 40_000;
    t.events.emit('animal-cleaned', { penId: 'cerdos', residentId: 'rosita', coins: 4 });
    t.events.emit('clean-closed', { residentId: 'rosita', done: true, step: 'hecho' });
    expect(t.sent).toContain('cuidados | limpia-abre | cerdos/rosita');
    expect(t.values.get('cuidados | limpia | cerdos/rosita')).toBe(4);
    expect(t.values.get('cuidados | limpia-tiempo | cerdos/rosita')).toBe(40);
    expect(t.sent.some((k) => k.startsWith('cuidados | limpia-deja'))).toBe(false);
  });

  it('una limpieza dejada a medias dice en qué paso se quedó', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('clean-opened', { residentId: 'tembo' });
    t.clock.time += 9_000;
    t.events.emit('clean-closed', { residentId: 'tembo', done: false, step: 'cepillo' });
    expect(t.values.get('cuidados | limpia-deja | elefantes-africanos/tembo/cepillo')).toBe(9);
    expect(t.values.get('cuidados | limpia-tiempo | elefantes-africanos/tembo')).toBe(9);
  });

  it('enfermar, «¡puaj!», la cruz y la clínica con cuántos malitos hay', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('animal-sick', { penId: 'elefantes-africanos', residentId: 'tembo' });
    t.events.emit('sick-refused', { residentId: 'tembo', foodId: 'manzana' });
    t.events.emit('clinic-requested', { residentId: 'tembo' });
    t.events.emit('clinic-opened', { sick: 2 });
    expect(t.sent).toEqual(expect.arrayContaining([
      'cuidados | enferma | elefantes-africanos/tembo',
      'cuidados | puaj | elefantes-africanos/tembo/manzana',
      'cuidados | cruz | elefantes-africanos/tembo',
      'cuidados | clinica-abre',
    ]));
    expect(t.values.get('cuidados | clinica-abre')).toBe(2);
  });

  it('la cura: acabada con monedas y tiempo; dejada, con las dosis que se dieron', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('cure-opened', { residentId: 'tembo' });
    t.clock.time += 12_000;
    t.events.emit('animal-cured', { penId: 'elefantes-africanos', residentId: 'tembo', coins: 10 });
    t.events.emit('cure-closed', { residentId: 'tembo', done: true, doses: 5 });
    t.events.emit('cure-opened', { residentId: 'rosita' });
    t.events.emit('cure-closed', { residentId: 'rosita', done: false, doses: 2 });
    expect(t.sent).toContain('cuidados | cura-abre | elefantes-africanos/tembo');
    expect(t.values.get('cuidados | cura | elefantes-africanos/tembo')).toBe(10);
    expect(t.values.get('cuidados | cura-tiempo | elefantes-africanos/tembo')).toBe(12);
    expect(t.values.get('cuidados | cura-deja | cerdos/rosita')).toBe(2);
    expect(t.sent.some((k) => k === 'cuidados | cura-deja | elefantes-africanos/tembo')).toBe(false);
  });

  it('la clínica cuenta para el alcance de pantallas, como la tienda', async () => {
    const t = setup();
    await t.tracker.start();
    t.tracker.screenShown('clinica');
    expect(t.sent).toContain('alcance | dia-pantalla | clinica');
  });

  it('el «¡puaj!» de un malito cuenta como comida dada: su ventana no sale vacía', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('feed-opened', { residentId: 'tembo' });
    t.events.emit('sick-refused', { residentId: 'tembo', foodId: 'manzana' });
    t.events.emit('feed-closed', { residentId: 'tembo' });
    expect(t.values.get('comer | ventana-fin | elefantes-africanos/tembo')).toBe(1);
    expect(t.sent).not.toContain('comer | ventana-vacia | elefantes-africanos/tembo');
  });

  it('mirar la clínica o no tener monedas para ella se nombra igual que al comprarla', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('shop-opened', {});
    t.events.emit('shop-look', { itemId: 'clinic' });
    t.events.emit('shop-denied', { itemId: 'clinic', missing: 600 });
    expect(t.sent).toContain('tienda | mira | edificio/clinica');
    expect(t.values.get('tienda | sin-monedas | edificio/clinica')).toBe(600);
  });

  it('pisar la puerta de la clínica sin haberla comprado', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('clinic-locked', {});
    expect(t.sent).toContain('mapa | clinica-cerrada');
  });

  it('tiene: la clínica y Luna al empezar el día, para comparar solo entre quienes las tienen', async () => {
    const t = setup({ state: { ...initialState(), clinic: true, luna: true } });
    await t.tracker.start();
    t.tracker.sessionStarted(['dia']);
    expect(t.sent).toEqual(expect.arrayContaining(['tiene | tiene-extra | edificio/clinica', 'tiene | tiene-extra | mascota/luna']));
  });

  it('tiene: la clínica y Luna también al comprarlas (el estado del día ya salió)', async () => {
    const t = setup();
    await t.tracker.start();
    t.tracker.sessionStarted(['dia']);
    expect(t.sent.some((k) => k.startsWith('tiene | tiene-extra'))).toBe(false);
    t.events.emit('building-bought', { buildingId: 'clinica', cost: 650 });
    t.events.emit('pet-bought', { petId: 'luna', cost: 300 });
    expect(t.sent).toEqual(expect.arrayContaining(['tiene | tiene-extra | edificio/clinica', 'tiene | tiene-extra | mascota/luna']));
  });

  it('con la clínica comprada, la partida ya se había jugado', () => {
    const state = { ...initialState(), clinic: true };
    expect(knownSteps(state, defaultBook())).toContain('primer-paso');
  });
});

describe('acuario (2.13.0)', () => {
  it('pisar la puerta del acuario sin tenerlo', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('aquarium-locked', {});
    expect(t.sent).toContain('mapa | acuario-cerrado');
  });

  it('entrar en el acuario, con los delfines comprados de valor', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('aquarium-opened', { dolphins: 3 });
    expect(t.sent).toContain('acuario | acuario-entra');
    expect(t.values.get('acuario | acuario-entra')).toBe(3);
  });

  it('abrir el cristal de los delfines', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('tank-opened', {});
    expect(t.sent).toContain('acuario | cristal-abre | delfines');
  });

  it('un delfín atrapa el pescado: el delfín con su recinto y las monedas', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('dolphin-ate', { residentId: 'ola', coins: 12 });
    expect(t.sent).toContain('acuario | delfin-come | acuario/ola');
    expect(t.values.get('acuario | delfin-come | acuario/ola')).toBe(12);
  });

  it('un delfín juega con la pelota o salta el aro', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('dolphin-played', { residentId: 'burbuja', toy: 'pelota' });
    t.events.emit('dolphin-played', { residentId: 'perla', toy: 'aro' });
    expect(t.sent).toEqual(expect.arrayContaining(['acuario | delfin-juega | acuario/burbuja/pelota', 'acuario | delfin-juega | acuario/perla/aro']));
  });

  it('se toca el agua de la pecera: el delfín que se acerca, con su recinto (o sin nombre si no viene ninguno)', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('tank-water-tapped', { residentId: 'perla' });
    expect(t.sent).toContain('acuario | agua-toca | acuario/perla');
    t.events.emit('tank-water-tapped', { residentId: null });
    expect(t.sent).toContain('acuario | agua-toca');
  });

  it('se cierra el cristal, con los segundos', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('tank-closed', { seconds: 42 });
    expect(t.sent).toContain('acuario | cristal-fin | delfines');
    expect(t.values.get('acuario | cristal-fin | delfines')).toBe(42);
  });

  it('comprar el acuario y sus delfines sale solo como recinto', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('purchase', { itemId: 'acuario', penId: 'acuario', residentId: 'burbuja', cost: 2000 });
    expect(t.sent).toContain('tienda | compra | acuario/burbuja');
  });

  it('repaso de la revisión: los delfines extra se compran con su nombre y el acuario entra en «tiene» (al comprar y al empezar el día)', async () => {
    const t = setup({ state: { ...initialState(), counts: { ...initialState().counts, acuario: 2 } } });
    await t.tracker.start();
    t.events.emit('purchase', { itemId: 'acuario', penId: 'acuario', residentId: 'burbuja', cost: 2000 });
    t.events.emit('purchase', { itemId: 'extra-acuario', penId: 'acuario', residentId: 'ola', cost: 250 });
    expect(t.values.get('tienda | compra | acuario/ola')).toBe(250);
    expect(t.sent).toEqual(expect.arrayContaining(['tiene | tiene-recinto | acuario', 'tiene | tiene-animal | acuario/burbuja', 'tiene | tiene-animal | acuario/ola']));
    t.sent.length = 0;
    t.tracker.sessionStarted(['dia']);
    expect(t.sent).toEqual(expect.arrayContaining(['tiene | tiene-recinto | acuario', 'tiene | tiene-animal | acuario/burbuja', 'tiene | tiene-animal | acuario/ola']));
  });
});

describe('caballos (2.13.0)', () => {
  it('la mano enseña la silla la primera vez', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('saddle-hint', { residentId: 'lucero' });
    expect(t.sent).toContain('caballos | silla-pista | establo/lucero');
  });

  it('la cuidadora se sube, por la comida o por la valla', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('ride-started', { residentId: 'canela', via: 'comida' });
    t.events.emit('ride-started', { residentId: 'tizon', via: 'valla' });
    expect(t.sent).toEqual(expect.arrayContaining(['caballos | monta | establo/canela/comida', 'caballos | monta | establo/tizon/valla']));
  });

  it('se baja: por qué y los minutos montada', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('ride-ended', { reason: 'tiempo', minutes: 10 });
    t.events.emit('ride-ended', { reason: 'boton', minutes: 2.5 });
    t.events.emit('ride-ended', { reason: 'cambio', minutes: 1 });
    expect(t.sent).toEqual(expect.arrayContaining(['caballos | desmonta | tiempo', 'caballos | desmonta | boton', 'caballos | desmonta | cambio']));
    expect(t.values.get('caballos | desmonta | tiempo')).toBe(10);
    expect(t.values.get('caballos | desmonta | boton')).toBe(2.5);
  });
});

describe('parque (2.13.0)', () => {
  it('se toca una ardilla', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('squirrel-tapped', {});
    expect(t.sent).toContain('parque | ardilla-toca');
  });

  it('se toca a Luna', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('luna-tapped', {});
    expect(t.sent).toContain('parque | luna-toca');
  });

  it('se toca un pavo real: con grano y moneda, o solo la cola', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('peacock-tapped', { kind: 'grano', coins: 1 });
    t.events.emit('peacock-tapped', { kind: 'cola', coins: 0 });
    expect(t.sent).toEqual(expect.arrayContaining(['parque | pavo-toca | grano', 'parque | pavo-toca | cola']));
    expect(t.values.get('parque | pavo-toca | grano')).toBe(1);
    expect(t.values.get('parque | pavo-toca | cola')).toBe(0);
  });
});

describe('mapa del zoo (2.13.0)', () => {
  it('se abre el mapa', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('plan-opened', {});
    expect(t.sent).toContain('plano | plano-abre');
  });

  it('dice por dónde se abrió: el botón o cuál de los tableros del parque (2.14.0)', async () => {
    const t = setup();
    await t.tracker.start();
    for (const from of ['boton', 'tablero/entrada', 'tablero/cascada', 'tablero/mar', 'tablero/granja'] as const) {
      t.events.emit('plan-opened', { from });
      expect(t.sent.at(-1)).toBe(`plano | plano-abre | ${from}`);
    }
  });

  it('se toca un sitio y la cuidadora va: con /cerrado si no se tiene', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('plan-go', { place: 'cabra', locked: false });
    t.events.emit('plan-go', { place: 'acuario', locked: true });
    t.events.emit('plan-go', { place: 'tienda', locked: false });
    t.events.emit('plan-go', { place: 'clinica', locked: true });
    expect(t.sent).toEqual(expect.arrayContaining(['plano | plano-va | cabra', 'plano | plano-va | acuario/cerrado', 'plano | plano-va | tienda', 'plano | plano-va | clinica/cerrado']));
  });

  it('tras comprar se abre solo: cuenta aparte, no como abrirlo; y tocar lo que parpadea, también', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('plan-bought', { pens: 2 });
    expect(t.values.get('plano | plano-compra')).toBe(2);
    expect(t.sent).not.toContain('plano | plano-abre');
    t.events.emit('plan-go', { place: 'panda', locked: false });
    t.events.emit('plan-bought-go', { penId: 'panda' });
    expect(t.sent).toEqual(expect.arrayContaining(['plano | plano-va | panda', 'plano | plano-compra-va | panda']));
  });

  it('se toca un camino o el tablón y la cuidadora va (segunda prueba de David)', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('plan-go', { place: 'camino', locked: false });
    t.events.emit('plan-go', { place: 'tablon', locked: false });
    expect(t.sent).toEqual(expect.arrayContaining(['plano | plano-va | camino', 'plano | plano-va | tablon']));
  });

  it('se cierra sin elegir sitio, con los segundos', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('plan-closed', { seconds: 7 });
    expect(t.sent).toContain('plano | plano-cierra');
    expect(t.values.get('plano | plano-cierra')).toBe(7);
  });
});

describe('carteles del zoo (2.14.0)', () => {
  const book = (sent: string[]): string[] => sent.filter((k) => /^libro|pagina$|dia-pagina|primer-libro/.test(k) && !k.startsWith('cartel'));

  it('abrir, ver hojas, llegar a un recuento y cerrar, con cuál es; y nada en el libro', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('sign-opened', { sign: 'recinto/cabra' });
    t.events.emit('sign-page', { sign: 'recinto/cabra', residentId: 'gordi' });
    t.clock.time += 6_000;
    t.events.emit('sign-count', { sign: 'recinto/cabra', species: 'cabra', owned: 3 });
    t.events.emit('sign-closed', {});
    expect(t.sent.filter((k) => k.startsWith('cartel'))).toEqual(['cartel | cartel-abre | recinto/cabra', 'cartel | cartel-pagina | recinto/cabra/gordi', 'cartel | cartel-recuento | recinto/cabra/cabra', 'cartel | cartel-cierra | recinto/cabra']);
    expect(t.values.get('cartel | cartel-recuento | recinto/cabra/cabra')).toBe(3);
    expect(t.values.get('cartel | cartel-cierra | recinto/cabra')).toBe(6);
    expect(book(t.sent)).toEqual([]);
  });

  it('volver atrás no cuenta la hoja otra vez; abrirlo de nuevo, sí', async () => {
    const t = setup();
    await t.tracker.start();
    const look = (): void => {
      t.events.emit('sign-opened', { sign: 'zona/granja' });
      for (const id of ['cuac', 'charco', 'cuac']) t.events.emit('sign-page', { sign: 'zona/granja', residentId: id });
      for (let i = 0; i < 2; i++) t.events.emit('sign-count', { sign: 'zona/granja', species: 'pato', owned: 0 });
      t.events.emit('sign-closed', {});
    };
    look();
    expect(t.sent.filter((k) => /cartel-pagina|cartel-recuento/.test(k))).toHaveLength(3);
    look();
    expect(t.sent.filter((k) => /cartel-pagina|cartel-recuento/.test(k))).toHaveLength(6);
  });

  it('el rato en segundo plano no cuenta, y cerrarlo sin haberlo abierto no manda nada', async () => {
    const t = setup();
    await t.tracker.start();
    t.events.emit('sign-closed', {});
    expect(t.sent).toEqual([]);
    t.events.emit('sign-opened', { sign: 'zona/polo' });
    t.clock.time += 4_000;
    t.tracker.goingBackground(4);
    t.clock.time += 3_600_000;
    t.tracker.resumed();
    t.clock.time += 2_000;
    t.events.emit('sign-closed', {});
    expect(t.values.get('cartel | cartel-cierra | zona/polo')).toBe(6);
  });
});

describe('GameTracker: la app se cierra con una ventana abierta (2.14.0)', () => {
  const OPEN = 'zooesponji_v3_open';
  const TRES_HORAS = 3 * 3_600_000;
  type Setup = ReturnType<typeof setup>;

  /** Una apertura del juego sobre el mismo móvil: `store` es lo que queda guardado entre una y otra. */
  async function openApp(store: KeyValueStore, active = true): Promise<Setup> {
    const t = setup({ store, active });
    await t.tracker.start();
    if (active) t.tracker.sessionStarted([]);
    return t;
  }
  const wait = (t: Setup, seconds: number): void => { t.clock.time += seconds * 1000; };
  const closings = (t: Setup): string[] => t.sent.filter((k) => /tienda-fin|tienda-sin-compra|libro-fin|plano-cierra|cartel-cierra/.test(k));

  it('la tienda, sin comprar', async () => {
    const store = createMemoryStore();
    const first = await openApp(store);
    first.events.emit('shop-opened', {});
    wait(first, 12);
    first.tracker.goingBackground(12);
    expect(closings(first)).toEqual([]);
    const second = await openApp(store);
    expect(closings(second)).toEqual(['tienda | tienda-fin', 'tienda | tienda-sin-compra']);
    expect(second.values.get('tienda | tienda-fin')).toBe(12);
    // Y solo una vez.
    expect(closings(await openApp(store))).toEqual([]);
  });

  it('la tienda, con una compra', async () => {
    const store = createMemoryStore();
    const first = await openApp(store);
    first.events.emit('shop-opened', {});
    first.events.emit('purchase', { itemId: 'pantera', penId: 'pantera', residentId: 'noche', cost: 50 });
    wait(first, 5);
    first.tracker.goingBackground(5);
    expect(closings(await openApp(store))).toEqual(['tienda | tienda-fin']);
  });

  it('el libro, contando la página que estaba abierta', async () => {
    const store = createMemoryStore();
    const first = await openApp(store);
    first.events.emit('book-opened', { pageId: 'bills' });
    first.events.emit('book-page-shown', { pageId: 'bills', kind: 'contenido' });
    wait(first, 5);
    first.events.emit('book-page-shown', { pageId: 'sasha', kind: 'contenido' });
    wait(first, 4);
    first.tracker.goingBackground(9);
    const second = await openApp(store);
    expect(closings(second)).toEqual(['libro | libro-fin | 2-3']);
    expect(second.values.get('libro | libro-fin | 2-3')).toBe(9);
    expect(second.sent).not.toContain('libro | lee | sasha');
  });

  it('el libro, sin contar una página solo hojeada ni una bloqueada', async () => {
    const store = createMemoryStore();
    const first = await openApp(store);
    first.events.emit('book-opened', { pageId: 'bills' });
    first.events.emit('book-page-shown', { pageId: 'bills', kind: 'contenido' });
    wait(first, 5);
    first.events.emit('book-page-shown', { pageId: 'noche', kind: 'bloqueada' });
    wait(first, 4);
    first.tracker.goingBackground(9);
    expect(closings(await openApp(store))).toEqual(['libro | libro-fin | 1']);
  });

  it('el mapa', async () => {
    const store = createMemoryStore();
    const first = await openApp(store);
    first.events.emit('plan-opened', {});
    wait(first, 7);
    first.tracker.goingBackground(7);
    const second = await openApp(store);
    expect(closings(second)).toEqual(['plano | plano-cierra']);
    expect(second.values.get('plano | plano-cierra')).toBe(7);
  });

  it('un cartel, con cuál era', async () => {
    const store = createMemoryStore();
    const first = await openApp(store);
    first.events.emit('sign-opened', { sign: 'recinto/acuario' });
    wait(first, 8);
    first.tracker.goingBackground(8);
    const second = await openApp(store);
    expect(closings(second)).toEqual(['cartel | cartel-cierra | recinto/acuario']);
    expect(second.values.get('cartel | cartel-cierra | recinto/acuario')).toBe(8);
    expect(closings(await openApp(store))).toEqual([]);
  });

  it('el mapa que se abre solo al comprar también cuenta, sin el rato fuera', async () => {
    const store = createMemoryStore();
    const first = await openApp(store);
    first.events.emit('plan-bought', { pens: 1 });
    wait(first, 7);
    first.tracker.goingBackground(7);
    const second = await openApp(store);
    expect(closings(second)).toEqual(['plano | plano-cierra']);
    expect(second.values.get('plano | plano-cierra')).toBe(7);

    second.events.emit('plan-bought', { pens: 1 });
    wait(second, 10);
    second.tracker.goingBackground(10);
    wait(second, 60);
    second.tracker.resumed();
    wait(second, 5);
    second.events.emit('plan-closed', { seconds: 75 });
    expect(second.values.get('plano | plano-cierra')).toBe(15);
  });

  it('tocar un sitio del mapa ya lo cierra: no queda nada pendiente', async () => {
    const store = createMemoryStore();
    const first = await openApp(store);
    first.events.emit('plan-opened', {});
    first.events.emit('plan-go', { place: 'cabra', locked: false });
    first.tracker.goingBackground(7);
    expect(await store.get(OPEN)).toBeNull();
  });

  it('nada abierto al salir: no se escribe nada', async () => {
    const store = createMemoryStore();
    const first = await openApp(store);
    first.events.emit('shop-opened', {});
    first.events.emit('shop-closed', {});
    first.tracker.goingBackground(3);
    expect(await store.get(OPEN)).toBeNull();
  });

  it('con las estadísticas apagadas al volver, se tira: tampoco sale después', async () => {
    const store = createMemoryStore();
    const first = await openApp(store);
    first.events.emit('shop-opened', {});
    first.tracker.goingBackground(3);
    expect((await openApp(store, false)).sent).toEqual([]);
    expect(closings(await openApp(store))).toEqual([]);
  });

  it('con las estadísticas apagadas al volver y encendidas en la misma partida, tampoco sale', async () => {
    const store = createMemoryStore();
    const first = await openApp(store);
    first.events.emit('shop-opened', {});
    first.tracker.goingBackground(3);
    const second = await openApp(store, false);
    second.sink.active = true;
    second.tracker.sessionStarted([]);
    expect(closings(second)).toEqual([]);
  });

  it.each([['un momento', 60, false], ['tres horas', TRES_HORAS / 1000, true]] as const)('volver a la tienda tras %s: cuenta una sola visita', async (_name, away, otherSession) => {
    const store = createMemoryStore();
    const t = await openApp(store);
    t.events.emit('shop-opened', {});
    wait(t, 10);
    t.tracker.goingBackground(10);
    wait(t, away);
    if (otherSession) t.tracker.sessionStarted([]);
    else t.tracker.resumed();
    expect(closings(t)).toEqual([]);
    wait(t, 5);
    t.events.emit('shop-closed', {});
    expect(closings(t)).toEqual(['tienda | tienda-fin', 'tienda | tienda-sin-compra']);
    expect(t.values.get('tienda | tienda-fin')).toBe(15);
    expect(closings(await openApp(store))).toEqual([]);
  });

  it('el mapa no cuenta el rato fuera', async () => {
    const t = await openApp(createMemoryStore());
    t.events.emit('plan-opened', {});
    wait(t, 10);
    t.tracker.goingBackground(10);
    t.clock.time += TRES_HORAS;
    t.tracker.sessionStarted([]);
    wait(t, 5);
    t.events.emit('plan-closed', { seconds: 10_815 });
    expect(t.values.get('plano | plano-cierra')).toBe(15);
  });

  it('un almacén que falla no rompe el juego', async () => {
    const broken: KeyValueStore = { get: () => Promise.reject(new Error('roto')), set: () => Promise.reject(new Error('roto')) };
    const t = await openApp(broken);
    t.events.emit('shop-opened', {});
    expect(() => t.tracker.goingBackground(3)).not.toThrow();
    expect(() => t.tracker.resumed()).not.toThrow();
  });
});
