# Siete mejoras para quien no lee

Fecha: 2026-12-25 · Versión: 2.14.0 (la 2, después de juntar el 3D) · Estado: **escrita, pendiente del visto bueno de David** · Plan:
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

## 4. El tablón

**Por qué se abre sin querer.** Dos causas:
- Se abre al **pisar** su casilla (`Board.onKeeperTile`), aunque se vaya a otro sitio. Está en mitad de la plaza: medido en el mapa, desde 54 de
  las 1.589 casillas de camino la ruta a la tienda pasa por ella (por ejemplo, viniendo de la pantera).
- El bocadillo de la tienda del borde **no cuenta como botón** (`HudScene.coversPoint`). Al tocarlo, el toque cae al mapa que hay
  debajo, y ahí puede estar el tablón.

**Propuesta.** Se abre solo si se ha tocado el tablón o si la cuidadora **se para** en su casilla (así sigue valiendo con joystick y teclado).
Pasar por encima no lo abre. Y tocar el bocadillo del borde hace lo mismo que el botón de la tienda.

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

## Lo que elige David

1. **Acuario en la tienda (3):** A, B o C. Recomendado: A.
2. **Cuál se para (2):** solo el más cercano, o todos los que estén cerca. Recomendado: el más cercano; con todos, el recinto parece congelado.
3. **Lo comprado (6):** el mapa parpadeando, idea de David del 2026-12-25. Falta que confirme los detalles de arriba.
4. **El tablón (4):** solo arreglar que se abra sin querer y dos dibujos, o rehacerlo sin letras. Recomendado: lo primero.
