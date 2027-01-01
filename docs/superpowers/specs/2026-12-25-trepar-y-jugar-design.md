# Cabras que trepan y pandas que juegan

**Estado: publicado en la 2.14.0.** Los animales suben por su cuenta. La reacción al toque queda para otra versión. Las notas fechadas recogen la preparación.

> Escrita el 2026-12-25 leyendo el código, sin tocar el juego. Va después de poner el zoo grande (`2026-12-25-parque-3d-design.md`, «El zoo grande»).
> **Pedido por David:** relieve de montaña para que las cabras suban; y para los pandas, bambú y cosas para que jueguen y suban. **Los números son propuesta.**

**No entra:** que el niño los haga subir tocando la montaña, ni que suban los visitantes o la cuidadora. Solo se ve con los animales en 3D; con los de siempre, nadie sube.

## Qué hacen

| Dónde | Quién | Qué se ve | Cuántos a la vez |
|---|---|---|---|
| Montaña, seis repisas | Cabras | Saltan de repisa en repisa por dos caminos: por la izquierda hasta la cima y por la derecha hasta la mitad. Arriba descansan, rumian y se rascan | 3 de 5, una por repisa |
| Tronco sobre piedras | Cabras y pandas | Suben de un salto o trepando, lo cruzan y bajan por el otro lado | 1 |
| Tarimas | Pandas | Suben andando por la rampa, trepan por el tronco a la de arriba y se sientan | 2 de 3, uno por tarima |
| Columpio | Pandas | Se sientan y se balancean unos segundos | 1 |
| Pelota de bambú | Pandas | Van hacia ella, la empujan y rueda un trecho corto; la siguen una o dos veces | 1 |
| Cueva | Cabras | Se tumban o descansan en la boca, sobre la paja, sin meterse detrás del dibujo | 1 |

Al ir a algún sitio, una cabra elige subir una vez de cada tres, y un panda, jugar una de cada tres. Arriba están de 8 a 20 segundos. Siempre queda alguien abajo.

## Dibujos: valen los que hay

- **Cabras:** `brinco` para saltar (el dibujo, movido en arco de un sitio al otro en unos 350 ms); arriba, `quieto`, `rumia`, `rasca`, `bosteza` y `guino`. Arriba no se hace `topetazo`, `bala` ni `brinco` en el sitio: se saldrían de la repisa.
- **Pandas:** `anda-lado` y `anda-subiendo` por la rampa y el tronco; `quieto` (ya sale sentado) en las tarimas y en el columpio; `anda-lado` para empujar la pelota. Nada de `rueda`, `espalda` ni gesto propio encima de algo.
- **Hay que preparar en Blender (piezas, no animales):** el asiento del columpio aparte de su armazón, para que se mueva; y la pelota en 8 giros.
- **Mejoras para más adelante, si a David le sabe a poco:** cabra tumbada en la cima y panda abrazado a un poste. Serían dos gestos nuevos por aspecto (3 cabras y 3 pandas o más), con su turno de Blender.

## Cómo

- **Los sitios salen de la pieza:** `repisas.json` (repo privado) da, por pieza, cada repisa con su x, su fondo, su altura y su ancho. Se copian a `data/perches.ts` con lo que falta: por dónde se entra desde el suelo y qué repisa lleva a cuál.
- **Lógica pura en `core/perch.ts`,** como `core/swim.ts` para nadar: quién sube, por dónde, cuándo baja y cuántos caben. `Pens.ts` solo la llama.
- **Altura:** el animal guarda su punto del suelo y, aparte, cuánto está subido. La altura va de pie: no se aplasta con la vista. Se pinta delante de la pieza y detrás de lo que esté más cerca. Su sombra va en la repisa, pequeña.
- **La pieza sigue bloqueada para todos.** Quien sube deja de contar para los empujones del suelo, y su sitio de bajada queda reservado.
- **Tocarlo arriba:** el dedo acierta donde se le ve, no en el suelo de debajo (`residentAt` tiene en cuenta la altura).

## Casos

1. **Lo llaman para comer, curar o bañar y está arriba:** baja enseguida, por el camino más corto y en menos de 2 segundos. La cuidadora va al sitio por donde baja, como hoy con los que nadan (`meetingPoint`). Si el niño se arrepiente, no se queda a medias: acaba de bajar.
2. **Se pone malito arriba:** baja y no vuelve a subir hasta curarse.
3. **Dos quieren lo mismo:** el sitio se reserva al decidir, no al llegar. El segundo hace otra cosa.
4. **Uno sube y otro baja:** en cada repisa cabe uno. Si la siguiente está ocupada, se queda donde está; si pasa 5 segundos sin poder seguir, baja por el otro lado o se da la vuelta. El que baja a comer pasa siempre.
5. **Nadie se queda arriba para siempre:** al cumplir su tiempo baja. Si por lo que sea lleva 40 segundos, baja sí o sí.
6. **El tutorial:** mientras dura, nadie sube ni juega.
7. **Se cierra el juego con alguien arriba:** no se guarda. Al volver, todos están en el suelo. Las partidas viejas no cambian.
8. **El niño compra otra cabra o panda:** aparece en el suelo.
9. **Jaula lejos de la pantalla:** no gasta. Al volver a verse, cada uno está en un sitio válido.
10. **La pelota:** se queda dentro de la jaula, sin meterse en el agua, en la puerta ni detrás de una pieza. Si no tiene salida, vuelve sola a su sitio cuando no se ve.
11. **«Reducir movimiento» en el móvil:** suben y bajan, pero el columpio está quieto y la pelota no rueda.
12. **Dormir:** en el juego nadie duerme de noche. Descansar arriba es `quieto` y `bosteza`.

## Pruebas

- **Unitarias (`perch.test.ts`), con reloj y azar fijos:** una por caso. Además, una hora simulada de las dos jaulas llenas: nadie se queda arriba más de 40 segundos, nadie comparte repisa y todos acaban en el suelo libre, fuera de agua y rocas.
- **De los datos:** desde cada repisa se llega al suelo; cada bajada cae en suelo libre del mapa; ningún gesto de arriba está en la lista de prohibidos.
- **De juego (Playwright, solo lo nuevo):** cabra en la cima, se toca, baja y come; panda en el columpio que se cura; tocar la montaña vacía no hace nada raro; móvil bajo apaisado, 844×390.
- **La valida David** jugando.

## Estadísticas (Matomo)

Ningún evento nuevo: el niño no toca nada distinto y no se compra nada. Dar de comer o curar a quien estaba arriba cuenta como siempre.

## Orden

1. `core/perch.ts` con sus pruebas, y la montaña de las cabras. Se enseña a David.
2. Tronco y cueva.
3. Tarimas de los pandas.
4. Columpio y pelota, cuando estén sus piezas en Blender.

## Dudas para David

- **¿Que suban también si el niño toca la montaña o el columpio?** Contestado (David, 2026-12-28): sí, en una versión posterior, con su evento. Aprobado cómo suben y juegan ahora.

## Estado (2026-12-26)

**Hecho en el zoo grande, que aquel día aún estaba apagado:** montaña, cueva y tronco de las cabras; tarimas y tronco de los pandas; y la roca de los leones, que se añadió
porque David la pidió («cueva o roca alta a la que subirse a tumbarse»). Láminas en el repo privado: `laminas/propuestas/trepar-{cabras,leon,panda}.png`.

**Columpio y pelota de los pandas, hechos:** reglas en `core/toys.ts` y dibujo en `world/PandaToys.ts`. El asiento se mece con el panda encima y se para solo.
La pelota tiene ocho giros; el panda la empuja una vez y va detrás una o dos más. Nunca acaba en el agua, en la puerta ni detrás de una pieza.

**Cambios sobre lo escrito arriba:**
- Las ganas de subir van con su propio reloj (de 12 a 37 segundos desde que baja), no «una vez de cada tres».
- Quien baja y encuentra a otro en su camino hace que se levante y baje él primero. Nadie se da la vuelta por el otro lado.
- Si se llama a uno a mitad de una rampa, se gira ahí mismo; a mitad de un salto, lo acaba. Tarda algo más de 2 segundos en el peor caso.
- El león se sienta en la losa y la cabra descansa de pie en la cueva: tumbados no hay dibujo. Serían hojas nuevas.

**Pruebas:** `perch.test.ts` (una por caso y una hora simulada por jaula) y `trepar.spec.ts` (cabra que baja a comer, león y panda).
Del columpio y la pelota: `toys.test.ts` (600 empujones en la jaula de verdad) y, en `trepar.spec.ts`, columpiarse y bajar al llamarlo, empujar la pelota y «reducir movimiento».
Sin prueba de juego propia: curar o bañar a quien está arriba (usa la misma llamada que darle de comer).
