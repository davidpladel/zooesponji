# El parque en 3D: estilo e inventario (propuesta)

> Escrito el 2026-12-25, sin Blender y sin tocar el juego. **David ha contestado a las dudas grandes el mismo día** (están en el borrador): curvas suaves,
> setos y árboles en vez de muro, mucha más vegetación, río y cascada, y los pingüinos a lo grande. El estilo y las piezas los verá en las láminas. Completa a `2026-12-25-parque-3d-design.md` (cómo se construye). Aquí está
> **qué hay dentro del parque y cómo se ve**. **David eligió el 2026-12-25 la vista B, la más tumbada,** y aprobó el estilo.
> Los sitios se calcularon con la vista de antes. Repetida la comprobación con la B: casi todos valen; los que no, en «Sitios que cambian con la vista B».

## La idea, en una frase

**Un parque de madera hecho a mano por alguien que quiere mucho a sus animales:** cada cosa útil tiene orejas, hocico o huella, y en cada zona hay un rincón que dan ganas de enseñar.

## Lo que se ha mirado

Nada descargado ni copiado: solo enlaces y lo aprendido. Todo lo del parque es diseño propio.

**Visto en fotos** (casi todas de visitantes, en Wikimedia; muchas, en pequeño)

| Sitio | Qué se ve | Qué nos llevamos |
|---|---|---|
| Pairi Daiza, [merendero](https://commons.wikimedia.org/wiki/File:L%27aire_de_pique-nique_%289785978693%29.jpg) | Quioscos de paja con la mesa dentro, sobre tarima, junto a un arroyo con piedras; losas irregulares | Comer es un sitio, no una mesa suelta: techo, agua y piedras |
| Pairi Daiza, [jardín del estanque](https://commons.wikimedia.org/wiki/File:2009-07-26_Paradisio_17.jpg) | Una terraza redonda metida en el agua, con mesa y taburetes; un pabellón de tejado azul verdoso; plantas bajas de color bordeando el paseo | Un solo acento de color fuerte por rincón y borde bajo de flores en los caminos |
| Pairi Daiza, [reino de Ganesha](https://commons.wikimedia.org/wiki/Category:Royaume_de_Ganesha) | Escaleras por las que baja agua; un tronco que parece un elefante | Las esculturas parecen encontradas allí, no puestas |
| [Bioparc de Valencia](https://commons.wikimedia.org/wiki/Category:Bioparc_Valencia) | Elefante de bronce en la entrada, puertas de bambú, termitero, baobabs entre rocas | La zona se reconoce por el material: bambú, roca, tierra |
| [Zoo de San Diego](https://commons.wikimedia.org/wiki/Category:Infrastructure_of_San_Diego_Zoo) | Una cara de león enorme sobre la entrada; animales de bronce a la altura de los niños; mesas bajo sombrillas; sendas estrechas entre plantas | Una figura grande y alegre manda en la entrada; sombra donde se come |
| Zoo de Singapur, [estatuas](https://commons.wikimedia.org/wiki/Category:Statues_in_the_Singapore_Zoo) y [parque](https://commons.wikimedia.org/wiki/Category:Singapore_Zoo) | Frutas gigantes en la hierba; carteles con forma de hoja; elefantes de piedra dentro del agua | Cosas pequeñas hechas grandes: gustan sin leer |
| Efteling, [Holle Bolle Gijs](https://commons.wikimedia.org/wiki/Category:Holle_Bolle_Gijs_%28Efteling%29) | Papeleras que son personajes con la boca abierta; cada una distinta | **La papelera puede ser lo más querido del parque** |
| [Papeleras con forma de animal](https://commons.wikimedia.org/wiki/Category:Animal-shaped_waste_containers) | Pingüino, conejo y perro, muy simples | Con cara y boca basta: se entiende al momento |
| [Setos con forma de elefante](https://commons.wikimedia.org/wiki/Category:Topiary_elephants) | Familias en fila, de grande a pequeño | Mejor un grupo con historia que una figura sola |
| [Zoos hechos en Animal Crossing](https://www.fandomspot.com/acnh-zoo-ideas/) | Camino claro entre setos bajos con flores; banco, farol y máquina de palomitas juntos; banderolas; flecha con un pez | **Se decora por grupitos de 3 a 5 cosas,** y el camino queda limpio |

En el Animal Kingdom solo se han visto [fotos pequeñas](https://commons.wikimedia.org/wiki/Category:Disney%27s_Animal_Kingdom): arcos de entrada comidos por las plantas y zonas muy distintas entre sí.

**Leído, no visto**

- Efteling: la primera papelera Gijs es de [1959](https://www.efteling.com/nl/blog/historie/20190329-holle-bolle-gijs) y nació porque los visitantes dejaban mucha basura.
- Animal Kingdom: la zona de África parece vivida (carteles pintados, [cestas, bicis y equipaje](https://wdwnt.com/2018/06/uniquely-disney-animal-kingdom-edition-part-i/)); en Asia hay
  [banderines de colores entre edificios](https://touringplans.com/blog/hidden-details-animal-kingdom/). Un resumen del buscador dice que los bancos cambian en cada zona; esa página (AllEars) no se pudo abrir.
- Dorfromantik, juego acogedor: [formas básicas bien colocadas](https://80.lv/articles/how-dorfromantik-expands-its-cozy-world-through-minimalist-design), una hoja de estilo desde el
  principio y cada pieza mirada desde el ángulo real del juego. Ante cada idea se preguntan si de verdad hace falta.

**No se ha podido ver bien:** bancos y farolas de Efteling, señales de Singapur y el interior de las tiendas y puestos.

## Guía de estilo

### Lo que hace que sea la misma familia que los animales

1. **Todo redondo y un poco gordito.** Bolas, tubos y tablas de canto suave, como los cuerpos. Ninguna punta ni línea perfecta: cada tabla, un poco torcida.
2. **La misma luz.** Las luces y la cámara de `comun-3d`, las de los animales: luz cálida arriba a la izquierda y sombra blanda en el suelo.
3. **Pocas partes y grandes.** Si a tamaño de móvil no se distingue, se quita. Detalle mínimo: 2 px del mundo.
4. **Un guiño de animal por pieza,** nunca dos: orejas, hocico, huella o rabito. Los animales de verdad llevan ojos vivos; **las cosas llevan ojos de botón o cerrados**, para que nadie las
   confunda con un animal que se cuida.
5. **Mate, sin brillos de plástico.** Solo brillan el agua, las farolas y el cristal del acuario.

### Lo que se repite en todo el parque

| Detalle | Dónde |
|---|---|
| **La huella redonda de cuatro dedos** | Tallada en bancos, postes y puente; en flores, como parterre |
| **Cuerda enrollada** en las uniones de la madera | Vallas, señales, puente, carritos |
| **Dos orejitas** en lo alto | Bancos, papeleras, macetas |
| **Toldo de rayas** crema y color de la zona | Carritos, tienda, sombrillas |
| **Borde bajo de flores** en grupos de 3 | Junto a caminos, nunca en fila continua |

### Color

Comunes, sacados del boceto aprobado: madera `#825632`, madera clara `#B08652`, camino `#E9CB92`, hierba `#84C45C`, agua `#56BEDE`, luz de farola `#FFEC96`.
Cada zona añade **un color suave para lo grande y otro vivo para lo pequeño**. El vivo no pasa de una décima parte de lo que se ve.

| Zona | Suave | Vivo | Madera y material |
|---|---|---|---|
| Entrada y ribera | Miel `#E8B45A` | Coral `#F2785C` | Tabla clara, cuerda, juncos |
| Plaza | Crema `#F4E3BF` | Rojo teja `#D9573F` | Madera media, piedra redonda |
| Cerezos | Rosa pálido `#F6C4D2` | Frambuesa `#D9577F` | Madera pintada de crema |
| Sabana y elefantes | Arena `#E3C173` | Naranja `#E8873A` | Troncos secos, lona, paja |
| Cascada | Verde agua `#9AD3C0` | Amarillo `#F5CB4B` | Piedra con musgo, tronco |
| Bosque y polo | Verde pino `#4F8F5B` | Rojo bufanda `#D8483E` | Pino oscuro; junto al polo, azul hielo |
| Rincón del mar | Azul claro `#A9D8E8` | Amarillo boya `#F6C643` | Tabla blanqueada, cuerda gorda |
| Selva y bambú | Verde musgo `#6FA35A` | Farolillo `#F08A3C` | Bambú, piedra con musgo |
| Leones, cabras y tienda | Dorado `#E9B949` | Rojo teja `#D9573F` | La de la plaza |
| Pradera | Lila `#C9B4E3` | Amarillo pollito `#FFD95A` | Valla pintada, lana, juncos |
| Granja | Trigo `#EACB7A` | Rojo granero `#C94B3B` | Tablones, heno, hojalata mate |

### Tamaños

La cuidadora mide 36 px. **Sentarse:** 7–8 (asiento). **Papelera y maceta:** 20, a la cintura. **Señales y farolas:** 38–44. **Lo único que pasa de 60** es una pieza estrella por zona, y siempre
con sitio libre alrededor. Nada mide como un animal de al lado: así no compite.

### Lo que se evita

- Blanco y negro puros, colores de neón y suelos más vivos que los animales.
- Letras. Solo las que ya existen (nombres de zona, de jaula y del arco), en todos los idiomas.
- Logotipos, marcas, comida de marca y personajes que recuerden a los de otros parques.
- Filas de cosas iguales, objetos sueltos en mitad de la hierba y piezas a la misma distancia.
- Que un adorno parezca un botón: nada de brillos que laten, flechas ni saltitos si no se puede tocar.

## Inventario

**Prioridad:** 1 imprescindible, 2 bonita, 3 extra. **Tamaño:** ancho × alto en px. «Cuántas» son las nuevas del reparto; las de prioridad 3 sin número no tienen sitio todavía.
Todo es de adorno salvo el tablero del mapa, que lo ha pedido David. Los bichitos tampoco se tocan (decidido por él).

### Descanso

| Pieza | Idea | Tamaño | Dónde | Cuántas | ¿Se mueve? | P |
|---|---|---|---|---|---|---|
| **Banco con orejas** | Medio tronco y un respaldo con las orejas de un animal: león, panda, pato o cerdito. De lejos, alguien tumbado esperándote | 34×18 | Todas las zonas | 11 y los 7 de hoy | No | 1 |
| Mesa seta | Tronco cortado y cuatro taburetes que son setas | 44×26 | Plaza, mar y granja | 3 | No | 2 |
| Sombrilla girasol | La flor da la sombra; el tallo es el palo | 40×46 | Con dos de las mesas | 2 | Se mece | 2 |
| Banco abrazo | Banco curvo que rodea un árbol | 52×24 | Selva | 1 | La copa | 2 |
| Columpio de cerezos | Banco colgado con cuerdas de una rama florida | 40×44 | Cerezos | 1 | Balanceo lento | 2 |
| Manta de merienda | Cuadros, cesta y una manzana mordida | 32×16 | Cerezos | 1 | No | 2 |

### Limpieza y agua para beber

| Pieza | Idea | Tamaño | Dónde | Cuántas | ¿Se mueve? | P |
|---|---|---|---|---|---|---|
| **Papelera tragona** | Barril de madera con cara y **la boca abierta de par en par**: león, panda, cerdito, pingüino y pato. El mismo barril con cinco caras. Los mofletes, llenos | 16×20 | Junto a cada banco o puesto | 15 | Extra: mastica de tarde en tarde | 1 |
| **Fuente trompita** | Un elefantito de piedra echa el hilo de agua por la trompa a un cuenco, y abajo hay **otro cuenco bajito para Luna** | 18×24 | Cada zona larga | 5 | Hilo de agua | 1 |

### Luz

| Pieza | Idea | Tamaño | Dónde | Cuántas | ¿Se mueve? | P |
|---|---|---|---|---|---|---|
| **Farola campanilla** | Poste de madera que se curva como un tallo; la luz es una flor colgada boca abajo | 22×44 | Donde las 59 de hoy (dos suben a y 1104) | 59 | La flor se mece | 1 |
| Guirnalda de farolillos | Cuerda entre dos postes con farolillos redondos de papel, cada uno con unas orejitas | 70×34 | Cerezos y selva | 2 | Ola suave | 2 |
| Setas de luz | Tres setas gorditas con lunares claros | 14×12 | Cascada, bosque y selva | 5 | No | 2 |
| Farola con bufanda | La de siempre, con una bufanda roja: cerca del polo hace frío | 22×44 | Junto a los pingüinos | 1, sobre una de hoy | El fleco | 3 |

### Señales sin letras

| Pieza | Idea | Tamaño | Dónde | Cuántas | ¿Se mueve? | P |
|---|---|---|---|---|---|---|
| **Poste de flechas** | Tablas torcidas; en cada una, un dibujo tallado: acacia, copo, pez, cerdito, bambú | 26×38 | Entrada | 1 | No | 1 |
| **Huellas en el camino** | Pisadas de cada animal hundidas en la tierra, que llevan **desde el camino grande hasta su puerta**. Se siguen sin leer | 8×8 | Los 12 ramales | 6 por jaula | No | 1 |
| **Tablero del mapa** | Tejadillo y el mismo mapa del botón, sin añadirle nada (David no quiere un «estás aquí») | 28×34 | Entrada, cascada, mar y granja | 4 | No | 1 |
| Banderola | Tela del color de la zona con la silueta de su animal | 12×40 | Plaza, sabana y mar | 6 | Ondea | 2 |
| Carteles de zona | Los tres de hoy, con su texto, más un dibujo grande: acacia, copo o espiga | 24×26 | Donde están | 3, los de hoy | No | 1 |
| Cuánto mides | Tabla con las alturas de pingüino, panda, elefante y jirafa | 18×62 | Sabana | — | No | 3 |

### Puestos y carritos

| Pieza | Idea | Tamaño | Dónde | Cuántas | ¿Se mueve? | P |
|---|---|---|---|---|---|---|
| Carrito de helados | Toldo de rayas y, encima, un cucurucho gigante con dos bolas y orejitas | 40×44 | Plaza | 1 | El toldo | 2 |
| Globos | Un racimo atado a un cubo: elefante, pato, panda y corazón | 22×46 | Plaza | 1 | Suben y bajan | 2 |
| Carrito de flores | Una carreta que rebosa macetas; asoma una abeja dormida | 38×32 | Al lado de la tienda | 1 | La abeja respira | 2 |
| Palomitas | Máquina de madera y cristal con una nube de palomitas | 30×40 | Al lado de la tienda | 1 | No | 3 |

### Mirar de lejos

| Pieza | Idea | Tamaño | Dónde | Cuántas | ¿Se mueve? | P |
|---|---|---|---|---|---|---|
| Mirador | Tarima con dos escalones, barandilla de cuerda y tejadillo de hojas | 60×34 | Cascada | 1 | No | 2 |
| Prismáticos | Sobre un poste **a la altura de los niños,** con un escalón y una mariposa posada | 10×22 | Cascada, sabana y mar | 3 | La mariposa | 2 |
| Casa del árbol | Una cabaña torcida entre ramas, escalera de cuerda y una luz en la ventana | 56×80 | Bosque | 1 | Humito | 2 |

### Jardín

| Pieza | Idea | Tamaño | Dónde | Cuántas | ¿Se mueve? | P |
|---|---|---|---|---|---|---|
| **Parterre huella** | Una huella enorme plantada con flores; **la firma del zoo**, y también se verá en el mapa | 64×44 | A los lados de la plaza y en la pradera | 3 | Racha de viento | 1 |
| **Matas de flores** | Tres mezclas, con el color de cada zona | 22×12 | Todas | 20 y las de hoy | Viento | 1 |
| **Maceta animal** | Pato o elefante de barro; las flores son su peinado | 16×20 | A los lados de entradas y puestos | 11 | El peinado | 1 |
| Seto elefante y seto pato | Recortados y gorditos, con una rama rebelde | 42×34 y 30×26 | Entrada, elefantes y pradera | 2 y 2 | No | 2 |
| Seto jirafa | Cuello larguísimo y una flor en la boca | 28×56 | Ribera y sabana | 2 | No | 2 |
| Arco de flores | Se pasa por debajo para entrar en los cerezos | 56×54 | Entrada del bucle | 1 | Pétalos | 2 |
| Piedras redondas | Con musgo o arena según la zona | 20×12 | Varias | 4 | No | 2 |

### Estatuas y juegos

| Pieza | Idea | Tamaño | Dónde | Cuántas | ¿Se mueve? | P |
|---|---|---|---|---|---|---|
| **Fuente del león** | La de la plaza: el león de siempre, ahora de piedra clara, y el agua le sale de la melena | La de hoy | Plaza | 1, la de hoy | Agua | 1 |
| Patitos en fila | Mamá pata y tres patitos de piedra; el último mira hacia otro lado | 52×12 | Entrada | 1 | No | 2 |
| Ballena de piedra | Sonríe con los ojos cerrados y echa un chorrito en forma de corazón | 48×30 | Junto al acuario | 1 | Chorro | 2 |
| Banco concha | Una concha abierta donde caben dos | 34×18 | Junto a la ballena | 1 | No | 2 |
| Tobogán elefante | Se sube por el rabo y se baja por la trompa | 54×44 | Bosque | 1 | No | 2 |
| Muelle pollito | Balancín de muelle con cara de susto | 22×22 | Bosque y pradera | 2 | Bamboleo suave | 3 |

### Rincones de aventura y casitas

| Pieza | Idea | Tamaño | Dónde | Cuántas | ¿Se mueve? | P |
|---|---|---|---|---|---|---|
| Tienda de exploradores | Lona, farol, mapa y una mochila de la que asoma un plátano | 52×40 | Sabana | 1 | La lona | 2 |
| Jeep cebra | Un todoterreno redondito pintado a rayas, con barro en las ruedas | 52×32 | Sabana | 1 | No | 2 |
| Trineo | Con un cojín, una bufanda y un pez de peluche | 30×16 | Cerca del polo | 1 | No | 2 |
| Casita de pájaros | Tres colores; en una vive alguien que se asoma | 12×34 | Entrada, bosque, cerezos y otras | 8 | Asoma un pajarito | 2 |
| Hotel de bichos | Casita con piñas, cañas y una mariquita en el balcón | 24×28 | Cascada | 1 | No | 3 |

### Cosas de la cuidadora

Cuentan que aquí alguien cuida de verdad. Siempre juntas y a medio usar.

| Pieza | Idea | Tamaño | Dónde | Cuántas | ¿Se mueve? | P |
|---|---|---|---|---|---|---|
| **Carretilla** | Heno, zanahorias y un sombrero olvidado encima | 28×18 | Granja | 1 | No | 1 |
| **Balas de heno** | Dos apiladas y otra mordisqueada | 24×16 | Granja y pradera | 3 | No | 1 |
| **Cubos** | Dos, uno con peces y otro con manzanas | 18×10 | Granja | 1 | No | 1 |
| Regadera | De hojalata mate, con una flor dentro | 12×10 | Granja | 1 | Gota | 3 |
| Botas de agua | Con flores plantadas dentro | 10×10 | Clínica y establo | — | No | 3 |
| Molino de viento | Bajito y con aspas de tela de cuadros | 44×74 | Granja | 1 | Giran despacio | 2 |

### Agua y bichitos

| Pieza | Idea | Tamaño | Dónde | Cuántas | ¿Se mueve? | P |
|---|---|---|---|---|---|---|
| **Puente de entrada** | El del borrador, con una huella tallada en cada poste | 48 de ancho | Entrada | 1 | No | 1 |
| Barquita amarrada | Verde, con un remo y un pato dormido dentro | 38×18 | Río | 1 | Sube y baja | 2 |
| Puentecito de tronco | Sobre el arroyo que sale de la cascada | 44×18 | Cascada | 1 | No | 2 |
| Mariposa, abeja, libélula, pez que asoma | Los del borrador: cinco a la vez como mucho | 6–10 | Flores y agua | 5 | Sí | 2 |
| Rana y tortuga | Rana en un nenúfar; tortuga al sol en un tronco | 10×8 | Río y cascada | — | Parpadean | 3 |

## Reparto por zonas

138 piezas nuevas, 81 de ellas del primer lote. **Comprobado con un programa sobre el mapa de hoy:** todas apoyan en césped libre (la barca, en el río; el arco de flores, a los lados del
camino), ninguna choca con un árbol, farola o banco ni tapa una puerta, un cartel redondo o más de 10 px de camino, y ninguna entra en una jaula. La excepción es lo alto del arco de flores, que se
pasa por debajo. El programa no mira los suelos nuevos ni las huellas, y no sustituye a verlo en pantalla.

Entre paréntesis, el punto de apoyo (x,y) en el mapa.

| Zona | Carácter | **Rincón para enamorarse** | Qué lleva |
|---|---|---|---|
| **Entrada y ribera** | Te estaban esperando | **La barquita:** amarrada junto al puente, con un pato dormido | Barca (880,1140); bancos (700,1176) y (868,1176); papelera (732,1176); flechas (716,1102); mapa (820,1100); macetas (752,1180) y (818,1180); setos elefante (640,1180), pato (930,1180) y jirafa (1120,1180); patitos (600,1092); casita (470,1180); matas (600,1180), (980,1180), (860,1090), (670,1092) y (340,1180) |
| **Plaza** | Fiesta tranquila | **La fuente del león** entre cuatro banderolas, con globos y helados en las esquinas | Globos (640,622); papeleras (680,612), (688,808) y (908,808); fuente de beber (636,668); banderolas (750,590), (834,590), (750,838) y (834,838); parterres huella (530,752) y (1130,662); helados (648,804); mesa (950,800) y sombrilla (950,812); macetas (632,752) y (958,752); matas (524,640) y (1140,760) |
| **Cerezos** | El sitio más romántico | **El columpio** entre cerezos, bajo farolillos y pétalos | Columpio (712,216), en el sitio de dos flores rosas; guirnalda (712,176); manta (712,252); arco de flores (640,268); banco (838,256); papelera (598,250); casita (836,140); mata (606,120) |
| **Sabana y elefantes** | Una expedición | **El campamento:** tienda, jeep cebra y prismáticos | Tienda (120,170); jeep (84,240); banderola (160,238); prismáticos (200,240); seto jirafa (100,104); piedra (52,190); fuente de beber (448,266); papeleras (528,270) y (1178,268); seto elefante (1080,350); banco (1150,268); maceta (900,268); matas (200,120), (60,110) y (826,180) |
| **Cascada** | El final del paseo | **El mirador** frente a la cascada, con un trocito de arcoíris en la espuma | Mirador (1500,262); prismáticos (1540,262); mapa (1590,266); puentecito (1640,264); papelera (1710,262); banco (1740,262); setas (1440,240); hotel de bichos (1440,190); piedra (1420,140); matas (1450,262) y (1800,262) |
| **Bosque y polo** | Un secreto entre árboles | **La casa del árbol** y su pueblo de casitas de pájaros, detrás de los pingüinos | Casa (250,424); casitas (190,420), (206,430) y (300,428); setas (134,428) y (286,430); tobogán (344,424); muelle (96,428); banco (160,350); papelera (188,350); fuente de beber (392,360); trineo (160,420); mata (386,428) |
| **Rincón del mar** | Vacaciones | **La ballena** que echa un corazón de agua | Ballena (232,770); concha (180,772); banderola (290,772); papelera (156,772); mapa (376,752); macetas (204,940) y (276,940), a los lados de la entrada; banco (300,960); mesa (376,1006) y sombrilla (376,1018); prismáticos (150,1020); piedra (100,860); mata (380,740) |
| **Selva y bambú** | Fresco y callado | **El banco que abraza al árbol,** con farolillos y setas de luz | Banco abrazo (840,990), que lleva su propio árbol; guirnalda (850,940); setas (872,1010) y (832,1004); papeleras (880,850) y (470,800); casita (900,1020); bancos (500,800) y (1140,806); fuente de beber (1100,804); macetas (560,810) y (536,812); piedra (500,1030); matas (700,1030) y (1140,1030) |
| **Leones, cabras y tienda** | El mercadillo | **El carrito de flores** con la abeja dormida | Carrito (844,504); palomitas (850,546); maceta (752,480) |
| **Pradera** | Siesta y viento | **La gran huella de flores** entre hierba alta | Parterre (1540,400); banco (1660,420); papelera (1690,420); seto pato (1720,430); muelle (1420,440); casita (1300,360); heno (1300,460); mata (1440,350) |
| **Granja** | Huele a pan | **El molino** de aspas de cuadros, con el heno y la carretilla | Molino (1480,1010); heno (1430,1000) y (1444,1010); carretilla (1410,1020); cubos (1530,1010); regadera (1510,1020); mapa (1550,1036); mesa (1300,1000); banco (1730,970); papeleras (1760,970) y (1306,716); fuente de beber (1520,718); casita (1350,1010); maceta (1460,716); matas (1600,1020) y (1300,940) |

### Ritmo: dónde no se pone nada

Contado con la vista de antes (400×180 px del mundo); con la B se ven unos 400×265, así que saldrán más a la vez. En una pantalla caen **5 piezas nuevas de media y 18 como mucho**, en la entrada. En 498 de los 5.952 encuadres probados no cae ninguna: es a propósito. A eso se suman los
árboles y arbustos de «Más verde».
Se dejan libres, solo con hierba y viento:

- el lado de la ribera de x 1160 a 1560, con el río delante;
- la pradera de x 1560 a 1800, arriba (y de 330 a 390);
- el sur de la granja, de x 1630 a 1780 (y de 980 a 1040);
- la hierba al oeste del acuario;
- **la tierra de la plaza y todos los caminos.** Ahí solo están la fuente, las huellas y la gente.

El este de arriba (x de 1560 a 1810) queda libre de piezas porque es el sitio de la cascada.

**La regla del paseo:** rincón, claro, rincón. De un rincón se ve asomar el siguiente, nunca dos enteros a la vez.

### Sitios que cambian con la vista B

Con la B, lo alto tapa más suelo por detrás (alto ÷ 0,68). Repetido el 2026-12-25 el programa del reparto con esa medida, **127 de las 138 piezas siguen valiendo y 11 no**:

| Pieza | Punto de hoy | Qué pasa |
|---|---|---|
| **Tablero del mapa de la entrada** | (820,1100) | Tapa 22 px de camino. **No hay hueco cerca entre el camino y el río:** buscarle sitio al sur del puente |
| Poste de flechas | (716,1102) | Tapa 26 px de camino; mismo problema |
| Banderolas de la plaza | (750,838) y (834,838) | Tapan 21 px de camino |
| Maceta, papelera y fuente de la granja | (1460,716), (1306,716) y (1520,718) | Tapan de 17 a 21 px de camino |
| Globos | (640,622) | Se montan 22 px en la jaula de los leones |
| Banco de los cerezos y fuente de la sabana | (838,256) y (448,266) | Se montan 9 o 10 px en la jaula de detrás |
| Seto jirafa de la sabana | (100,104) | Su cabeza se sale por arriba del parque |

- **De las 199 plantas de «Más verde», 12 no valen:** se corren o se quitan al colocarlas. Contando árboles de 60 y 46 px de alto.
- **Farolas de hoy que pasan a molestar:** (936,320), (1248,320) y (216,720) rozan un cartel o una puerta; otras cinco se montan 17 px en una jaula. Con la B quizá haya que bajar su altura.
- **La clínica** (suponiendo que mida lo mismo que su hueco, 64 px) taparía los 30 px de abajo de la jaula de las cabras, por su esquina izquierda (la puerta queda libre). Mirarlo
  antes de modelar la fachada: quizá tenga que ser más baja. **La tienda**, con la misma suposición (80 px), taparía 32 px del camino de detrás.
- Los árboles que ya hoy tapan camino o jaula (26 de 50) taparán más. Se revisan al cambiarlos por los nuevos.

Todo esto son cuentas con rectángulos: falta verlo en pantalla. Se recolocan al poner cada pieza, repitiendo el programa.

## Los tableros del mapa (decidido por David el 2026-12-25)

Para el niño que no ve el icono de arriba. Al tocar un tablero sale **exactamente el mismo mapa que con el botón** (`PlanScene`): ni marca «estás aquí», ni mapa distinto, ni nada nuevo dentro.

**Dónde:** cuatro, uno en cada punta del parque y lejos del tablón de votar, que está en la plaza. Sitios comprobados con el programa del reparto.

| Tablero | Punto de apoyo | Nombre en las estadísticas |
|---|---|---|
| Entrada, pasado el puente | (820,1100); hay que moverlo por la vista B | `tablero/entrada` |
| Cascada, arriba a la derecha | (1590,266) | `tablero/cascada` |
| Rincón del mar, cerca del acuario | (376,752) | `tablero/mar` |
| Granja, abajo a la derecha | (1550,1036) | `tablero/granja` |

**Cómo es:** 28×34 px, un cartel con tejadillo verde y un mapa dibujado: hierba, camino, río y tres caritas de animal. Sin letras ni marcas. No se confunde con el de votar, que es de madera, sin tejado y
con papeles clavados. **Para que se vea que se toca**, el mapa del cartel lleva los colores del botón de arriba y da un saltito cada pocos segundos cuando la cuidadora está cerca. Es el único mueble que
se mueve así. La zona de toque, de 44 px de pantalla como poco.

| Caso | Qué pasa (propuesta) |
|---|---|
| Tocarlo, de lejos o de cerca | El mapa sale al momento, sin tener que ir andando |
| Pasar por delante | Nada: solo se abre al tocarlo |
| A caballo | Se abre y sigue montada, como con el botón |
| El caballo está volviendo solo al establo | No se abre, igual que hoy con el botón |
| Cerrar | Sigue donde estaba. Elegir un sitio la lleva allí, como hoy |
| Tutorial o lección | No se abre: manda la mano guía |
| Pantalla baja | El mapa ya se adapta; comprobar que el tablero no queda bajo los botones |
| Partida vieja | Nada que guardar. Abrirlo desde un tablero también apaga el latido del botón |

**Estadísticas (Matomo).** Se sigue usando `plano-abre`, ahora con nombre, siguiendo los 7 pasos de `game/README.md`:

| Acción | Nombre | Cuándo |
|---|---|---|
| `plano-abre` | `boton` o `tablero/<zona>` | Se abre el mapa. Sin nombre: versiones anteriores |

El aviso `plan-opened` lleva de dónde viene; cambian su traducción y su prueba, y el apartado del mapa en `resumen.mjs`. `plano-va` y `plano-cierra`, igual.

**Pruebas:** una por cada caso de la tabla y una por cada tablero, con su nombre en las estadísticas.

**Cómo quedó (2026-12-29):** se tocan los cuatro y abren el mapa, en el zoo grande con la vista nueva (`readMapBoards` en `core/penSigns.ts`). Los nombres salen de en qué punta del parque está cada uno.
Pruebas en `penSigns.test.ts`, `analyticsEvents.test.ts` y `david-s25.spec.ts`. El saltito cuando la cuidadora está cerca (`boardHop`, en `core/park3d.ts`), hecho el 2026-12-30: 4 px cada 3,5 segundos, y ninguno con «reducir movimiento».

### El mapa, al día con el parque

- **El dibujo se rehace con el parque nuevo:** caminos en curva, río, puente, setos, recinto grande de los pingüinos y edificios. Hoy sale solo de las casillas, así que las jaulas y el agua se ponen al día
  al cambiar el mapa; las curvas, el puente y los colores hay que dibujarlos. Tocar un sitio o un camino sigue funcionando igual.
- **La cuidadora 3D, en pequeño, en el sitio exacto donde está.** Hoy se pinta el muñequito de siempre, con un aro amarillo que late y, a caballo, el caballo de lado debajo.
- **Propuesta:** cabeza y hombros con el sombrero, de unos 40 px de pantalla (los iconos miden 36 como poco), con borde claro para que destaque. Se queda el aro. A caballo, la misma cabeza sobre el
  caballo 3D de lado, con el aspecto del que monta.
- **Sin tapar iconos:** los iconos ya se separan entre sí; se añade la cuidadora como sitio fijo y se apartan ellos. Ella nunca se mueve de su punto ni recibe toques.

## Más verde

David pide «mucha más vegetación». En los zoos mirados, el verde no está suelto en la hierba: **tapa los bordes, da sombra al camino y hace de fondo de las jaulas** (setos y árboles detrás de los
pingüinos de [Colonia](https://commons.wikimedia.org/wiki/File:Zoo_Koeln_Pinguinanlage_Spheniscus_humboldti.jpg), sendas estrechas entre plantas en San Diego).

| Pieza | Hoy | Nuevas | Dónde |
|---|---|---|---|
| Árboles altos y medianos | 41 | **49** | Junto al borde del parque y en grupos de 2 o 3 en el césped |
| Arbustos redondos | 14 | **97** | Al pie de los árboles y delante del seto |
| Hierba alta y helechos | — | **28** | Entre arbustos |
| Juncos | — | **25** | Las dos orillas del río |
| Seto del borde | 256 tramos de muro | Los mismos tramos, en seto | Todo el contorno, con flores sueltas |

- **199 plantas nuevas**, además de las matas y macetas del reparto. Una pantalla lleva unas 5 de media y 22 como mucho, en el borde y junto al río.
- **Por zonas:** acacias y hierba seca en la sabana; pinos en el bosque y el polo; bambú y hoja grande en la selva; cerezos en su jardín; frutales y girasoles en la granja; sauces y juncos en el río.
- **Tres alturas siempre juntas:** árbol, arbusto y flor. Un árbol solo parece olvidado.
- Los claros siguen libres. Ningún árbol tapa puerta, cartel, rincón ni más de 10 px de camino, comprobado con el mismo programa.
- Son los modelos de árbol, arbusto y junco del borrador, repetidos, volteados y con dos tonos: casi no suben la memoria. Lo que hay que medir es la fluidez con tantas copas moviéndose.

Las 199 posiciones y el programa están en la carpeta de notas de estas sesiones (`verde.json`, `sitios.cjs`, `reparto.cjs`), fuera del repo. Son un punto de partida: se retocan a ojo.

## Los pingüinos, a lo grande

**Visto en fotos:**

- [Edimburgo](https://commons.wikimedia.org/wiki/File:Edinburgh_Zoo_-_penguins_-_geograph.org.uk_-_2371279.jpg): el agua ocupa media foto, con muchos nadando a la vez; una playa curva en rampa por
  la que entran y salen andando; rocas detrás y árboles al fondo. La cuidadora, en medio de todos.
- [Colonia](https://commons.wikimedia.org/wiki/File:Zoo_Koeln_Pinguinanlage_Spheniscus_humboldti.jpg): agua turquesa, una roca grande dentro, playa de arena y un muro de piedras **lleno de huecos para los nidos**.
- [Loro Parque](https://commons.wikimedia.org/wiki/File:Pinguinanlage_im_Loro_Park.jpg): nieve con el borde redondeado sobre el agua y rocas en escalones, con pingüinos en cada altura.

**Leído:** la charca de la [playa de los pingüinos de Londres](https://londonzoo.org/chill-out-penguin-beach-summer) tiene unos 1.200 m², y la nueva se hizo
[cuatro veces mayor](https://www.tntmagazine.com/archive/new-penguin-pool-at-london-zoo) que la anterior (datos del buscador).

| | Hoy | Propuesta |
|---|---|---|
| Recinto | 256×176 px (x 80–336, y 480–656) | **320×224 px** (x 80–400, y 432–656): crece hacia arriba y hacia la derecha |
| Por dentro | 14×9 casillas | 18×12: **un 70 % más de sitio** |
| Charca para nadar | 48×48 px | **144×128 px** (x 224–368, y 496–624): **8 veces más agua**, un tercio del recinto |
| Nadan a la vez | Dos, por turnos | Los que quieran, hasta los cinco |

- **La puerta, el cartel y el camino se quedan donde están.** El sitio nuevo es césped libre; solo hay que quitar un árbol (376,544). El bosque se ha recolocado encima.
- **Cómo es:** a la izquierda y delante, playa de nieve en curva; a la derecha, el agua, con una placa de hielo flotando para subirse; al fondo, rocas nevadas en escalones con tres huecos de nido, la
  cascada de hielo cayendo a la charca y pinos. Un **tobogán de hielo** de las rocas al agua, de adorno: les pega a los que ya resbalan de barriga.
- **Simulado con el código del juego** (15 minutos de juego, tres veces, solo con el agua nueva y sin las rocas): con tope de cinco, hay tres o más nadando dos tercios del rato, y los cinco a la vez entre
  un 6 y un 11 %. No se pisan y siempre encuentran orilla para salir.
- **Al construirlo:** cambian el mapa (`make-zoo-map.mjs`), `share` y `atMost` en `looks3d.ts`, el dibujo del plano y la charca. **Las cuatro pruebas de «la charca de los pingüinos» (`swim.test.ts`) tienen escritas las medidas de hoy y el tope de dos:** hay
  que ponerlas al día porque David ha cambiado la regla, no para que pasen; decírselo entonces. Mirar también una partida guardada antes: la cuidadora no puede aparecer encima de la valla nueva.
- **Con la vista B cabe entero en la pantalla** (se ven de 235 a 303 px de alto). La charca, 144×128 en el mapa, se verá de 144×87.

## Cuántas piezas y cuánto pesan

| | Modelos en Blender | Dibujos | Copias en el parque | Memoria, calculada |
|---|---|---|---|---|
| **Primer lote** | 12 | 26 | 81 | 0,27 MB |
| Rincones y extras | 33 | 36 | 57 | 0,8 MB |
| **Todo lo que está en el reparto** | **45** | **62** | **138** | **unos 1,1 MB** |

- Al doble de tamaño y **sin medir**: sale de sumar los rectángulos de la tabla. Caben todas en una lámina de 1024×1024 (4 MB) o en el hueco de la de 2048 del borrador, que ya contaba 16 MB. **El peso no
  está en los adornos, sino en el suelo y en los animales.**
- Aparte van farola, puente, arco, fuente, árboles y vallas, que ya estaban en el borrador; las 12 huellas del camino; y los pocos dibujos de más de lo que se mueve (chorros, molino, pajarito).
- Casi todo se mueve balanceando la misma imagen, así que no gasta más memoria. Como mucho, **tres cosas con movimiento propio por pantalla**.

### El primer lote: con esto ya queda bonito

Banco con orejas, papelera tragona, fuente trompita, poste de flechas, tablero del mapa, maceta animal, matas, parterre huella, banderola, carretilla, heno y cubos. **81 copias por todo el parque**,
más la farola campanilla y las huellas del camino. Van detrás del suelo, los caminos, el puente y los árboles del borrador.

**Después, un rincón cada vez,** por este orden: entrada, plaza, cerezos, sabana, cascada, mar, bosque, granja, selva, pradera y tienda. Cada uno queda acabado por sí solo: si se para a la mitad, no se nota.

## Las tres láminas para David

Imágenes quietas, sin tocar el juego, **antes de construir nada**. Van solo al repo privado (`art-work/parque-3d/laminas/`).

**Hechas,** primero con la vista A y después con la B (`estilo-b-*.png`), que es la elegida: animales y piezas vistos desde 24°, y el suelo al 68 % de alto.
**Encuadre:** 400 px del mundo a lo ancho, lo que se ve en un móvil apaisado. A lo alto, 180 con la A y unos 265 con la B. Se sacan a 1600×720, y una copia al tamaño del móvil para juzgar de verdad.
**En las tres:** la cuidadora (36 px), animales ya hechos con su tamaño real en el juego y la misma luz.

| Lámina | Encuadre en el mapa | Qué sale | Qué tiene que decidir David |
|---|---|---|---|
| **1. La entrada** | x 584–984, y 1020–1200 | Abajo, el arco con flores y el nombre; el puente y la cuidadora cruzándolo; el río con la barquita y el pato dormido; bancos, papelera de león, macetas; setos de elefante y de pato; patitos de piedra; flechas y mapa al otro lado | Si da ganas de entrar; formas, madera y color. En las láminas el arco está al norte del puente |
| **2. La plaza** | x 592–992, y 640–820 | La fuente del león en el centro; los cuatro bancos con orejas distintas; papeleras de panda y cerdito; carrito de helados; mesa bajo el girasol; fuente trompita; farolas campanilla; dos visitantes de hoy y la cuidadora | Si con tanto adorno y verde sigue estando limpia |
| **3. La sabana y su campamento** | x 30–430, y 80–260 | A la derecha, media jaula con valla nueva, acacia, puerta y cartel redondo; dentro, jirafa, cebra y gacela; a la izquierda, la tienda, el jeep cebra, la banderola y los prismáticos | Si la jaula y lo de fuera son del mismo sitio, y si **al animal se le sigue viendo lo primero** |

La sabana y no los leones porque enseña más: tres especies de alturas muy distintas y el rincón con más carácter. La primera jaula que se construye puede seguir siendo la de los leones.

**Cada lámina está bien si:** entornando los ojos se ve antes al animal o a la cuidadora que los adornos; se sabe qué es cada cosa sin explicarla; y a tamaño de móvil no hay ninguna mancha rara.

## Ideas de tocar, para que David elija

**Sí de David a las cinco (2026-12-28), pero cuando todo lo demás esté hecho y el juego esté bien.** Cada una llevaría sus estadísticas y sus pruebas. De más a menos recomendada:

1. **Papelera tragona:** al tocarla mastica, eructa bajito y sonríe.
2. **Prismáticos:** la cámara vuela un momento hasta un animal y vuelve.
3. **Fuente trompita:** Luna se acerca y bebe.
4. **Tobogán y columpio:** la cuidadora se tira o se balancea una vez.
5. **Carrito de helados:** regala un cucurucho de adorno. Se cruza con la heladería de la votación (idea de Susana): decidirlo junto.

El **tablero del mapa** ya está pedido y se hace aparte, con sus pruebas y estadísticas: abre el mismo mapa que el botón.

**Riesgo de dejarlos solo de adorno:** muchos niños tocarán el carrito y los prismáticos y no pasará nada. Por eso no llevan nada que parezca un botón.

## Dudas para David

Con recomendación; ninguna frena las láminas.

1. **¿Papeleras con cara?** Recomiendo que sí: es la pieza con más gracia y la que más se repite.
2. **¿Bancos con orejas de cada animal,** o todos iguales? Recomiendo cuatro distintos.
3. **¿Helados y palomitas?** Recomiendo helados y flores; las palomitas, solo si le gustan.
4. **¿Una estatua de Luna?** No está en el reparto. Podría ir junto a la fuente trompita, cuando esté hecha en 3D.
