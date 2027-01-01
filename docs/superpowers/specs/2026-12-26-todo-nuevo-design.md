# 2.14.0 con todo nuevo

**Estado: publicado en la 2.14.0.** Quedan comprobaciones tras la publicación. Ver el [plan de la 2.15.0](../plans/2027-01-01-version-2-15.md). Las notas fechadas recogen la preparación.

Fecha del diseño: 2026-12-26.

David, 2026-12-26: «vamos a hacer ya la 2.14 con la de nuevos gráficos, así que los test tienen que cambiarse en coherencia con TODO lo nuevo,
no puede haber ya NADA de diseño, ni figuras, ni del juego que sean de la antigua versión que se vea en el juego, todo tiene que ser nuevo».

## Qué significa

1. **La 2.14.0 lleva los gráficos nuevos.** Las dos ramas se juntan, en local, cuando cada una esté en verde.
2. **La vista nueva y el zoo grande se encienden para todos** en esa versión, cuando no quede nada antiguo a la vista.
3. **Ningún dibujo antiguo como reserva.** Mientras se carga una hoja, o si falla, se espera, se deja la última figura nueva o no se enseña. Nunca el dibujo viejo.
   En GitHub no están los dibujos: allí las pruebas siguen con lo que haya.
4. **Las pruebas se cambian** para comprobar lo nuevo, sin exigir menos. Las que solo miraban un dibujo antiguo pasan a mirar el nuevo.
5. **Los avances de los niños no se tocan:** una partida vieja se abre igual, con sus monedas, animales y jaulas.
6. **Los emojis también son antiguos** cuando hacen de dibujo del juego: cambian de aspecto en cada móvil y desentonan. Se quedan solo dentro de una frase escrita.

**David, 2026-12-28:** «los animales viejos ya no tienen que salir en ningún momento». Vale también para los segundos en que cargan los nuevos.

## Mientras carga un animal (bloque 4, 2026-12-29)

**Qué se ve: su figurita.** Es el mismo animal nuevo, quieto y pequeño, en su sitio y casi de su tamaño. Un niño que no lee ve a su animal desde el primer momento; ni huecos, ni relojes, ni siluetas que entender.

| Momento | Qué se ve |
|---|---|
| Llega de golpe a una jaula, o vuelve a una cuya hoja se soltó | La figurita, y el bueno en cuanto llega su hoja |
| La hoja falla | La figurita. Se vuelve a pedir sola: en la jaula, cada 10 s; en las ventanas y los leones, cada 3 s, solo mientras hace falta |
| Comer, baño, camilla y cura | Lo mismo. En el baño, la figurita sale limpia hasta que llega la hoja con el barro |
| Peanas de la tienda | El retrato de siempre; sin él, la figurita; sin ella, la peana vacía con su precio |
| También fallan las figuritas | Nada en su sitio, nunca el de píxeles. Se reintentan cada 10 s, cinco veces |
| Paseo a caballo sin sus hojas | No hay paseo |

- **Memoria:** una sola lámina de 96 px por animal, 2,4 MB para los 60; una hoja de paseo ocupa de 3 a 15. Se hace al arrancar encogiendo `retratos.webp`, que ya iba en la app: no pesa más.
- **Descartado:** dejar el hueco (parece que el animal se ha ido), esperar con la pantalla parada (en un móvil modesto son segundos) y tener todas las hojas en memoria (no caben).
- **Dónde:** `world/standIn.ts`. El dibujo de siempre sigue llevando el sitio y los toques, pero no se pinta. Con la vista de siempre, o sin los dibujos importados (GitHub), no cambia nada.
- **Las manchas de barro a píxeles** tampoco salen con la vista nueva, ni en la jaula ni en el baño.
- **Pruebas:** `nadaAntiguo.test.ts` (17; en el código de antes fallan 13) y `nada-antiguo.spec.ts` (de juego, **sin lanzar**). Sus pasos, mirados en el navegador del PC: en ningún fotograma se pintó un animal de píxeles.
- **Pendiente, bloque 5:** en el libro (`BookScene`) aún puede salir el de píxeles mientras llegan los retratos o si fallan. También quedan dibujos viejos de reserva en `planIcons.ts` y `saddle.ts`.
- **Estadísticas:** ninguna nueva. El niño no puede tocar ni hacer nada distinto.

**También en este bloque:** un solo poste de flechas en el cruce de encima de los leones (se queda el que no tapa la farola) y cartel de la sabana con jirafa, cebra y gacela, montado con los dibujos que ya había, sin Blender.
Falta que David vea las tres cosas.

## Lo que queda antiguo, sitio por sitio

Mirado en el código el 2026-12-26: dibujos que se cargan, dibujos a píxeles hechos por código y emojis que se pintan en pantalla.

| Sitio | Lo antiguo | Pasa a | Quién |
|---|---|---|---|
| Parque | Visitantes, a pie y a caballo | Hojas nuevas (28) | `visitantes-3d` |
| Parque | Luna | Paquete D | `luna-3d` |
| Parque | Pavos, ardillas gris y roja, maíz que se les echa | Paquete C | `parque-recintos` |
| Parque | 🪙 que sube, ❤️ y caritas de las jaulas, 🤒, ✨, 🌽 | Paquete B | `menus-3d` |
| Parque | 🏪 🔒 🐾 y candados de la tienda y de lo cerrado | Paquete B | `menus-3d` |
| Parque | Aro blanco a píxeles que marca adónde va la cuidadora; huellas a píxeles hasta la tienda | Paquete B | `menus-3d` |
| Comer y botón de bajarse | La silla de montar a píxeles | Paquete B (la del caballete del establo) | `menus-3d` |
| Tienda | Sala, muebles, tendero, 👋, peanas, 📕, ✨, 💗, 🪙 y, en la puerta, 🐾 ⬇ | Spec de interiores | `interior-tienda` |
| Clínica | Sala, camillas, dos veterinarios, 🤒 | Spec de interiores | `interior-clinica` |
| Acuario | Sala, visitantes a contraluz y sus caritas 😮 🤩 😄 👏; 💙 y 🪙 de la pecera | Spec de interiores | `interior-acuario` |
| Acuario | Delfines, pecera, algas y juguetes | Paquete E | `interior-acuario` |
| Comer | 13 comidas; caritas y corazones; la gallina, el conejo y el león que salen de amigos | Paquetes A y B | `menus-3d` |
| Limpiar | 🥜 🪥 🧼 🚿, la toalla y lo que sueltan al frotar | Paquetes A y B | `menus-3d` |
| Curar | 💊 🩹 🧴 🌡️, 🤒 😊, corazones | Paquetes A y B | `menus-3d` |
| Tutorial y ayudas | Mano que señala, huellas, globito, flecha ⬅ | Paquete B | `menus-3d` |
| Botones | Cruz roja a píxeles de la clínica (`CLINIC_ICON`) | La verde con huella. **Ya se puede:** David lo aprueba con lo de arriba, con su prueba de `guia.test.ts` | `menus-3d` |
| Botones y avisos | La tiendita a píxeles (`SHOP_ICON`: aviso, borde y mapa) y el globito que la lleva | Fachada del parque y paquete B | `menus-3d` |
| Todo | La moneda «1» pintada por código: contador, precios y premios | Paquete B | `menus-3d` |
| Libro | Luna, delfines, león con su amigo, ❔ 🐕 👩‍🌾 🏞️, ⭐ ✨ y la comida de cada animal | Retratos nuevos, paquetes A y B | `menus-3d`, tras D y E |
| Tablón y avisos | ⭐ 💡 🙋 🗳️ 📡 🖼️ 🏆 👆 🐴 🐐 🐷 | Paquete B, y retratos | `menus-3d` |
| Girar el móvil, error y carga | 🦁 ↻, 🐼🩹 🔄, ✖ de los textos legales, y logo | Retratos nuevos; el logo, comprobar que no desentona | `menus-3d` |
| Todo | Dibujos de reserva mientras carga una hoja | Regla 3 | Quien ponga cada pieza |
| Mapa de siempre | Vallas, árboles, fuente, edificios y suelos | No se cargan con el zoo grande encendido: menos memoria y menos descarga | `parque-exterior` |

**Fuera del juego, pero con dibujos antiguos:** capturas y vídeo de Play, web y kit de prensa. Se hacen al final, con el juego terminado.

## Normas para todas las piezas

- Protocolo de dibujo, luces y cámara: `art-work/PROTOCOLO-3D.md` y `comun-3d`. Estilo y colores: [inventario del parque](2026-12-25-parque-3d-inventario.md).
- Redondo, gordito y mate. Detalle mínimo, el que se vea a su tamaño en el móvil.
- **Antes de sacar todo:** una muestra a 8 pasadas de cada pieza, a tamaño grande y a tamaño de juego, sobre un fondo claro y uno oscuro. Si a tamaño de juego no se reconoce
  sin leer, se cambia la forma antes de seguir.
- Comprobar que ningún dibujo toca el borde. Fondo transparente, sin sombra dentro del dibujo si la pieza vuela o se arrastra.
- Guardar script y `.blend`. WebP de calidad 90. Un solo Blender.
- Los tamaños de abajo son los del dibujo guardado, no los de pantalla.

## Paquete A · Comidas, baño y medicinas (22 piezas quietas)

Una lámina de 6×4 casillas de 192 px (1152×768; unos 3,5 MB en memoria). Vista de tres cuartos, un poco desde arriba, la pieza llena el 85 % de su casilla.

| Pieza | Cómo es | Que no se confunda con |
|---|---|---|
| Piedra | Canto gris con dos vetas claras y musgo en un lado; sin cara | El pan |
| Carne | Filete rosado con borde claro y un hueso redondo asomando; sin sangre | La gallina |
| Conejo | **Es un amigo, no comida:** conejito vivo, sentado, orejas altas y ojos brillantes | Un peluche |
| Gallina | **Amiga:** la misma gallina blanca del juego, de tres cuartos y contenta | — |
| Zanahoria | Gorda, naranja, con tres hojas arriba, en diagonal | — |
| Lechuga | Bola abierta de hojas rizadas, dos verdes | La mata de flores |
| Maíz | Mazorca con granos grandes y dos hojas abiertas | El plátano |
| Manzana | Roja, con rabito, una hoja y un brillo suave | La pelota |
| Plátano | Uno solo, curvo, puntas marrones. El mismo que pela Mali | El maíz |
| Pan | Hogaza redonda con tres cortes en lo alto | La piedra |
| Huevo | Crema con motas claras, de pie | La pastilla |
| Pescado | Azul plata, gordito, cola en abanico. El mismo que se da a los delfines | — |
| Calcetín | A rayas crema y coral, con un remiendo y un par de rayitas de olor | — |
| Cacahuete | Una vaina con su cintura y rejilla suave, grande | La patata |
| Cepillo | De madera, mango corto y cerdas crema gruesas, en diagonal | El de dientes |
| Jabón | Pastilla verde agua redondeada, con una huella hundida y tres burbujas encima | — |
| Ducha | Alcachofa redonda amarilla con mango y tres gotas | Una linterna |
| Toalla | Doblada, crema con una franja coral y flecos | El pan |
| Pastilla | Cápsula gorda, mitad coral, mitad crema | El huevo |
| Vendaje | Rollo con la punta suelta y una tirita cruzada con huella. **Sin cruz roja** | El papel |
| Jarabe | Botellita ámbar con tapón, cuchara delante y una huella en la etiqueta | La poción |
| Termómetro | Gordo, de cristal, con la bola de abajo coral y una carita feliz | El lápiz |

**La toalla se usa abierta** al frotar: segunda casilla. Con eso son 23 y queda una libre para el plátano a medio pelar.

## Paquete B · Señales, caritas y brillos

Una lámina de 8×6 casillas de 128 px (1024×768; unos 3 MB). Todo de frente. Con volumen de Blender lo que tiene cuerpo; por código (`ui/wood.ts`), lo que es plano.

| Grupo | Piezas | Cómo |
|---|---|---|
| Moneda | 6 posturas de un giro | Oro mate con una huella en relieve. Es la única moneda de todo el juego: contador, vuelo, precio y premio |
| Corazones | Coral, rosa y azul (el azul, para los delfines) | Gorditos, una sola luz |
| Caritas | Contenta, encantada, ojos de estrella, relamiéndose, asco, malita, tranquila | Bola amarilla miel; ojos como los de los animales. La malita, con termómetro y mofletes pálidos. Se distinguen a 24 px por la boca y el color |
| Baño | Miguita, polvo, burbuja, gota, brillo | Transparentes de verdad, sin borde blanco |
| Ayudas | Mano que señala, mano que aprieta, huella clara, huella de color, flecha | La mano es la de la cuidadora: manga verde del uniforme y cuatro dedos gordos. Señala arriba; el juego la gira |
| Estado | Candado, candado abierto, estrella, bombilla, urna, copa, antena sin conexión, signo de pregunta, bocadillo vacío | Madera y papel, como los botones |
| Tienda | Bolsa con huella, libro secreto cerrado, saludo del tendero | El saludo es una mano, distinta de la que señala |

Lo del tablón que son letras no entra aquí: rehacerlo sin leer es otro bloque.

**Como han quedado los guiones de A y B** (2026-12-26; sin sacar todavía, a la espera de Blender): 24 casillas en A y 43 de 48 en B. Sobre la lista de arriba:

- La **gallina** no se modela: es la del juego, ya dibujada. La **silla** es la del caballete.
- Se añaden a B: `sorprendida` (acuario), `granos` (el maíz que se echa), `silla`, `cuadro` (la idea cuyo dibujo no ha llegado) y `destino` (adónde va la cuidadora).
- Lo plano se pinta sin Blender y va en la misma hoja: polvo, burbuja, brillo, huellas, bocadillo y destino.
- La cruz verde de la clínica sigue por código. Qué pieza va en cada pantalla y con qué prueba: [plan de los menús, parte 6](../plans/2026-12-26-menus-y-libro.md).

### Cambios de David al ver las piezas (2026-12-28)

Mandan sobre las tablas de los paquetes A, B y C. Lo que no sale aquí está aprobado. Sin empezar: es el bloque 3 de [ESTADO](../../ESTADO.md).

- **Conejo:** «es un animal, no un peluche, que es lo que parece». Rehacerlo como los demás animales del juego y animarlo un poco para cuando sale con los animales que se ponen contentos
  (propuesta: respirar, parpadear, mover orejas y un saltito).
- **Vendaje:** la tirita queda rara y no se entiende. Quitar la venda y dejar solo la tirita, grande y clara. Sigue sin cruz roja.
- **Caritas:** sobre fondo claro se pierde el borde de arriba a la derecha. Bajar ese brillo en todas las amarillas y mirarlas sobre crema y sobre verde.
- **Mano que saluda:** le faltan dedos. Con los cinco.
- **Mano que señala y mano que aprieta:** «el dedo con uno levantado es raro, no nos gusta». Ya no valen los «cuatro dedos gordos» de la tabla. Es la que enseña dónde tocar a quien no lee: rehacerla
  con aspecto de mano de verdad y enseñarle a David dos o tres maneras antes de ponerla.
- **Candado abierto:** no parece bien hecho. Propuesta: el mismo candado cerrado, con el aro levantado y girado, enganchado todavía por un lado.
- **Pavo con la cola abierta:** los ojos están cerrados todo el rato. Abiertos al empezar a abrirla; como mucho, un momento cerrados de contento.

### Muestra del bloque 3 (2026-12-29)

**Puesta en el juego el 2026-12-29 para que David la juegue, sin su visto bueno:** no la ha visto. De momento, tirita A y mano que señala A. La versión anterior de cada cosa, y cómo volver a ella, en el repo privado (`art-work/bloque3/LEEME.md`). Láminas en el repo privado, `art-work/bloque3/laminas/`, con el antes, el después y el tamaño del juego. Qué se propone:

- **Conejo:** agazapado, con las cuatro patas en el suelo, lomo redondo y rabito blanco. Al salir de amigo respira, olisquea, parpadea, mueve las orejas, da tres saltos y se pone de pie a saludar. Hoy el juego
  solo hace botar un dibujo quieto (`friendship`, en `FeedScene.ts`): ver «El conejo, en el juego», aquí abajo.
- **Tirita:** sin venda. **David elige:** A, sola (recomendada), o B, con una huella.
- **Caritas:** lo que se comía el borde era la luz de detrás. Fuera, y el canto más oscuro. En las seis amarillas, y también en la malita y la de asco.
- **La que señala, David elige:** A, señala con los otros dedos a medio recoger (recomendada); B, mano abierta que toca; C, de lado. Cada una, quieta y al tocar.
- **La que saluda:** con los cinco dedos.
- **Candado abierto:** el de siempre, con el aro subido, metido por un lado y suelto por el otro.
- **Pavo:** en el dibujo los ojos ya estaban abiertos, pero parecían cerrados: el color, los brillos y lo blanco de alrededor se juntaban. Ahora son más grandes, con menos blanco, y levanta la cara. Abiertos todo el rato.
  La cara cambia en sus 50 dibujos, no solo en los de la cola.
- **Miga y Kiko:** en la [spec de animales](2026-12-24-animales-3d-design.md) › «Cambios de David al ver los animales juntos».

**El conejo, en el juego** (`core/friend3d.ts`, `world/Friend3d.ts` y `friendship` en `FeedScene.ts`): aparece, da tres saltos a la vez que el animal, se arrima moviendo las orejas, se pone de pie,
saluda y se va. Su hoja, `conejo-amigo`, se pide al abrir la ventana de comer si el conejo está en la bandeja. Si no ha llegado, falla o le falta un dibujo, sale el conejo quieto que bota. La gallina sigue siendo un dibujo que bota.

**Estadísticas (Matomo):** ninguna nueva. El niño hace lo mismo que antes, dar de comer el conejo, y eso ya se cuenta; aquí solo cambia el dibujo.

## Paquete C · Pavos y ardillas

Las reglas del juego no cambian: hacen lo mismo que hoy, con otro dibujo.

| Animal | Alto en el parque | Posturas | Dibujos |
|---|---|---|---|
| **Pavo real** | 20 px sin la cola | Andar en cinco vistas (6 pasos cada una), de pie en las cinco (5), quieto con respiración (2) y parpadeo (1), picar grano de lado (4) y **abrir la cola de frente (6)**, que se queda abierta y tiembla (2) | 50 |
| **Ardilla gris** | 9 px hasta las orejas, 12 con la cola | Correr a saltitos en tres vistas (6 cada una), de pie de lado (1), sentada comiendo (3), **subir por el tronco** de espaldas (4) | 26 |
| **Ardilla roja** | Lo mismo | Las mismas, con otro color y pinceles en las orejas | 26 |

- **Pavo:** cuerpo azul redondo, cuello corto, coronita de tres bolitas. Cola cerrada larga, pero recogida: que no parezca un vestido. Abierta, abanico de una sola pieza
  con 11 «ojos» grandes; ancho, 46 px. Ampliado y a 20 px, los ojos siguen siendo puntos redondos.
- **Ardillas:** la cola es lo que se ve: tan grande como el cuerpo y en forma de interrogación. Cabeza grande y manos juntas al comer.
- Corregido el 2026-12-26 mirando `ParkLife.ts`; guiones listos y cómo se pondrán: [plan de recintos](../plans/2026-12-26-recintos-turno-del-juego.md). La ardilla come 1,2 s al pie del árbol antes de correr, y huye si la tocan.
- Hojas de 160 px por dibujo para el pavo y de 96 para las ardillas; unos 8 MB en total, sueltos cuando no están a la vista.
- La subida al tronco se mira con los árboles nuevos: la ardilla desaparece **detrás** de la copa.
- El maíz que se echa: cuatro granos del paquete A, sueltos.

## Paquete D · Luna

**Aprobada por David el 2026-12-26** («Luna perfecta») con sus cuatro imágenes quietas: no se cambia su forma, su color ni su tamaño.
**Hecha y puesta en el juego el 2026-12-26** ([spec](2026-12-26-luna-3d-design.md)); falta pasar su prueba de juego. Lo que lleva:

| Postura | Dibujos |
|---|---|
| Andar en cinco vistas | 6 × 5 |
| Correr detrás del caballo o de la cuidadora, en cinco vistas | 6 × 5 |
| Quieta respirando y moviendo la cola | 4 |
| Sentarse y esperar en la puerta de una jaula | 4 |
| Tumbarse y dormitar | 4 |
| Contenta, al tocarla | 4 |

Más un retrato para el libro y otro para la tienda, y su peluche. Alto de pie en el parque, a medir junto a la cuidadora (36 px) en la segunda imagen. Hoja de 160 px por dibujo.

## Paquete E · Delfines, su pecera y sus juguetes

David decide el 2026-12-26 que por fuera el acuario enseña delfines y que no quede nada antiguo. Por eso se rehace **cómo se ven**; el juego de la pecera, los nombres y lo que
hacen no cambia. Animales nuevos en el acuario, otro día.

- **Los cuatro de hoy,** con los colores de los de fuera (`animales_acuario.py` del repo privado): el azul, Ola, Perla (blanca) y Salpicón. El modelo es el mismo que el de la cúpula: así el niño
  ve dentro a los que ha visto fuera. Cada uno se reconoce sin leer: tamaño, color y una marca.
- **Dibujos de cada uno, mirando a la izquierda:** nadar (8, moviendo la cola de arriba abajo, nunca de lado), girarse (4), subir y saltar en arco (6), comer (4), empujar la pelota con el
  morro (4), pasar por el aro (usa el salto) y mirar al niño de frente (2). Son 28.
- Casilla de 384×256 para la pecera a pantalla completa. Se cargan solo los que se tienen y se sueltan al salir. **Medir antes de sacar los cuatro:** 28 casillas son unos 11 MB por delfín.
- El cristal de la sala usa los mismos, en pequeño.
- **Pecera:** fondo de 1600×900 con corales a los lados y el centro despejado; algas en tres piezas aparte que se mecen por código; rayos de luz y burbujas por código. La línea del agua,
  a la misma altura que hoy.
- **Juguetes:** el pescado del paquete A, pelota de playa coral y crema, y aro amarillo. 192 px cada uno. El aro, en dos mitades (delante y detrás), para que el delfín pase por dentro.
- La boca, cerrada o apenas abierta: es lo que más se ha tenido que corregir en los demás animales.

## Interiores

Valen la [spec de interiores](2026-12-25-interiores-3d-design.md), sus medidas y sus seis recomendaciones. Cambia esto:

- **Tendero y veterinarios, en 3D sí o sí.** Tendero: hombre mayor, bigote, delantal teja con una huella. Veterinarios: una mujer y un hombre, bata verde agua corta, fonendo.
  Cada uno: quieto respirando (4), parpadeo, saludo (6) y, el tendero, andar en cinco vistas (6 × 5), porque acompaña por la tienda. Cuerpo y tamaño de la cuidadora.
- **Las reservas de la spec ya no valen:** «si una lámina no llega, se ven los muebles de siempre» pasa a: se espera a que cargue antes de abrir la puerta; si falla, se vuelve a pedir y se
  queda la sala lisa con el color nuevo de pared y suelo. La tienda sigue pudiéndose usar.
- **Tienda, aprobada por David** (2026-12-26). Pide que siga el **libro secreto con su animación**, en el mismo sitio y redibujado, y **luces con un poco de brillo**: lámpara, bombillas y sol por las ventanas.
- El cristal y los delfines entran con el paquete E.
- Los visitantes del acuario, de espaldas a contraluz, salen de las hojas nuevas de visitantes, teñidas de azul oscuro.
- **Antes de Blender, cada sala deja hechos:** lista final de piezas con su sitio y tamaño, los guiones de Blender y, escrito, qué se ve en cada momento
  y qué pruebas lleva. El código, solo cuando le toque el juego: en `game/src` trabaja una sesión cada vez.

## Orden

**Se adelanta todo menos Blender y las pruebas, que van al final** (David, 2026-12-26). Tres fases:

1. **Preparar, ya:** cada sesión escribe sus guiones de Blender y, en su turno del juego, **su código completo**, listo para cuando lleguen los dibujos, y sus pruebas escritas. Al
   entregar el turno, los tipos en verde y guardado en local. Las pruebas de juego no se lanzan todavía.
2. **Blender:** los dibujos, uno detrás de otro. Al acabar los suyos, cada sesión los importa y los mira en el juego.
3. **Pruebas:** unitarias enteras primero y, después, las de juego por partes.

Turno del código en la fase 1: caballos (acabando) → visitantes → menús → tienda → clínica → acuario → recintos → Luna. La tabla vale para Blender y para el orden en que se ponen y se miran los dibujos.

Un solo Blender, y el juego de una sesión en una. Mientras no toca, cada sesión **prepara lo suyo sin Blender y sin pruebas de juego**: guion de Blender escrito, medidas, lista de dibujos y dudas resueltas.

| | Blender | El juego |
|---|---|---|
| 1 | `visitantes-3d`: los 28 y la monta | `caballos-3d` |
| 2 | `interior-tienda` | `parque-exterior` (acuario) |
| 3 | `menus-3d`: paquetes A y B | `planes-2-14`: sus pruebas |
| 4 | `interior-clinica` | `visitantes-3d` |
| 5 | `interior-acuario`: sala y paquete E | `interior-tienda` |
| 6 | `luna-3d`: cuatro imágenes quietas | `menus-3d`: paquetes A y B |
| 7 | `parque-recintos`: paquete C | `interior-clinica` |
| 8 | Repaso de bocas de 13 especies, y Churro | `interior-acuario` |
| 9 | `luna-3d`: sus hojas, con el sí de David | `parque-recintos`: paquete C, ovejas que suben y jirafas que comen de lo alto |
| 10 | — | `luna-3d`, y el libro con Luna y delfines |

**Cambio del 2026-12-26 en Blender:** tienda → visitantes (cejas y pestañas, corregidas por David: van sobre la piel, nunca sobre pelo, velo o gorro) → Luna → menús → clínica → acuario → recintos → bocas y Churro.

## Para cerrarla

**Parado el 2026-12-28 a petición de David, sin nueva fecha.** Lo de abajo del fin de semana y el lunes no se cumplió: falta desde «nada antiguo a la vista». Ver [estado](../../ESTADO.md).

**Quién y cuándo** (David, 2026-12-26):

1. **Este fin de semana, Claude:** todo hecho y todo probado. A David no se le da a probar nada a medias.
2. **Después, David con los niños:** una copia para jugar con el zoo grande y partida con monedas, y la app de prueba aparte en su móvil, con anuncios de prueba. Lo que encuentren se arregla antes
   de seguir, cada fallo con su prueba.
3. **Lunes 28:** fichas, capturas y notas de versión, y se sube a producción, todo en un solo envío. El envío lleva su permiso ese día, con la app ya comprobada.

- [x] Juntar la 2.14.0 con el 3D y resolver los choques (2026-12-26, en GitHub).
- [x] Encender la vista nueva y el zoo grande para todos (`GROUND_RATIO` y el mapa) (2026-12-31).
- [ ] **Prueba «nada antiguo a la vista»:** con los dibujos importados y el zoo grande, recorre todas las pantallas y falla si se ve una textura de la lista de antiguas o un emoji que hace de dibujo.
- [ ] Quitar del paquete los dibujos que ya no se usan y medir cuánto pesa la app.
- [ ] Cambiar las pruebas viejas que miran lo antiguo (tres de caballos, tres de medidas de cebras, gacelas y jirafas, las del mapa y la de la cruz).
- [ ] Partidas viejas: abrir las 32 de versiones publicadas en el zoo grande.
- [ ] Tanda completa de pruebas de juego, por partes.
- [ ] Memoria y fluidez en el móvil de David, y su visto bueno a lo visual.
- [ ] Revisión del código en una sesión nueva. Foto del zoo para el histórico.
- [ ] Capturas de Play, notas de versión revisadas por David y su permiso para enviar.

## Estadísticas

No se añade nada que el niño pueda tocar o hacer: solo cambia cómo se ve. No hay eventos nuevos.
