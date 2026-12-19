// Funciones puras para leer los informes de eventos de Matomo. Sin dependencias.

/** Mínimo de jugadores en el denominador para sacar una conclusión. */
export const MIN_SAMPLE = 30;

export function parseEnv(text) {
  const out = {};
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const cut = trimmed.indexOf('=');
    if (cut < 1) continue;
    out[trimmed.slice(0, cut).trim()] = trimmed.slice(cut + 1).trim().replace(/^["']|["']$/g, '');
  }
  return out;
}

/** Informe plano «acción × nombre» de Matomo → filas sencillas. */
export function toRows(report) {
  if (!Array.isArray(report)) return [];
  return report.map((row) => {
    const label = String(row.label ?? '');
    const cut = label.indexOf(' - ');
    return {
      action: String(row.Events_EventAction ?? (cut < 0 ? label : label.slice(0, cut))),
      name: String(row.Events_EventName ?? (cut < 0 ? '' : label.slice(cut + 3))),
      events: Number(row.nb_events ?? 0),
      visits: Number(row.nb_visits ?? 0),
      sum: Number(row.sum_event_value ?? 0),
      avg: Number(row.avg_event_value ?? 0),
      min: Number(row.min_event_value ?? 0),
      max: Number(row.max_event_value ?? 0),
    };
  });
}

/** acción → nombre → fila. */
export function byAction(rows) {
  const index = new Map();
  for (const row of rows) {
    if (!index.has(row.action)) index.set(row.action, new Map());
    index.get(row.action).set(row.name, row);
  }
  return index;
}

/** Veces que ocurrió una acción; con `name`, solo ese nombre. */
export function events(index, action, name) {
  const names = index.get(action);
  if (!names) return 0;
  if (name !== undefined) return names.get(name)?.events ?? 0;
  let total = 0;
  for (const row of names.values()) total += row.events;
  return total;
}

export function share(n, d, min = MIN_SAMPLE) {
  if (d < min) return `insuficiente (${n} de ${d})`;
  return `${Math.round((100 * n) / d)} % (${n} de ${d})`;
}

/** Tramo donde cae la mediana, dados los recuentos por tramo y su orden. `null` sin datos. */
export function medianBucket(counts, order) {
  const total = order.reduce((sum, label) => sum + (counts.get(label) ?? 0), 0);
  if (total === 0) return null;
  let seen = 0;
  for (const label of order) {
    seen += counts.get(label) ?? 0;
    if (seen * 2 >= total) return label;
  }
  return order[order.length - 1];
}

export function table(headers, rows) {
  const line = (cells) => `| ${cells.join(' | ')} |`;
  return [line(headers), `|${headers.map(() => '---').join('|')}|`, ...rows.map(line)].join('\n');
}

/** Mediana lista para imprimir, con su muestra: «3-5 (n=120)», «insuficiente (n=12)» o «sin datos». */
export function medianText(counts, order, min = MIN_SAMPLE) {
  const total = order.reduce((sum, label) => sum + (counts.get(label) ?? 0), 0);
  if (total === 0) return 'sin datos';
  if (total < min) return `insuficiente (n=${total})`;
  return `${medianBucket(counts, order)} (n=${total})`;
}

/** Media lista para imprimir, con su muestra: «4.2 (n=85)», «insuficiente (n=7)» o «—» sin datos. */
export function meanText(value, n, min = MIN_SAMPLE, digits = 1) {
  if (!n) return '—';
  if (n < min) return `insuficiente (n=${n})`;
  return `${Number(value).toFixed(digits)} (n=${n})`;
}

const GROUPED = ['others', 'otros', '-1'];
const grouped = (text) => GROUPED.includes(String(text ?? '').trim().toLowerCase());

/**
 * Matomo agrupa las filas que pasan de su límite en «Others» / «Otros» (o -1): el informe está incompleto.
 * En el informe plano la fila agrupada de una subtabla llega como «come - Others»: se miran también la
 * acción y el nombre por separado.
 */
export function truncated(report) {
  if (!Array.isArray(report)) return false;
  const rows = report.filter((row) => row !== null && typeof row === 'object');
  return rows.some((row) => grouped(row.label)) || toRows(rows).some((row) => grouped(row.action) || grouped(row.name));
}

/** Sustituye cada secreto (y su forma codificada para URL) por «***». Primero los más largos. */
export function redact(text, secrets) {
  const forms = [];
  for (const secret of secrets) {
    if (typeof secret !== 'string' || secret === '') continue;
    forms.push(secret, encodeURIComponent(secret), new URLSearchParams({ x: secret }).toString().slice(2));
  }
  forms.sort((a, b) => b.length - a.length);
  let out = String(text);
  for (const form of new Set(forms)) if (form) out = out.replaceAll(form, '***');
  return out;
}

/** Informe solo por acción → acción → veces. Es el total fiable de cada acción. */
export function actionTotals(report) {
  const totals = new Map();
  if (!Array.isArray(report)) return totals;
  for (const row of report) totals.set(String(row.Events_EventAction ?? row.label ?? ''), Number(row.nb_events ?? 0));
  return totals;
}

/**
 * Veces que ocurrió una acción, con o sin nombre. El informe plano «acción × nombre» omite los eventos
 * sin nombre de una acción que también tiene eventos con nombre: el total sale del informe por acción.
 */
export function total(totals, index, action) {
  return totals.get(action) ?? events(index, action);
}

const rowsOf = (index, action) => [...(index.get(action)?.values() ?? [])];

/** Cifras de publicidad de un hueco. El nombre es el hueco solo (`tienda`) o con el tramo de saldo (`tienda/50-149`). */
export function adTotals(index, slot) {
  const sum = (action, key = 'events') =>
    rowsOf(index, action).filter((row) => row.name === slot || row.name.startsWith(`${slot}/`)).reduce((total, row) => total + row[key], 0);
  return {
    offered: sum('anuncio-ofrece'),
    accepted: sum('anuncio-acepta'),
    declined: sum('anuncio-no'),
    watched: sum('anuncio-visto'),
    cut: sum('anuncio-cortado'),
    failed: sum('anuncio-fallo'),
    empty: sum('anuncio-vacio'),
    /** Monedas repartidas: la suma del valor de los anuncios vistos enteros. */
    coins: sum('anuncio-visto', 'sum'),
  };
}

/** Media de segundos con el anuncio en pantalla, según acabara visto entero o cortado. */
export function adSeconds(index, slot) {
  const of = (result) => {
    const rows = rowsOf(index, 'anuncio-segundos').filter((row) => row.name === `${slot}/${result}`);
    const n = rows.reduce((total, row) => total + row.events, 0);
    return { mean: n ? rows.reduce((total, row) => total + row.sum, 0) / n : 0, n };
  };
  return { watched: of('visto'), cut: of('cortado') };
}

/** Paneles y rechazos según las monedas que tenía el niño, sumando los huecos. */
export function adByBalance(index, buckets) {
  const sum = (action, bucket) => rowsOf(index, action).filter((row) => row.name.endsWith(`/${bucket}`)).reduce((total, row) => total + row.events, 0);
  return buckets.map((bucket) => ({ bucket, offered: sum('anuncio-ofrece', bucket), declined: sum('anuncio-no', bucket) }));
}

/** Las lecciones del tutorial: inicio (2.9.0), limpieza y clínica (2026-11-10) y montar a caballo (2.13.0). */
export const LESSONS = ['inicio', 'limpieza', 'clinica', 'montar'];

/**
 * Eventos de una acción del tutorial de esa lección. Cada evento lleva la lección en el nombre; los de antes, sin
 * nombre, son de inicio, así que inicio es el total menos las demás. `n(action, name?)` cuenta eventos.
 */
export function lessonEvents(n, action, lesson) {
  if (lesson !== 'inicio') return n(action, lesson);
  return LESSONS.filter((l) => l !== 'inicio').reduce((left, l) => left - n(action, l), n(action));
}
