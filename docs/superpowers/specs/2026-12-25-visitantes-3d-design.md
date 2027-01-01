# Visitantes y cuidadores del parque en 3D (spec)

**Estado: publicado en la 2.14.0.** Salieron 33 visitantes y dos cuidadores. Las notas fechadas recogen la preparación.

**Antes de publicar (2026-12-26):** el código ya funcionaba con la vista nueva. David pidió corregir cejas, pestañas y nacimiento del pelo. El resultado está en «Cómo quedó». David ha pedido empezar los visitantes ya. El reparto, los gestos y los números son **propuestas**
hasta que los vea; lo decidido por él va marcado. Sigue las normas de `../plans/2026-12-25-animales-3d-noche.md` y el estilo aprobado del parque.

## Qué se quiere y por qué

Que la gente que pasea por el zoo sea de la misma película que la cuidadora y los animales nuevos, y que el parque parezca un sitio al que va todo el mundo:
niños, mayores y abuelos, distintos entre sí. Un niño que no lee tiene que poder decir «ese es el abuelo del bastón».

**Entra:** los visitantes del parque (andar, pararse, gestos, acariciar y sentarse en los bancos) y **dos cuidadores** que trabajan por él.
**No entra:** tocarlos o hablar con ellos, montar en 3D (tiene su propia spec), la heladería, la taquilla, y textos nuevos.
**Sería un fracaso** aunque quede bonito: que parezcan el mismo muñeco con otra camiseta, que alguno sea una caricatura de su origen, que tapen a los animales o a la
cuidadora, o que el móvil vaya a tirones.

## Lo que hay hoy (leído en el código)

| Qué | Cómo es | Dónde |
|---|---|---|
| Cuántos | **14 a la vez** en el parque, con **8 dibujos** que se repiten | `world/VisitorCrowd.ts` |
| Tamaño | Dibujo de 16×32 px; 3 pasos en 4 direcciones, sin diagonales | `world/Actors.ts` |
| Andar | A 28 px/s (la cuidadora, a 64), solo por casillas de camino, hacia donde haya menos gente | `core/wander.ts` |
| Pararse | De 0,8 a 3 s, quietos del todo. No miran a los animales a propósito ni se sientan | `VisitorCrowd.setRoute` |
| Acariciar | 3 de cada 10 paseos van a las ovejas o al establo, si están comprados; 3 personas dentro como mucho; se quedan de 2,5 a 4,5 s y salen corazones | `core/petting.ts`, `Pens.ts` |
| Montar | Quien se para junto a un caballo libre da una vuelta con una hoja propia por visitante y caballo (8×4 = 32); luego, 20 s sin repetir | `Pens.startRides`, `world/Mount.ts` |
| Acuario | De 1 a 3 en la sala: entran, miran el cristal de espaldas, dan un saltito con carita cuando salta un delfín, y salen | `AquariumScene.ts` |
| Bocadillos | Ninguno. Lo único que sale es el corazón, y en el acuario la carita | — |
| Tocarlos | No se puede | — |
| Bancos | 7, solo adorno: cuatro en la plaza y tres por los caminos. El parque nuevo suma 11 | `scripts/make-zoo-map.mjs` |
| Guardado | Nada: cada vez salen en sitios al azar | — |

## Formas de hacerlo

| Forma | A favor | En contra |
|---|---|---|
| **A. Un cuerpo común con piezas que se cambian, y una hoja por visitante** (propuesta) | Se modela una vez; el juego solo enseña imágenes, como con los animales; uno nuevo es una ficha de datos | Cada visitante gasta su hoja, aunque comparta cuerpo |
| B. Montar al visitante en el juego por capas: cuerpo, ropa y pelo | Menos memoria con muchos visitantes | Cinco imágenes por persona en vez de una, y el pelo que tapa el brazo sale mal en unas vistas |
| C. Pocos muñecos y cambiarles el color | Lo más barato | Se nota que son el mismo: justo lo que no se quiere |

## Lo que ha dicho David al ver la primera lámina (2026-12-26)

- **Bien:** la ropa, los dos niños del grupo, `duo-hombre`, `mayores-ella` y todos los que van sueltos.
- **Pelo:** `grupo-mujer`, con más flequillo. `grupo-hombre`, muy corto y solo un poco levantado por delante. `duo-mujer` y `duo2-rizos`, con bastante menos volumen. `mayores-el`, con poco pelo, como un hombre mayor.
- **`cuidador-alto`, sin gorra:** se tiene que ver su pelo, liso y peinado hacia delante. **`cuidador-bajo`,** de un castaño más claro.
- **`volantes`, con las gafas rosas.**
- Repasar brazos y piernas de todos, y el león de peluche de `sofi`, que parecía hecho de trozos sueltos.
- **`iker` no monta a caballo, y `wen`, el abuelo del bastón, tampoco** (2026-12-26).
- **`grupo-nina`, con dos coletas altas** en vez de trencitas, goma amarilla, frente despejada y cejas más marcadas (2026-12-26).
- **Más visitantes, chicos y chicas de distintas culturas.** El número y quiénes son es propuesta: seis más.
- **Una familia brasileña que va siempre junta:** dos adultos y un niño. Con ella son **26 en total**.

## El reparto (propuesta)

Veintiséis visitantes, para que **no se repita ninguno**. Los dos cuidadores van aparte, en su apartado. Son muñecos, no retratos. Ropa de calle de hoy, nunca disfraces de un país. Los nombres son solo para los archivos: no salen en el juego.
**Ningún visitante lleva camisa verde con pantalón beige**: es el uniforme del zoo y solo lo llevan la cuidadora y los dos cuidadores.

| Archivo | Quién | Por lo que se le reconoce de lejos | Gesto propio | Alto (px) |
|---|---|---|---|---|
| `grupo-nina` | **Grupo de cuatro que va junto** (David): niña, la mayor de los dos niños, pelo castaño oscuro con raya en medio | **Dos coletas altas** con goma amarilla, **gafas moradas**, sonrisa; **vestido berenjena** de terciopelo con manga abullonada, camiseta blanca de manga larga debajo, medias claras y botas negras de cordones | Se coloca las gafas | 30 |
| `amara` | Niña de piel muy oscura | **Dos moños redondos** con lazos, audífono y vestido naranja | Gira y le vuela el vestido | 27 |
| `volantes` | Niña que pasea **suelta** (David), sonrisa grande; pelo castaño largo y liso, **suelto**, con mechones finos en la frente | **Gafas rosas rectangulares**, bien grandes; camiseta blanca de manga corta **con volantes**. Propuesta: falda de vuelo amarilla y zapatillas rojas | Se pone de puntillas, con la mano de visera, para ver mejor | 28 |
| `iker` | Niño de piel tostada, rizos negros | **Silla de ruedas** con ruedas amarillas; jersey turquesa | Levanta los brazos, contento | 26 |
| `sofi` | La más pequeña, de rasgos asiáticos, pelo negro | Gorro con orejas de oso y **un peluche** más grande que su cabeza | Abraza al peluche | 22 |
| `grupo-nino` | El pequeño del grupo, por debajo del hombro de la niña; pelo castaño corto **de punta** | **Gafas redondas azul oscuro**; camisa blanca de cuadritos con el cuello morado por dentro, pantalón caqui y botines oscuros | Da saltitos señalando | 19 |
| `laila` | Mamá de piel morena | **Pañuelo lila** en la cabeza y vestido largo malva | Saluda con las dos manos | 37 |
| `grupo-mujer` | Mujer del grupo | **Melena pelirroja cobriza** hasta los hombros con flequillo largo, hasta las cejas, sonrisa grande; camisa blanca remangada y vaqueros oscuros | Se ríe y aplaude | 36 |
| `grupo-hombre` | Hombre del grupo, **alto y delgado**, pelo castaño oscuro muy corto, solo un poco levantado por delante | **Gafas rectangulares negras**, sonrisa tranquila; camisa blanca de manga larga, pantalón verde oliva y cinturón oscuro | Saluda con el brazo en alto | 40 |
| `kofi` | Papá de piel muy oscura | Muy alto, jersey mostaza y **gorra al revés** | Baila un poco | 40 |
| `mayores-el` | **Un abuelo y una abuela que van juntos** (David): él, corpulento, sonrisa tranquila | **Poco pelo, canoso y peinado hacia atrás**, con la frente despejada, gafas rectangulares azul oscuro; **chaquetón azul marino abierto** sobre chaleco acolchado gris azulado, y vaqueros | Se ajusta el chaquetón, satisfecho | 36 |
| `wen` | Abuelo de rasgos asiáticos | **Bastón**, chaleco granate y barbita blanca | Señala con el bastón | 33 |
| `mayores-ella` | Ella, sonrisa grande, pelo corto y muy rizado, castaño cobrizo | **Bufanda gorda de punto beis**; plumífero verde oliva, pantalón gris y bolsito beis | Se arropa con la bufanda | 32 |
| `duo-mujer` | **Dos adultos que van juntos** (David): ella, sonrisa y labios granate | **Melena larga, negra y muy rizada**, y **collar grande de colores** (naranja, rosa, verde y morado); blusa negra ancha, falda negra y zapatos morados | Se toca el collar, contenta | 37 |
| `duo-hombre` | Él, más alto, pelo castaño oscuro corto peinado hacia un lado | **Barba corta oscura**, gafas finas azul grisáceo, sonrisa grande; camisa blanca de rayitas azules, vaqueros y zapatos marrones | Señala y se vuelve hacia ella | 40 |
| `duo2-rizos` | **Dos mujeres que van juntas** (David): la más baja, sonrisa grande | Pelo castaño oscuro **rizado por los hombros**; jersey negro con una **franja en V** lila, naranja y verde en el pecho; pantalón negro | Baila moviendo los hombros | 35 |
| `duo2-lunares` | La más alta, sonrisa grande | Pelo castaño liso por los hombros con las **puntas más claras**; **blusa crema de lunares negros** con pajarita negra y falda negra | Aplaude y se ríe | 38 |

| `trio-mujer` | **Familia brasileña que va junta** (David): la madre, piel morena, rizos castaños largos | **Vestido verde vivo** con ribetes amarillos | Baila | 35 |
| `trio-hombre` | El padre, piel oscura, pelo muy corto y barba | **Camiseta amarilla con ribete verde** y pantalón corto azul, sin escudo ni letras | Saluda con los dos brazos | 39 |
| `trio-nino` | El hijo, rizos cortos | Camiseta azul con franja amarilla y **un balón** bajo el brazo | Da toques al balón | 22 |
| `priya` | Chica india | **Trenza larga** sobre el hombro; túnica fucsia con ribete amarillo | Baila | 33 |
| `nayra` | Niña andina | **Dos trenzas** con gomas rosas; jersey de rayas y falda azul | Aplaude | 30 |
| `ingrid` | Chica nórdica | **Melena rubia**; sudadera azul con capucha | Saluda con las dos manos | 35 |
| `hiro` | Chico japonés | **Pelo negro liso con flequillo**; sudadera verde lima con capucha | Aplaude | 36 |
| `omar` | Niño marroquí | Pelo corto rizado; camiseta de **rayas turquesa** y pantalón corto naranja | Saluda con las dos manos | 27 |
| `mateo` | Chico caribeño | Camiseta morada y **mochila roja** | Baila | 38 |

- **En la ropa, ni letras ni marcas.**
- Catorce mujeres y niñas y doce hombres y niños. Trece van sueltos y trece en cinco grupos (cuatro, la familia de tres, dos adultos, dos mujeres y dos abuelos).
- El plumífero de `mayores-ella`, oliva oscuro y apagado, para que no se confunda con el verde de la cuidadora.
- **Las dos de rizos no se confunden:** `duo-mujer` lleva la melena negra, más larga, y el collar; `duo2-rizos`, el pelo castaño por los hombros y la franja en V, ancha para que se vea en pequeño.
- **Las dos niñas con gafas no se confunden:** `volantes` las lleva rosas, con el pelo suelto y ropa clara (blanco y amarillo); `grupo-nina`, moradas, con dos coletas altas y vestido berenjena. De espaldas se ven la melena suelta y la falda amarilla.
- Los cuatro del grupo llevan gafas (tres) y blanco (los cuatro, en parte): se les distingue por el alto, el pelo y el color de abajo. Se mira en la lámina a tamaño de juego.
- Cada rasgo se tiene que ver con el muñeco a su tamaño de juego: el que no se vea, se agranda o se cambia.
- **De espaldas también se les distingue:** moños, gorra, pañuelo, coletas, melena cobriza, silla.
- La cuidadora mide 36; los niños, unas tres cuartas partes. El moño, el gorro y los moñitos no cuentan en el alto.

## El cuerpo común

- Sale de la cuidadora (`art-work/cuidadora-3d/cuidadora_juego.py`, repo privado): cabeza grande, ojos con brillo, mofletes y brazos y piernas que doblan solos.
- **Tres figuras** con las mismas posturas: niño, mayor y abuelo (algo encorvado). Cambian el largo de piernas y tronco y el tamaño de la cabeza.
- **Piezas:** piel, forma de la cara, ojos, pelo, gorro, gafas, barba, parte de arriba, parte de abajo, calzado y lo que lleva en la mano o a la espalda.
- **Una ficha por visitante**, solo datos. Añadir uno más es escribir su ficha y sacar sus dibujos: el juego usa los que encuentre, sin tocar el código de los paseos.
- **La silla** es una pieza con dos ruedas que giran y un asiento a la altura de los bancos. `iker` va siempre sentado; al andar, las manos empujan los aros.
- Luz, cámara y tacto de la cuidadora: 24° en todos los muñecos. Es lo que usan las láminas aprobadas con la vista B: solo se acorta el suelo.
- Script y un `.blend` por muñeco (norma de David), en `art-work/visitantes-3d/`, repo privado.

## Los gestos (propuesta)

Siempre **uno a uno y tranquilos**: la mirada tiene que ir a los animales.

| Gesto | Cuándo | Vistas | Dibujos |
|---|---|---|---|
| Andar | De paseo | Las cinco de siempre (`WALK_VIEWS`); la derecha, del revés | 5 × 6 |
| De pie | Al pararse | Las cinco | 5 |
| Parpadear | De pie y de frente | De frente | 1 |
| Saludar | La cuidadora pasa a menos de 40 px; uno por minuto y persona | De frente | 3 |
| Señalar, con cara de «¡mira!» | Se para con un recinto cerca: se vuelve hacia él | De lado | 2 |
| Reír | Detrás de señalar o de acariciar | De frente | 2 |
| Acariciar, agachándose | Donde hoy: ovejas y establo | De lado | 2 |
| El suyo propio | De tarde en tarde: cada 15–30 s, y solo dos personas a la vez en pantalla | De frente | 3 |
| Sentado: quieto y mirando a los lados | En un banco | De frente 3, de lado 2, de espaldas 1 | 6 |
| | | **Total** | **54** |

- Seis pasos en vez de los ocho de la cuidadora: van a menos de la mitad de velocidad. Si en la lámina de andar se ve a saltos, se vuelve a ocho.
- `iker` no se agacha: se inclina desde la silla. Tiene los mismos nombres de dibujo que los demás.
- Durante el tutorial, solo andan y se paran, como ahora.
- Los corazones de acariciar siguen igual. Bocadillos, ninguno.

## Los que van juntos

Una sola regla para **grupos de dos o más**: el grupo de cuatro, los dos adultos, las dos mujeres y los dos abuelos. Uno guía y elige adónde ir; los demás acompañan y no tienen paseo propio. Cada grupo es una ficha con quiénes
son, quién guía y quién es niño. Lo de abajo, «Las parejas», vale también para el grupo mientras no se diga otra cosa.

### Las parejas

**Decidido por David:** van siempre juntas, una al lado de la otra o una persona detrás donde no caben; se paran ante la misma jaula, se esperan y se van a la vez. El cómo es propuesta.

| Pareja | Guía | Paso |
|---|---|---|
| Los dos adultos: `duo-mujer` y `duo-hombre` | Ella | 28 px/s |
| Las dos mujeres: `duo2-rizos` y `duo2-lunares` | `duo2-rizos` | 28 px/s |
| El abuelo y la abuela: `mayores-el` y `mayores-ella` | Ella | **22 px/s**, más tranquilos: es un dato de cada grupo |

- **Lado a lado:** a 14 px. Medido en el mapa: **ningún camino tiene menos de dos casillas de ancho** (1.122 de las 1.589 casillas son de caminos de dos), así que caben en todos. Si el sitio de al lado
  no se pisa (puertas, esquinas, junto a un adorno), quien acompaña se pone **detrás**, a 14 px, por donde ha pasado quien guía, y vuelve a su lado cuando hay sitio. Pasa de un sitio a otro andando, nunca de golpe.
- **Quien es más bajo, siempre delante para quien mira:** andando de lado, va por abajo de la pantalla; así no se le tapa. En las tres parejas es quien guía.
- **De la mano, de vez en cuando (David, 2026-12-26):** las tres parejas, y también los dos adultos del grupo de cuatro y los de la familia. Brazos caídos y manos juntas a la altura de la cadera. Propuesta:
  - **Uno de cada tres paseos,** por sorteo sin repetir más de dos seguidos, y de 6 a 12 s cada vez. Nunca dos parejas a la vez en pantalla si se puede evitar.
  - **Solo andando lado a lado y ya colocados:** se cogen cuando los dos están a menos de 2 px de su sitio. Se sueltan al ponerse uno detrás del otro, al girar a otra vista, al pararse ante una jaula, señalar, sentarse, montar o cruzar
    una puerta. Al girar vuelven a colocarse andando y se la dan otra vez si queda tiempo.
  - **Lleva dibujos propios** (hoja `mano`: 35 por persona, 10 personas), porque la distancia entre los dos tiene que ser exacta: está en `juego/parejas.json`. Si falta la hoja de uno, ninguno la da.
- **Se esperan:** si quien acompaña queda a más de 28 px, quien guía se para hasta que llega. Para alcanzarla puede ir un poco más deprisa (36 px/s) para alcanzarlo, sin salirse de lo que se pisa.
- **Pararse y salir:** se paran a la vez, miran a la misma jaula y echan a andar a la vez, con un solo rato de espera para los dos. Señalan los dos, o señala uno y ríe el otro.
- **Entrar e irse:** hoy nadie entra ni sale del parque: todos están desde el principio y no paran de pasear. Los dos aparecen juntos y siguen juntos. Entrar e irse a la vez vale para las ovejas y el
  establo y, cuando se haga en 3D, para la sala del acuario, donde ocuparán dos sitios.

| Dónde | Qué hacen |
|---|---|
| **Ovejas y establo** | Entran solo si caben los dos: caben 3, así que tiene que haber sitio para 2. Al entrar cuentan los dos desde que echan a andar. Si no caben, otro paseo |
| **Montar** | Sube uno si hay un caballo libre; el otro se queda parado donde está, mirándolo, y no se va. Si queda otro caballo libre a su lado, puede subir también. Al bajar el último se juntan andando y salen. Vale con cualquiera de las dos personas |
| **Banco** | Solo uno con **los dos sitios libres**; los reservan a la vez. Se sientan y se levantan juntos. Si no hay ninguno, no se sientan. Nadie ocupa el segundo sitio aunque uno tarde |
| **Tope de visitantes** | Cuentan como dos dentro del tope |
| **Falta el dibujo de uno** | Las dos hojas se piden y se sueltan juntas. Hasta que estén **las dos** no aparece ninguno; nunca sale el dibujo antiguo |
| **No encuentran cómo juntarse** | Si a los 10 s de bajar del caballo no hay camino, quien acompaña aparece al lado de quien guía cuando ninguno de los dos se ve en pantalla |
| **Tutorial** | Andan juntos; sin gestos ni darse la mano, como los demás |

### El grupo de cuatro que va junto

**Decidido por David:** dos niños (`grupo-nina`, `grupo-nino`) y dos adultos (`grupo-mujer`, `grupo-hombre`), los cuatro siempre juntos, aparte de las parejas. El cómo es propuesta.

- **Andan dos y dos:** los niños en una fila y los adultos en otra, a 14 px de lado y 16 entre filas. Ocupan dos casillas de ancho: caben en todos los caminos. Guía la niña.
- **Los niños delante,** menos cuando andan **hacia arriba** de la pantalla: ahí irían detrás de dos adultos que los taparían enteros, así que van delante los adultos. Solo cambian de orden si el tramo hacia
  arriba tiene más de seis casillas, para no cruzarse en cada esquina. Andando de lado, el más bajo de cada fila va por abajo.
- **Nadie se queda atrás:** si alguno está a más de 32 px de su sitio, los demás se paran. Los niños nunca quedan solos: siempre hay un adulto a menos de 48 px.
- **Ante una jaula se ponen en una sola fila a lo largo de la valla,** los niños en medio y un adulto en cada punta. Ocupan una casilla de fondo y dejan libre el resto del camino. Se quedan de 6 a 9 s.
- **Para no tapar:** no se paran a menos de 24 px de una puerta, un cartel redondo o un tablero, ni donde ya hay gente parada. Si la jaula queda por encima del camino y hay un animal pegado a la valla justo
  detrás de ellos, buscan otro tramo.

**Que no estorben.** Los visitantes no chocan con nadie ni se pueden tocar (comprobado en el código): la cuidadora los atraviesa y un toque sobre ellos llega al suelo. No pueden atascar nada; lo único que pueden
hacer es taparla. Por eso, si ella está a menos de 40 px y viene de frente, pasan a fila de uno por un lado del camino. Las puertas las cruzan siempre en fila de uno y nadie se para dentro.

| Dónde | Qué hace el grupo |
|---|---|
| **Ovejas** | Caben 3 personas: entran **los dos niños con un adulto**, y solo si no hay nadie dentro. El otro adulto espera fuera, junto a la valla y a un lado de la puerta. Eligen un animal que esté a menos de 64 px de la entrada. Si no caben los tres, otro paseo |
| **Establo** | Igual. Dentro, monta el que esté junto a un caballo libre, de uno en uno; los demás esperan mirándolo. Salen cuando todos han bajado |
| **Banco** | Uno con los dos sitios libres: se sientan los niños, y los adultos se quedan de pie, uno a cada lado, sin ponerse delante. Si a los lados no hay sitio, en el borde del camino |
| **Acuario** | Hoy caben 3 a la vez y hay 4 sitios. Sigue como está hasta que se rehaga. Entonces, propuesta: el grupo entra **solo con la sala vacía** y ocupa los 4 sitios; el tope sube a 4 solo para él. Mientras no esté hecho, nadie que vaya en grupo sale allí suelto |
| **Tope de visitantes** | Cuentan como cuatro dentro del tope |
| **Falta el dibujo de alguno** | Las cuatro hojas se piden y se sueltan juntas. Hasta tener las cuatro no aparece ninguno |
| **Se encuentra con una pareja** | Se cruzan y siguen: no se mezclan ni se paran en el mismo tramo de valla |
| **Tutorial** | Andan juntos, sin gestos ni jaulas ni bancos |

### La familia de tres que va junta

**Decidido por David:** `trio-mujer`, `trio-hombre` y `trio-nino`, siempre juntos. El cómo es propuesta: las mismas reglas que el grupo de cuatro, con tres sitios. El niño va delante y los dos adultos detrás, uno al lado del otro; ante una jaula, el niño en medio. Caben los tres en ovejas y establo si no hay nadie dentro; en el banco se sientan el niño y un adulto. Cuentan como tres en el tope.

### Cuántos a la vez

**Decidido por David:** 17 visitantes y, al ver la lámina, **más**. Propuesta: **26** (hoy, 14) y, aparte, los dos cuidadores, que no cuentan en el tope. Los visitantes se reparten por el parque en 18 sitios (13 sueltos y 5 grupos).

- **El tope es un solo número,** `VISITOR_COUNT` en `world/VisitorCrowd.ts`. La lista va en orden: uno suelto, los cinco grupos y el resto de sueltos. Al bajarlo salen los del final: hasta 14 no se parte ningún grupo.
**En el código:** la regla, en `core/group.ts`, sin Phaser y con sus pruebas; `VisitorCrowd` solo la usa. El dibujo de siempre de cada muñeco va escrito en su ficha, para que un niño no salga como un señor
mayor si falta el suyo. El primero de la lista va siempre suelto: es el que usan las pruebas de hoy.

## Los dos cuidadores

**Decidido por David:** dos niños que trabajan en el zoo, `cuidador-alto` y `cuidador-bajo`. Son independientes, saludan a la cuidadora cuando la ven, se saludan entre ellos y hacen cosas graciosas: **«graciosos pero no tontos»**. Llevan **el mismo uniforme que ella, con los mismos colores**, para que se note que también son cuidadores.
**No son visitantes:** ni van juntos, ni cuentan en su tope. También ha decidido **las ocho gracias** y que a la cuidadora la saluden **de dos formas como mínimo, y no siempre que se acerque**. Lo demás de este apartado es **propuesta**.

| Archivo | Cara y pelo | Para distinguirlos | Alto |
|---|---|---|---|
| `cuidador-alto` | El mayor, delgado; pelo castaño oscuro liso con volumen arriba y **flequillo peinado hacia delante**, hasta las cejas, sonrisa grande | **Sin gorra** (David): se le reconoce por el flequillo y la escoba | 30 |
| `cuidador-bajo` | Una cabeza más bajo; pelo **castaño claro**, corto, **peinado hacia arriba y a un lado por delante**, sonrisa tranquila | **Pañuelo azul marino** al cuello y una regadera | 24 |

- **El mismo uniforme que la cuidadora** (David): camisa verde, pantalón corto beige, cinturón, botas y calcetines, con sus mismas piezas y colores del modelo de ella.
- **Para que el jugador no los confunda con ella:** pelo corto en vez de coleta, más bajos (30 y 24, y ella 36), la herramienta en la mano y, el bajo, el pañuelo. El detalle es pequeño y **no tapa el uniforme**: el pañuelo
  va ceñido al cuello, por encima de la camisa. Se comprueba en la lámina, los tres juntos a tamaño de juego.
- **Cada uno por su zona:** el alto, la mitad de arriba del parque; el bajo, la de abajo. Andan a 28 px/s por los caminos y se paran a trabajar junto a farolas, macetas, papeleras y vallas, de 4 a 8 s. Nunca
  delante de una puerta, un cartel o un tablero.
- **Se cruzan:** cada 90–150 s, uno de los dos elige un sitio de la zona del otro.
- **Solo ambiente.** No dan de comer, ni limpian animales, ni curan, ni dan monedas, ni se tocan. En sus cubos solo hay agua, hojas o nada: nunca comida, para que nadie piense que ya está hecho. No montan, no entran en
  ovejas, establo ni acuario, y no se sientan en bancos. Los animales no reaccionan a ellos: no están en la lista de gente que mira el recinto (`people()`).

### Los saludos

| Saludo | Cuándo | Cómo |
|---|---|---|
| **A la cuidadora** | Ella entra a menos de 64 px, los dos en pantalla, y toca saludar (abajo) | Se para, se vuelve hacia ella y hace uno de sus dos saludos, 1 s. Luego sigue con lo suyo |
| **Entre ellos** | A menos de 28 px uno de otro y los dos libres | Se paran, chocan la mano arriba y abajo y ríen. Un segundo y medio, y cada uno sigue su camino |

- **Dos formas cada uno,** que se alternan: nunca la misma dos veces seguidas. Se distinguen por la silueta, un brazo o los dos.

| | Una | La otra |
|---|---|---|
| `cuidador-alto` | **Mano en alto:** el brazo bien estirado, de lado a lado | **Mano a la frente:** la lleva hacia ella y guiña un ojo; la otra mano, en la escoba plantada |
| `cuidador-bajo` | **Mano rápida:** a la altura de la cara, con la cabeza ladeada y sonrisa | **Saltito:** un salto con los dos brazos arriba |

- **No siempre: una de cada dos veces.** Se decide **una sola vez, cuando ella entra** a menos de 64 px, y vale hasta que se aleja a más de 120: si sale que no, él sigue con lo suyo aunque ella se quede al lado.
- **Sin rachas raras:** se sortea con una bolsa de un «sí» y un «no», que se baraja al vaciarse. Así nunca hay más de dos saludos seguidos ni más de dos veces seguidas sin saludar. La primera vez de cada partida
  es siempre «sí», para que el niño los conozca. Cada cuidador lleva su bolsa.
- **Pausa:** tras saludarla, 45 s. Si ella vuelve antes, no saluda y esa vez no gasta bolsa. Entre ellos, 60 s. Si a los dos les toca a la vez, saluda uno y, medio segundo después, el otro.
- **Si le tocaba y no pudo** (ella ya se había ido al acabar el choque de manos), ese «sí» se guarda para la próxima.
- **Al jugador no se le para ni se le estorba:** la cuidadora sigue andando y nadie va hacia ella. Los atraviesa, como a los visitantes.
- **Ella devuelve el saludo** solo si está quieta, con el gesto `saluda` que ya tiene. Cualquier toque lo corta, como hoy.
- Si le toca saludarla, gana a lo demás: una gracia se corta; un choque de manos se termina y luego la saluda, si sigue cerca.

### Las gracias (decididas por David)

Sin palabras y sin hacerse daño. De 2 a 4 s, una cada 25–50 s, **nunca los dos a la vez en pantalla** y sin repetir hasta que salgan todas. Se cortan si hay que saludar. Lejos de la pantalla no se hacen.

**La gracia sale de que son hábiles, listos y alegres,** nunca de que les salga mal. Acaban siempre bien, con cara de pillo o de orgullo; ninguna de despiste, susto o torpeza.

| `cuidador-alto` | `cuidador-bajo` |
|---|---|
| **Hojas al vuelo:** el viento levanta su montoncito, las caza todas en el aire con el recogedor y guiña un ojo | **El arcoíris:** levanta la regadera, dibuja un arco de agua, sale un arcoíris pequeño y lo presenta con el brazo |
| **La escoba guitarra:** toca un solo, acaba con un giro y saluda a su público | **La mariposa amiga:** alarga el dedo, se le posa, sonríe y la echa a volar con un gesto suave |
| **La escoba en equilibrio:** la sostiene de pie en la palma, la lanza, da una vuelta y la coge | **El truco del cubo:** le da la vuelta para enseñar que está vacío, saca una flor y hace una reverencia |
| **La torre de cubos:** se inclina, la endereza con un golpe de cadera y sigue, tan orgulloso | **Riega bailando:** un paso a cada lado, un chorrito a cada maceta, una vuelta y la última sin mirar |

### Cuándo no

| Momento | Qué hacen |
|---|---|
| Ella da de comer, limpia, cura, está en la tienda o mira el mapa | El parque se para entero, como hoy (comprobado en el código), y ellos también. Al volver, 3 s sin saludos ni gracias |
| Ella va a caballo | La saludan igual (una de cada dos), mirando un poco hacia arriba. Ella no devuelve el saludo |
| Tutorial | No aparecen. Si ya estaban, porque se repite desde el menú: solo andan, se alejan de ella y, al salir de la pantalla, se quitan hasta que acabe |
| Falta la hoja de uno | **Ese no sale,** y el otro sigue igual, sin choque de manos. No hay dibujo de siempre para ellos, así que sin arte el parque queda como hoy |
| Falta solo la hoja de las gracias | Anda, trabaja y saluda, sin gracias |

**En el código:** `core/staff.ts` recibe el azar de fuera, para que las pruebas usen semillas fijas (zonas, pausas, saludos y gracias; sin Phaser) y `world/StaffCrew.ts`. No pasan por `VisitorCrowd`: así no pueden montar, acariciar ni sentarse, ni cambian las pruebas de los visitantes.

## Los bancos

**Decidido por David:** los bancos están junto a su camino y quien se sienta **mira al camino**.

1. De cada paseo, 1 de cada 6 termina en un banco libre (propuesta). Como mucho la mitad de los bancos con gente, para que parezca un paseo y no una sala de espera.
2. Anda por el camino hasta la casilla más cercana al banco, y de ahí al asiento en línea recta. Si está a más de 32 px o hay algo en medio, ese banco no se usa.
3. Se sienta con un saltito corto, mirando hacia donde mira el banco. Está de 8 a 15 s y vuelve al camino por donde vino.
4. **Dos sitios por banco**, a 8 px a cada lado del centro. Cada sitio lo tiene una sola persona desde que echa a andar hacia él.
5. `iker` no se cambia de asiento: se para al lado del banco, en el borde del camino, mirando igual.

**Lo que da el parque** (acordado el 2026-12-25; todavía no está en el juego): cada banco del mapa lleva `mira` («abajo», «arriba», «izquierda» o «derecha»), `asientos` (dos puntos
[x, y] en px del mapa, a 8 px del centro a lo largo del banco) y `altoAsiento` (px de pantalla que sube el asiento). Un banco sin esos datos no se usa. De perfil, un asiento queda más arriba
que el otro: las dos personas van por delante del banco y, entre ellas, la de más abajo tapa a la otra. Con el banco de espaldas a la
pantalla, el respaldo va **por delante** de la persona y solo se le ven los hombros y la cabeza; en los demás casos, la persona va por delante.
Hasta que los bancos nuevos estén puestos nadie se sienta: los de hoy son planos, y se vería a la gente flotando.

## Cómo entra en el juego

- El dibujo de siempre sigue mandando en el sitio, el paso y la profundidad. Encima va el 3D, con `dress` (`world/Leon3d.ts`), como los animales. **Si falta la hoja, o no ha llegado, el visitante espera sin verse: nunca sale el dibujo antiguo** (`2026-12-26-todo-nuevo-design.md`, regla 3). Los paseos de los que aún no se ven siguen su curso, y aparecen al llegar su hoja, fuera de la pantalla si se puede.
- Nuevo `core/visitor3d.ts` (sin Phaser): qué dibujo toca según ande, se pare, acaricie o se siente. Nuevo `world/Visitor3d.ts`: lo viste y carga su hoja.
- Nuevo `data/visitors3d.ts`: las fichas del juego (nombre de la hoja y alto). Cada visitante coge una, así que no se repiten.
- **La lista de 8 dibujos de siempre no se toca:** de ella dependen el acuario, las hojas de montar y sus pruebas. Cada visitante lleva dos datos: su dibujo de siempre (0–7) y su muñeco (0–25).
- **La vista B** cambia dónde se pinta cada cosa. Los visitantes pasan por los mismos sitios que la cuidadora (`Walker`, `depthForY`), así que lo que se haga para ella les sirve. No se hace aparte.
- **El puente** es una cuesta suave, sin escalones (mirado en su pieza): la silla pasa. Que siga así al construirlo.

**Montar a caballo.** Decidido el 2026-12-26: los visitantes entran en el juego **junto con su monta en 3D**, así que nadie cambia de persona al subirse; si la hoja de montar no ha llegado, no sube. Lo que sigue es la propuesta de antes. Mientras no haya monta en 3D, quien monta sale con su hoja de siempre, y se le vería cambiar de persona al subirse. Propuesta: **con los muñecos puestos, los visitantes no
montan hasta que esté la monta en 3D**. No se hace sin el sí de David, porque quita algo que ya está en Play; si dice que no, se queda el cambio de dibujo.

Cuando esté la monta (`2026-12-25-monta-3d-design.md`), el visitante es una hoja aparte encima del caballo. **Acuerdo con esa spec:**

- Se aceptan sus puntos de cadera, rodillas, tobillos y manos, y la escala `px por unidad / 6,667`. El cuerpo común ofrece la función que lo coloca con esos puntos, sin escena ni cámara.
- Son **5 dibujos sentado, uno por vista** (`pie-abajo0`, `pie-lado0`…), en su propia hoja de 144 px (unos 0,3 MB), cargada solo para montar: no entra en las cuentas de abajo. El vaivén lo pone el juego.
- Son **24 personas y no 8** (ni los cuidadores, ni `iker`, ni `wen` montan), así que la hoja se llama por la persona (`monta-amara`) y no por el número de `visitorMountedPiece`, que solo llega a 8 y sigue para el dibujo de siempre.
- **`iker` y `wen` no montan** (David): uno va en silla de ruedas y el otro con bastón. En el código, su ficha lleva `monta: false` y nunca cogen un caballo, vayan solos o se paren al lado de uno libre. No tienen hoja `monta-`, y tampoco salen con el dibujo de siempre a caballo.
- Todos se modelan a **7,5 px por unidad, como la cuidadora**, y cada figura ya con su tamaño: la escala sobre el caballo es 1,125 para todos, niños incluidos.
- Montados llevan las dos manos en las riendas. Bolsito y peluche no se ven; gorro, gorra, coletas y moños se quedan. La melena de `duo-mujer` y su collar se quedan. Los vestidos (`laila`,
  `amara`, `grupo-nina`, `duo-mujer`) se abren a los lados de la silla, con pantalón o mallas debajo.

**El acuario** sigue con los de siempre hasta que se rehaga por dentro, igual que la cuidadora. La spec de interiores los deja fuera a propósito; cuando le toque,
bastan los dibujos de andar y de espaldas. El saltito ya lo hace el juego.

## Peso y memoria

Cuentas hechas sobre el papel; se miden al tener las hojas.

| | Cuenta | Total |
|---|---|---|
| Un dibujo | 96×128 px, unas tres veces su tamaño en el mundo | 48 KB en memoria |
| Un visitante | 54 dibujos en 9×6: 864×768 px | **2,5 MB** |
| Los 26 a la vez | 26 × 2,5 | 65 MB |
| Un cuidador, andar y saludar | 64 dibujos (andar 30, de pie 5, parpadeo 1, reír 2, dos saludos en tres vistas 18, chocar la mano 4, trabajar 4) en 8×8 | 3,1 MB |
| Un cuidador, gracias | 4 gracias × 6 dibujos de 128×128, para que quepan escoba y cubos | 1,5 MB |
| Los dos cuidadores | 2 × 4,6 | 9,2 MB |
| De la mano | 10 personas × 1,6 MB, solo mientras se la dan | De 3 a 7 MB |
| **Todo cargado** | 65 + 9,2 | **74,2 MB** |
| En disco | La cuidadora, con más dibujos y más grandes, pesa 0,3 MB | De 2 a 4 MB todos |

- **No están todos cargados:** se usa lo mismo que con los animales (`SheetUse`): la hoja se carga a menos de 120 px de la pantalla y se suelta lejos. Lo normal serán de 4 a 6: **10–15 MB**. El grupo de cuatro se carga entero, 10 MB de una vez: con él cerca, hasta unos 20. Un cuidador cerca suma 4,6.
  El tope de 90 MB de los animales (`FAR_BUDGET_MB`) no cambia.
- El 3D importado hoy pesa 24,4 MB en disco, con un tope de 40 para todo. Los visitantes caben, pero el parque y los interiores también tienen que caber.
- Si no llega: primero se quitan las hojas de gracias y los gestos propios, luego se baja a 80×112 por dibujo. **Nunca** se quitan las diagonales.
- Blender: unos 1.600 dibujos pequeños; con un solo proceso, unos 15 minutos.

## Casos y pruebas

| Caso | Qué tiene que pasar | Prueba |
|---|---|---|
| Sin hojas en 3D (GitHub, o falta una) | No aparece ningún visitante; el juego sigue sin fallar | Unitaria y juego |
| Anda en las ocho direcciones | La vista que toca, sin patinar | Unitaria |
| Se para | Mira un momento hacia donde iba y luego parpadea o hace un gesto | Unitaria |
| Echa a andar a mitad de un gesto | Lo deja al instante | Unitaria |
| Banco libre, ocupado, medio lleno o lejos del camino | Solo se usa un sitio libre y cercano; nunca dos en el mismo | Unitaria |
| Banco que mira a cada lado | La postura y el orden de delante y detrás que tocan | Unitaria |
| Pareja: camino ancho, puerta, esquina | Al lado, detrás y otra vez al lado; nunca encima uno del otro ni por el césped | Unitaria |
| Pareja: uno se retrasa | Quien guía espera; al salir, a la vez | Unitaria |
| Grupo de cuatro: cada dirección, esquina y subida larga o corta | Dos y dos; los niños no quedan tapados; no se cruzan en cada esquina | Unitaria |
| Grupo: puerta, o la cuidadora de frente | Fila de uno; nadie se para en la puerta | Unitaria |
| Grupo: uno se retrasa | Los demás esperan; ningún niño a más de 48 px de un adulto | Unitaria |
| Grupo: se para ante una jaula por arriba, por abajo y de lado | Una fila a lo largo de la valla; lejos de puertas y carteles | Unitaria |
| Grupo: ovejas y establo con 0, 1, 2 y 3 dentro | Entran tres, y solo con 0; un adulto espera fuera | Unitaria |
| Grupo: monta uno, o dos seguidos | De uno en uno; no salen hasta que han bajado todos | Unitaria |
| Grupo: banco vacío, medio lleno, sin sitio a los lados | Niños sentados y adultos de pie; el medio lleno no se usa | Unitaria |
| Grupo: falta una hoja de las cuatro, o llega tarde | No aparece ninguno hasta tenerlas todas | Unitaria |
| Una pareja y el grupo se cruzan | No se mezclan ni cambian de guía | Unitaria |
| Pareja: ovejas con 0, 1, 2 y 3 dentro | Entran con 0 y 1; con 2 y 3, no. Nunca más de 3 | Unitaria |
| Pareja de la mano: gira, se para, pasa una puerta, falta una hoja, uno se queda atrás | Se suelta antes; nunca se ve un brazo en el aire sin nadie al lado | Unitaria |
| Pareja: monta quien guía, monta quien acompaña, montan las dos | El que no monta espera; no se van hasta bajar el último | Unitaria |
| Pareja: banco vacío, con uno sentado, ocupado a la vez por otro | Solo el vacío; se sientan y se levantan juntos | Unitaria |
| Pareja: falta una hoja, o llega tarde | No aparece ninguno hasta tener ambas | Unitaria |
| Tope a 26, y bajado a 17 y 14 | Todos cuentan dentro del tope; al bajar salen los sueltos del final y ningún grupo se parte | Unitaria |
| Pareja: las tres, y los abuelos a su paso | La misma regla en todas; a 22 px/s no se separan | Unitaria |
| Cuidador: ella se acerca por primera vez y se queda al lado | Un saludo, y ninguno más mientras siga ahí, aunque pasen 45 s | Unitaria y juego |
| Cuidador: se aleja y vuelve antes de 45 s, o se queda entre 64 y 120 px entrando y saliendo | No saluda ni gasta bolsa; no cuenta como otro acercamiento | Unitaria |
| Cuidador: sale «no» y ella se queda al lado | Sigue con lo suyo; el sorteo se hace una sola vez | Unitaria |
| Cuidador: 200 acercamientos con cada una de 20 semillas fijas | La mitad saluda (uno arriba o abajo); nunca tres «sí» ni tres «no» seguidos; el primero, «sí» | Unitaria |
| Cuidador: formas de saludar | Salen las dos y nunca la misma dos veces seguidas, aunque haya un «no» en medio | Unitaria |
| Cuidador: le tocaba saludar y ella se va durante el choque de manos | No saluda al aire; el «sí» queda para la próxima | Unitaria |
| Cuidador: la ven los dos a la vez | Primero uno y luego el otro | Unitaria |
| Cuidador: ella pasa andando o a caballo | Si toca, la saluda sin pararla; ella solo lo devuelve si está quieta y a pie | Unitaria |
| Cuidadores: se cruzan, y se vuelven a cruzar enseguida | Chocan la mano una vez; la siguiente, pasados 60 s | Unitaria |
| Cuidadores: se cruzan con ella delante, o uno en plena gracia | Si toca saludar, terminan el choque y luego la saludan, y la gracia se corta; si no toca, siguen | Unitaria |
| Cuidadores: sus zonas | Cada uno en la suya; se cruzan en 150 s como mucho; nunca parados en puertas ni carteles | Unitaria |
| Cuidadores: gracias | Ninguna repetida hasta salir las cuatro; nunca las dos a la vez en pantalla | Unitaria |
| Cuidadores: falta una hoja, la de gracias o las dos | Ese no sale, sale sin gracias, o el parque como hoy | Unitaria |
| Cuidadores: ella come, cura o limpia, y vuelve | Todo parado; al volver, 3 s tranquilos | Unitaria |
| Cuidadores: tutorial al empezar y repetido desde el menú | No salen, o se van sin distraer; vuelven al acabar | Unitaria |
| Cuidadores: ovejas, establo, caballo libre y banco | No entran, no montan, no se sientan, no cuentan para el tope de 3 | Unitaria |
| La silla | No se sienta en el banco ni se agacha | Unitaria |
| Acaricia una oveja | Corazones como hoy y 3 dentro como mucho | Las de hoy: `ovejas3d`, `zoo-grande` |
| `iker` anda, se para y cambia de lado | **Las ruedas giran hacia delante** (David) mientras avanza, al ritmo del camino, y se quedan quietas al pararse; mirando a la derecha también van hacia delante | Unitaria; en la lámina de pasos |
| `iker` o `wen` se paran junto a un caballo libre | No suben nunca; el caballo queda libre para otro | Unitaria |
| Monta a caballo y se baja | No aparecen dos a la vez: el muñeco se esconde mientras se ve la hoja montada | Unitaria; `caballos`, en la tanda final |
| Tutorial en marcha | Ni gestos ni bancos | Unitaria |
| La hoja se suelta y vuelve | De siempre, y otra vez en 3D; sin huecos | Unitaria de `SheetUse`, que ya está |
| Partida vieja | Igual que una nueva: no se guarda nada de los visitantes | No hace falta |

**Pruebas mínimas al construir:** tipos; unitarias de lo tocado; y una de juego, `visitantes3d.spec.ts`, de tres casos y con `--workers=1`: los 26 salen distintos, andan mirando hacia donde van y, durante 20 s, ningún grupo se separa; uno va a
un banco, se sienta mirando al camino y se levanta; y un cuidador saluda a la cuidadora la primera vez que se acerca (siempre «sí», así no depende del azar), una sola vez, sin que ella deje de andar. Que sin hojas salga todo como siempre lo miran las unitarias y las pruebas de juego de GitHub, que no tiene los dibujos. Si aún no hay bancos nuevos, el segundo caso se apunta como pendiente y no se escribe a medias.
**Para la tanda final:** `caballos`, `repaso-213`, `retoques-213`, `revision-213`, `acuario`, `zoo-grande` y `ovejas3d`. Ninguna se cambia.

## Estadísticas (Matomo)

**Ninguna nueva.** Ni los visitantes ni los cuidadores se tocan, no se compran y no hacen nada que dependa del niño: lo mueve todo el juego solo. Si algún día se les puede tocar o piden algo, llevarán sus eventos.

## Orden de trabajo

Cuando le toque Blender, y por partes que funcionan solas:

1. **Lámina con los 28 muñecos quietos, ordenados por grupos**, `art-work/visitantes-3d/visitantes.png` (repo privado): en grande y a tamaño de juego, junto a la cuidadora y un león. Cada grupo junto y con un hueco antes del siguiente, en este orden: el
   grupo de cuatro, los dos adultos, las dos mujeres, los dos abuelos y, en otra fila, los sueltos. **Los dos cuidadores, aparte, con la cuidadora al lado** para comparar. Se enseña a David y se sigue sin esperar.
2. Muestra de andar de uno de cada figura y de la silla. Se corrige una vez.
3. Hojas, tira, GIF, script y un `.blend` por muñeco.
4. En el juego: andar, pararse y gestos, con el repuesto. Commit.
5. Acariciar, señalar y saludar. Commit.
6. Las parejas; después, el grupo de cuatro. Commit cada uno.
7. Los dos cuidadores: andar y trabajar, saludos y gracias. Commit.
8. Bancos, cuando estén los del parque. Commit.
9. Medir memoria y fluidez con el zoo completo, y poner al día esta spec, los pendientes y los dos README.

## Cómo quedó el código (2026-12-26)

- **Con la vista de siempre no cambia nada:** `VisitorCrowd` y sus 14 visitantes siguen igual, y sus pruebas también. Con la vista nueva, `WorldScene` crea en su lugar `world/Crowd3d.ts` (los 26) y `world/StaffCrew.ts` (los dos cuidadores).
- **Sin «dibujo de siempre 0–7» en la ficha:** se descarta por la regla 3 de `2026-12-26-todo-nuevo-design.md`. Quien no tiene sus hojas no se ve; de un grupo, o salen todos o ninguno. Sin dibujos (GitHub) y con la vista nueva, no hay nadie.
- **Piezas sin Phaser:** `data/visitors3d.ts` (fichas y grupos), `core/visitor3d.ts` (gestos), `core/group.ts` (ir juntos y de la mano), `core/benches.ts`, `core/crowd3d.ts` (a qué va cada grupo), `core/parkMap.ts` y `core/staff.ts` (cuidadores).
- **Cada grupo anda alrededor de un punto invisible** que hace el camino; cada uno tiene su sitio y en los pasos estrechos van en fila. Quien se sale del camino vuelve en línea recta.
- **Las hojas** se piden a menos de 120 px de la pantalla y se sueltan a más de 220. Si falla la carga, se reintenta a los 10 s. La de la mano se pide solo cuando esa pareja va a dársela.
- **Los bancos** salen del nombre de la pieza en el parque dibujado, sin datos nuevos.
- **A caballo:** el visitante y el caballo esperan quietos a que lleguen las hojas, y se sube ya en 3D, al paso. Si no llegan, no monta. `iker` y `wen` no montan nunca (`rides: false`).
- **La cuidadora devuelve el saludo** solo si está quieta y a pie.
- **Comprobado:** tipos, todas las unitarias, y visto en el juego en el PC: grupo de cuatro, banco, de la mano, a caballo y saludo. **Falta:** lanzar `visitantes3d.spec.ts` (cuatro casos, escrita y sin lanzar: va en la tanda final) y medir memoria y fluidez en el móvil.

## Cambios del 2026-12-29: cinco muñecos corregidos y dos niños nuevos

Láminas en el repo privado, `art-work/visitantes-3d/cambios/` (1 a 8). Importado en el juego el mismo día.

- **Boca sonriente** en `cuidador-bajo`, `grupo-nino`, `grupo-hombre` y `mayores-el`, la misma que el resto.
- **`laila`:** el borde del velo va ahora fundido con la tela. Ni asoma piel por detrás ni hay motitas bajo la barbilla, que eran la costura de ese borde.
- De los cinco, todas sus hojas nuevas: a pie; de la mano (`grupo-hombre` y `mayores-el`); gracias (`cuidador-bajo`); y a caballo (los cuatro visitantes).
- A caballo ya sonreían todos (`montar.py` pone esa boca): ahí `grupo-hombre` y `mayores-el` quedan igual.
- **La rodilla de `laila`**, que al andar atravesaba el vestido como una mancha oscura, ya no se nota: las medias van del color del vestido (David, 29).
- **Dos niños que van juntos** (David, 28), con lámina y **aprobados por él el 2026-12-29**, igual que los cinco corregidos:

| Archivo | Quién | Por lo que se le reconoce de lejos | Gesto propio (propuesta) | Alto (px) |
|---|---|---|---|---|
| `duo3-nina` | La mayor; pelo castaño, **suelto** y con raya en medio (David) | **Anorak negro abierto** sobre sudadera lila con un corazón liso; pantalón negro de campana, zapatillas rosas, **diadema lila** (David, 29) y pendientes de colores | Se balancea con las manos en el corazón y ríe | 29 |
| `duo3-nino` | El pequeño; pelo castaño claro (David), muy corto y con flequillo | **Abrigo largo verde oscuro** con capucha y cremallera; pantalón gris y zapatillas blancas con tiras negras | Mira de reojo a un lado y a otro, pillín, y salta con los brazos arriba | 23 |

**Aprobado por David para los dos (2026-12-29):**
- **De la mano, sí,** con la regla de las parejas (uno de cada tres paseos). Las manos van más bajas que en los adultos (1,36 unidades en vez de 1,80), porque el niño no llega. La separación es la misma: `HAND_APART` no cambia.
- **Montan los dos,** como los demás niños. Con las reglas de las parejas: el que no monta espera al lado.
- El niño va primero en la pareja, por ser el más bajo: así no queda tapado.

**Cómo quedó en el código (2026-12-29):**
- [x] Dibujos importados: los cinco corregidos y los dos nuevos.
- [x] `data/visitors3d.ts`: la pareja `duo3-nino` y `duo3-nina`, detrás de los otros grupos, y `VISITORS_MAX` a 28. El motor de grupos ya sabía hacer lo demás y no ha cambiado.
- [x] Pruebas unitarias: la cuenta de 28 y, con los dos niños, la mano, el caballo (uno monta y el otro espera, y los dos), el banco, la granja y la valla. Se han cambiado las que contaban 26 y las que decían que solo los adultos van de la mano, porque David decidió otra cosa.
- [x] Pruebas de juego: en `visitantes3d.spec.ts`, la cuenta de 28 y dos casos nuevos (de la mano; uno monta y el otro espera). Pasadas en el PC el 29 (`ESTADO.md`), con los dibujos de antes de la diadema.
- [ ] Verlos en el juego (David).
- [ ] Memoria en el A52. Simulación con los mismos paseos, con y sin los dos niños (24 de 2 minutos, con las hojas de la mano y sin caballos): media 11,2 y 10,4 MB; pico 59,1 y 53,8 MB. Entre los dos suman como mucho 8,7 MB. El pico sale cuando coincide mucha gente cerca, y con 26 ya era de unos 55 MB. Las hojas se sueltan al alejarse, como las de todos.

**Diadema y pendientes (2026-12-29 y 30):** láminas 9 a 11 en `cambios/`; capturas en el juego, en `art-work/visitantes-3d/en-el-juego/`.
- [x] `duo3-nina` lleva una **diadema lila lisa** (la eligió David entre tres). El pelo pasa por detrás de las orejas y los pendientes cuelgan del lóbulo: antes parecían colgar del pelo. Sigue suelto y con la raya en medio.
- [x] `trio-mujer`: la oreja asoma entre los rizos y el pendiente cuelga del lóbulo. David pidió arreglarlo; **el resultado, puesto para que lo vea, sin su visto bueno**.
- [x] `volantes` se queda como está (David): el pelo le tapa los pendientes. `grupo-nina` ya los llevaba bien.
- [x] Todas las hojas de las dos (a pie, de la mano y a caballo), importadas. No cambia el código ni hay eventos nuevos: es solo dibujo.

**Estadísticas:** sin eventos nuevos. Los dos niños hacen lo mismo que los demás visitantes.

## Dudas para David

- ~~¿Le gustan los nuevos y que sean 26?~~ Sí a las caras, las cejas y cómo andan (David, 2026-12-28). Cambios: boca como la del resto para `cuidador-bajo`, `grupo-nino`, `grupo-hombre` y `mayores-el`, que solo tienen una raya; y en `laila`, que no asome piel tras el borde del velo.
- ¿Le gustan las dos formas de saludar de cada cuidador, y que saluden una de cada dos veces?
- ¿Se sientan bastante, o quiere los bancos más llenos?

## Últimos visitantes de la 2.14.0 (2026-12-30)

El parque pasa de 28 a 33 visitantes, más los dos cuidadores. Llegan tres adultos
por separado y dos hermanos como una sola pareja infantil, con la hermana menor
primero para que quede visible de lado. Reutilizan los paseos, bancos, gestos y
montas del resto. El chico de blanco es el más alto del reparto. Él y el hombre
mayor tienen vistas derechas propias para que los accesorios permanezcan en su
lado. Los retoques de vestuario de la familia existente se hacen en Blender. Los
modelos y las láminas se guardan en privado.

Importadas las 18 hojas. Se corrigieron los zapatos del chico de blanco al
sentarse de frente y los pétalos del vestido, ahora redondos y con un centro
visible. Las hojas de los cinco nuevos ocupan 22,29 MiB en RGBA si se cargan
todas a la vez. El juego sigue cargándolas por cercanía y según la actividad.
Queda medir la memoria en el móvil con los 33 visitantes.

### Estadísticas (Matomo)

Los visitantes usan los comportamientos existentes y sus eventos. El bloque no
crea acciones ni guarda datos adicionales.
