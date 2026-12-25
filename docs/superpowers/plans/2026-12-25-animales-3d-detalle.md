# Animales en 3D — detalle de los bloques 6 a 14

> Borrador del 2026-12-25, escrito **sin Blender y sin tocar el juego**. Completa a `2026-12-24-animales-3d.md`: sus reglas mandan (una sesión por
> bloque, sin subagentes, cinco vistas, pruebas mínimas, dos intentos por arreglo, tres horas por bloque). La sesión principal repasa cada bloque antes
> de lanzarlo. Lo investigado de cada especie, en `art-work/<especie>-3d/COMPORTAMIENTO.md` del repo privado.

**Si algo no cuadra con `2026-12-25-animales-3d-noche.md`, manda ese:** unos 60 minutos por especie. Si no da tiempo a todo, primero que se vean, coman y se curen; lo que se deja
y se apunta es, por este orden, lo de moverse distinto (deslizarse, correr, seguir a otro) y revolcarse.

Los números de línea son de la mañana del 2026-12-25, con otra sesión tocando el código a la vez: si no cuadran, buscar por el nombre.

## Lo que vale para todos (leer antes de cualquier bloque)

Encontrado leyendo el código. Cada punto se arregla **una vez**, en el primer bloque al que le toque.

1. **Falta el alto de casi todos los aspectos.** `HEIGHT_3D` (`game/src/data/looks3d.ts:10`) solo tiene un alto por especie más algunas crías. Sin
   alto, `dressPenAnimal` (`game/src/world/Animal3d.ts:96`) deja el dibujo de siempre **sin avisar**. Cada bloque dice los que añade.
2. **La cabeza de los altos no se puede tocar.** La zona de toque se calcula con el radio, no con el alto (`tapDistance`, `game/src/core/interaction.ts:79`,
   con `TAP_REACH` 14, `WorldScene.ts:59`): llega a unos 22 px sobre los pies en caballo y cebra, 32 en la jirafa y 36 en los elefantes. En 3D miden 39,
   35, 66 y 49. Un niño toca la cara. Primero le toca a los **caballos**.
3. **La carita 🤒 y los corazones salen a media altura:** `anchorOf` (`Pens.ts:813`) sube 16 px más el radio, y `hearts` y `celebrate`, 14–16 fijos. En
   una jirafa quedan en mitad del cuello. Con el alto de `HEIGHT_3D` se arregla para todos. También en los caballos.
4. **Los amigos no se mastican.** `STOOP.especial` (`looks3d.ts:36`) agacha y mastica. Vale para manzanas; no para la gallina de las ovejas ni la piedra de los pingüinos.
5. **Memoria del móvil.** Medido con los 17 animales hechos: cada hoja `paseo` ocupa 4,4–5,8 MB ya abierta, aunque pese 0,1 MB en disco; cada `comida`,
   14,7 MB; cada `cuidado`, 4,9 MB. Ninguna se suelta nunca. Con los 52 animales, solo las de paseo serían unos 270 MB. Antes de la tanda final conviene:
   hojas `paseo` a 96 px en todo lo que mida menos de 16–20 px, y soltar `comida` y `cuidado` al cerrar su pantalla. **Es lo que más puede hacer que un
   móvil barato se cierre**, y el tope de 40 MB del plan no lo ve, porque mira el disco.
   **Programado el 2026-12-25, con las pruebas de juego a medias** (medido en el PC con un móvil simulado y el zoo completo, 51 animales; falta el móvil de David):

   | MB de dibujos abiertos | Antes | Ahora |
   |---|---|---|
   | Todo el juego, parado | 409 | 173 |
   | Solo hojas de paseo, parado | 335 | 101 |
   | Todo, en el peor momento de recorrer el zoo a caballo | 409 | 303 (medido con el margen en 3 s; después se bajó a 1,5) |
   | Tras dar de comer a cuatro y cerrar | 467 | 175 |

   Cómo funciona, en `game/README.md` › Animales en 3D. No ha hecho falta achicar a los pequeños a 96 px. **Quedan siempre abiertos** los dos leones (10 MB de paseo y
   30 de comer) y la cuidadora (17): se cargan al arrancar. Los 30 de los leones son lo siguiente que se podría soltar.
6. **Pruebas mínimas** de cada bloque, las del plan: tipos, `npx vitest related --run <archivos tocados>` y una prueba de juego de 3 casos como mucho.
7. **Al acabar cada bloque**, como siempre: tira, GIF y foto en el privado, documentos al día, commits en los dos repos sin subir e informe. No empezar el siguiente.

Hojas que se repiten en todos, y que abajo se llaman **«las comunes»**:
- `paseo`: `quieto0-3`, `parpadeo0-1`, `guino0-1`, `estornuda0-3`, `bosteza0-2` y, en las cinco vistas, `anda-*0-7` y `pie-*0`.
- `comida` (320 px): `quieto0-3`, `parpadeo0-1`, `guino0-1`, `mira-` y `abre-` a `izq`, `cen` y `der`, `agacha0-1`, `mastica0-3`, `relame0-2`, `asco0-2`, `feliz0-2`.
- `cuidado` (320 px): `enfermo0-3`, `estornuda0-3`, `feliz0-2`.

---

## Bloque 6 — Ovejas (una sesión)

Lana, Bolita, Trueno, Algodón y Rizos (`PENS.ovejas`, especie `oveja`; aspectos `oveja`, `oveja-bolita`, `oveja-trueno`, `oveja-algodon` y `oveja-rizos`: ya son
cinco, no hace falta `OWN_LOOK_3D`). En el libro (`es.ts:232-240`): Lana, «la primera oveja de la granja. Su mejor amiga es una gallina»; Bolita, «redonda
y tostada. Cuando corre parece una pelota de lana»; Trueno, «la oveja negra. Tiene nombre de tormenta, pero es muy miedoso»; Algodón, «tan suave que los
visitantes no quieren dejar de acariciarlo»; Rizos, «la lana gris y llena de caracoles. ¡Nunca se peina!».

- **Comidas** (`animals.ts:107`): lechuga y maíz, `come`; gallina, `especial` (**amiga**, `foods.ts`); carne y calcetín, `rechaza`.
- **Altos** (`HEIGHT_3D`): `oveja` 20 (ya está), `oveja-bolita` 19, `oveja-trueno` 20, `oveja-algodon` 21 y `oveja-rizos` 20.
- **Recinto:** 256×176 px, sin agua: **no beben**. Estorban el árbol (16×16) y el tocón (32×16); rocas, margaritas y girasoles se pisan.
- **Reutiliza:** la pieza común tal cual, como las cabras (`rest: 'pie'`). Ni `drinks` ni `swims`.

### Tarea 1: Dibujar

- [x] Leer `oveja-3d/COMPORTAMIENTO.md`. Modelo de una pieza: el cuerpo es una nube lisa con bultos suaves, **no bolas pegadas**. Cara sin lana y ojos grandes con brillo.
  Blancos en crema, no puros (protocolo). Trueno, con bordes algo más claros, como las panteras.
- [x] Imagen quieta de las cinco, también a 20 px, junto a Nube (la cabra blanca) y Bills. Si Lana y Nube se confunden, retocar: a las cabras ya les pasó al revés.
- [x] Las comunes, más en `paseo`: `pasta0-3`, `rumia0-1`, `bala0-1`, `sacude0-3`, `estira0-1`, `brinca0-3` y `propio0-4`; en `comida`, `mimo0-2` (frota la cara contra la gallina).
  `propio`: Lana, la gallinita en la cabeza; Bolita, rueda y acaba sentada; Trueno, respingo y se asoma; Algodón, se infla; Rizos, sopla el rizo.

### Tarea 2: En el juego

- [x] `especial` propio: `mimo` y `feliz`, sin `agacha` ni `mastica` (punto 4 de arriba). Prueba unitaria: en ese gesto no sale ningún dibujo de comer.
- [x] **No romper las caricias.** `pet` (`Pens.ts:875`) las aparta de quien pasa a menos de 14 px, las lleva hacia el visitante parado y hace que sigan 5 s a la
  cuidadora. Pone un destino aunque estén a mitad de un gesto, y el gesto se corta: está bien así, pero hay que verlo. Los corazones, según el punto 3.
- [x] Que Bolita no ruede de verdad por el recinto: gira en su sitio. Moverse durante un gesto se saltaría los choques de `core/flock.ts`.
- [x] Ir en rebaño: **se hizo al final** (`herd`), porque el encargo de la noche lo pedía. Lo que decía esto: Lo de verdad sería seguirse, pero `follows` solo existe para los que nadan (`core/animal3d.ts:35`) y las caricias ya las juntan.

### Tarea 3: Pruebas y enseñar

- [x] `tests/e2e/ovejas3d.spec.ts`, sin azar y que falle antes: las cinco con su hoja y un visitante que acaricia a una, con corazones; lechuga, `come`, gallina, `mimo` sin
  masticar, y carne, `asco`; malita y curada.
- [x] Tira, GIF y foto con un visitante dentro. Para la tanda final: `recintos` y lo que haya de la granja de contacto.

**Puede fallar:** que parezcan cabras; que Trueno sea una mancha negra; que Rizos a 20 px sea solo una oveja gris (caracoles grandes y pocos, no muchos y finos).

---

## Bloque 7 — Cerdos (una sesión, la más larga: trae el baño y el barro)

Rosita, Morrito, Trufa, Bellota y Churro (`PENS.cerdos`, especie `cerdo`; aspectos `cerdo`, `cerdo-morrito`, `cerdo-trufa`, `cerdo-bellota` y `cerdo-churro`). En el
libro (`es.ts:242-250`): Rosita, «le encanta revolcarse en el charco de barro»; Morrito, «lo huele todo con su morro. Siempre encuentra la comida antes que
nadie»; Trufa, «color melocotón y muy presumida. Después del baño se pasea para que todos la vean»; Bellota, «el que más rápido se ensucia de la
granja»; Churro, «negro y muy dormilón. Ronca tan fuerte que despierta a las gallinas».

- **Comidas** (`animals.ts:173`): zanahoria y maíz, `come`; manzana, `especial`; carne y calcetín, `rechaza`.
- **Altos:** `cerdo` 18 (ya está), `cerdo-morrito` 18, `cerdo-trufa` 17, `cerdo-bellota` 18 y `cerdo-churro` 19.
- **Recinto:** 256×176 px. Sin charca en el mapa: el charco lo pone el juego en el hueco libre más céntrico (`puddleSpot`, `core/care.ts:150`; `addPuddle` en
  `Pens.ts`). Por los adornos de hoy sale en el centro justo: 48×48 px de dibujo y una elipse de unos 18 px de radio que se pisa. Estorban el refugio,
  el comedero, el barril, las calabazas y el arbusto.
- **Reutiliza:** la pieza común y `bola` de `pandas_juego.py` para revolcarse. **Trae dos piezas nuevas**, el baño y el barro en el recinto, que usarán los elefantes.
- **Cómo funciona hoy:** el charco se pone de barro cada 2–5 minutos. Quien lo pisa tiene un 30 % por segundo de mancharse (`SOIL_CHANCE`, `Pens.ts:109`;
  `puddleSteps`, `:500`). Las manchas son cuadraditos encima del sprite (`drawMudMarks`, `:456`). Al tocar a un sucio se abre `CleanScene`, que usa el
  dibujo de siempre y cambia de cara con `showFace`; las manchas las pinta `drawSpots` (`CleanScene.ts:318`).

### Tarea 1: Dibujar

- [x] Leer `cerdo-3d/COMPORTAMIENTO.md`. Modelo liso de una pieza, morro en disco, orejas caídas hacia delante y rabito de muelle. Imagen quieta de los cinco, también a 18 px.
- [x] Las comunes, más en `paseo`: `hoza0-3`, `rasca0-3`, `revuelca0-5` y `propio0-5`. En `comida`, `mastica` con la boca abierta y migas.
- [x] En `cuidado`, seis dibujos de **baño**: `bano-frente`, `bano-lado` y `bano-culete`, y los mismos con `-barro`. El otro lado es el mismo dado la vuelta. Más `bano-risa0-1`.
- [x] Hoja nueva `<look>-barro`, que solo se pide si se ensucia: las cinco vistas de andar, `pie-*`, `quieto`, `parpadeo` y `sacude0-3`, con barro (51 dibujos y los 4 de sacudirse).
  Sucio no hace más gestos que ese: así no hay que sacar dos veces la hoja entera. Medir su peso y anotarlo.

### Tarea 2: El baño en 3D

- [x] Prueba unitaria primero: qué dibujo toca en cada paso. Con cacahuete, frente con barro; con el cepillo, la cara que toque; con jabón, agua y toalla, frente limpio.
- [x] `dressCleanAnimal` en `world/Animal3d.ts`, al estilo de `dressCareAnimal`: el limpio debajo y el de barro encima, que se borra según avanza el cepillo **en esa cara**.
  Con 3D, ni `drawSpots` ni `showFace` pintan nada. Sin hojas, todo como hoy.
- [x] No tocar `core/cleaning.ts`, el esfuerzo de cada paso, los sonidos ni las estadísticas. `onDrag` mide sobre `this.animal.getBounds()`: el sprite de siempre sigue
  ahí, sin pintarse, y vale. Comprobar que el muñeco no se sale mucho de esa caja: si sobresale, frotarle la oreja no contaría.
- [x] La piscina (`drawPool`) se ve por delante de las patas y detrás del cuerpo: mirarlo, porque el muñeco pisa más abajo que el dibujo de siempre.

### Tarea 3: El barro en el recinto

- [x] Sucio y con su hoja lista, se ven los dibujos con barro y se quitan los cuadraditos. Mientras llega la hoja, los cuadraditos, como hoy.
- [x] **Revolcarse** como dato de la especie (`wallows`), copiando la forma de `drinks`: si el charco está de barro y él está limpio, sano y sin nadie dentro, cada
  60–120 s va al centro, se revuelca y sale sucio. Usa la misma regla de ensuciarse (`soil`), para que cuente igual en las estadísticas.
- [x] **Cuidado con el ritmo del juego:** hoy se ensucian por azar. Si se revuelcan seguido, los cinco estarán sucios casi siempre y será una tarea sin fin para el niño.
  Probar que, sin limpiar a nadie, no hay más de dos revolcones por minuto en total. Bellota puede ir el doble que los demás: es lo que dice su página.
- [x] El charco está en el camino de todos: mientras uno se revuelca, los demás lo rodean con `room`, como al beber.

### Tarea 4: Pruebas y enseñar

- [x] `tests/e2e/cerdos3d.spec.ts`: los cinco con su hoja y uno que se revuelca, sale con barro y se le nota; el baño entero, con las cuatro caras y limpio al final;
  malito y curado (un malito no está sucio: `fallSick` lo limpia).
- [x] Tira, GIF, foto del charco y las cuatro caras del baño en una imagen. Para la tanda final: las de limpieza y la lección de limpiar del tutorial.

**Puede fallar:** que el baño salte de tamaño al pasar de cara; que Churro, tan oscuro, no se note sucio (su barro, más claro que él); y el tutorial, que enseña a limpiar
con un cerdo: durante la lección no hay gestos.
**Ficha de Play:** en los países de mayoría musulmana va sin cerdos. Las imágenes de este bloque no se usan ahí.

---

## Bloque 8 — Caballos (una sesión)

Canela, Lucero, Tizón y Mancha (en `PENS.establo`, con las gallinas; especie `caballo`; aspectos `caballo`, `caballo-lucero`, `caballo-tizon` y `caballo-mancha`). En el
libro (`es.ts:252-266`): Canela, «marrón como la canela. Por una manzana te sigue hasta el fin del mundo»; Lucero, «una mancha blanca en la frente. Parece una estrella»;
Tizón, «negro como el carbón. De noche solo se le ven los ojos»; Mancha, «las patas blancas. ¡Parece que lleva calcetines!».

- **Comidas** (`animals.ts:116`): zanahoria y maíz, `come`; manzana, `especial`; huevo y piedra, `rechaza`.
- **Altos:** `caballo` 39 (ya está); `caballo-lucero`, `caballo-tizon` y `caballo-mancha`, 39. Radio, 11.
- **Recinto:** 256×176 px, **sin agua: no beben**. Estorban el refugio (48×16), el comedero, el barril, dos calabazas, el espantapájaros y el arbusto. Ocho animales dentro.
- **Reutiliza:** la pieza común, `rest: 'pie'`, y `tail` de `cuidadora_juego.py` para crin y cola. Ni `drinks` ni `swims`.

### Tarea 1: Dibujar

- [x] Leer `caballo-3d/COMPORTAMIENTO.md`. Imagen quieta de los cuatro, también a 39 px, junto a la cuidadora, Bills y Mochi, antes de sacar todo.
- [x] Las comunes, más en `paseo`: `mosca0-3`, `escarba0-3`, `labio0-1`, `cabezada0-2`, `relincha0-2`, `resopla0-1` y `propio0-5`. El paso, con la cabeza que sube y baja y la crin
  que llega tarde. En `comida`, coge la manzana con los labios (`agacha`) y mastica de lado.
- [x] Comprobar que cola y crin no tocan el borde del cuadro. Es el primer animal largo: de lado puede hacer falta una hoja `paseo` más ancha que 128 px.

### Tarea 2: Montar, con el dibujo de siempre

**Lo más delicado del bloque.** `Mount` crea su caballo con `createAnimal` (`world/Mount.ts:50`), y `createAnimal` viste en 3D a todo el que tenga hojas (`world/Actors.ts`). El
día que `caballo` entre en `SPECIES_3D`, el caballo montado saldría en 3D sin que nadie lo pida.

- [x] Prueba que falla primero: el caballo de `Mount` no lleva dibujo 3D nunca, ni con la cuidadora ni con un visitante.
- [x] Hacerlo con una opción de `createAnimal` para no vestirlo, que solo usa `Mount`. Con el dibujo de David, el caballo va oculto y no se notaría; por capas, o al llegar
  y al esperar aparcado, sí: medio jinete en píxeles encima de un caballo de 39 px.
- [x] Mirar el cambio al subir y al bajar: en 3D mide 39 px y el de siempre, bastante menos. Se verá encoger. Es lo decidido por David (montar, al final); enseñárselo en un GIF.
- [x] Ida y vuelta: `lend`, `giveBack`, `callHorse` y `endRide` (`Pens.ts`) esconden y enseñan el sprite; el 3D lo sigue (`dress` copia `visible`). Probar que al volver no
  se queda a medio gesto ni aparece dos veces.

### Tarea 3: En el juego

- [x] La zona de toque y la carita, puntos 2 y 3 del principio: aquí se arreglan para todos. Prueba unitaria: tocar la cabeza de un caballo lo elige; tocar una gallina que
  tiene delante elige a la gallina.
- [x] Con radio 11 y 39 px de alto tapan a las gallinas de detrás. No se tocan los radios: se mira en una foto con los ocho.

### Tarea 4: Pruebas y enseñar

- [x] `tests/e2e/caballos3d.spec.ts`: los cuatro con su hoja, uno montado con el dibujo de siempre y otra vez en 3D al bajarse; manzana, `especial`, y piedra, `asco`; malito, que
  además no se puede montar (`isRideable`, `core/riding.ts:83`), y curado.
- [x] Tira, GIF y foto del establo. Para la tanda final: `caballos`, `recorrido` y todo lo de los visitantes montados.

**Puede fallar:** parecer burros o ponis (orejas cortas, cuello largo y arqueado); Tizón, negro sobre hierba (contorno de luz, como Noche).

---

## Bloque 9 — Gallinas y gallo (una sesión)

Pepa, Clo, Miga y Kiko (en `PENS.establo`, con los caballos). Son **dos especies**: `gallina` (aspectos `gallina`, `gallina-clo` y `gallina-miga`) y `gallo` (`gallo`). En
el libro: Pepa, «pone un huevo cada mañana. Luego lo cuenta a gritos por todo el establo»; Clo, «busca granos de maíz por todos los rincones»; Miga, «blanca y
esponjosa. Se vuelve loca por una miga de pan»; Kiko, «canta cuando sale el sol. ¡Y despierta a todo el zoo!».

- **Comidas** (`animals.ts:126` y `:135`): gallina, maíz y lechuga, `come`; pan, `especial`; pescado y piedra, `rechaza`. Gallo, maíz y pan, `come`; huevo, carne y calcetín,
  `rechaza`; **no tiene `especial`**.
- **Altos:** `gallina` 13 y `gallo` 15 (ya están); `gallina-clo` 13 y `gallina-miga` 13. Hojas `paseo` a 96 px, como los patos. Radio pequeño: caben entre los caballos.
- **Recinto:** el del bloque 8, sin agua. No beben ni nadan.
- **Reutiliza:** de `pato_juego.py`, el cuerpo de pájaro, el pico, las alas y el baño de plumas; en el juego, la pieza común.

### Tarea 1: Dibujar

- [x] Leer `gallina-3d/COMPORTAMIENTO.md`. Imagen quieta de los cuatro, también a 13 px, junto a Nico y Pluma: que nadie los tome por patos (cresta, pico corto y en punta, patas con
  dedos, cola hacia arriba).
- [x] Las comunes, más en `paseo`: `pica0-2`, `escarba0-3`, `peina0-2`, `polvo0-3` y `propio0-5`; en Kiko, además, `presume0-3`. Al andar, la cabeza va adelante y atrás: ocho dibujos
  bastan si se queda quieta tres y salta en uno. En `comida`, `agacha` es picotear y `mastica`, tragar con el cuello estirado.

### Tarea 2: En el juego

- [x] Dos entradas en `SPECIES_3D`, `gallina` y `gallo`, con los gestos comunes escritos una sola vez. `especial` de `gallo` no hace falta; comprobar que nada la pide.
- [x] El canto de Kiko es **solo un gesto**: no mira la hora ni despierta a nadie, y no suena. El amanecer del juego está apartado (David, 24 dic).
- [x] Que no las tape un caballo: se dibuja delante quien tiene las patas más abajo, y un caballo mide el triple. Mirarlo en la foto; si pasa mucho, es tema de la jaula nueva del
  parque, no de este bloque.

### Tarea 3: Pruebas y enseñar

- [x] `tests/e2e/gallinas3d.spec.ts`: los cuatro con su hoja y sus dos especies; pan, `especial` en Miga, y Kiko con pan, `come`; malito y curado.
- [x] Tira, GIF y foto con los ocho del establo.

**Puede fallar:** a 13 px, los gestos pequeños (peinarse) no se ven; que manden los grandes. Un huevo de menos de 3 px tampoco se ve: exagerarlo.

---

## Bloque 10 — Pingüinos (una sesión)

Pingu, Copito, Frac, Tobogán y Hielo (`PENS.pinguinos`, especie `pinguino`; aspectos `pinguino`, `pinguino-copito`, `pinguino-frac`, `pinguino-tobogan` y `pinguino-hielo`). En
el libro (`es.ts:268`): Pingu, «anda como un señor con prisa. ¡Pero en el agua es un cohete!»; Copito, «regala piedrecitas a quien más quiere»; Frac, «muy elegante,
de blanco y negro. Parece que va a una boda»; Tobogán, «se tira por la nieve con la barriga. ¡Yujuuu!»; Hielo, «el más pequeño. Tiene las plumas azuladas».

- **Comidas** (`animals.ts:98`): pescado, `come`; piedra, `especial`; zanahoria, pan y calcetín, `rechaza`.
- **Altos:** `pinguino` 17 y `pinguino-hielo` 13 (ya están); `pinguino-copito`, `pinguino-frac` y `pinguino-tobogan`, 17. Hielo, hoja a 96 px.
- **Recinto:** 256×176 px en (80,480), de nieve. **Dos aguas en el mapa**: `agua-110`, 48×80 en (176,16), que es la catarata de hielo, y `agua-112`, 48×48 en (176,96), la charca de
  verdad. El témpano (72,96) se pisa; dos pinos estorban.
- **Reutiliza:** `swims` de los patos, el agua que corta el cuerpo (`PLANO` de `patos_juego.py`) y la estela.

### Tarea 1: Dibujar

- [x] Leer `pinguino-3d/COMPORTAMIENTO.md`. Imagen quieta de los cinco, también a 17 px. Negros con el borde algo más claro y barriga crema.
- [x] Las comunes, más en `paseo`: `salta0-2`, `desliza0-3`, `sacude0-3`, `atusa0-2`, `propio0-4`, y para el agua, `nada-*0-3` en las cinco vistas, `flota0-1` y `zambulle0-2`.
  Unos 125 dibujos: como los patos, los que más llevan; medir el peso.
- [x] En `comida`, `regalo0-3`: coge la piedra, la mira y la deja. `mastica` es tragar el pescado entero.

### Tarea 2: Nadar en su charca

**Con el código de hoy no nadarían bien.** `poolOf` (`core/swim.ts:35`) se queda con la **primera** agua que encuentra dentro del recinto. Aquí es la catarata: nadarían
hacia arriba por el hielo.

- [x] Prueba que falla primero, con los datos reales del mapa: la charca de los pingüinos es `agua-112`. Arreglarlo eligiendo el agua que no sea la catarata (por su dibujo o con un
  dato en `swims`), sin que cambie nada en los patos.
- [x] La charca es pequeña: 48×48, y quitando orillas (`BANK`) quedan **22×30 px** para nadar. Caben dos pingüinos de 17 px. Hace falta un tope (`atMost: 2`) y `share` bajo (0,3), con turnos:
  quien sale deja sitio. Prueba: con cinco, nunca más de dos dentro.
- [x] Pingu, «un cohete»: `speed` 2, como Remo. En 22 px se le verá dar vueltas; es gracioso, pero hay que mirarlo.
- [x] **No unir la catarata con la charca** en este bloque. Cuando se rehaga su jaula en el parque, charca grande: entonces nadarán todos. Va en el borrador del parque.

### Tarea 3: Deslizarse por la nieve

- [x] Lo más propio del animal, y hoy ningún gesto se mueve del sitio. Hacerlo como **otra manera de andar**, no como gesto: a veces, al ir a un sitio lejano y en línea recta, usa los
  dibujos `desliza` y va al doble. Así los choques, el agua y los demás animales siguen igual, porque sigue siendo un paseo.
- [x] Solo por nieve, no al entrar al agua, y nunca malito. Tobogán, la mitad de las veces; los demás, una de cada seis. Prueba unitaria con azar fijo.
- [x] (No hizo falta.) Si a los dos intentos no queda bien, se deja solo el gesto en el sitio y se apunta.

### Tarea 4: Pruebas y enseñar

- [x] `tests/e2e/pinguinos3d.spec.ts`: los cinco con su hoja, uno nada en la charca y otro se desliza; pescado, y piedra sin masticar; malito, que sale del agua, y curado.
- [x] Tira, GIF, foto del recinto y otra nadando. Mirar que la caja de «ven a la orilla» (`isComing`, `meetingPoint`) funciona con una charca tan pequeña.

**Puede fallar:** los cinco son blancos y negros a 17 px. El color no basta: collar, copete, pajarita, barriga y tamaño. Si dos se confunden, exagerar la forma.

---

## Bloque 11 — Jirafas (una sesión)

Lola y Pecas (en `PENS.sabana`, especie `jirafa`; aspectos `jirafa` y `jirafa-pecas`). En el libro (`es.ts:278`): Lola, «tan alta que ve todo el zoo. Avisa a todos cuando llega la
comida»; Pecas, «las manchas más oscuras. Su lengua es larguísima… ¡y azul!».

- **Comidas** (`animals.ts:69`): lechuga y manzana, `come`; plátano, `especial`; carne y calcetín, `rechaza`.
- **Altos:** `jirafa` y `jirafa-pecas`, 74 (eran 66; el 2026-12-25 se les alargó el cuello, lo pidió David). Radio, 16.
- **Recinto:** la sabana, 352×192 px en (224,48), con cebras y gacelas. Una charca de 48×48 en (480,160): medido en el mapa el 2026-12-25; aquí ponía (256,112). La acacia pequeña bloquea parte de la orilla izquierda (448–464 × 160–176) y a la
  derecha quedan 32 px de hierba.
- **Reutiliza:** la pieza común y `drinks` de las panteras.

### La charca de la sabana (vale para los bloques 11, 12 y 13)

Dos jirafas, dos cebras y cuatro gacelas, en una sola charca. `waterEdge` (`core/flock.ts:163`) busca sitio a la izquierda o a la derecha, y deja 24 px entre los que beben. Se
decide una vez, aquí, y los otros dos bloques solo ponen sus números:

| Especie | `reach` (a cuánto del agua se planta) | `snout` (del centro al hocico, bebiendo) | `every` |
|---|---|---|---|
| Jirafa | 20 (hecho) | 37 (hecho) | 80 000 |
| Cebra | 6 (hecho) | 20 (hecho) | 40 000 |
| Gacela | 2 (hecho) | 11 (hecho) | 40 000 |

Son orientativos: se miden sobre el dibujo ya sacado. La prueba de `tests/unit/flock.test.ts:223` obliga a que `snout - reach` pase de 8, para que nadie pise el agua.

- [x] Prueba unitaria con la sabana del mapa: cada especie encuentra al menos un sitio para beber con los ocho dentro. Si la jirafa solo cabe por la derecha, vale. Si no cabe por ninguna,
  no se mueve la acacia: se avisa y se apunta para su jaula nueva.

### Tarea 1: Dibujar

- [x] Leer `jirafa-3d/COMPORTAMIENTO.md`. Manchas lisas y grandes, pocas: a 66 px las pequeñas hacen ruido.
- [x] **El cuadro.** Es el animal más alto: a 128 px por dibujo, y con un móvil que amplía 3 o 4 veces, se verá más borroso que los demás. Sacar una prueba a 128 y otra a 192 px antes de sacarlo
  todo, mirarlas en el móvil de David y elegir. **Va a 208 (192 antes de alargar el cuello); falta verla en su móvil.** A 192, la hoja ocupa más del doble de memoria, pero solo son dos animales.
- [x] Las comunes, más en `paseo`: `lengua0-3`, `cabezada0-2`, `vigila0-2`, `bebe0-4` (abre las patas en dos tiempos) y `propio0-4`.
- [x] `comida` y `cuidado` son **retratos**: cabeza, cuello y hombros, no el cuerpo entero, o la cara saldrá diminuta. **Se hizo de cuerpo entero, con el cuello largo** (ver «Dudas para David»). Comparar con cómo se ve el retrato de hoy en `FeedScene` y `CureScene`.

### Tarea 2: En el juego

- [x] La zona de toque y la carita (puntos 2 y 3), si no las dejó hechas el bloque 8. Aquí es donde más se nota: hoy la cabeza no se puede tocar y los corazones salen en el pecho.
- [x] `FeedScene`: que la bandeja y el cartel de arriba no tapen la cabeza. Los botes de alegría (`delight`) la suben más todavía.
- [x] Tapa a las gacelas que tiene detrás. Es normal, pero no debe tapar **el toque**: si tocas una gacela que se ve entre las patas, se elige la gacela. **No se hizo:** gana siempre el de delante (`tappedBody`), igual que con caballos y gallinas.
- [x] Que la jirafa no se corte por arriba del recinto ni tape el cartel redondo de la entrada más de un momento.

### Tarea 3: Pruebas y enseñar

- [x] `tests/e2e/jirafas3d.spec.ts`: las dos con su hoja, tocar la cabeza abre su ficha y una bebe sin pisar el agua; plátano, `especial`, con la cabeza entera en pantalla; malita y curada.
- [x] Tira, GIF y foto de la sabana con los demás animales de siempre al lado: durante dos bloques conviven los dos estilos.

---

## Bloque 12 — Cebras (una sesión)

Raya y Zigzag (en `PENS.sabana`, especie `cebra`; aspectos `cebra` y `cebra-zigzag`). En el libro (`es.ts:280`): Raya, «tiene tantas rayas que nadie ha podido contarlas.
¿Lo intentas tú?»; Zigzag, «nunca anda recto. Sus rayas son de color chocolate».

- **Comidas** (`animals.ts:79`): lechuga y zanahoria, `come`; manzana, `especial`; pescado y piedra, `rechaza`.
- **Altos:** `cebra` 35 (ya está) y `cebra-zigzag` 35. Radio, 11.
- **Recinto:** la sabana. La charca, con los números y el reparto del bloque 11.
- **Reutiliza:** el cuerpo, las patas y la manera de andar de `caballo_juego.py` (bloque 8), con otra cabeza, crin y cola. En el juego, `drinks`.

### Tarea 1: Dibujar

- [x] Leer `cebra-3d/COMPORTAMIENTO.md`. **Las rayas son lo difícil.** Van pintadas sobre el cuerpo según su forma, sin seguir a la cámara. Primero solo ocho dibujos de andar de lado, reducidos
  a 35 px, en un GIF: si las rayas bailan o parpadean, menos y más gruesas. Con eso bien, lo demás.
- [x] Las comunes, más en `paseo`: `polvo0-3`, `rasca0-3`, `mosca0-3`, `ladra0-1`, `cabezada0-2`, `bebe0-3` y `propio0-5`.

### Tarea 2: En el juego

- [x] «Nunca anda recto»: hacer que Zigzag vaya en zigzag de verdad cambiaría los caminos y los choques. **Se hace con el dibujo:** sus `anda-*` se balancean a un lado y a otro y cruza
  las patas. La posición no cambia, y no hay que tocar `flock.ts`.
- [x] Beber con los números del bloque 11, medidos sobre su dibujo.

### Tarea 3: Pruebas y enseñar

- [x] `tests/e2e/cebras3d.spec.ts`: las dos con su hoja y una bebe; manzana, `especial`, y piedra, `asco`; malita y curada.
- [x] Tira, GIF y foto con las jirafas. Ponerla al lado de un caballo: no puede ser «un caballo pintado».

---

## Bloque 13 — Gacelas (una sesión)

Brisa, Salto, Miel y Pipa (en `PENS.sabana`, especie `gacela`; aspectos `gacela`, `gacela-salto`, `gacela-miel` y `gacela-pipa`). En el libro (`es.ts:282`): Brisa, «corre tan deprisa que
solo notas el aire cuando pasa»; Salto, «no anda: bota. ¡Boing, boing, boing por toda la sabana!»; Miel, «clarita y muy dulce. Lo que más le gusta es el maíz»; Pipa, «la más pequeña de
las gacelas. Se esconde detrás de Lola».

- **Comidas** (`animals.ts:89`): lechuga y zanahoria, `come`; maíz, `especial`; carne y huevo, `rechaza`.
- **Altos:** `gacela` 21 y `gacela-pipa` 16 (ya están); `gacela-salto` 21 y `gacela-miel` 20. Pipa, hoja a 96 px.
- **Recinto:** la sabana. La charca, con los números y el reparto del bloque 11. Con este bloque quedan los ocho en 3D.
- **Reutiliza:** el cuerpo de `cabra_juego.py`, más fino y con cuello largo; `drinks`; y `lift` (`core/animal3d.ts:20`) para los botes, que ya levanta el dibujo sin mover la sombra.

### Tarea 1: Dibujar

- [x] Leer `gacela-3d/COMPORTAMIENTO.md`. Patas finas, pero no de alambre: a 21 px desaparecen. Raya negra del costado gruesa.
- [x] Las comunes, más en `paseo`: `bota0-3`, `alerta0-1`, `pasta0-2`, `rasca0-3`, `bebe0-3` y `propio0-5`. Salto lleva además **otro andar**: sus `anda-*` son botes con las patas tiesas.

### Tarea 2: En el juego

- [x] **Salto bota al andar:** números de `lift` para sus `anda-*`, que hoy ya se pueden poner por nombre de dibujo y aspecto. No debe subir más de 8 px, o parecerá que vuela. Prueba unitaria.
- [x] **Brisa corre:** hoy solo los que nadan pueden ir más deprisa (`walk`, dentro de `swims`). Sacar ese dato fuera, para cualquiera que ande, con 1,6 para Brisa. Los patos, igual que antes.
- [x] **Pipa sigue a Lola:** `follows` también está solo dentro de `swims` (`core/animal3d.ts:35`). Se saca fuera junto con el anterior, en la misma tarea. **Hecho con datos nuevos** (`walk` y `follows` de la especie); los de los patos se quedan en `swims`, para no cambiar sus pruebas. Pipa se queda a unos 20 px de Lola y
  por detrás (más arriba en pantalla), no debajo de las patas. Cuidado: así Lola la tapa a medias, que es la gracia, pero **nunca entera**, y se tiene que poder tocar.
  - Casos con prueba: Pipa aún sin comprar; Lola bebiendo; Lola malita y quieta (Pipa se queda cerca); Pipa malita (no sigue a nadie).
  - Si se complica (dos intentos), Pipa se queda solo con su gesto de esconderse.

### Tarea 3: Pruebas y enseñar

- [x] `tests/e2e/gacelas3d.spec.ts`: las cuatro con su hoja, Salto bota y Pipa acaba junto a Lola; maíz, `especial`, y huevo, `asco`; malita y curada.
- [x] Tira, GIF y foto de la sabana entera, los ocho juntos. Es buena foto para que David mire si los tamaños se ven bien entre ellos.

**Puede fallar:** que parezcan las cabras de al lado. Cuello y patas largos, cuernos hacia atrás con anillos y raya negra.

---

## Bloque 14 — Elefantes (una sesión; si no llega, se parte: primero africanos, luego asiáticos)

Tembo y Kali (`PENS['elefantes-africanos']`, especie `elefante-africano`) y Raja y Mali (`PENS['elefantes-asiaticos']`, especie `elefante-asiatico`). Aspectos: `elefante-africano`,
`elefante-africano-kali`, `elefante-asiatico` y `elefante-asiatico-mali`. En el libro (`es.ts:294-300`): Tembo, «las orejas enormes. Se abanica con ellas cuando hace calor»; Kali, «se echa
tierra por encima. Así no se quema con el sol»; Raja, «se ducha con la trompa. ¡Y ducha a quien pase cerca!»; Mali, «marrón y muy lista. Pela los plátanos con la trompa».

- **Comidas** (`animals.ts:153` y `:163`): africanos, lechuga y manzana, `come`; plátano, `especial`; carne y calcetín, `rechaza`. Asiáticos, lechuga y plátano, `come`; manzana, `especial`; pescado y
  piedra, `rechaza`.
- **Altos:** `elefante-africano` 49 y `elefante-asiatico` 45 (ya están); `elefante-africano-kali` 48 y `elefante-asiatico-mali` 43. Radio, 18.
- **Recintos:** 256×176 px cada uno, en (848,64) y (1136,64). Charca de 48×48 en (176,48) de cada uno: a su derecha solo quedan 16 px, así que **beben por la izquierda**. Además, el
  charco de barro. En el de los africanos, un tronco tumbado y una acacia; en el de los asiáticos, palmera, árbol y bambú.
- **Reutiliza:** el baño y el barro del bloque 7 enteros, `drinks`, y `tail` de `cuidadora_juego.py` para la trompa (mirar que llegue: la trompa se enrosca más que un pelo).

### Tarea 1: Dibujar

- [x] Leer `elefante-3d/COMPORTAMIENTO.md`. Un solo modelo con dos formas (orejas, lomo, frente y colmillos). Imagen quieta de los cuatro en silueta negra: si africano y asiático no se distinguen así,
  retocar. **Una prueba de la trompa** antes que nada: enroscada, al suelo, a la boca y en alto, sin pliegues raros.
- [x] Las comunes, más en `paseo`: `bebe0-5` (al agua, aspira, a la boca, glup), `ducha0-3`, `tierra0-3`, `abanica0-3`, `huele0-2`, `cabezada0-2`, `barrizal0-3` (el rebozado, en vez de `revuelca`), `chapotea0-1` (en el agua) y `propio0-5`.
- [x] La trompa se sale del cuadro al estirarla, más que ninguna otra cosa hasta ahora. Encuadre pensado para la trompa en alto, y comprobar el borde en todos los dibujos.
- [x] `cuidado`: los seis de baño y las risas, como los cerdos. Hoja `-barro` para el recinto.
- [x] `comida`: comen con la trompa, no agachándose (`coge0-2`, `mastica`). En Mali, además, `pela0-3` para el plátano, que en ella es `come`, no `especial`.

### Tarea 2: En el juego

- [x] Beber con la trompa: se queda más lejos del agua (`reach` unos 18, `snout` unos 30; medir). Prueba con el mapa: encuentra sitio en los dos recintos con los dos dentro y con el charco
  puesto, que también ocupa.
- [x] **Raja «ducha a quien pase cerca»:** las gotas van con el dibujo y caen a su lado; **no mojan a nadie** ni cambian nada. Si a David le gusta la idea de que la cuidadora se sacuda, es
  otra tarea.
- [x] **Mali y el plátano:** las reacciones van por especie, no por animal. Para que solo ella lo pele hace falta poder poner una reacción por aspecto y comida. Si son más de unas pocas
  líneas, se deja el plátano pelado en su gesto propio del recinto, y ya está. **Hecho después**, a petición de David: `treats`.
- [x] **Rebozarse en el barro y jugar en el agua**, a su manera (David, 2026-12-25): `wallows` y `wallows.water`.
- [x] Barro y baño: comprobar que `dressCleanAnimal` y la hoja `-barro` valen sin tocarlos. El elefante es el más grande en `CleanScene`: que las cuatro caras quepan en una pantalla baja apaisada, con la
  trompa y las orejas, y que frotarle las orejas cuente.
- [x] La zona de toque y la carita (puntos 2 y 3), ya hechas: miradas en el juego el 2026-12-25 con Raja (45 px); la carita sale encima de la cabeza, y tocar la cabeza o el cuerpo lo elige.

### Tarea 3: Pruebas y enseñar

- [x] `tests/e2e/elefantes3d.spec.ts`: los cuatro con su hoja y uno que bebe sin pisar el agua; sucio y el baño entero; malito y curado. La comida, con una prueba unitaria.
- [x] Tira, GIF y foto de cada recinto, y una de los dos elefantes grises juntos.

**Puede fallar:** la trompa (es lo más difícil del zoo) y el tiempo: son dos especies, barro, baño y agua. Si a las dos horas no están los africanos, se parte.

---

## Cuando acaben los nueve

- **Tanda final** del plan: la entera, una vez. Con todo en 3D conviene añadir una mirada a la memoria (punto 5 del principio) en el móvil más flojo que haya a mano.
- **Lo que este documento deja fuera a propósito:** montar en 3D, la catarata y la charca grande de los pingüinos, que la ducha moje, y los sonidos por especie.
