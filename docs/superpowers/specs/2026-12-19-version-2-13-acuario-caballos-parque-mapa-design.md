# Versión 2.13.0: acuario, montar a caballo, ardillas y pavos reales, y mapa del zoo — diseño

Fecha: 2026-12-19 · Estado: **publicada en Google Play y en `main` el 2026-12-23** (2.13.0, versionCode 17, etiqueta `v2.13.0`). Aprobado por David el 2026-12-19. Bloques 1 (acuario) y 2 (caballos) hechos el 2026-12-20, y 3 (ardillas y pavos) y 4 (mapa) el 2026-12-19. **Validado todo por David jugando el 2026-12-22**, también los repasos y retoques que más abajo ponen «falta que David los vea» (ver «Cómo quedó» al final).

Lo marcado como **[decisión mía]** no lo ha dicho David: es una propuesta de Claude para que la cambie si no le
gusta. Todo lo demás lo decidió David en la conversación del 2026-12-19.

## Por qué

- **La votación `2026-12`** (del 3 al 20 de diciembre) acaba empatada a falta de un día: **acuario con delfines
  35 %** (idea de Diego) y **montar a caballo 35 %** (idea de Bea); animales que se escapan 20 %, heladería 5 %.
  David decide que entran **las dos ganadoras** en la misma versión.
- **Los niños se pierden** en el zoo, y cuanto más crece, peor (los jugadores con IA ya se quejaban de cruzar la
  plaza a toques). Hace falta un **mapa** que se entienda sin leer.
- **Vida en el parque:** en los zoos de verdad hay ardillas y pavos reales sueltos. Dan vidilla, y David quiere que
  la cuidadora pueda dar de comer a los pavos.

## Objetivos

1. Un **acuario** que se compra (la compra más cara del juego), con delfines que se ven a través de un cristal
   gigante y con los que se juega (pescado, pelota y aro).
2. **Montar a caballo:** la cuidadora pasea por el zoo montada, y los visitantes montan dentro del establo.
3. **Ardillas** que cruzan el parque y suben a los árboles, y **pavos reales** que pasean y a los que se les echa
   grano.
4. Un **mapa** con iconos, sin texto, que enseña dónde está la cuidadora y la lleva a donde se toque.
5. Todo con sus estadísticas, sus textos en los 18 idiomas, sus pruebas y arte provisional hecho por Claude,
   que David sustituirá con dibujos de ChatGPT (prompts al final).

## No objetivos y antiobjetivos

- **No entran:** túnel del acuario, peces, tiburones u otras peceras (el edificio deja sitio para ellos más
  adelante); pista de saltos con el caballo; página del libro para ardillas y pavos; animales que se escapan y
  heladería (siguen en el tablón para otra votación).
- **Antiobjetivos** (aunque funcione, sería un fallo):
  - Que algo nuevo necesite leer: el mapa, la silla, el acuario cerrado y el pavo se tienen que entender con
    dibujos, la mano guía y sonidos.
  - Que montar estorbe: el niño nunca tiene que bajarse a mano para hacer algo. Si toca la tienda, una jaula o el
    acuario, todo funciona igual que andando.
  - Que el mapa tape el juego más de lo necesario o no se pueda cerrar con un toque y con el botón atrás.
  - Que ardillas o pavos frenen el juego en móviles modestos o se metan en recintos, edificios o el agua.
  - Que una partida guardada antigua no se pueda leer o pierda algo.
  - Texto en el mundo que haya que traducir (el letrero del acuario es un delfín, no la palabra «ACUARIO»).

## Lo que ya existe y se reutiliza

- **Recintos** (`data/pens.ts`): cada uno tiene su precio, sus residentes por orden de llegada y `visitors`
  (granja de contacto, como las ovejas, con como mucho 3 visitantes dentro, `core/petting.ts`).
- **Clínica** (`world/ClinicBuilding.ts`, `ClinicScene`): un edificio pintado por código, con candado y precio
  mientras no se compra, y aviso «se compra en la tienda» al pisar la puerta. Por dentro se anda como en la tienda
  (`core/shopWalk.ts`, `tienda.tmj` hecho por script).
- **Ir andando sola** a un sitio: el botón de la tienda y el de la clínica (huellas de Luna, `PawTrail`, A\*).
- **Dar de comer** (`FeedScene`): comidas abajo que se arrastran, reacciones, monedas y la mano que enseña a
  arrastrar.
- **Medallón** con el animal de frente (`world/Medallion.ts`): sirve para sacar el **icono** de cada animal.
- **El mapa** sale de `scripts/make-zoo-map.mjs` (`zoo.tmj`, 117×75 casillas): recintos, caminos, edificios,
  árboles y agua están en el propio mapa.
- **Ardillas** en los packs que ya usamos: `Biome Tileset Pack A`, `temperate_forest/sprites/fauna/$squirrel.png`
  (marrón) y `boreal_forest/.../$squirrel_red.png` (roja), con animación.

---

## 1. Acuario con delfines

### Compra y lugar

- Es un **recinto más** en los datos (`acuario` en `PEN_IDS`, al final), pero se dibuja como **edificio**.
  Cuesta **2000 🪙**, la compra más cara del juego, por detrás de los elefantes asiáticos (1600). Viene con
  **un delfín**, y se compran **3 más a 250 🪙** cada uno (4 en total). **[decisión mía: hasta 4]** Así el libro,
  los extras, `tiene-recinto` y el guardado funcionan como en cualquier recinto, sin código aparte. Lo que sí es
  distinto: los delfines no andan por el mundo, no hay cerca ni cartel, y no se les da de comer tocándolos en el
  mapa, sino desde el cristal.
  Hoy llega a los elefantes asiáticos 1 de cada 10 jugadores, así que el acuario es para quien lleva mucho tiempo
  jugando y también le da una meta nueva a quien ya lo tiene todo.
- **Edificio grande** en el zoo, en una zona nueva del mapa con camino propio desde el parque. Dónde exactamente lo
  decide quien construya, con `map:preview` para que David lo vea. **[decisión mía]**
- **Antes de comprarlo, el edificio ya se ve**, con la puerta cerrada, el candado y su precio, como la clínica. Al
  pisar la puerta sale el aviso de que se compra en la tienda.
- **Por fuera:** fachada moderna de cristal azul oscuro, inspirada en las fotos de David (el Acuario de Sevilla y la
  pirámide de cristal). Encima de la puerta, **un delfín grande dibujado** en lugar de la palabra.

### Por dentro

- Al entrar se ve el interior, igual que en la tienda: la cuidadora **anda dentro** (con un mapa hecho por script,
  como `tienda.tmj`). Es una **sala oscura y azul** con cristales grandes en las paredes, la luz moviéndose en el
  agua y algún visitante mirando a contraluz.
- En esta versión hay **un cristal** que lleva a la pecera de los delfines. El mapa interior deja sitio para más
  cristales (peces, tiburones) en el futuro. **[decisión mía: los demás cristales todavía no se ven]**
- **Al acercarse al cristal**, la vista cambia a una pantalla como la de dar de comer, pero **apaisada y con el
  cristal ocupando toda la pantalla**: agua, rocas, luz desde arriba, burbujas y los delfines comprados nadando,
  subiendo a la superficie y saltando de vez en cuando.

### Delante del cristal

Abajo están los juguetes para arrastrar, igual que las comidas:

| Juguete | Qué pasa al soltarlo en el agua | Monedas |
|---|---|---|
| **Pescado** | El delfín más cercano va, lo atrapa y salta de alegría. | Como al dar de comer: las del delfín (las decide quien construya, alrededor de las de los elefantes). **[decisión mía]** |
| **Pelota** | Un delfín la empuja con el morro y la lanza por el aire; la pelota cae y se puede volver a arrastrar. | No da monedas: es para jugar. **[decisión mía]** |
| **Aro** | El aro se queda flotando sobre el agua y un delfín salta a través de él. | No da monedas. **[decisión mía]** |

- Tocar el agua o un delfín lo hace acercarse al cristal. **[decisión mía]**
- Con el pescado pasa lo mismo que con la comida: si se suelta fuera del agua, vuelve a su sitio.
- Se sale con la X o con el botón atrás, y se vuelve al interior del acuario.

### Los delfines

- Cuatro con nombre propio y página en el libro, en un capítulo nuevo, «Acuario». Nombres: **Burbuja, Ola, Perla y
  Salpicón** **[decisión mía]**. Cada uno con algo propio además del color: una mancha, una aleta con muesca, un
  tono más claro o una cola distinta.
- Su página sigue el formato de siempre: dibujo, monedas sin palabras y texto corto en los 18 idiomas.

---

## 2. Montar a caballo

### La cuidadora monta

- Hace falta **tener el establo** (400 🪙, ya existe). Se monta en cualquier caballo comprado.
- **Hay dos formas de subirse**, y en las dos se ve a la cuidadora subirse al caballo:
  1. En la pantalla de dar de comer a un caballo, **junto a las comidas, sale una silla de montar**. Al tocarla
     se cierra la pantalla de la comida y la cuidadora se sube a **ese** caballo.
  2. **Apoyada en la valla del establo hay una silla de montar**. Al tocarla, la cuidadora va hasta ella y se sube
     al **caballo más cercano**. **[decisión mía: el más cercano]**
- **La primera vez** que se abre la pantalla de comida de un caballo, la mano guía señala la silla, como hace con
  la comida. **[decisión mía]**
- **Montada**, la cuidadora pasea por todo el zoo **más deprisa que andando** (en torno a 1,6 veces más, lo ajusta
  quien construya). El caballo sale del establo mientras tanto. Luna va trotando a su lado.
- **Unos 10 minutos de juego después** (sin contar el rato con el juego en segundo plano), el caballo **vuelve solo
  al establo**, ella se baja y el caballo se queda en su recinto.
- **Mientras monta, todo funciona igual.** Si toca la tienda, la clínica, el acuario o una jaula para dar de comer,
  el caballo la lleva hasta la puerta, ella **se baja, hace lo suyo y al salir vuelve a subir** sola. El tiempo
  sigue corriendo mientras tanto. **[decisión mía]**
- Para bajarse antes: mientras monta, en la pantalla hay un **botón con la silla de montar**. Al tocarlo, el caballo
  vuelve al establo como si se hubiera acabado el tiempo. **[decisión mía]**
- Si ya va montada y toca la silla en la pantalla de comida de **otro** caballo, cambia de caballo: el primero vuelve
  al establo y el tiempo empieza de nuevo. **[decisión mía]**
- Montar **no da monedas ni cuesta nada**: es un premio por tener el establo. **[decisión mía]**
- Si se cierra el juego montada, la próxima vez empieza andando y el caballo está en su establo (no se guarda).
  **[decisión mía]**

### Los visitantes montan dentro del establo

- El establo pasa a ser **de contacto**, como las ovejas: entran visitantes (3 como mucho a la vez).
- Un visitante entra, **se sube a un caballo** que esté libre, da unas vueltas despacio por dentro del recinto, le
  salen **caritas contentas**, se baja y sale.
- El caballo en el que va la cuidadora no está en el establo, así que nadie lo monta.

---

## 3. Ardillas y pavos reales

- **No se compran**: salen en cualquier partida, desde el principio. **[decisión mía]**
- **Ardillas:** de vez en cuando (aproximadamente una cada minuto, cerca de la cámara) una ardilla **cruza corriendo**
  entre dos árboles del parque o de los caminos, **trepa** al árbol y desaparece en la copa. Nunca entra en recintos,
  edificios ni agua. **Al tocarla**, se asusta, **corre al árbol más cercano** y desaparece. Marrón y, alguna vez, roja.
  **[decisión mía: frecuencia y colores]**
- **Pavos reales:** **dos** pasean despacio por los caminos y la plaza, entre los visitantes, y a veces abren la cola
  solos. **[decisión mía: dos, y la cola solos]**
- **Al tocar un pavo real**, la cuidadora va hasta él, le **echa unos granos** en el suelo, el pavo **picotea**, **abre
  la cola** con un sonido y suelta **1 🪙**. A cada pavo se le puede dar grano **una vez cada 2 minutos**: si se toca
  antes, solo abre la cola, sin monedas ni grano. **[decisión mía: así no se convierte en una fuente de monedas
  infinita]**
- Sin página en el libro. **[decisión mía]**
- Rendimiento: como mucho 1 ardilla y 2 pavos a la vez, y fuera de la cámara no se animan. **[decisión mía]**

---

## 4. Mapa del zoo

Se construye **el último**, cuando el acuario ya está en el zoo.

- **Botón con un mapa doblado** en la pantalla, junto a los de la tienda y la clínica, desde el principio.
  Parpadea hasta que se abre por primera vez. **[decisión mía]**
- Al abrirlo, se ve **el zoo entero en pequeño** ocupando casi toda la pantalla: hierba, caminos y agua en
  **colores planos**, sin el detalle del juego.
- **Solo iconos, ningún texto:**
  - **la cara del animal** en cada recinto (la del medallón, sin el marco), con el primero de sus residentes;
  - la **tienda**, la **clínica** (cruz) y el **acuario** (delfín) con su icono;
  - **la cuidadora**, con un brillo o un latido para que se vea dónde está (y el caballo debajo si va montada).
- **Lo que aún no se ha comprado** sale con su icono **en gris y con un candado**. **[decisión mía]**
- **Tocar un recinto o un edificio en el mapa:** se cierra el mapa y la cuidadora **va andando sola** hasta allí, como
  con el botón de la tienda (o montada, si va a caballo). Si está cerrado, llega a la puerta y sale el aviso de
  siempre.
- **Cerrar** con la X, tocando fuera del zoo o con el botón atrás: el niño sigue andando por su cuenta.
- **El dibujo sale del propio mapa** (`zoo.tmj`) al abrirlo. No se pinta a mano: cuando se añada un recinto, sale
  solo.
- **Pantalla baja apaisada:** el zoo se ajusta a lo que quepa sin cortar iconos; los iconos no se encogen por debajo
  de un tamaño que se pueda tocar con el dedo.

---

## Cosas que se guardan

Siguiendo la regla de lo publicado: cada campo nuevo tiene su valor por defecto y una prueba en `save.test.ts`
con un guardado de la 2.12.0.

- **Acuario y delfines:** como cualquier recinto (`counts.acuario`, 0 por defecto). Un guardado sin él se lee igual.
- **Ya se enseñó la silla** (la mano de la primera vez): `false` por defecto.
- **El mapa ya se abrió alguna vez** (para dejar de parpadear): `false` por defecto.
- **No se guarda:** ir montada, el tiempo del caballo, las ardillas, los pavos ni su espera de 2 minutos.

## Textos (18 idiomas)

Pocos, porque casi todo es dibujo:

- nombre del recinto «Acuario» (tienda y libro), aviso de acuario cerrado (como el de la clínica);
- capítulo «Acuario» del libro y las 4 páginas de los delfines;
- nada nuevo para el mapa, los caballos, las ardillas ni los pavos.

## Estadísticas (Matomo)

Con la forma de siempre (spec de analítica detallada y protocolo de `game/README.md`): acciones únicas en todo el
catálogo, el animal con su recinto delante (`acuario/burbuja`), sin textos ni nada que identifique a nadie.

**Acuario.** La compra y lo que se tiene salen solos al ser un recinto: `tienda | compra | acuario/burbuja` (y los
delfines extra con su nombre), `tiene | tiene-recinto | acuario`, `tiene-animal`, `cerca-cerrado`, `toca-cerrado` y
los de `progreso`. Hay que comprobar que `cerca-cerrado` y `toca-cerrado` salen con la puerta del edificio, porque no
es una cerca.

| Categoría | Acción | Nombre | Valor | Cuándo |
|---|---|---|---|---|
| `mapa` | `acuario-cerrado` | — | — | se pisa la puerta del acuario sin tenerlo |
| `acuario` | `acuario-entra` | — | delfines comprados | se entra en el acuario |
| `acuario` | `cristal-abre` | `delfines` | — | se abre la vista del cristal |
| `acuario` | `delfin-come` | `acuario/<delfín>` | monedas | un delfín atrapa el pescado |
| `acuario` | `delfin-juega` | `acuario/<delfín>/pelota` o `/aro` | — | un delfín juega con la pelota o salta el aro |
| `acuario` | `agua-toca` | `acuario/<delfín>` que se acerca (sin nombre si están todos ocupados) | — | se toca el agua de la pecera (revisión de David) |
| `acuario` | `cristal-fin` | `delfines` | segundos | se cierra la vista del cristal |

**Caballos** (categoría `caballos`):

| Acción | Nombre | Valor | Cuándo |
|---|---|---|---|
| `silla-pista` | `establo/<caballo>` | — | la mano enseña la silla la primera vez |
| `monta` | `establo/<caballo>/comida` o `/valla` | — | la cuidadora se sube (por dónde) |
| `desmonta` | `tiempo` o `boton` | minutos montada | el caballo vuelve al establo |

Los visitantes que montan no se cuentan: no lo hace el niño ni le pasa a él, es decorado.

**Parque** (categoría `parque`):

| Acción | Nombre | Valor | Cuándo |
|---|---|---|---|
| `ardilla-toca` | — | — | se toca una ardilla |
| `pavo-toca` | `grano` o `cola` | monedas | se toca un pavo real (con grano y moneda o solo la cola) |

Las ardillas y los pavos que aparecen solos no se cuentan, por la misma razón.

**Mapa del zoo** (categoría `plano`, para no confundirlo con `mapa`, que es el mundo):

| Acción | Nombre | Valor | Cuándo |
|---|---|---|---|
| `plano-abre` | — | — | se abre el mapa |
| `plano-va` | recinto, `tienda`, `clinica` o `acuario`, con `/cerrado` si no se tiene | — | se toca un sitio y la cuidadora va |
| `plano-cierra` | — | segundos | se cierra sin elegir sitio |

Además, en `tools/matomo/resumen.mjs`, un apartado por bloque: entran al acuario y juegan con cada juguete
(de quienes lo tienen); montan, por dónde y cuánto tiempo (de quienes tienen el establo); tocan ardillas y pavos;
abren el mapa y a dónde van. Los jugadores con IA, con las estadísticas apagadas como siempre.

## Arte

David eligió: **primero arte provisional de Claude, después los dibujos de David con ChatGPT**, que lo sustituyen
sin tocar el código (`override` en `art.config.json`, con el provisional de reserva).

| Pieza | Provisional (Claude) | Final |
|---|---|---|
| Edificio del acuario por fuera | pintado por código, como la clínica | prompt 1 |
| Interior del acuario | mapa por script con el pack *Interior* y cristales por código | se queda así |
| Fondo de la pecera (vista del cristal) | pintado por código | prompt 2 |
| Delfines (×4) | pixel art por programa | prompt 3 |
| Pescado, pelota, aro y grano | pixel art por programa | prompt 4 |
| Pavo real | pixel art por programa | prompt 5 |
| Ardillas | del pack (marrón y roja) | se quedan |
| Silla de montar (comida y valla) | pixel art por programa | prompt 6 |
| Cuidadora y visitantes montados | por capas: el caballo del pack y encima la mitad de arriba de la persona sentada | se quedan si quedan bien; si no, se piden aparte |
| Iconos del mapa | sacados de los sprites que ya hay | se quedan |

**Protocolo** (lo aprendido con los cerdos y Luna, `game/README.md` › Arte): ChatGPT no saca imágenes de 48×64
exactas. Las hace grandes, con bordes semitransparentes, a veces más pequeñas que los demás animales y con las filas
de lado cambiadas. Por eso los prompts piden **el dibujo ampliado**, cada píxel como un bloque cuadrado, sobre una
rejilla, y Claude lo reduce al tamaño exacto, quita la semitransparencia y corrige el orden de las filas antes de
usarlo. **Siempre se adjunta a ChatGPT una imagen de referencia** del estilo (de `zooesponji-private/art-work/plantillas/`),
y se pide **una imagen por conversación**.

### Prompts para ChatGPT

**Reglas que van en todos** (ya incluidas en cada prompt): pixel art del estilo de la referencia adjunta, vista
desde arriba en 3/4 como en los juegos RPG; contorno de 1 píxel gris muy oscuro `#414040`; colores planos, sin
degradados, sin antialiasing y sin píxeles semitransparentes; fondo transparente; sin sombra en el suelo, sin texto,
sin firma y sin marco.

**Prompt 1: edificio del acuario por fuera** (adjuntar `establo_juntos_para_ver.png` como referencia de estilo)

> Dibuja en pixel art el edificio de un acuario para un zoo de un videojuego infantil, visto desde arriba en 3/4
> como los edificios de los juegos RPG, con el mismo estilo que la imagen adjunta. El dibujo mide exactamente
> 160×128 píxeles lógicos (10×8 casillas de 16 px) y cada píxel lógico es un cuadrado de 6×6 píxeles en la
> imagen, que mide 960×768. Fachada moderna de cristal azul oscuro con una rejilla de marcos claros, paredes
> gris claro, una puerta de cristal grande abajo en el centro (2 casillas de ancho, tocando el borde de abajo) y
> encima de la puerta un delfín grande azul claro saltando, en lugar de letras. Ninguna palabra ni letra. Contorno
> de 1 píxel lógico de color #414040, colores planos (como mucho 10), sin degradados, sin antialiasing, sin
> píxeles semitransparentes y fondo transparente. Sin sombra en el suelo, sin árboles y sin personas.

**Prompt 2: la pecera vista desde el cristal** (sin referencia o con una captura de la pantalla de dar de comer)

> Dibuja en pixel art el fondo de una pecera gigante de delfines vista desde dentro de un acuario, para un
> videojuego infantil. 320×180 píxeles lógicos, y cada píxel lógico es un cuadrado de 4×4 en la imagen, que mide
> 1280×720. Agua azul de claro arriba a más oscuro abajo en 4 franjas de color planas (sin degradados suaves),
> rayos de luz claros que bajan desde la superficie, la superficie del agua arriba del todo, rocas y algas en el
> fondo, abajo a izquierda y derecha, y el centro despejado para que naden los delfines. Sin animales, sin
> personas, sin texto y sin marco. Colores planos (como mucho 12), sin antialiasing y sin píxeles semitransparentes.

**Prompt 3: un delfín** (repetir cuatro veces, una por conversación, cambiando el final)

> Hoja de sprites en pixel art de un delfín de lado para un videojuego infantil, con el estilo sencillo de la
> imagen adjunta. Rejilla de 4 columnas × 4 filas de fotogramas de 48×32 píxeles lógicos (192×128 en total). Cada
> píxel lógico es un cuadrado de 6×6 en la imagen, que mide 1152×768. El delfín mira siempre a la derecha y ocupa
> casi todo el fotograma (unos 44 px de largo). Fila 1: nadando (4 fotogramas, la cola sube y baja). Fila 2:
> saltando en arco (saliendo, arriba, bajando, entrando). Fila 3: abriendo la boca para atrapar un pez (2) y
> contento con la boca abierta (2). Fila 4: empujando con el morro hacia arriba (4). Contorno de 1 píxel lógico
> #414040, colores planos (como mucho 6), sin degradados, sin antialiasing, sin píxeles semitransparentes y fondo
> transparente. Sin agua, sin burbujas y sin texto.
>
> - Burbuja: gris azulado con la tripa blanca.
> - Ola: gris más oscuro, con la tripa blanca y una muesca pequeña en la aleta de arriba.
> - Perla: gris muy claro, casi blanco, con las mejillas rosadas.
> - Salpicón: gris azulado con manchitas más oscuras en el lomo y la cola más grande.

**Prompt 4: juguetes y grano** (adjuntar `piezas_para_ver.png`)

> Cuatro objetos en pixel art para un videojuego infantil, con el estilo de la imagen adjunta, en una fila de 4
> fotogramas de 16×16 píxeles lógicos (64×16 en total). Cada píxel lógico es un cuadrado de 12×12 en la imagen, que
> mide 768×192. De izquierda a derecha: un pez plateado entero, una pelota de playa de gajos rojo, amarillo y azul,
> un aro naranja y blanco de los de acuario, y un montoncito de granos de maíz amarillos. Cada objeto ocupa casi
> todo su fotograma. Contorno de 1 píxel lógico #414040, colores planos, sin degradados, sin antialiasing, sin
> píxeles semitransparentes y fondo transparente. Sin texto.

**Prompt 5: pavo real** (adjuntar `establo_juntos_para_ver.png`)

> Hoja de sprites en pixel art de un pavo real para un juego visto desde arriba en 3/4, con el estilo de los
> animales de la imagen adjunta. Rejilla de 3 columnas × 5 filas de fotogramas de 32×32 píxeles lógicos (96×160 en
> total). Cada píxel lógico es un cuadrado de 6×6 en la imagen, que mide 576×960. Filas 1 a 4: andando, de frente,
> mirando a la izquierda, mirando a la derecha y de espaldas; en cada fila 3 fotogramas de andar, con el del
> centro quieto y los otros dos con las patas en paso distinto. Con la cola cerrada, el pavo ocupa unos 20 px de
> alto y las patas tocan el borde de abajo del fotograma. Fila 5: de frente abriendo la cola en abanico (cerrada,
> a medias, abierta del todo); abierta, la cola ocupa casi todo el fotograma, con los ojos de las plumas en azul,
> verde y dorado. Cuerpo azul intenso. Contorno de 1 píxel lógico #414040, colores planos (como mucho 8), sin
> degradados, sin antialiasing, sin píxeles semitransparentes y fondo transparente. Sin sombra y sin texto.

**Prompt 6: silla de montar** (adjuntar `establo_juntos_para_ver.png`)

> Dos objetos en pixel art con el estilo de la imagen adjunta, en una fila de 2 fotogramas de 16×16 píxeles lógicos
> (32×16 en total). Cada píxel lógico es un cuadrado de 16×16 en la imagen, que mide 512×256. A la izquierda, una
> silla de montar marrón de cuero con el borde más claro y un estribo colgando, vista de lado. A la derecha, la
> misma silla apoyada sobre el travesaño de una valla de madera. Cada objeto ocupa casi todo su fotograma. Contorno
> de 1 píxel lógico #414040, colores planos, sin degradados, sin antialiasing, sin píxeles semitransparentes y fondo
> transparente. Sin texto.

**Prompt 7: la cuidadora montada a caballo** (añadido el 2026-12-19, tras la revisión de David; es el que más
falta hace). Adjuntar las dos referencias de `zooesponji-private/art-work/plantillas/`: `cuidadora_x8_para_ver.png`
(la cuidadora del juego) y `caballo_x8_para_ver.png` (el caballo del juego, con el mismo orden de filas).

> Hoja de sprites en pixel art de la chica de la primera imagen adjunta montada en el caballo de la segunda imagen,
> para un juego visto desde arriba en 3/4, con el mismo estilo exacto de las dos imágenes. Rejilla de 3 columnas × 4
> filas de fotogramas de 32×48 píxeles lógicos (96×192 en total). Cada píxel lógico es un cuadrado de 6×6 en la
> imagen, que mide 576×1152. En cada fotograma, el caballo es idéntico al de la segunda imagen (mismos colores, mismo
> tamaño, mismas patas en cada paso) y ocupa los 32 píxeles de abajo del fotograma, con los cascos tocando el borde
> de abajo; la chica va sentada encima, en los 16 píxeles de arriba y sobre el lomo. Filas, en el mismo orden que el
> caballo de la segunda imagen: 1, de frente; 2, mirando a la izquierda; 3, mirando a la derecha; 4, de espaldas.
> Columnas: los 3 pasos del caballo, como en la segunda imagen. La chica es igual que en la primera imagen (pelo
> castaño, camiseta blanca con pañuelo naranja y pantalón azul, la cabeza del mismo tamaño): sentada a horcajadas,
> con una pierna a cada lado del caballo colgando por el costado (de lado se ve una pierna con el pie a media
> altura de la barriga; de frente y de espaldas se ven las dos), la espalda recta y las manos delante sujetando las
> riendas. Sube y baja un píxel con el paso del caballo. Contorno de 1 píxel lógico #414040, colores planos, sin
> degradados, sin antialiasing, sin píxeles semitransparentes y fondo transparente. Sin sombra, sin silla de montar
> a la vista, sin texto y sin marco.

Con ella, Claude saca los otros tres caballos (Lucero, Tizón, Mancha) cambiando los colores del caballo, y la
cuidadora deja de ser la mitad de arriba del dibujo de andar puesta encima del caballo. Los visitantes siguen
montando como ahora (a David le gustó). Va en `zooesponji-private/art-work/terminados/cuidadora-montada.png`.

**Prompt 8: un visitante montado a caballo** (añadido el 2026-12-20; repetir 8 veces, una por conversación, una
por visitante). Adjuntar dos referencias de `zooesponji-private/art-work/plantillas/`: `visitante-N_x8_para_ver.png`
(el visitante, de 1 a 8, en el orden de `art.config.json` › `visitors`) y `caballo_x8_para_ver.png`. Es el prompt 7
cambiando a la persona: así el caballo sale idéntico y Claude saca solo el jinete para ponerlo en los 4 caballos.

> Hoja de sprites en pixel art de la persona de la primera imagen adjunta montada en el caballo de la segunda imagen,
> para un juego visto desde arriba en 3/4, con el mismo estilo exacto de las dos imágenes. Rejilla de 3 columnas × 4
> filas de fotogramas de 32×48 píxeles lógicos (96×192 en total). Cada píxel lógico es un cuadrado de 6×6 en la
> imagen, que mide 576×1152. En cada fotograma, el caballo es idéntico al de la segunda imagen, píxel a píxel (mismos
> colores, mismo tamaño, mismas patas en cada paso), y ocupa los 32 píxeles de abajo del fotograma, con los cascos
> tocando el borde de abajo; la persona va sentada encima, en los 16 píxeles de arriba y sobre el lomo. Filas, en el
> mismo orden que el caballo de la segunda imagen: 1, de frente; 2, mirando a la izquierda; 3, mirando a la derecha;
> 4, de espaldas. Columnas: los 3 pasos del caballo, como en la segunda imagen. La persona es igual que en la primera
> imagen (mismo pelo, misma ropa y colores, la cabeza del mismo tamaño; si en la imagen es pequeña, como un niño,
> sigue siendo pequeña): sentada a horcajadas, con una pierna a cada lado del caballo colgando por el costado (de
> lado se ve una pierna; de frente y de espaldas, las dos), la espalda recta y las manos delante sujetando las
> riendas. Sube y baja un píxel con el paso del caballo. Contorno de 1 píxel lógico #414040, colores planos, sin
> degradados, sin antialiasing, sin píxeles semitransparentes (salvo los que ya tenga el caballo) y fondo
> transparente. Sin sombra nueva, sin silla de montar a la vista, sin texto y sin marco.

Cada imagen va a `zooesponji-private/art-work/terminados/visitante-N-montado.png` (N = el número de la referencia).
Claude comprueba que el caballo es idéntico al del juego, separa el jinete y lo pone sobre Canela, Lucero, Tizón y
Mancha; los visitantes dejan de ser la mitad de arriba puesta encima del caballo.

**Prompts 9 a 13** (añadidos el 2026-12-20, tras la segunda prueba de David). Mismas reglas que los demás; una
imagen por conversación. Referencias en `zooesponji-private/art-work/plantillas/`.

**Prompt 9: icono del aviso de aprender a montar** (adjuntar `caballo_x8_para_ver.png` y `silla_x8_para_ver.png`)

> Dibuja en pixel art un icono para un videojuego infantil, con el mismo estilo exacto de las imágenes adjuntas:
> el caballo marrón de la primera imagen visto de lado, mirando a la derecha, entero (cabeza, cuerpo, las cuatro patas
> y la cola), con la silla de montar de la segunda imagen bien puesta sobre el lomo, en el centro de la espalda, con
> el estribo colgando por el costado. 32×32 píxeles lógicos; cada píxel lógico es un cuadrado de 16×16 en la imagen,
> que mide 512×512. El caballo ocupa casi todo el ancho y toca el borde de abajo con los cascos. Contorno de 1 píxel
> lógico #414040, colores planos, sin degradados, sin antialiasing, sin píxeles semitransparentes y fondo
> transparente. Sin personas, sin manos, sin sombra y sin texto.

**Prompt 10: icono del botón del mapa** (adjuntar `piezas_para_ver.png`)

> Dibuja en pixel art el icono de un mapa del tesoro para un botón de un videojuego infantil, con el estilo de la
> imagen adjunta: un mapa de papel color crema doblado en tres paneles en zigzag, un poco inclinado, con un camino
> de puntos rojos, una mancha verde de hierba, una mancha azul de agua y una chincheta roja de las de marcar sitio
> encima. 24×24 píxeles lógicos; cada píxel lógico es un cuadrado de 16×16 en la imagen, que mide 384×384. El mapa
> ocupa casi todo el dibujo. Contorno de 1 píxel lógico #414040, colores planos (como mucho 10), sin degradados, sin
> antialiasing, sin píxeles semitransparentes y fondo transparente. Sin letras, sin números, sin brújula con letras y
> sin marco.

**Prompt 11: pez, pelota y aro, nuevos** (adjuntar `carne_referencia_x8_para_ver.png` y
`juguetes_actuales_x8_para_ver.png`; esta última es lo que hay ahora, para no repetirlo)

> Tres objetos en pixel art para un videojuego infantil, con el estilo de la comida de la primera imagen adjunta
> (contorno oscuro, dos o tres tonos por color y un brillo blanco), y mejor dibujados que los de la segunda imagen,
> en una fila de 3 fotogramas de 16×16 píxeles lógicos (48×16 en total). Cada píxel lógico es un cuadrado de 16×16
> en la imagen, que mide 768×256. De izquierda a derecha: un pez entero visto de lado, plateado con el lomo azul,
> ojo grande, aletas y cola en abanico; una pelota de playa redonda de gajos rojo, amarillo, azul y blanco, con un
> brillo; un aro flotador de acuario redondo, gordito, con franjas naranja y blanca alternas y un brillo. Cada objeto
> ocupa casi todo su fotograma. Contorno de 1 píxel lógico #414040, colores planos, sin degradados, sin antialiasing,
> sin píxeles semitransparentes y fondo transparente. Sin texto. (El grano se queda como está.)

**Prompt 12: pantera negra** (adjuntar `pantera_actual_x8_para_ver.png`, la de ahora, y
`leopardo_original_x8_para_ver.png`, el felino del pack en que se basa)

> Hoja de sprites en pixel art de una pantera negra para un juego visto desde arriba en 3/4, con el estilo y el
> tamaño exactos de las imágenes adjuntas. Rejilla de 3 columnas × 4 filas de fotogramas de 24×24 píxeles lógicos
> (72×96 en total), en el mismo orden que la primera imagen: fila 1, de espaldas; fila 2, mirando a la izquierda;
> fila 3, mirando a la derecha; fila 4, de frente. En cada fila, 3 fotogramas de andar (el del centro, quieto).
> Cada píxel lógico es un cuadrado de 8×8 en la imagen, que mide 576×768. Mismo cuerpo, postura y tamaño que la
> primera imagen, pero con la cara bien hecha: de frente, la cabeza redonda con las orejas arriba, los ojos verdes
> en el centro de la cara (a media altura de la cabeza, no pegados a las orejas), separados, y debajo un hocico
> gris oscuro con la nariz; de lado, un ojo verde a media altura de la cabeza, delante de la oreja. Pelo negro con
> dos tonos de gris muy oscuro para dar volumen y unas rosetas apenas visibles. Contorno de 1 píxel lógico #414040,
> colores planos (como mucho 7), sin degradados, sin antialiasing, sin píxeles semitransparentes y fondo
> transparente. Sin sombra y sin texto.

**Prompt 13: silla de montar sobre un tronco** (adjuntar `silla_x8_para_ver.png` y `establo_juntos_para_ver.png`)

> Dibuja en pixel art, con el estilo de las imágenes adjuntas, un soporte de silla de montar de establo visto desde
> arriba en 3/4: un tronco de madera horizontal sobre dos patas de madera en forma de caballete y, encima, la silla
> de montar marrón de la primera imagen apoyada sobre el tronco, con el estribo colgando por un lado. 32×24 píxeles
> lógicos; cada píxel lógico es un cuadrado de 16×16 en la imagen, que mide 512×384. Las patas tocan el borde de
> abajo. Contorno de 1 píxel lógico #414040, colores planos, sin degradados, sin antialiasing, sin píxeles
> semitransparentes y fondo transparente. Sin sombra, sin hierba y sin texto.

Nombres al guardarlos en `zooesponji-private/art-work/terminados/`: `aviso-montar.png`, `icono-mapa.png`,
`juguetes.png` (sustituye al de ahora; el grano se conserva del anterior), `pantera.png` (sustituye; el original
queda en el historial del repo privado) y `silla-tronco.png`.

Al recibir cada imagen, Claude la revisa con el protocolo de `game/README.md` › Arte (tamaño, transparencia, filas,
patas tocando el borde, columna del medio distinta, cada delfín distinto) antes de engancharla.

## Pruebas

Cada cosa, en todos sus casos (unitarias y, si se ve o se toca, de juego con Playwright de una en una):

- **Acuario:** comprarlo con y sin monedas; edificio cerrado y aviso; entrar y andar dentro; abrir el cristal;
  pescado al agua y fuera del agua; pelota; aro; cerrar con la X y con atrás; comprar los 3 delfines extra y ver que
  aparecen; libro (capítulo y páginas, también bloqueadas); guardado de la 2.12.0 sin acuario; pantalla baja
  apaisada; los 18 idiomas en `textos-caben.spec.ts`.
- **Caballos:** silla en la pantalla de comida (solo en caballos), mano la primera vez y no la segunda; silla de la
  valla; montar sin establo (no hay silla); ir a la tienda, la clínica, el acuario y otra jaula montada y volver a
  subir; fin a los 10 minutos (con reloj falso); botón de bajarse; cerrar el juego montada; visitantes montando en
  el establo y nunca en el caballo que lleva la cuidadora.
- **Parque:** ardillas que no entran en recintos ni agua; tocar una ardilla; pavo con grano y moneda; pavo antes de
  2 minutos (solo cola); límite de animales a la vez.
- **Mapa:** abrir y cerrar (X, fuera y atrás); icono de la cuidadora en su sitio; recinto abierto y cerrado;
  tienda, clínica y acuario; ir montada; mapa con el zoo de inicio y con todo comprado; pantalla baja apaisada;
  parpadeo hasta la primera vez.
- **Estadísticas:** una prueba por acción en `analyticsEvents.test.ts`; la spec en la lista de `eventCatalog.test.ts`.
- **Jugadores con IA:** un escenario nuevo con todo comprado para probar acuario, caballo y mapa.
- Cada fallo que aparezca: primero una prueba que lo reproduzca y falle.

## Orden de construcción

Un plan por bloque, en este orden, en la rama de novedades. Cada bloque se cierra con las pruebas en verde, la
validación de David jugando o con capturas, y la documentación al día:

1. **Acuario** (cambia el mapa del zoo: foto al histórico del mapa).
2. **Caballos.**
3. **Ardillas y pavos reales.**
4. **Mapa del zoo** (al final, con el zoo ya completo).
5. **Versión 2.13.0**, versionCode **17**: versión en los sitios de la tabla, notas de versión revisadas por David y
   después traducidas, AAB comprobado, ficha y web si toca.

Fuera de los bloques: al cerrar la votación `2026-12` (el 20 de diciembre), acuario y caballos pasan al muro como
«elegidas» (`comunidad.json`, lo sube David), y como «hechas» al publicar la 2.13.0. **Hecho el 2026-12-23**, con dos
ideas más en el muro: mapa del zoo (Jose) y pavo real y ardillas (Daniela y Adrián). Ese día se encendió también el aviso
grande para actualizar.

## Lo que queda para quien construya

- Dónde va el acuario en el mapa, y su camino (con `map:preview` para David).
- Monedas por delfín y velocidad del caballo exactas.
- Cómo se ve la cuidadora al subirse (salto corto, fundido…), mientras dure menos de un segundo.
- Frecuencia exacta de las ardillas y por dónde pasean los pavos.
- Si los iconos de los visitantes montados por capas no quedan bien, avisar a David para pedir el arte aparte.

---

## Cómo quedó: acuario (bloque 1, 2026-12-20)

Hecho en la rama `feat/plaza-recintos-recorrido` con el plan `docs/superpowers/plans/2026-12-19-acuario.md`.
**Falta la validación de David** jugando o con las capturas (en `Documentos\zooesponji-capturas\acuario\`, fuera
del repo): no se da por cerrado hasta su visto bueno.

**Dónde está.** Edificio de 10×8 casillas en el césped de abajo a la izquierda, entre la avenida del polo y el atajo
de abajo (casillas 10–19 × 49–56), con la puerta de 2 abajo en el centro y un camino propio que baja recto al atajo.
Se eligió ahí porque era la única zona grande vacía del zoo, queda a la vista desde el atajo que lleva a la entrada
y no obliga a mover ningún recinto ni camino. Solo se movieron dos árboles de adorno, que caían dentro del edificio
y encima de su camino, y las farolas automáticas ya no se ponen delante de su fachada. David no llegó a ver el
`map:preview` antes de seguir (estaba durmiendo): la imagen está en las capturas por si quiere otro sitio.

**Datos.** `acuario` es el recinto 13 (`PEN_IDS`, al final), 2000 🪙, con Burbuja, Ola, Perla y Salpicón (especie
`delfin`, 12 🪙 por pescado, extras a 250). `isBuildingPen` dice qué recintos son edificios (sin cerca);
`isTankSpecies`/`WALKING_ANIMAL_IDS` sacan a los delfines de las hojas de andar: el manifiesto de arte no exige su
hoja y su retrato en la tienda y el libro sale de su hoja de la pecera (o 🐬). Los delfines nunca se ponen malitos ni
hay barro en el acuario. El libro tiene un capítulo «Acuario» y pasa de 56 a 60 páginas.

**Consecuencias de ser un recinto más** (sin código aparte): el premio del anuncio con todo abierto pasa de 160 a
200 (la décima parte del recinto más caro) y `zoo-completo` pide también los 4 delfines.

**En el mundo.** `world/AquariumBuilding.ts` lo pinta por código (cristal azul oscuro con rejilla, paredes gris
claro, puerta de cristal) con el delfín saltando encima: el de la hoja del delfín si hay arte, o uno a píxeles si no.
Candado con el precio hasta comprarlo. Al pisar la puerta sin tenerlo, aviso «se compra en la tienda»
(`toast.needAquarium`). `WorldScene` tiene `openAquarium`, `walkToAquarium` y `aquariumDoorTile` para el mapa del
bloque 4.

**Por dentro** (`AquariumScene`, `acuario.tmj` con `npm run make:aquarium-map`): sala oscura y azul (el interior de
la tienda con `room: 'aquarium'`), el cristal grande pintado por código con luz moviéndose, burbujas y siluetas de
delfines, dos bancos y tres visitantes a contraluz. Se anda como en la clínica; al llegar al cristal (o al tocarlo)
se abre la pecera. Tras cerrarla no se vuelve a abrir hasta que la cuidadora se aparta del cristal.

**La pecera** (`TankScene`, lógica pura en `core/tank.ts`): apaisada a todo lo ancho, con la bandeja abajo.
Pescado: el delfín libre más cercano va, lo atrapa y da sus monedas por `session.feed` (sale también el `comer |
come` de siempre). Pelota: la lanza por el aire y vuelve a la bandeja. Aro: flota en la superficie y un delfín salta
por él. Fuera del agua, o con otro igual en el agua, el juguete vuelve a su sitio. Tocar el agua acerca un delfín.
Sin juguetes, a veces salta uno solo (nunca dos a la vez). Atrás o la X cierran la pecera; otra vez, el acuario.

**Estadísticas.** Las seis de la tabla, en `analyticsEvents.ts` con su prueba y `acuario` en `eventCatalog.ts`. La
compra, `tiene-recinto acuario` y `tiene-animal acuario/…` salen solos. **`cerca-cerrado` y `toca-cerrado` no
salen para el acuario** (no tiene cerca ni animales en el mapa): lo cubre `mapa | acuario-cerrado`. En
`tools/matomo/resumen.mjs`, apartado «Acuario». Escenario `todo` de los jugadores con IA (todo comprado, sin
estadísticas).

**Arte.** Provisional: la fachada y el fondo de la pecera, por código (como dice la tabla de arte); los 4 delfines y
los juguetes, pixel art por programa en `game/art/acuario/` (`npm run make:aquarium-art`). Los dibujos de David van
en `zooesponji-private/art-work/terminados/` con los nombres de los prompts (`acuario-fuera.png` 160×128,
`pecera-delfines.png` 320×180, `delfin-<nombre>.png` 192×128, `juguetes.png` 64×16), **ya reducidos a su tamaño
exacto**; `npm run art:import` los usa en vez del provisional (si no miden lo que toca, avisa y sigue con el
provisional). Sección `acuario` de `art.config.json`.

**Índice del libro.** Con el capítulo «Acuario» son 6 capítulos con animales y, en pantalla baja (568×320), la letra
del índice bajaba de 16 px: el medidor de textos lo cazó. Desde ahora, con más de 5 capítulos el índice va en dos
columnas (17 px los nombres y 13 px las cuentas en pantalla baja).

**Tienda.** El acuario trae el primer precio de 4 cifras, y el medidor encontró dos roces con el artículo de al
lado en pantalla baja: el «You have 5 of 5» de un agotado (ahora va siempre debajo de la fila de precios) y el sello
«РАСПРОДАНО» inclinado (ahora un poco más arriba y más ancho). El «UITVERKOCHT» neerlandés salía como «fuera del
recuadro» por un falso aviso: el texto gira con el sello, pero el medidor lo comparaba con el hueco sin girar; ahora
`addPillButton` apunta el hueco girado (opción `tilt`).

**Medidor de textos:** 53 de 55 en verde en la tanda completa del 2026-12-20 (2,7 h) y los 2 que faltaban
(neerlandés, baja y alargada) en verde tras el arreglo del falso aviso, que no cambia nada de lo que se dibuja.

**Fuera del bloque** (visto al medir el aviso del acuario): los carteles de zona del mundo usan letra de 7 px (14 en
pantalla baja, por debajo del mínimo de 16) y ninguna pantalla del medidor los mide. Queda apuntado para revisarlo
aparte; el paso del aviso del acuario centra la cámara en su puerta.

**Pruebas.** Unitarias: `acuario.test.ts`, `aquariummap.test.ts`, `tank.test.ts`, filas nuevas en
`analyticsEvents.test.ts`, `artConfig.test.ts`, `updatePolicy.test.ts` e `iaEscenarios.test.ts`. De juego:
`acuario.spec.ts` (cerrado, comprar, entrar, cristal, pescado dentro y fuera, pelota, aro, X y atrás, los 4
delfines, libro, partida de la 2.12.0 y pantalla baja) y el acuario en `textos-caben.spec.ts` (tienda con el
acuario, aviso de cerrado, interior y pecera, en los 18 idiomas).

**Pendiente** (se paró el 2026-12-20 a petición de David):
- **Validación de David** jugando o con las capturas.
- **Sellos AGOTADO de la tienda:** el último arreglo (la caja girada que se apunta al medidor) solo se probó en
  neerlandés; no se repitió la tanda completa de `textos-caben.spec.ts` (2,7 h). Conviene relanzarla cuando se toque
  la tienda. Tampoco se ha mirado a ojo el sello más alto y ancho en todos los idiomas.
- **Tanda completa de pruebas de juego** (sin los textos): se cortó en la 164 de 180 con 2 fallos, sin relanzar a
  solas: `actualizacion.spec.ts:194` (568×320, el bloqueo no salió en 15 s) y `lecciones.spec.ts:87` (la limpieza
  del elefante asiático no se abrió en 60 s). Ninguno toca el acuario, pero hay que lanzarlos solos para saber si
  son lentitud del equipo o un fallo de verdad. Faltaron las 16 últimas (`valoracion` y `zoo-grande`).
- **Foto del zoo entero** al histórico del mapa: hecha en el bloque 4 (`mapa-historico/2026-12-19-v2.12.0.png` del repo privado, con el acuario).
- **Carteles de zona** del mundo con letra de 7 px (14 en pantalla baja): fuera del bloque.


## Cómo quedó: caballos (bloque 2, 2026-12-20)

Hecho en la rama `feat/plaza-recintos-recorrido` con el plan `docs/superpowers/plans/2026-12-19-caballos.md`.
**Falta la validación de David** jugando o con las capturas (en `Documentos\zooesponji-capturas\caballos\`, fuera
del repo): no se da por cerrado hasta su visto bueno.

**Lógica** (`core/riding.ts`, sin dibujo): 10 minutos de juego (`RIDE_MS`), 1,6 × la velocidad andando
(`RIDE_SPEED`), el caballo más cercano y si toca la mano de la silla. El reloj corre con el bucle del juego (también
con la tienda, la clínica, el acuario o la comida abiertos) y cada fotograma suma como mucho 1 s, así que el segundo
plano no cuenta. Al acabarse con un sitio abierto, la vuelta empieza al salir.

**La cuidadora montada** (`world/Mount.ts`): por capas, el caballo del pack y encima la mitad de arriba de la
cuidadora (recortada). Mientras monta, el mundo mueve el `Mount` en lugar de la cuidadora a pie, así que caminos,
puertas, cámara y Luna funcionan igual; Luna trota más deprisa para no quedarse atrás. El caballo montado sale del
establo (`Pens.lend`) y al acabar vuelve a entrar por la puerta (`giveBack`). Al subirse, el caballo llega hasta ella
y se sube de un salto de 0,3 s.

**Las dos sillas** (`ui/saddle.ts`, píxeles en `src/art/saddlePixels.ts`): en la pantalla de comida de un caballo,
en un hueco más al final de la bandeja; la primera vez la señala la mano (`horses.saddleHinted` en el guardado, `false`
en partidas de antes). Tocarla cierra la comida y la sube a ese caballo. En la valla, al lado de la puerta del establo
(solo con el establo comprado): tocarla la lleva a la puerta y se sube al caballo más cercano a la silla. El botón de
la silla para bajarse sale a la derecha del de la tienda solo mientras monta (debajo del de la clínica, en pantalla
baja, pisaba el engranaje). **[decisión mía]**

**Montada, todo igual:** al entrar en la tienda, la clínica, el acuario, la comida o la limpieza se baja (el caballo
la espera al lado) y al salir vuelve a subir de un salto. El reloj sigue corriendo.

**Visitantes:** el establo es granja de contacto (`visitors: true`). Ya no hay una sola granja: `VisitorCrowd` reparte
entre las ovejas y el establo. Un visitante parado junto a un caballo libre se sube, da una vuelta despacio por dentro
(8 s, por 3 puntos) con caritas 😄 😊 🤩 y se baja. Quien se baja no vuelve a montar en 20 s y el caballo descansa 5 s
(sin eso, se volvía a subir al instante). Nunca montan el caballo que lleva la cuidadora (no está en el establo).

**[decisión mía]**, además de las de arriba de la spec:
- De vuelta al establo, el caballo va al galope (2 × andando) y no atiende al joystick, los toques ni los botones de la
  tienda o la clínica: es un momento.
- Al cambiar de caballo ya montada sale `caballos | desmonta | cambio` (la tabla solo nombraba `tiempo` y `boton`).
- Con un caballo malito no sale la silla en su comida: primero, a la clínica.
- Al subirse desde la silla de la comida, al volver al zoo no salen anuncios ni avisos en esa vuelta.
- Mientras el caballo llega y ella se sube (menos de un segundo), los toques no la mueven.
- La cuidadora no puede elegir un caballo que lleva a un visitante (no está suelto en el establo), así que nunca hace
  falta bajar a nadie.

**Estadísticas** (categoría `caballos`): `silla-pista`, `monta` (`establo/<caballo>/comida` o `/valla`) y `desmonta`
(`tiempo`, `boton` o `cambio`, con los minutos montada de valor), con su prueba en `analyticsEvents.test.ts` y apartado
«Montar a caballo» en `tools/matomo/resumen.mjs`. Los visitantes que montan no se cuentan.

**Arte.** Sin textos nuevos. La silla provisional (32×16: sola y en la valla) se pinta desde código aunque no haya
arte cargado; `npm run make:horse-art` saca `game/art/caballos/silla.png` para `art:import`. El dibujo de David
(prompt 6) va en `zooesponji-private/art-work/terminados/silla.png`, ya reducido a 32×16. Si la cuidadora o los
visitantes por capas no le gustan, hay que pedir esos dibujos aparte.

**Pruebas.** Unitarias: `riding.test.ts`, la silla en `save.test.ts`, el botón en `hud.test.ts`, la silla en
`artConfig.test.ts`, Luna más rápida en `petFollow.test.ts` y las tres estadísticas en `analyticsEvents.test.ts`. De
juego, `caballos.spec.ts` (10): montar, velocidad y vuelta a los 10 minutos con reloj falso; silla en la comida solo
en caballos, mano la primera vez y no la segunda; silla de la valla (y sin establo no hay); botón de bajarse y cambio
de caballo; entrar montada en la tienda, la clínica y el acuario; dar de comer a otro animal montada; el reloj con la
tienda abierta; cerrar el juego montada; visitantes montando y nunca en el caballo de la cuidadora. Además
`zoo-grande.spec.ts` (las ovejas siguen igual) en verde.

**Pendiente:**
- **Validación de David** con las capturas: cómo se ve la cuidadora montada en los 4 caballos y de cada lado, las
  sillas, la mano y los visitantes.
- Ver a ojo en pantalla baja apaisada (568×320) el botón de la silla junto al de la tienda (hay captura).
- La tanda entera de pruebas de juego y `textos-caben`, al final de la versión (no hay textos nuevos).
- Foto del zoo entero al histórico: hecha (`mapa-historico/2026-12-19-v2.12.0.png`; el juego aún lleva el número
  2.12.0). El mapa del zoo es una pantalla: el mundo no cambia en este bloque.

## Cómo quedó: ardillas y pavos (bloque 3, 2026-12-19)

Hecho en la rama `feat/plaza-recintos-recorrido` con el plan `docs/superpowers/plans/2026-12-19-parque.md`.
**Falta la validación de David** con las capturas (en `Documentos\zooesponji-capturas\parque\`, fuera del repo): no
se da por cerrado hasta su visto bueno.

**Lógica** (`core/park.ts`, sin dibujo): las ardillas usan los árboles del parque (props `tree` y `cherry-tree` que no
caen en un recinto, edificio, tablón o agua: hay de sobra) y corren por una rejilla «de parque», todo el mapa menos
recintos, edificios, tablón y agua. Una prueba con el `zoo.tmj` real recorre todas las carreras posibles y comprueba
que ninguna pisa nada de eso. Una ardilla cada 45–75 s (1 por minuto de media), de un árbol a la vista a otro a 3–12
casillas, a 90 px/s. Pavos: 2, a 18 px/s (más despacio que los visitantes), por los caminos y la plaza, como mucho a 8
casillas de donde están. Grano una vez cada 2 minutos por pavo (`peacockTap`).

**En el mundo** (`world/ParkLife.ts`): la ardilla corre, al llegar se pone de espaldas delante del tronco, sube 14 px y
se desvanece en la copa (0,4 s). Tocada, huye al árbol más cercano (1,5 × más deprisa) y trepa. El pavo tocado se
queda quieto esperando; la cuidadora va andando (o montada) y al llegar le echa grano a un lado de las patas, el pavo
mira hacia ella y picotea (1,2 s), abre la cola en abanico con su sonido y suelta 1 🪙 (sube flotando). Tocado antes de
los 2 minutos, solo abre la cola, con el sonido, sin grano ni moneda. Lleva su propio reloj (las pruebas lo adelantan).
Fuera de la cámara (con 32 px de margen) no se dibujan ni se animan.

**[decisión mía]**, además de las de arriba de la spec:
- Las ardillas solo salen si hay un árbol a la vista. Desde la entrada no se ve ninguno: salen en cuanto se sube por
  la avenida.
- Gris (la del bosque templado del pack, que es gris parduzca) y roja una de cada cuatro. La spec decía «marrón»: el
  pack no tiene ardilla marrón.
- Tocar una ardilla o un pavo no mueve a la cuidadora, salvo para echar el grano. Antes de los 2 minutos ella no va.
- Si la cuidadora no llega al pavo en 15 s, o se toca otra cosa, o se usa el joystick, el pavo sigue a lo suyo.
- Los pavos abren la cola solos cada 20–40 s si están parados; solos, solo suenan si se ven.
- Al tocar, primero cuentan la silla de la valla y los animales de los recintos; después la ardilla y el pavo.
- `pavo-toca | grano` se cuenta cuando cae la moneda (si se cancela la ida, no se cuenta); `cola`, al tocar.
- La ardilla se crea al salir y se borra al subir (una por minuto: no pesa); los pavos son siempre los mismos.

**Estadísticas** (categoría `parque`): `ardilla-toca` y `pavo-toca` (`grano` o `cola`, con las monedas de valor), con
su prueba en `analyticsEvents.test.ts` y apartado «Ardillas y pavos reales» en `tools/matomo/resumen.mjs`. Lo que
hacen solas no se cuenta. Sin textos nuevos ni nada guardado.

**Arte y sonido.** Las ardillas, hojas enteras del pack (`Biome Tileset Pack A`, sección `parque` de
`art.config.json` con `zip` y `file`) que `art:import` deja en `public/art/` (ignorado por git): nada del pack en el
repo. El pavo provisional (96×160, 3×5 de 32×32 como el prompt 5: 4 filas de andar y la de la cola) lo dibuja
`npm run make:park-art` en `game/art/parque/pavo.png`; el dibujo de David va en
`zooesponji-private/art-work/terminados/pavo-real.png`, ya reducido a 96×160. El grano es el del acuario
(`juguetes.png`, fotograma 3). Sin arte: 🐿️ 🦚 🌽. El sonido de la cola, `public/audio/pavo.wav`, sintetizado con
`npm run make:pavo` (plumas y tres notas, obra propia, CC0).

**Pruebas.** Unitarias: `park.test.ts` (tiempos, grano o cola, árbol más cercano, árboles del parque y todas las
carreras del mapa real sin pisar recintos, edificios ni agua), filas nuevas en `analyticsEvents.test.ts`,
`artConfig.test.ts`, `manifest.test.ts` y `audio.test.ts`. De juego, `parque.spec.ts` (5): sale una ardilla (no desde
la entrada), corre, trepa y desaparece, nunca dos a la vez y siempre dos pavos; tocar la ardilla; pavo con grano,
sonido y moneda, otra vez enseguida solo cola y a los 2 minutos otra moneda; montada a caballo; pantalla baja
apaisada (568×320). La primera se colgó una vez esperando a que cargara el título (servidor frío) y pasó sola.

**Pendiente:**
- **Validación de David** con las capturas: ardillas corriendo y trepando, pavos (tamaño al lado de la cuidadora),
  grano y cola abierta. El grano tapado por la cuidadora se vio en las capturas y se movió a un lado (sin prueba
  automática: es de dibujo).
- La ardilla roja no sale en las capturas si no toca en el sorteo (una de cada cuatro).
- La tanda entera de pruebas de juego y `textos-caben`, al final de la versión (no hay textos nuevos).

## Cómo quedó: mapa del zoo (bloque 4, 2026-12-19)

Hecho en la rama `feat/plaza-recintos-recorrido` con el plan `docs/superpowers/plans/2026-12-19-mapa.md`.
**Falta la validación de David** con las capturas (en `Documentos\zooesponji-capturas\mapa\`, fuera del repo): no
se da por cerrado hasta su visto bueno.

**Lógica** (`core/zooPlan.ts`, sin dibujo): el color de cada casilla sale del propio `zoo.tmj` al abrirlo (edificio >
agua > recinto > camino > hierba), y los sitios son los recintos de `PEN_IDS` (el acuario con su edificio), la tienda
y la clínica: un recinto nuevo en el mapa sale solo. El zoo entero cabe centrado dejando 12 px de aire y una franja de
56 px a la derecha para la X. Los iconos miden lo que dé el mapa (8 casillas) pero **nunca menos de 36 px** ni más
de 64; si dos se pisarían (en pantalla baja, la clínica y las cabras), se apartan lo justo. Una prueba con el mapa
real lo comprueba en 568×320, 800×360 y 1280×800.

**En pantalla** (`scenes/PlanScene.ts`, iconos en `ui/planIcons.ts`): velo oscuro, el zoo a una casilla por píxel
ampliado (hierba, caminos, agua, recintos con su valla marrón, edificios) con los árboles como puntos y un marco. Cada
recinto lleva **la cara del animal del cartel de su entrada**, la misma que sale del medallón pero sin el medallón,
con un contorno oscuro; la tienda y la clínica, su tiendita y su cruz de los botones; el acuario, el delfín de su
letrero. Lo que no se tiene, en gris y con un candado pequeño. La cuidadora sale de frente, botando un poco, con un
aro amarillo que late; montada, encima de su caballo puesto de lado (de frente casi no se veía en las capturas). Sin
arte cargado, emojis. El mapa va por encima del contador de monedas.

**El viaje** (`WorldScene.walkToPlace`): tocar un sitio cierra el mapa y la cuidadora va andando (o montada: el mapa
no la baja del caballo) por el camino de siempre: a la puerta de la tienda (aunque no se haya entrado nunca: sin
huellas), a la de la clínica y a la del acuario (con `walkToAquarium` del bloque 1), o a la casilla de delante de la
puerta de un recinto. Cerrado, al llegar sale el aviso de siempre («se compra en la tienda»; el del acuario y el de
la clínica, los suyos). Al volver del mapa no salen anuncios ni avisos en esa vuelta.

**Cerrar:** la X, tocar fuera del zoo (en el velo) o el botón atrás. Tocar dentro del zoo donde no hay icono no hace
nada.

**[decisión mía]**, además de las de arriba de la spec:
- El botón (mapa doblado de 14×11 a píxeles, en un bocadillo como el de la tienda) va **a la derecha del de la
  tienda**; el de bajarse del caballo pasa a su derecha. Late (crece y encoge) hasta que se abre por primera vez
  (`plan.opened` en el guardado, `false` en partidas de antes). No sale mientras el tutorial enseña a jugar.
- Los iconos de los animales, sin medallón y con contorno oscuro (la spec decía «sin el marco»).
- La X en una franja a la derecha, no arriba: en pantalla baja, arriba se comía alto del mapa.
- Un recinto (abierto o cerrado) lleva a la casilla de delante de su puerta, no dentro.
- Los colores planos: hierba `#8cc56a`, camino `#e8d6a0`, agua `#5fa8e0`, recinto `#b7dc8f`, edificio `#c9a27a`.

**Estadísticas** (categoría `plano`): `plano-abre`, `plano-va` (el sitio, con `/cerrado` si no se tiene) y
`plano-cierra` (segundos abierto), con su prueba en `analyticsEvents.test.ts` y apartado «Mapa del zoo» en
`tools/matomo/resumen.mjs`. Sin textos nuevos.

**Pruebas.** Unitarias: `zooPlan.test.ts` (colores, sitios de inicio y con todo comprado, cabe en tres medidas sin
pisarse, nombres), `plan` en `save.test.ts`, el botón en `hud.test.ts` y las tres estadísticas en
`analyticsEvents.test.ts`. De juego, `mapa.spec.ts` (7, en verde a la primera): abrir y cerrar con la X (late hasta la
primera vez, también tras volver a entrar), cerrar fuera y con atrás (y dentro sin icono no cierra), icono de la
cuidadora en su sitio, recinto abierto y cerrado con aviso, tienda, clínica y acuario cerrados y comprados (el
acuario se abre al llegar), montada a caballo, y pantalla baja apaisada con todo comprado. Además `caballos.spec.ts`
(el botón de bajarse se movió).

**Pendiente:**
- **Validación de David** con las capturas: el botón, el mapa de inicio y con todo comprado y montada, en grande,
  alargada y baja.
- La tanda entera de pruebas de juego y `textos-caben`, al final de la versión (no hay textos nuevos).

## Revisión de David (2026-12-19, jugando con su hijo)

Lo que David vio al probar los cuatro bloques. Lo que dice él va tal cual; lo que no dijo y se propone va marcado
**[propuesta]**. Plan de arreglos: `docs/superpowers/plans/2026-12-19-revision-2-13.md`. David irá añadiendo más.

**Lo que gustó:** los saltos de los delfines, cómo nadan y suben a la superficie, la comida y los juegos; que a
veces naden casi a la par («muy chulo»). Montar a caballo «es lo que quería». Cómo se suben y bajan los visitantes.
El mapa «funciona como quería». Pavos y ardillas «muy graciosas».

**Acuario por dentro (la sala):**
- Las figuras oscuras parecen manchas: poner de 1 a 3 visitantes de verdad, al azar y rotando, que miren el
  cristal y reaccionen (saltan, emoticonos) cuando los delfines saltan.
- La sala tiene que usar la decoración de los packs comprados, como la tienda (`ShopInterior`), no formas
  dibujadas por código. Seguir siendo un sitio oscuro y azul como las fotos de referencia: rocas, coral, arena clara
  al fondo de la pecera y gente a contraluz.
- En el cristal de la sala los delfines parecen caballitos de mar: pintarlos de lado, con el mismo dibujo de la
  pecera en pequeño. Que salgan tantos como se tienen (ya es así, mantenerlo).
- La decoración de dentro de la pecera, menos simple: rocas, coral de colores y arena, como en las fotos.

**Pecera (dar de comer y jugar):**
- A veces un delfín va justo detrás de otro y no se ve, o parece una sombra. Que nadar a la par siga pasando, pero
  sin taparse: que entre los dos quede siempre algo de alto.
- El delfín más oscuro parece una orca: pasar a gris azulado de delfín mular, con la tripa clara.
- Pez, pelota y aro: el dibujo no está a la altura del resto; rehacerlos.
- **Fallo:** si el pez se suelta justo encima de un delfín, desaparece y ya no se puede dar más pescado. Soltándolo
  delante o en otro sitio va bien.

**Montar a caballo:**
- Al hijo de David le costó saber cómo bajarse. **Tutorial de montar** sin texto (o casi), como los anteriores:
  cómo subirse con la silla y cómo bajarse con el botón. Mismas reglas que las lecciones de limpieza y clínica: no
  sale justo después de otro aviso. A quien ya no tenga tutoriales pendientes le sale al empezar a jugar.
- El dibujo de la cuidadora montada «es horrible»: hay que rehacerlo y probarlo.

**Estadísticas:** revisar que todo lo nuevo que el niño puede tocar o le puede pasar lleva su evento.

**Mapa:** al tocar en cualquier parte del recinto en el mapa tiene que ir allí, no solo tocando justo el icono.

**Pavo real:** con la cola abierta parece una sombrilla cerrada; hay que abrirla en abanico (es de los dibujos para
ChatGPT). Meter **un pavo más** (3).

**Ardillas:** meter algunas más.

### Qué se hizo: fase A, lógica (2026-12-19)

Con el plan `docs/superpowers/plans/2026-12-19-revision-2-13.md`, tareas 1 a 6. **Falta la validación de David**
jugando o con las capturas (`Documentos\zooesponji-capturas\revision\`). El dibujo (fase B) va aparte.

- **El pez encima de un delfín.** La lógica de la pecera estaba bien: el fallo era de la pantalla. Soltado justo
  encima, el delfín se lo comía antes de que se llegara a pintar en el agua, y el pez de la bandeja solo volvía si se
  había pintado. Ahora la pantalla apunta lo que sale de la bandeja y lo devuelve en cuanto deja de estar en el agua
  (`toysBackToTray` en `core/tank.ts`). Lo mismo con la pelota y el aro.
- **Los delfines no se tapan.** Entre dos que se cruzan (a menos de 0,8 de su ancho) queda siempre al menos 0,6 de
  su alto. Se apartan poco a poco cuando se acercan (como mucho 110 px/s, sin tirones) y, si aun así se pisan, lo
  justo. El que va a caer de un salto aparta antes a los del sitio donde cae: sin eso, el de abajo daba un tirón.
  Nadar a la par sigue pasando. **[decisión mía]** las cifras (0,6 del alto y 0,8 del ancho, las de la propuesta) y
  que el que empuja la pelota no se aparte (los demás se apartan de él).
- **El mapa, el recinto entero.** Tocar en cualquier parte de un recinto o edificio del mapa lleva allí, como su
  icono (el icono queda encima). El césped y los caminos siguen sin hacer nada.
- **Más ardillas y un pavo más.** 3 pavos reales; hasta 3 ardillas a la vez, una nueva cada 20–40 s (antes, una
  sola cada 45–75 s).
- **Tutorial de montar** (lección `montar`, sin palabras, como la limpieza y la clínica). El aviso es un caballo
  con la silla y la mano, sin frase. En la lección, la mano señala la silla de la valla del establo (si no se ve, el
  bocadillo del borde); al subirse, el botón de la silla; al bajarse, se acaba. Si al empezar ya va montada, directa al
  botón. Cambiar de caballo no cuenta como bajarse. Sale al salir de la tienda con el establo comprado, la última de
  las lecciones; a quien ya lo tenía, a los 20 s de empezar a jugar; y en el botón Aprender del menú, la última.
  Guardado: `tutorial.rideOffered` (`false` en partidas de antes: a quien ya tiene el establo le sale el aviso).
  **[decisión mía]**:
  - Nunca justo después de otro aviso o lección: si lo siguiente es el de montar, espera 20 s de juego (los otros
    salen seguidos, como antes).
  - Sin aplausos propios al acabar: las otras lecciones tampoco los tienen, se acaban al hacer el último gesto.
  - Sin huellas de Luna hasta la silla: basta la mano y el bocadillo del borde.
- **Estadísticas.** Repaso en la tabla de abajo. Faltaban dos cosas: el resumen de Matomo solo conocía tres
  lecciones y habría sumado las de montar a las de inicio (arreglado, `lessonEvents` en `tools/matomo/lib.mjs`, con
  su prueba, y una columna «montar» en la tabla del tutorial), y no había prueba de los delfines extra ni del `tiene`
  del acuario (añadida; ya salían bien).

| Lo que el niño toca o le pasa | Evento (categoría \| acción \| nombre) | Prueba |
|---|---|---|
| Pisa la puerta del acuario sin tenerlo (el candado) | `mapa \| acuario-cerrado` | `analyticsEvents.test.ts` |
| Entra en el acuario | `acuario \| acuario-entra` (valor: delfines) | `analyticsEvents.test.ts` |
| Toca o llega al cristal | `acuario \| cristal-abre \| delfines` | `analyticsEvents.test.ts` |
| Pescado | `acuario \| delfin-come \| acuario/<delfín>` y el `comer \| come` de siempre | `analyticsEvents.test.ts` |
| Pelota y aro | `acuario \| delfin-juega \| acuario/<delfín>/pelota` o `/aro` | `analyticsEvents.test.ts` |
| Cierra la pecera | `acuario \| cristal-fin \| delfines` (segundos) | `analyticsEvents.test.ts` |
| Compra el acuario y los delfines extra | `tienda \| compra \| acuario/<delfín>` | `analyticsEvents.test.ts` (nueva) |
| Tiene el acuario | `tiene \| tiene-recinto \| acuario`, `tiene-animal \| acuario/<delfín>` | `analyticsEvents.test.ts` (nueva) |
| La mano enseña la silla de la comida | `caballos \| silla-pista` | `analyticsEvents.test.ts` |
| Se sube por la silla de la comida o de la valla | `caballos \| monta \| establo/<caballo>/comida` o `/valla` | `analyticsEvents.test.ts` |
| Botón de bajarse, vuelta sola, cambio de caballo | `caballos \| desmonta \| boton`, `tiempo`, `cambio` (minutos) | `analyticsEvents.test.ts` |
| Tutorial de montar | `tutorial \| tutorial-ofrece`, `-aprende`, `-salta`, `-menu`, `-fin \| montar`; `tutorial-paso` y `tutorial-deja \| montar/silla` o `montar/bajar` | `analyticsEvents.test.ts` (nueva) |
| Toca una ardilla | `parque \| ardilla-toca` | `analyticsEvents.test.ts` |
| Toca un pavo | `parque \| pavo-toca \| grano` o `cola` (monedas) | `analyticsEvents.test.ts` |
| Abre el mapa, va a un sitio (icono o recinto), lo cierra | `plano \| plano-abre`, `plano-va \| <sitio>[/cerrado]`, `plano-cierra` (segundos) | `analyticsEvents.test.ts` |

Sin acción nueva en el catálogo: el tutorial de montar usa las acciones del tutorial con su lección.

### Qué se hizo: fase B, dibujo (2026-12-19)

Con el plan, tareas 8 a 12. David trajo los dibujos de ChatGPT (revisados por Claude) a
`zooesponji-private/art-work/terminados/`, así que la tarea 7 (prompts) se saltó. **Falta la validación de David**
con las capturas de `Documentos\zooesponji-capturas\revision-b\` (en pantalla alargada, 915×412, y baja, 568×320).

- **Edificio, pecera, delfines, juguetes, pavo y silla** (tareas 8, 10 y 11). Ya estaban enganchados con `override`
  en `art.config.json`: bastó `npm run art:import`, que ahora dice «usando el dibujo final» en cada uno. Sin el repo
  privado siguen los provisionales.
- **La cuidadora montada** (tarea 12). Ya no es la mitad de arriba de ella encima del caballo: es el dibujo de David,
  una hoja por caballo (`cuidadora-montada.png` para Canela y `cuidadora-montada-lucero/tizon/mancha.png`, 3×4 de
  32×48, en `caballos.montada*` de `art.config.json`, sin provisional). `world/Mount.ts` la pone en lugar del caballo
  y de ella mientras va sentada, y en cada vuelta le copia el sitio, la profundidad y el paso del caballo, así que los
  pasos van con los del caballo. Su punto está puesto para que el caballo del dibujo pise justo donde el caballo
  solo (`MOUNTED_ORIGIN_Y` en `core/riding.ts`): no salta al subirse ni al bajarse. Al bajarse (en una tienda, la
  comida o al acabar), vuelven el caballo y ella por separado. Sin el dibujo, por capas como antes. Los visitantes
  siguen montando por capas (a David le gusta).
- **La sala del acuario** (tarea 9):
  - **Decoración de los packs**, como la tienda: el suelo y la pared del pack de interior, teñidos de azul noche;
    palmeras, helechos y rocas con musgo a los lados del cristal y las plantas del pack en las esquinas (puntos
    `deco` de `make-aquarium-map.mjs`, que no se pisan); los bancos, el del parque. Todo a la luz azul de la sala. Sin
    arte, colores y emojis como en la tienda, y los bancos por código.
  - **El cristal** enseña la pecera de David (la parte de abajo: arena, rocas y coral) y **los delfines que se
    tienen, con su dibujo, de lado y a la mitad de tamaño**, nadando de un lado a otro. Cada 5–10 s uno salta hasta
    la superficie con los dibujos de su salto.
  - **Visitantes del juego de espaldas**: de 1 a 3, en 4 sitios delante del cristal; cada 9–16 s se va uno, llega
    otro o se cambian (aparecen y se desvanecen poco a poco; `core/aquariumRoom.ts`). Cuando salta un delfín del
    cristal, dan un saltito y les sale una carita (😮 🤩 😄 👏). Sin arte, siluetas.
  - **[decisión mía]**: los visitantes, un poco teñidos de azul (la luz de la sala), sin ser figuras negras; las
    caritas sin sonido; las cifras de tiempos.
- **Estadísticas:** nada nuevo que el niño pueda tocar (lo que pasa en la sala es decorado), así que no hay eventos
  nuevos.

**Pruebas.** Unitarias: `aquariumRoom.test.ts` (nueva: de 1 a 3 visitantes, rotan y cambian, delfines del cristal),
el mapa de la sala en `aquariummap.test.ts`, la hoja de cada caballo y el punto en `riding.test.ts`, y las hojas en
`artConfig.test.ts`. De juego: `acuario.spec.ts` (la sala: visitantes que cambian y reaccionan; el cristal con los
4 delfines en pantalla baja) y `caballos.spec.ts` (la cuidadora montada en los 4 caballos: el dibujo de cada uno, en
el sitio del caballo y al paso). Las pruebas de dibujos se saltan si no hay
arte importado (GitHub). Resultados del 2026-12-19: `npm test` 9000 de 9000 y `typecheck` limpio; de una en una,
`acuario.spec.ts` 12/12, `caballos.spec.ts` 11/11, `tutorial-montar.spec.ts` 5/5 y `parque.spec.ts` 3/5 en tanda
(las dos de las ardillas, por lentitud del equipo: una no llegó a cargar el título y la otra tocó donde ya no
estaba la ardilla) y 2/2 al relanzarlas solas.

**[decisión mía]** también: la cuidadora montada deja de copiar el paso del caballo si la escena del mundo se cierra
con ella montada (sin prueba propia: no se ha visto pasar, es por precaución).

**Pendiente** (fase B):
- **Validación de David** con las capturas de `revision-b\`: el edificio, la sala (con gente, cuando cambia y cuando
  salta un delfín), el cristal de cerca, la pecera con los 4 delfines y los juguetes, el pavo con la cola abierta, las
  dos sillas y la cuidadora montada en los 4 caballos y las 4 direcciones (`alargada-10-montada-todas-cerca.png`
  las junta), todo en pantalla alargada y baja.
- Las dos pruebas de las ardillas son sensibles a la carga del equipo (pasan solas). Mirarlo en la tanda entera.
- La tanda entera de pruebas de juego y `textos-caben`, con David, antes de sacar la 2.13.0. En GitHub las pruebas
  ya fallaban antes de esta fase (sin arte); no se ha mirado por qué.

### Qué se hizo: visitantes montados y el agua de la pecera (2026-12-20)

**Falta la validación de David** con `Documentos\zooesponji-capturas\visitantes\` (`prueba-canela.png`: los 8 sobre
Canela en las 4 direcciones, ampliados, con el visitante a pie al lado; y capturas del establo).

- **Los 8 visitantes montan con el dibujo de David** (prompt 8). Los dibujos de ChatGPT venían sin rejilla exacta,
  con los bordes suavizados y el caballo redibujado (algo más grande que el del juego), así que no se usan tal cual:
  `game/scripts/make-visitantes-montados.py` alinea el caballo de cada fotograma con el del juego (por las patas y la
  barriga), separa al jinete y lo pega sobre los 4 caballos de verdad, píxel a píxel. Sale una hoja por visitante y
  caballo, `visitante-N-montado-<canela|lucero|tizon|mancha>.png` (3×4 de 32×48, como la cuidadora), en el repo
  privado; en el juego, `caballos.visitante-N[-<caballo>]` de `art.config.json`, y `world/Mount.ts` la usa igual que
  la de la cuidadora (en lugar del caballo y la persona mientras va sentado, al sitio y paso del caballo). Sin el
  dibujo, o sin arte, por capas como antes.
  - Para no confundir la chaqueta marrón (1) y la ropa marrón (5) con el caballo, dentro del caballo solo cuenta
    como jinete lo que está donde la cuidadora montada lleva las piernas y tiene otro color que el caballo del juego
    en ese píxel; por encima del lomo, todo. Se queda el trozo más grande (fuera orejas o cola sueltas de ChatGPT).
  - **[decisión mía]** el tamaño: ChatGPT dibujó a cada jinete a su escala; se reduce para que la cabeza mida lo
    mismo que la del visitante a pie (de 7,5 a 9 px del dibujo por píxel del juego), así el niño (2) sigue pequeño.
    Los colores, los del dibujo de andar de cada visitante.
  - **Salieron bien los 8** (revisados en la hoja de prueba): enteros, sin restos del caballo de ChatGPT y de su
    tamaño. En dos se corrigió algo al segundo intento: el jinete que se hundía de frente y de espaldas en el 8 (la
    escala de cada fotograma variaba mucho; ahora se usa la mediana del dibujo) y que todos subían y bajaban de más.
    Quedan detalles para que David los mire: de espaldas, en el 1 y el 8 se ven las manos y las riendas a los lados
    del caballo, y en el 8 la ropa naranja tapa algo del lomo.
- **Tocar el agua de la pecera lleva su estadística**: `acuario | agua-toca`, con el delfín que se acerca
  (`acuario/<delfín>`) o sin nombre si están todos ocupados con un juguete (`dolphinToCall` en `core/tank.ts`).
  Apartado en `tools/matomo/resumen.mjs` («Toques en el agua»).

| Lo que el niño toca o le pasa | Evento (categoría \| acción \| nombre) | Prueba |
|---|---|---|
| Toca el agua de la pecera | `acuario \| agua-toca \| acuario/<delfín>` (o sin nombre) | `analyticsEvents.test.ts`, `tank.test.ts` |

**Pruebas.** Unitarias: la hoja de cada visitante y caballo en `artConfig.test.ts` y `visitorMountedPiece` en
`riding.test.ts`; el delfín que viene al tocar el agua en `tank.test.ts` y el evento en `analyticsEvents.test.ts`. De
juego: `caballos.spec.ts` (nueva: el visitante montado es su dibujo sobre su caballo, al sitio y paso del caballo, y al
bajarse vuelve el caballo; se salta sin arte) y `acuario.spec.ts` (nueva: tocar el agua da su aviso). Resultados del
2026-12-20: `npm test` 9004 de 9004 y `typecheck` limpio; de una en una, `caballos.spec.ts` 12/12, `acuario.spec.ts`
12/13 (la del agua falló porque el registro de avisos de las pruebas no apuntaba el nuevo; arreglado, 1/1 al
relanzarla sola) y `zoo-grande.spec.ts` 4/5: falló «sin comprar las ovejas, ningún visitante entra en su recinto»
(había 1 visitante dentro); relanzada sola 3 veces, 3/3. No es de este bloque: se apunta abajo.

**Pendiente** (visitantes montados):
- **Validación de David** con `Documentos\zooesponji-capturas\visitantes\`: `prueba-canela.png` (los 8, ampliados) y
  las capturas del establo en pantalla alargada y baja (`alargada-…` y `baja-…`, con el visitante y caballo en el
  nombre).
- `zoo-grande.spec.ts` › «sin comprar las ovejas…» falla a veces (un visitante que pasa por dentro del rectángulo del
  recinto, o que aparece ahí al empezar). Mirarlo en la tanda entera.

**Pendiente** (fuera de la fase A):
- **`plano-cierra` al cerrar la app con el mapa abierto** (del bloque 4): no sale, igual que `tienda-fin` y
  `libro-fin` si se cierra la app con la tienda o el libro abiertos. Se deja así para no tratar el mapa distinto; si
  se quiere, se arreglan los tres juntos.
- ~~Tocar el agua de la pecera (un delfín se acerca) no lleva evento~~: hecho el 2026-12-20 (`acuario | agua-toca`).
- Validación de David con las capturas; el dibujo (fase B); la tanda entera de pruebas de juego al final de la versión.

## Segunda prueba de David (2026-12-20)

Lo que David vio jugando tras la fase B y los visitantes montados. Plan: `docs/superpowers/plans/2026-12-20-revision-2-2-13.md`.

**Acuario:**
- Los visitantes de la sala salen en sitios fijos: que se les vea **entrar por la puerta, pasear, pararse a mirar el
  cristal y salir**, como en las cabras, las ovejas y el establo. Siempre hay **al menos 1** dentro.
- Con el fondo nuevo de la pecera se perdió la animación de antes (algas que se mecen, luces de reflejo, burbujas):
  recuperarla por encima del dibujo **[propuesta: rayos de luz que se mueven, brillos y burbujas por código, y algas
  que se mecen delante, en las esquinas de abajo]**.
- Pez, pelota y aro nuevos: prompt 11.

**Caballos:**
- El icono del aviso de aprender a montar sale con la silla encima de la cabeza: prompt 9.
- El caballo, como Luna: **no entra** en los recintos, ni en la clínica, ni en la tienda, ni en el acuario; espera en
  la puerta y ella vuelve a subir al salir.
- La silla de la valla, mejor **sobre un tronco (caballete de madera), dentro del establo, cerca de la entrada**:
  prompt 13.

**Mapa:**
- Tocar un punto de un **camino** también lleva allí (andando o a caballo).
- El **tablón** no sale en el mapa (no es por estar en local: el mapa no lo dibuja). Tiene que salir, con su icono,
  y tocarlo lleva al tablón.
- El icono del botón del mapa es feo: prompt 10.

**Pavo real:** de frente parece que le falta un ojo (en los fotogramas de frente solo tiene uno o ninguno): ponerle
los dos. Y **va por encima de las cosas y de la cuidadora**: tiene que ir por capas según su altura, como Luna. La
ardilla está bien: al trepar va detrás del árbol, y eso se queda.

**Pantera:** la cara siempre se ve rara, con los ojos muy arriba: prompt 12.

### Qué se hizo: segunda prueba (2026-12-20)

Plan `docs/superpowers/plans/2026-12-20-revision-2-2-13.md`, en la rama `feat/plaza-recintos-recorrido`. **Falta la
validación de David** jugando o con las capturas (en `Documentos\zooesponji-capturas\revision-2\`, fuera del repo).
Los dibujos de los prompts 9 a 13 llegaron al repo privado durante el trabajo (commit `cb4b753` de
`zooesponji-private`); se revisaron con el protocolo de Arte (tamaño exacto, sin semitransparencias, filas de la
pantera en el orden de antes con los ojos verdes a media cara, patas tocando el borde, paso del medio distinto, los
juguetes con el grano de antes) y están enganchados.

- **Pavo.** El orden por altura ya estaba bien; lo que fallaba era el empate: el pavo, la cuidadora y los visitantes
  andan por el centro de las mismas casillas y, a la misma altura, ganaba el último creado (el pavo, encima de todos).
  Ahora el pavo cede medio punto (`peacockDepth` en `world/ParkLife.ts`): a igual altura, detrás. Prueba en
  `parque.spec.ts` (detrás y delante de la cuidadora y de un árbol, andando y con la cola abierta). Los ojos: en
  `pavo-real.png` los 4 fotogramas de frente llevan dos ojos negros con la mancha verde, como el de lado (commit
  `d3fb6f3` del repo privado; el original queda en su historial). **[ojo]** Después apareció en el repo privado otro
  `pavo-real.png` distinto, sin guardar (09:44): no es de esta sesión y no se ha tocado ni guardado; también
  tiene los dos ojos y es el que se ve en las capturas. David dirá cuál vale. `art:import` coge el que haya en la carpeta.
- **El caballo espera en la puerta, como Luna.** Montada, el caballo no pisa ninguna casilla de otro recinto (la
  puerta de un recinto es camino, pero está en la cerca) ni la puerta de la tienda, la clínica o el acuario
  (`horseMayStep` en `core/riding.ts`); su establo, sí. Ahí ella se baja y sigue a pie; el caballo se queda quieto.
  Al volver a un camino a menos de 24 px del caballo (`HORSE_REACH`), después de haber entrado, se sube de un
  saltito sin perder el camino que llevaba; al salir de un edificio, siempre. El reloj de los 10 minutos sigue; si se
  acaba (o se toca el botón de bajarse) con ella dentro, el caballo vuelve solo al establo y ella sigue a pie donde
  está. **[decisión mía]** Si ella se va a pie por otro lado, el caballo la espera hasta que se acaba el tiempo.
- **La silla, sobre un tronco dentro del establo**, en la primera fila de dentro, pegada a la valla y dos casillas al
  lado de la puerta, sin tapar el paso; ella la coge desde la casilla de al lado. Con el dibujo de David
  (`caballos.silla-tronco`, 32×24) o, sin él, un tronco gris con la silla encima pintado por código
  (`saddleStandImage` en `ui/saddle.ts`). **[decisión mía]** El evento sigue siendo `caballos | monta |
  establo/<caballo>/valla`, para no partir las estadísticas.
- **Iconos.** El aviso de aprender a montar enseña `caballos.aviso-montar` (32×32) o, sin él, el caballo del juego de
  lado con la silla en el lomo, compuesto por código (`rideOfferTexture`); el botón del mapa, `parque.icono-mapa`
  (24×24) o el de píxeles de siempre (`mapIconTexture`). Al doble tapaba el círculo blanco del botón: `addShopBubble` lo
  ajusta para que quepa, con su prueba en `mapa.spec.ts`.
- **Mapa.** Tocar una casilla de camino cierra el mapa y la cuidadora va andando (o montada) a esa casilla; el
  césped y el agua no hacen nada (`planDestination`, `planTileAt`). El tablón sale con su icono (el tablón en
  pequeño) y tocarlo lleva delante (y se abre, como al pisarlo). **[decisión mía]** Solo sale si está en el zoo, es
  decir, con la comunidad en marcha: sin ella no hay a dónde llevar. Estadísticas: `plano | plano-va | camino` y
  `plano | plano-va | tablon` (el resumen de Matomo las saca solas en la tabla de «Va a»).
- **Visitantes del acuario.** Entran por la puerta, andan por la sala con sus pasos hasta su sitio delante del cristal,
  miran (y saltan con carita si salta un delfín), y se van andando por la puerta. Siempre al menos 1 dentro sin
  contar los que salen, como mucho 3 en la sala; cuando uno sale puede entrar otro (`roomChange`, `roomArrived`,
  `roomLeft` en `core/aquariumRoom.ts`). Los del principio ya están mirando.
- **El agua de la pecera, otra vez viva.** Con el fondo de David, `TankScene` dejaba de pintar la animación. Ahora
  `drawWaterLife` va siempre, encima del dibujo y detrás de los delfines y juguetes: 4 rayos de luz que se mueven
  despacio, brillos en la superficie, 10 burbujas que suben y 4 algas que se mecen en las esquinas de abajo; solo
  tweens, nada por fotograma. En el cristal de la sala, más suave: los rayos de antes y 5 burbujas.
- **Visto en las capturas:** con ella a pie dentro de un recinto y el caballo esperando, el mapa la pintaba montada.
  Ahora sale a pie (`planKeeper`), con su prueba.
- **Juguetes y pantera nuevos** (prompts 11 y 12): llegaron ya reducidos y con el grano en su sitio (64×16), así que
  no hizo falta tocar el importador.

**Estadísticas (Matomo), nuevas en esta revisión:**

| Acción | Nombre | Valor | Cuándo |
|---|---|---|---|
| `plano-va` | `camino` | — | se toca una casilla de camino en el mapa |
| `plano-va` | `tablon` | — | se toca el tablón en el mapa |

Lo demás (el caballo que espera, la silla nueva, los visitantes que andan) no lleva eventos nuevos: no es algo que el
niño toque distinto de antes (la silla y montar ya los cuentan `caballos | monta` y `desmonta`).

**Pruebas.** Unitarias: `riding.test.ts` (dónde pisa el caballo y cuándo se vuelve a subir), `zooPlan.test.ts`
(tablón, caminos), `aquariumRoom.test.ts` (entran, miran y salen; nunca menos de 1 ni más de 3),
`analyticsEvents.test.ts` y `artConfig.test.ts`. De juego (de una en una): `parque.spec.ts`, `caballos.spec.ts`
(recinto, tienda, clínica y acuario con el caballo fuera; el tiempo acabado dentro; la silla dentro del establo),
`tutorial-montar.spec.ts` (el dibujo del aviso), `mapa.spec.ts` (camino a pie y montada, tablón) y `acuario.spec.ts`
(la sala que entra, mira y sale; el agua animada en la pecera y el cristal).

**Pendiente:**
- **Validación de David** con las capturas y jugando.
- Qué `pavo-real.png` vale (el de los dos ojos de esta sesión o el que apareció después sin guardar). **Decidido el 2026-12-21: el segundo (B).**
- La tanda entera de pruebas de juego y `textos-caben`, al sacar la versión (no hay textos nuevos).

## Tercera prueba de David (2026-12-21)

Capturas en `Documentos\zooesponji-capturas\revision-3\`. **Falta la validación de David.**

- **Pantera:** al andar de frente le bailaba el ojo derecho (en el paso del medio estaba un píxel más adentro).
  Corregido en `pantera.png` del repo privado.
- **Corales y algas:** se mecen, sin dibujos nuevos: `scripts/make-pecera-viva.py` los recorta del fondo de David y hace
  8 fotogramas (`pecera-viva.png`, 320×1440, `acuario.pecera-viva`). Los usa `addTankBackground` en la pecera y en el
  cristal; sin ese archivo, el fondo quieto y las algas por código.
- **La cuidadora montada, de frente:** su cabeza tapaba las orejas del caballo y las piernas quedaban a los lados de la
  cara. `scripts/make-cuidadora-de-frente.py` rehace solo esa fila en los 4 caballos: más alta, el cuerpo detrás de las
  orejas y las piernas a los costados.
- **Tronco con la silla:** el dibujo llegó mal reducido, con manchas de la silla en la madera. Rehecho a píxeles con la
  silla de `silla.png` encima.
- **Lección de montar:** las huellas llevan hasta la silla, como a un animal o a la tienda (`guideToSaddle`). Sin
  eventos nuevos: los pasos `montar/silla` y `montar/bajar` ya se cuentan.
- **Salpicón se llama Sam**, en los 18 idiomas. El id `salpicon` no cambia: está en las partidas guardadas y en las
  estadísticas.

**Revisión de los dibujos reducidos** (a petición de David). Mal: Burbuja (borrosa: colores mezclados, sin brillo en los
ojos ni lengua) y la silla (contorno roto, sin estribo). Con fallos pequeños: Ola (contorno cortado en la aleta de
arriba), Sam (contorno a escalones y el ojo cambia de un fotograma a otro) y algunos visitantes montados (motas).
Bien: Perla, edificio, pecera, juguetes, icono del mapa, aviso de montar, pantera y pavo. Los delfines y la
silla se rehicieron el mismo día (abajo); los visitantes con motas siguen pendientes.

**Delfines y silla desde los originales grandes** (David eligió los delfines con el doble de detalle y la silla nueva;
falta que los vea jugando). `scripts/make-delfines-y-silla.py` coge en cada casilla el color que más se repite, y no la
media, que es lo que emborronaba:
- Burbuja, Ola y Sam, en dos hojas: 48×32 por fotograma (cristal de la sala y tienda) y 96×64 (`acuario.delfin*-grande`,
  la pecera y el libro). Perla, desde el 2026-12-22, también.
- En la pecera miden múltiplos de 64 (`tankDolphinHeight`): en los móviles, lo mismo que antes (64); en pantallas de más
  de unos 600 de alto pasan de 96 a 128, para no ampliar el dibujo una vez y media.
- La silla sola, 24×24 (`caballos.silla-grande`, los 22×24 cuadraditos del original): comida y botón de bajarse. El
  tronco pasa a 32×32 con esa silla encima.
- El original entero (384×256 por fotograma) no se vería mejor: el juego pinta a los píxeles «lógicos» de la pantalla
  (360 de alto en un móvil) y ahí un delfín ocupa 64. TinyPNG reduce lo que pesa el archivo, no ese límite ni la memoria.
- Sin eventos nuevos de estadísticas: solo cambian dibujos.

**Cuarta revisión de David (2026-12-21).** Capturas en `Documentos\zooesponji-capturas\revision-4\`; falta que lo vea jugando.
- **La silla del establo**, dos casillas más adentro: pegada a la valla, la pisaba.
- **Los botones de arriba** (tienda, clínica, mapa y bajarse) miden todos 56, como el engranaje, y su dibujo, 36
  (`addHudButton`). El del mapa se veía más grande porque latía creciendo hasta abrirlo la primera vez: ahora da saltitos.
- **Pavo real:** se queda el B. Los ojos de frente se habían ido a los lados y se juntaban con el contorno;
  `scripts/make-pavo-ojos.py` rehace la cara en los 6 fotogramas de frente. El B sin retocar está en el historial privado.
- Sin eventos nuevos de estadísticas.

**Quinta revisión de David (2026-12-21).** Capturas en `Documentos\zooesponji-capturas\revision-5\`; falta que lo vea jugando.
- **La puerta del acuario cae sobre su camino:** el edificio está una casilla más a la derecha (`make-zoo-map.mjs`) y la
  puerta, a 3 casillas de su borde, donde la tiene el dibujo. El camino no se mueve. El candado va delante de la puerta.
- **La bola blanca encima de Ola** era un destello suelto de su original, en un solo fotograma de nadar. El guion se queda
  ahora solo con el delfín de cada fotograma; los demás delfines no tenían restos.
- **Espalda de la pantera:** la fila de andar hacia arriba era la cara de frente del leopardo del pack, en negro y sin
  ojos (la espalda del pack se usó como cara al pintarle los ojos, `overrideRows`). `scripts/make-pantera-espalda.py`
  dibuja una espalda de verdad, con la cola que se mueve. Las otras tres filas no cambian.
- **Ojo de la pantera de frente:** el verde de su ojo derecho estaba un punto más afuera que el izquierdo; el mismo
  guion lo pone simétrico.
- **Pruebas:** `npm run pruebas:todas` lanza todo y lo deja en `game/informe-pruebas/<fecha_hora>/` (`game/README.md`).
  Playwright guarda captura, vídeo y traza de cada fallo.
- Sin eventos nuevos de estadísticas.

## Repaso antes de publicar (2026-12-21)

Repaso del código nuevo entre `main` y la rama, y jugando a 568×320 y 915×412. Capturas en
`Documentos\zooesponji-capturas\repaso\`. Pruebas de lo arreglado: `tests/e2e/repaso-213.spec.ts` (cada una falla con
el código anterior) y `tests/unit/updatePolicy.test.ts`. Sin eventos nuevos de estadísticas: solo son arreglos.

**Vistos fallar y arreglados**

| Gravedad | Qué pasaba | Cómo se reproduce | Arreglo |
|---|---|---|---|
| Grave | La cuidadora se quedaba atascada al tocar para andar | Montada, dando de comer junto a la valla derecha de un recinto, se acaban los 10 minutos: al cerrar la comida quedaba de pie dentro de la valla | Se baja donde estaba el caballo (`WorldScene.remount`) |
| Media | Saltaba de golpe hasta el caballo, por lejos que estuviera | El caballo espera fuera, ella está lejos a pie y se cierra Ajustes o el mapa, o se vuelve a la aplicación | Solo se sube sola a menos de 48 px (`HORSE_REACH_AT_DOOR`) |
| Media | Tocar la silla del establo no hacía nada | Con un solo caballo, mientras lo pasea un visitante (8 s) o vuelve solo al establo (hasta medio minuto) | Se llama a ese caballo; el visitante se baja (`Pens.callHorse`) |
| Media | La pecera se rehacía sola: soltaba el juguete y contaba `cristal-abre` otra vez | Un aviso de tamaño de pantalla con el mismo tamaño | `restartOnResize`, como las demás ventanas; si cambia de verdad, sigue siendo la misma visita |
| Media | El aviso para actualizar podía salir con el mapa abierto | Volver a la aplicación con el mapa abierto (visto en la regla, `isSafeMoment`, no en un móvil) | `Plan` cuenta como ventana abierta |
| Leve | La montura siguiente iba al paso y sin responder bien | El caballo espera fuera y se cambia de idioma | El mundo empieza con esas marcas a cero |
| Leve | Se acumulaba un aviso en memoria por cada paseo a caballo, también los de visitantes | Montar y bajarse varias veces | `Mount.destroy` lo quita |
| Leve | Se movía sola medio segundo después de bajarse | Bajarse a mitad del saltito | El saltito se para |
| Leve | El acuario despertaba debajo de la pecera | Cambiar el tamaño de la ventana con la pecera abierta | Sigue en pausa |
| Leve | Al arrancar se pedían fotogramas que no existen y la consola se llenaba de avisos | Abrir el juego con el dibujo del icono del mapa | El icono no se trata como un personaje que anda (`art.ts`) |
| Leve | Un juguete se quedaba medio transparente | Cogerlo justo cuando reaparece en la bandeja | Se ve entero al cogerlo |

El icono de enfermo de un caballo prestado flotaba en el establo: se esconde mientras lo montan (cambio por lectura, sin
prueba propia).

**Comprobado y bien:** una partida de la 2.12.0 conserva monedas, animales y ajustes, y compra el acuario al precio
justo; entrar y salir 23 veces del acuario, la pecera y el mapa no suma memoria, dibujos ni avisos; el árabe y las
pantallas baja y alargada, en el mapa, el acuario, la pecera y el aviso de montar.

**Sospechados, sin arreglar:** los cinco están resueltos o comprobados en «Retoques del 2026-12-22», al final; lo que
sigue pendiente está ahí, en «Apuntado, sin arreglar».

**Dibujos.** Rehechos con `scripts/make-iconos-mapa-montar.py` (el color más repetido de cada casilla): el icono del mapa,
de 24×24 a 36×36, que es justo como lo enseña su botón, y el aviso de montar, de 32×32 a 48×48, que recupera el estribo.
Falta que David los vea jugando. Los visitantes montados se probaron con el mismo método y salen casi iguales: se quedan
como estaban. Juguetes, silla, tronco, delfines, pantera y pavo, también: ya llevan los puntos de su original o los
retocó David.

**Segunda tanda de dibujos (2026-12-22)**, al llegar los cuatro originales que faltaban. Falta que David los vea jugando.
- **Pecera** (`make-pecera.py`): vuelven los corales morados, el amarillo, las sombras de las rocas y la espuma blanca.
  Los corales que se mecen (`make-pecera-viva.py`) salen de ella y conservan sus tonos.
- **Perla:** rehecha a 48×32, con los ojos iguales en todos los fotogramas, y con versión `-grande` (96×64) para la
  pecera y el libro, como los otros tres (`make-delfines-y-silla.py`).
- **Los cinco cerdos** (ya publicados; pedido y aprobado por David el 2026-12-22): ojos iguales y separados del hocico, y
  hocico distinto de la barriga. Misma silueta, tamaño y colores. Vistos en el recinto, el cartel y el libro. El script y
  las hojas grandes de ChatGPT están en `art-work/originales/cerdos/` del repo privado. Luna y el panda no son de ChatGPT.
- **Edificio del acuario:** probado; las líneas de las ventanas salían más rotas. Se queda el que había.
- **Cuidadora montada y pavo real:** sin cambios. El caballo de ese original no es el del juego, y el pavo del juego ya
  lleva los ojos y colores corregidos.
- Sin eventos nuevos de estadísticas.

**Pruebas.** Unitarias 9.017 de 9.017 y `typecheck` limpio. De juego: `repaso-213`, `caballos`, `acuario` y
`tutorial-montar` enteras, y las dos de `mapa` que tocan el caballo y los botones, todas bien. La tanda entera no se ha
lanzado: toca ahora. Las que fallaban sueltas (`actualizacion` a 568×320, `lecciones` de los elefantes, las dos de
ardillas y «sin comprar las ovejas») pasan solas; en 75 segundos mirando, ningún visitante pisó un recinto cerrado.
Todo apunta a lentitud y no a fallos del juego: durante el repaso el servidor de desarrollo (Vite) dejó de responder una
vez a mitad de una tanda y otra se apagó, y una prueba de 45 segundos llegó a tardar 4 minutos con el PC al 100 %. No se
ha encontrado por qué Vite gasta procesador en reposo. Antes de la tanda entera: cerrar programas pesados y abrir
`npm run dev` de nuevo; si fallan muchas seguidas, mirar primero si http://localhost:5173 responde.

## Retoques del 2026-12-22

Cuatro retoques pedidos por David antes de la tanda entera. Plan: `plans/2026-12-22-retoques-2-13.md`. Capturas en
`Documentos\zooesponji-capturas\retoques\`. Cada prueba nueva se vio fallar antes del arreglo. **Falta que David los vea
jugando.**

- **Salto del delfín** (`core/tank.ts`). Era verdad: con el código anterior daba saltos de golpe de hasta 183 px. Ahora hay
  un estado nuevo, `sube`: nada hacia la superficie y salta desde donde está cuando tiene sitio para salir y para caer.
  Los demás se apartan, pasan por debajo o se dan la vuelta. Si dos se tapan el paso, se cambian el juguete. En la
  partida larga de prueba (4 tamaños, 5 partidas cada uno) ninguno se tapa con el que salta; un aro llegó a esperar unos
  21 s (antes, hasta 73 s o para siempre). Vistos los cuatro en el juego: 4 px como mucho entre dos fotogramas.
- **Silla del establo** (`isRideable` y `hasRideableHorse` en `core/riding.ts`). Un caballo malito no se monta, igual que en
  su comida: sin ningún caballo sano, la silla no está; con varios, se sube al sano más cercano. Al curarlo, vuelve. Si
  enferma mientras lo monta o la espera fuera, el paseo sigue hasta el final, como antes. La lección de montar (su aviso
  y la de Ajustes) espera a que haya un caballo sano.
- **Farola del acuario** (`make-zoo-map.mjs`). Baja 2 casillas y se aparta **1 a la izquierda**: bajándola solo, el farol
  tapaba a la cuidadora más abajo, en el mismo camino. Ya no la tapa en ningún punto, ni a pie ni montada. Las farolas no
  chocan con nada. El farol queda sobre el césped, pegado al camino. Foto del zoo en `mapa-historico/` del repo privado.
- **Joystick en el acuario y la clínica** (`walkScene` y `stickLetsGo` en `core/joystick.ts`, `HudScene`). Funciona como en el
  zoo y según el ajuste. Se suelta solo al abrirse la pecera o la cura y al entrar o salir de la sala, aunque el dedo
  siga puesto. En pantalla baja, el cristal y las camillas se pueden tocar aunque caigan en la zona del joystick.

**Estadísticas:** sin eventos nuevos. Son arreglos de cosas que ya cuentan: el paseo (`caballos`), la pecera y el salto por el
aro (`acuario`) salen igual; el del aro, al empezar el salto. Del joystick solo se cuenta encenderlo o apagarlo en Ajustes, y sigue igual. Sin
textos nuevos.

**Apuntado, sin arreglar**
- Los visitantes pueden montar un caballo malito dentro del establo (`Pens.startRides`, por lectura).
- En la pecera quedan, de antes, roces cortos con el delfín que empuja la pelota y algún tironcito al ir a por el pescado,
  la pelota o el dedo. No vienen del salto.
- Al cambiar el tamaño de la ventana con la cura abierta, la cura vuelve a empezar desde cero (por lectura; ya era así y
  está publicado). Solo se pierden las medicinas ya dadas.

**Pruebas.** Nuevas: `tests/e2e/retoques-213.spec.ts` (7 de la silla y 16 del joystick, a 915×412 y a 568×320 en árabe) y casos en
`tank`, `riding`, `joystick` y `zoomap`. Unitarias 9.032 de 9.032 y `typecheck` limpio. De juego,
enteras: `acuario`, `caballos`, `joystick`, `cuidados`, `cruz-enfermo`, `tutorial-montar`, `lecciones`, `mapa`, `repaso-213` y
`retoques-213`: 96 de 98 a la primera. De las otras dos, «el reloj sigue con la tienda abierta» no llegó a cargar el juego
en 3 minutos y pasó al repetirla sola; y una de la silla fallaba 1 de cada 8 veces porque el caballo paseaba justo
debajo del toque y se abría su comida (en el juego está bien): corregida la prueba, 16 de 16. El PC iba al 100 %.
Ayuda cerrar las pestañas que tengan el juego abierto. La tanda entera la lanza David.

### «A veces salta el joystick solo» (2026-12-22)

David: «siempre ha habido un bug, que a veces salta el joystick cerca de la plaza o cerca de la tienda o de las cabras,
cuando están sin él»; y después: «no suele salir solo sin tutorial ni aparece en pantalla, al menos que se vea, sin entrar
al menú». No está claro qué ve; se miraron las cuatro posibilidades, siempre con el ajuste apagado.

**Encontrado y arreglado: echaba a andar sola.** Un dedo que baja en una ventana y se levanta cuando ya se ha cerrado
contaba como «ve ahí» en el zoo. *Cómo se reproduce:* entrar en la tienda, tocar el felpudo para salir, apoyar el dedo en
la pantalla antes de que salga y levantarlo ya fuera: la cuidadora se va sola hacia el dedo. Igual al cerrar la comida,
Ajustes o el mapa, y al revés (el dedo baja en el zoo y se levanta ya en la tienda, el acuario o la clínica). Encaja con
la tienda y con las cabras (su comida), pero **no está confirmado que sea lo que ve David**. Ahora cada sitio solo
atiende a los dedos que bajaron con él en marcha (`ui/ownTouch.ts`); el toque siguiente va como siempre. Prueba: 8 casos en
`retoques-213.spec.ts`, vistos fallar antes.
Unitarias 9.033 de 9.033, `typecheck` limpio y, de juego, `retoques-213`, `joystick`, `shop`, `cuidados` y `play`: 59 de 59.
Sin eventos ni textos nuevos.

**Descartado**
- El círculo o la fuerza del joystick: solo se activan al bajar el dedo con el ajuste encendido. En unos 190 toques al azar
  (junto a la tienda, la entrada y las cabras) y abriendo y cerrando ventanas no salieron ni una vez.
- El ajuste encendiéndose solo: siguió apagado en todo eso (sin tocar la rueda), viene apagado y solo lo cambia su botón.
- El dibujo del joystick junto a la rueda: solo se ve en el primer paso de la lección de empezar, hasta que se anda un
  poco. No vuelve al pasar de paso, al volver de Ajustes ni al acabar. Con el tutorial en marcha es normal verlo.
- Teclas que se queden pulsadas: Phaser las suelta al pausar (leído en el código).

**Queda, a propósito:** un dedo apoyado mucho rato sin moverse, como el pulgar que sujeta el móvil, cuenta como toque al
levantarlo y también la hace andar (reproducido con 3 segundos). Poner un tope quitaría los toques largos de los más
pequeños: se queda como está.

**Qué preguntarle si vuelve a pasar:** un vídeo de la pantalla con las manos a la vista; si ella echa a andar o sale un dibujo;
si acababa de cerrar una ventana y si había otro dedo apoyado.

### La tienda y la clínica, los dos que faltaban (2026-12-22)

- **Comprar en la zona del joystick** (`isProductTap` en `ShopScene`). Con el joystick encendido, tocar la peana de la
  izquierda o su botón ya cuenta: a 568×320 caen las dos cosas dentro (el botón, según el alto del animal; con la pantera, sí)
  y a 915×412, media peana. Tocar no mueve a la cuidadora y arrastrar desde ahí la mueve como siempre. Si el dedo la ha
  llevado andando (`joystickState.pushed`), al soltarlo ya no cuenta como toque: ni vuelve sola a la peana ni compra.
- **Cura abierta y cambio de tamaño** (`ClinicScene.create`). La clínica se rehace debajo y sigue en pausa, como el acuario:
  una sola X, la cuidadora no anda y, al cerrar la cura, todo responde.

**Pruebas.** En `retoques-213.spec.ts`, 15 de la tienda (568×320 en español y en árabe, y 915×412; joystick encendido y apagado; con
monedas y sin ellas) y 3 de la clínica (de grande a pequeña, al revés en árabe y dos cambios seguidos). Los fallos se
vieron antes de arreglarlos. Unitarias 9.033 de 9.033 y `typecheck` limpio. De juego, `retoques-213`, `shop`, `joystick`,
`cuidados` y `play`: 77 de 77.
Sin eventos ni textos nuevos: `shop-look`, la compra y la cura cuentan igual. Falta que David lo vea jugando.

### Las 16 pruebas de juego que fallaban en GitHub (2026-12-22)

Solo cambian las pruebas; el juego, no. GitHub no tiene los dibujos y va más lento.

- **12 se saltan sin los dibujos** y se pasan en el PC antes de sacar versión: 8 de comprar en la zona del joystick a
  568×320, 2 de visitantes a caballo, la silla del establo y las capas del pavo con el árbol.
- **Ardilla y valoración:** ya no dependen de la prisa de la máquina.
- **Tutorial de montar:** sin dibujos, comprueba que no hay dibujo que componer y sigue con la lección.
- **Recorrido por los recintos:** fallaba también con dibujos cuando un animal tapaba el punto. Si tras dos toques sigue
  abriendo la comida o la limpieza, la cuidadora va hasta el punto sin tocar la pantalla.

En el PC, con dibujos, las 16 pasan; sin ellos, 4 pasan y 12 se saltan. Falta verlo en GitHub.
**Apuntado, sin causa:** una vez, un «Vertex Shader failed» del navegador en la del joystick en árabe; no se ha repetido.

### Revisión del código (2026-12-22)

Una sesión que no había escrito el código revisó la versión y encontró 7 fallos. Arreglados, cada uno con su prueba, que
fallaba antes (`revision-213.spec.ts` y `lessons.test.ts`):

- **Silla de la comida** (`FeedScene`): soltarle encima una comida arrastrada deprisa, o levantar en ella un dedo que
  bajó en otro sitio, ya no la monta. Solo un toque suyo.
- **Pavo pendiente** (`WorldScene.cancelFeedTarget`): si toca un pavo y luego otra cosa, el pavo deja de esperarla y no
  la para por el camino.
- **Camillas de la clínica** (`ClinicScene.onBedTap`): si el dedo la ha llevado con el joystick, soltarlo encima de una
  camilla no abre la cura. El cristal del acuario no cae en la zona del joystick: ahí no pasa.
- **Caballo invisible** (`Pens.lend`): uno recién comprado que montaba un visitante antes de acabar de aparecer se
  quedaba con tamaño 0 al bajarse.
- **Pavos y ardillas al volver a la pantalla** (`ParkLife.animateIfSeen`): los que se habían parado fuera movían las
  patas quietos, y el pavo no enseñaba bien la cola.
- **Lección de montar y cambio de idioma** (`ride-lost` en `advanceRide`): el mundo se rehace sin el caballo y la lección
  se quedaba esperando a que se bajara. Vuelve a enseñar la silla.
- **Lección de la clínica montada** (`sickPractice`): no practica con el caballo que lleva puesto; señala a otro animal.

Sin eventos nuevos de estadísticas ni textos: `ride-lost` es un aviso interno de la lección, no una bajada del niño, y no
se cuenta como tal.

**Pendiente, visto en el código y sin reproducir:** elegir sitio en el mapa justo cuando el caballo llega a su lado
(puede que se suba y no vaya); y un caballo que se pone malito a mitad de la lección de montar (la mano puede quedarse
sin silla que señalar).
