# Interiores en 3D: tienda, clínica y acuario por dentro

**Estado: publicado en la 2.14.0.** La tienda, la clínica y el acuario se estrenaron juntos, con los cuatro delfines grises. Las notas fechadas recogen la preparación.

**Propuesta inicial (2026-12-25).** Va después del parque y cada sitio
se hace en su propia sesión. Sigue la guía de estilo del [inventario del parque](2026-12-25-parque-3d-inventario.md).

Lo que ha pedido David: cambiar la decoración de todas las tiendas, hecha con Blender; mirar cómo son las de verdad, con sus recuerdos
y sus carteles; pósters de los animales que ya hay en el zoo, para que la tienda crezca poco a poco; animaciones dentro; y todo muy
visual, porque muchos niños no saben leer.

> **Cambiado por David el 2026-12-28:** las salas vistas de frente parecen 2D. Lo que sigue en este párrafo ya no vale; manda «Cambios de David al verlos en el juego», al final.

**La vista B del parque no cambia nada aquí** (elegida por David el 2026-12-25). Cada sala es una pantalla propia, vista de frente y con sus medidas; el suelo aplastado al 68 % es solo de la cámara del parque.
Lo que se comparte es la luz y el estilo.

**Fuera de esta spec:** los delfines, el cristal y lo que hay dentro de los tanques (David quiere hablarlo), la pantalla de curar y los
visitantes en 3D.

## Lo más importante

1. **La tienda cuenta cómo va el zoo.** Una fila de 13 pósters, uno por recinto. El que falta se ve como una silueta suave. Al comprar
   un recinto, su póster se desenrolla allí mismo.
2. **Los peluches llenan las estanterías:** uno por especie (17) y el de Luna. Se empieza con dos.
3. **Lo que se vende está solo en las peanas.** Todo lo demás es adorno: sin precio, sin botar y sin luz propia.
4. **La clínica deja de ser la tienda con otros muebles:** mural de animales con tiritas, báscula, tarros, radiografía y pecera.
5. **El acuario conserva su sala oscura** y gana un marco de barco, lámparas de medusa y bancos en forma de ola.
6. **No se guarda nada nuevo.** Todo sale de lo que ya sabe la partida, así que una partida vieja lo ve puesto desde el primer día.

## Cómo son hoy

Las tres salas miden 320×192 (20×12 casillas), con 64 de pared. Se agrandan hasta llenar la pantalla.

| Sala | Qué hay | Qué le falta |
|---|---|---|
| **Tienda** | Tendero, mostrador, 5 peanas en arco, estanterías genéricas, 3 ventanas, reloj, cuadro, velas, pan, cajas, barril, flores, banderines y cartel con letras. El libro secreto se esconde en una estantería | Parece una tienda de pueblo: nada dice «zoo» y no cambia nunca |
| **Clínica** | Los mismos muebles, dos camillas y dos veterinarios | Solo las camillas dicen «clínica» |
| **Acuario** | Sala azul oscura, cristal grande con delfines, dos bancos, plantas, rocas y visitantes a contraluz | Los adornos son los del parque, teñidos de azul |

Código: `game/src/world/ShopInterior.ts`, `game/src/scenes/` (`ShopScene`, `ClinicScene`, `AquariumScene`) y los mapas `tienda.tmj`,
`clinica.tmj` y `acuario.tmj`.

## Lo que se ha aprendido fuera

Ni fotos ni textos copiados, ni marcas reales. Solo ideas, contadas con palabras propias.

| Sitio | Qué se aprende | Qué se usa |
|---|---|---|
| [Tienda del zoo de Virginia](https://architizer.com/projects/virginia-zoo-gift-shop-renovation) (fotos vistas) | Madera clara y pocos colores fuertes. Los peluches van **agrupados por especie**, en baldas a la altura del niño y a la vista desde la puerta. Perchero de camisetas en medio, mostrador redondeado y lámparas grandes de papel | Un peluche por especie en su balda, mostrador curvo, perchero y una lámpara grande |
| [Tienda del zoo de San Diego](https://segd.org/projects/san-diego-zoo-store/) (una foto vista y su ficha) | Paredes claras para que destaque lo que se vende | Pared crema; el color fuerte, para animales y precios |
| [Consejos de presentación de tiendas, Penn State](https://extension.psu.edu/merchandise-presentation-for-agricultural-businesses) (resumen del buscador) | Lo que está a la altura de los ojos se mira más que lo que está abajo | Los pósters, arriba y en fila; los cestos, abajo |
| [Tienda de *Animal Crossing*](https://www.nintendolife.com/guides/animal-crossing-new-horizons-how-to-upgrade-nooks-cranny) (texto leído) | La tienda crece con lo que hace el jugador, pero en un solo salto y tras muchos días | Aquí crece en pasos pequeños y al momento |
| [Clínica veterinaria Ruby](https://styleblueprint.com/everyday/ruby-veterinary-urgent-care-georgia/) (fotos vistas) | Mural de perros, gatos y macetas «sentados» en baldas pintadas; báscula junto a la pared; retratos de animales | El mural de animales en baldas y la báscula |
| [Hospital de animales King](https://www.livingetc.com/features/king-animal-hospital-kelly-wearstler) (resumen del buscador) | Mural pintado a mano y materiales cálidos para quitar el aire frío de hospital | Madera y colores suaves; nada de sala blanca |
| [Zonas de niños en clínicas veterinarias](https://www.dvm360.com/view/while-pets-away-kids-can-play) (texto leído) | Un rincón con puzles, cuadernos y un perro de juguete para jugar a curar | Rincón con un perrito de peluche vendado |
| [Hospitales infantiles](https://www.childrenshospitals.org/news/childrens-hospitals-today/2024/05/7-immersive-designs-that-improve-the-patient-experience) (texto leído) | Colores tranquilos, luz suave y animales por las paredes para distraer del miedo | Verde agua y luz cálida |
| [Estudio sobre murales en hospitales](https://hrcak.srce.hr/file/499682) (resumen del buscador) | Los murales grandes ayudan a orientarse y se vio a niños más tranquilos. Es un estudio pequeño | Un mural grande, no muchos cuadritos |

### Un aviso que ha salido al buscar: la cruz roja

La cruz roja sobre fondo blanco es un emblema protegido por ley, no un signo médico general: lo explica la
[Cruz Roja británica](https://redcross.org.uk/emblem). Por eso pidió en 2017 a los autores de *Prison Architect* que la
[quitaran de su juego](https://techraptor.net/gaming/news/prison-architect-changes-ambulances-to-comply-with-geneva-conventions) (resumen del buscador).

**Zoo Esponji usa hoy una muy parecida**, roja y con borde blanco (`game/src/ui/redCross.ts`): sale en la tienda, en la comida y en el
tutorial. Recomendación: cambiarla por una **cruz verde redondeada con una huella blanca** en todo el juego. No se toca aquí: es una
tarea pequeña y aparte, y lo decide David. En lo nuevo no se dibuja ninguna cruz roja.

## La tienda

**Cómo se siente:** cálida, de madera clara y llena de animales. Pared crema con zócalo de madera, suelo de tarima ancha, dorado
`#E9B949` y rojo teja `#D9573F` en toldos y telas.

### La pared

Medidas en puntos de la sala; el reparto se ha comprobado con un script: 23 piezas, ningún choque.

| Pieza | Sitio (x, y) | Tamaño |
|---|---|---|
| Fila de 13 pósters | de x 19 a 300, y 25–46, uno cada 22 | 17×21 cada uno |
| Cartel sin letras: bolsa de tela con una huella y dos orejitas | x 134, y 2 | 52×20 |
| 4 ventanas altas en medio punto | x 40, 88, 206 y 254, y 3 | 26×17 |
| Estanterías, en los mismos cinco sitios de hoy | x 104–320, y 48–80 | 48×32 y 32×32 |

Se quitan el reloj, el cuadro, las velas y el pan.

- **No se mueven** el tendero, el mostrador, las cinco peanas, la puerta, la alfombra ni la estantería del libro secreto. Los niños ya
  saben dónde están y las pruebas también.
- **El contador de monedas y la ✖ tapan las esquinas** en pantallas bajas: a 568×320 la fila empieza en y 42 y el contador puede pisar la parte
  de arriba de los pósters de los lados. Por eso la fila **se llena desde el centro hacia fuera** y las caras van en los dos tercios de
  abajo. Hay que verlo en la lámina antes de darlo por bueno.

### Los pósters

- **Uno por recinto (13):** león, cabras, panteras, pandas, estanque, ovejas, cerdos, establo, pingüinos, sabana, elefantes africanos,
  elefantes asiáticos y acuario. Los de varias especies llevan sus caras juntas.
- **Cara grande sobre un color liso**, sin letras. Cada recinto usa el color de su cartel redondo del parque.
- **Si falta:** papel crema con la silueta en un tono apenas más oscuro. Sin candado, interrogación ni precio: invita, no reclama.
- **Si el recinto está completo:** el marco pasa de madera a dorado. El león lo tiene desde el principio, porque es uno solo, y así se ve
  a qué se aspira.
- **Al comprar un recinto,** el póster se desenrolla en ese momento, con dos o tres estrellitas (0,6 s), cuando termina la lluvia de
  monedas. Si el niño sale antes, la próxima vez ya está puesto.

### Los peluches

- **18:** uno por especie y Luna. Hay 20 huecos en cuatro estanterías (6, 4, 4 y 6). La del libro secreto no lleva, para no taparlo.
- Son **de tela, sentados, con costuras y ojos de botón**, para que nadie los confunda con el animal de la peana.
- Si la especie falta, en su hueco hay cosas neutras: una caja con lazo, tazas o gorras. Las baldas nunca parecen vacías.
- El acuario da el peluche del delfín. Solo es un peluche: no adelanta nada de los delfines.

### Cómo va creciendo

| Momento | Pósters | Peluches | Lo demás |
|---|---|---|---|
| **Al empezar** | León (marco dorado) y cabras; 11 siluetas | León y cabra | Cajas con lazo, tazas y gorras en las baldas |
| **A medias** (6 recintos) | 6 puestos, 7 siluetas | Uno por especie que ya vive en el zoo | Llegan el perchero de camisetas y el cesto de peluches |
| **Con todo** | 13, todos dorados si están completos | 17 y Luna | Se encienden las bombillas de colores y salen los globos del mostrador |
| **Partida vieja** | Lo que le toque, puesto al entrar | Igual | Sin animación ni aviso: no se le hace esperar por lo que ya tenía |

El perchero sale con 6 recintos y las bombillas con los 13. Luna y la clínica no cuentan para eso.

### Que no parezca que se compra

- Solo las peanas tienen base redonda, luz, precio y animal que bota.
- Los adornos van un poco más apagados y pegados a la pared o a los rincones.
- Las camisetas, tazas y gorras no llevan etiqueta ni moneda.
- Si se toca un póster o un peluche no pasa nada especial: la cuidadora anda hacia allí, como hoy.

## La clínica

**Cómo se siente:** limpia y tranquila, sin miedo. Pared verde agua `#BFE3D6`, zócalo de madera clara y suelo de baldosa crema con huellas.
Sin jeringas, sangre ni sierras.

| Pieza | Dónde (la base, x, y) | Tamaño |
|---|---|---|
| Mural de animales con tiritas y vendas, sentados en baldas pintadas entre macetas | pared, x 96–208, y 4–44 | 112×40 |
| Cruz verde con huella, en farolillo | pared, x 224–248, y 8 | 24×24 |
| Radiografía encendida con un huesito en forma de sonrisa | pared, x 262–290, y 12 | 28×24 |
| Ventana redonda | x 40, y 38 | 24×24 |
| Medidor de altura en forma de cuello de jirafa | x 88, y 80 | 14×44 |
| Armario de tarros: algodón, tiritas y vendas de colores | x 128 y 296, y 80 | 48×32 |
| Mesita con la pecera y su pez | x 176, y 80 | 32×32 |
| Báscula plana con aguja y cara sonriente | x 216, y 80 | 32×28 |
| Mostrador con campanilla y bote de tiritas | x 48, y 112 | 48×32 |
| Dos camillas acolchadas con forma de nube | x 120 y 264, y 120 (como hoy) | 40×16 |
| Rincón de juego: perrito de peluche vendado y maletín | x 308, y 150 | 20×20 |

- **La clínica no crece.** El juego no guarda a quién se ha curado, y no compensa guardarlo solo para un adorno.
- El 🤒 del animal malito se queda: es lo que dice a quién hay que curar.

## El acuario

Se cambian solo los adornos de la sala. **El cristal (x 96–224, y 6–60), los delfines y los sitios de los visitantes se quedan igual.**

| Pieza | Dónde | Tamaño |
|---|---|---|
| Marco de madera de barco con cuerda y remaches, por fuera del cristal | alrededor del cristal | 140×66 |
| Dos ojos de buey con luz azul y burbujas pintadas | pared, x 30 y 290 | 24×24 |
| Dos lámparas de medusa | techo, x 70 y 250 | 16×28 |
| Dos bancos en forma de ola | x 96 y 224, y 144 (como hoy) | 40×16 |
| Rocas con coral y conchas grandes | x 77 y 243, y 80 | 24×24 |
| Algas de tela en maceta de cubo | x 16, 56, 264 y 304, y 80 | 16×32 |
| Boya, salvavidas y ancla de adorno | rincones, y 190 | 16×20 |
| Suelo con reflejos de agua pintados | toda la sala | fondo |

El reparto de la clínica y el del acuario también se han comprobado: ninguna pieza de pared pisa a otra.

La oscuridad es buena: hace que el cristal brille. Los adornos van en azules y lo único cálido es el amarillo boya `#F6C643`.

## Lo que se mueve

**Regla: como mucho tres adornos a la vez**, lentos y lejos de lo importante. Mientras esté abierto el bocadillo de comprar o haya un animal
en la camilla, se quedan quietos.

| Sala | Siempre | De vez en cuando |
|---|---|---|
| **Tienda** | Un móvil de animales de madera que gira despacio; las bombillas, si están | La campanilla de la puerta al entrar (el sonido ya existe); el tendero saluda; un globo cabecea |
| **Clínica** | El pez en su pecera; el farolillo respira | La aguja de la báscula se mueve al pasar por delante; el veterinario saluda |
| **Acuario** | Las dos medusas suben y bajan | Una burbuja en un ojo de buey |

- Casi todo es la misma imagen movida, balanceada o con menos brillo. Solo llevan dibujos propios el móvil (8), el pez (4) y las medusas (4).
- El cartel deja de balancearse y los banderines también: hoy ya se mueven a la vez que las velas y los cinco animales.
- **Tendero y veterinarios:** hoy son dibujos del pack. Al lado de la cuidadora en 3D van a desentonar. Se propone hacerlos en 3D en la misma
  sesión de su sala, con el cuerpo de la cuidadora y otra ropa.

## Sin leer

- Los carteles de tienda y clínica pasan a ser un dibujo. El nombre del sitio ya se ve al entrar desde el parque.
- **Ninguna pieza lleva letras.** Así no hay nada que traducir a los 18 idiomas ni que dar la vuelta en árabe.
- Los textos de hoy (el saludo, el botón de comprar, AGOTADO, el nombre del animal malito) no cambian. (Desde el 2026-12-30 no sale AGOTADO: la peana sin nada que vender se queda vacía.)
- Los cerdos siguen dentro del juego en todos los idiomas, como hoy; lo que se evita es solo en las capturas de Play de algunos países.

## Inventario y tamaños

| Grupo | Piezas distintas |
|---|---|
| Fondo de cada sala, con pared y suelo | 3 |
| Tienda: cartel, ventana, 2 estanterías, vitrina, estantería del libro, mostrador, peana, alfombra, felpudo, perchero, cesto, cajas, barril de paraguas, lámpara, globos, bombillas y móvil | 18 |
| Pósters: 13 con dibujo, 13 siluetas y 2 marcos | 28 |
| Peluches | 18 |
| Rellenos de balda: caja con lazo, taza, gorra | 3 |
| Clínica | 11 |
| Acuario | 7 |
| Personajes: tendero y dos veterinarios | 3 |

**Lo que se ve a tamaño real:** en un móvil de 568×320, un póster mide 28×35 y un peluche 23×22. En un móvil de pie (360 de ancho) se quedan en
19×24 y 16×15: ahí solo se reconoce una cara muy simple. Es lo primero que hay que mirar en la lámina.

## Memoria

- **Una sala cada vez:** se carga al entrar y se suelta al salir. Nunca hay dos.
- **Fondo al triple de tamaño** (960×576): 2,2 MB. En una tableta de 1280×800 la sala se agranda ×4, así que al doble se vería borrosa.
- **Piezas de una sala en una sola lámina de 2048×2048 como mucho:** 16 MB. Si caben en 2048×1024, 8 MB.
- **Total por sala: menos de 20 MB**, por cálculo y sin medir. Se mide al construir la primera.
- Hay que hacerlo **después** de aligerar la memoria de los animales: mientras se está dentro de una sala, las hojas del parque siguen cargadas.
- Si una lámina no llega o falla, se ven los muebles de siempre. La tienda abre igual.

## Estadísticas

**No hay eventos nuevos.** No se añade nada que se pueda tocar, comprar ni ganar; los adornos solo reflejan compras que ya se cuentan. Siguen
valiendo los de la tienda (`mira`, `compra`, `sin-monedas`, `tienda-fin`, `tienda-sin-compra`), la clínica y el acuario. Por eso esta
spec no va a la lista de `eventCatalog.test.ts`. Si David quiere que los pósters se puedan tocar, sí harían falta (pregunta 2).

Para saber si ha servido, se comparan antes y después las visitas a la tienda que acaban sin compra.

## Casos y pruebas

**Unitarias**, con una función sin dibujos que recibe la partida y dice qué se ve:

- Partida nueva: 2 pósters, 11 siluetas y 2 peluches.
- Cada uno de los 13 recintos enciende su póster y los peluches de las especies que hayan llegado. En el establo y la sabana, la gallina, el
  gallo, la cebra y la gacela esperan a tener el suyo.
- Recinto completo: marco dorado. Le falta uno: marco de madera.
- Con 5 recintos no hay perchero; con 6, sí. Con 12 no hay bombillas; con 13, sí.
- Luna suma su peluche y ningún póster. La clínica no suma nada.
- Partida vieja, sin Luna o sin acuario guardados: se lee y no falla.
- Reparto de la pared: nada se pisa y nada tapa la estantería del libro.

**De juego (Playwright),** solo las de estas salas:

- Comprar un recinto desenrolla su póster; comprar otro animal del mismo recinto, no.
- Salir a mitad de la animación y volver: el póster está puesto.
- Girar el móvil dentro de la tienda: mismos pósters y ninguna animación repetida.
- Tocar un póster o un peluche no compra ni abre nada.
- El libro secreto se encuentra igual, en la primera visita y en la tercera.
- Con el bocadillo de comprar abierto, los adornos están quietos.
- Clínica con ningún animal malito, con uno y con dos.
- Acuario: el cristal se abre igual y los visitantes siguen en su sitio.
- 568×320, 360×780 y árabe: el contador y la ✖ no tapan ninguna cara de los pósters.
- Sin la lámina: salen los muebles de siempre y se puede comprar.

## Láminas para enseñarle a David

Las imágenes van al repo privado, nunca a este.

1. **La tienda en tres momentos:** al empezar, a medias y con todo.
2. **La tienda a tamaño real** en móvil tumbado (568×320) y de pie (360×780), con el contador y la ✖ puestos.
3. **Pósters de cerca:** tres con dibujo, dos siluetas y uno dorado.
4. **Peluche al lado del animal de la peana,** para ver que no se confunden.
5. **La clínica** vacía y con un animal malito.
6. **La sala del acuario,** con el cristal de hoy.

Primero se hacen la 2 y la 3: si las caras no se reconocen en pequeño, se cambia la idea antes de modelar lo demás.

## Orden de trabajo

1. Aprobar esta spec y contestar las dudas.
2. Tienda: láminas 2 y 3, sí de David, función de «qué se ve» con sus pruebas, piezas, y montaje.
3. Clínica.
4. Acuario, después de hablar de los delfines.

Cada sala, en su sesión. De cada pieza se guardan el script y el `.blend` en el repo privado, y se suben solo con permiso de David.

## Estado de la tienda (2026-12-26)

**Dibujos aprobados por David y código escrito.** Se ve con `?vista=b` (con el arte importado). Los dibujos, el plano y las láminas están en el repo privado,
`art-work/interiores-3d/tienda/` (su `LEEME.md` tiene la lista cerrada y qué se ve en cada momento). Valen las seis recomendaciones de abajo.

**Falta:** pasar las pruebas de juego (`tienda3d`, `shop` y las que usan la tienda; están escritas, sin lanzar), que David la vea en su móvil y, de otras sesiones, Luna en 3D (en la
peana y andando) y los delfines en la peana.

**Cambia sobre lo escrito arriba:**

- Los pósters miden 15×19 y la fila va del x 84 al 283, para que en 568×320 no los tapen el contador ni la ✖. Con cinco cifras o más, el número del contador se encoge y la pastilla no crece.
- Se quitan también las plantas y las flores.
- **Luces** (las pidió David): sol por las ventanas, halo en la lámpara, bombillas y reflejo en las peanas. Van y vuelven en 3,6–7 s.
- **Con el bocadillo de comprar abierto**, luces y móvil se quedan quietos. Con «reducir movimiento», siempre.
- **El libro secreto** se encuentra igual que antes: misma estantería, distancia, tiempos, sonido y aviso. Al salir, en la estantería se ve su hueco.
- **El póster nuevo** se desenrolla en 0,6 s tras las monedas. Si el bocadillo de comprar tapa su sitio, espera a que se quite. Si se sale antes, al volver ya está puesto.
- **El tendero** saluda con su propia mano (la manita suelta solo sale si faltan sus dibujos), sigue a la cuidadora con la mirada cuando anda y no se mueve del mostrador, como hoy. Los dibujos
  de andar están hechos, sin usar.
- **Sin bandas negras:** la pared y la tarima siguen hasta el borde de la pantalla.
- **La puerta:** los dibujos se van cargando al acercarse la cuidadora. Si al pisarla aún no están, se espera (5 s como mucho, con tres intentos) viendo el parque. Si fallan, sala lisa con los
  colores nuevos, y se puede comprar y encontrar el libro.

**Estadísticas:** ninguna nueva. Pósters, peluches y luces ni se tocan ni le pasan al niño; comprar, mirar y abrir el libro siguen con sus eventos de siempre.

## Estado de la clínica (2026-12-26)

**Montada en el juego con `?vista=b` y con sus dibujos buenos.** Falta que David la vea y la tanda final de pruebas de juego.

- **Cómo está hecha:** igual que la tienda (`awaitRoom`, `ShopInterior` con `sala`, `Shopkeeper` con `skin`). Las camillas no van en `sala.json`: las pone la escena con su animal.
- **Curar no cambia:** tocar la camilla, ir andando y dar las medicinas, con uno o dos malitos.
- **Se mueven** el pez, el farolillo de la cruz y la aguja de la báscula cuando la cuidadora pasa cerca. Con algún malito, todo quieto. También quieto con «reducir movimiento».
- **Los veterinarios** respiran, parpadean, saludan y miran a la cuidadora: 12 dibujos cada uno, no 11.
- **Sin cartel con letras:** el farolillo de la cruz verde hace de cartel. La palabra «Malito» bajo la camilla se queda, como antes. La carita es `malita`, no el emoji.
- **Si no llegan los dibujos:** sala lisa en verde agua y crema, con las camillas de siempre; los veterinarios no se ven, pero se cura igual.
- **La sala se va cargando** al acercarse a su puerta, solo si la clínica ya está comprada.
- **Estadísticas:** ninguna nueva; siguen `clinic-opened` y `clinic-closed`.
- **Pruebas:** `tests/e2e/clinica3d.spec.ts` (tres casos) y el contenido de la lámina en `roomPlan.test.ts`.

## Estado del acuario (2026-12-26)

Montado con `?vista=b`, con los dibujos buenos. Falta que David lo vea.

- **Sala:** marco de barco, medusas, ojos de buey, bancos de ola y aros en el suelo. El suelo se repite en espejo a los lados (`clear`, en `Room3d.ts`) sin repetir los aros.
- **Cristal:** el agua ya montada y los delfines en pequeño. Se toca y se abre igual que antes.
- **Visitantes:** los que pasean solos, en 3D y teñidos de azul (`world/RoomFigure.ts`), con las caritas nuevas.
- **Pecera** (`world/tank3d.ts`, `core/tankPlan.ts`): capas, algas que se mecen, línea del agua, burbujas y rayos. Solo se cargan los delfines que se tienen y se sueltan al cerrar.
- **Delfines:** 27 posturas de 240×160, no 28 de 384×256; así los cuatro ocupan lo que antes uno y medio. El dibujo de cada momento lo elige `core/dolphinPose.ts`.
  El delfín pasa entre las dos mitades del aro.
- **Libro y tienda:** los cuatro retratos van en la lámina de todos (`menus-3d/retratos.py`). Mientras llega, se ve el agua o la peana vacía, nunca el emoji.
- **Estadísticas:** ninguna nueva. No cambia lo que se puede tocar; valen `aquarium-opened`, `tank-opened`, `dolphin-played` y `dolphin-ate`.
- **Pruebas:** `dolphinPose.test.ts`, `tankPlan.test.ts` y `tests/e2e/acuario3d.spec.ts` (tres casos, **escrita y sin lanzar**).
  `bookArt.test.ts` decía que los delfines no tienen retrato; ahora lo tienen, y por eso esa línea ha cambiado.
- **Pendiente:**
  - Burbuja y Ola: el libro dice colores que ya no son los del dibujo. Se arregla en el dibujo, no en el texto (David, 2026-12-28).
  - Medir la memoria en el móvil. Calculado: 29,5 MB con sala, pecera y los cuatro.
  - En el zoo pequeño, el medallón del acuario en el libro es la caja a rayas: la cúpula solo está en la lámina del zoo grande.
  - Las pruebas de `acuario.spec.ts` miran la vista de siempre: decidir qué se hace con ellas cuando la nueva sea la única.

## Cambios de David al verlos en el juego (2026-12-28)

Mandan sobre todo lo anterior. Sin empezar: es el bloque 2 de [ESTADO](../../ESTADO.md).

**Las tres salas.** «Los interiores parecen 2D, no tiene la misma perspectiva que el resto del zoo. Hay que revisar todos los interiores.» La causa: se montaron de frente, con la pared plana
y las baldosas cuadradas. Propuesta de Claude: la misma cámara que el parque (24° y el suelo tumbado al 68 %), con grosor en paredes, muebles y ventanas. Antes de rehacer las tres, **una muestra para David**.

**Clínica**
- Las camillas y la báscula son muy pequeñas para, por ejemplo, un elefante. A la medida del animal más grande que pueda ponerse malito, y con sitio alrededor.
- La estantería de peluches del fondo se cambia por un cuadro o póster de los animales del zoo.

**Tienda**
- Los pedestales, igual: más grandes, ampliando el espacio que ocupan ahora. Ya no vale el «no se mueven» de las peanas; al moverlas cambian también lo que se toca y sus pruebas.
- Las ventanas parecen de mentira: que parezcan de verdad.
- Pósters: solo de los primeros animales y alguno muy caro. Sustituye a los 13, uno por recinto (dudas 1 y 3). Falta concretar cuáles.
- Peluches: aparece el de cada jaula al conseguir su primer animal, como si se vendiera porque ese animal ya está en el zoo.
- Más cosas de adorno que no se compran, como en las tiendas de los zoos de verdad.

**Acuario**
- Sala: aprobados los retoques. Los visitantes de espaldas, más claros; disimular la raya donde se repiten suelo y pared a los lados.
- **Delfines grises:** «cambiamos nuestros dibujos a grises, más como los de verdad». Burbuja, gris azulado con la tripa blanca; Ola, gris oscuro. Los textos del libro se quedan. Manda sobre lo anterior (Burbuja más claro y Ola más fuerte); que sigan distinguiéndose. Detalle en `docs/ESTADO.md`, bloque 2.
- Pecera. Importante, algas y corales: «tiene que parecer un mar vivo».
- Los delfines, por ahora, no se pueden poner malitos. Ya es así (`sickCandidates` en `core/care.ts`), con su prueba en `acuario.test.ts`.

## Muestra del bloque 2 (2026-12-29): aprobada por David

Solo láminas, en el repo privado (`art-work/interiores-3d/muestra-sala/`, con su `LEEME.md`). Nada en el juego. Lo que se propone:

- **Las tres salas,** con la cámara del parque: paredes con tapa y grosor, las de los lados abiertas hacia fuera, y muebles a los que se les ve la parte de arriba. La sala pasa de 320×192 a 344×192.
  En 568×320 se ve al mismo tamaño que hoy; en móviles más anchos, por fuera de la pared se ve el césped. Así no hay nada que repetir a los lados y la raya desaparece.
- **Tienda:** siete pedestales de 46 px (hoy, 28), tres detrás y cuatro delante, y los animales a la medida de la cuidadora: caben el elefante y la jirafa. A 568×320 cada uno se toca en 85×82 puntos y ninguna zona pisa a otra.
  Ventanas con hueco, alféizar, cortinas y el parque detrás. Tres pósters: león, cabra y elefante. Adornos nuevos: postales, gorras, piruletas, globos y una jirafa grande de peluche.
- **Clínica:** camilla baja y acolchada, con rampa, y báscula de plataforma, las dos para un elefante. En la pared, un cuadro con los animales del zoo.
- **Acuario:** cristal hundido en la pared, arrecife con más clases de coral, algas con hojas, peces y una tortuga de adorno; visitantes con sus colores, sin teñir de azul.
- **Delfines:** Burbuja, gris azulado; Ola, gris muy oscuro con su muesca; Perla, casi blanca; Sam, gris cálido con pintas. El lomo, algo más oscuro que el costado.

**Al prepararlo para el juego** (2026-12-29): la cara de la báscula sube por encima del elefante. En la clínica entera, con las dos camillas grandes, la báscula pasa a la derecha y el armario de tarros, a su lado.
Peluches: catorce huecos, uno por recinto (el de su primer animal) y Luna.

**Al verlo en el juego** (2026-12-29), cuatro ajustes en la tienda, para que la fila de delante no estorbe a la de detrás:
- La cuidadora se para 3 px antes: si no, entraba ya al lado de una peana y «¡Comprar!» tapaba la pantera y el panda sin haber tocado nada.
- El bocadillo de comprar va pegado a su animal: las caras de detrás se ven y se pueden tocar.
- El globo del tendero, si va a tapar a un animal, sube junto a las monedas, más ancho si hace falta. Mirado en los 18 idiomas a 568×320.
- Huellitas más pequeñas (`pawRoom`): no se juntan con las de al lado y, con dos filas, caben en 568×320.

**Cómo queda en el código** (2026-12-29):

- Todo sale del plano de cada sala (`sala.json`): medidas, peanas, camas, cristal, puerta y muebles. Por dónde se anda se calcula con los muebles (`core/roomSpots.ts`); detrás del mostrador no se entra.
- Los pósters ya no cambian ni se desenrollan: los tres van pintados en la pared. Al abrir una jaula sale en la estantería el peluche de su primer animal; al completar una, nada nuevo.
- En las peanas, cada animal a su tamaño: elefante y jirafa, grandes; los demás, a la medida de la cuidadora. La cruz de la clínica ya no late (va en la pared).
- Pecera: ocho peces de fondo que van y vienen por detrás de todo. Con «reducir movimiento», quietos.
- Si no llegan los dibujos, la sala lisa tiene los mismos sitios. Sin la vista nueva o sin arte importado, la sala de siempre, con sus cinco peanas.
- **Estadísticas:** ninguna nueva. No hay nada nuevo que tocar: peanas, camas, cristal y libro avisan como antes.
- Pruebas de juego escritas y sin lanzar: `tienda3d`, `clinica3d` y `acuario3d`, rehechas.

**Falta:** sacar por piezas las tres salas y todas las hojas de los delfines (también libro, tienda, fuente y cartel), cambiar los sitios en `sala.json` y en los mapas, el reparto de los siete pedestales y sus pruebas.
La tienda deja de medir 320×192: revisar `interiorLayout`, `Room3d` y las pruebas que cuentan cinco peanas.

## Dudas para David

1. **¿Un póster por recinto o uno por animal?** Recomiendo **por recinto (13)**: caben grandes y se entienden. Con más de cincuenta serían sellos.
2. **¿Que pase algo al tocar un póster?** Recomiendo **que no, de momento**: así nadie toca allí pensando que compra. Más adelante, el animal
   podría hacer su sonido.
3. **¿Siluetas de los que faltan?** Recomiendo **sí, muy suaves**: da curiosidad sin pedir nada.
4. **¿El cartel de la tienda, sin letras?** Recomiendo **sí, solo el dibujo**.
5. **¿Tendero y veterinarios en 3D?** Recomiendo **sí, a la vez que su sala**.
6. **¿Cambiar la cruz roja por una verde con huella en todo el juego?** Recomiendo **sí, y sin esperar a los interiores**.
