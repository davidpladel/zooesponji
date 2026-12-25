# El parque en 3D (spec, borrador)

> Borrador del 2026-12-25, escrito sin Blender y sin tocar el juego. **David no lo ha aprobado todavía.** Al principio dijo que se
> construyera sin esperar (`../plans/2026-12-25-animales-3d-noche.md`); después pidió ver antes la vista y las láminas, y eso es lo que vale. Lo aprobado es el boceto (`art-work/parque-3d/`, repo privado) y las
> decisiones de `2026-12-24-animales-3d-design.md`. Lo demás son propuestas; las que solo puede decidir él están en «Dudas para David».
>
> **Qué hay dentro y cómo se ve** (guía de estilo, bancos, papeleras, señales, rincones, reparto por zonas y las tres láminas para David) está en
> **`2026-12-25-parque-3d-inventario.md`**. Primero David elige la vista y ve las láminas; **hasta entonces no se construye** (lista de pendientes).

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
| **A. El mapa de siempre por debajo y el dibujo nuevo por encima** (recomendada) | Se anda, se toca y se guarda igual; si falta un dibujo, sale el de siempre; se puede hacer a trozos | Las curvas son suaves: el camino no puede irse lejos de sus casillas |
| B. Mapa nuevo con caminos curvos de verdad | Curvas como en el boceto | Cambian rutas, visitantes, tutorial, ardillas y casi todas las pruebas del mapa |
| C. Una sola imagen gigante del parque | Lo más parecido al boceto | Más grande de lo que aceptan muchos móviles, y nada se mueve ni pasa por delante |

La A es la que cumple «por donde se andaba, se anda». Si luego David quiere más curva, se añaden casillas de camino **junto a las de hoy**, sin quitar ninguna.

## Lo que hay hoy (medido en el mapa)

- 117×75 casillas de 16 px (1872×1200 px). Todo sale de `game/scripts/make-zoo-map.mjs`; `zoo.tmj` no se toca a mano.
- 526 adornos: 256 son tramos del muro gris, 59 farolas y 41 árboles corrientes.
- **El río, el puente y el arco caben sin agrandar el mapa.** El boceto añadía seis filas, pero debajo del camino de abajo ya hay ocho vacías (y de 1072 a 1200), con solo la entrada, de
  32 px de ancho (x de 768 a 800). Río en y de 1104 a 1152, puente encima de la entrada y arco donde está el portón. La cuidadora empieza en (776,1096), justo antes del puente.
- **La cascada también cabe:** arriba a la derecha hay hierba libre, x de 1408 a 1856 e y de 32 a 264.
- El bucle de los cerezos, la plaza y la fuente ya existen: solo cambian de dibujo.

## Las piezas de Blender

Mismas luz, cámara y materiales que los animales (`comun-3d`), en `art-work/parque-3d/`. **Un modelo, varias copias:** se sacan una vez y el juego las repite, dándoles la vuelta y cambiando algo el tamaño.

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
- **Tamaños frente a los animales:** la cuidadora mide 36 px; valla, 12–14; arbusto, 14; farola, 44; árbol, 50–60; arco, unos 70, con 40 de paso libre; puerta de edificio, 40.
- **Sin negro ni blanco puros**, y suelos más apagados que los animales: la mirada tiene que ir al animal.
- **Arte nuestro.** Nada copiado ni calcado de los packs de VectoRaith. Los dibujos, solo en el repo privado.

## Un parque vivo sin que el móvil sufra

Regla: **moverse sin dibujos nuevos siempre que se pueda**, y solo lo que se ve en pantalla.

| Qué | Cómo | Cuánto, como mucho en pantalla |
|---|---|---|
| Viento en árboles y flores | La misma imagen se balancea 1 o 2 grados desde el pie. Una racha cruza el parque de izquierda a derecha, y cada árbol se mueve cuando le toca | Lo que se vea; ninguna textura más |
| Río, charcas y estanque | El agua está quieta; encima, brillos y ondas que aparecen y se van | 12 brillos |
| Cascadas y fuente | Una tira de agua que se desliza hacia abajo, y tres dibujos de espuma | 2 |
| Bichitos | Mariposa de dos dibujos, de flor en flor; se aparta si pasas cerca | 5 |
| Hojas y pétalos | Caen con la racha, sobre todo en los cerezos | 8 |
| Ardillas y pavos | Los de hoy (`world/ParkLife.ts`), sin tocar | Los de hoy |

- El que tenga **«reducir movimiento»** en su móvil ve el parque quieto, si el juego puede saberlo; si no, se apunta y ya está.
- Los bichitos **no se tocan ni dan nada**: así no distraen de cuidar animales ni hay que explicarlos.
- Phaser 4 trae dos capas rápidas, `SpriteGPULayer` y `TilemapGPULayer`. Su propia guía avisa de que la segunda va mal en algunos móviles. **No se usan de entrada:** se empieza por
  imágenes normales y solo se miran si la medida sale mal.

## Qué cambia en el mapa y en el código

- **Suelo y caminos.** Un script lee `zoo.tmj` y pinta el suelo con las piezas: hierba, orillas y caminos de borde curvo. Sale en 12 trozos de unos 936×800, al doble de tamaño. Como sale del
  mapa, camino pintado y camino pisable no se pueden separar. Reglas, con prueba: toda casilla pisable queda pintada entera, y la pintura sobresale 10 px como mucho. Tocar ese borde ya
  vale hoy: la cuidadora va a la casilla más cercana (`findPathOrNearest`, `core/pathfinding.ts:130`).
- **`world/TerrainArt.ts` (:63) y `world/Decor.ts` (:58):** si está el dibujo nuevo se usa; si no, el de siempre. Como con los animales.
- **Vallas curvas, solo dibujadas.** Las jaulas siguen siendo rectángulos para el juego (`penSpace`, puertas, toques). Con esquinas de hasta 40 px de radio, la valla entra unos 12 px en la
  esquina y los animales no llegan ahí: su centro se queda a 16. Los animales grandes sí pueden asomar el cuerpo: mirarlo con los elefantes. Entre ovejas y patos hay una sola casilla: ahí la valla no puede sobresalir.
- **Delante y detrás:** como hoy, manda quién tiene el pie más abajo (`core/depth.ts`). El lado de abajo de la valla va por delante de los animales; por eso es baja.
- **Muro gris:** se cambia por seto y bosque en el mismo sitio. No se pisaba y no se pisa.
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
- **En la memoria del móvil:** los 17 animales ya ocupan unos 89 MB solo con sus hojas de paseo; los 52, unos 270. El suelo entero al doble de tamaño serían **36 MB** más, y una lámina de piezas de
  2048×2048, 16 MB.

Por eso, antes de dar el parque por bueno:

1. Solo se cargan los trozos de suelo cercanos a la cámara (3 MB cada uno; de 4 a 6 a la vez).
2. Se sueltan las hojas de los animales de jaulas lejanas, y las de comer y curar al cerrar su pantalla. **Programado el 2026-12-25, pruebas a medias:** con el zoo completo, de 409 a 173 MB parado. Los trozos de suelo pueden
   usar lo mismo (`SheetUse`), y hay que abrir las imágenes con `createImageBitmap`: subir una hoja grande de la forma normal para el juego hasta 0,2 s.
3. Se mide con un recorrido de dos minutos por todo el zoo: fotogramas por segundo y memoria, antes y después. En el PC con el móvil simulado sirve para comparar; **lo que vale es el
   móvil de David**, y si puede ser uno barato. Si baja de 50 fotogramas, primero se quitan bichitos y pétalos, luego brillos y por último el viento.

## Riesgos

| Riesgo | Qué se hace |
|---|---|
| Un móvil barato se queda sin memoria y se cierra | Lo de arriba; si la muestra ya va mal, se para |
| Animales nuevos sobre jaulas viejas durante días | Exterior y suelos de las 12 jaulas primero; adornos de cada jaula después |
| Un árbol tapa una puerta, un cartel o a la cuidadora | Ningún árbol nuevo más alto que el de hoy justo debajo de una puerta o un camino; foto de las 12 puertas |
| Camino pintado que no se pisa, o al revés | Sale del mapa por script, y con prueba |
| Las pruebas del mapa fallan | Las de `zoomap`, `caminos` y `recintos` deben pasar sin cambiarlas |
| Demasiado bonito para ver al animal | Suelos apagados, sombra bajo cada animal y foto a tamaño de móvil |

## Orden de trabajo

Cada paso funciona solo y lleva su guardado. No se sube nada.

0. **Las tres láminas del inventario,** quietas y sin tocar el juego: entrada, plaza y sabana. David elige vista y estilo, y se sigue con eso.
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
2. **Pingüinos: charca más grande y recinto más grande,** como en los zoos de verdad. Medidas y dibujo, en el inventario («Los pingüinos, a lo grande»). Es la **única jaula que cambia de
   tamaño**; ninguna se mueve de sitio.
3. **El muro gris, fuera:** setos y árboles.
4. **Mucha más vegetación y decoración,** mirando zoos de verdad. En el inventario («Más verde»).
5. **Río y cascada nueva, sí.** Solo para mirar.
6. **En el arco, el nombre del juego, igual en todos los idiomas:** «Zoo Esponji». Ya es así en los 18, de modo que basta un solo letrero.
7. **Mariposas y bichitos, solo decoración,** igual que las ardillas. Lo único suelto por el parque que se toca es el pavo real.
8. **Cuatro tableros con el mapa,** que abren el mismo mapa que el botón, sin «estás aquí» ni nada añadido. Ese mapa se pone al día con el parque nuevo y lleva a la **cuidadora 3D en
   pequeño** donde está el niño. Sitios, casos y estadísticas, en el inventario.

## Dudas para David

- **¿Qué vista?** La elige viendo la misma escena de tres formas.
- **¿Qué móvil manda?** Hace falta saber en cuál lo va a probar, y si hay a mano uno viejo o barato.
