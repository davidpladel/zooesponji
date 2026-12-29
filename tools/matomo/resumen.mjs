// Uso: node tools/matomo/resumen.mjs   (después de pull.mjs)
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DATA } from './config.mjs';
import { LESSONS, MIN_SAMPLE, actionTotals, adByBalance, adSeconds, adTotals, byAction, events, lessonEvents, meanText, medianText, share, table, toRows, total, truncated } from './lib.mjs';

const file = join(DATA, 'events.json');
if (!existsSync(file)) {
  console.error('No hay datos. Lanza antes: node tools/matomo/pull.mjs');
  process.exit(1);
}
const meta = existsSync(join(DATA, 'meta.json')) ? JSON.parse(readFileSync(join(DATA, 'meta.json'), 'utf8')) : {};
const report = JSON.parse(readFileSync(file, 'utf8'));
const rows = toRows(report);
const index = byAction(rows);
const actionsFile = join(DATA, 'actions.json');
const totals = actionTotals(existsSync(actionsFile) ? JSON.parse(readFileSync(actionsFile, 'utf8')) : null);
// Sin nombre: el total de la acción, que no pierde los eventos sin nombre. Con nombre: esa fila.
const n = (action, name) => (name === undefined ? total(totals, index, action) : events(index, action, name));
const of = (action) => [...(index.get(action)?.values() ?? [])];
const top = (list, key, limit = 20) => [...list].sort((a, b) => b[key] - a[key]).slice(0, limit);
const FEED = ['come', 'rechaza', 'especial'];
const feedsOf = (prefix) => FEED.reduce((sum, action) => sum + of(action).filter((r) => r.name.startsWith(`${prefix}/`)).reduce((s, r) => s + r.events, 0), 0);
const counts = (action) => new Map(of(action).map((r) => [r.name, r.events]));
const median = (action, order) => medianText(counts(action), order);
// La media de Matomo es sobre sus eventos: esa es su muestra.
const avg = (row) => (row ? meanText(row.avg, row.events) : '—');

const playerDays = n('dia');
const news = n('nuevo');
const sessions = n('inicio');
const allEvents = rows.reduce((sum, r) => sum + r.events, 0);
const lost = of('perdidos').reduce((sum, r) => sum + r.sum, 0);
const out = [];

out.push(`# Resumen de estadísticas — ${meta.date ?? 'periodo desconocido'}`, '');
if (truncated(report)) {
  out.push('> **AVISO: el informe de Matomo está incompleto** (trae una fila «Otros»/«Others» que agrupa lo que pasó del límite). Las tablas largas pueden no mostrar todas las filas.', '');
}
out.push(`Las cifras de alcance son «jugadores por día»: un jugador que juega tres días cuenta tres veces. Con menos de ${MIN_SAMPLE} en el denominador se marca «insuficiente» y no se concluye nada. En la retención, las cohortes de quienes empezaron a jugar antes de esta versión no tienen fila de «nuevos», y las más recientes salen bajas solo porque aún no han pasado los días suficientes.`, '');

out.push('## Muestra', '', table(['Dato', 'Valor'], [
  ['Jugadores nuevos', news],
  ['Jugadores por día (suma)', playerDays],
  ['Sesiones', sessions],
  ['Comidas por sesión (media)', meanText(FEED.reduce((s, a) => s + n(a), 0) / sessions, sessions)],
  ['Comidas por rato de juego (mediana, tramo)', median('rato-comidas', ['cero', '1-2', '3-5', '6-10', '11-20', '21+'])],
  ['Animales distintos por rato (mediana, tramo)', median('rato-animales', ['cero', '1', '2-3', '4-6', '7+'])],
  ['Duración del rato (mediana, tramo)', median('fin', ['<1m', '1-3m', '3-10m', '10-30m', '30m+'])],
  ['Eventos perdidos (sin red o caducados)', `${lost} frente a ${allEvents} recibidos`],
]), '');

out.push('## Versiones del juego', '', table(
  ['Versión', 'Sesiones', 'Jugadores por día'],
  // Los eventos sin nombre (versiones anteriores) no salen en el informe plano: son el total menos los que llevan versión.
  [
    ...[...new Set([...of('inicio'), ...of('dia')].map((r) => r.name).filter(Boolean))].sort().map((v) => [v, n('inicio', v), n('dia', v)]),
    ['(anterior, sin versión)', ...['inicio', 'dia'].map((action) => n(action) - of(action).filter((r) => r.name).reduce((sum, r) => sum + r.events, 0))],
  ],
), '');

out.push('## Animales: quién gusta más entre quienes lo tienen', '', table(
  ['Animal', 'Le dan de comer (de quienes lo tienen)', 'Comidas', 'Ventanas', 'Ventanas vacías'],
  top(of('tiene-animal').map((r) => ({ name: r.name, owners: r.events, fed: n('dia-animal', r.name), feeds: feedsOf(r.name) })), 'fed', 80)
    .map((a) => [a.name, share(a.fed, a.owners), a.feeds, n('ventana', a.name), n('ventana-vacia', a.name)]),
), '');

out.push('## Comidas: cuáles se usan más', '', table(
  ['Comida', 'La usan (de los jugadores del día)'],
  top(of('dia-comida'), 'events').map((r) => [r.name, share(r.events, playerDays)]),
), '');

out.push('## Combinaciones animal y comida más repetidas', '', table(
  ['Reacción', 'Animal / comida', 'Veces'],
  top(FEED.flatMap((action) => of(action).map((r) => ({ action, ...r }))), 'events', 25).map((r) => [r.action, r.name, r.events]),
), '');

const pens = [...new Set([...of('tiene-recinto'), ...of('cerca-cerrado'), ...of('toca-cerrado')].map((r) => r.name))];
out.push('## Recintos: visitados, alimentados y deseados', '', table(
  ['Recinto', 'Lo visitan (de quienes lo tienen)', 'Comidas', 'Se acercan estando cerrado', 'Lo tocan estando cerrado', 'Intentos sin monedas'],
  pens.map((pen) => [pen, share(n('dia-recinto', pen), n('tiene-recinto', pen)), feedsOf(pen), n('cerca-cerrado', pen), n('toca-cerrado', pen), n('sin-monedas', pen) + n('sin-monedas', `extra-${pen}`)]),
), '');

out.push('## Libro', '', table(['Dato', 'Valor'], [
  ['Abren el libro (de los jugadores del día)', share(n('dia-pantalla', 'libro'), playerDays)],
  ['Aperturas', n('abre')],
  ['Páginas leídas por apertura (mediana, tramo)', median('libro-fin', ['cero', '1', '2-3', '4-7', '8+'])],
]), '', table(
  ['Página', 'Leída (veces)', 'Segundos (media)', 'Hojeada', 'Vista bloqueada'],
  top([...new Set([...of('lee'), ...of('hojea'), ...of('bloqueada')].map((r) => r.name))].map((name) => ({ name, events: n('lee', name), seen: n('lee', name) + n('hojea', name) + n('bloqueada', name) })), 'seen', 80)
    .map((p) => [p.name, p.events, avg(index.get('lee')?.get(p.name)), n('hojea', p.name), n('bloqueada', p.name)]),
), '');

const drops = FEED.reduce((s, a) => s + n(a), 0) + n('fuera');
out.push('## Tropiezos', '', table(['Dato', 'Valor'], [
  ['Comidas soltadas fuera del animal', share(n('fuera'), drops)],
  ['Ventanas de comer cerradas sin dar nada', share(n('ventana-vacia'), n('ventana'))],
  ['Visitas a la tienda sin comprar', share(n('tienda-sin-compra'), n('tienda-fin'))],
  ['Veces que se pisó la tienda cerrada', n('tienda-cerrada')],
]), '');

const STEPS = ['primer-paso', 'primer-toque-animal', 'primera-ventana', 'primera-comida', 'tienda-abierta', 'primera-tienda', 'primera-compra', 'primer-libro', 'libro-completo', 'zoo-completo'];
out.push('## Embudo de inicio', '', table(
  ['Paso', 'Llegan (de los nuevos)', 'Minutos de juego hasta llegar (media)'],
  STEPS.map((step) => [step, share(n(step), news), avg(index.get(step)?.values().next().value)]),
), '');

out.push('## Retención por semana de inicio', '', table(
  ['Semana', 'Nuevos', 'Vuelven día 1+', 'Vuelven día 7+', 'Vuelven día 30+'],
  of('nuevo').sort((a, b) => a.name.localeCompare(b.name)).map((r) => [r.name, r.events, share(n('vuelve-d1', r.name), r.events), share(n('vuelve-d7', r.name), r.events), share(n('vuelve-d30', r.name), r.events)]),
), '');

// Tutorial (desde la 2.9.0): se ofrece al empezar; se aprende entonces o luego desde Ajustes. Desde el 2026-11-10 hay
// lecciones (inicio, limpieza, clínica y, desde la 2.13.0, montar): cada evento lleva la lección en el nombre; los de
// antes, sin nombre, son de inicio (`lessonEvents` de lib.mjs).
const byLesson = (action, lesson) => lessonEvents(n, action, lesson);
const LESSON_STEPS = {
  inicio: ['moverse', 'tocar-animal', 'arrastrar-comida', 'monedas', 'tienda'],
  limpieza: ['limpieza/tocar-animal', 'limpieza/cacahuete', 'limpieza/cepillo', 'limpieza/jabon', 'limpieza/agua', 'limpieza/toalla'],
  clinica: ['clinica/tocar-animal', 'clinica/comida', 'clinica/cruz', 'clinica/cama', 'clinica/volver', 'clinica/curar'],
  montar: ['montar/silla', 'montar/bajar'],
};
out.push('## Tutorial', '', 'Por lección (inicio, limpieza, clínica, montar). El aviso de inicio sale al empezar; los otros, al salir de la tienda con el recinto de barro, la clínica o el establo (o al rato de empezar si ya los tenía).', '', table(
  ['Dato', ...LESSONS],
  [
    ['Se ofrece', ...LESSONS.map((l) => byLesson('tutorial-ofrece', l))],
    ['Dicen que sí (de los ofrecidos)', ...LESSONS.map((l) => share(byLesson('tutorial-aprende', l), byLesson('tutorial-ofrece', l)))],
    ['Se lo saltan (de los ofrecidos)', ...LESSONS.map((l) => share(byLesson('tutorial-salta', l), byLesson('tutorial-ofrece', l)))],
    ['Desde Ajustes', ...LESSONS.map((l) => byLesson('tutorial-menu', l))],
    ['Lo terminan (de los que lo empiezan)', ...LESSONS.map((l) => share(byLesson('tutorial-fin', l), byLesson('tutorial-aprende', l) + byLesson('tutorial-menu', l)))],
  ],
), '', 'Cada paso: cuántas veces se llega a él y cuántas se deja la lección justo ahí.', '', table(
  ['Paso', 'Llegan', 'Lo dejan aquí'],
  LESSONS.flatMap((l) => LESSON_STEPS[l]).map((step) => [step, n('tutorial-paso', step), n('tutorial-deja', step)]),
), '', 'Para practicar: animal ensuciado o puesto malito por la lección, o ya lo estaba («ya-estaba»).', '', table(
  ['Lección', 'Preparado', 'Ya estaba'],
  ['limpieza', 'clinica'].map((l) => [l, of('tutorial-prepara').filter((r) => r.name.startsWith(`${l}/`)).reduce((s, r) => s + r.events, 0) - n('tutorial-prepara', `${l}/ya-estaba`), n('tutorial-prepara', `${l}/ya-estaba`)]),
), '');

// Ayudas para llegar a la tienda y dar de comer sin leer (2026-11-08): si se usan.
out.push('## Ayudas sin palabras', '', table(['Dato', 'Valor'], [
  ['Botón de la tienda: saca las huellas', n('boton-tienda', 'huellas')],
  ['Botón de la tienda: vuelve a sacar las huellas (tutorial)', n('boton-tienda', 'otra-vez')],
  ['Botón de la tienda: apaga las huellas', n('boton-tienda', 'apagar')],
  ['Botón de la tienda: la cuidadora va andando', n('boton-tienda', 'andando')],
  ['Comida tocada sin arrastrar (la mano lo enseña), por ventana de comer', share(n('pista-arrastrar'), n('ventana'))],
  ['Botón de la clínica: la cuidadora va andando', n('boton-clinica', 'andando')],
]), '');

// Cerdos, limpieza y clínica (2026-11-09). «limpia-deja» lleva el paso al final del nombre: recinto/animal/paso.
const CLEAN_STEPS = ['cacahuete', 'cepillo', 'jabon', 'agua', 'toalla'];
const leftAt = (step) => of('limpia-deja').filter((r) => r.name.endsWith(`/${step}`)).reduce((sum, r) => sum + r.events, 0);
out.push('## Cuidados', '', table(['Dato', 'Valor'], [
  ['Tienen la clínica (jugadores por día)', n('tiene-extra', 'edificio/clinica')],
  ['Compras de la clínica', n('compra', 'edificio/clinica')],
  ['Puerta de la clínica pisada sin tenerla', n('clinica-cerrada')],
  ['Charcos que se ponen de barro', n('barro')],
  ['Animales que se manchan', n('mancha')],
  ['Limpiezas acabadas (de las abiertas)', share(n('limpia'), n('limpia-abre'))],
  ['Animales que se ponen malitos', n('enferma')],
  ['«¡Puaj!» (comida a un malito)', n('puaj')],
  ['Cruz tocada para ir a la clínica', n('cruz')],
  ['Entradas en la clínica', n('clinica-abre')],
  ['Curas acabadas (de las abiertas)', share(n('cura'), n('cura-abre'))],
]), '', 'Limpiezas dejadas a medias, por el paso en que se quedaron: si se atascan siempre en el mismo, es que no se entiende.', '', table(
  ['Paso', 'Dejadas ahí'],
  CLEAN_STEPS.map((step) => [step, leftAt(step)]),
), '');

// Acuario (2.13.0, spec 2026-12-19): de quienes lo tienen, si entran y con qué juegan.
const playsWith = (toy) => of('delfin-juega').filter((r) => r.name.endsWith(`/${toy}`)).reduce((sum, r) => sum + r.events, 0);
out.push('## Acuario', '', 'Desde la 2.13.0. La compra y lo que se tiene salen como un recinto más (`acuario/…`). Solo cuentan quienes lo tienen.', '', table(['Dato', 'Valor'], [
  ['Tienen el acuario (jugadores por día)', n('tiene-recinto', 'acuario')],
  ['Compras del acuario', n('compra', 'acuario/burbuja')],
  ['Puerta del acuario pisada sin tenerlo', n('acuario-cerrado')],
  ['Entradas en el acuario', n('acuario-entra')],
  ['Cristal abierto (de las entradas)', share(n('cristal-abre'), n('acuario-entra'))],
  ['Toques en el agua (un delfín se acerca)', n('agua-toca')],
  ['Pescados atrapados', n('delfin-come')],
  ['Juegos con la pelota', playsWith('pelota')],
  ['Saltos por el aro', playsWith('aro')],
  ['Segundos delante del cristal (media)', avg(index.get('cristal-fin')?.get('delfines'))],
]), '');

// Caballos (2.13.0, spec 2026-12-19): de quienes tienen el establo, si montan, por dónde y cuánto rato.
const mountsBy = (via) => of('monta').filter((r) => r.name.endsWith(`/${via}`)).reduce((sum, r) => sum + r.events, 0);
out.push('## Montar a caballo', '', 'Desde la 2.13.0. Solo cuentan quienes tienen el establo. Los visitantes que montan no se cuentan (es decorado).', '', table(['Dato', 'Valor'], [
  ['Tienen el establo (jugadores por día)', n('tiene-recinto', 'establo')],
  ['La mano enseñó la silla', n('silla-pista')],
  ['Se sube desde la comida', mountsBy('comida')],
  ['Se sube desde la valla', mountsBy('valla')],
  ['Se baja al acabar los 10 minutos', n('desmonta', 'tiempo')],
  ['Se baja con el botón', n('desmonta', 'boton')],
  ['Cambia de caballo', n('desmonta', 'cambio')],
  ['Minutos montada (media, al acabar el tiempo)', avg(index.get('desmonta')?.get('tiempo'))],
  ['Minutos montada (media, con el botón)', avg(index.get('desmonta')?.get('boton'))],
]), '');

// Parque (2.13.0, spec 2026-12-19): ardillas y pavos reales tocados (lo que hacen solos no se cuenta).
const coinsOf = (name) => (index.get('pavo-toca')?.get(name)?.sum ?? 0);
out.push('## Ardillas y pavos reales', '', 'Desde la 2.13.0. Salen en todas las partidas. Solo cuenta lo que toca el niño.', '', table(['Dato', 'Valor'], [
  ['Toca una ardilla', n('ardilla-toca')],
  ['Toca un pavo y le da grano (moneda)', n('pavo-toca', 'grano')],
  ['Toca un pavo antes de 2 minutos (solo la cola)', n('pavo-toca', 'cola')],
  ['Monedas de los pavos', coinsOf('grano')],
]), '');

// Luna (2.14.0, spec 2026-12-26-luna-3d).
out.push('## Luna', '', 'Desde la 2.14.0. Solo puede tocarla quien la ha comprado (`tiene`: `luna`).', '', table(['Dato', 'Valor'], [
  ['Toca a Luna en el parque', n('luna-toca')],
]), '');

out.push('## Mapa del zoo', '', 'Desde la 2.13.0. El botón del mapa sale desde el principio. «Va a» cuenta los toques en un sitio del mapa (la cuidadora va andando).', '', table(['Dato', 'Valor'], [
  ['Abre el mapa', n('plano-abre')],
  ...[...(index.get('plano-abre')?.keys() ?? [])].filter(Boolean).sort().map((from) => [`… con ${from === 'boton' ? 'el botón' : `el ${from}`} (desde la 2.14.0)`, n('plano-abre', from)]),
  ['Lo cierra sin elegir sitio', n('plano-cierra')],
  ['Toca un sitio y va', n('plano-va')],
  ['Se abre solo al comprar', n('plano-compra')],
  ['Toca un recinto que parpadea', n('plano-compra-va')],
]), '', table(['Va a', 'Veces'], [...(index.get('plano-va')?.keys() ?? [])].sort().map((name) => [name, n('plano-va', name)])), '');

// Carteles de los recintos y de las zonas (2.14.0, spec 2026-12-25-carteles-recintos-design).
const signOpens = [...(index.get('cartel-abre')?.keys() ?? [])].sort();
const signKind = (kind) => signOpens.filter((name) => name.startsWith(`${kind}/`)).reduce((sum, name) => sum + n('cartel-abre', name), 0);
out.push('## Carteles', '', 'Desde la 2.14.0. Al tocar el cartel de un recinto o de una zona se abren las hojas de sus animales. Cada hoja cuenta una vez por apertura.', '', table(['Dato', 'Valor'], [
  ['Abre el cartel de un recinto', signKind('recinto')],
  ['Abre el cartel de una zona', signKind('zona')],
  ['Hojas de animal vistas', n('cartel-pagina')],
  ['Llega al recuento («3 de 5»)', n('cartel-recuento')],
]), '', table(['Cartel', 'Veces', 'Segundos abierto (media)'], signOpens.map((name) => [name, n('cartel-abre', name), avg(index.get('cartel-cierra')?.get(name))])), '');

const AD_SLOTS = ['tienda', 'pausa'];
// Los tramos de `coinsBucket` del juego (src/core/eventCatalog.ts).
const AD_BALANCES = ['0-19', '20-49', '50-149', '150-399', '400-899', '900-1599', '1600+'];
out.push('## Anuncios', '', 'Solo Android. El dinero real no sale aquí: los ingresos están en el panel de AdMob. «Sin anuncio listo» dice cuántas veces tocaba ofrecer uno y Google no había dado ninguno.', '', table(
  ['Hueco', 'Paneles', 'Aceptados', 'Rechazados (X)', 'Vistos enteros (de los aceptados)', 'Cortados', 'Fallos', 'Sin anuncio listo', 'Monedas repartidas'],
  AD_SLOTS.map((slot) => {
    const a = adTotals(index, slot);
    return [slot, a.offered, share(a.accepted, a.offered), share(a.declined, a.offered), share(a.watched, a.accepted), a.cut, a.failed, a.empty, a.coins];
  }),
), '', 'Segundos con el anuncio en pantalla, de media. Si los vistos enteros duran mucho más que el propio anuncio, a los niños les cuesta cerrarlo.', '', table(
  ['Hueco', 'Vistos enteros', 'Cortados'],
  AD_SLOTS.map((slot) => {
    const s = adSeconds(index, slot);
    return [slot, meanText(s.watched.mean, s.watched.n), meanText(s.cut.mean, s.cut.n)];
  }),
), '', table(
  ['Monedas que tenía', 'Paneles', 'Rechazados (X)'],
  adByBalance(index, AD_BALANCES).map((row) => [row.bucket, row.offered, share(row.declined, row.offered)]),
), '');

// Aviso para actualizar (spec 2026-11-19-actualizacion-obligatoria). Solo Android, desde la 2.11.0.
const UPDATE_KINDS = ['pequena', 'grande', 'rota'];
out.push('## Avisos para actualizar', '', 'Solo Android, desde la 2.11.0. «Obligadas» es la ventana de Play que no deja seguir (la grande a la tercera, o la rota); «Fallos», cuando Play cancela o falla. Muchos fallos con pocas aceptadas: la gente se queda atascada.', '', table(
  ['Tipo', 'Avisos', 'Actualizar', '«Luego»', 'Obligadas', 'Fallos'],
  UPDATE_KINDS.map((kind) => {
    const offered = n('actualizacion-ofrece', kind);
    return [kind, offered, share(n('actualizacion-acepta', kind), offered), share(n('actualizacion-luego', kind), offered), n('actualizacion-obliga', kind), n('actualizacion-fallo', kind)];
  }),
), '');
// Valoración en Play (spec 2026-11-21-valoracion-en-play). Solo Android, desde la 2.11.0.
out.push('## Valoración en Play', '', 'Solo Android, desde la 2.11.0. «Solicitadas» son las veces que el juego llamó a la API de reseñas de Google; la API no dice si salió la tarjeta ni si se valoró (eso se mira en Play Console). Comparar las solicitadas del intento 1 con los jugadores nuevos da el alcance real (estimado: en torno al 30 %).', '', table(
  ['Intento', 'Solicitadas', 'Fallos'],
  ['1', '2'].map((attempt) => [attempt, n('valoracion-solicitada', attempt), n('valoracion-fallo', attempt)]),
), '');
// Guardado de la partida (2.14.0, spec 2026-12-29-guardado-seguro). Una vez por motivo y sesión.
const SAVE_TROUBLES = { copia: 'Se abrió la segunda copia', arreglada: 'Se salvó una partida dañada', perdida: 'No se pudo aprovechar nada', 'sin-leer': 'El móvil no dejó leer', 'sin-guardar': 'Un guardado falló (se reintenta)' };
out.push('## Partidas guardadas', '', 'Desde la 2.14.0. Sesiones en las que pasó algo con el guardado. Lo normal es que salga casi todo a cero; «No se pudo aprovechar nada» es un niño que ha perdido su partida.', '', table(
  ['Qué pasó', 'Sesiones'],
  Object.entries(SAVE_TROUBLES).map(([kind, label]) => [label, n('guardado-fallo', kind)]),
), '');
// Móvil sin sitio (2.14.0, misma spec). Solo Android.
out.push('## Móvil sin sitio para guardar', '', 'Desde la 2.14.0. Sin sitio no se puede jugar. Si «Ya hay sitio» queda muy por debajo de «Sale la pantalla», hay niños que se quedan sin jugar.', '', table(
  ['Qué pasó', 'Veces'],
  [['Sale la pantalla', n('espacio-lleno')], ['Pulsa «mirar otra vez»', n('espacio-otra-vez')], ['Ya hay sitio', n('espacio-libre')]],
), '');
writeFileSync(join(DATA, 'resumen.md'), `${out.join('\n')}\n`);
console.log('Resumen escrito en tools/matomo/data/resumen.md');
