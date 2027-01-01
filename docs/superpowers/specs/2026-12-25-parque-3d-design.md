# El parque en 3D

**Estado: publicado en la 2.14.0.** La vista tumbada y el zoo grande son los que carga el juego. Las notas fechadas recogen la preparación.

> Borrador del 2026-12-25, escrito sin Blender y sin tocar el juego. **Decidido por David ese mismo día:** la **vista B**, la más tumbada; el estilo de las láminas; y lo de «Lo que ha decidido David».
> Lo demás son propuestas; las que solo puede decidir él están en «Dudas para David». Láminas y boceto, en `art-work/parque-3d/` (repo privado).
>
> **Qué hay dentro y cómo se ve** (guía de estilo, bancos, papeleras, señales, rincones, reparto por zonas y las tres láminas para David) está en
> **`2026-12-25-parque-3d-inventario.md`**. **Antes de poner ninguna pieza en el juego** va el cambio de vista: «La vista B, en el juego».

## Qué se quiere y por qué

Que el parque tenga el mismo estilo que los animales nuevos: madera, hierba blandita, agua que se mueve y árboles redondos, en vez de píxeles. Que dé gusto pasear por él y
que **ningún niño se pierda**: cada jaula, edificio y puerta sigue donde está.

**Entra:** suelo, caminos, río con estanque y puente, arco de entrada, cascada, árboles, flores, farolas, vallas, plaza con su fuente, fachadas de tienda, clínica y acuario,
carteles redondos, mapa del zoo y el interior de las 12 jaulas.
**No entra (después):** Luna, los interiores de los edificios, el atardecer y los visitantes. Tampoco animales, comidas ni juegos nuevos.
**Sería un fracaso** aunque quede bonito: que un móvil barato vaya a tirones o se cierre, que se toque un camino y la cuidadora no vaya, o que no se vea al animal entre tanto adorno.

## En qué fijarse: zoos y parques de verdad

Solo enlaces: ninguna foto ni mapa se copia al proyecto. Leídos el 2026-12-24 y el 25.

| Sitio | Qué se aprende | En nuestro parque |
|---|---|---|
| [Zoo nacional del Smithsonian](https://nationalzoo.si.edu/visit/zoo-map) | Un paseo ancho y curvo, y ramales a cada zona | Camino principal ancho; los de las jaulas, estrechos |
| [Bioparc de Valencia](https://en.wikipedia.org/wiki/Bioparc_Valencia) y [exposición de inmersión](https://en.wikipedia.org/wiki/Immersion_exhibit) | Agua y rocas en vez de rejas; las plantas del animal salen fuera de su recinto | Junto a cada jaula, dos o tres plantas de su tierra |
| [Zoo de Singapur](https://en.wikipedia.org/wiki/Singapore_Zoo) ([mapa](https://www.mandai.com/en/singapore-zoo/plan-your-visit/park-map.html)) | Barreras que casi no se ven | Vallas bajas: el animal siempre se ve entero |
| [Animal Kingdom](https://en.wikipedia.org/wiki/Disney%27s_Animal_Kingdom) | Entrada entre plantas y un puente antes de llegar al centro | Arco, puente y, de frente, la plaza |
| [Efteling](https://www.efteling.com/en/park/map) | Mapa dibujado, que se entiende sin leer | El mapa del zoo, con dibujos y no con casillas |
| [Zoo de Carolina del Norte](https://nczoo.org/visit/map) y [Woodland Park](https://en.wikipedia.org/wiki/Woodland_Park_Zoo) | Zonas por paisaje, cada una con su color | Arena, nieve, selva y pradera se ven de lejos |

## Formas de hacerlo

| Forma | A favor | En contra |
|---|---|---|
| **1. El mapa de siempre por debajo y el dibujo nuevo por encima** (recomendada) | Se anda, se toca y se guarda igual; si falta un dibujo, sale el de siempre; se puede hacer a trozos | Las curvas son suaves: el camino no puede irse lejos de sus casillas |
| 2. Mapa nuevo con caminos curvos de verdad | Curvas como en el boceto | Cambian rutas, visitantes, tutorial, ardillas y casi todas las pruebas del mapa |
| 3. Una sola imagen gigante del parque | Lo más parecido al boceto | Más grande de lo que aceptan muchos móviles, y nada se mueve ni pasa por delante |

La 1 es la que cumple «por donde se andaba, se anda» (no confundir estas formas con las vistas A, B y C). Si luego David quiere más curva, se añaden casillas de camino **junto a las de hoy**, sin quitar ninguna.

## La vista B, en el juego

**Decidido por David el 2026-12-25:** la vista más tumbada. El suelo se ve al **68 % de alto**; animales, personas, árboles y edificios se ven igual de altos que hoy. Leído en el código el mismo día.
**Antes de publicar (2026-12-25):** la vista funcionaba en el juego y seguía apagada (pasos 1 a 6). Sus 10 pruebas de juego, en verde; capturas en `zooesponji-private/art-work/parque-3d/`. No se enciende (paso 7) hasta tener suelo y vallas nuevos y que David la vea.

- **Medido en el PC, móvil simulado y zoo completo:** pico recorriéndolo, 234 MB con la vista de hoy y 250 con la B; abriendo cuatro comidas seguidas, 244 y 300. Fluidez igual en las dos (51–57 por segundo).
- **Sin prueba propia:** la mano del tutorial y los corazones. Falta también verla en un móvil de verdad.

- El valor está en `GROUND_RATIO` (`core/vista.ts`): 1, la de siempre; `RATIO_B`, 0,68. En desarrollo, `?vista=b` o `?vista=a`.
- `world/standing.ts`: `standUp(objeto, pie)` lo pone de pie, `layFlat(objeto)` dice que va tumbado. **Toda pieza nueva del parque lleva una de las dos**; `tests/e2e/vista.spec.ts` avisa si falta.
- **Cambia también en la vista de siempre:** tocar la fachada de la tienda, la clínica o el acuario lleva a su puerta, y no a los animales que tapa.
- Las tres pruebas con `camera.zoom` siguen sin tocar: con el valor en 1 miden bien. Se cambian a `zoomX` al encender la B, contándoselo antes a David.

### Dónde se pasa hoy del mapa a la pantalla

En un solo sitio: la **cámara** de `WorldScene`. Un punto del mapa es el mismo número en la lógica, en el dibujo y en el guardado, y la cámara lo agranda igual a lo ancho y a lo alto (`applyZoom`,
`WorldScene.ts:1585`). La vuelta, del dedo al mapa, la hace la misma cámara (`getWorldPoint`, `:786`). Solo dos cuentas van aparte: `worldToScreen` (`:640`) y `textReport.ts`.

### Tres formas de conseguirla

| Forma | Qué se toca | Riesgo |
|---|---|---|
| **1. La cámara aplasta y lo que está de pie se endereza** (recomendada) | La cámara, una función para lo que está de pie, los toques y las velocidades. El mapa y las posiciones, nada | **Bajo.** Si se olvida algo, se ve chafado pero **en su sitio** |
| 2. Convertir cada posición al dibujar | Todo lo que coloca o lee algo: hoy la posición de un animal **es** la de su dibujo (`Walker.x/y`, `Actors.ts`). `Pens`, `ParkLife`, `Mount`, visitantes, adornos, animaciones y los límites de la cámara | Alto. Un olvido deja una cosa hasta 380 px fuera de su sitio, o que no se puede tocar |
| 3. Cambiar las medidas del mapa | `zoo.tmj`, casillas, recintos, charcas, rutas y casi todas las pruebas | El más alto. Las jaulas se quedarían en dos tercios y los animales no cabrían |

**Cómo es la 1.** La cámara de Phaser admite un aumento a lo ancho y otro a lo alto (`zoomX`, `zoomY`): basta con `zoomY = 0,68 × zoomX`. Los toques en el suelo, los límites, lo que se ve
(`worldView`) y seguir a la cuidadora salen bien solos, porque el motor ya usa los dos.
Lo que está de pie se endereza al pintarlo: una función `dePie(objeto, pie)` le pasa al motor una matriz que estira lo mismo que la cámara aplasta, **alrededor del punto donde pisa**.

- No toca posición, escala ni giro del objeto, así que sus animaciones (crecer al comprarlo, chafarse al comer, menearse) siguen como están.
- Lo que va por encima del suelo (corazones, carita, nombre, quien monta) usa **el pie de su dueño**, no el suyo. Así «24 px por encima» sigue siendo 24 px en pantalla.
- Comprobado con las matrices del motor: el pie cae en su sitio, un adorno 24 px por encima queda justo 24 px por encima y una figura girada 12° sale sin deformar. Cambiando solo la escala, se torcería.
- Se engancha en el pintado de cada objeto (`renderWebGLStep`), como `dress` ya hace con `willRender`. Vale para imágenes, textos y grupos. Es una parte interna de Phaser 4.2.1: **al subir de versión hay
  que repasarla**, y una prueba lo vigila. Sin WebGL, Phaser dibuja de otra forma (`renderCanvas`): ahí se queda la vista de hoy, con 1.

El valor vive en un solo sitio (`SUELO_ALTO` en `config.ts`). Con **1** el juego es exactamente el de hoy; con **0,68**, la B. Eso permite ir por pasos y volver atrás.

### Todo lo que toca

**De pie:** se endereza. **Tumbado:** se deja, y se aplasta solo.

| Qué | Cómo está hoy | Qué hay que hacer |
|---|---|---|
| Animales, visitantes, pavos y Luna | `Walker` en `Actors.ts` | De pie, desde los cuatro `create…` |
| Vestidos 3D, manchas de barro | `dress` (`Leon3d.ts:43`), `followCare` | El vestido, con el pie de su base; la mancha, con el de su animal |
| Cuidadora | Punto a los pies, vestido 4 px más abajo | De pie |
| Quién va delante | `depthForY`: manda el pie más bajo | **Nada:** el orden no cambia |
| Árboles, farolas, bancos, carteles redondos, portón, tablón, edificios | `Decor.ts`, `Medallion`, `Board`, los tres `…Building` | De pie, con su base |
| Hierba, caminos, suelos de jaula, agua, charcos, huellas, círculo de destino | `TerrainArt`, `Decor`, `PawTrail`, `marker` | Tumbado |
| Lo que hoy va «plano» o «se pisa» (`propDepth`) | Todo junto por debajo | Uno a uno: agua y meseta, tumbadas; **hierba alta y rocas, de pie** aunque sigan debajo |
| Vallas | Una capa de casillas | Las viejas se verán chafadas. Las nuevas son piezas: postes y tablas de pie, colocados a lo largo de la línea |
| Textos, candados y emojis del mapa | `sparkle`, `buildLock`, nombres | De pie, con el pie de su dueño. El candado vuelve a tener su tamaño exacto en pantalla |
| Carita, corazones y reacción | `anchorOf`, `topOf`, `hearts`, `celebrate` | Con el pie del animal. Las alturas no cambian |
| Destellos al comprar (`burst`) | Círculo de 30 px | De pie: sigue siendo un círculo |
| Ardilla que trepa, saltito al montar, quien va a caballo | `s.tree.y - …`, `horse.y - SEAT` | El pie es el del árbol o el del caballo. Si no, treparía o iría sentada a dos tercios de altura |
| **Tocar un animal** | `tappedBody` mide en px del mapa | Contar lo vertical × 0,68: la cara de la jirafa queda 57 px por encima de los pies, que en el mapa pasan a ser 84. El margen del dedo sigue siendo un círculo de 14 |
| Tocar pavo, ardilla, tablón y silla de la valla | Distancias, `HIT` y `getBounds` | Lo mismo. La silla se compara ya enderezada |
| **Tocar un edificio** | Se va a la casilla más cercana, y hoy la imagen casi coincide con su hueco | Tocar cualquier parte de la fachada lleva a **su puerta**. Si no, tocar el tejado la mandaría detrás del edificio |
| Tocar jaula cerrada, camino o hierba | Punto del mapa | Nada |
| **Joystick y teclado** | 64 px por segundo en el mapa | Misma velocidad **en pantalla** en todas las direcciones: lo vertical se divide entre 0,68 (94 en el mapa). El dedo a 45° anda a 45° |
| Rutas, caballo (× 1,6), vuelta al establo y Luna | `stepAlongPath`, `followTrail` | La misma cuenta en todas, o Luna y el caballo se quedarían atrás. El camino elegido no cambia |
| Pasos muy largos | Con un tirón, un paso puede pasar de una casilla | Partirlo en trozos de 8 px como mucho: ahora sube más deprisa y no puede saltarse una valla |
| Animales, visitantes y pavos andando | Su velocidad de siempre | **Se deja:** suben y bajan algo más despacio en pantalla. Así no cambian rebaños, charcas ni sus pruebas |
| Hacia dónde mira en diagonal | `Heading`, con lo andado en el mapa | Con lo andado en pantalla. Solo en el parque |
| Cámara y límites | Se ven de 160 a 206 px de alto en móviles | Se ven de **235 a 303**: cabe una jaula entera. El mapa mide 816 de alto en pantalla y siempre sobra |
| Mano guía, bocadillo del borde, sonidos «si se ve» | `worldToScreen` | Corregir esa función con los dos aumentos y quedan bien. La mano apunta a los pies, como hoy |
| Medir textos (`textReport`) | Usa `camera.zoom` | Con aumentos distintos, `zoom` devuelve la media. Usar los dos y contar lo enderezado |
| Charcas, orillas, nado, revolcarse y tobogán | Medidas del mapa | La lógica, igual. Beber es siempre de lado, y a lo ancho nada cambia. **Mirar en pantalla** cada charca y el barro, porque el agua se ve más baja junto a un animal igual de alto |
| Hojas en memoria | Las de jaulas a menos de 120 px de la pantalla (`nearSheets.ts`) | El margen se deja, pero caben más jaulas a la vez: **subirá la memoria**. Medir el pico de los elefantes |
| Mapa del botón | Dibujo propio, no usa la cámara | Paso aparte: con el suelo al 68 %, en un móvil de 844×390 el zoo sale un tercio más ancho y se parece al parque |
| Tienda, clínica, acuario, comer, curar y limpiar | Pantallas propias | **Nada** |

**Lo que más cambia al mirar:** lo alto tapa más suelo. Algo de 60 px tapa 88 del mapa por detrás; la valla de 14 tapa 21; la cuidadora, 53. La regla para colocar es **alto ÷ 0,68**, y con ella hay
cosas que ya no valen (inventario, «Sitios que cambian con la vista B»).

### Partidas guardadas

No cambia nada. El guardado no lleva posiciones ni nada del mapa: la cuidadora empieza siempre en la entrada. Ni campos nuevos ni conversión.

### Pruebas

**Las que hay.** Las unitarias siguen igual, porque lo nuevo lleva 1 por defecto. De juego, 21 archivos preguntan al juego dónde está algo en pantalla: les vale lo mismo.
Solo tres hacen su propia cuenta con `camera.zoom`, para tocar por encima de los pies: `cebras3d` (24 px), `gacelas3d` (8) y `jirafas3d` (57). Con la B esa propiedad da la media de los dos aumentos y
tocarían más abajo de lo que dicen. **Hay que ponerles `zoomX`,** que hoy vale lo mismo. No es para que pasen: es que miden mal. Se le explica a David antes de tocarlas.
Puede que alguna que cronometra a la cuidadora subiendo cambie: se mira al llegar, y no se toca sin explicárselo.

**Nuevas, unitarias:** ida y vuelta entre mapa y pantalla con 1 y con 0,68 · la matriz de pie: pie en su sitio, altura exacta, girado sin torcer y, con 1, nada · `tappedBody`: cara de la jirafa, gallina
delante del caballo, y dedo justo dentro y justo fuera · velocidad igual en ocho direcciones, a pie y a caballo · Luna no se queda atrás · un tirón largo no cruza una valla · mirar en diagonal.
**Nuevas, de juego:** tocar la cara de una jirafa abre su comida · tocar el tejado de cada edificio lleva a su puerta · joystick arriba y a la derecha, la misma distancia en pantalla · carita sobre la
cabeza y corazones · montar, bajarse y volver · la mano del tutorial encima de su animal · 568×320 y móvil de pie · una partida vieja abre igual · un barrido de lo que se ve en el mapa: todo dicho
**de pie** o **tumbado**, para que una pieza nueva no se olvide.

### Orden de trabajo

El juego funciona tras cada paso. Hasta el 5 se ve **igual que hoy**.

1. **La cuenta en un solo sitio** (`core/vista.ts`), `worldToScreen` y `textReport` con los dos aumentos, y las tres pruebas con `zoomX`. Valor: 1.
2. **`dePie`** en personajes, vestidos y todo lo que va con ellos.
3. **`dePie`** en adornos, carteles, edificios, textos y candados. El barrido, en verde.
4. **Toques:** animales, pavos, ardillas, tablón, silla y fachadas.
5. **Andar:** joystick, rutas, caballo, Luna, pasos partidos y diagonales.
6. **Encender la B solo para probar** (`?vista=b`, en desarrollo): pruebas de juego de lo tocado, memoria y fluidez, y capturas para David.
7. **Dejarla puesta,** a la vez que entren el suelo y las vallas nuevos. Antes no: los de hoy, chafados, se ven feos y pueden salir rayitas entre casillas.

**Exterior y recintos no ponen piezas en el juego hasta acabar el 6.** Sí pueden modelar antes, con estas reglas: el suelo se pinta **visto desde arriba, sin aplastar**, y lo aplasta la cámara; lo que está de
pie se saca como los animales, desde 24° y a su tamaño; cada pieza dice si va de pie o tumbada y cuál es su punto de apoyo; y se coloca contando alto ÷ 0,68.

### Riesgos de la vista

| Riesgo | Qué se hace |
|---|---|
| El dibujo de siempre se ve borroso o con saltos, porque el aumento a lo alto ya no es entero | Lo de pie recupera el entero; el suelo se cambia por el nuevo. Mirar si algo tiembla al andar hacia arriba |
| Más jaulas a la vista: más memoria y más que pintar | Medir en el paso 6. Si se pasa, bajar el tope de 90 MB de las hojas que no están cerca |
| La cuidadora se pierde detrás de una copa o un tejado | Recolocar. Si aún pasa, que lo que la tape se vuelva medio transparente |
| El arco tapa a quien pasa por detrás | Con 70 px de alto tapa 103 del mapa. Decidir su sitio viéndolo en el juego |
| Phaser cambia por dentro | La prueba de la matriz y la del barrido |

## Lo que hay hoy (medido en el mapa)

- 117×75 casillas de 16 px (1872×1200 px). Todo sale de `game/scripts/make-zoo-map.mjs`; `zoo.tmj` no se toca a mano.
- 526 adornos: 256 son tramos del muro gris, 59 farolas y 41 árboles corrientes.
- **El río, el puente y el arco caben sin agrandar el mapa.** El boceto añadía seis filas, pero debajo del camino de abajo ya hay ocho vacías (y de 1072 a 1200), con solo la entrada, de
  32 px de ancho (x de 768 a 800). Río en y de 1104 a 1152, puente encima de la entrada y arco donde está el portón. La cuidadora empieza en (776,1096), justo antes del puente.
- **La cascada también cabe:** arriba a la derecha hay hierba libre, x de 1408 a 1856 e y de 32 a 264.
- El bucle de los cerezos, la plaza y la fuente ya existen: solo cambian de dibujo.

## Las piezas de Blender

Mismas luz, cámara (24°) y materiales que los animales (`comun-3d`), en `art-work/parque-3d/`. Lo tumbado —suelos, agua, orillas, tablones del puente— se saca **visto desde arriba** y lo aplasta la cámara del juego. **Un modelo, varias copias:** se sacan una vez y el juego las repite, dándoles la vuelta y cambiando algo el tamaño.

| Familia | Piezas | Sirve para |
|---|---|---|
| Suelo | Hierba que se repite; tierra de camino; cinco suelos de jaula (arena, nieve, selva, pradera y montaña) | Todo |
| Valla de troncos | Tramo recto, curva, tramo de lado, poste y puerta | Las 12 jaulas |
| Entrada | Arco de madera con flores, tablones y barandilla de puente | Entrada |
| Agua | Orilla que se repite y se curva, brillo, onda, nenúfar, juncos, chorro de cascada y espuma | Río, estanque, charcas, las tres cascadas y la fuente |
| Árboles | Redondo (2), pino (1 y nevado), acacia, palmera, de selva y cerezo; tronco y copa por separado | Exterior y jaulas |
| Plantas | Tres matas de flores, arbusto, seto, helecho, hierba alta, bambú, girasol y calabaza | Exterior y jaulas |
| Piedras | Grande y pequeña, en gris, arena, con musgo y con nieve | Exterior, jaulas y cascada |
| Madera | Farola, tronco, tocón, comedero, refugio, barril y espantapájaros | Exterior y jaulas |
| Mobiliario y rincones | Bancos, papeleras, fuentes de beber, señales, carritos, setos, juegos y demás: 45 modelos, 12 en el primer lote | Exterior. Detalle y sitios, en el inventario |
| Carteles | Poste con disco, para el cartel redondo; tablón de votar | Las 12 jaulas y el tablón |
| Edificios | Tienda, clínica y acuario por fuera; cueva de los leones y fuente | Únicos |
| Bichitos | Mariposa, abeja, libélula, pez que asoma | Exterior |

Unas 60 piezas, más las del inventario. Los suelos y las vallas se hacen primero: son lo que más se ve.

- **Color, detalles repetidos y qué se evita:** guía de estilo del inventario.
- **Tamaños frente a los animales:** la cuidadora mide 36 px; valla, 12–14; arbusto, 14; farola, 44; árbol, 50–60; arco, unos 70, con 40 de paso libre; puerta de edificio, 40. Son px de pantalla: **por detrás tapan ese alto ÷ 0,68** del mapa.
- **Sin negro ni blanco puros**, y suelos más apagados que los animales: la mirada tiene que ir al animal.
- **Arte nuestro.** Nada copiado ni calcado de los packs de VectoRaith. Los dibujos, solo en el repo privado.

## Un parque vivo sin que el móvil sufra

Regla: **moverse sin dibujos nuevos siempre que se pueda**, y solo lo que se ve en pantalla.

| Qué | Cómo | Cuánto, como mucho en pantalla |
|---|---|---|
| Viento en árboles, flores, hierba, juncos y banderines | La misma imagen se inclina 1 o 2 grados desde el pie. Una racha cruza de izquierda a derecha y cada uno se mueve cuando le llega; **siempre hacia el mismo lado**, y al pasar vuelve a su sitio, nunca al contrario (David) | Lo que se vea; ninguna textura más |
| Río | **Corre despacio en un sentido** (David): dos tiras de ondas que se repiten y se deslizan a distinta velocidad **por debajo** del suelo, que lleva el hueco del río; así no hace falta máscara. Nenúfares y barca se mecen | 2 tiras |
| Charcas y estanque | Tranquilos: brillos que aparecen y se van | 12 brillos |
| Patos, barca y peces | Los del agua **nadan o flotan de verdad** (David): los patos avanzan con sus dibujos de nadar y dejan estela, el agua a su altura; los peces, por debajo | Los que se vean |
| Cascada y fuente | La cascada **cae sin parar** (David): una tira que baja, espuma y salpicadura abajo, y ondas que salen de ahí y siguen por el río | 1 cascada, 1 fuente |
| Bichitos | Mariposa de dos dibujos, de flor en flor; se aparta si pasas cerca | 5 |
| Hojas y pétalos | Caen hacia donde sopla la racha, sobre todo en los cerezos | 8 |
| Ardillas y pavos | Los de hoy (`world/ParkLife.ts`), sin tocar | Los de hoy |

- **Memoria del agua,** calculada y sin medir: dos tiras de 256×128 y 384×128 px, unos 0,3 MB. Falta la de la cascada.
- El que tenga **«reducir movimiento»** en su móvil ve el parque quieto, si el juego puede saberlo; si no, se apunta y ya está.
- Los bichitos **no se tocan ni dan nada**: así no distraen de cuidar animales ni hay que explicarlos.
- Phaser 4 trae dos capas rápidas, `SpriteGPULayer` y `TilemapGPULayer`. Su propia guía avisa de que la segunda va mal en algunos móviles. **No se usan de entrada:** se empieza por
  imágenes normales y solo se miran si la medida sale mal.

## Qué cambia en el mapa y en el código

- **Suelo y caminos.** Un script lee `zoo.tmj` y pinta el suelo con las piezas: hierba, orillas y caminos de borde curvo. Sale en 12 trozos, cada uno de unos 468×400 px del mapa. Como en pantalla se ve al 68 % de alto, basta guardarlo a unos 936×544: al doble de lo que se ve. Como sale del
  mapa, camino pintado y camino pisable no se pueden separar. Reglas, con prueba: toda casilla pisable queda pintada entera, y la pintura sobresale 10 px como mucho. Tocar ese borde ya
  vale hoy: la cuidadora va a la casilla más cercana (`findPathOrNearest`, `core/pathfinding.ts:130`).
- **`world/TerrainArt.ts` (:63) y `world/Decor.ts` (:58):** si está el dibujo nuevo se usa; si no, el de siempre. Como con los animales.
- **Vallas curvas, solo dibujadas.** Las jaulas siguen siendo rectángulos para el juego (`penSpace`, puertas, toques). Con esquinas de hasta 40 px de radio, la valla entra unos 12 px en la
  esquina y los animales no llegan ahí: su centro se queda a 16. Los animales grandes sí pueden asomar el cuerpo: mirarlo con los elefantes. Entre ovejas y patos hay una sola casilla: ahí la valla no puede sobresalir.
- **Delante y detrás:** como hoy, manda quién tiene el pie más abajo (`core/depth.ts`). El lado de abajo de la valla va por delante de los animales; por eso es baja. Con 14 px tapa 21 del mapa: mirar los pies de los animales más pequeños pegados a ella.
- **Muro gris:** se cambia por seto y bosque en el mismo sitio. No se pisaba y no se pisa.
- **Arco y puente:** el inventario pone el arco en (784,1200) y las láminas lo suben a (784,1090), al norte del puente, para que el letrero no tape el puente ni a la cuidadora. Por detrás tapa hasta y 987, con
  el camino de abajo incluido. Se decide en el juego, ya con la vista B.
- **Farolas de la entrada:** las de (752,1120) y (832,1120) caen dentro del río. Suben 16 px, a y 1104,
  y quedan a la entrada del puente. Comprobado con los datos del mapa: ningún camino se queda sin farola cerca. Es de lo poco que se mueve.
- **Río y cascada nueva, solo adorno.** No se apuntan en el mapa como `agua`, porque ese tipo lo usan los animales para beber y nadar. Llevan un tipo propio.
- **Cartel redondo de cada jaula** (`Medallion`): mismo sitio, poste y disco nuevos y, dentro, la cara 3D del animal. Obligatorio en las 12.
- **Título del arco:** el de siempre, `t('title.name')`: «Zoo Esponji», igual en los 18 idiomas (decidido por David). Ningún texto nuevo.
- **Mapa del zoo** (`core/zooPlan.ts:33`, `PlanScene`): hoy pinta casillas de colores. Pasa a usar el suelo nuevo en pequeño, con los mismos iconos y las mismas zonas de tocar.
- **Libro:** su página del portón usa `park-gate` (`BookScene.ts:361`). Sigue con el dibujo de siempre, o quedará distinto del arco nuevo: decidirlo al llegar.
- **Guardados:** nada cambia. Ni campos nuevos ni sitios distintos.
- **Antes de tocar el mapa,** foto del zoo entero al histórico del repo privado con `foto-mapa.mjs`.

## Estadísticas (Matomo)

Ningún evento nuevo por la decoración: no hay nada nuevo que tocar ni que comprar. Los tableros del mapa sí se tocan: `plano-abre` pasa a decir si se abrió por el botón o por qué tablero (tabla en el inventario). Los de jaulas, edificios, tablón y mapa del zoo siguen igual. Si la cascada o los bichitos se pudieran tocar algún día, llevarían los suyos.

## Peso y memoria

Dos medidas distintas, y la segunda es la peligrosa:

- **En disco:** tope de 40 MB para todo el 3D. Los 17 primeros animales pesan 7,5 MB. Las piezas del parque son pocas y se repiten; **estimación sin medir**, 3–6 MB.
- **En la memoria del móvil:** con el zoo completo hay 173 MB abiertos en reposo y, recorriéndolo, hasta 234 con la vista de hoy y 250 con la B (medido el 2026-12-25).
  El suelo entero, al 68 % de alto, serían **24 MB** más, y una lámina de piezas de
  2048×2048, 16 MB.

Por eso, antes de dar el parque por bueno:

1. Solo se cargan los trozos de suelo cercanos a la cámara (2 MB cada uno; de 4 a 6 a la vez).
2. Se sueltan las hojas de los animales de jaulas lejanas, y las de comer y curar al cerrar su pantalla. **Hecho el 2026-12-25:** con el zoo completo, de 409 a 173 MB parado. Los trozos de suelo pueden
   usar lo mismo (`SheetUse`), y hay que abrir las imágenes con `createImageBitmap`: subir una hoja grande de la forma normal para el juego hasta 0,2 s.
3. Se mide con un recorrido de dos minutos por todo el zoo: fotogramas por segundo y memoria, antes y después. En el PC con el móvil simulado sirve para comparar; **lo que vale es el
   móvil de David**, y si puede ser uno barato. Si baja de 50 fotogramas, primero se quitan bichitos y pétalos, luego brillos y por último el viento.

## Riesgos

| Riesgo | Qué se hace |
|---|---|
| Un móvil barato se queda sin memoria y se cierra | Lo de arriba; si la muestra ya va mal, se para |
| Animales nuevos sobre jaulas viejas durante días | Exterior y suelos de las 12 jaulas primero; adornos de cada jaula después |
| Un árbol tapa una puerta, un cartel o a la cuidadora | Con la B lo alto tapa casi la mitad más de suelo: se coloca contando alto ÷ 0,68, y foto de las 12 puertas |
| Camino pintado que no se pisa, o al revés | Sale del mapa por script, y con prueba |
| Las pruebas del mapa fallan | Las de `zoomap`, `caminos` y `recintos` deben pasar sin cambiarlas. Las tres que sí cambian por la vista, en «La vista B, en el juego» |
| Demasiado bonito para ver al animal | Suelos apagados, sombra bajo cada animal y foto a tamaño de móvil |

## Orden de trabajo

Cada paso funciona solo y lleva su guardado. No se sube nada.

0. **Las tres láminas,** quietas y sin tocar el juego. Hechas; David eligió la vista B y el estilo. **Después, la vista B en el juego: pasos 1 a 6 de su apartado.** Se deja puesta con el suelo y las
   vallas nuevos (pasos 2 y 4 de aquí).
1. **Muestra:** foto del mapa de hoy, piezas de valla, camino, agua y dos árboles; arco, puente y río, un trozo de camino curvo y la jaula de los leones entera. Medir memoria y fluidez. Se deja un GIF
   para David y **se sigue si la medida es buena**.
2. **Suelo entero,** caminos, plaza y fuente, y el borde de setos.
3. **Árboles, flores, farolas y el primer lote del inventario** (bancos, papeleras, señales…), con el viento. Cascada nueva y bichitos.
4. **Vallas, suelos y carteles redondos de las 12 jaulas.** Con esto el parque ya se ve de una pieza.
5. **Fachadas** de tienda, clínica y acuario; tablón; mapa del zoo. Después, los rincones del inventario, de uno en uno y en su orden.
6. **Jaula por jaula,** adornos y agua: leones (muestra), cabras, panteras, pandas, sabana, elefantes africanos y asiáticos, pingüinos, ovejas, patos, establo y cerdos.
7. **Medida final** y tanda entera de pruebas, junto con la de los animales.

Si se acaba el tiempo, se corta después del 4: es el primer punto en que no se ve a medias.

**Pruebas mínimas** de cada paso: tipos, unitarias de lo tocado con las del mapa y una de juego que entra en el zoo, cruza el puente, anda por un camino y llega a una jaula. Más una unitaria con el parque sin
dibujos nuevos: sale el de siempre.

## Lo que ha decidido David (2026-12-25)

1. **Caminos de curva suave.** Los de ahora, tan rectos, no le gustan. Se anda por las mismas casillas.
2. **Pingüinos: charca más grande y recinto más grande,** como en los zoos de verdad. Medidas y dibujo, en el inventario («Los pingüinos, a lo grande»). Era la única jaula que
   crecía; desde la tarde del 2026-12-25 **crecen todas** («El zoo grande»).
3. **El muro gris, fuera:** setos y árboles.
4. **Mucha más vegetación y decoración,** mirando zoos de verdad. En el inventario («Más verde»).
5. **Río y cascada nueva, sí.** Solo para mirar.
6. **En el arco, el nombre del juego, igual en todos los idiomas:** «Zoo Esponji». Ya es así en los 18, de modo que basta un solo letrero.
7. **Mariposas y bichitos, solo decoración,** igual que las ardillas. Lo único suelto por el parque que se toca es el pavo real.
8. **Cuatro tableros con el mapa,** que abren el mismo mapa que el botón, sin «estás aquí» ni nada añadido. Ese mapa se pone al día con el parque nuevo y lleva a la **cuidadora 3D en
   pequeño** donde está el niño. Sitios, casos y estadísticas, en el inventario.

## El exterior en el juego: cómo quedó (2026-12-25)

**Puesto en el juego, con el mapa de hoy, y apagado:** se ve en desarrollo con `?vista=b`. Con la vista de siempre sale el parque de siempre y no se carga nada nuevo. Falta que David lo vea.

- **Hecho:** suelo entero con caminos de curva suave, río, estanque, puente y plaza; arco; setos en vez de muro; árboles, flores, farolas y las piezas del inventario; vallas, puertas que se abren
  al acercarse la cuidadora y cartel redondo de las 12 jaulas; fachadas de tienda, clínica y acuario; tablón; y el mapa del botón, con el zoo dibujado.
- **Se mueve:** viento (siempre hacia la derecha), río, cascada con espuma y ondas, patos con estela, barca, mariposas, hojas, columpio y molino; banderines, estandartes y molinillos; y el agua de la fuente grande y de las fuentes trompita. Con «reducir movimiento» en el móvil, todo quieto.
- **Cómo funciona:** `world/Park3d.ts` (suelo por trozos y piezas cercanas), `world/ParkAlive.ts` (lo que se mueve), `core/park3d.ts` y `core/parkWind.ts`. Los sitios salen de
  `parque.json`, que hace `parque.py` en el repo privado leyendo `zoo.tmj`. Las sombras van pintadas en el suelo: no cuestan nada.
- **Comprobado con programa en el mapa entero:** ninguna pieza pisa un camino ni tapa una puerta o un cartel redondo, y los bancos miran a su camino. Que nada tape a los animales solo se ha mirado en capturas. Se quitó una farola, junto a la puerta de las cabras.
- **Memoria (calculada):** láminas de piezas 17,5 MB (15,5 antes de los banderines); suelo, 2,1 MB por trozo y seis como mucho en un móvil; cascada 1,5; río 0,3; mapa 1,1. En disco, 1,7 MB. **Sin medir en un móvil.**
  En el PC, una sola pasada, antes de los banderines: 190 MB y 60 fotogramas por segundo con el parque nuevo; 128 MB y 53 sin él.
- **Decidido al construir:** el arco va en (784,1090), al norte del puente; las farolas de la entrada, en (724,1172) y (838,1172), al sur del río.
- **Falta:** el interior de las jaulas (sesión de recintos); que los tableros abran el mapa, con su estadística (inventario, «Los tableros del mapa»); la página del portón en el libro, que sigue con el dibujo
  de siempre; y **volver a colocarlo todo en el zoo grande**. El código vale para cualquier medida, pero en `vallas.py`, `parque.py`, `sitios.json` y `verde.json` los sitios son los del mapa de hoy.

**Estadísticas:** ningún evento nuevo. Nada de esto se toca ni se compra.

## Los recintos por dentro: cómo quedó (2026-12-25)

**Dibujados y montados los doce, fuera del juego.** Piezas, reparto y fotos, en el repo privado (`art-work/parque-3d/`, notas en `RECINTOS.md`). **Falta ponerlos en el juego** y que David los vea.

- **Mismos pasos:** cada adorno de hoy se cambia por su pieza nueva en el mismo punto y con el mismo bloqueo. Lo añadido no bloquea y mide 20 px como mucho. Lo comprueba un programa contra `zoo.tmj`: nada pisa
  el agua, tapa la puerta o el cartel, ni se mete en la valla.
- **Con su carácter:** cascada y selva (panteras), acacias y roca (leones), cueva y losas (cabras), bambú (pandas), lago con juncos (patos), charco de barro (cerdos), caseta de paja (establo y cerdos).
- **Pingüinos, primera medida (ya no vale; ver «El zoo grande»):** recinto de 320×224 y charca de 144×128. Detrás de la charca va una franja de rocas de 144×48 que no se pisa, con los nidos, la cascada de hielo y el tobogán.
  Simulado con el código del juego, tres veces 15 minutos, con `share` 0,5 y tope de cinco: hay tres o más nadando cerca de la mitad del rato (48–60 %) y los cinco a la vez, el 4–6 %; ninguno se pisa ni sube a las rocas, y siempre hay orilla para salir.
- **Peso:** 41 dibujos para 207 adornos: 1,1 MB de memoria al doble de tamaño (calculado de sus medidas), sin contar suelos ni agua.

**Al ponerlos en el juego:**

- Los adornos, con `standUp`; lo tumbado (`placa_hielo`, `meseta`, `nenufar`, charcas y charcos), con `layFlat`. La cascada, con las tiras de `agua_cae.py`.
- Pingüinos: `make-zoo-map.mjs`, `share` y `atMost` en `looks3d.ts`, y quitar el árbol de (376,544). Las cuatro pruebas de su charca (`swim.test.ts`) llevan las medidas viejas: se ponen al día porque David cambió la
  regla. Pruebas nuevas: los cinco nadando, salir a la orilla si va la cuidadora o se ponen malitos, y una partida vieja sin animales en el agua ni la cuidadora sobre la valla.
- El charco de cerdos y elefantes mantiene su tamaño (48×48, se pisa hasta 18 px del centro).
- Establo: que los caballos no tapen a las gallinas en la puerta. Es de cómo se colocan los animales, no de los dibujos. Sin resolver.
- Los adornos de la última fila se dibujan 12 px más adentro que su punto del mapa, dentro de su bloqueo. La charca de las panteras se pinta 6 px más ancha por cada lado que su zona de agua.

## El zoo grande (David, 2026-12-25)

**Plano aprobado por David:** de 117×75 a **184×111 casillas** (David vio 175×109; las jaulas miden lo mismo). Las casillas de más son para que tienda y clínica no tapen a las cabras y para el arroyo de la derecha. Sustituye a «solo crece la de los pingüinos» y a la charca de elefantes de 96×80. Cada jaula sigue en su zona y con las mismas vecinas.
**Puesto en el juego, apagado:** `?vista=b&mapa=grande`, solo en desarrollo; el de hoy no cambia. Va al lado y no en su lugar porque lleva piezas que solo existen en Blender: sin el parque en 3D saldrían huecos.
Al cambiar uno por otro, `share: .5, atMost: 5` en los pingüinos (`looks3d.ts`).

**Su parque dibujado, puesto (2026-12-26); falta que David lo vea.** `parque_grande.py` (repo privado) lo saca entero del mapa y de las curvas de caminos y río:

- **Un parque por mapa:** el manifiesto lleva `parque3d` y `parque3dGrande`, y `park3d()` da el del mapa que se juega. Si falta el suyo, sale el de siempre; nunca el del otro encima.
- **Suelo:** caminos y río en curva, plaza, puente y las doce jaulas con su suelo y su agua. 32 trozos de 368×444 px del mapa; en un móvil, seis cargados como mucho.
- **Agua:** el río corre siguiendo la curva, a los dos lados del puente; caen la cascada grande y las de panteras y pingüinos.
- **Rincones en los claros:** casas del árbol, tobogán, campamento, merienda, molino, cerezos y flechas en casi todos los cruces. Delante de la cascada grande, ni árboles ni farolas.
- **Todo mira a su camino:** se comprueba al montarlo, y si algo no mira, no sale el parque. Los bancos van de frente o de espaldas, nunca de lado, y papeleras y puestos siempre de frente.
- **Mapa del botón:** con el parque nuevo, las caras de los carteles, las fachadas y la cuidadora nuevas (también con el mapa de hoy). A caballo sigue la de siempre.
- **Letra:** tienda, clínica y tablón llevan ya la de los carteles de las jaulas, también en el juego de siempre.
- **Memoria (calculada, sin medir en un móvil):** piezas 24,6 MB, cada trozo 1,8 MB, agua de las dos rocas 3,7 MB.
- **Sin sitio:** 30 de las 97 farolas del mapa, las flechas de tres cruces y dos fuentes trompita.
- **Pendiente:** pedir el suelo unos 220 px antes de que se vea, por los caballos, midiendo la memoria; y las piezas que hay que rehacer en Blender (barca sin pato, ballena, mirador, tablero, piedras de la cascada).

**Estadísticas:** ningún evento nuevo; el mapa del botón conserva los suyos.

| Jaula | Animales | Suelo por dentro, en casillas | Agua, en casillas |
|---|---|---|---|
| Jirafas, cebras y gacelas | 8 | 20×10 → 40×20 | 11×7 |
| Caballos y gallinas | 8 | 14×9 → 26×18 | — |
| Pingüinos | 5 | 14×9 → 26×17 | 17×11 |
| Elefantes, cada una | 2 | 14×9 → 26×17 | 13×9 |
| Cabras | 5 | 14×9 → 24×16 | — |
| Pandas | 3 | 14×9 → 22×15 | 6×5 |
| Patos | 5 | 14×11 → 24×17 | 15×11 |
| Panteras | 2 | 14×10 → 22×16 | poza de 8×4 y río con vado |
| Ovejas | 5 | 14×9 → 22×14 | — |
| Cerdos | 5 | 14×9 → 20×14 | charco de barro |
| Leones | 2 | 14×9 → 18×12 | — |

- **Caminos:** anillo y avenidas, de 2 a 3 casillas; la cruz, de 3 a 5. **En curva, como el río** (David); el suelo se pinta con las curvas, no con las casillas (`rutas.json`, `rio.json`).
- **La cascada grande, desde el camino** (David: «está muy lejos del camino»): el anillo pasa por delante. Al llegar, la cámara se aleja y sube para que quepa entera con la cuidadora (en 844×390, de 2 a 1,75) y vuelve sola. Puesto en el juego y probado (`mapa-grande.spec.ts`).
- **Tiempo andando a la velocidad de hoy** (rutas del juego): atajando en diagonal, el viaje más largo pasa de 27 a 40 s; el medio, de 12 a 17 s. Se compensa corriendo cuando va lejos (`2026-12-25-correr-y-trotar-design.md`).
- **Comprobado con el código del juego, en el borrador:** se llega a todas las puertas y a todo el suelo libre de cada jaula; los que tienen charca encuentran sitio para beber; pingüinos, patos y elefantes nadan sin pisarse y siempre tienen orilla para salir.
- **Los elefantes caben en su charca:** mide 208×144 px y necesitan 84×36 de agua útil (ideal, 100×44), medido en sus dibujos por la sesión de los elefantes. Ya tienen dibujos de chapotear y de revolcarse. Juega uno cada vez.
  Falta: que usen la charca grande y no solo el charco de 48×48; repasar `low: 9` de `wallows` (`looks3d.ts`) y `PUDDLE_WATER` (`Pens.ts`) con ella puesta; y una **pieza de agua de delante**, pintada por encima de ellos, para que parezcan metidos hasta la tripa: en sus dibujos llevan las patas enteras.

### Nadie pierde sus avances

David: «los niños no deben perder sus avances, monedas, animales, jaulas abiertas, etc.».

1. **Todo lo guardado se conserva** (`core/save.ts`): monedas, animales de cada jaula, tienda abierta, Luna y clínica; ajustes (música, sonidos, mando, estadísticas, idioma); libro; tutoriales ofrecidos; visitas a la tienda y a la clínica; animales sucios o malitos y charcos de barro; aviso de la silla y mapa abierto. **Los nombres internos de jaulas y animales no cambian.**
2. **Nada de lo guardado depende del mapa:** no se guarda ninguna posición. La cuidadora sale siempre de la entrada y los animales se reparten dentro de su jaula al abrir. Hay que comprobar que el reparto del mapa nuevo no pone a nadie en una valla, en el agua o en una roca.
3. **Pruebas antes que el código (hechas, `partidas-viejas.test.ts`):** partidas de versiones publicadas (vacía, a medias, con todo y a mitad del tutorial). Cada una se abre, lo conserva todo y se puede jugar. Guardar y volver a abrir no cambia nada.
4. **No hace falta convertir nada** ni subir la versión del guardado, así que no puede convertirse dos veces. Si algún día se guarda un sitio, llevará su versión de mapa.

### Recintos por dentro, a la medida nueva

**Dibujados y montados los doce** (2026-12-25), con las piezas nuevas de cabras, panteras, pandas y pingüinos. Fotos en el repo privado (`laminas/propuestas/jaula-grande-*.png`). **Fuera del juego**, y falta que David los apruebe.

- **Cabras:** risco de seis repisas a cuatro alturas, cueva honda con techo que vuela y tronco puente. Idea: [ibex de Jerusalén](https://www.jpost.com/in-jerusalem/features/between-a-rock-and-a-high-place), con montículo, repisas, rocas y cuevas pequeñas; [cabras del zoo Smithsonian](https://www.nationalzoo.si.edu/node/15780), con tocones y puente.
- **Pandas:** bosquecillo de bambú, dos tarimas con rampa, columpio de tronco, pelota de cañas y tronco. Idea: [Berlín](https://www.zoo-berlin.de/en/latest/news/detail/plans-unveiled-for-our-panda-paradise), con columpios y sitios para trepar; [Smithsonian](https://nationalzoo.si.edu/node/17413), con estructuras de madera; [Pekín](https://www.globaltimes.cn/page/202607/1366048.shtml), con pelotas de bambú.
- **Panteras:** arroyo entre rocas, dos saltos con repisa, poza y río que cruza la jaula, con un vado para pasar.
- **Pingüinos:** el agua sale de una boca en el hielo, corre por un canal y cae.
- **El agua que cae, rehecha** (`salto.py`): un solo cauce desde que asoma hasta el pie. Avanza por tiempo de bajada: despacio en lo llano, y se estira al caer. Falta pasarla al formato del juego.

**Trepar y jugar:** en su propia spec, `2026-12-25-trepar-y-jugar-design.md`. Valen los gestos que ya hay; es código nuevo.

**Retoques hechos:** el río de las panteras se mete en una roca; tobogán de los pingüinos mayor y hasta el agua, nidos como madrigueras y nieve variada; roca alta con cueva para los leones; gallina en el cartel del establo.

**Cambios de David, puestos en el juego (2026-12-26):** sabana sin simetría, con acacias más altas que las jirafas; elefantes con el agua a la izquierda (africanos) y a la derecha (asiáticos); barrizal,
pelota, tronco hueco, rascador y manzanas para los cerdos; loma, fardos, ovillo y salto para las ovejas; y la silla de montar en 3D junto a la entrada del establo. La silla la pone el juego, que la enseña y la
esconde (`buildFenceSaddle`): por eso no está en el mapa. Los charcos para revolcarse también cambian: van en el barrizal de los cerdos y en un hoyo de tierra en cada jaula de elefantes, con agua o con barro
(`addPuddle`; dibujo `charco`, de `mapa-nuevo/charco.py`). Pruebas: `trepar.spec.ts`. Láminas dentro del juego: `laminas/propuestas/en-el-juego-*.png` y `jugar-panda-*.png`.

### Qué arrastra en el juego

- Suelo, río, plantas, tableros, farolas y vallas del exterior: van por coordenadas del mapa y hay que recolocarlos.
- Suelo por trozos cercanos: entero pesaría 2,2 veces más. Sin medir en móvil.
- Mapa del botón: sale solo del mapa, pero todo se ve un tercio más pequeño. Mirar que los iconos no se pisen.
- Pruebas: mientras convivan los dos mapas no cambia ninguna de las de hoy. Al quitar el de hoy, cambian por medidas 17 de `swim.test.ts` y una de `caminos`, `flock` y `park`; faltan por mirar `zoomap`, `recintos` y unas doce de juego con sitios fijos.
- Sin mirar todavía: el tutorial paso a paso y cuántos visitantes hacen falta.
- La sabana es tan ancha que no se ve entera en la pantalla.

## Dudas para David

- ~~**Cartel de la sabana:** ¿con jirafa, cebra y gacela?~~ Sí, los tres (David, 2026-12-28). En pequeño la gacela se ve menos que las otras dos.
- **Andar hacia arriba y hacia abajo:** la cuidadora irá igual de rápido en pantalla en todas las direcciones. Como el suelo se ve más corto, cruzar el zoo de arriba abajo durará un tercio menos que hoy.
  Propuesta: así, para que no parezca lenta.
- **Si un árbol o un tejado tapa a la cuidadora,** ¿se vuelve medio transparente? Propuesta: primero recolocar, y transparente solo si aún pasa.
- **El mapa del botón, ¿también más tumbado?** Se vería un tercio más ancho y parecido al parque. Propuesta: sí, al rehacer su dibujo.
- **¿Qué móvil manda?** Hace falta saber en cuál lo va a probar, y si hay a mano uno viejo o barato.

## Para que David lo revise (noche del 2026-12-26)

Rutas dentro del repo privado, en `art-work/parque-3d/`.

- **Acuario por fuera: elegida la cúpula** (David, 2026-12-26), así de grande, pero con delfines. Por fuera solo se enseñan los animales que hay dentro de verdad: ni ballena, ni tiburón ballena, ni pulpo, ni
  peces, ni estrella de mar. Los delfines están en `animales_acuario.py` (repo privado), aparte del edificio, para añadir otros animales cuando los haya. Los delfines de la sala de dentro no se tocan:
  eso se habla antes con David. Lámina: `laminas/propuestas/acuario-cupula.png`.
- **Parcela del acuario en el zoo grande:** de 10×8 a 14×12 casillas, creciendo por el césped de detrás y los lados. La puerta no se ha movido.
- **Cruz de la clínica:** verde con huella en todo menos el iconito a píxeles de su botón, por la prueba que lo exige rojo (lista de pendientes).
- **Carteles, precios y candados:** se quedan por encima, pero se transparentan (al 45 %) mientras tapan a la cuidadora, a Luna o a un animal, y debajo del contador de monedas no se ven (2026-12-30). Vale también para la vista de siempre. No lleva estadísticas: no es nada
  que el niño toque.
- **Seis jaulas cambiadas, aprobadas por David** (2026-12-26): `laminas/propuestas/jaula-grande-{sabana,elefantes-africanos,elefantes-asiaticos,cerdos,ovejas,establo}.png`.
- **Las mismas dentro del juego:** `laminas/propuestas/en-el-juego-*.png`.
- **Cabras, leones y pandas que trepan y juegan:** `laminas/propuestas/trepar-*.png` y `jugar-panda-*.png`.
- **El tablero de los caminos** lleva el mapa del zoo en pequeño. Que al tocarlo se abra el mapa sigue apuntado.
