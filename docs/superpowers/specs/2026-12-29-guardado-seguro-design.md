# Que ningún niño pierda su partida

Pedido por David el 2026-12-29, para la 2.14.0: «lo vital es no perder la partida anterior guardada o perder monedas o avances hecho en el juego». Parte de la
[revisión de Astra](../plans/2026-12-25-animales-3d-pendientes.md) (apartado «Guardado de partidas»). Plan: [2026-12-29-guardado-seguro](../plans/2026-12-29-guardado-seguro.md).

## Qué pasaba (también en la 2.13.0 publicada)

1. **Si fallaba la lectura al abrir,** el juego creía que no había partida, empezaba de cero y guardaba encima.
2. **Un solo dato malo** (monedas o animales) tiraba la partida entera. Quedaba una copia que nadie recuperaba y que otra partida mala pisaba.
3. **Si fallaba la escritura,** el juego seguía como si nada.

Reproducidos los tres con pruebas unitarias antes de arreglarlos (`tests/unit/guardado.test.ts`).

## Qué dicen las fuentes

Leídas enteras el 2026-12-29, salvo donde se dice.

| Fuente | Qué dice |
|---|---|
| [Meta, Save Game Best Practices](https://developers.meta.com/vr/documentation/unity/ps-save-game-best-practices/) | Versión en el guardado, suma de comprobación, al menos dos ficheros que se alternan, no borrar el anterior hasta que el nuevo esté bien escrito, no empezar un guardado con otro en marcha. Si uno falla, usar el anterior |
| [Microsoft GDK, Game Saves](https://learn.microsoft.com/en-us/gaming/gdk/docs/features/common/game-save/game-saves-best-practice) | Nunca escribir encima de la partida viva: fichero aparte, terminar de escribirlo y cambiarlos de golpe |
| [Android, SharedPreferences.Editor](https://developer.android.com/reference/android/content/SharedPreferences.Editor) | `apply()` cambia la memoria al momento, escribe después y **no avisa si falla**. `commit()` espera y dice si se escribió |
| [Código de Android, SharedPreferencesImpl](https://android.googlesource.com/platform/frameworks/base/+/refs/heads/main/core/java/android/app/SharedPreferencesImpl.java) (carga y escritura) | Guarda la versión anterior del fichero en un `.bak` y la recupera si la escritura se corta. **Si el fichero no se puede leer o entender, lo da por vacío sin decir nada**, y lo siguiente que se guarda lo sustituye |
| [Android, Auto Backup](https://developer.android.com/identity/data/autobackup) | Copia casi todo lo de la app en el Google Drive de la cuenta del móvil, una vez al día como mucho; se restaura al instalar |
| `@capacitor/preferences` 8, código instalado | Usa `apply()` y un solo fichero para todas las claves del juego |

**De memoria, sin fuente leída:** el `localStorage` del WebView vive en otro fichero que `SharedPreferences` y pasa al disco unos segundos después de escribirse. Se comprueba en el A52.

**Lo que decide el diseño:** dos copias en el almacén de siempre irían en el mismo fichero y se perderían juntas. La segunda va en otro sitio. Y releer lo escrito no sirve en
Android: contesta la memoria, no el disco.

## Cómo queda

Dos partidas, siempre: la **principal**, en el almacén y con la clave de siempre, y la **copia** (`zooesponji_v3_save_copia`), en el `localStorage` del WebView. Cada guardado escribe primero
una y luego la otra, así que un cierre a mitad deja siempre una entera. Vive en `core/saveKeeper.ts`; leer y arreglar una partida, en `core/save.ts` (`readSave`).

**Sello.** Cada una lleva `stamp`: `n` (número de guardado), `sum` (suma de comprobación), `over` (huella de la partida sin sello de la que salió) y `loose` (empezada sin poder leer lo que había).
El resto del formato no cambia: sigue siendo la versión 2 y la 2.13.0 la abre, porque ignora lo que no conoce.

**Al abrir:**
- Leer distingue «no hay nada» de «no se ha podido leer». Si no se puede, se reintenta: hasta unos 4 segundos si falla y unos 8 si no contesta. Después se juega igual.
- Gana la más nueva que esté bien. Una sin sello la escribió una versión anterior: manda ella, salvo que sea justo la que la copia ya continuó (`over`).
- Si la más nueva está dañada y la otra es del mismo momento o de un guardado antes, se usa la otra. Si la otra es más vieja, se salva la dañada, siempre que se lean monedas, animales, Luna y clínica.
- **Salvar** es quedarse con cada dato que esté bien. Monedas ilegibles, 0; un recinto ilegible, como al empezar. Nada se inventa. Si está cortada, vale lo que quede antes del corte.
- Lo dañado se guarda tal cual en `zooesponji_v3_save_backup` antes de escribir encima; si ya hay otra, en `…_backup_2`. La primera no se pisa nunca. Si no queda nada mejor, el juego las usa.
- **Donde no se ha podido leer no se escribe** en toda esa partida. Si no había otra copia, se juega una suelta (`loose`), que solo se guarda en el otro sitio y pierde siempre contra la de verdad.
- **Estadísticas:** si no se sabe si estaban apagadas (no se leyó la partida, o el ajuste está roto), quedan apagadas.

**Al guardar:**
- De uno en uno y siempre lo último. Si falla un sitio, se reintenta solo a 1, 3, 10 y 30 segundos, y luego cada 30, además de en cada guardado normal.
- Una partida estropeada en memoria no se escribe en ningún sitio: se queda la última buena.
- El juego no espera al disco más de 0,4 segundos; al salir, 2 como mucho.
- El almacén que no contesta da error a los 3 segundos, para todo el juego (anuncios, estadísticas, tablón), y desde ahí las esperas son cortas: nada bloquea el arranque.

**El niño no ve nada nuevo** y no hay textos nuevos.

**Descartado:** un aviso en pantalla (el niño no puede hacer nada con él), un complemento propio con `commit()` (hay que programarlo en Android para saber un poco antes lo que ya se arregla al abrir) y más
de dos copias (las dos se comprueban antes de escribirse, y lo dañado se guarda aparte).

## Estadísticas (Matomo)

Para saber cuántas veces pasa de verdad. Una vez por motivo y sesión, sin ningún dato del niño ni de su partida. Con las estadísticas apagadas no sale nada.

| Categoría | Acción | Nombre | Cuándo |
|---|---|---|---|
| `calidad` | `guardado-fallo` | `copia` | Se ha abierto la copia, porque la principal faltaba, estaba dañada o era más vieja |
| | | `arreglada` | Se ha salvado una partida dañada |
| | | `perdida` | Había algo guardado y no se ha podido aprovechar nada |
| | | `sin-leer` | Un sitio no se ha podido leer |
| | | `sin-guardar` | Un guardado ha fallado (se reintenta) |

Si no se pudo leer nada, las estadísticas quedan apagadas y ese caso no llega: `sin-leer` cuenta solo cuando se ha seguido con la copia. En `resumen.mjs`, apartado «Partidas guardadas».

## Lo que no cubre

- **Primera apertura tras actualizar.** Aún no hay copia. Si justo entonces Android da su fichero por vacío sin error, no se distingue de un niño nuevo.
- **Disco lleno del todo.** Se juega, pero lo nuevo no cabe en ningún sitio. La última partida escrita sí queda.
- **Quien ya empezó de cero en la 2.13.0** por un dato malo sigue con la nueva; la vieja continúa guardada aparte y el juego no la cambia solo.
- Fuera, por decisión de David: el premio de una cura, un baño o un anuncio si se cierra justo en medio.

## Propuesta aparte: la copia automática de Google

Hoy está **encendida** (`allowBackup="true"`, sin reglas): si la familia tiene copias en el móvil, la partida va a su Google Drive y vuelve al reinstalar. Pero la página de
privacidad dice que todo se guarda en el dispositivo y «se borra al desinstalar el juego». Hay que decidir una de las dos y es de David; aquí no se ha tocado nada.

- **Recomendado:** dejarla, porque salva la partida al cambiar de móvil, y decirlo en la página de privacidad.
- La otra: apagarla. La página se queda como está y se pierde esa ayuda.

## Cómo quedó (2026-12-29)

Hecho, con tipos y unitarias en verde (1.203 en las relacionadas; 76 nuevas en `guardado.test.ts`). Falta lanzar las pruebas de juego y probarlo en el A52: los pasos están en el
[plan](../plans/2026-12-29-guardado-seguro.md).

- **La 2.13.0 abre la partida nueva:** comprobado con su código de verdad, sacado de la etiqueta, y las 47 partidas de ejemplo. Al volver a actualizar manda lo jugado allí.
- **Partidas de ejemplo:** de 32 a 47, escritas por el código de cada versión. Las nuevas llevan páginas reales del libro, dos malitos y compras hechas con las reglas y precios de esa versión. Las 32 de antes no han cambiado.
- **Las pruebas muerden:** se rompió el guardián a propósito de 17 maneras y las 17 las caza alguna prueba.
- **De paso:** las monedas se paran en el máximo que JavaScript cuenta sin equivocarse. Y como el almacén ya no calla sus fallos, si no deja leer o escribir no se ofrecen anuncios ni se pide la valoración: es lo que ese código ya pretendía.

**Pruebas que cambian porque lo ha pedido David, y por qué:**

| Prueba | Antes exigía | Ahora exige |
|---|---|---|
| `save.test.ts`, «rechaza…» | Tirar la partida con monedas negativas o con decimales, sin animales o de otra versión | Decir qué está mal y salvar el resto, dato a dato |
| `save.test.ts`, partida ilegible | Copia aparte y empezar de cero | Lo mismo, y las estadísticas apagadas |
| `save.test.ts`, ajuste de estadísticas roto | Encendidas | Apagadas: no se sabe si las apagaron |
| `storage.test.ts`, dos de fallos | Callar el error y contestar «no hay nada» | Decir el error |
| `partidas-viejas.test.ts`, guardar dos veces | Que solo exista la partida principal | Que existan la principal y su copia, y ninguna rota |
