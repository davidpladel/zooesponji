import assert from 'node:assert/strict';
import { test } from 'node:test';
import { byAction, events, meanText, medianBucket, medianText, parseEnv, redact, share, table, toRows, truncated } from './lib.mjs';
import { actionTotals, total } from './lib.mjs';

test('parseEnv lee claves, ignora comentarios y quita comillas', () => {
  assert.deepEqual(parseEnv('# nota\nMATOMO_URL=https://stats.example.com/\nMATOMO_SITE="7"\n\nMATOMO_TOKEN=abc=def\n'), {
    MATOMO_URL: 'https://stats.example.com/',
    MATOMO_SITE: '7',
    MATOMO_TOKEN: 'abc=def',
  });
});

test('toRows usa las columnas de acción y nombre si vienen', () => {
  const rows = toRows([{ label: 'x', Events_EventAction: 'come', Events_EventName: 'cabra/gordi/pan', nb_events: 4, nb_visits: 3, sum_event_value: 4, avg_event_value: 1, min_event_value: 1, max_event_value: 1 }]);
  assert.deepEqual(rows, [{ action: 'come', name: 'cabra/gordi/pan', events: 4, visits: 3, sum: 4, avg: 1, min: 1, max: 1 }]);
});

test('toRows, sin esas columnas, parte la etiqueta «acción - nombre»', () => {
  const rows = toRows([{ label: 'ventana-fin - cabra/gordi', nb_events: '2' }, { label: 'primer-paso', nb_events: 5 }]);
  assert.equal(rows[0].action, 'ventana-fin');
  assert.equal(rows[0].name, 'cabra/gordi');
  assert.equal(rows[0].events, 2);
  assert.equal(rows[1].action, 'primer-paso');
  assert.equal(rows[1].name, '');
});

test('toRows aguanta una respuesta que no es una lista', () => {
  assert.deepEqual(toRows({ result: 'error' }), []);
});

test('events suma una acción entera o un nombre concreto', () => {
  const index = byAction(toRows([{ label: 'come - a', nb_events: 3 }, { label: 'come - b', nb_events: 2 }]));
  assert.equal(events(index, 'come'), 5);
  assert.equal(events(index, 'come', 'a'), 3);
  assert.equal(events(index, 'come', 'z'), 0);
  assert.equal(events(index, 'nada'), 0);
});

test('share no concluye con muestra pequeña', () => {
  assert.equal(share(12, 40), '30 % (12 de 40)');
  assert.equal(share(3, 10), 'insuficiente (3 de 10)');
  assert.equal(share(0, 0), 'insuficiente (0 de 0)');
});

test('medianBucket da el tramo donde cae la mitad', () => {
  const order = ['0', '1-2', '3-5', '6-10'];
  assert.equal(medianBucket(new Map([['0', 10], ['1-2', 30], ['3-5', 50], ['6-10', 10]]), order), '3-5');
  assert.equal(medianBucket(new Map([['0', 60], ['1-2', 40]]), order), '0');
  assert.equal(medianBucket(new Map(), order), null);
});

test('table escribe una tabla de Markdown', () => {
  assert.equal(table(['a', 'b'], [['1', '2']]), '| a | b |\n|---|---|\n| 1 | 2 |');
});

test('share acepta justo 30 y marca 29', () => {
  assert.equal(share(30, 30), '100 % (30 de 30)');
  assert.equal(share(29, 29), 'insuficiente (29 de 29)');
});

test('medianText da tramo y muestra, insuficiente o sin datos', () => {
  const order = ['0', '1-2', '3-5'];
  assert.equal(medianText(new Map([['0', 10], ['1-2', 30], ['3-5', 80]]), order), '3-5 (n=120)');
  assert.equal(medianText(new Map([['0', 5], ['1-2', 7]]), order), 'insuficiente (n=12)');
  assert.equal(medianText(new Map(), order), 'sin datos');
  assert.equal(medianText(new Map([['1-2', 30]]), order), '1-2 (n=30)');
  assert.equal(medianText(new Map([['1-2', 29]]), order), 'insuficiente (n=29)');
});

test('meanText da la media con su muestra', () => {
  assert.equal(meanText(4.24, 85), '4.2 (n=85)');
  assert.equal(meanText(4.24, 7), 'insuficiente (n=7)');
  assert.equal(meanText(0, 0), '—');
  assert.equal(meanText(4.24, 30), '4.2 (n=30)');
  assert.equal(meanText(4.256, 85, 30, 2), '4.26 (n=85)');
});

test('truncated detecta la fila agrupada de Matomo', () => {
  assert.equal(truncated([{ label: 'a' }, { label: 'Others' }]), true);
  assert.equal(truncated([{ label: 'otros' }]), true);
  assert.equal(truncated([{ label: 'Otros' }]), true);
  assert.equal(truncated([{ label: '-1' }]), true);
  assert.equal(truncated([{ label: 'come - a' }]), false);
  assert.equal(truncated({ result: 'error' }), false);
});

test('truncated detecta también la fila agrupada de una subtabla', () => {
  assert.equal(truncated([{ label: 'come - a' }, { label: 'come - Others' }]), true);
  assert.equal(truncated([{ label: 'come - Otros' }]), true);
  assert.equal(truncated([{ label: 'Others - a' }]), true);
  assert.equal(truncated([{ label: 'come - -1' }]), true);
  assert.equal(truncated([{ label: 'x', Events_EventAction: 'come', Events_EventName: 'OTHERS' }]), true);
  assert.equal(truncated([{ label: 'x', Events_EventAction: -1, Events_EventName: 'a' }]), true);
  assert.equal(truncated([null, { label: 'come - cabra/gordi/otros-no' }]), false);
});

test('redact enmascara secretos y su forma codificada', () => {
  assert.equal(redact('fallo con tok123 y https://h.example/x', ['tok123', 'https://h.example']), 'fallo con *** y ***/x');
  assert.equal(redact('a%20b y a b', ['a b']), '*** y ***');
  assert.equal(redact('nada', ['', undefined]), 'nada');
});

test('el total de una acción sale del informe por acción, que no pierde los eventos sin nombre', () => {
  // En el informe plano «acción × nombre», Matomo omite los eventos sin nombre de una acción que también tiene eventos con nombre.
  const index = byAction(toRows([{ label: 'inicio - 2.5.0', nb_events: 1 }]));
  const totals = actionTotals([{ label: 'inicio', nb_events: 8 }, { label: 'dia', nb_events: '3' }]);
  assert.equal(total(totals, index, 'inicio'), 8);
  assert.equal(total(totals, index, 'dia'), 3);
});

test('sin informe por acción, el total es la suma de los nombres', () => {
  const index = byAction(toRows([{ label: 'come - a', nb_events: 3 }, { label: 'come - b', nb_events: 2 }]));
  assert.equal(total(actionTotals({ result: 'error' }), index, 'come'), 5);
  assert.equal(total(actionTotals([]), index, 'nada'), 0);
});

import { adByBalance, adSeconds, adTotals } from './lib.mjs';

const adRow = (action, name, events, sum = 0) => ({ action, name, events, visits: events, sum, avg: 0, min: 0, max: 0 });
const adIndex = () => byAction([
  adRow('anuncio-ofrece', 'tienda/0-19', 10, 100),
  adRow('anuncio-ofrece', 'tienda/50-149', 6, 150),
  adRow('anuncio-ofrece', 'pausa/50-149', 4, 100),
  adRow('anuncio-acepta', 'tienda/0-19', 8),
  adRow('anuncio-acepta', 'pausa/50-149', 3),
  adRow('anuncio-no', 'tienda/0-19', 2),
  adRow('anuncio-no', 'tienda/50-149', 6),
  adRow('anuncio-no', 'pausa/50-149', 1),
  adRow('anuncio-visto', 'tienda/0-19', 5, 50),
  adRow('anuncio-visto', 'pausa/50-149', 2, 50),
  adRow('anuncio-cortado', 'tienda', 2),
  adRow('anuncio-fallo', 'tienda', 1),
  adRow('anuncio-vacio', 'tienda', 7),
  adRow('anuncio-vacio', 'pausa', 9),
]);

test('adTotals suma por hueco, con o sin tramo de saldo en el nombre', () => {
  assert.deepEqual(adTotals(adIndex(), 'tienda'), { offered: 16, accepted: 8, declined: 8, watched: 5, cut: 2, failed: 1, empty: 7, coins: 50 });
  assert.deepEqual(adTotals(adIndex(), 'pausa'), { offered: 4, accepted: 3, declined: 1, watched: 2, cut: 0, failed: 0, empty: 9, coins: 50 });
});

test('adTotals sin datos da ceros', () => {
  assert.deepEqual(adTotals(byAction([]), 'tienda'), { offered: 0, accepted: 0, declined: 0, watched: 0, cut: 0, failed: 0, empty: 0, coins: 0 });
});

test('adByBalance cruza paneles y rechazos por tramo de saldo, sumando los huecos', () => {
  assert.deepEqual(adByBalance(adIndex(), ['0-19', '20-49', '50-149']), [
    { bucket: '0-19', offered: 10, declined: 2 },
    { bucket: '20-49', offered: 0, declined: 0 },
    { bucket: '50-149', offered: 10, declined: 7 },
  ]);
});

test('adSeconds da la media de segundos con el anuncio en pantalla, por hueco y resultado', () => {
  const index = byAction(toRows([
    { label: 'anuncio-segundos - tienda/visto', nb_events: 4, sum_event_value: 160 },
    { label: 'anuncio-segundos - tienda/cortado', nb_events: 2, sum_event_value: 14 },
    { label: 'anuncio-segundos - pausa/visto', nb_events: 1, sum_event_value: 31 },
  ]));
  assert.deepEqual(adSeconds(index, 'tienda'), { watched: { mean: 40, n: 4 }, cut: { mean: 7, n: 2 } });
  assert.deepEqual(adSeconds(index, 'pausa'), { watched: { mean: 31, n: 1 }, cut: { mean: 0, n: 0 } });
});

test('lessonEvents: las de antes sin nombre son de inicio; montar (2.13.0) va aparte y no se suma a inicio', async () => {
  const { LESSONS, lessonEvents } = await import('./lib.mjs');
  assert.deepEqual(LESSONS, ['inicio', 'limpieza', 'clinica', 'montar']);
  const counts = { '': 10, limpieza: 3, clinica: 2, montar: 4 };
  const n = (action, name) => (name === undefined ? 10 + 3 + 2 + 4 : counts[name] ?? 0);
  assert.equal(lessonEvents(n, 'tutorial-ofrece', 'inicio'), 10);
  assert.equal(lessonEvents(n, 'tutorial-ofrece', 'montar'), 4);
  assert.equal(lessonEvents(n, 'tutorial-ofrece', 'clinica'), 2);
});
