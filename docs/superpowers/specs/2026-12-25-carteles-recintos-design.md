# Carteles que abren las páginas de sus animales

**Estado: publicado en la 2.14.0.** Los carteles de recinto y de zona abren sus páginas del libro. Las notas fechadas recogen la preparación.

Fecha: 2026-12-25 · Versión: 2.14.0 · Aprobada por David el 2026-12-28 y programada el 2026-12-29 · Plan:
[2026-12-25-carteles-recintos.md](../plans/2026-12-25-carteles-recintos.md)

## Qué es

Al tocar el cartel redondo de un recinto se abren las páginas del libro de sus animales y, al final de cada tipo de animal,
cuántos se tienen. Los carteles de zona («Granja», «Polo», «Sabana») abren su tramo del libro. Sirve para saber quién vive ahí y
quién falta, sin ir a la tienda a buscar el libro.

Los jugadores con IA ya tocaban los carteles esperando que pasara algo (2026-12-23), y hoy la cuidadora solo echa a andar.

## Lo que decidió David (2026-12-23)

- **Cartel redondo:** solo los animales de su jaula, empezando directamente por el primero. Mismas páginas que el libro (dibujo, nombre,
  historia y monedas). Sin portada, índice, cuidadora, Luna ni otros recintos.
- **Los que faltan** salen en silueta, en su propia página.
- **Recuento por tipo:** detrás del último animal de un tipo, «3 de 5» con un dibujo por animal, en color o en silueta.
- **Cartel de zona:** su tramo del libro, desde su portadilla hasta su última página, en el orden del libro. El recuento, justo detrás del
  último animal de su especie. No se pasa a otras zonas.
- **Desde lejos:** se abre al tocarlo, sin que la cuidadora se acerque. Al cerrar, sigue en el mismo sitio.
- **Sin comprar:** también se abre, todo en silueta y el recuento a cero.
- **Todos llevan cartel, también el acuario.** El sitio lo elige David con una captura. Con una prueba que falle si falta alguno.
- **No cambia el libro de la tienda:** ni marca páginas leídas ni mueve por dónde iba. En el tutorial no se abren.
- **Estadísticas:** grupo propio `cartel`: abrir, pasar página, llegar a un recuento y cerrar, siempre con el recinto y distinguiendo
  recinto de zona.

## Qué sale en cada cartel

En el **redondo**, los animales van agrupados por tipo, como en el ejemplo de David (los 4 caballos, las 3 gallinas, el gallo). Los tipos,
por el orden en que llega el primero de cada uno; dentro de un tipo, por orden de llegada.

| Cartel | Hojas |
|---|---|
| Leones | Bills, Sasha, **recuento** |
| Establo | los 4 caballos, **recuento** · las 3 gallinas, **recuento** · el gallo, **recuento** |
| Sabana (la jaula) | jirafas, **recuento** · cebras, **recuento** · gacelas, **recuento** |
| Los demás, con un solo tipo (también el acuario) | sus animales y **recuento** |

En los de **zona**, el orden es el del libro, que en el establo y la sabana mezcla los tipos: por eso ahí un recuento puede caer entre
animales de otros tipos. El cartel de Sabana lleva la jaula de la sabana y los dos recintos de elefantes, como el capítulo del libro.

Solo hay tres carteles de zona, los de hoy. Centro, Montaña y Acuario no tienen y no se añaden.

## La hoja del recuento

- El nombre del animal, una fila con un dibujo por animal (cada uno el suyo: Gordi es Gordi) y, debajo y grande, «3 de 5».
- El dibujo, en color si se tiene y en silueta si falta. Hasta 5 en una fila, a escala entera para que se vean nítidos.
- **Sin textos nuevos:** «3 de 5» ya existe en los 18 idiomas (`book.count`), y los nombres (`animal.*`) también.
- Quien no lee tiene los dibujos.

## Cómo se comporta

- **Toque:** suena y se abre. La cuidadora se para donde esté. Si iba montada, sigue montada, como con el mapa.
- **Zona de toque:** el cartel entero y 4 px de margen. En pantalla baja (zoom 2) el disco solo ya mide 48 px. Sale del
  mapa, no del dibujo: el cartel en 3D no la cambia.
- **Qué gana si se pisan:** el orden de hoy (joystick, botones, silla del establo), después el cartel si el dedo cae encima de él, después
  animales, ardillas, pavos y tablón, y al final el margen del cartel. Así un animal pegado a la valla se sigue pudiendo tocar.
- **Recinto cerrado:** no sale «Cómpralo en la tienda» ni la cuidadora anda.
- **Durante el tutorial** (y las lecciones) el toque hace lo de hoy: la cuidadora va hacia allí.
- **Para salir:** la ✕, el botón atrás o Escape. Al volver no sale ningún anuncio, aviso ni valoración: mirar un cartel no es una pausa.
- **Al cambiar el tamaño de la pantalla** se queda en la misma hoja y no cuenta como abrirlo otra vez.

## Casos

| Caso | Qué pasa |
|---|---|
| Partida nueva | Leones, 2 de 2. Cabras, las que vengan de inicio. Lo demás, en silueta y a cero |
| Partida vieja | No se guarda nada nuevo. El libro sigue por su página y con lo leído igual que estaba |
| No ha abierto nunca el libro | Sigue sin abrirlo: el de la tienda se estrena igual |
| Página nueva sin leer | Sin el brillo ✨, y sigue pendiente en el libro |
| Zoo completo | Todo en color. No sale la contraportada: es del libro |
| Pantalla baja apaisada (568×320) | Cinco dibujos en fila y «5 de 5» sin pisarse, en los 18 idiomas |
| Árabe | La fila va de derecha a izquierda y el texto con su dirección. Las flechas, como en el libro de hoy |
| Montada en marcha / caballo volviendo solo al establo | En marcha se abre. Volviendo no: ahí no hay toques (`busyRiding`) |
| Dos toques seguidos | Se abre una sola vez |
| Deslizar el dedo | Pasa página, como en el libro. Sin flecha en los extremos |
| Libro abierto después de un cartel | El libro abre entero y por su página |

## El cartel del acuario

El mapa pone un cartel por recinto con cerca, y el acuario es un edificio: por eso no tiene. Dos sitios posibles, junto al camino de su
puerta (los dos son césped libre en el mapa de hoy):

- **A (recomendado): casilla (16, 58)**, a la derecha del camino y pegado a la puerta. Se ve a la vez que la puerta.
- **B: casilla (16, 61)**, enfrente de la farola.

David elige con una captura de cada uno. El dibujo es el delfín del letrero del edificio, en el mismo disco que los demás.

## El parque en 3D

El parque nuevo cambia el dibujo de los carteles, **no su sitio** (spec `2026-12-25-parque-3d-design.md`, en la rama del 3D). Por eso:

- Dónde se toca sale del mapa (`core/signs.ts`), no de la textura. El 3D solo cambia `Medallion.ts` y `Decor.ts`.
- El cartel del acuario dice en el mapa de qué recinto es (`pen`); los demás siguen con el más cercano.
- **Aviso para esa rama:** su spec cuenta 12 carteles y con el del acuario son **13**.
- Las siluetas y los dibujos usan los mismos del libro: cuando el libro pase a 3D, estas hojas pasan con él.

## Estadísticas (Matomo)

Grupo nuevo `cartel`. El nombre es `recinto/cabra` o `zona/granja`.

| Acción | Cuándo | Nombre | Valor |
|---|---|---|---|
| `cartel-abre` | Se abre | `recinto/cabra` | — |
| `cartel-pagina` | Se ve la página de un animal, una vez por apertura | `recinto/cabra/gordi` | — |
| `cartel-recuento` | Se llega a un recuento, una vez por apertura | `recinto/establo/gallina` | Los que tiene |
| `cartel-cierra` | Se cierra | `recinto/cabra` | Segundos abierto, sin el rato en segundo plano |

Los siete pasos: (1) avisos `sign-opened`, `sign-page`, `sign-count` y `sign-closed` en `events.ts`; (2) traducción en `GameTracker` con
prueba; (3) acciones en `CATALOG`; (4) esta tabla, y esta spec en la lista de `eventCatalog.test.ts`; (5) `tiene`: nada, no se compra nada;
(6) apartado «Carteles» en `resumen.mjs`; (7) los jugadores con IA ya llevan las estadísticas apagadas y no hay datos nuevos en su partida.

La pantalla se llama `cartel`. **No suma nada en el grupo `libro`.** Si se cierra la app con un cartel abierto, cuenta igual que la tienda y
el libro (tarea 3 del [plan de los arreglos](../plans/2026-12-23-arreglos-2-14.md)).

## Lo que elige David

1. ✅ **Sitio del cartel del acuario:** A, junto a la puerta (David, 2026-12-28, sobre una captura del zoo grande). La casilla (16, 58) es del mapa de antes: en el grande la puerta está en (19, 86) y el cartel va hacia la (22, 88).
2. ✅ **Sasha cuenta en el recuento de los leones:** «2 de 2» (decidido por David, 2026-12-25).
3. ✅ **Números de página:** se quitan en todas partes, también en los carteles de zona y en el libro de la tienda: «no hace mucha falta» (David, 2026-12-28).
4. ✅ **Qué sale:** «Granja» agrupa muchas especies y jaulas; en la jaula de las cabras, solo las cabras que se tienen y las que faltan (David, 2026-12-28). Es lo que ya dice la tabla de arriba.

## Cómo quedó (2026-12-29)

- **Se ve con la vista nueva y el zoo grande** (`?vista=b&mapa=grande`). El mapa pequeño (`zoo.tmj`) no cambia: desaparece con la 2.14.0, así
  que ahí el acuario sigue sin cartel. Los otros carteles se abren en los dos.
- **La ventana** es `SignScene`, hija de `BookScene`: las mismas hojas del libro y la del recuento. Las hojas salen de `core/signPages.ts`.
- **Dónde se toca:** `core/penSigns.ts`. Con el parque en 3D, el sitio sale de donde está dibujado el cartel (`parque.json`), que va unos píxeles
  corrido respecto al mapa; sin él, del mapa. Cambia lo escrito arriba en «El parque en 3D».
- **Cartel del acuario:** en el mapa grande, en (380, 1424), a la derecha del camino y tres casillas por debajo de la pared del edificio. Lleva
  la propiedad `pen: acuario`. Comprobado punto a punto que no pisa el arbusto ni las flores. Son **13** carteles redondos y tres de zona.
- **Su dibujo** es el retrato de Burbuja sobre el poste de los demás (`cartel_acuario.py`, en el repo privado). No hizo falta Blender. Cuando
  los delfines pasen a gris hay que repetir ese guion y `parque_grande.py`, e importar el parque.
- **Números de página:** fuera de todas las hojas. `pagePosition` ya no existe, y su prueba tampoco: la sustituye `libro.test.ts`, que
  comprueba que no sale ninguno.
- **Libro sin animales de píxeles:** mientras llegan los retratos, o si fallan, sale la figurita del animal nuevo; si tampoco está, el suelo solo.
- **Pruebas de juego** (`carteles-libro.spec.ts` y un paso nuevo en `textos-caben.spec.ts`): escritas y **sin lanzar**.
- **Pendiente, de antes de este bloque:** en el zoo grande, el cartel de los pingüinos pisa una casilla de camino (216, 1056).

## Fuera

- Enseñar con una mano que los carteles se tocan. Los jugadores con IA ya los tocan solos; si `cartel-abre` sale bajo, se piensa.
- Comprar o ir al recinto desde el cartel.
- Cambiar el orden del libro.
