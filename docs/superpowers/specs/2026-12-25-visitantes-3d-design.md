# Visitantes en 3D (spec)

**Estado (2026-12-25): escrita, sin dibujos ni código.** David ha pedido empezar los visitantes ya. El reparto, los gestos y los números son **propuestas**
hasta que los vea; lo decidido por él va marcado. Sigue las normas de `../plans/2026-12-25-animales-3d-noche.md` y el estilo aprobado del parque.

## Qué se quiere y por qué

Que la gente que pasea por el zoo sea de la misma película que la cuidadora y los animales nuevos, y que el parque parezca un sitio al que va todo el mundo:
niños, mayores y abuelos, distintos entre sí. Un niño que no lee tiene que poder decir «ese es el abuelo del bastón».

**Entra:** los visitantes del parque: andar, pararse, gestos, acariciar y sentarse en los bancos.
**No entra:** tocarlos o hablar con ellos, montar en 3D (tiene su propia spec), la heladería, la taquilla, más visitantes que hoy, y textos nuevos.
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

## El reparto (propuesta)

Catorce, para que **no se repita ninguno**. Son muñecos, no retratos. Ropa de calle de hoy, nunca disfraces de un país. Los nombres son solo para los archivos: no salen en el juego.
**Nadie lleva camisa verde con pantalón beige**: eso es de la cuidadora y el niño tiene que encontrarla enseguida.

| Archivo | Quién | Por lo que se le reconoce de lejos | Gesto propio | Alto (px) |
|---|---|---|---|---|
| `nora` | Niña, piel oliva, media melena negra | **Gafas rojas redondas** y peto amarillo | Se sube las gafas | 28 |
| `par-alto` | **Dos niños que van juntos** (David): el mayor, delgado, pelo castaño oscuro liso | **Flequillo recto**, sonrisa grande, **sudadera granate** con capucha; pantalón y zapatillas negros | Choca la mano con el otro | 30 |
| `amara` | Niña de piel muy oscura | **Dos moños redondos** con lazos y vestido naranja | Gira y le vuela el vestido | 27 |
| `par-bajo` | El pequeño de los dos, **una cabeza más bajo**, pelo castaño corto | Pelo **levantado por delante**, sonrisa tranquila, **jersey azul marino con muñecos de jengibre**; pantalón y zapatillas negros | Choca la mano con el otro | 24 |
| `iker` | Niño de piel clara, rizos castaños | **Silla de ruedas** con ruedas amarillas; jersey turquesa | Levanta los brazos, contento | 26 |
| `sofi` | La más pequeña, de rasgos asiáticos, pelo negro | Gorro con orejas de oso y **un peluche** más grande que su cabeza | Abraza al peluche | 22 |
| `samir` | Papá de piel morena | **Barba negra** y camisa azul de cuadros | Se rasca la barba pensando | 39 |
| `laila` | Mamá de piel morena | **Pañuelo lila** en la cabeza y vestido largo malva | Saluda con las dos manos | 37 |
| `maia` | Joven de piel tostada | **Sombrero de paja** y trenza larguísima | Se abanica con el sombrero | 37 |
| `ines` | Joven de piel clara | **Pelo corto rosa**, audífono y cámara | Hace una foto | 36 |
| `kofi` | Papá de piel muy oscura | Muy alto, jersey mostaza y **gorra al revés** | Baila un poco | 40 |
| `carmen` | Abuela | **Moño blanco**, gafas y vestido de flores | Abre el abanico | 32 |
| `wen` | Abuelo de rasgos asiáticos | **Bastón**, chaleco granate y barbita blanca | Señala con el bastón | 33 |
| `ravi` | Abuelo de piel morena | **Bigote blanco enorme** y boina azul | Se atusa el bigote | 34 |

- **En la ropa, ni letras ni marcas.** Los muñecos de jengibre del jersey, tres o cuatro y grandes: a este tamaño, muchos pequeños se ven como manchas.
- Siete mujeres y niñas, siete hombres y niños. Cada rasgo se tiene que ver con el muñeco a su tamaño de juego: el que no se vea, se agranda o se cambia.
- **De espaldas también se les distingue:** moños, capucha, sombrero, pañuelo, trenza, silla.
- La cuidadora mide 36; los niños, unas tres cuartas partes. El sombrero, el moño y los moñitos no cuentan en el alto.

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

## Los dos niños que van juntos

**Decidido por David:** `par-alto` y `par-bajo` van siempre juntos: andan uno al lado del otro, o uno detrás donde no caben; se paran ante la misma jaula, se esperan y se van a la vez. El cómo es propuesta.

**La idea:** uno guía (`par-alto`) y el otro acompaña. Solo el guía elige adónde ir; el acompañante no tiene paseo propio. Los otros doce no cambian en nada.

- **Lado a lado:** a 14 px. Medido en el mapa: **ningún camino tiene menos de dos casillas de ancho** (1.122 de las 1.589 casillas son de caminos de dos), así que caben en todos. Si el sitio de al lado
  no se pisa (puertas, esquinas, junto a un adorno), el pequeño se pone **detrás**, a 14 px, por donde ha pasado el otro, y vuelve a su lado cuando hay sitio. Pasa de un sitio a otro andando, nunca de golpe.
- **El pequeño, siempre delante para quien mira:** si andan de lado, va por el lado de abajo de la pantalla; así el alto no lo tapa.
- **Se esperan:** si el pequeño queda a más de 28 px, el guía se para hasta que llega. El pequeño puede ir un poco más deprisa (36 px/s) para alcanzarlo, sin salirse de lo que se pisa.
- **Pararse y salir:** se paran a la vez, miran a la misma jaula y echan a andar a la vez, con un solo rato de espera para los dos. Señalan los dos, o señala uno y ríe el otro.
- **Entrar e irse:** hoy nadie entra ni sale del parque: los 14 están desde el principio y no paran de pasear. Los dos aparecen juntos y siguen juntos. Entrar e irse a la vez vale para las ovejas y el
  establo y, cuando se haga en 3D, para la sala del acuario, donde ocuparán dos sitios.
- **Chocar la mano:** cada uno tiene sus tres dibujos, de lado; salen a la vez, uno mirando a la derecha y otro a la izquierda. Solo parados y uno al lado del otro.

| Dónde | Qué hacen |
|---|---|
| **Ovejas y establo** | Entran solo si caben los dos: caben 3, así que tiene que haber sitio para 2. Al entrar cuentan los dos desde que echan a andar. Si no caben, otro paseo |
| **Montar** | Sube uno si hay un caballo libre; el otro se queda parado donde está, mirándolo, y no se va. Si queda otro caballo libre a su lado, puede subir también. Al bajar el último se juntan andando y salen. Vale con cualquiera de los dos |
| **Banco** | Solo uno con **los dos sitios libres**; los reservan a la vez. Se sientan y se levantan juntos. Si no hay ninguno, no se sientan. Nadie ocupa el segundo sitio aunque uno tarde |
| **Tope de visitantes** | Siguen siendo 14: ellos son dos de los 14, no dos más |
| **Falta el dibujo de uno** | Las dos hojas se piden y se sueltan juntas. Hasta que estén **las dos**, los dos salen con el dibujo de siempre, y siguen yendo juntos: nunca uno en 3D y otro no |
| **No encuentran cómo juntarse** | Si a los 10 s de bajar del caballo no hay camino, el pequeño aparece al lado del guía cuando ninguno de los dos se ve en pantalla |
| **Tutorial** | Andan juntos; sin gestos, como los demás |

En el código: la regla de dónde va el acompañante, en `core/pair.ts`, sin Phaser y con sus pruebas; `VisitorCrowd` solo la usa. Ocupan los sitios 2 y 10 de los 14, que comparten dibujo de siempre
y dejan libre el primero, el que usan las pruebas de hoy.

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

- El dibujo de siempre sigue mandando en el sitio, el paso y la profundidad. Encima va el 3D, con `dress` (`world/Leon3d.ts`), como los animales. **Si falta la hoja, o no ha llegado, se ve el de siempre.**
- Nuevo `core/visitor3d.ts` (sin Phaser): qué dibujo toca según ande, se pare, acaricie o se siente. Nuevo `world/Visitor3d.ts`: lo viste y carga su hoja.
- Nuevo `data/visitors3d.ts`: las fichas del juego (nombre de la hoja y alto). Los 14 de hoy cogen una cada uno, en orden, así que no se repiten.
- **La lista de 8 dibujos de siempre no se toca:** de ella dependen el acuario, las hojas de montar y sus pruebas. Cada visitante lleva dos datos: su dibujo de siempre (0–7) y su muñeco (0–13).
- **La vista B** cambia dónde se pinta cada cosa. Los visitantes pasan por los mismos sitios que la cuidadora (`Walker`, `depthForY`), así que lo que se haga para ella les sirve. No se hace aparte.
- **El puente** es una cuesta suave, sin escalones (mirado en su pieza): la silla pasa. Que siga así al construirlo.

**Montar a caballo.** Mientras no haya monta en 3D, quien monta sale con su hoja de siempre, y se le vería cambiar de persona al subirse. Propuesta: **con los muñecos puestos, los visitantes no
montan hasta que esté la monta en 3D**. No se hace sin el sí de David, porque quita algo que ya está en Play; si dice que no, se queda el cambio de dibujo.

Cuando esté la monta (`2026-12-25-monta-3d-design.md`), el visitante es una hoja aparte encima del caballo. **Acuerdo con esa spec:**

- Se aceptan sus puntos de cadera, rodillas, tobillos y manos, y la escala `px por unidad / 6,667`. El cuerpo común ofrece la función que lo coloca con esos puntos, sin escena ni cámara.
- Son **5 dibujos sentado, uno por vista** (`pie-abajo0`, `pie-lado0`…), en su propia hoja de 120 px (unos 0,3 MB), cargada solo para montar: no entra en las cuentas de abajo. El vaivén lo pone el juego.
- Son **14 personas y no 8**, así que la hoja se llama por la persona (`monta-nora`) y no por el número de `visitorMountedPiece`, que solo llega a 8 y sigue para el dibujo de siempre.
- `iker` también monta: su silla lo espera junto a la valla.
- Todos se modelan a **7,5 px por unidad, como la cuidadora**, y cada figura ya con su tamaño: la escala sobre el caballo es 1,125 para todos, niños incluidos.
- Montados llevan las dos manos en las riendas. Bastón, abanico y peluche no se ven; la cámara cuelga del cuello; sombrero, trenza y moños se quedan. Los vestidos largos (`laila`,
  `carmen`, `amara`) se abren a los lados de la silla, con pantalón o mallas debajo.

**El acuario** sigue con los de siempre hasta que se rehaga por dentro, igual que la cuidadora. La spec de interiores los deja fuera a propósito; cuando le toque,
bastan los dibujos de andar y de espaldas. El saltito ya lo hace el juego.

## Peso y memoria

Cuentas hechas sobre el papel; se miden al tener las hojas.

| | Cuenta | Total |
|---|---|---|
| Un dibujo | 96×128 px, unas tres veces su tamaño en el mundo | 48 KB en memoria |
| Un visitante | 54 dibujos en 9×6: 864×768 px | **2,5 MB** |
| Los 14 a la vez | 14 × 2,5 | 35 MB |
| En disco | La cuidadora, con más dibujos y más grandes, pesa 0,3 MB | De 1,5 a 2,5 MB los 14 |

- **No están los 14 cargados:** se usa lo mismo que con los animales (`SheetUse`): la hoja se carga a menos de 120 px de la pantalla y se suelta lejos. Lo normal serán de 4 a 6: **10–15 MB**.
  El tope de 90 MB de los animales (`FAR_BUDGET_MB`) no cambia.
- El 3D importado hoy pesa 24,4 MB en disco, con un tope de 40 para todo. Los visitantes caben, pero el parque y los interiores también tienen que caber.
- Si no llega: primero se quitan los gestos propios, luego se baja a 80×112 por dibujo. **Nunca** se quitan las diagonales.
- Blender: 756 dibujos pequeños. Por lo que tardaron los animales, entre 15 y 50 minutos en dos procesos de dos hilos, más las muestras.

## Casos y pruebas

| Caso | Qué tiene que pasar | Prueba |
|---|---|---|
| Sin hojas en 3D (GitHub, o falta una) | El dibujo de siempre; nadie se sienta | Unitaria y juego |
| Anda en las ocho direcciones | La vista que toca, sin patinar | Unitaria |
| Se para | Mira un momento hacia donde iba y luego parpadea o hace un gesto | Unitaria |
| Echa a andar a mitad de un gesto | Lo deja al instante | Unitaria |
| Banco libre, ocupado, medio lleno o lejos del camino | Solo se usa un sitio libre y cercano; nunca dos en el mismo | Unitaria |
| Banco que mira a cada lado | La postura y el orden de delante y detrás que tocan | Unitaria |
| Los dos juntos: camino ancho, puerta, esquina | Al lado, detrás y otra vez al lado; nunca encima uno del otro ni por el césped | Unitaria |
| Los dos: uno se retrasa | El guía lo espera; al salir, los dos a la vez | Unitaria |
| Los dos: ovejas con 0, 1, 2 y 3 dentro | Entran con 0 y 1; con 2 y 3, no. Nunca más de 3 | Unitaria |
| Los dos: monta el alto, monta el pequeño, montan los dos | El que no monta espera; no se van hasta bajar el último | Unitaria |
| Los dos: banco vacío, con uno sentado, ocupado a la vez por otro | Solo el vacío; se sientan y se levantan juntos | Unitaria |
| Los dos: falta una hoja, o llega tarde | Los dos con el dibujo de siempre hasta tener ambas | Unitaria |
| Son 14 y no 16 | Los dos cuentan dentro del tope | Unitaria |
| La silla | No se sienta en el banco ni se agacha | Unitaria |
| Acaricia una oveja | Corazones como hoy y 3 dentro como mucho | Las de hoy: `ovejas3d`, `zoo-grande` |
| Monta a caballo y se baja | No aparecen dos a la vez: el muñeco se esconde mientras se ve la hoja montada | Unitaria; `caballos`, en la tanda final |
| Tutorial en marcha | Ni gestos ni bancos | Unitaria |
| La hoja se suelta y vuelve | De siempre, y otra vez en 3D; sin huecos | Unitaria de `SheetUse`, que ya está |
| Partida vieja | Igual que una nueva: no se guarda nada de los visitantes | No hace falta |

**Pruebas mínimas al construir:** tipos; unitarias de lo tocado; y una de juego, `visitantes3d.spec.ts`, de tres casos y con `--workers=1`: los 14 salen distintos, andan mirando hacia donde van y, durante 20 s, los dos niños no se separan; uno va a
un banco, se sienta mirando al camino y se levanta; y sin las hojas sale todo como siempre. Si aún no hay bancos nuevos, el segundo caso se apunta como pendiente y no se escribe a medias.
**Para la tanda final:** `caballos`, `repaso-213`, `retoques-213`, `revision-213`, `acuario`, `zoo-grande` y `ovejas3d`. Ninguna se cambia.

## Estadísticas (Matomo)

**Ninguna nueva.** Los visitantes no se tocan, no se compran y no hacen nada que dependa del niño: lo mueve todo el juego solo. Si algún día se les puede tocar o piden algo, llevarán sus eventos.

## Orden de trabajo

Cuando le toque Blender, y por partes que funcionan solas:

1. **Lámina con los 14 quietos**, `art-work/visitantes-3d/visitantes.png` (repo privado): en grande y a tamaño de juego, junto a la cuidadora y un león. Los dos niños que van juntos, **uno al lado del otro**. Se enseña a David y se sigue sin esperar.
2. Muestra de andar de uno de cada figura y de la silla. Se corrige una vez.
3. Hojas, tira, GIF, script y un `.blend` por muñeco.
4. En el juego: andar, pararse y gestos, con el repuesto. Commit.
5. Acariciar, señalar y saludar. Commit.
6. Los dos niños juntos. Commit.
7. Bancos, cuando estén los del parque. Commit.
8. Medir memoria y fluidez con el zoo completo, y poner al día esta spec, los pendientes y los dos README.

## Dudas para David

- ¿Le gusta el reparto? ¿Cambiaría a alguien?
- ¿Pueden dejar de montar los visitantes hasta que esté la monta en 3D, para que no cambien de persona al subirse?
- ¿Se sientan bastante, o quiere los bancos más llenos?
