# Zoo Esponji 2.0 (Phaser 4 + TypeScript)

Versión 2.1.3. En la documentación de desarrollo se llama "v3" (nombre interno: fue el tercer motor, tras la v1 en DOM y el prototipo en Canvas).

Spec: `docs/superpowers/specs/2026-09-27-motor-phaser-v3-design.md`

## Comandos (desde `game/`)

```bash
npm install          # dependencias
npm run dev          # juego en http://localhost:5173
npm test             # tests de lógica (Vitest)
npm run test:e2e     # pruebas de juego en el navegador (Playwright; en local usa el Chrome instalado; la de capturas en inglés, solo a mano con CAPTURAS=1; si alguna falla por tiempo, --workers=1). Ver «Pruebas de juego» abajo
npm run build        # build de producción en dist/
npm run check:manifest # comprueba el manifiesto fusionado de Android (sin identificador de publicidad, con el de AdMob); con `-- --publicar` exige el identificador real y que app, bloques y `app-ads.txt` sean de la misma cuenta. Compilar antes con Gradle
npm run apk:prueba     # copia de prueba para el móvil («Zoo PRUEBA», al lado del juego de Play): ver «Copia de prueba para el móvil»
npm run check:aab      # comprueba que el AAB de publicación salió de R8 (con `r8.json` y el archivo de desofuscación, sin reglas que lo apaguen) y enseña lo que pesa el código Android. Compilar antes con Gradle
npm run make:ui-assets # copia la letra y los iconos de la interfaz a public/ (solo si cambian)
npm run make:test-map  # regenera el mapa de prueba
npm run make:zoo-map   # regenera el mapa del zoo desde scripts/make-zoo-map.mjs (nunca se toca a mano el .tmj)
npm run make:aquarium-map # regenera el interior del acuario (public/assets/maps/acuario.tmj)
npm run make:aquarium-art # redibuja el arte provisional del acuario (game/art/acuario/: delfines y juguetes)
npm run make:horse-art # redibuja la silla de montar provisional (game/art/caballos/silla.png, desde src/art/saddlePixels.ts)
npm run make:park-art  # redibuja el pavo real provisional (game/art/parque/pavo.png, 96×160)
npm run make:pavo      # vuelve a sintetizar public/audio/pavo.wav (el pavo abre la cola)
npm run capturas-idiomas # foto de cada pantalla en los 7 idiomas nuevos, en móvil bajo y alargado, a Documentos\zooesponji-capturas (opciones --salida, --idiomas, --medidas)
npm run map:snapshot   # vuelve a sacar la «foto» de los caminos (solo si se quitan caminos a propósito)
npm run map:preview -- --salida <png>  # dibuja el mapa lógico en un PNG para revisarlo
npx playwright test recorrido  # la cuidadora y Luna recorren a pie todos los caminos y el interior de los recintos (unos minutos)
npm run ia:jugar -- peque comer  # un jugador con IA (ver «Jugadores con IA»)
npx cap sync android # copia la build al proyecto Android
npx cap open android # abre Android Studio (▶ Run para probar en el móvil)
```

Icono y ficha de Play (desde `game/store/`, Python + Pillow + numpy): `python make_icon.py` dibuja el león y genera el icono 512, los iconos de Android y las letras de la pantalla de arranque; con el juego en marcha (`npm run dev`), `node store/shots.mjs` saca las capturas a `store/out/` (varias tomas de cada recinto, para elegir); `node store/shots-tablon.mjs` saca el muro del tablón con las ideas reales, en español e inglés; después `python make.py` compone el gráfico de funciones 1024×500 y copia las capturas a `play/`. La pantalla de arranque (`res/drawable/arranque.xml`) son solo las letras «Zoo Esponji» (`store/fonts/Baloo2.ttf`), centradas a su tamaño sobre el azul cielo `#58B0F0`, sin nada que se estire; en Android 12 o más se ve el azul solo, porque el primer plano del icono es transparente. Los textos de la ficha, en todos los idiomas, están en `store/ficha-play-traducciones.txt` y se suben siempre juntos (ver «Idiomas de la ficha de Play» en el README principal).

### Pruebas de juego

- **La tanda entera, con todo en archivos:** con `npm run dev` abierto en otra ventana, `npm run pruebas:todas`
  lanza tipos, unitarias y todas las pruebas de juego de una en una (unas 2–3 horas) y deja
  `informe-pruebas/<fecha_hora>/` (ignorada por git): `resumen.txt` (qué pasa, qué falla y su primer error),
  `tipos.txt`, `unitarias.json/.txt`, `juego.json/.txt`, `juego-html/index.html` y `juego-fallos/` con la captura, el
  vídeo y la traza de cada prueba que falla. Con nombres de archivo detrás (`npm run pruebas:todas --
  tests/e2e/smoke.spec.ts`), solo esas pruebas de juego. **Mientras corre no se tocan los archivos del juego:** cada
  cambio recarga la página y la prueba en marcha falla («Execution context was destroyed»; pasó el 2026-12-21).
- **Usan el servidor del 5173.** Si ya hay un `npm run dev` abierto, las pruebas lo reutilizan; si no, arrancan uno
  propio y lo cierran al acabar. **No pares ni reinicies el `npm run dev` mientras corren:** las páginas que estén
  cargando fallan con `ERR_CONNECTION_REFUSED`. Eso no es un fallo del juego: se vuelven a lanzar (pasó el
  2026-11-09).
- **En GitHub** (`.github/workflows/game-ci.yml`), con `[juego]` en el mensaje del commit, van en 11 partes a la vez: 1 a 7, `textos-1` a
  `textos-3` (`textos-caben`, la más larga, con todos los idiomas y medidas) y `juntas` (los archivos con `beforeAll`, enteros).
- **De una en una** (`--workers=1`) si el PC está cargado o hay jugadores con IA en marcha.
- **Tandas largas, con el juego abierto aparte y el resultado en archivos.** Para una tanda de más de unos minutos
  (como `textos-caben.spec.ts`), primero `npm run dev` en una ventana de PowerShell y, en otra, la prueba: así no
  depende del arranque automático (el 2026-12-11 se cortó a media tanda). Las pruebas que dan muchos resultados los
  escriben en archivos UTF-8 dentro de `test-results/` y en la consola solo dicen cuántos fallos hay y dónde están:
  la salida de la consola no se pega entera, se lee el archivo.
- **Medidor de textos** (`textos-caben.spec.ts`, spec `2026-12-09-siete-idiomas-nuevos`): recorre todas las
  pantallas en cada idioma y en tres medidas apaisadas (baja 568×320, alargada 800×360, tableta 1280×800). Cada
  prueba escribe `test-results/textos-caben/<idioma>-<medida>.txt` con una línea por texto que se sale, se pisa o
  queda pequeño (o «sin fallos»). Gancho `textReport()` (coordenadas de pantalla, sin contar lo tapado por un panel,
  las sombras ni los emojis); `markBox(texto, ancho, alto?)` apunta el sitio de un texto y `markText(texto, { small })`
  lo marca como pequeño a propósito (mínimo 12 px en vez de 16). `?textos-largos` repite cada texto tres veces para
  comprobar que el medidor encuentra fallos.
- **Medidor de botones** (2026-12-29): en las mismas pantallas que el de textos, apunta los botones que tienen otro botón encima de su centro
  (`core/touchCheck.ts`, `systems/touchReport.ts`). Sale en el mismo informe («botón tapado») y hace fallar la prueba. No ve los
  dibujos que tapan sin poderse tocar (un bocadillo, un globo) ni lo que solo roza el borde.
- **Capturas de todas las pantallas por idioma:** `npm run capturas-idiomas` lanza `textos-caben.spec.ts` con
  `ZOO_CAPTURAS=<carpeta>`: cada pantalla que mide la guarda también como `<idioma>/<medida>-<nn>-<pantalla>.png`.
  Por defecto, los 7 idiomas nuevos de la 2.12.0 en baja y alargada, fuera del repo.
- **Otras capturas para revisar a ojo:** un `.spec.ts` temporal en `tests/e2e/` que hace `page.screenshot` a una carpeta
  fuera del repo y se borra al acabar. En idiomas de derecha a izquierda, el lienzo se busca con
  `page.locator('canvas').first()`: en árabe hay más de un `canvas` en la página.

Tráiler (43 s, español e inglés): guion, pasos y piezas en [`trailer/README.md`](trailer/README.md).

## Arte

La 2.14.0 estrenó dibujos propios en 3D, hechos con Blender y ayuda de la IA. Hasta la 2.13.0, el juego usaba packs de VectoRaith comprados con licencia comercial. Algunos archivos antiguos siguen dentro del paquete de la 2.14.0. Los dibujos propios y los packs se guardan en el repositorio privado. La licencia de VectoRaith prohíbe redistribuir sus packs en este repositorio público. Para jugar con los dibujos:

1. Tener clonado el repo privado `zooesponji-private` **al lado** de este (`C:\Projects\games\zooesponji-private`).
2. Desde `game/`: `npm run art:import`. Lee los dibujos 3D de `art-work/` y los deja en `public/art/` (ignorado por git). Desde un worktree, indicar la ubicación del repositorio de arte con `ZOO_PRIVATE_REPO`.

Sin `public/art/` el juego funciona con arte provisional (emojis y colores planos); así se ejecuta en GitHub Actions.
Allí los animales no pasean, los visitantes no montan a caballo y las medidas cambian. Una prueba de juego que necesite
los dibujos se salta con `test.skip(!artMode())` y su motivo, y se pasa en el PC antes de sacar versión. Lo que se pide de `/art/` y no está responde
404 (`vite-sin-arte.ts`, solo en `dev` y `preview`): así `manifest.ok()` dice la verdad y la prueba se salta en vez de fallar.

### Arte de píxeles hasta la 2.14.0

Las notas de esta sección describen el importador anterior. Las recetas antiguas siguen en `art/art-pixeles.config.json` para consultar o reconstruir los originales fuera del juego actual.

- **Panda y pantera de los niños:** las hojas 3×4 de Piskel están en `zooesponji-private/art-work/terminados/`. Las filas debían ir en orden abajo, izquierda, derecha, arriba. La receta de la pantera usa `overrideRows: [3, 1, 2, 0]`.
- **Qué se extrae de cada pack:** `art/art.config.json`.
- **Terreno:** formato RPG Maker A2 (`src/core/autotile.ts` compone cada tile con 4 cuartos de 8 px según sus vecinos).
- **Decoración:** piezas ("props") recortadas de los packs en `art/art.config.json` (`props`, `foods`, `companions`). Para catalogar: `npm run art:grid -- <zip> "<hoja>" <salida.png>` (rejilla ampliada) y `npm run art:props-sheet -- <salida.png>` (tablón de todas las piezas). Las salidas van fuera del repo.
- **Agua animada:** una pieza con `animate: { step, count, area?, fps? }` en `art.config.json` se importa como hoja de fotogramas (`step` = distancia entre fotogramas en la hoja del pack; `area` = zona que cambia). Las piezas (animadas o compuestas) aceptan también `edits` con `swap` de colores, como los animales: así salen las charcas de barro (`pond-grassland-mud`, `water-savannah-mud`), la misma charca con los azules del agua cambiados a marrón.
- **Dibujos propios de un animal (de los niños o hechos con ChatGPT).** Protocolo (2026-11-09, cerdos):
  1. **Revisar antes de usarlo:** hoja de 48×64 (3 columnas × 4 filas de 16×16), fondo transparente sin
     semitransparencias (solo píxeles opacos o vacíos), contorno `#414040` como el pack, filas en orden de frente,
     izquierda, derecha y de espaldas, patas tocando el borde de abajo (si no, flota sobre la sombra) y la columna
     del medio distinta (paso de andar). Si son varios del mismo recinto, cada uno con algo propio además del color,
     y los colores que diga su página del libro (cambiarlos obliga a reescribirla en todos los idiomas).
  2. **Dónde va:** `zooesponji-private/art-work/terminados/<especie>-<nombre>.png`, nunca en este repo.
  3. **Engancharlo:** `"override": "<archivo>.png"` en su aspecto de `art.config.json`, dejando el `zip`/`file` y
     los `edits` del pack como reserva: sin el repo privado, el juego usa el dibujo del pack recoloreado.
  4. `npm run art:import` (dice «usando el dibujo de los niños») y una captura del recinto y de su página del libro.
- **Carne:** cuando exista `zooesponji-private/art-work/terminados/carne.png`, `art:import` la usa en la bandeja (mientras, emoji 🥩).
- **Mapa:** `npm run make:zoo-map` regenera `public/assets/maps/zoo.tmj` (mapa lógico de 96×60; el arte lo pone el juego). El parque de siempre queda en el centro y de sus caminos salen tres zonas, cada una con su cartel: sabana y elefantes al norte, polo al oeste y granja al este. Desde el 2026-11-01 hay atajos por los bordes y a las esquinas del cuadrado central, y una «U» arriba con un jardín de flores dentro. `npm run map:preview -- --antes <tmj>` dibuja el mapa lógico en PNG con lo nuevo en rojo (por defecto en `docs/superpowers/mockups/`).
- **Tienda por dentro:** `npm run make:shop-map` regenera `public/assets/maps/tienda.tmj` (20×12: suelo, pared, muebles, tendero, 5 peanas, felpudo y decoración). `art:import` recorta los muebles del *Interior Tileset Pack – Essentials* (`interior` en `art.config.json`, salen como `interior-*.png`); sin ellos la tienda se pinta con colores. `npm run make:campanita` y `npm run make:paso` vuelven a sintetizar `public/audio/campanita.wav` y `paso.wav`. Dentro, la cuidadora anda por la rejilla de `tienda.tmj` con las peanas bloqueadas (`core/shopWalk.ts`: alcance, punto de aproximación, pista y felpudo). Tienda: enseña como mucho 5 artículos, los más baratos que se pueden comprar (recintos por abrir y "otro animal" de los abiertos, mezclados y de menor a mayor precio; `core/shopEntries.ts`). Las peanas se deciden al entrar y no cambian mientras se está dentro: si un animal se completa, su peana se queda con el sello AGOTADO y lo siguiente sale en la próxima visita. **Con la sala en 3D son siete peanas** y otro reparto (`roomStock`): detrás, tres para lo que se abre (las dos jaulas cerradas más baratas, aunque no lleguen las monedas, y un premio para quien ahorra: lo más caro que ya puede pagar); delante, Luna, otro animal de la última jaula en la que se compró (`lastPen` del guardado; sin él, la abierta más cara con sitio) y lo más barato de lo demás. En la estantería hay un **libro secreto** (`BookScene`, `core/book.ts`, `data/book.ts`): 56 páginas (la historia, Luna, Mary y cada animal con nombre) repartidas en capítulos por zona (60 desde la 2.13.0, con el capítulo «Acuario»), con un índice tocable y una portadilla por capítulo que no cuentan. Las páginas salen de los recintos de `data/pens.ts`; se guardan los ids leídos en `book` del guardado. Desde la 3.ª visita a la tienda (`shop.visits` del guardado), si el libro no se ha abierto nunca (`book.opened`), se ve parpadeando encima de la estantería (`showBookNotice`). En la página de cada animal, debajo del dibujo, van sus monedas sin palabras (`pageCoins`, 2026-11-09): «🪙 n» por comer (lo mismo que por lavarlo o curarlo) y, si tiene comida especial, su dibujo y lo que da de más («🐇 +1 🪙»). Bloqueada, también, con una estrella en vez de la comida; las portadillas no llevan.

### Animales en 3D

En la rama de la 2.15.0, `npm run art:import` importa solo los dibujos 3D del juego. `art/art.config.json` apunta al repositorio de origen. Las herramientas de consulta del arte antiguo usan `art/art-pixeles.config.json`. El juego mantiene las medidas y el movimiento de los personajes con una base invisible y datos de tamaño. Los mapas de desarrollo y pruebas quedan fuera de la compilación. `?vista=a&mapa=antes` sigue disponible con la geometría del mapa pequeño y los dibujos provisionales por código. El [diseño de la 2.15.0](../docs/superpowers/specs/2027-01-02-quitar-dibujos-antiguos-design.md) recoge qué cambió respecto a la 2.14.0, descrita a continuación.

Desde la 2.14.0, la vista tumbada y el zoo grande están activos para todos. Blender saca los dibujos y el juego los enseña **encima del sprite de siempre**, que deja de pintarse
pero sigue mandando (posición, toques, efectos). Los leones y la cuidadora llevan su código (`core/leon3d.ts`,
`core/cuidadora3d.ts`), salvo para estar malitos; los demás, una pieza común:

- **Dibujos:** `art-work/<especie>-3d/` del repo privado, con `PROTOCOLO-3D.md`. Hojas `<look>-paseo` (128 px; 96 los pequeños, 160 los caballos y las cebras, 192 los elefantes y 208 las jirafas), `<look>-comida`
  y `<look>-cuidado` (320 px) en WebP, con su `hojas.json` (`alto` y `suelo`: cuánto ocupa el animal de pie y dónde tiene las
  patas). `art:import` coge toda carpeta `*-3d` que tenga `juego/hojas.json`. Desde un worktree, que no está junto al repo
  privado: `$env:ZOO_PRIVATE_REPO = 'C:/Projects/games/zooesponji-private'` antes de importar.
- **Datos:** `data/looks3d.ts`: `HEIGHT_3D` (alto en el recinto por aspecto), `SIZE_3D` (quien encoge sentado o en los retratos) y `SPECIES_3D` (gestos de la especie, el propio de
  cada animal, reacciones y qué dibujos tiene que traer cada hoja). Una especie nueva es una entrada más, sin código.
- **Leones malitos:** `LION_3D` da sus datos a la pieza común; sanos siguen con `LionLife` y `LionMeal`. Su hoja `cuidado` se pide
  cuando enferman (`sickWatch`); si falta, van como sanos. La leona es la acompañante (`look3d` → `leona`) y enferma como
  los demás, nunca a la vez que Bills.
- **Los que nadan:** `swims` en `SPECIES_3D` (patos y pingüinos). El agua de su recinto deja de ser obstáculo solo para ellos y solo si ya
  tienen sus dibujos. Reglas en `core/swim.ts` (`stepSwimmer`, `landing`); dibujos `nada-<vista>` y `flota`, ya cortados por la línea del agua.
- **Los que trepan** (cabras, leones, pandas y ovejas, solo en el zoo grande): reglas en `core/perch.ts` (`Climber`, `pickClimb`) y medidas de cada pieza en `data/perches.ts`,
  copiadas de `repisas.json` del repo privado. Subido, `roam.pos` es donde va a bajar: así los demás le guardan el sitio. La altura va aparte (`world/perched.ts`).
  El columpio y la pelota de los pandas: reglas en `core/toys.ts`, dibujo en `world/PandaToys.ts`.
  Si la cuidadora va a ver a uno que nada, sale a la orilla y ella lo espera (`meetingPoint` e `isComing` en `Pens.ts`).
  `atMost`: cuántos caben a la vez en una charca pequeña; los demás la rodean. Una catarata (`*waterfall*`) no cuenta como charca.
- **Los que resbalan de barriga:** `slides` en la especie (pingüinos; solo los que nadan): cuántas veces, desde qué distancia y a qué velocidad. Es andar con otros dibujos (`desliza-<vista>0-1`), no un gesto.
- **Granja de contacto:** `cuddle` en la especie (ovejas): la cara de gusto al acariciarla un visitante. `Pens` avisa con `setPetted3d` cuando salen los corazones.
- **Ir detrás de uno:** `follows` y `walk` en la especie (gacelas), por aspecto: quién va siempre detrás de quién (`behindTarget` en `core/flock.ts`: a un lado y algo por detrás, para que se le vea y se le pueda tocar) y cuántas veces más rápido anda. Los que nadan llevan los suyos en `swims`.
- **Ir en rebaño:** `herd` en la especie (ovejas), de 0 a 1: cuántas veces, al echar a andar, va hacia las demás (`herdTarget` en `core/flock.ts`). Sin sus dibujos en 3D, pasean como siempre.
- **Barro:** `wallows` (se revuelcan en el charco: dibujos, cada cuánto, quién va más y sitio que se le deja) y `soiled` (gestos de estar sucio), con la hoja `<look>-barro`, cuyos
  dibujos empiezan por `barro-` y que solo se pide al ensuciarse. Lo llevan los cerdos y los elefantes, cada especie con sus pasos. `wallows.water` son los de jugar en el charco cuando está de agua: salen limpios (solo los elefantes). Quien bebe y se mancha no bebe sucio: deja la orilla (`PenLife.sated`). Sin esa hoja, los cuadraditos de siempre.
- **El baño:** si la hoja `cuidado` trae `bano-frente`, `bano-lado` y `bano-culete`, los mismos con `-barro` (misma postura exacta) y `bano-risa0-1`, `CleanScene` la usa sola:
  `bathLook` (`core/bath3d.ts`) dice qué cara toca y cuánto barro queda. Sin ellos, el dibujo de siempre.
- **Tocar y señalar a los altos:** en 3D cuenta todo su alto (`HEIGHT_3D`), cara incluida, y si el dedo cae encima de varios gana el de delante (`tappedBody`, `core/interaction.ts`);
  la carita de malito y los corazones salen junto a su cabeza. **Montados por un visitante** (`Mount.ts`), los caballos van con el dibujo de siempre: `createAnimal` con `skin` a null no viste en 3D (con la vista nueva, si faltan sus hojas no hay paseo). Si el visitante es de los nuevos (`who`), van los dos en 3D.
- **Luna en 3D** (en las dos vistas): hojas `luna-paseo` y `luna-corre`, y retratos `luna` y `luna-tienda` en la lámina del libro. Tocarla en el parque la pone contenta (`parque | luna-toca`). Spec: `2026-12-26-luna-3d-design.md`.
- **Visitantes y cuidadores en 3D** (vista nueva): fichas en `data/visitors3d.ts`; qué hacen, en `core/crowd3d.ts`, `group.ts`, `visitor3d.ts` y `staff.ts`; se visten en `world/Crowd3d.ts`,
  `StaffCrew.ts` y `Visitor3d.ts`. El reparto de la 2.14.0 tiene 33 visitantes. Los dos hermanos forman un grupo y llevan sus hojas `-mano`. Los accesorios asimétricos usan fotogramas `-derecha` en la hoja del parque y de monta.
  Sin su hoja no se ven: nunca sale el dibujo de siempre. Detalles en la [spec](../docs/superpowers/specs/2026-12-25-visitantes-3d-design.md).
- **La cuidadora corre y trota** (`core/pace.ts`, sin dibujo; spec `2026-12-25-correr-y-trotar-design.md`): corre si el camino llega al 20 % del borde de lo que se ve o si lleva 5 s seguidos con el mando (`STICK_RUN_AFTER_MS`). Dentro
  de las jaulas y en el tutorial, anda. Los pasos van con la distancia (`Stride`), no con el reloj. Montada (`Monta3d.ts`), caballo y jinete son dos dibujos con el mismo nombre (`caballo-*-trote` y `monta-cuidadora`). Se decide al subirse:
  si una hoja no llega, no hay paseo (el caballo de siempre no se ve nunca); solo sin el arte 3D importado va con el dibujo y la velocidad de siempre.
- **Dos especies con los mismos gestos:** `gallo` copia los datos de `gallina` (`...gallina`, `data/looks3d.ts`) y añade su canto y `presume`; cada una con sus hojas. Lo mismo `elefante-africano` y `elefante-asiatico`, que cambian el gesto propio y la forma de rebozarse.
- **Uno que come algo a su manera:** `treats` en la especie, por aspecto y comida (Mali pela el plátano). Sus dibujos van solo en su hoja de comida (`treatFrames`).
- **Un aspecto propio solo en 3D:** `OWN_LOOK_3D` (`sombra` → `pantera-sombra`), para animales que con el dibujo de siempre son iguales (Sombra y Pompón).
- **Beber:** `drinks` en la especie: dibujos, cada cuánto y, en px, lo que se queda de la charca (`reach`), lo que asoma el hocico (`snout`) y el sitio que se le deja (`room`). `Pens` la lleva a la orilla libre más cercana (`waterEdge` en `core/flock.ts`), mirando
  al agua y sin entrar, y mientras bebe no la mueve nadie. Los dibujos `bebe*` miran a la izquierda; `snout` se mide en ellos y tiene que pasar los 8 px de tierra pintados en el borde.
- **Hacia dónde mira:** al andar, ocho direcciones (`Heading` en `core/facing.ts`), también leones y cuidadora; el sprite de siempre sigue con cuatro.
  Tocando el suelo, la cuidadora a pie ataja en diagonal (`withDiagonals`); a caballo y los visitantes van por casillas. Toda hoja de andar trae las vistas de `WALK_VIEWS`, con las diagonales `bajando` y `subiendo`.
- **Comportamiento:** `core/animal3d.ts`, sin Phaser: `PenLife` (recinto), `MealLife` (comida) y `CareLife` (clínica y cura).
- **En pantalla:** `world/Animal3d.ts`. Las hojas se cargan al hacer falta (`hold3d`) y se sueltan cuando no las usa nadie; mientras llegan, o si falta un solo
  dibujo, con la vista de siempre sale el de siempre y con la nueva, su figurita. A mitad de un gesto no echa a andar; si la cuidadora va a verlo, lo deja.
- **Lo que se carga al arrancar** (`PreloadScene`, `queueArt` y `unusedArt` de `art/art.ts`): solo lo que hace falta para la portada y entrar al zoo. Con la vista nueva no se cargan los
  dibujos viejos que ya no salen (veterinarios, interiores, jinetes y objetos quitados del mapa); con la de siempre, todo como antes. La hoja de comer de los leones se pide al darles de comer, y la música se
  abre con la portada ya puesta. Para comparar dos compilaciones en el PC, `node scripts/medir-arranque.mjs <carpeta> <carpeta>`: vale como comparación, no como tiempo del móvil. Prueba: `arranque.test.ts`.
- **Los nombres de jaulas y zonas** (`Park3d.label`): si el contador o un botón de arriba tapa un trozo, el nombre se desvanece entero y vuelve al salir (`nameCut`, en `core/signs.ts`; de los botones redondos cuenta el círculo).
- **El exterior del parque en 3D** (`world/Park3d.ts`, `world/ParkAlive.ts`): solo con la vista tumbada y con el arte importado; si falta algo, sale el parque de siempre. El suelo va en
  trozos que se cargan al acercarse y las piezas, en una lámina. Dónde va cada cosa sale de `parque.json`, que hace `parque.py` (repo privado) leyendo `zoo.tmj`; el del zoo grande, `parque_grande.py`: **si cambia el mapa, hay que volver a
  lanzarlo** (`art:import` avisa). Lo que se mueve no se toca, y se queda quieto con «reducir movimiento». Pruebas: `park3d.test.ts` y `parque3d.spec.ts`.
- **De pie o tumbado:** todo lo que se añada al parque lleva `standUp(objeto, pie)` o `layFlat(objeto)` (`world/standing.ts`), para la vista tumbada (`core/vista.ts`; en
  desarrollo, `?vista=b`). Los edificios se tocan por toda su fachada. Prueba: `vista.spec.ts`.
- **Nombres, precios y candados del mapa** (`world/placeSigns.ts`): por encima de todo, pero si tapan a la cuidadora, a Luna o a un animal se transparentan mientras está detrás. Un cartel nuevo pasa por
  `placeSign`. Pruebas: `signs.test.ts` y `carteles.spec.ts`. La cruz de la clínica, siempre con `addClinicCross` (`ui/clinicCross.ts`): verde y con huella, nunca roja.
- **Memoria:** cada hoja abierta ocupa de 3 a 15 MB. Las reglas, en `core/`:
  - `sheetUse.ts` apunta quién usa cada hoja y la suelta 1,5 s después de que la deje el último. Antes, quien la lleve puesta se la quita (`undressFrom`) y se ve el dibujo de siempre o, con la vista nueva, la figurita.
  - **Figuritas** (`world/standIn.ts`, vista nueva): un dibujo quieto y pequeño de cada animal, siempre en memoria (2,4 MB en total), hecho al arrancar con la lámina de retratos. Sale mientras llega la hoja, si falla (se vuelve a
    pedir sola) o si se soltó. El animal de píxeles no se pinta nunca: todo sitio nuevo que enseñe un animal lleva `standIn` o `hideOld`. Un animal nuevo necesita su retrato en la lámina. Pruebas: `nadaAntiguo.test.ts` y `nada-antiguo.spec.ts`.
  - `nearSheets.ts` decide las de paseo: siempre las de los recintos a menos de 120 px de la pantalla y, hasta 90 MB en total, las de los recién comprados y las más próximas. `Pens` lo repasa cada 200 ms.
  - Las de malito y barro se piden al hacer falta, y solo de los que tienen la de paseo. Las que se cargan al arrancar (`atStart3d`) no se sueltan.
  - Las imágenes se abren con `createImageBitmap`: de la forma normal, subir una hoja grande paraba el juego hasta 0,2 s.
  - `penLion3d` (pruebas) dice qué dibujo le toca al animal; lejos de la pantalla puede no estar pintado. Prueba: `memoria3d.spec.ts`.

### Animales distintos dentro de un recinto

Cada animal puede tener su propio **aspecto**: una entrada en `animals` de `art/art.config.json`
con la hoja del pack y una lista de `edits` (retoques):

- `swap`: cambia colores exactos (`"f4f3f2": "e8c9a0"`), opcionalmente solo en una `area`
  `[x, y, ancho, alto]` del fotograma.
- `dots`: pinta píxeles sueltos `[x, y, color]`.
- `rows`: a qué filas se aplica (0 de frente, 1 izquierda, 2 derecha, 3 de espaldas).
- `cols`: a qué fotogramas del paso (0, 1, 2); el central va 1 px más alto en la cabra.

`shrink` reduce cada fotograma a ese lado en píxeles (Chispa, 13). Con `retouchOverride`, `shrink` y `edits` se aplican también encima de un dibujo terminado de los niños (primero se reduce y luego se cambian colores): así sale Jose, el panda de los niños a 22 px y con las manchas en gris oscuro. `npm run art:preview -- <aspecto>`
deja una vista ×8 en el repo privado para ajustarlos. El aspecto se asigna al animal en
`src/data/pens.ts` (`look`). Tras cambiar la configuración, o añadir una especie o un aspecto, hay que
ejecutar `npm run art:import`: el manifiesto exige la hoja de cada especie y, si falta, el juego arranca
con emojis. `npm run art:compare -- <nombre> <aspecto> <aspecto>…` deja en el repo privado una imagen
con varios aspectos juntos, para ver si se distinguen.

Un recinto puede mezclar especies (sabana: jirafas, cebras y gacelas; establo: caballos, gallinas y
gallo). Se da de comer al animal que se toca, con la bandeja de su especie, y la tienda vende el
siguiente de la lista del recinto al precio de su especie. Las especies grandes llevan `radius` en
`src/data/animals.ts`: se separan más al pasear y se tocan por el cuerpo, no por los pies.

- **Cuidados (cerdos, limpieza y clínica):** la lógica es pura y está probada: `core/care.ts` (sucios, enfermos y charcos de barro, que se guardan en `care` del guardado; reglas de 2 enfermos como mucho y de recintos distintos; Sasha, la acompañante de Bills, enferma como los demás, nunca a la vez que él; sitio del charco), `core/careDirector.ts` (relojes del barro y de las enfermedades: solo cuentan con el mundo en marcha) y `core/cleaning.ts` (los 5 pasos y el giro del cepillo). Escenas: `CleanScene` (limpieza), `ClinicScene` (la clínica por dentro, con `ShopInterior` y `Shopkeeper` reutilizados) y `CureScene` (medicinas). El acuario (2.13.0) sigue el mismo patrón: `AquariumScene` (por dentro, con `ShopInterior` en modo `room: 'aquarium'`) y `TankScene` (la pecera; su lógica pura, a dónde nada cada delfín y quién atrapa cada juguete, está en `core/tank.ts`). El charco es la charca animada del pack del suelo del recinto (`pond-grassland` en los cerdos, `water-savannah` en los elefantes) y, con barro, su versión `-mud` (los azules cambiados a marrón con `edits` en `art.config.json`; `puddleArt` en `core/care.ts` elige cuál). `world/ClinicBuilding.ts` pinta el edificio a píxeles. Desde la primera entrada en la clínica (`clinic.visits` del guardado) sale su botón en el HUD, debajo del de la tienda (`clinicButtonVisible` en `core/hud.ts`): la cuidadora va andando sola hasta la puerta. `npm run make:clinic-map` regenera `public/assets/maps/clinica.tmj`. El cerdo no está en los packs: sus cinco aspectos son dibujos propios (`cerdo-rosita.png`… en `art-work/terminados` del repo privado, enganchados con `override` en `cerdo*` de `art.config.json`); sin el repo privado se usa el ternero blanco del pack de granja recoloreado; los veterinarios salen de `generic_jobs_02` (`vets`).
- **Acuario (2.13.0):** la fachada y el fondo de la pecera provisionales se pintan por código (`world/AquariumBuilding.ts`, `scenes/TankScene.ts`); los 4 delfines (hojas de 192×128: 4×4 fotogramas de 48×32 mirando a la derecha; filas nadar, saltar, comer/contento y empujar) y los juguetes (64×16: pez, pelota, aro y grano) son pixel art propio en `game/art/acuario/` (`npm run make:aquarium-art`). Los dibujos finales de David van en `art-work/terminados/` del repo privado con los nombres de la sección `acuario` de `art.config.json` (`acuario-fuera.png`, `pecera-delfines.png`, `delfin-<nombre>.png`, `juguetes.png`) **ya reducidos a su tamaño exacto**; `art:import` los usa en lugar del provisional (si no miden lo declarado, avisa y usa el provisional). Los delfines no tienen hoja de andar: el manifiesto no la exige (`WALKING_ANIMAL_IDS`) y su retrato de la tienda y el libro sale del primer fotograma de su hoja (o 🐬 sin arte). Desde la revisión de David (fase B), los dibujos finales ya están en el repo privado. **La sala** (`AquariumScene`) se decora como la tienda: suelo y pared del pack de interior teñidos de azul, y puntos `deco` de `make-aquarium-map.mjs` con piezas del zoo (palmeras, helechos, rocas) y del interior (plantas); los bancos son el del parque. El cristal enseña la pecera (la parte de abajo) y los delfines que se tienen, con su hoja a la mitad y de lado; a veces uno salta. Delante, de 1 a 3 visitantes del juego: desde la segunda prueba de David entran por la puerta, andan por la sala hasta su sitio, miran el cristal (y saltan con una carita cuando salta un delfín) y salen andando; siempre hay al menos 1 (lógica en `core/aquariumRoom.ts`: `roomChange`, `roomArrived`, `roomLeft`). Encima del dibujo de la pecera, `TankScene.drawWaterLife` pinta siempre rayos de luz, brillos, burbujas y algas que se mecen (y el cristal de la sala, rayos y burbujas más suaves). Los corales y algas del dibujo se mecen con `pecera-viva.png` (8 fotogramas de 320×180, uno debajo de otro), que saca `python scripts/make-pecera-viva.py <salida>`: si cambia `pecera-delfines.png`, hay que volver a sacarla. En la pecera (`core/tank.ts`), para saltar un delfín primero sube nadando (`sube`) y salta cuando tiene sitio: nunca se tapan. El delfín con id `salpicon` se llama Sam para el niño. Sin arte: colores, emojis y siluetas.
- **Reducir un dibujo grande (de ChatGPT):** nunca con el «cambiar tamaño» normal, que mezcla colores y borra contorno, ojos y brillos. Cada punto se lleva el color más repetido de su casilla, con la rejilla del propio dibujo, como en `scripts/make-delfines-y-silla.py` (o `make-pecera.py` para el fondo de la pecera; después, `make-pecera-viva.py` rehace los corales que se mecen). Los originales se guardan en `art-work/originales/` del repo privado. El dibujo se amplía siempre un número entero de veces. Los delfines van en dos tamaños: 48×32 y, para la pecera y el libro, 96×64 (`-grande`).
- **Montar a caballo (2.13.0):** sin dibujo montado, por capas: `world/Mount.ts` pone el caballo del pack y, encima, la mitad de arriba de la persona (recortada, 24 filas). **Los visitantes**, con el dibujo de David (prompt 8), una hoja por visitante y caballo: `art-work/terminados/visitante-N-montado-<canela|lucero|tizon|mancha>.png` (N de 1 a 8, el orden de `visitors`; sección `caballos`, piezas `visitante-N` para Canela y `visitante-N-<caballo>`, sin provisional; `visitorMountedPiece` en `core/riding.ts`). Esas hojas no se dibujan a mano: `python scripts/make-visitantes-montados.py [N…]` (desde `game/`, con el arte importado) lee los dibujos de ChatGPT de David (`visitante-N-montado.png`, sin rejilla exacta y con el caballo redibujado), alinea su caballo con el del juego, separa al jinete (por encima del caballo y, dentro, solo donde la cuidadora montada lleva las piernas y con otro color: así no se confunde la ropa marrón con el caballo), lo reduce a píxeles para que la cabeza mida lo que la del visitante, con los colores de su dibujo de andar, y lo pega sobre los 4 caballos del juego; deja además una hoja de prueba de los 8 sobre Canela en `Documentos\zooesponji-capturas\visitantes\prueba-canela.png` para mirarla antes de usarlos. Para un visitante nuevo: su dibujo con el prompt 8, el script con su número, su entrada en `caballos` y `npm run art:import`. La cuidadora, con el dibujo de David de cada caballo (`art-work/terminados/cuidadora-montada.png` para Canela y `cuidadora-montada-<lucero|tizon|mancha>.png`: 3×4 de 32×48, el caballo idéntico al del pack en los 32 px de abajo; sección `caballos`, piezas `montada*`, sin provisional): mientras va sentada se ve el dibujo en lugar del caballo y de ella, con el sitio y el paso del caballo; el punto (`MOUNTED_ORIGIN_Y`) hace que no salte al subir o bajar. Sin ese dibujo, por capas. La fila de frente de la cuidadora la rehace `python scripts/make-cuidadora-de-frente.py <carpeta>`. **Montada, el caballo espera fuera, como Luna:** no pisa otro recinto (ni su puerta, que está en la cerca) ni la puerta de la tienda, la clínica o el acuario (`horseMayStep` en `core/riding.ts`); ella se baja ahí y sigue a pie, y al volver a un camino junto a él se sube (`HORSE_REACH`; al cerrar una ventana, solo si está cerca, `HORSE_REACH_AT_DOOR`). Tocar la silla del establo siempre responde: sin caballos libres llama al que vuelve solo o al que pasea un visitante (`Pens.callHorse`). Un caballo malito no se monta: si no queda ninguno sano, la silla no está (`hasRideableHorse`), ni en el establo ni en su comida. Si se acaba el tiempo con ella dentro, el caballo vuelve solo. La silla del establo está sobre un tronco dentro, junto a la entrada: el dibujo de David `art-work/terminados/silla-tronco.png` (32×24, prompt 13; `caballos.silla-tronco`) o, sin él, un tronco gris con la silla encima pintado por código (`saddleStandImage` en `ui/saddle.ts`). El aviso de aprender a montar usa `aviso-montar.png` (48×48, prompt 9) o el caballo del juego con la silla en el lomo compuesto por código (`rideOfferTexture`); el botón del mapa, `icono-mapa.png` (36×36, lo que mide en su botón; prompt 10, sección `parque`) o el de píxeles; los dos salen de sus originales con `scripts/make-iconos-mapa-montar.py`. La silla (32×16: sola y apoyada en la valla) es pixel art propio en `src/art/saddlePixels.ts`, que se pinta en el juego aunque no haya arte cargado; `npm run make:horse-art` saca de ahí `game/art/caballos/silla.png` para `art:import`. El dibujo de David (prompt 6) va en `art-work/terminados/silla.png` del repo privado, ya reducido a 32×16 (sección `caballos` de `art.config.json`).
- **Jirafas que comen de lo alto** (solo en el zoo grande): `browses` en `data/looks3d.ts`, sitio en `core/branches.ts` y ramas en `data/branches.ts`. Va por el mismo camino que beber. Si su hoja no trae `alto0-3`, no lo hacen.
- **Ardillas y pavos en 3D (con la vista nueva):** qué dibujo toca, en `core/parkBeasts3d.ts`; los viste `world/ParkBeast.ts` con las hojas `pavo-paseo`, `ardilla-paseo` y `ardilla-roja-paseo`. Sin su hoja no se ven, no se tocan y no
  suenan: el dibujo de siempre no sale. Los árboles de las ardillas salen de `puestos` (`parkTrees3d`) y la copa se tapa recortando el dibujo por `CROWN_AT`: si se rehace un árbol en Blender, hay que volver a medirlo.
- **Ardillas y pavos reales (2.13.0):** las ardillas son las hojas enteras del *Biome Tileset Pack A* (gris del bosque templado y roja del boreal, 3×4 de 16×16), sección `parque` de `art.config.json` con `zip` y `file`: `art:import` las copia a `public/art/` y nunca van al repo. El pavo provisional (96×160: 3×5 fotogramas de 32×32, las 4 filas de andar y la quinta con la cola abriéndose) lo dibuja `npm run make:park-art` en `game/art/parque/pavo.png`; el dibujo de David (prompt 5) va en `art-work/terminados/pavo-real.png` del repo privado, ya reducido a 96×160. El grano es el de `juguetes.png` del acuario. Sin arte, emojis. La lógica, en `core/park.ts`; en el mundo, `world/ParkLife.ts`.
- **Luna:** `npm run make:luna -- --force [--vista <png>]` dibuja su hoja (3×4 de 16×16) en `game/art/luna.png`. Es dibujo propio, así que va en este repo; `art:import` la copia a `public/art/pet-luna.png` (`pets` en `art.config.json`). **Desde el 2026-12-26 el juego ya no la usa:** Luna va en 3D (ver «Animales en 3D»).
- **Calcetín:** `npm run make:calcetin` dibuja el icono en `art-work/terminados/calcetin.png` del
  repo privado si no existe; si los niños pintan el suyo, no se toca.

## Mapa del zoo

Todo el mapa sale de `scripts/make-zoo-map.mjs` (`npm run make:zoo-map` → `public/assets/maps/zoo.tmj`, 117×75 casillas).

**El zoo grande** (184×111, David 2026-12-25) va al lado: `make-zoo-map-grande.mjs` → `zoo-grande.tmj`. Es el del juego desde la 2.14.0; el anterior solo se carga en desarrollo, con `?vista=a&mapa=antes`.
Sus objetos `mirador` dicen qué se mira desde el camino: allí la cámara se aleja y vuelve sola (`core/lookout.ts`). Pruebas: `zoo-grande.test.ts`, `lookout.test.ts`, `mapa-grande.spec.ts`, `david-s25.spec.ts`.
**Donde quedaría metida en un dibujo no se pisa** (2026-12-29). `medir-cuerpos.py` mide lo que ocupa cada pieza maciza (rocas, refugios, montaña, fachadas; los árboles no cuentan) y lo deja en `scripts/cuerpos.json`; el guion del mapa cierra toda
casilla donde se la taparía más de la mitad (`scripts/tapada.ts`): césped en los caminos y, en las jaulas, un `tapa` sin dibujo. Si cambia el parque dibujado: `python scripts/medir-cuerpos.py`, `npm run make:zoo-map-grande` y `tapada.test.ts`.
**La puerta de un recinto cerrado no se pisa** (`withLockedGates` en `core/penGrid.ts`): en el mapa la puerta siempre es camino, y `WorldScene.layGrids` la quita mientras no se compre.

Plaza de la fuente de 15×13 con la fuente sobre una isla de su tamaño, caminos de 3 de ancho que llegan a la plaza,
recintos de al menos 14×9 por dentro con el paisaje de cada especie y farolas repartidas solas por los caminos.

- **Regla de pisar:** todo lo que no es agua se puede subir (rocas, meseta, cueva, hierba, flores, helechos); árboles,
  troncos, arbustos, bambú y objetos de granja bloquean su base. Lo que se pisa lleva `walk` y se dibuja siempre
  por debajo de la cuidadora, Luna, los animales y los visitantes (`propDepth`).
- **Agua:** es una zona propia del mapa (objetos `agua` con `kind` `agua` o `barro`), no un prop que bloquea: así en
  el risco de la pantera la roca se pisa y la cascada no. `waterAt` dice en qué charca está un punto.
- **Tienda:** la puerta (2 casillas) está bajo la casilla 4 del edificio, donde el dibujo tiene la puerta; el camino
  baja de ella y entra en la plaza con un codo.
- **Farolas** (`lampAt` en el generador; las 4 del pack en `docs/mockups/2026-11-07-guia-tienda/farolas-del-pack.png` del repo privado):
  con el camino a un lado, la de brazo (`lamp`, con `flip` si el camino está a la izquierda), y el farol cuelga sobre
  él; con el camino debajo, la de frente (`lamp-front`); con el camino encima, la de espaldas (`lamp-back`). Las de
  la plaza y la entrada van a mano; las demás se reparten solas, y dos se mueven después del reparto (la del muro de
  arriba y la de la puerta del acuario, que tapaba a la cuidadora). Para revisarlas de una en una, la ayuda de pruebas
  `lookAtTile(x, y)` mueve la cámara a una casilla.
- **Fuente de la plaza:** la animada del pack con el junco borrado y el león del logo encima, sobre una peana de
  piedra (opciones `refill` y `overlay` de `art.config.json` para piezas animadas; `overlay` es una lista y admite
  dibujos propios de `game/art/` con `art`). El león sale de `art/make_fountain_lion.py`.
- **Muro de abajo:** los tramos salen pegados a los dos lados del portón.
- **Tablón:** solo se ve con `VITE_COMMUNITY_URL` (en `.env.production.local`); con `npm run dev` no sale.
- **Carteles de recinto:** medallón con el animal de frente sobre un poste (`world/Medallion.ts`); los grandes se
  reducen a escala entera y se quedan con la cabeza. Los carteles de zona siguen siendo de texto.
- **Tocar un cartel (2.14.0)** abre las hojas del libro de sus animales y cuántos se tienen; el de zona, todo su capítulo. `SignScene` hereda de
  `BookScene`; qué hojas salen, `core/signPages.ts`; dónde se toca, `core/penSigns.ts` (el sitio dibujado en el parque 3D, si está). No mueve nada del
  libro de la tienda, y con el tutorial en marcha no se abre. El libro no lleva números de página. Matomo: grupo `cartel` (`cartel-abre`,
  `cartel-pagina`, `cartel-recuento`, `cartel-cierra`), con `recinto/cabra` o `zona/granja`. Un edificio dice en el mapa de quién es su
  cartel con la propiedad `pen` (`prop('sign', x, y, { pen: 'acuario' })`).
- **Foto de los caminos** (`tests/unit/data/caminos.json`): si un cambio quita casillas de camino, `caminos.test.ts`
  falla y dice cuáles. Si es a propósito, `npm run map:snapshot` y se explica en el commit.
- Las pruebas del mapa (`zoomap`, `caminos`, `recintos`, `tour`) leen las posiciones del propio mapa, no números
  fijos. La prueba de juego `recorrido.spec.ts` hace andar a la cuidadora tocando la pantalla por una ruta que pisa
  todas las casillas (`core/tour.ts`) y comprueba que llega, que Luna la sigue y que nada que se pisa queda encima. Si un animal tapa el punto y no se
  aparta, va hasta él sin tocar la pantalla.
- **Acuario (2.13.0):** edificio de 10×8 en el césped de abajo a la izquierda (objeto `acuario` y puerta `puertaAcuario`, `readAquarium`), con su camino propio hasta el atajo de abajo. En los datos es un recinto más (`acuario`), pero `isBuildingPen` lo marca como edificio: sin cerca, sin carteles ni animales en el mapa (las pruebas de recintos lo saltan). Por dentro, `acuario.tmj` (20×12, `readAquariumInterior`: puerta, cristal con `pecera`, bancos y visitantes).
- **Histórico del mapa:** cada vez que cambia el mapa (o entra algo nuevo que se ve en él) se saca una foto del zoo
  entero con todo comprado y se guarda en `mapa-historico/` del repo privado (lleva el arte de los packs, nunca aquí).
  Con `npm run dev` en marcha, desde `game/`: `node ../../zooesponji-private/mapa-historico/foto-mapa.mjs`. Se
  apunta qué hay nuevo en la tabla de su README.

## Llegar a la tienda sin leer

- **Botón de la tienda** debajo de las monedas (tiendita en píxeles, `core/guideArt.ts`). Antes de la primera visita
  (`shop.visits` del guardado; las partidas viejas con compras o con Luna cuentan como visitada) saca **huellas de
  Luna** por la ruta de la cuidadora hasta la puerta (`world/PawTrail.ts`): se apagan al pisarlas, al volver a tocar
  el botón, al entrar o a los 30 s. Después de la primera visita la cuidadora va andando sola. Con los menús nuevos son las corales con borde marrón (`huella_color`): las crema no se veían en el camino.
- **En el tutorial (2.14.0),** con las huellas puestas la mano deja el botón y señala la siguiente que se vea; otro toque en el botón no las apaga: las saca otra vez desde donde esté ella.
- **Animales que esperan (2.14.0):** el más cercano a la cuidadora, y solo ese, se queda quieto mirándola para que un pequeño acierte a tocarlo. Distancias y tiempo, en `core/stopNear.ts`.
- **Huellitas en la tienda (2.14.0):** cuántos animales de un recinto se tienen, sin texto (`core/pawCount.ts`, `ui/paw.ts`).
- **Bocadillo del borde:** (tocarlo hace lo mismo que el botón) si la puerta no se ve (con huellas o en el paso de la tienda del tutorial), un bocadillo
  crema con la tiendita sale en el borde con la colita hacia ella. No se gira: hay un dibujo por lado.
- **Mano:** la de Lintnaya (CC0, `public/assets/ui/hand.png`, ×4). Tocar una comida sin arrastrarla hace que la
  mano la lleve dos veces a la boca del animal (salvo si el tutorial ya lo está enseñando). En el tutorial la mano
  lleva una comida normal (a la cabra, la zanahoria), no la piedra ni el conejo, que son de sorpresa (`goodFood`).
- **Monedas de inicio:** una partida nueva empieza con `STARTING_COINS` (`core/economy.ts`), lo justo para comprar
  lo más barato de la tienda al empezar (hoy otra cabra, 10). Se calcula de los precios: si cambian, cambia solo. El
  aviso «Cómpralo en la tienda» lleva la tiendita pixelada en vez del emoji.
- **Libro:** si no se ha abierto nunca, se abre por la primera hoja aunque se haya comprado algo; luego, cada compra
  lo deja en la página del animal nuevo, y tras varias compras sin leer, en la primera de ellas (`core/book.ts`).
- **Mapa del zoo (2.13.0):** botón con un mapa doblado (`MAP_ICON` de `core/guideArt.ts`) a la derecha del de la
  tienda; late hasta que se abre la primera vez (`plan.opened` del guardado). Abre `PlanScene`: el zoo entero en
  colores planos sacado del `zoo.tmj` (`core/zooPlan.ts`: colores, sitios, escala y los iconos apartados si se
  pisarían, nunca de menos de 36 px), la cara del animal de cada cartel sin el medallón (`ui/planIcons.ts`), la
  tiendita, la cruz, el delfín del letrero del acuario y la cuidadora con un aro que late. Tocar un sitio la manda
  andando a su puerta (`WorldScene.walkToPlace`, también montada); la X, fuera o atrás lo cierran. Desde la segunda
  prueba de David, tocar cualquier casilla de camino lleva a esa casilla (`planDestination`, `planTileAt`; el césped
  y el agua no hacen nada) y el tablón sale con su icono (solo si está en el zoo, con la comunidad) y lleva delante de
  él (se abre al tocarlo). Con el dibujo de David (`parque.icono-mapa`), el botón lo usa. **Con la vista nueva (2.14.0),** tocar cerca de un camino, el césped o el
  agua lleva al camino más cercano (`planNearestPath`): en el zoo grande un camino mide 9 px en el móvil. Lo abren también los cuatro tableros del parque (`readMapBoards` en
  `core/penSigns.ts`), con las reglas de los carteles; `plano-abre` dice con qué se abrió: `boton` o `tablero/<entrada|cascada|mar|granja>`. Matomo: `plano | plano-abre / plano-va /
  plano-cierra` (`plano-va` lleva el sitio, `camino` o `tablon`).
- **Matomo:** `mapa | boton-tienda | huellas/apagar/andando` y `comer | pista-arrastrar | …` dicen si se usan estas
  ayudas; el resumen (`node tools/matomo/resumen.mjs`) tiene apartados de tutorial y de «ayudas sin palabras».
- **Lecciones de limpieza y clínica:** al salir de la tienda con un recinto de barro abierto (cerdos, elefantes) o con
  la clínica, y si su aviso no ha salido nunca, sale el aviso de esa lección (`save.tutorial.cleanOffered` y
  `clinicOffered`; nunca dentro de la tienda). A quien ya lo tenía y no vuelve a la tienda, le sale a los 20 s de
  empezar la partida; si salta uno, el siguiente espera 1 minuto. La lección ensucia o pone malito al momento a un animal suyo (o usa uno que
  ya lo esté) y la mano guía cada paso. En Matomo, los eventos `tutorial | …` llevan la lección en el nombre (`inicio`,
  `limpieza/…`, `clinica/…`) y `tutorial-prepara` dice qué se preparó para practicar.
- **Lección de montar (2.13.0):** igual, con el establo comprado (`save.tutorial.rideOffered`), la última de la cola
  y sin frase en el aviso (un caballo con la silla). La mano señala la silla de la valla del establo y, ya montada,
  el botón de bajarse (`advanceRide` en `core/tutorial.ts`). Nunca sale justo después de otro aviso o lección: espera
  20 s de juego. En Matomo, `montar` y los pasos `montar/silla` y `montar/bajar`.

## Estadísticas: qué hacer con cada cosa nueva

Protocolo (revisado el 2026-11-09 con los cuidados). Cada novedad que el niño pueda tocar o que le pase:

1. **Un aviso en el bus** (`systems/events.ts`) desde la escena, con lo justo: ids, nunca textos.
2. **Su traducción en `GameTracker`** (`systems/analyticsEvents.ts`), con una prueba en
   `tests/unit/analyticsEvents.test.ts`. Los animales van con su recinto delante (`residentName`: `cerdos/rosita`) y
   lo comprado se nombra igual al mirarlo, al no llegar y al comprarlo (`edificio/clinica`, `mascota/luna`).
3. **La acción en `CATALOG`** (`core/eventCatalog.ts`): única en todo el catálogo.
4. **Escrita en su spec**, en una tabla «Estadísticas (Matomo)»: `eventCatalog.test.ts` falla si una acción no sale
   en ninguna de las specs que lista (al crear una spec nueva con eventos, se añade a esa lista).
5. **Lo que se tiene** (un recinto, la clínica, Luna) va también en `tiene` al empezar el día y al comprarlo, para
   comparar solo entre quienes lo tienen.
6. **Su apartado en `tools/matomo/resumen.mjs`** y `node tools/matomo/resumen.mjs` con los datos que haya, para ver
   que sale sin errores.
7. Las partidas de los jugadores con IA llevan las estadísticas apagadas (`settings.stats: false` en su escenario).

**Ventanas abiertas al cerrar la app (2.14.0).** Al irse a segundo plano, `GameTracker` guarda en `zooesponji_v3_open`
(`core/openWindows.ts`) los segundos de la tienda, el libro, el mapa y el cartel que estén abiertos, y las compras o páginas leídas. Si el jugador
vuelve sin que la app se cierre, se borra; si se cerró, `tienda-fin`, `libro-fin`, `plano-cierra` y `cartel-cierra` salen al abrir el juego otra vez, con
esa fecha. Con las estadísticas apagadas, se tira. Comer, limpiar y curar siguen sin contarse en ese caso.

## Guardado de la partida

`core/save.ts` lee una partida de cualquier versión y salva dato a dato (`readSave` dice además qué estaba mal). `core/saveKeeper.ts` es el guardián: dos copias en dos sitios
distintos del móvil, la principal en Preferences (`zooesponji_v3_save`, la de siempre) y la copia en el `localStorage` del WebView (`zooesponji_v3_save_copia`). Detalle y porqués en la spec
`2026-12-29-guardado-seguro-design.md`. Lo que hay que respetar:

- **`null` es solo «no hay nada».** Un almacén que falla o no contesta rechaza la promesa (`systems/storage.ts`): quien lee o escribe tiene que contar con ello.
- **Donde no se ha podido leer no se escribe,** y una partida que no se volvería a leer igual (`isSound`) no se guarda.
- **Un dato nuevo del guardado** lleva su valor por defecto en `readSave`, que además tiene que marcar en `bad` si viene roto. Si es algo que se compra o se gana, también en `VALUABLE` y en `isSound`.
- El campo `stamp` (número y suma) no es de la partida: no se toca a mano. Una prueba que edite lo guardado lo borra, como si la hubiera escrito una versión anterior.
- Si las dos copias siguieron caminos distintos, `join` las junta. Un campo nuevo de la partida se añade también ahí: qué se queda si cada copia dice una cosa.
- El juego no espera al disco: la `Session` cambia al momento y guarda por detrás.
- **Sin sitio en el móvil no se juega** (solo Android): con menos de 10 MB libres (`core/space.ts`), `SpaceGuard` abre `NoSpaceScene` en la portada. Si no se sabe cuánto queda, se juega. El dato lo da `FreeSpacePlugin.java`, un
  plugin propio sin permisos, apuntado en `MainActivity`. En `npm run dev` se ve con `?movil-lleno`; en las pruebas, `window.__ZOO__.spaceFake(bytes)`, `spaceBack(bytes)` y `spacePos('retry' | 'exit')`.

## Jugadores con IA

Jugadores simulados (un niño de 5 años que no lee, uno de 10 que lee y un adulto) juegan a la versión construida solo con capturas, tocando,
arrastrando y esperando, y dejan un informe de UX/UI y fallos. Perfiles y objetivos: `scripts/ia/perfiles.md`;
encargo de cada jugador: `scripts/ia/instrucciones.md`.

1. `npm run build` si el juego ha cambiado, y `npm run ia:jugar -- <peque|mayor|adulto> <objetivo> [haiku|sonnet]` (por
   defecto, Haiku 5.5). Abre el juego y el mando sin ventana, lanza al jugador y lo cierra todo al acabar. La primera
   vez hay que iniciar sesión en el terminal: `claude auth login`.
2. El jugador es ligero: solo recibe capturas y solo puede tocar, arrastrar y esperar (`mando.ts`, `reglas.ts`). No
   tiene consola, ni archivos, ni las instrucciones del repo.
3. Capturas, `diario.json` (con los fotogramas por segundo), `gasto.json` e `informe.md` van al repo privado:
   `zooesponji-private/docs/jugadores-ia/AAAA-MM-DD/<perfil>-<objetivo>-<modelo>/`. 80 acciones como mucho. Un fallo
   que cuente un jugador no se da por bueno hasta repetirlo.
4. **Van de uno en uno, nunca en paralelo:** varios saturan el PC y el juego va lento. El mando rechaza una segunda
   partida y el lanzador no arranca si ya hay otro jugando.
5. **Escenarios** (`scripts/ia/escenarios.ts`; al añadir un dato al guardado, se añade también a cada escenario o
   falla `iaEscenarios.test.ts`): `/partida` con `"escenario": "cuidados"` empieza con una partida
   preparada (cerdos y elefantes llenos, clínica comprada, tres animales manchados, dos malitos y charcos de
   barro), para que el objetivo `cuidar` no gaste acciones en comprarlo todo. Llevan las estadísticas apagadas: las
   partidas de IA no cuentan en Matomo. `tests/unit/iaEscenarios.test.ts` comprueba que el juego las lee tal cual.
   `"escenario": "todo"` (2.13.0) empieza con todo comprado, el acuario con sus 4 delfines incluido, para probar lo
   nuevo sin gastar acciones.

## Interfaz

Las piezas de los menús (píldoras, paneles, carteles, chapa de cerrar, monedas) están en `src/ui/`. Se pintan con Canvas 2D en texturas porque el juego usa `pixelArt: true`. Todo botón pasa por `makePressable` (`src/ui/press.ts`), que le da el efecto al pulsar, y todo texto de la interfaz se crea con `addUiText` (`src/ui/text.ts`) para que no tiemble al cambiar de tamaño. Los bocetos de referencia están en `docs/superpowers/mockups/`.

- **Los menús de madera y papel (desde la 2.14.0):** `newLook()` (`ui/look.ts`) dice si tocan, y se mira dentro de las piezas de `ui/`, no en cada pantalla. Las piezas están
  en `ui/wood.ts` (sus texturas empiezan por `madera-`) y los colores en `WOOD` (`ui/theme.ts`). Un botón con solo un icono sale en rodaja. `ui/bookArt.ts` da los
  retratos de los animales (`holdPortraits` los carga y los suelta) y los medallones de los recintos; `ui/parkCut.ts` recorta un dibujo del parque. La lámina de
  retratos y el fondo de la portada salen de `retratos.py` y `portada_fondo.py` (repo privado, `art-work/menus-3d/`): se repiten si cambia un animal o la entrada.
  Spec: [menús y libro](../docs/superpowers/specs/2026-12-26-menus-y-libro-design.md).
- **Sin palabras cuando se pueda:** iconos, números y el dibujo del juego (la moneda de `coinImage`, la comida de
  la bandeja, la tiendita o la cruz de `core/guideArt.ts`) en lugar de texto. Así cabe en los 18 idiomas sin
  traducir y lo entienden los niños que no leen (botón de la tienda y de la clínica, monedas del libro).
- **Árabe (derecha a izquierda):** un número con signo («+1») sale al revés («1+»). Se aísla con
  `String.fromCodePoint(0x2066)` delante y `0x2069` detrás, como en las monedas del libro. Nunca se pegan esos
  caracteres tal cual en el código: no se ven al leerlo.
- **Letra y corte de líneas:** Baloo 2 lleva también su parte `latin-ext` (polaco y turco: ą ł ş ğ İ…), que se
  carga junto con la normal (`ui/font.ts`). `ui/wrap.ts` corta letra a letra en chino y japonés sin dejar «「（» al
  final de línea (el coreano lleva espacios y se corta por palabras), y parte con guion las palabras más anchas que su sitio (alemán). La lista de idiomas de
  Ajustes es una rejilla (`ui/pickerLayout.ts`) que cabe con los 18 en 568×320.
- **Salas por dentro en 3D** (vista nueva: la tienda, la clínica y el acuario): `art:import` coge de `art-work/interiores-3d/salas/<sala>/` la lámina, el fondo y el plano (`sala.json`: medidas, piezas, sitios y luces) y los deja en
  `salas` del manifiesto. Todo sale del plano: `core/roomPlan.ts` lo lee y `core/roomSpots.ts` da los sitios de cada sala y por dónde se anda; el `.tmj` solo vale para la sala de siempre.
  Miden 344×192 y el fondo abarca más, con césped por fuera. Una pieza `pintada` ya está en el fondo con su sombra: suelta, solo tapa a quien pase por detrás. Para montar otra:
  1. En la escena, `preload() { awaitRoom(this, '<sala>') }`: no se crea hasta que estén los dibujos, y se sueltan al salir (`world/roomArt.ts`).
  2. `new ShopInterior(this, map, { sala: { name, plain, open } })`: pone fondo, muebles y luces (`world/Room3d.ts`; `add`, `put`, `swap`, `light`, `rest`), con `stands`, `grid` y `entry` ya hechos; sus sitios se leen en `roomSpots.ts`, y sin ellos la sala no entra (`roomComplete`). Sin dibujos, sala lisa con los colores de `plain`.
  3. Quien atiende: `new Shopkeeper(…, { skin: { prefix, height } })`, con los nombres de `core/attendant.ts`. La cuidadora ya sale en 3D.
  4. En `WorldScene.prepareRooms`, su puerta: así se va cargando al acercarse.
- **Pecera en 3D:** `art:import` deja en `pecera` del manifiesto sus capas, los juguetes y los delfines. `core/tankPlan.ts` los lee y dice dónde va cada capa y cómo nadan los ocho peces de fondo, que ni se tocan ni cuentan; `core/dolphinPose.ts` elige el dibujo del
  delfín; `world/tank3d.ts` carga, encoge y suelta. Un delfín nuevo necesita su hoja, su hoja pequeña y su retrato (`art-work/interiores-3d/acuario/` y `menus-3d/retratos.py`).

  Qué pósters y peluches se ven en la tienda lo dice `core/shopSights.ts`; los pone `world/ShopWalls.ts`.
- **Comidas, medicinas, caritas y señales** (vista nueva): dos hojas en 3D del repo privado. Se pintan siempre con `ui/cosas.ts` (`cosa`, `CosaPool` para lo que se reutiliza, `flyCoins`); los
  nombres y su emoji de reserva, para cuando no hay dibujos importados, en `core/cosas.ts`. En una pantalla no se escribe ningún emoji que haga de dibujo.
- **Sin emoji para algo (vista de siempre):** se dibuja a píxeles en una tabla de letras (la toalla en `ui/towelArt.ts`, la tiendita y
  la cruz en `core/guideArt.ts`) con su prueba de medidas y colores.

## Estructura

- `src/core/` — lógica pura sin Phaser (reacciones, economía y extras, guardado, A*, mapas, movimiento, `flock` para que los animales no se pisen, `petting` para el aforo de la granja de contacto, `back` para el botón atrás, `adPacing` para el ritmo de la publicidad, `adConfig` para la configuración de AdMob). Todo con tests.
- `src/data/` — contenido: animales, comidas, tienda, libro del zoo (`book.ts`: ids de página y qué las desbloquea) y textos (`strings/`: un archivo por idioma, 18, una clave por texto; `en.ts` manda y los demás no compilan si les falta una; todo texto visible pasa por `t()`, que usa el idioma activo).
- `src/systems/` — eventos, sesión, almacenamiento, zoom, `audio` (samples y música), `platform` (botón atrás, segundo plano, girar el móvil), `errors` (pantalla ¡Ups!), `language` (idioma activo y detección por el idioma del móvil), `ads` (publicidad con premio: cuándo se pide y se ofrece un anuncio), `adProvider` (avisos del SDK), `adsInstall` (único archivo que toca el complemento de AdMob; solo instala en Android).
- `src/scenes/` — escenas de Phaser (solo dibujan y recogen input): Boot, Preload, Title, World, Feed (dar de comer), Clean (limpieza), Shop (tienda), Clinic (la clínica por dentro), Cure (curar), Aquarium (el acuario por dentro), Tank (la pecera de los delfines), Plan (el mapa del zoo), Book (libro del zoo), Hud, Settings (menú ⚙️: ajustes, idioma, créditos, privacidad y salir), Quit (¿Salir?), Rotate (gira el móvil), AdOffer (panel que ofrece un anuncio), UpdateNotice (aviso para actualizar: ventana suave o bloqueo), NoSpace (móvil sin sitio para guardar: no deja jugar), TutorialOffer (aviso de la primera vez y de las lecciones de limpieza, clínica y montar) y Tutorial (la mano que enseña; una cola de lecciones: inicio, limpieza, clínica y montar; pasos en `core/tutorial.ts`, qué avisos tocan y con qué animal se practica en `core/lessons.ts`).
- Luna: `core/petFollow.ts` (sigue el rastro de la cuidadora y espera en la puerta de los recintos), `core/luna3d.ts` (qué dibujo toca), `world/Luna3d.ts` (la dibuja; sin sus hojas no se ve nada) y `world/ShopPet.ts` (curiosea por la tienda; destinos con `pickShopSpot` de `core/shopWalk.ts`).
- `src/ui/ownTouch.ts` — donde se toca para andar, solo cuentan los dedos que bajaron ahí: una sala nueva también lo usa, o el
  dedo de una ventana recién cerrada echa a andar a la cuidadora.
- `src/world/` — ayudantes del mundo: `Pens` (los animales de cada recinto, cada uno con su identidad, los candados y el toque sobre un animal para darle de comer; los recintos que no se ven no se actualizan), `ShopBuilding` (edificio y puerta de la tienda), `ShopInterior` (la tienda por dentro), `ShopKeeperWalker` (la cuidadora dentro de la tienda), `Shopkeeper` (el tendero), `ShopHint` (huellas de pista), `VisitorCrowd` (visitantes; en el recinto de ovejas entran a acariciar, 3 como mucho, y salen corazones).

## Añadir un animal

1. Especie en `src/data/animals.ts`: su nombre (clave de `src/data/strings/es.ts`, con su traducción en `en.ts`), reacciones solo para las comidas de su bandeja (4 o 5), monedas y, si se pueden comprar más animales sueltos, `extraCost` + `extraNameKey`.
2. Recinto en `src/data/pens.ts`: precio (sin precio, viene abierto de inicio) y lista ordenada de residentes (`id`, especie, aspecto). Su capítulo del libro se elige en `CHAPTER_PENS` (`src/data/book.ts`) y las páginas salen solas. El `id` de cada residente es el de su página en `src/data/book.ts`. La tienda sale de esta tabla.
3. Sprites del aspecto: entrada en `art/art.config.json` (hoja del pack o dibujo de los niños) y `npm run art:import`.
4. En el mapa de Tiled, capa `objetos`: rectángulo de tipo `recinto` y objeto de tipo `puerta`, ambos con la propiedad `penId`, que lleva el id del recinto. **Siempre con su cartel redondo** junto a la entrada, también en los edificios (el del acuario está en el zoo grande).
5. Si el recinto es un **edificio** (como el acuario), `isBuildingPen` en `src/data/pens.ts` y, si sus animales no andan, `isTankSpecies` en `src/data/animals.ts`: no llevan cerca, ni hoja de andar, ni bandeja de comer.
6. Textos en los 18 idiomas: nombre de la especie, frase del tendero (`shop.about.*`), «otro…» (`shop.extra.*`) y título y texto de la página de cada residente (`book.page.<id>.*`). El nombre propio no se traduce.

Los tests de contenido fallan si falta alguna de estas piezas.

## Depuración

En `npm run dev` existe `window.__ZOO__` en la consola del navegador (p. ej. `await __ZOO__.addCoins(10)`). No existe en la build de producción.

Ganchos disponibles: `addCoins(n)`, `openFeed('leon')`, `openShop()`, `openSettings()`, `back()` (simula el botón atrás), `crash()` (fuerza la pantalla de error), `goToTile(x, y)`, `keeperTile()`, `tourWaypoints(pasos, conRecintos)`, `walkPropsAbove()`, `unlocked()`, `counts()`, `hudCoinsText()`, `keeperPosition()`, `activeScenes()`, `petPosition()`, `openTutorial(lecciones?)`, `tutorialStep()`, `tutorialLesson()`, `tutorialLessons()`, `tutorialPractice()`, `tutorialOfferLesson()`; del acuario, `aquariumDoorTile()`, `aquariumLocked()`, `openAquarium()`, `aquariumGlassPos()`, `aquariumDoorPos()`, `tankDolphins()`, `tankToysInWater()`, `tankToyPos(juguete)`, `tankAirPos()`, `tankWaterPos()`, `tankClosePos()`, `setCounts({...})`, `toastAquariumLocked()` y `bookPageState(id)`. Las pruebas de juego abren `/?sin-tutorial` para que no salga el aviso de aprender ni los de las lecciones (solo funciona en desarrollo); las de las lecciones abren `/?sin-tutorial&lecciones`. `window.__GAME__` es el juego de Phaser.

## Sonido

En `public/audio/` (CC0, créditos en `CREDITS.md`): un `.ogg` por efecto de interfaz (`tap`, `come`, `rechaza`, `especial`, `coin`, `buy`, `unlock`), `music.ogg`/`music.mp3`, y `.wav` para la campanita, el paso, el pavo real y los cuidados.

- **Cuidados (2026-11-10, votados por David entre sonidos CC0 de OpenGameArt):** qué suena con cada comida (crujiente o blanda), herramienta y medicina está en `core/sounds.ts`. Al frotar, la herramienta suena cada `RUB_SOUND_GAP_MS` (el cepillo es un trozo de 0,4 s de una grabación continua de BigSoundBank). `barro` y `malito` suenan solo si el animal está en pantalla. Los nuevos se recortan al trozo que suena, en mono a 32 kHz y con el volumen igualado.
- **Cada `SoundId` necesita su archivo:** `tests/unit/sounds.test.ts` lo comprueba. En `npm run dev` un archivo que falta no se queda en silencio: Vite devuelve la página, no se puede decodificar y sale la pantalla «¡Ups!» (pasó el 2026-11-10 con `curar-vendaje.wav`).
- **Qué ha sonado:** `__ZOO__.soundsPlayed()` y `clearSounds()` en las pruebas de juego (`tests/e2e/sonidos.spec.ts`).

## Publicar en la web

Se publica en https://davidpladel.com/zoo/ (la v1.1 sigue en `/zooesponji/`). Se compila en local con el arte importado del repositorio privado.

1. En `game/`: `npm run build; tar -czf zoo-web.tgz -C dist .` (`zoo-web.tgz` está en `.gitignore`).
2. Subir `zoo-web.tgz` con WinSCP a la carpeta pública del dominio en el servidor.
3. En el servidor (PuTTY), dentro de esa carpeta: vaciar `zoo/`, descomprimir `zoo-web.tgz` en `zoo/`, borrar el
   `.tgz` y devolver los archivos al usuario del dominio. La ruta y el usuario no van en el repositorio.

Caché: el JS lleva huella en el nombre (Vite); el arte, el audio y el mapa se piden con `?v=<id de compilación>` (`src/core/cacheBust.ts`), y `public/.htaccess` hace que `index.html` y el manifiesto no se guarden en caché. Así nadie se queda con una versión vieja.

Girar el móvil: los navegadores avisan del giro antes de dar el tamaño nuevo, así que `Platform` vuelve a medir la pantalla varias veces tras cada giro (sin recargar la página).

## Publicidad (solo Android)

Anuncios con premio de AdMob, en modo infantil. Sin configuración no hay publicidad: el juego es el de siempre.

- `game/.env.production.local` (no se sube): `VITE_ADMOB_REWARDED` y `VITE_ADMOB_REWARDED_INTERSTITIAL`, los dos bloques de anuncios. Con `VITE_ADMOB_TESTING=1` la compilación pide los anuncios de prueba de Google.
- `game/android/admob.properties` (no se sube), con una línea `appId=ca-app-pub-...~...`, o la variable `ZOO_ADMOB_APP_ID`. Sin ninguno, el paquete lleva el identificador de pruebas de Google y `npm run check:manifest -- --publicar` falla.
- **Nunca tocar anuncios reales en el propio móvil:** AdMob lo cuenta como tráfico no válido. Para probar, `VITE_ADMOB_TESTING=1`.
- **Monedas para probar en el móvil:** con `VITE_ADMOB_TESTING=1` y `VITE_REGALO_PRUEBA=<monedas>` en ese mismo archivo, al abrir el juego se suman esas monedas una sola vez (`core/testGift.ts`). Solo suma, nunca quita. Sin anuncios de prueba no hace nada; aun así, antes de compilar para Play se quitan las dos líneas.
- En el navegador se prueba con un proveedor falso: `window.__ZOO__.adsFake('visto')` y `window.__ZOO__.adsAdvance(300)`.

## Copia de prueba para el móvil (Android)

`npm run apk:prueba` (con los dibujos importados) compila, comprueba y deja el APK en `C:\Projects\games\zooesponji-apk-prueba\`, **fuera del repo: lleva arte privado y no se sube a ningún sitio**.

- **Se instala al lado del juego de Play:** identificador `com.davidpladel.zooesponji.prueba`, nombre «Zoo PRUEBA», firma de pruebas. Su partida es aparte. No gasta `versionCode`.
- **Vista B y zoo grande:** activos desde la 2.14.0. El guion del APK de prueba aún pone `VITE_VISTA_PRUEBA=1` junto a `VITE_ADMOB_TESTING=1` (`trialView`, en `core/vista.ts`).
- Anuncios de prueba de Google, sin estadísticas y sin tablón (para no mezclar nada con los jugadores), y 20.000 monedas de regalo. El aviso de actualizar y la valoración no salen: Play no conoce la copia.
- Tipo de compilación `prueba` de Gradle: igual que `release` (R8 incluido). Cambia también que los avisos del juego salen en el registro del móvil y que se puede inspeccionar desde Chrome.
- Al acabar se borra el juego copiado en `android/app/src/main/assets`: antes de compilar para Play, `npm run build` y `npx cap sync android`, como siempre. Si aun así se colara, `npm run check:aab` lo rechaza.
- **Medir:** `medir-movil.ps1` (junto al APK; el original, en `scripts/`) guía a quien juega y mide la memoria con adb, solo leyendo; apunta si se pierden los gráficos o el sistema cierra la app. La página del juego se reconoce por su dueño (si no se puede, «sin medir»), distingue reabrir con el mismo proceso o con uno nuevo y del registro del móvil guarda solo lo del juego. Si la copia del registro se corta, la reanuda donde iba; si aun así falta un rato, el informe dice de qué hora a qué hora.

## Comunidad (tablón)

El tablón de la plaza habla con el servidor de comunidad. Sin configuración no hay tablón: el juego es el de siempre. Se abre solo al tocarlo, con una zona amplia (`core/boardZone.ts`): ni al pasar ni al pararse delante (2.14.0).

- `game/.env.production.local` (no se sube): `VITE_COMMUNITY_URL`, la dirección del servidor (`https://api.zooesponji.com`).
- `src/core/community.ts`: tipos y validación de lo que llega del servidor. `src/systems/community.ts`: consulta el estado, guarda el voto y construye la dirección de los dibujos (`dibujo.php?f=...`). `BoardScene` es el tablón y `PollNoticeScene`, el aviso de votación nueva.

## Avisos de actualización (solo Android, desde la 2.11.0)

Quien tenga una versión vieja ve un aviso para actualizar; la ventana la pone Play encima del juego (actualización
inmediata), sin enlaces a la tienda. Lo decide la clave `actualizacion` de `comunidad.json` en el servidor (cómo se
escribe: `server/README.md` › «Aviso para actualizar el juego»).

- `src/core/updatePolicy.ts`: la lógica pura (`decideUpdate`: `nada`, `suave` u `obligatoria`), los topes
  (`MAX_SOFT_SMALL` = 3, `MAX_SOFT_BIG` = 2, como mucho un aviso al día), la memoria del aparato (clave
  `zooesponji_v3_update`: `ultima`, `aplazadas`, `ultimoAviso`; con otra `ultima` empieza de cero) y `isSafeMoment`.
- `src/systems/appUpdate.ts`: único archivo que toca el plugin `@capawesome/capacitor-app-update` (solo
  `getAppUpdateInfo` y `performImmediateUpdate`; nunca `openAppStore`).
- `src/systems/updateNotice.ts` (y `updateNoticeInstall.ts`): mira en el título, al llegar la respuesta del servidor
  y al volver a abrir la app. Solo avisa si el servidor respondió **en esta sesión**, si es un momento seguro (título
  o mapa sin ventanas ni lecciones abiertas) y si Play dice que hay versión y que la actualización inmediata está
  permitida. Si el jugador cancela la obligatoria, sale la pantalla de bloqueo (flecha para reintentar y puerta de
  «Salir»); si Play falla, se deja jugar.
- `UpdateNoticeScene`: ventana suave (flecha, ✓ verde y reloj de «luego»; «atrás» = «luego») o bloqueo («atrás» =
  «¿Salir?»). Dibujos en `src/ui/updateArt.ts`. Un solo texto, `update.title`, en todos los idiomas.
- Estadísticas: categoría `actualizacion` (`actualizacion-ofrece`, `-acepta`, `-luego`, `-obliga`, `-fallo`).
- **No se ve en `npm run dev`:** en el navegador no hay Play. Las pruebas usan uno falso:
  `window.__ZOO__.updateFake({ available, allowed, versionCode, results, today })`, `updateCheck()`,
  `updateState()`, `updateSetToday('AAAA-MM-DD')` y `updatePos('yes' | 'no' | 'exit')`
  (`tests/e2e/actualizacion.spec.ts`). Probarlo de verdad pide dos versiones en la pista interna de Play.
- **Probar en casa (servidor real en el PC + Play falso, también desde el móvil por la wifi):**
  1. Servidor: desde `server/`, `.\local\servidor.ps1 -Tipo grande` (tipos `pequena`, `grande`, `rota`, `ninguno`).
     Usa el PHP de XAMPP y una base de datos SQLite de archivo (sin MySQL): crea `app/config.php` de prueba (ignorado
     por git; si ya hay uno que no es el de prueba, no lo toca) y `app/datos/comunidad.json` sin votación. Dice la
     dirección del PC en la red de casa.
  2. Juego: desde `game/`, `$env:VITE_COMMUNITY_URL = 'http://<IP del PC>:8080'` (con los números de verdad, p. ej.
     `192.168.1.35`: `servidor.ps1` escribe la línea exacta) y `npm run dev -- --host`. Con
     `npm run dev`, el juego acepta un servidor `http://` de la red de casa (192.168.x, 10.x, 172.16–31.x); el
     paquete de Play, nunca.
  3. Abrir `http://<IP del PC>:5173/?play-falso&aviso-de-cero` (en el PC o en el Chrome del móvil). Opciones de la
     dirección: `play-falso=cancelada,actualizada` (lo que «contesta» Play en cada intento; el último se repite),
     `codigo=13` (la versión que dice tener el juego; con `codigo=9` y `-Tipo pequena` o `grande` está por debajo
     de la mínima: rota), `dia=2026-11-21` (cambia el día para ver el aviso siguiente), `play=no-hay` o
     `play=no-permitida` (Play dice que no se puede: no debe salir nada) y `aviso-de-cero` (borra lo aplazado).
  4. La primera vez, Windows pregunta si deja entrar a `node` y a `php` desde la red: «Redes privadas», sí.
  Con «actualizada» el Play falso solo cierra el aviso; en el móvil de verdad Play reinicia la app.

## Valoración en Google Play (solo Android, desde la 2.11.0)

Con **10 min de juego acumulados y el primer animal comprado**, en un momento tranquilo, el juego llama a la API de
reseñas de Play y Google pone su tarjeta encima (en el idioma del móvil). El juego **no dibuja nada**: ni cartel, ni
botón, ni pregunta, ni premio, ni enlace a la ficha. Spec: `docs/superpowers/specs/2026-11-21-valoracion-en-play-design.md`.

- `src/core/reviewPrompt.ts`: la lógica pura y sus números (`PLAY_MIN_S` 600, `SECOND_WAIT_DAYS` 30, `SECOND_PLAY_S`
  600, `MAX_ATTEMPTS` 2, `CALM_WAIT_S` 300, `NOTICE_QUIET_S` 600, `AD_QUIET_S` 180). Memoria en la clave
  `zooesponji_v3_review` (`playSeconds`, `attempts`, `lastAttemptDay`, `playAtAttempt`), fuera de la partida; el
  «primer animal» se lee de la partida (`boughtAnimal` en `economy.ts`).
- `src/systems/review.ts`: cuenta el juego (siempre, con o sin estadísticas), recuerda los avisos y anuncios de esta
  partida y pide con la tarjeta abierta (`open`) hasta que Play termina o pasan 60 s. Marca el intento **antes** de
  llamar.
- `src/systems/reviewInstall.ts`: único archivo que toca `@capawesome/capacitor-app-review` (solo `requestReview`;
  nunca `openAppStore`, y `tests/unit/reviewInstall.test.ts` lo vigila en todo `src/`).
- En `WorldScene`: al volver de comer, limpiar o la tienda va **por delante del anuncio de la pausa** (si sale la
  valoración, el anuncio espera a la pausa siguiente); al salir de la tienda con una lección por ofrecer, va la
  lección. Sin pausa natural, a los 5 min de cumplir vale cualquier momento con el mapa libre (se mira cada 5 s).
  Con la tarjeta abierta no sale ningún otro aviso (`'Review'` en `BUSY` de `updatePolicy.ts`).
- Estadísticas: `valoracion` / `valoracion-solicitada` y `valoracion-fallo` (nombre: el intento, `1` o `2`); en
  `tools/matomo/resumen.mjs`, «Valoración en Play». La API no dice si salió la tarjeta ni si se valoró.
- **Probar en casa:** `npm run dev` y `http://localhost:5173/?valoracion=rapido` (Play falso y los 10 min ya hechos;
  hace falta comprar un animal y haber pasado el aviso del tutorial). Cuando toca, sale `valoracion: pedida` en la
  consola del navegador.
- **En el móvil, solo desde la prueba interna de Play** (con un APK suelto no sale): ahí no hay cuota y sale cada
  vez, pero la cuenta **no puede tener ya una reseña del juego**; con «compartir apps internamente» no deja enviar.
  Nunca con una cuenta de niño real.


`version` en `package.json` y `versionName` en `android/app/build.gradle`: **2.14.0**, con el `versionCode` **18**. Publicada en Google Play el 31-12-2026 en prueba cerrada y producción, en `main` desde el 1-1-2027 y con etiqueta `v2.14.0`. La rama `feat/release-2.15.0` parte con estos mismos números.

La **2.13.0** salió con el `versionCode` **17** (2026-12-23, rama `feat/plaza-recintos-recorrido`, publicada en prueba cerrada y producción y fusionada en `main` el 2026-12-23, etiqueta `v2.13.0`: acuario, montar a caballo, ardillas y pavos reales, y mapa del zoo). La **2.12.0** llevó el **16** (2026-12-15, rama `feat/release-2.12.0`: 18 idiomas y la privacidad del 9 de diciembre; subida a producción el 2026-12-15 y publicada en Play el 2026-12-16). La **2.11.0** llevó el **15** (2026-11-24, rama `feat/release-2.11.0`). La **2.10.0** llevó el **13** (2026-11-10, hecha en la rama `feat/plaza-recintos-recorrido` y en `main` desde el 2026-11-14, etiqueta `v2.10.0`; subida a Play el 2026-11-11 y publicada en producción y prueba cerrada el 2026-11-13). El **14** es una 2.11.0 de prueba (con anuncios de prueba y sin estadísticas), subida solo a la prueba interna el 2026-11-23 para ver la tarjeta de valoración: no vale para producción. El **15** es la 2.11.0 de verdad. `versionCode` sube en 1 con cada subida a Play: el **7** es la 2.6.0 (primera con anuncios), subida a la prueba cerrada el 2026-10-12; el **8** es la 2.7.0 (tablón de la comunidad), subida; el **9** es la 2.7.1 (arreglos del muro del tablón), publicada en Play; el **10** es la 2.8.0; el **11**, la 2.8.1, publicada; el **12**, la 2.9.0 (con R8; la 2.8.2 no se llegó a subir), publicada.

Al sacar una versión nueva, la versión se cambia a mano en estos sitios (el resto la leen solos):

| Dónde | Qué poner |
|---|---|
| `game/package.json` (`version`) y `game/package-lock.json` (con `npm install`) | Versión publicada: 2.14.0. De aquí la saca el juego para el pie del menú ⚙️ y para las estadísticas de Matomo |
| `game/android/app/build.gradle` | Publicados: `versionName` 2.14.0 y `versionCode` 18 (+1 por cada subida a Play) |
| Este apartado | versión y `versionCode` |
| `game/scripts/make-partidas-viejas.mjs` | Solo si la versión publicada cambió `core/save.ts`: su etiqueta en `ETIQUETAS`, y `node scripts/make-partidas-viejas.mjs`. Así las partidas de esa versión quedan probadas (`tests/unit/partidas-viejas.test.ts`) |
| `README.md` (raíz) | «Versión actual» de arriba, fila nueva en la tabla de versiones y la «Hoja de ruta» |
| Etiqueta de git | `v2.x.y` |

La web www.zooesponji.com no muestra la versión en ningún sitio. El formulario de ideas la pide en el campo opcional de fallos («Abre el menú ⚙️ del juego: está escrita abajo del todo»): si cambia dónde se ve la versión en el juego, hay que cambiar ese texto en `web/paginas/ideas-es.html` e `ideas-en.html` (rama `feat/comunidad`).
