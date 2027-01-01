# Estado del proyecto

Actualizado el 1-1-2027.

Punto de entrada para quien retome el trabajo. El detalle está en los documentos enlazados. Manda la spec [2.14.0 con todo nuevo](superpowers/specs/2026-12-26-todo-nuevo-design.md);
la lista única de tareas es [la de pendientes](superpowers/plans/2026-12-25-animales-3d-pendientes.md).

## En dos líneas

- **Publicada en Google Play el 2026-12-31:** la 2.14.0 (versionCode 18), con la ficha nueva (21 idiomas, imágenes en 3D y vídeos). **El paquete con R8 no se probó en un móvil antes de enviarlo.**
- **Aviso para actualizar, encendido el 2026-12-31:** `minima` 0, `ultima` 18, `grande` true (dos veces se puede dejar para luego; a la tercera, obliga).
- **Web publicada el 2026-12-31:** portada y kit de prensa `20261231` con el juego en 3D; las ediciones viejas de prensa redirigen a la nueva.
- **AdMob, 2027-01-01:** la app fue aprobada y figura como «Lista».
- **Pendiente:** quitar del paquete los dibujos antiguos sin uso.
- **Falta:** probar la 2.14.0 de Google Play en el móvil; vigilar «Fallos y errores ANR»; poner al día las pruebas de juego que esperan lo antiguo
  (`parque` 5, `retoques-213` 2, `mapa` 2, `vista` 2, `zoo-grande` 1, `recorrido` 2) y repetir la tanda; fusionar con `main` cuando David lo pida.

**Equipo (2027-01-01):** el trabajo se reparte por oficios ([equipo](equipo.md)). Meta de David a 90 días: que más niños vuelvan a jugar. Los encargos propuestos
están al final de ese documento, sin lanzar.

## Dónde está cada cosa

| Qué | Dónde | Estado |
|---|---|---|
| Código y documentos de la 2.14.0 con todo nuevo | Rama `claude/3d-animals-game-fd2eec` | En GitHub. Lleva ya dentro los arreglos de `feat/release-2.14.0` (unión `9b67e77`) |
| Arreglos de la 2.14.0 sueltos | Rama `feat/release-2.14.0` | 23 guardados solo en el PC; su contenido ya está en la rama 3D |
| Dibujos, láminas y originales de Blender | Repo privado, `art-work/` | En GitHub hasta `abdadc9` |
| Los 28 visitantes y los dos cuidadores, con todos los cambios hasta el 30 | Repo privado, `1eb4d12` | En GitHub (30) |
| Láminas de bocas y `.blend` de visitantes | Repo privado, `art-work/bocas/` y `art-work/visitantes-3d/modelo/` | En GitHub (28) |
| Copia local anterior a la limpieza de textos | `refs/respaldo/antes-de-limpiar` | Solo en el PC. **No se sube nunca** |

La versión ya es 2.14.0 (18) en `package.json` y en Android (31). David pidió subirla ese día a prueba cerrada y producción, con la ficha a la vez y sin la revisión doble final.

## Cómo se ve lo nuevo

**Encendido para todos desde el 2026-12-31** (`GROUND_RATIO` y `zooMapFile` en `game/src/core/vista.ts`). En desarrollo, `?vista=a&mapa=antes` enseña el aspecto y el mapa de la 2.13.0. Unas 26 pruebas de juego, atadas a casillas del mapa anterior, piden `?mapa=antes` y siguen en ese mapa, casi todas con el aspecto nuevo; el resto va en el zoo grande.
Con ellas, en el mismo cambio (segunda revisión, 2026-12-29): la prueba «qué mapa se carga» de `zoo-grande.test.ts`, que espera `'zoo'`, y las de juego de cebras, gacelas y jirafas, que tienen que medir con `zoomX`.
La 2.14.0 sale con el aspecto nuevo (David). Por eso no se arregla un fallo que solo sale con el de siempre: en la tienda, la peana de Luna se ve sin su dibujo (`ShopScene.ts` no carga `madera-retratos`). Si algún día se publicara con el de siempre, habría que arreglarlo antes.
Sin los dibujos importados (`npm run art:import`, desde el repo privado) no sale. En GitHub no hay dibujos.

## Qué está hecho

«Visto» es mirado por Claude en el navegador del PC o en una lámina. Nada de esto se ha visto en un móvil.

| Parte | Dibujos | En el juego | David |
|---|---|---|---|
| Animales (14 especies) y cuidadora | Sí | Sí | Buenas las cabras y los pandas; el resto, por ver jugando |
| Parque y zoo grande, jaulas | Sí | Sí | Estilo, plano y jaulas aprobados |
| Correr, trotar y montar | Sí | Sí | Aprobado el 28; la velocidad del trote se confirma en el móvil |
| Acuario por fuera, en cúpula con delfines | Sí | Sí | Cúpula aprobada; delfines enseñados, sin respuesta |
| Tienda, con libro secreto y luces | Sí | Sí | Sala rehecha el 29 (muestra aprobada); falta verla en el juego |
| Clínica | Sí | Sí | Sala rehecha el 29 (muestra aprobada); falta verla en el juego |
| Acuario por dentro y los cuatro delfines | Sí | Sí | Sala y pecera rehechas y delfines grises el 29 (muestra aprobada); falta verlo en el juego |
| Luna | Sí | Sí | «Perfecta» quieta; los movimientos, aprobados el 28 |
| Pavos y ardillas | Sí | Sí | Aprobados el 28, con un cambio en los ojos del pavo (bloque 3) |
| Animales que suben, juegan y comen de lo alto; elefantes en barro y agua | Sí | Sí | Aprobados el 28 |
| Cascadas, viento, fuentes, tableros, nidos, carritos | Sí | Sí | Aprobados el 28; el poste de flechas que sobraba, quitado el 29 (bloque 4) |
| Comidas, baño, medicinas, monedas, caritas y señales | Sí | Sí | Aprobados el 28, con seis cambios (bloque 3) |
| Menús, mapa y libro de madera y papel | Sí | Sí | Aprobados el 28; falta suavizar la cruz verde |
| 28 visitantes y los dos cuidadores | Sí; el 29, cinco corregidos y dos niños nuevos | Sí, importados el 29; vistos por Claude en el juego los dos niños de la mano y a caballo y `trio-mujer` (30), falta David | Caras, cejas y cómo andan, aprobadas el 28; bocas, velo y los dos niños (de la mano y a caballo), aprobados el 29. **Diadema lila** de `duo3-nina`, elegida por David e importada el 30. **Pendiente de `trio-mujer`**, arreglado e importado el 30, aprobado por David ese día |
| Repaso de bocas de 13 especies | Las seis que se salían, corregidas el 28 (cabras, cerdos, ovejas, caballos, cebras y jirafas); láminas nuevas | Sí, importadas el 28; en el móvil, sin ver | **Aprobadas el 29:** cabras, ovejas, caballos, cebras y jirafas. **Cerdos:** la lengua no se reconocía; rehecha el 29 y puesta para que David lo juegue, sin su visto bueno |

Última cuenta de pruebas unitarias, según la sesión que las pasó el 26: 9.927 bien.

## Por dónde seguir, en orden

1. **Visitantes:** verlos en el juego, ya con los 28. Comprobar las cejas de la niña del gorro de oso, el borde del velo y los dos niños de la mano y a caballo.
2. **Bocas:** corregidas las seis especies el 28 y aprobadas cinco el 29; la lengua nueva de los cerdos, puesta para que David lo juegue, sin su visto bueno. Después, la risa de Churro en el baño.
3. **Delfines en el libro:** los textos se quedan como están («gris azulada» y «gris oscura»). Lo que cambia es el dibujo, a grises (David, 28; bloque 2). `textos_libro.py` ya no se aplica.
4. **Nada antiguo a la vista:** la prueba que recorre todas las pantallas, quitar los dibujos sin uso (también `pet-luna.png`) y medir cuánto pesa la app.
5. **Encender** la vista nueva y el zoo grande para todos.
6. ~~**Pruebas de juego**~~: tanda entera pasada el 2026-12-29, abajo.
7. **Una copia para que David juegue con los niños** y la app de prueba en su móvil, con anuncios de prueba. Medir memoria y fluidez.
8. **Sacarla:** lista «Para cerrarla» de la spec: revisión doble (Astra 6.3 y después Opus 5.6), foto del zoo para el histórico, capturas y ficha, notas revisadas por David y su permiso para Play.

### Tanda entera de pruebas de juego: pasada el 2026-12-29

GitHub pasó la tanda entera y las 197 que se salta por no tener los dibujos se pasaron en el PC, con el arte importado. **No ha aparecido nada que haga perder la partida.** Un fallo del juego, leve, arreglado (abajo).

| Dónde | Qué | Con qué commit | Resultado |
|---|---|---|---|
| GitHub (tanda 52503111102) | Tipos, unitarias y las ocho partes de juego | `73ba9b0` | Verde: 388 bien, 2 al segundo intento, 197 saltadas; unitarias, 10517 |
| PC | `guardado` (con `saveKeeper` nuevo), `caballos3d`, `clinica3d`, `tienda3d`, `acuario3d`, `visitantes3d`, `shop`, `monta3d`, `caballos`, `lecciones`, `carteles-libro`, `board`, `mapa`, `tutorial`, `valoracion` | de `e5b6db2` a `28eb6b8` | Bien |
| PC | `recorrido` y `textos-caben` (una medida en chino de Taiwán; las demás, en GitHub) | `74d843e`, `73ba9b0` | Bien |
| PC | `cabras3d`, `cebras3d`, `cerdos3d`, `correr3d`, `cosas3d`, `cuidadora3d`, `elefantes3d`, `gacelas3d`, `gallinas3d`, `jirafas3d`, `leon3d`, `luna3d`, `memoria3d`, `menus3d`, `ovejas3d` | `73ba9b0`; lo corregido, `1914c84` | Bien (algunas, al repetirlas solas) |
| PC | `pandas3d`, `panteras3d`, `parque`, `parque3d`, `patos3d`, `pavos-ardillas-3d`, `pinguinos3d`, `play`, `repaso-213`, `retoques-213`, `revision-213`, `sasha-malita`, `trepar`, `vista` | `1914c84` | Bien |
| PC | `acuario`, `polish`, `zoo-grande`, `carteles`, `guia`, `cuidados`, `joystick`, `cruz-enfermo`, `luna`, `nada-antiguo`, `sin-leer`, `sitio`, `conejo3d` | `5fdb78c` | Bien |
| PC | `alcance` (nueva) y las que toca el arreglo | `ff078ab` | Bien: 74 de 74 (con `cuidados`, `shop`, `lecciones`, `play`, `guia`, `tutorial`, `zoo-grande` y `joystick`) |

- **Fallo del juego, arreglado:** al tocar un animal pegado a un árbol o a una roca, la cuidadora iba hasta él y no se abría nada, porque se paraba a unos 25 px y hacían falta 18. Ahora, si ya no puede acercarse más, se abre igual (`core/feedReach.ts`; pruebas `feedReach` y `alcance`). Por el código, también le pasa a la 2.13.0 publicada.
- **Tras el arreglo no se ha vuelto a pasar la tanda de GitHub:** la pasa el commit de la versión, con `[juego]`.
- **Pueden fallar por azar o con el PC cargado; repetirlas solas antes de buscar nada:** la visita a las ovejas (`zoo-grande`), tragar de `gallinas3d`, cambiar de idioma en la lección de montar (`revision-213`) y cualquiera que caiga con «WebGL Context lost» (Chrome se queda sin gráficos tras muchas recargas).
- **GitHub reparte las pruebas de juego en 11 partes** (antes 8; la 6 tardaba 3 h 10 min porque llevaba casi todo `textos-caben`): 1 a 7, `textos-1` a `textos-3` y `juntas`. Comprobado con `playwright test --list`: las mismas 589 pruebas, sin repetir ni faltar ninguna. Lo estrena el commit de la versión.
- **Unitaria que puede pasarse de tiempo:** en `crowd3d.test.ts`, «cinco minutos de paseo» tarda unos 4 s y, con el PC muy cargado, pasa del tope de 5 s. No es por ser 28: con 26 tardaba lo mismo. No se ha tocado; si falla solo por tiempo, repetirla con el PC libre.
- **Sin ver en pantalla:** las gracias y el choque de manos de los cuidadores, Luna detrás del caballo y esperando en la puerta de un recinto, el tablón y el aviso de votar (piden servidor).

## Validación de David (2026-12-28): terminada

Visto por tandas y contestado todo lo que tocaba al juego. Lo aprobado y lo decidido está más abajo; los cambios, en seis bloques. Las muestras que él tiene que ver antes de sacar todas las hojas: la sala nueva con siete pedestales, los
cuatro delfines grises, Miga y Kiko, el conejo, las manos, el candado, la tirita y el cartel del acuario.

**Orden (David, 28): lo primero, las tandas de Blender que más duren.** De una en una, que el PC no da para más:

1. ~~**Bocas de las seis especies** (bloque 1).~~ Hecha el 28. Fueron 899 dibujos y una hora y media de Blender. David aprobó cinco especies el 29; la lengua de los cerdos se rehízo ese día (35 dibujos) y falta que la vea.
2. **Interiores y delfines grises** (bloque 2): muestra para David y, con su sí, la tanda.
3. ~~**Visitantes:** los cambios del bloque 1 y las hojas de los dos niños nuevos.~~ Hechos y aprobados el 29.
4. **Cosas pequeñas, pavo, Miga y Kiko** (bloque 3): muestra y tanda.

Mientras Blender trabaja o David mira muestras, los bloques 4, 5 y 6, que son de código. Al final, «Por dónde seguir», del punto 4 en adelante.

- **Fecha:** sin fijar. David: «a lo mejor esta semana» (28).
- **Móvil de prueba:** un Samsung A52. No ha dicho si hay otro más viejo a mano.

### Cuando David diga de compilar para producción

- [x] **Cuenta de AdMob:** cambiada el 31. La 2.14.0 sale ya con la nueva; los identificadores están en los dos archivos privados de la carpeta principal. Pasos en la tarea 6 de los [arreglos](superpowers/plans/2026-12-23-arreglos-2-14.md).
- [ ] **Copiar esos dos archivos** (`game/.env.production.local` y `game/android/admob.properties`) a la carpeta desde la que se compile: git no los lleva. Después de compilar, `npm run check:manifest -- --publicar`.
- [x] **AdMob:** la app quedó «Lista» el 2027-01-01, después de la publicación en Play.
- [ ] Repasar los pendientes privados (`docs/privado/pendientes.md`, carpeta principal).

### Por ver en el A52

**Copia nueva del 2026-12-30 a mediodía** (`zoo-prueba.apk`, código de `3a6164f`: arranque, carga más corta, nombre de jaula y medidor nuevo; la de las 05:22, al lado, `zoo-prueba-0522.apk`). Sin instalar en ningún móvil. Lo de abajo es de la copia anterior.

**Copia de prueba preparada el 2026-12-29 y rehecha el 30 a las 05:22** (código de `cfdc659`: lo del S25, las peanas vacías y las dos visitantas nuevas; la anterior, al lado, `zoo-prueba-0353.apk`) («Zoo PRUEBA», `npm run apk:prueba`; `game/README.md` › Copia de prueba para el móvil). Falta instalarla con David delante y pasar `medir-movil.ps1`: en el A52 no se ha podido todavía. No lleva tablón.
Primera medida, en un S25 (2026-12-29): arrancó, sin perder los gráficos; la app, 505–650 MB, **sin contar la página** (el guion fallaba; corregido, falta repetirla). Por aclarar: al reabrir sin que muera el proceso quedan ventanas viejas vivas (1, 2, 3 y 3).

Segunda medida, en un Redmi Note 8T (Android 11, 3,6 GB; 2026-12-30), con la misma copia:

- App y página juntas, 715–801 MB jugando, con 850–1.045 MB libres en el móvil. No crece al entrar y salir de tienda, clínica y acuario.
- Android no apunta ningún cierre por fallo ni por falta de memoria en toda la sesión: los que hay son de la limpieza de MIUI con la app en segundo plano (`OneKeyClean`, `SwipeUpClean`, `cch-empty`).
- **El registro se cortó a las 10:04**, sin saber por qué. Gráficos perdidos: ninguno hasta ahí ni desde las 10:12:39 (leído del móvil); entre medias (compras, tienda, clínica y acuario) no se sabe. El «0» del informe no cubre ese rato.
- Al salir del juego y volver sin que muera el proceso quedan páginas viejas vivas (hasta 4 con una sola ventana). Se van al cerrarla desde recientes. **Mirado el 30, sin tocar:** el juego sale con `App.exitApp`, que cierra la ventana, y Capacitor destruye su página al cerrarse; con las ventanas ya soltadas, las
  páginas que sobran parecen de otra librería (sospecha, sin demostrar: los anuncios). La memoria es parecida con proceso nuevo (751 frente a 763–801 MB). Para demostrarlo hace falta un volcado de memoria con una copia depurable.
- Orden: se compró todo durante el paseo, así que «Tras el paseo» no vale como medida antes de comprar. «Al arrancar» tampoco es un arranque limpio, y la primera reapertura quedó sin medir.
- [x] El guion avisa si el registro se corta a medias, y sigue copiándolo (30; prueba `medirMovil.test.ts`, con un móvil simulado: falta verlo con uno de verdad).

### Arranque (pedido por David el 2026-12-30, tras el Redmi)

- **Pantalla de arranque:** en Android 11 o menos el dibujo se estiraba y el león salía deforme. Ahora, las letras «Zoo Esponji» centradas sobre el azul, sin nada que se pueda estirar. En Android 12 o más no cambia: solo el azul. Los 11 `drawable*/splash.png` se quedan sin uso y sin borrar. **Falta que David lo vea en el móvil.**
- **Tardaba en llegar al botón de jugar:** en el Redmi, unos 5 s de dibujos y 0,6 s más esperando a la música. Se deja de cargar al arrancar lo que no se usa y se aplaza lo que no hace falta (`game/README.md` › En pantalla). En el PC, con el procesador a la mitad y 3 veces cada una: de 15,0 a 8,3 s, de 299 a 155 ficheros y de 258 a 192 MB de dibujos. **Es una comparación, no el tiempo del móvil: falta medirlo allí.**
- **Se podría hacer más, sin hacer por su tamaño o su riesgo:** juntar los animales viejos y otros dibujos pequeños en una lámina (0,5–0,6 s en el Redmi, estimado), abrir la hoja de la cuidadora fuera del hilo del juego, no abrir dos veces los retratos, más descargas a la vez y enseñar la portada antes de tener el zoo.

- [ ] Fluidez y memoria con todo a la vez: visitantes, acuario con los cuatro delfines y paseo largo por todo el zoo (en el PC la página se cerró sola una vez).
- [ ] Memoria de los visitantes. Simulada el 29 (24 paseos de 2 minutos, solo sus dibujos, sin caballos): con 28, media de 11 MB y pico de 59; sin los dos niños, 10 y 54. El pico sale cuando coincide mucha gente cerca.
- [ ] Que los visitantes se distingan, y las rayas de las cebras no parpadeen y las jirafas se vean nítidas.
- [ ] Tamaños pequeños: ardillas, Pío y los carteles del mapa.
- [ ] Luna andando y jugando.
- [ ] A caballo: si marea, la velocidad del trote y los 5 segundos de mando.
- [ ] Carteles y árboles que se transparentan al tapar a la cuidadora, a Luna o a un animal; saludos de los cuidadores y visitantes en los bancos.
- [ ] Que un niño pequeño acierte al tocar el tablón, los carteles y los animales que se paran.

### Lo que vio David en el S25 (2026-12-29)

Jugando la copia de prueba. Pruebas: `penGrid`, `tapada`, `zooPlan`, `penSigns`, `signs`, `park3d`, `analyticsEvents` y, de juego, `david-s25`. Capturas de antes y después en el repo privado, `art-work/revision-2026-12-29/david-s25/`. **Falta que David lo vea.**

- [x] **Jaulas cerradas en las que se medio entraba:** la puerta era camino siempre. Ahora, con el candado, no se pisa ni a pie ni a caballo, en ningún recinto.
- [x] **Patitas que no se veían:** ahora son las corales con borde marrón, las del bocadillo, algo más grandes.
- [x] **Metida en las rocas:** se cierran por regla general las casillas donde un dibujo la taparía más de la mitad (`game/README.md` › El zoo grande). En las jaulas tampoco entran ahí los animales.
- [x] **Tableros con el mapa:** se tocan y lo abren. Con la cuidadora cerca dan un saltito cada pocos segundos; con «reducir movimiento», no.
- [x] **Tocar caminos en el mapa:** con margen para el dedo; en el césped, al camino más cercano.
- [ ] **«Todo comprado» con jaulas cerradas: sin reproducir.** Partida nueva y dos viejas con 20.000 monedas: la tienda vende con su precio, el mapa pone los candados y el libro abre bien. Preguntar a David en qué pantalla lo vio.
- [x] **El precio de una jaula asomaba bajo el contador de monedas:** el cartel del parque que toca el contador no se ve mientras pasa por debajo; al salir, vuelve.
- [x] **El nombre de una jaula («Estanque») asomaba a trozos entre el contador y los botones redondos** (30). Si uno lo tapa en parte, el nombre se desvanece y vuelve al salir; se mira botón a botón, así que los que se leen enteros se quedan. Capturas en el repo privado, `art-work/revision-2026-12-30/nombre-jaula/`. **Falta que David lo vea.**
- [ ] **Lo que cambia frente a la 2.13.0,** para que David diga si lo echa de menos: el animal que asoma en fantasma en una jaula cerrada casi no se distingue sobre la hierba nueva; los pósteres de la tienda ya no se desenrollan y la cruz de la
  clínica no late por dentro (decidido el 28); el tablón de la comunidad se abre al tocarlo, no al llegar andando. No falta ningún gancho, aviso ni acción de las pruebas de la 2.13.0.

### Tienda con peanas vacías (pedido por David el 2026-12-30)

- **Hecho en el código y aprobado por David el 30** con las capturas, también con las siete peanas vacías: se queda así, sin adorno. Lo que ya está completo no sale, y al comprar el último su peana se vacía en el momento. Cómo queda, en la [spec](superpowers/specs/2026-12-25-sin-leer-design.md) › «Peanas vacías».
- **A confirmar por David:** con todo comprado, el tendero saluda con «¡Ya no caben más!»; y si se borra de los 18 idiomas el texto AGOTADO, que ya no usa nadie.
- **Pruebas de juego sin lanzar** (el navegador lo usaba otro proyecto): `tienda3d` y `polish`, cambiadas, y las vecinas `shop`, `sin-leer`, `luna`, `retoques-213` y `textos-caben`. **Sin hacer:** las capturas de la tienda a 780×360 y 568×320.
- **Los cinco fallos apuntados** (caballo malito, lección de montar, cura y limpieza al cambiar el tamaño, estadísticas y la mano) ya estaban arreglados desde el 26 y el 29; repasados en el código y con sus unitarias. Su prueba de juego, `arreglos-214`, la pasó GitHub el 29 (5 de 5).

### Pruebas de juego de la noche del 29 al 30

Pasadas de una en una sobre `cfdc659`: `tienda3d`, `polish`, `shop`, `sin-leer`, `luna`, `retoques-213`, `acuario`, `visitantes3d`, `david-s25` y `textos-caben` (español en las tres medidas; árabe, en baja). Tres fallos salieron con los gráficos perdidos (`WebGL Context lost`) y pasan repetidos solos. Capturas de la tienda en el repo privado, `art-work/revision-2026-12-30/tienda/`.

- [x] **La prueba «casi todo comprado» de `tienda3d`** fallaba porque miraba a los 1,5 s fijos, con la cuidadora aún andando por delante del panda. Ahora espera a que se pare y comprueba lo mismo (30, con el sí de David).

### Medidor de botones tapados (2026-12-29)

Va dentro de `textos-caben` y hace fallar la prueba. Pasado en el PC en español (baja, alargada y tableta) y en árabe (baja): sin fallos de textos ni
botones tapados. Un aviso falso, el libro secreto encima de su estantería, está anotado como excepción. Los demás idiomas los pasa GitHub con el commit
de la versión.

### Guardado de partidas: hecho el 2026-12-29

Los tres fallos graves que encontró Astra (ya estaban en la 2.13.0) están arreglados: hay dos copias de la partida en dos sitios del móvil, un dato malo no tira lo demás y, si no se puede leer, no se escribe encima.
La revisión doble sacó tres casos raros más, arreglados el mismo día: si cada copia siguió por su lado, o la más nueva está tocada y la otra se quedó atrás, se juntan con lo mejor de cada una; y una partida cortada no enciende las estadísticas.
[Spec](superpowers/specs/2026-12-29-guardado-seguro-design.md) y [plan](superpowers/plans/2026-12-29-guardado-seguro.md).

- [ ] Probarlo en el A52 (actualizar desde la 2.13.0, matar la app mientras guarda…): ocho pasos, en el plan.
- [x] La copia automática de Google se queda encendida (David, 2026-12-29).
- [ ] Con la 2.14.0: privacidad cambiada en los cuatro ficheros (31, con el sí de David), falta publicar la web y davidpladel.com; y repasar «Seguridad de los datos» en Play. Borrador en la spec.
- [ ] **Sin sitio en el móvil no se juega** (David, 2026-12-29): programado; falta que David vea la pantalla y probarlo en el A52. Sin lanzar: `sitio` (nueva) y el paso nuevo de `textos-caben`.

## Cambios pedidos por David al validar

Se apuntan aquí y los hace cada bloque; en el hilo de validación no se toca nada.

**Bloque 1 · Bocas y velo, con Blender** (2026-12-28)
- **Hecho el 2026-12-29 y aprobado por David:** las cuatro bocas, el velo y los dos niños (`duo3-nina` y `duo3-nino`), con todas sus hojas importadas, y el paso de 26 a 28 en el código. **Falta:** verlos en el juego, las pruebas de juego y medir en el A52. Detalles en la [spec de visitantes](superpowers/specs/2026-12-25-visitantes-3d-design.md) › «Cambios del 2026-12-29».
- **Hecho el 2026-12-30:** `duo3-nina` con diadema lila y los pendientes en la oreja, y `trio-mujer` con el pendiente en la oreja, con todas sus hojas importadas. `trio-mujer`, **aprobada por David el 30**. Lámina 11 y capturas en el repo privado, `art-work/visitantes-3d/cambios/` y `en-el-juego/`.
- **Últimos visitantes de la 2.14.0 (2026-12-30):** tres adultos y dos hermanos en pareja, para un total de 33 visitantes. Importadas 18 hojas, con el vestuario acordado de la familia existente y los 613 fotogramas revisados. Tipos y 199 unitarias relacionadas en verde al repetir con un solo trabajador y un límite de 15 s por prueba. Las pruebas de `visitantes3d.spec.ts` se guardan para la tanda de la versión. David confirmó que la copia de las 13:13 iba bien en el móvil, antes de este bloque. Falta la prueba en móvil con los 33 visitantes. [Plan](superpowers/plans/2026-12-30-ultimos-visitantes.md).
- **31 de diciembre:** David aprobó las láminas de los cinco visitantes nuevos. Se regeneró el suelo, el plano y el escenario 3D con el mapa grande actual. Coinciden las huellas y el importador ya no muestra el aviso. Pasaron 83 unitarias de mapa, parque y recintos.
- **QA de mapa en el navegador (31):** partida nueva de prueba con 60 monedas extra, perfil de 10 años que lee, en tamaño 640×360. Objetivo alcanzado en 3 min 15 s desde la primera captura. La cuidadora fue a la tienda desde el mapa, compró el recinto de la pantera por 50, fue al recinto desde el mapa y abrió la ficha de Noche tocando su cartel. El precio de la peana no abrió la compra al primer toque. Al tocar la figura apareció «¡Comprar!». Pruebas completas y móvil siguen pendientes.
- **APK de prueba del 31:** `2026-12-31-mapa/zoo-prueba.apk` en la carpeta de copias de prueba. Versión 2.14.0-prueba, código 17, 45,0 MB. Verificados dentro del paquete el mapa, 42 recursos del parque y las 18 hojas de visitantes de este bloque. Se instala como «Zoo PRUEBA» con anuncios de prueba. Pendiente de instalar y medir en el móvil.
- Cuatro muñecos tienen solo una raya por boca (`boca="cerrada"` en `visitantes_juego.py`): `cuidador-bajo`, `grupo-nino`, `grupo-hombre` y `mayores-el`. Ponerles la misma que al resto de niños y hombres (`"sonrisa"`), y volver a sacar todas sus hojas, también de la mano y a caballo.
- **Dos niños visitantes más, que van juntos por el zoo** (David, 28): pasan de 26 a 28. Mismo estilo que los demás, boca incluida; lámina para David antes de ponerlos. Repasar la memoria, las pruebas que cuentan 26 y la spec de visitantes.
- `laila`: que no asome piel por detrás del borde del velo; de paso, quitar las motitas oscuras de debajo de la barbilla.
- ~~Bocas abiertas que se salen de la cara, en las seis especies.~~ **Hechas el 2026-12-28; David aprobó el 29 todas menos los cerdos** (repo privado, `art-work/bocas/`: `laminas-antes/`, `laminas/` y las ampliadas `laminas/…-cerca.png`). Cómo quedó cada una:
  - **La causa, igual en todas:** la boca era una lámina roja pegada delante de la barbilla, con una quijada suelta. Ahora se abre la propia cara y lo rojo va hacia dentro: no puede asomar.
  - **Cabras (5):** 171 dibujos. Además, al masticar ya tienen boca: antes la raya quedaba escondida dentro del morro.
  - **Cerdos (5):** 155 dibujos. David, el 29: «no se sabe si eso es una lengua o qué». Era una bolita del color de la piel; ahora es roja, con forma de lengua, borde y surco, y sale del labio. Son 35 dibujos (relamerse, asco y final del bostezo). **Puesto para que David lo juegue, sin su visto bueno.** Lámina: `art-work/bocas/laminas/cerdo-lengua.png`; lo de antes, en `art-work/bocas/lengua-antes/`. A Morrito, al bostezar, el morro le tapa casi toda la lengua.
  - **Ovejas (5):** 133; al balar ya no cuelga la lengua.
  - **Caballos (4):** 288 dibujos, trote de los paseos incluido. **Cebras (2):** 77. **Jirafas (2):** 75; la lengua larga de sus gestos sigue igual, es así a propósito. En las tres, también se quitó el bulto suelto de la mejilla y la barbilla suelta al masticar y al cabecear.
  - Las hojas miden lo mismo y los animales no cambian de tamaño ni de sitio. Las gacelas, que comparten código con los caballos, salen igual que antes (comprobado). No se tocaron los carrillos de masticar de cerdos y ovejas, que no se salen.

**Bloque 2 · Interiores: tienda, clínica y acuario** (2026-12-28). Detalle en la [spec de interiores](superpowers/specs/2026-12-25-interiores-3d-design.md) › «Cambios de David al verlos en el juego».
- Las tres salas parecen 2D: que tengan la misma perspectiva que el resto del zoo. Se revisan todos los interiores.
- Clínica: camillas y báscula a la medida de los animales grandes (un elefante); un cuadro o póster de los animales del zoo en vez de la estantería de peluches.
- Tienda: pedestales más grandes, ventanas que parezcan de verdad, menos pósters, peluches según se consigue el primer animal de cada jaula y más cosas de adorno. Son siete pedestales, no cinco (reparto en el bloque 6).
- Acuario: visitantes más claros, sin raya a los lados, algas y corales que parezcan un mar vivo.
- **Delfines grises, «más como los de verdad»** (David, 28; manda sobre «Burbuja más claro y Ola más fuerte»). Burbuja, gris azulado y tripa blanca; Ola, gris oscuro, con su muesca: lo que ya dice el libro, y que se distingan de un vistazo dentro del agua.
  Perla se queda casi blanca. Propuesta de Claude, a enseñar en la muestra: Sam, gris con sus manchitas en vez de turquesa. En todas sus hojas: pecera, cristal, saltos, libro y tienda; y a juego, el delfín de la fuente del acuario y su cartel.
  Muestra de los cuatro juntos para David antes de sacarlas todas.
- Primero, una muestra para David; después, las tres salas.
- **Muestra aprobada por David el 2026-12-29, las seis láminas.** Guiones para sacar las tres salas y los delfines, escritos en el repo privado (`art-work/interiores-3d/salas/`) y sin lanzar: Blender, después de Visitantes. Colocarlo en el juego, después. Qué cambia, en la spec › «Muestra del bloque 2».
- **Hecho y junto en la rama** (29): las tres salas, las siete peanas, los peluches, y los delfines grises en la pecera, el libro, la tienda, la cúpula, el plano y el cartel. Recorrido en pantalla a 844×390 y 568×320. Falta que David lo vea. Pruebas de juego sin lanzar: `tienda3d`, `clinica3d` y `acuario3d`, rehechas.

**Bloque 3 · Cosas pequeñas y pavo, con Blender** (2026-12-28). Detalle en la [spec de todo nuevo](superpowers/specs/2026-12-26-todo-nuevo-design.md) › «Cambios de David al ver las piezas».
- Conejo: parece un peluche y es un animal; que esté vivo y con algo de movimiento cuando sale de amigo con los animales contentos.
- Vendaje: fuera la venda; solo la tirita, y que se entienda.
- Caritas amarillas: que no se pierda el borde de arriba a la derecha sobre fondo claro.
- Manos: a la que saluda le faltan dedos; la del dedo levantado no gusta. Rehacer las dos, con muestra para David.
- Candado abierto: no parece bien hecho; rehacerlo.
- Pavo con la cola abierta: ojos abiertos al empezar, no cerrados todo el rato.
- **Miga y Kiko no parecen de verdad** (David). Rehacerlos en todas sus hojas y en el retrato del libro, con muestra antes para David. Detalle en la [spec de animales](superpowers/specs/2026-12-24-animales-3d-design.md) › «Cambios de David al ver los animales juntos».
- **Puesto para que David lo juegue, sin su visto bueno** (2026-12-29): conejo, tirita A, caritas, mano que señala A, la que saluda, candado abierto, pavo, Miga y Kiko. No ha visto la muestra: decide jugando. Láminas en el repo privado, `art-work/bloque3/laminas/`; qué se propone y qué tiene que elegir, en la spec de todo nuevo › «Muestra del bloque 3».
- **Código del conejo que se mueve, hecho el 2026-12-29.** Capturas de todo el bloque en el juego, en el repo privado, `art-work/bloque3/en-el-juego/`. **No se ven hoy en ninguna pantalla** el candado abierto (nadie lo usa) ni la mano que saluda (el tendero nuevo saluda con la suya): solo en las láminas.
  La versión anterior de cada cosa, y cómo volver a ella, en el repo privado (`art-work/bloque3/LEEME.md`).

**Bloque 4 · Parque** (2026-12-28)
- **Hecho el 2026-12-29; falta que David lo vea.** Mientras carga un animal, o si su dibujo falla, se ve su figurita: el mismo animal nuevo, quieto. Cómo quedó, en la [spec de todo nuevo](superpowers/specs/2026-12-26-todo-nuevo-design.md) › «Mientras carga un animal».
  Capturas de antes y después en el repo privado, `art-work/parque-3d/laminas/bloque-4/`. No hizo falta Blender. En el mapa pequeño, el cartel nuevo saldrá al volver a lanzar `parque.py`.
- **Los animales antiguos no salen en ningún momento** (David). Hoy, al llegar de golpe a una jaula, se ven unos segundos los de píxeles mientras cargan los nuevos (visto en la sabana y con los pingüinos).
  Que no se vea nada antiguo nunca: ni al cargar, ni si un dibujo falla, ni al volver a una jaula. Con una prueba que falle hoy, de cada caso.
- **Un solo poste de flechas** en el cruce de encima de los leones: hay dos casi pegados (casillas 45,33 y 47,32).
- **Cartel de la sabana** con jirafa, cebra y gacela, en vez de solo la jirafa.

**Bloque 5 · Libro y carteles** (2026-12-28)
- **Hecho el 2026-12-29; falta que David lo vea,** sobre todo el dibujo del cartel del acuario. Cómo quedó, en la [spec de carteles](superpowers/specs/2026-12-25-carteles-recintos-design.md).
  Capturas de antes y después en el repo privado, `art-work/parque-3d/laminas/bloque-5/`. No hizo falta Blender. Con los delfines grises aprobados: repetir `cartel_acuario.py` y `parque_grande.py`, e importar el parque.
- **Pendiente, de antes:** en el zoo grande, el cartel de los pingüinos pisa una casilla de camino (216, 1056).
- **Visto en el bloque 4:** en el libro aún puede salir un instante el animal de píxeles, mientras llegan los retratos o si fallan (`BookScene`, `picture` y `photo`). Usar las figuritas (`standImage`).
- **Libro sin números de página,** en ningún sitio: ni en el de la tienda, ni en los carteles de jaula, ni en los de zona. Fuera el «3 de 18» de los capítulos largos y del libro de siempre.
  Los puntitos no son números y se quedan (lectura de Claude, dicha a David). El «3 de 5» del recuento de animales también se queda.
- **Carteles que abren sus páginas:** plan aprobado y dentro de la 2.14.0 ([spec](superpowers/specs/2026-12-25-carteles-recintos-design.md)). El de una jaula, solo sus animales, los que se tienen y los que faltan; el de zona («Granja»), todas sus jaulas y especies.
- **Cartel del acuario,** en el sitio A: junto a la puerta, a la derecha del camino. En el zoo grande la puerta está en la casilla (19, 86) y el cartel va hacia la (22, 88); ajustarlo sin pisar el arbusto ni el precio. Enseñar a David el dibujo definitivo.

**Bloque 6 · Para quien no lee** (2026-12-28). Aprobado para la 2.14.0; detalle en la [spec](superpowers/specs/2026-12-25-sin-leer-design.md).
- **Hecho el 2026-12-29, menos los siete pedestales; falta que David lo vea jugando.** Detalle en la spec › «Cómo quedó».
- [ ] **A confirmar por David** (decidido por Claude, fácil de deshacer): el tablón se abre al momento, desde donde esté la cuidadora; elegirlo en el mapa del zoo la lleva delante, pero no lo abre; durante el tutorial, tocarlo no lo abre.
- **Animales que se paran:** solo el más cercano a la cuidadora.
- **Tablón:** se abre solo al tocarlo, con una zona amplia para los pequeños. Ni al pasar ni al pararse delante.
- **Huellitas** en la tienda en vez de «Tienes 1 de 5».
- **La mano del tutorial** señala las huellas del suelo cuando ya las hay, no el botón.
- **Tienda, siete pedestales:** reparto aprobado por David (28): Luna, dos jaulas nuevas, otro animal de la última jaula, premio al que ahorra y dos de lo más barato. Se hace con el bloque 2.

### Visto por Claude al preparar las láminas (2026-12-28), para el bloque que toque

- **La página se cerró sola una vez** en el Chrome de pruebas, tras saltar por siete zonas seguidas, con la imagen al doble. Al entrar de nuevo y mirar solo dos zonas no pasó. Causa sin saber; puede ser la memoria: mirarlo al medir en el móvil.
- **Mapa tras comprar:** visto el 29: no es un fallo. Comprando en la tienda otra cabra y un panda en la misma visita, parpadean los dos. Lo de antes salió de un guion; no se sabe qué hizo distinto, quizá compró sin pasar por la tienda.
- ~~**En árabe no se veían los nombres del parque.**~~ Arreglado el 29 (`placeLabel` en `ui/theme.ts`, ya sin `rtl`): Phaser pinta fuera de su dibujo el texto con `rtl` y `setResolution`. Visto en árabe y en español, con las dos vistas. Por el código, en la 2.13.0 publicada les pasa solo a los nombres de los recintos; tienda, clínica y tablón, no.
- **Cura en pantalla baja, arreglado** (29): la barra de progreso ya no pisa las medicinas (`core/cureLayout.ts`).
- **La cruz de la clínica** (David dijo que sí a suavizarla, 28) **tiene los bordes a escalones** en el aviso de aprender (se pinta con líneas, `ui/clinicCross.ts`), junto a dibujos suaves. Suavizarla en todos los sitios donde sale. **Hecho el 2026-12-29** (bloque 6).

## Decidido por David (no volver a preguntarlo)

- **Todo nuevo:** en la 2.14.0 no se ve nada del diseño antiguo, ni emojis que hagan de dibujo, ni un dibujo viejo de reserva mientras carga otro. Las pruebas cambian en coherencia, sin exigir menos.
- **Los niños no pierden sus avances** al crecer el zoo.
- Vista B, la más tumbada. Estilo de las láminas aprobadas para todo el parque. «Zoo Esponji» en el arco, igual en todos los idiomas.
- Bancos, carritos y papeleras, junto al camino y mirando hacia él. Río, viento y cascada con vida; el viento, en el mismo sentido para todo. Sin pato en la barca.
- Los avisos del juego no tapan a la cuidadora; los objetos del parque sí pueden. Tableros con el mismo mapa del botón, sin «estás aquí».
- Cruz de la clínica verde con huella. Ojos A de los elefantes. Cuello largo de las jirafas.
- En el acuario solo se enseñan los animales que hay dentro: delfines. Por ahora, los delfines no se ponen malitos (28; ya es así y tiene su prueba en `acuario.test.ts`).
- **Que los animales suban al tocar** la montaña o el columpio: sí, pero en una versión posterior (28). En la 2.14.0 suben solos.
- **Tamaños de los animales** (pandas, Jose, Pío y panteras) y sus colores: se quedan como están, menos Miga y Kiko (28).
- **Cosas del parque que hacen algo al tocarlas y sonidos de los animales**, el canto de Kiko incluido: sí, pero cuando todo lo demás esté hecho y el juego esté bien (28).
- **Menús:** portada solo con ▶, índice del libro sin nombres, avisos de aprender sin frase, Ajustes con nombres, «¿Salir?» con dibujos y el mapa, como están (28).
- Luna no cambia de forma, color, brillo ni tamaño.
- **Visitantes:** cejas sobre la piel, nunca sobre pelo, velo o gorro; parejas de la mano; quien va en silla de ruedas y el abuelo del bastón no montan. Los dos cuidadores llevan el
  uniforme de la cuidadora y son graciosos, pero no tontos; saludan de varias maneras y no siempre.
- La cuidadora corre si el destino está lejos o en el borde, o tras unos 5 segundos de mando; a caballo va más deprisa.

## Cómo se trabaja

- **Un solo Blender y una sola sesión en `game/src`** a la vez. Nada pesado en paralelo. Pruebas de juego con `--workers=1`, al final.
- Cada parte va en su propia sesión; la principal coordina, encarga la revisión y sube ([equipo](equipo.md)). Desde el 28 se hace en T3 Code (normas en `CLAUDE.md`); los identificadores `local_…` del plan de la noche ya no sirven.
- Blender no gasta límite mientras dibuja. Las tandas largas se retoman solas: `visitantes-3d/tanda.py` y `bocas/bocas.py`, con su registro. De cada pieza se guardan el guion y el `.blend`.
- **GitHub:** código y documentos aquí; dibujos, láminas y Blender, solo en el privado. Antes de subir se mira todo lo pendiente, también los guardados intermedios. `main` y Play piden permiso cada vez.
- Un arreglo, dos intentos como mucho. Cada fallo, con su prueba. Lo visual lo valida David.
- Las normas completas están en [`CLAUDE.md`](../CLAUDE.md) y [`game/README.md`](../game/README.md).

## Fuera del 3D

- **AdMob, cambio de cuenta (31):** cuenta anterior cancelada por David, app y dos bloques creados en la nueva, `app-ads.txt` publicado solo con la nueva e identificadores puestos. Las versiones viejas se quedan sin anuncios hasta que se actualicen (David: no pasa nada). `check:manifest -- --publicar` avisa si se mezclan cuentas. La app quedó «Lista» el 2027-01-01.
- **Web:** el año del copyright está cambiado en el código y sin publicar. Los tráileres de la web y del kit de prensa son de la 2.6.0.
- **Al publicar la 2.14.0:** subir `ultima` en el servidor (aviso para actualizar), poner al día el muro del tablón y hacer la foto del zoo para el histórico.
- **Comunidad:** la votación de diciembre está cerrada y no hay otra abierta. Quedaron como ideas los animales que se escapan y la heladería.
- **Más adelante:** taquilla de entrada, día y noche, atardecer y luciérnagas, Capacitor 9 con AGP 9, e imágenes más ligeras.
