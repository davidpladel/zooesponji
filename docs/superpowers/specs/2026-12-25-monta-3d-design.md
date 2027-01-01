# Montar a caballo en 3D

**Estado: publicado en la 2.14.0.** La cuidadora y los visitantes montan con los dibujos en 3D. Las notas fechadas recogen la preparación.

> Escrita el 2026-12-25 leyendo el código y los modelos, sin Blender y sin tocar el juego. La monta en 3D la pide David; **el cómo es propuesta** y lo
> aprueba viendo una lámina quieta (paso 1). Sigue a `2026-12-24-animales-3d-design.md` (bloque 8, caballos). Los números de postura y de
> imagen están calculados a mano: se comprueban y se afinan en la lámina.

## Qué se quiere

Que al subirse al caballo siga siendo **el mismo caballo**: mismo dibujo, mismo tamaño y mismo sitio, con la cuidadora 3D encima. Hoy se cambia por el dibujo de
siempre, de 32 px, y se ve encoger.

**Entra:** la cuidadora en los cuatro caballos, silla, riendas, subir, bajar, esperar, y el hueco para que monte un visitante.
**No entra:** rehacer los caballos, cambiar lo que dura el paseo o por dónde pasa el caballo (la velocidad y el trote, en `2026-12-25-correr-y-trotar-design.md`), ni los dos fallos viejos de la monta (abajo). Tampoco los modelos de los
visitantes: son de su sesión («Visitantes en 3D»).

## Cómo funciona hoy

| Qué | Dónde | Cómo |
|---|---|---|
| El conjunto | `world/Mount.ts` | Un caballo con alguien encima. Quien lo mueve no sabe que va a caballo (`Walker`) |
| Dibujo montado | `syncDrawn` | Una hoja con caballo y persona juntos, 32×48, cuatro lados. Copia sitio y paso del caballo |
| Sin ese dibujo | `seat` | Por capas: caballo del pack y la mitad de arriba de la persona |
| Caballo en 3D | `Mount`, línea 52 | Apagado a propósito: pasa `null` a `createAnimal` |
| Cuidadora | `WorldScene.mount`, `dismount`, `leaveHorse` | El caballo llega en 0,5 s como mucho, ella salta (0,32 s) y monta 10 minutos |
| Se baja y él espera | `leaveHorseAtDoor`, `parkHorse` | En la puerta de recintos y edificios, y en la comida o la tienda. Vuelve a subir sola |
| Visitantes | `Pens.startRides`, `stepRides` | Suben al caballo libre más cercano, 8 segundos, dentro del establo |
| Rutas | `WorldScene.pathTo` | A caballo no ataja en diagonal, porque su dibujo es de cuatro lados |
| Lección | `TutorialScene` (`montar`) | Silla, subir, botón, bajar. Solo mira si se está montando: no le afecta el dibujo |

Velocidades de hoy (px por segundo; las nuevas, en la spec de correr): a pie 64, montada 102, de vuelta al establo 128, visitante 14.

## La idea: el jinete, en una hoja aparte

El caballo usa **su hoja de paseo de siempre**. Encima va otra hoja con la persona, la silla y las riendas, **ya recortada por donde el caballo la tapa**: la pierna de
allá, y el cuerpo detrás del cuello cuando viene de frente. El recorte lo hace Blender: el caballo está en la escena, pero deja un hueco (`holdout`) en vez de pintarse.

Vale una sola hoja por persona porque los cuatro caballos comparten cuerpo, cuello, cabeza y pasos (`comun-3d/equino.py`): solo cambian colores, crin y flequillo. El recorte se
hace con lo que tienen en común, **sin la crin**. Riesgo: que la persona pise unos mechones de la crin larga (Canela y Tizón). Se mira en la lámina, en los cuatro.

| Opción | Hojas | Dibujos | Memoria al montar, además del caballo suelto |
|---|---|---|---|
| **Jinete aparte (propuesta)** | 1 por persona: 18 | 50 la cuidadora y 5 cada visitante: 135 | **4,1 MB** la cuidadora; 0,4 MB cada visitante |
| Caballo y jinete juntos | 1 por persona y caballo: 72 | 3.240 | Unos 5,6 MB por pareja (dibujos de 176 px) |

Cuentas: lado × lado × 4 × dibujos, con el jinete a 144 px. La hoja de paseo de un caballo son 8,6 MB y ya está cargada cuando el establo está cerca; **lejos se
suelta, así que la monta tiene que sujetarla**. Las 18 personas son la cuidadora y los 17 visitantes que montan de `2026-12-25-visitantes-3d-design.md`.

**A los visitantes les bastan 5 dibujos,** uno por vista, como ya calcula su spec: van a 14 px por segundo y el lomo casi no se mueve (0,3 px). El vaivén lo pone el juego. La
cuidadora va siete veces más deprisa y se la mira todo el rato: ella sí lleva un dibujo por paso, con coleta y botes.

## Medidas

Las hojas de paseo de los caballos salen con la cámara a 24° y 20 px por unidad; en el juego, 1 unidad del caballo son **6,667 px del mundo** (39 px de alto). La cuidadora se
dibuja a 7,5. Para que mida lo mismo a pie que montada, entra en la escena del caballo a escala **1,125**.

La vista B del parque (suelo al 68 %) no cambia nada de esto: los animales se quedan a 24° y el jinete también. Las posiciones las lleva el juego.

### Asiento y postura (acuerdo con «Visitantes en 3D»)

En unidades del caballo, que mira a -y, con el suelo en z = 0. Se mueven con el lomo en cada paso.

| Punto | Sitio (afinado en la lámina, 2026-12-26) |
|---|---|
| Cadera (punto medio entre los muslos) | (0, 0,60, 3,50) |
| Rodillas | (±1,02, 0,05, 3,26) |
| Tobillos | (±1,13, 0,22, 2,50) |
| Manos, con las riendas | (±0,50, -0,32, 4,20) |

- Espalda recta y cabeza al frente. Con las piernas cortas: misma cadera, y manos y pies hasta donde lleguen.
- Los visitantes también se dibujan a 7,5 px por unidad, cada uno ya a su tamaño: escala **1,125 para todos**, niños incluidos.
- Cada modelo ofrece una función que lo coloca con cadera, manos, rodillas y pies dados, sin escena ni cámara. El asiento, la silla, las riendas y el recorte están una sola
  vez, en `comun-3d/montar.py` (repo privado).
- **Lo que llevan:** bastón, abanico y peluche no salen montados (las manos van en las riendas). Se quedan los moños, la melena con volumen, el collar y la falda de `duo-mujer`, la falda de `duo2-lunares`, la falda de vuelo y la melena suelta de `volantes`, el gorro de `sofi`, el chaquetón abierto de `mayores-el`, la bufanda gorda de `mayores-ella`, y los vestidos de `laila`, `amara` y `grupo-nina`, abiertos a los lados de la silla. Mirar que no atraviesen ni la silla ni el caballo.
- La función que coloca a los visitantes **todavía no existe**: la hace su sesión en `art-work/visitantes-3d/`. `montar.py` empieza solo con la cuidadora.
- **El más bajo** (`grupo-nino`, 19 px) y los más altos (`kofi`, `grupo-hombre` y `duo-hombre`, 40) se miran en su lámina: son los que peor pueden caer en la silla.
- Un grupo de cuatro (`grupo-*`) va siempre junto. Quién sube y quién espera lo lleva la sesión de visitantes en `VisitorCrowd`. También las parejas `duo-*`, `duo2-*` y `mayores-*`. La lista de los 17, en su spec. `par-alto` y `par-bajo` son cuidadores y no montan.
- `iker` también monta: su silla de ruedas lo espera junto a la valla, y al bajar aparece otra vez en ella (lo dice su spec).
- **Estado:** aceptado por su sesión el 2026-12-25 (puntos, escala y función que lo coloca). Lo que se afine en la lámina se apunta aquí.

Silla de cuero marrón con manta verde, como la camisa. Riendas del hocico a las manos, con la caída justa para que se vean a tamaño de juego. Sin estribos si no se
distinguen. La silla de la valla y la del botón siguen como están.

## Dibujos

`monta-cuidadora`, a **144 px** (a 120 se cortaba la coleta). Los visitantes, `monta-<nombre>` (`monta-amara`…), solo con los cinco `pie-*`. Si con los de 40 px no queda
margen, todos los visitantes a 144 px (0,4 MB cada uno); que no se corte nada en ninguna vista:

| Dibujos | Cuántos | Para qué |
|---|---|---|
| `trota-{abajo,lado,arriba,bajando,subiendo}0-7` | 40 | Los mismos nombres que el caballo al trote: van a la vez, sin cuentas aparte |
| `pie-{…}0` | 5 | Parada, mirando hacia donde iba |
| `silla-{…}0` | 5 | La silla vacía, para el caballo que la espera |

Ocho direcciones, como el paseo: la derecha es la izquierda del revés. El nombre no empieza por `cuidadora-` porque esas hojas se cargan al arrancar (`atStart3d`), y esta solo
hace falta con el establo.

**Vida sin más dibujos:** parada, los dos respiran a la vez (se estiran un 1 %). El caballo montado no hace gestos.

### Trote

**Decidido por David:** a caballo se va mucho más rápido y trotando. Cada caballo lleva una hoja `caballo-*-trote` (4,1 MB, solo la del que se monta) y la cuidadora se dibuja sobre ella. Zancada,
velocidad y cuentas, en `2026-12-25-correr-y-trotar-design.md`.

## En el juego

1. **`Mount` en 3D.** El caballo va con su hoja de trote (de pie y con visitantes, la de paseo) y otra imagen encima con el dibujo del jinete del mismo nombre; si no tiene pasos (visitantes), el `pie-*` de esa vista. Copia sitio, escala, giro y profundidad del caballo
   (un pelo más), con el suelo en el mismo punto. Los sprites de siempre siguen mandando y no se ven.
2. **Pasos por distancia:** el dibujo avanza con lo que se mueve, no con el reloj: trote con la cuidadora, paso con un visitante.
3. **Una decisión por paseo.** Al subir se mira si están todas sus hojas. Si están, 3D hasta que se baje; si falta una, el dibujo de siempre hasta que se baje. Nunca se cambia a
   mitad: sería otra vez el salto de tamaño.
4. **Hojas sujetas** (`hold3d`): la monta las tiene desde que se llama al caballo hasta que se baja, aunque el establo quede lejos. La del jinete se pide al acercarse al
   establo comprado, para tenerla al tocar la silla.
5. **Subir.** El caballo llega en 3D, del mismo tamaño que en el recinto. Ella salta desde su lado hasta el asiento (hoy la sube 5 px; en 3D, unos 11) y al
   acabar se cambia por el jinete en el mismo fotograma. En el aire, `salta1` de su hoja.
6. **Esperar.** Ella a pie y el caballo con la silla vacía. El hueco entre los dos pasa de 12 a unos 20 px, porque el caballo es más ancho.
7. **Bajar.** El caballo suelto aparece en el mismo fotograma en que se va el montado, sin silla.
8. **Diagonales.** Con la monta en 3D, tocar el suelo también ataja en diagonal (`withDiagonals`), con las mismas reglas de por dónde pasa el caballo.
9. **Caritas del visitante:** hoy salen 24 px por encima del punto del caballo; en 3D, por encima de su cabeza.
10. **Sin hojas o sin arte,** todo como hoy.

## Casos

| Caso | Qué pasa |
|---|---|
| Sube desde la comida o desde la valla | Igual en las dos: 3D de principio a fin |
| Cambia de caballo sin bajarse | El primero vuelve a su recinto; el segundo, con su hoja |
| Entra en la tienda, la clínica, el acuario o un recinto | Se baja, él espera con la silla puesta y sube al volver |
| Se acaba el tiempo o toca el botón | Vuelven al establo y se baja allí |
| Se acaba con ella dentro de un sitio | Él vuelve solo y ella sigue a pie |
| Se baja a mitad del salto | Se para el salto; ni dos cuidadoras ni ninguna |
| Se va lejos del establo | La hoja del caballo no se suelta |
| La hoja no llega o falla | Dibujo de siempre todo el paseo, sin errores |
| Cierra el juego montada | Al volver, a pie y con el caballo en su establo (hoy ya es así) |
| Un visitante sin hoja 3D | Con el dibujo de siempre va como hoy; con muñeco 3D, no monta hasta tener su hoja (si David dice que sí; lo pregunta su spec) |
| Dos paseos a la vez | Cada uno con su caballo; la hoja de una persona repetida se comparte |
| Partida vieja | Nada nuevo que guardar |

**Fallos viejos, apuntados y sin tocar:** un visitante puede montar un caballo malito, y la lección se para si el caballo se pone malito. El 3D no los
empeora: montado, el malito se ve sano, igual que hoy.

## Pruebas

**De juego, un archivo nuevo (`monta3d.spec.ts`) con tres casos:**
1. **La cuidadora:** sube, va en las ocho direcciones y baja. En cada fotograma, un solo caballo y una sola cuidadora; el jinete, con el mismo dibujo que el caballo; y el caballo,
   del mismo alto suelto, montado y otra vez suelto.
2. **Esperar y lejos:** se baja en una puerta, él espera con la silla, sube, se aleja del establo y sigue en 3D; se acaba el tiempo y vuelve.
3. **Sin la hoja del jinete:** el dibujo de siempre de principio a fin, sin errores.

El del visitante se añade cuando estén sus hojas.

**Unitarias:** los nombres del jinete son los del caballo, y sin pasos sale el de pie; el paso según la distancia (parado, 14 y 144); la decisión única por paseo; `monta-*` no se carga al arrancar.

**Pruebas de hoy que chocan con lo que se pide.** Dicen que montado se ve el dibujo de siempre, y eso es justo lo que cambia:
- `caballos3d.spec.ts`, primer caso: espera el caballo montado sin 3D. Hay que cambiar esa parte, y **se le explica antes a David**.
- `caballos.spec.ts`, «la cuidadora montada» y «los visitantes montados»: siguen valiendo para cuando faltan las hojas. Se les impide cargar `3d-monta-*` y no se toca lo que
  comprueban.

**Estadísticas:** ninguna nueva. Solo cambia el dibujo; subir y bajar ya se cuentan (`monta`, `desmonta`, `silla-pista`).

## Orden de trabajo

Solo al recibir «Te toca», porque usa Blender:

1. `comun-3d/montar.py` y **lámina quieta** para David: la cuidadora en los cuatro caballos, de lado, de frente y en diagonal, a tamaño grande y a tamaño de juego, con el
   caballo suelto al lado. Con ella, los GIF de la carrera y el trote.
2. Hojas (50 dibujos, más 160 del trote y 45 de la carrera), revisión de bordes, script y `.blend` en el repo privado.
3. Conectarlo, tipos, unitarias y los tres casos.
4. Capturas del antes y el después, documentación y pendientes al día.
5. Los visitantes, con sus modelos.

Commits locales y nada subido. El arte, solo en el repo privado.

## Dudas para David

- ¿Le gusta la silla marrón con la manta verde?

## Cómo quedó (2026-12-26)

La cuidadora va en 3D en los cuatro caballos: `world/Monta3d.ts` (el dibujo), `world/Mount.ts` (cuándo) y `art-work/comun-3d/montar.py` (los dibujos; cómo se usa, en `monta-3d/LEEME.md`).

- **La decisión se toma al subirse** (`Mount.prepared`): el caballo llega y se espera a sus tres hojas, y sube en cuanto están.
- **El caballo de siempre no se ve nunca** (David, 2026-12-26: «no puede haber ya NADA […] de la antigua versión que se vea en el juego»). Mientras llegan las hojas, ella espera a pie y el caballo va con
  su hoja de paseo. Si una falla, se pide tres veces; si aun así no llega (o pasan 20 segundos), no hay paseo: el caballo vuelve al establo y ella sigue a pie. En Matomo queda como una bajada
  con el botón, de 0 minutos. Con el arte sin importar (GitHub), como siempre. Esto sustituye a los puntos 3 y 10 de «En el juego» y a «La hoja no llega o falla» de «Casos».
- **El que vuelve solo al establo** desde lejos tiene su hoja mientras está en pantalla (`Pens.stockSheets`).
- **La hoja de la jinete no se pide al acercarse al establo,** como decía esta spec: se pide al llamar al caballo. La primera vez, en el PC y con otros programas en marcha, tardaron
  0,9 segundos entre tocar y estar sentada. En un móvil está sin medir.
- **Esperando,** la silla vacía; el hueco entre los dos, 20 px.
- **La silla** lleva estribos y los colores de la del caballete de recintos.

**Falta:** los visitantes montados (hoy, con el dibujo de siempre, caballo incluido) y sus caritas (punto 9), cuando su sesión tenga las hojas.

## Para que David lo revise

- `zooesponji-private/art-work/monta-3d/lamina-monta.png`: la cuidadora en los cuatro caballos, la silla vacía y el caballo suelto. ¿Le gusta la silla marrón con la manta verde?
