# Siete mejoras para quien no lee

**Estado: publicado en la 2.14.0.** El alcance publicado se recoge en «Cómo quedó». Las notas fechadas recogen la preparación.

Fecha: 2026-12-25 · Versión: 2.14.0 (la 2, después de juntar el 3D) · Estado: **aprobada por David el 2026-12-28, para la 2.14.0, con el reparto de la tienda (§3)** · Plan:
[2026-12-25-sin-leer.md](../plans/2026-12-25-sin-leer.md)

Salen de las partidas de los jugadores con IA del 2026-12-23 («Manejo» en la [lista de la 2.14.0](../plans/2026-12-23-version-2-14.md)).
Aquí está **por qué pasa cada una, mirado en el código**, y qué se propone. Nada de esto se ha probado todavía en el juego.

## 1. La mano y el botón de la tienda en el tutorial

**Por qué pasa.** La lección señala siempre el botón (`TutorialScene.currentGesture`, caso `shop`), también con las huellas ya puestas. Y
`WorldScene.guideToShop()` las apaga al segundo toque. El niño hace lo que la mano le dice y las huellas desaparecen. Además, el globito del
tutorial no esquiva la esquina de las monedas; el del HUD sí (`HUD_CORNER`).

**Propuesta.** Con huellas puestas, la mano deja el botón y señala la siguiente huella que se vea (o la puerta, si se ve). En el tutorial, otro
toque en el botón no las apaga: las vuelve a sacar desde donde esté la cuidadora. El globito esquiva la esquina igual que el del HUD. Fuera
del tutorial, el segundo toque las sigue apagando, como hoy.

## 2. Animales que se paran cuando la cuidadora se acerca

**Por qué pasa.** Un animal solo se para cuando ya se le ha acertado (`Pens.hold`), y lo difícil es acertarle andando. En las ovejas y el
establo, además, siguen a la cuidadora 5 segundos al entrar.

**Propuesta.** El animal **más cercano** a menos de **4 casillas (64 px)** se queda quieto y la mira. Vuelve a andar cuando ella se aleja a más de 5
casillas (el margen evita que arranque y pare en el borde) o a los 8 segundos, para que no parezca congelado si ella se queda ahí. No se para
el que nada, bebe, se revuelca, duerme, lleva a un visitante o está en una animación a medias.

La distancia la ajusta David jugando. **Se hace después de juntar la rama del 3D:** allí `Pens.ts` está muy cambiado y hacerlo dos veces
es tirar trabajo.

## 3. El acuario no sale en la tienda hasta casi el final

**Por qué pasa.** La tienda enseña las 5 cosas más baratas que faltan (`SHOP_SLOTS`, `shopStock`). El acuario cuesta 2.000: no aparece hasta que
quedan como mucho 4 más baratas, aunque el niño tenga las monedas. Son 32 compras y 3.657 monedas antes.

| Opción | A favor | En contra |
|---|---|---|
| **A (recomendada).** La última peana es para lo más caro que el niño **ya puede pagar** | Quien ahorra encuentra su premio. A quien va gastando no le cambia nada | Mientras tenga tantas monedas no ve la quinta más barata |
| B. La última peana es siempre para lo más caro de todo | Se ve la meta desde el principio | Los pequeños ven siempre algo que no pueden comprar, y pierden una peana |
| C. Dejarlo como está | Nada que hacer | El letrero del acuario dice que se compra en la tienda y no está |

### Siete peanas — aprobado por David el 2026-12-28

**Sustituye a las opciones A, B y C.** David: muchos niños querrán al menos un animal de cada especie; más animales a la venta, para que siempre se pueda (1) comprar más de la última especie, (2) abrir al menos dos
jaulas nuevas y (3) comprar a la perrita desde el principio, porque es solo una y cuesta poco.

**Comprobado con la regla de hoy** (`shopStock`, simulado): quien solo compra jaulas nuevas abre pantera, panda y estanque, y ya no ve **ninguna** nueva. Los segundos animales, más baratos, ocupan las peanas. Para volver a ver
jaulas nuevas tiene que comprar de relleno: 31 veces hasta llegar al acuario. Las estadísticas dicen que lo que más se desea y se toca son las jaulas cerradas (cifras, en las notas privadas).

| Peana | Qué lleva | Cuando no hay |
|---|---|---|
| 1 | **Luna,** desde la primera visita hasta que se compra | La siguiente más barata |
| 2 y 3 | **Las dos jaulas cerradas más baratas,** aunque no lleguen las monedas: son la meta | Si solo queda una, la siguiente más barata |
| 4 | **Otro animal de la última jaula en la que se compró** | Si está completa, la siguiente más barata |
| 5 | **Premio a quien ahorra:** lo más caro que ya se puede pagar y no está en otra peana, entre jaulas cerradas y la clínica | La siguiente más barata |
| 6 y 7 | **Lo más barato de lo demás** | Vacía (David, 2026-12-30; antes, jaulas completas con su AGOTADO) |

- No se repite nada, y dentro de la tienda no cambian de sitio al comprar, como hoy.
- Las jaulas nuevas, juntas y detrás; los segundos animales, delante: se distinguen sin leer.
- «Última jaula» pide un dato nuevo en el guardado, con su valor por defecto y su prueba. En una partida vieja: la jaula abierta más cara sin completar.
- Precios, sin tocar.
- **Va con el bloque 2 de `docs/ESTADO.md`** (la tienda se rehace con peanas más grandes): la muestra tiene que llevar ya siete, y caber a 568×320.
- Estadísticas: sin acciones nuevas; se comparan `mira`, `compra`, `sin-monedas` y `tienda-sin-compra` antes y después.
- Pruebas: quien solo compra jaulas nuevas ve siempre dos hasta que quede una; quien completa cada jaula; ahorrar para el acuario; Luna comprada o no; partida vieja; zoo completo.

**Cómo quedó** (2026-12-29): `roomStock` en `core/shopEntries.ts`, solo con la sala en 3D; la de siempre sigue con sus cinco. La última jaula es `lastPen` del guardado, opcional: un valor
raro se ignora y se lee como una partida de antes. Pruebas en `roomStock.test.ts`, con todos los casos de arriba, y en `save.test.ts`. El premio sale detrás, en el sitio de la tercera jaula; si no hay nada que premiar, ahí va la tercera más barata.

**Peanas vacías** (pedido por David el 2026-12-30: «a lo mejor debería salir vacíos los pilares cuando no hay ya animales para comprar»): lo completo ya no sale. Lo que queda por comprar conserva su fila (detrás, lo que se abre;
delante, Luna y los segundos) y las peanas que sobran se quedan sin animal, precio, huellitas ni zona de tocar. Al comprar el último, su peana se vacía en el momento y las demás no se mueven; junto a una vacía no se ofrece lo de al lado.
Con todo comprado, el tendero saluda con «¡Ya no caben más!» (texto que ya existía) en vez de preguntar qué animal quieres; Luna mira la estantería y al tendero, y la mano señala la puerta. Vale también para la tienda de siempre, con sus cinco.
Estadísticas: sin eventos nuevos, porque una peana vacía no se puede tocar; `mira` y `compra` siguen igual. El texto `shop.soldOut` (AGOTADO) ya no lo usa nadie: sigue en los 18 idiomas hasta que David diga si se borra.
Pruebas: `roomStock`, `shopEntries`, `shopPedestals`, `shopLine` y, de juego, `tienda3d` y `polish`.

## 4. El tablón

**Por qué se abre sin querer.** Dos causas:
- Se abre al **pisar** su casilla (`Board.onKeeperTile`), aunque se vaya a otro sitio. Está en mitad de la plaza: medido en el mapa, desde 54 de
  las 1.589 casillas de camino la ruta a la tienda pasa por ella (por ejemplo, viniendo de la pantera).
- El bocadillo de la tienda del borde **no cuenta como botón** (`HudScene.coversPoint`). Al tocarlo, el toque cae al mapa que hay
  debajo, y ahí puede estar el tablón.

**Decidido por David (2026-12-28):** se abre **solo al tocarlo**, ni al pasar por encima ni al pararse delante, y con una **zona de toque amplia**, para que los pequeños acierten.
Con joystick también se toca con el dedo. La zona no pisa la puerta de la tienda ni los botones; propuesta: al menos 64 px de pantalla de lado, también a 568×320. Y tocar el bocadillo del borde hace lo mismo que el botón de la tienda.

**Por qué no se entiende.** Casi todo son letras: el muro, los nombres y las etiquetas. **Propuesta:** en esta versión, solo que no se abra sin
querer, y las etiquetas «hecha» y «elegida» del muro con su dibujo delante (✅ y ⭐). El resto del tablón es para niños que leen y para adultos;
rehacerlo sería un bloque aparte.

## 5. «Tienes 1 de 5» en la tienda

**Por qué pasa.** Es solo texto (`shop.have`, en `ShopScene`). **Propuesta:** en su lugar, una fila de huellitas: rellenas las que se tienen,
vacías las que faltan. El dibujo de la huella ya existe (`core/guideArt.ts`). Hasta 5, en una fila; con 8 (establo y sabana), en dos de 4. Tiene
que caber en pantalla baja sin pisar el precio de 4 cifras de al lado. En árabe, se rellenan de derecha a izquierda.

## 6. Adónde va el animal recién comprado

**Por qué pasa.** Al comprar hay saltito y monedas, pero al salir de la tienda el animal aparece en su recinto sin más.

**Propuesta (idea de David, 2026-12-25):** al salir de la tienda después de comprar animales, se abre solo el mapa del zoo, el mismo del botón, y
**parpadean los recintos de lo comprado**, con la cara del animal. El niño toca uno y la cuidadora va, como hoy con el mapa. Sustituye a las
huellas: si se compran varios animales harían falta varios caminos a la vez, y en el mapa salen todos de un vistazo.

- **Cuándo:** al salir, una sola vez, no con cada compra: dentro de la tienda cortaría a quien compra varios.
- **Varios animales:** parpadean todos sus recintos. Dos del mismo recinto, uno solo. Al elegir uno, los que queden sin visitar
  siguen parpadeando la próxima vez que se abra el mapa. Eso no se guarda: al cerrar el juego se olvida.
- **Quien no quiere ir:** la ✕, tocar fuera o atrás, y se queda en la puerta de la tienda.
- **El acuario** parpadea como un recinto más. Con solo Luna, la clínica o nada comprado, no se abre: Luna ya va detrás y la clínica tiene su lección.
- **Con un aviso de lección pendiente,** primero el aviso. Si se acepta la lección, el mapa no se abre solo; el parpadeo queda para cuando lo abra.
  En el tutorial, tampoco.
- **El anuncio** que se podía ofrecer al salir de la tienda no sale en esa salida; queda para la siguiente pausa.
- **El botón del mapa** sigue latiendo si el niño no lo ha tocado nunca: que se abra solo no cuenta como descubrirlo.
- El parpadeo es un aro y un latido suaves, no un destello. El aro de la cuidadora ya es amarillo: este, de otro color.

## 7. El contador de monedas

**Por qué pasa.** Es una moneda y un número sueltos, sin fondo (`addCoinCounter`): lo que haya detrás se mezcla. **Propuesta:** una pastilla de
color detrás, como la de los precios, que crece con el número. Mismo sitio y tamaño. Vale para el mundo, la tienda y la comida.

## Casos comunes

| Caso | Qué pasa |
|---|---|
| Partida vieja | Sin campos nuevos en el guardado. Se ve en la primera partida |
| Pantalla baja apaisada (568×320) | Cada bloque lleva su prueba ahí |
| Árabe | Las huellitas y la pastilla, de derecha a izquierda; los números, como hoy |
| Textos | Ninguno nuevo. `shop.have` deja de verse, pero no se borra |
| Montada a caballo | El tablón y el mapa, como a pie |

## Estadísticas (Matomo)

| Mejora | Acción | Cuándo | Nombre | Valor |
|---|---|---|---|---|
| 1 | `boton-tienda` (ya existe) | Toca el botón con las huellas puestas, en el tutorial | `otra-vez` (nuevo) | — |
| 6 | `plano-compra` (nueva, grupo `plano`) | El mapa se abre solo tras comprar | — | Recintos que parpadean |
| 6 | `plano-compra-va` (nueva, grupo `plano`) | Toca un recinto que parpadea | recinto: `panda` | — |

Las demás no llevan eventos nuevos: son cambios de dibujo o ya tienen con qué medirse. Para la 2, los toques a animales; para la 3, qué se
compra; para la 4, cuántas veces se abre el tablón, que tendría que bajar. Cuando el mapa se abre solo no
cuenta en `plano-abre`, para no mezclarlo con el botón; `plano-va` y `plano-cierra` siguen igual. En `resumen.mjs`, sus filas en «Mapa del zoo».

**Bloque 6 de la 2.14.0 (2026-12-29).** De lo hecho, solo la 1 lleva algo nuevo: `otra-vez`. No llevan evento propio, y por qué:
- **Animal que se para:** no lo toca el niño, le pasa solo al acercarse, y saldría sin parar. Lo que interesa es si se le acierta: `comer | toca-animal` ya lo cuenta.
- **Tablón:** ya se cuenta cada vez que se abre. Tiene que bajar, porque antes sumaba las veces que se abría sin querer.
- **Bocadillo del borde:** cuenta como el botón de la tienda (`mapa | boton-tienda`), que es lo que hace.
- **Huellitas y cruz suavizada:** solo son dibujo.

## Cómo quedó (bloque 6, 2026-12-29)

Hechas las mejoras 1, 2, 4 y 5, y la cruz de la clínica. **Falta que David las vea jugando.** Las siete peanas (3) van con el bloque 2 de `docs/ESTADO.md`.

- **La mano (1):** con huellas puestas señala la primera que se ve por delante de la cuidadora, nunca una tapada por un botón o pegada a la ✕. Si no se ve ninguna, vuelve al botón. En el
  tutorial, otro toque las saca de nuevo desde donde esté ella. El globito esquiva la esquina de las monedas. En `core/pawTrail.ts` (`nextPrint`) y `core/guideArt.ts` (`dodgeHudCorner`).
- **Animales que se paran (2):** `core/stopNear.ts` decide quién y `Pens.stopNearest` lo para. 64 px para pararse, 80 para volver a andar, 8 segundos como mucho. Cambia de uno a otro solo si el
  segundo está claramente más cerca (12 px). Si ya se ha tocado a uno, espera solo ese. Vale también desde fuera de la valla y a caballo.
- **Tablón (4):** `core/boardZone.ts`: 72 px de pantalla de lado como poco, y nunca menos que el dibujo con su nombre. Con joystick también, aunque caiga en su zona, si ese dedo no la llevaba andando.
- **Huellitas (5):** `core/pawCount.ts` y `ui/paw.ts`. `shop.have` ya no se usa, pero sigue en los idiomas.
- **Cruz de la clínica:** `ui/clinicCross.ts` la pinta como dibujo suavizado, y también el botón redondo de comer. Cambia sola en la tienda, el botón de arriba, los avisos de aprender y el cartel de la clínica.

**Visto en pantalla por Claude (2026-12-29, vista nueva y zoo grande, 1280×720 y 568×320), sin errores en la consola:** huellitas, cruz, tablón, el animal que se para
(quieto del todo, 8 segundos) y el tutorial, donde siguiendo solo la mano se llega a la tienda. Dos fallos encontrados y arreglados, con su prueba en `sinLeer.test.ts`:
- El bocadillo de la tienda quedaba medio debajo de la ✕ del tutorial, y se podía cerrar sin querer. Ahora se aparta a la derecha.
- Al saltarse una huella, la mano podía señalar hacia atrás. Ahora, al pisar una, se apagan también las anteriores.

Después, el mismo día: ni el bocadillo ni la ✕ rozan ya el engranaje (`dodgeHudCorner` con el alto de la pantalla y `closeY` en `TutorialScene.ts`); el tendero habla con la letra del
juego; y en árabe los textos de varias líneas salen centrados (`ui/text.ts`). Los nombres del parque, que en árabe no se veían, ya se ven (`placeLabel`).

**Decidido por Claude, fácil de deshacer; que David lo confirme:**
1. El tablón se abre al momento, desde donde esté la cuidadora, como los carteles del bloque 5. Antes ella iba andando y se abría al llegar.
2. Elegir el tablón en el mapa del zoo la lleva delante, y no se abre hasta tocarlo.
3. Durante el tutorial, tocar el tablón no lo abre (igual que los carteles): ella va hacia allí.

**Pendiente, fuera de este bloque:** las etiquetas «hecha» y «elegida» del muro con su dibujo delante.

## Lo que elige David

1. **Acuario en la tienda (3):** ✅ ni A, ni B ni C: las siete peanas (idea y sí de David, 2026-12-28).
2. ✅ **Cuál se para (2):** solo el más cercano (David, 2026-12-28).
3. **Lo comprado (6):** el mapa parpadeando, idea de David del 2026-12-25. Falta que confirme los detalles de arriba.
4. ✅ **El tablón (4):** solo al tocarlo, con zona amplia. No se rehace sin letras en esta versión (David, 2026-12-28).
5. ✅ **Entran en la 2.14.0** las cinco que faltan: tienda, animales que se paran, tablón, huellitas y mano del tutorial (David, 2026-12-28). El fondo de las monedas y el mapa al comprar ya están.
