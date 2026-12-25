# Noche del 2026-12-26: orden y normas

David, al irse a dormir: «haz como hicimos el otro día deja todo planteado, avanza en lo que puedas y que sigan los diseños toda la noche […] analiza
que más queda, y ponlo en cola para hacerlo». Pide también interiores, menús y libro, y lo que estaba pendiente. Le gustaría sacar la versión el sábado:
**bien hecho antes que rápido**, y lo que no llegue se dice.

Valen las normas de [la otra noche](2026-12-25-animales-3d-noche.md) («Sin esperar a David», «Pruebas mínimas», «Al acabar»). Esto manda si se contradicen.

## Turnos

Hay tres cosas que solo usa una sesión a la vez: **Blender**, **el código del juego (`game/src`) de esta rama** y **las pruebas de juego** (Playwright).
Quien acaba escribe «Te toca Blender» o «Te toca el juego» a la siguiente de su columna, **también si no ha podido terminar**, y avisa a la principal.
Antes de una prueba de juego se mira que no haya otra en marcha. Mientras se espera no se gasta: se acaba el turno.

| Orden | Blender | El juego (`game/src`) |
|---|---|---|
| 1 | `parque-exterior`: dos propuestas del acuario en cúpula, y lo del repaso | `parque-exterior`: el zoo grande con su parque |
| 2 | `parque-recintos`: cambios de las jaulas y la silla | `parque-recintos`: jaulas, trepar y jugar |
| 3 | `elefantes-3d`: lo que quede de hojas, carteles y `.blend` | `elefantes-3d`: poner sus hojas |
| 4 | `caballos-3d`: correr, trotar y monta | `caballos-3d`: correr, trotar y monta |
| 5 | `visitantes-3d`: los 17 y los dos cuidadores | `visitantes-3d`: ponerlos |
| 6 | `interior-tienda` | `interior-tienda` |
| 7 | `interior-clinica` | `interior-clinica` |
| 8 | `interior-acuario` | `interior-acuario` |
| 9 | `luna-3d`: imágenes quietas | `menus-3d`: menús, mapa y libro |
| 10 | `menus-3d`: piezas que necesite | — |

Los elefantes dibujan en los huecos: paran entre dos tandas cuando otra sesión pide Blender y siguen cuando acaba.
Después quedan el repaso de bocas de las 13 especies y Churro. Aparte, en la carpeta de la 2.14.0 y sin Blender: `planes-2-14`, los arreglos.

## Decidido para no parar

- **Lo que David tenía que elegir viendo una lámina:** se hace la lámina, se aplica la opción recomendada y se deja la otra guardada. Se apunta en su spec,
  «Para que David lo revise», con la ruta de la imagen. Nada queda dado por bueno hasta que lo vea.
- **Acuario por fuera:** dos propuestas; la que tenga más efecto WOW se coloca, de manera que cambiarla sea fácil.
- **Interiores:** valen las recomendaciones de las seis dudas de su spec. La cruz verde ya la decidió David. El cristal de los delfines y los delfines
  no se rehacen: antes se habla con David.
- **Correr y trotar:** «Sin su sí no se sacan las hojas» queda en: se saca la lámina, se mira con ojo crítico y se sigue.
- **Luna:** solo imágenes quietas. No se sacan hojas hasta que David diga que se parece.
- **La vista nueva sigue apagada** (solo en desarrollo). Encenderla para todos lo decide David.
- Una prueba vieja que tenga que cambiar no se toca: se apunta con su porqué, para contárselo.

## Lo que no se hace

- No se sube nada a GitHub ni a Play, no se fusiona ni se crean ramas. Nada del servidor.
- Lo privado no sale de su carpeta: ni a un repo, ni a un `.blend`, ni a una lámina.
- Capturas y arte, solo en el repo privado.
- Freno: con el límite semanal al 90 %, cada sesión guarda lo que tenga y para.

## Si se corta

Con el límite de cinco horas agotado se para todo. Al renovarse, la principal despierta a quien tuviera el turno. Por eso se guarda a menudo: un
commit por cada parte que funcione sola.

## Para sacar versión falta, además

La tanda completa de pruebas de juego, medir memoria y fluidez en el móvil de David, su visto bueno a lo visual, unir esta rama con la 2.14.0,
las notas de versión revisadas por él y su permiso para enviar a Play.
