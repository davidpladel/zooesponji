# Noche del 2026-12-26: orden y normas

> **Desde la mañana del 2026-12-26 manda [2.14.0 con todo nuevo](../specs/2026-12-26-todo-nuevo-design.md):** el orden de turnos, qué queda antiguo y cada pieza definida. De aquí siguen
> valiendo los identificadores y lo que no se hace.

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

## A quién se escribe

- `principal`: `local_a77e6c8b-e727-4f75-af4e-28c6424c5a9e`
- `parque-exterior`: `local_c12eab25-2ede-41d8-8682-866731936d12`
- `parque-recintos`: `local_5892c910-11d7-4629-b79f-791e8d27d23f`
- `elefantes-3d`: `local_39594c82-8038-4967-a7ef-cebc8c5c8f29`
- `caballos-3d`: `local_ced3730d-b763-4c94-aad0-c32ba3db7382`
- `visitantes-3d`: `local_40384287-cc28-40c6-9f06-4e61f7e7cc20`
- `interior-tienda`: `local_d67ec0bd-716c-49c4-be71-a6135e33de1a`
- `interior-clinica`: `local_595a8135-1132-4aac-90f5-3b4fa64fc386`
- `interior-acuario`: `local_ca5a6902-57d1-40af-bc8d-428c6c0283f9`
- `luna-3d`: `local_31faf021-f32e-4d64-a6a9-74335dd36446`
- `menus-3d`: `local_51348aa4-b820-45d5-abb8-d976c82ae69f`
- `planes-2-14`: `local_8cb4af78-7dfc-44bd-bd8f-2eda07da68c7`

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

- **GitHub** (David, 2026-12-26: «ve guardando en GitHub, teniendo documentación actualizada»): código y documentos, a este repo; Blender, dibujos, láminas y cualquier otro recurso, **solo al
  privado**. Cada parte se guarda con su documentación al día. Quien sube es la principal, tras mirar que no va nada privado.
- No se sube nada a Play ni se toca `main`, ni se crean ramas. Nada del servidor.
- Lo privado no sale de su carpeta: ni a un repo, ni a un `.blend`, ni a una lámina.
- Capturas y arte, solo en el repo privado.
- **Sin freno al 90 %** (David, 2026-12-26: «no pares al 90 %, sigue sacando el máximo»): se sigue hasta agotar el límite. Por eso se guarda en local cada parte que
  funcione, para que un corte no se lleve nada.

## Si se corta

Con el límite de cinco horas agotado se para todo. Al renovarse, la principal despierta a quien tuviera el turno. Por eso se guarda a menudo: un
commit por cada parte que funcione sola.

## Para sacar versión falta, además

La tanda completa de pruebas de juego, medir memoria y fluidez en el móvil de David, su visto bueno a lo visual, unir esta rama con la 2.14.0,
las notas de versión revisadas por él y su permiso para enviar a Play.

## Por dónde seguir (parada del 2026-12-26 a las 16:16, por el límite semanal)

**En el juego y en GitHub** (`ff7d7a8`): visitantes y cuidadores, comidas, caritas y señales, tienda, clínica, acuario, Luna, pavos, ardillas, ovejas que trepan y jirafas. Las dos ramas, juntas.

**Actualizado el 2026-12-28:** las dos tandas de Blender acabaron bien el 26 (visitantes a las 16:32 y bocas a las 18:37). Todo está parado a petición de David; manda el
[estado del proyecto](../../ESTADO.md).

**Blender, solo:** `visitantes-3d/tanda.py todo` y, detrás, `bocas/bocas.py todo --cola` (repo privado). Si se cortan, se lanzan igual y siguen. Registros: `visitantes-3d/fotogramas/registro.txt` y `bocas/registro.txt`.

**Al volver, en este orden:**
- [ ] Mirar los visitantes nuevos, importar sus dibujos y guardarlos en el privado.
- [ ] Mirar las láminas de bocas (`bocas/laminas/`), arreglar lo que se salga y, después, Churro.
- [x] Textos de Burbuja y Ola: no se cambian; se cambia el dibujo, a grises (David, 2026-12-28).
- [ ] Repaso «nada antiguo a la vista», quitar los dibujos sin uso y encender la vista y el zoo grande.
- [ ] Tanda entera de pruebas de juego, con las apuntadas por cada sesión, y el resto de «Para cerrarla» de `2026-12-26-todo-nuevo-design.md`.
