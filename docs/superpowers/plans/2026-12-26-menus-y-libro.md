# Menús, mapa y libro: plan por partes

**Estado: publicada el 31-12-2026.** Las comprobaciones que siguen pendientes pasan al [plan de la 2.15.0](2027-01-01-version-2-15.md). Las notas fechadas de abajo recogen el trabajo previo a la publicación.

> **Para quien lo ejecute:** superpowers:executing-plans, en la propia sesión y sin subagentes (`CLAUDE.md`). Casillas para marcar.

**Spec:** [2026-12-26-menus-y-libro-design.md](../specs/2026-12-26-menus-y-libro-design.md) · **Maqueta:** `art-work/menus-3d/` (repo privado)

**Turnos** ([noche del 26](2026-12-26-noche-parque.md)): las partes 0 a 5 y la 7 solo necesitan «Te toca el juego». La 6 necesita además «Te toca Blender». Cada parte
funciona sola y acaba en su commit: se puede parar entre dos cualesquiera.

**Orden de esta noche (la principal, 2026-12-26):** se empieza cuando `parque-recintos` escriba «Te toca el juego», con las partes 0 a 5 y la 7. Cuando `elefantes-3d` pida
el juego, se acaba la parte en marcha, se guarda y se le cede con «Te toca el juego»; después se vuelve.

## Normas

- Con la vista de siempre no cambia nada: el interruptor es **uno**, `newLook()`, y se mira dentro de las piezas de `ui/`, no en cada escena, siempre que se pueda.
- Prueba primero, verla fallar, arreglar, verla pasar. `npm run typecheck` y `npm test` enteras; de juego, solo las nombradas, con `--workers=1` y sin otra en marcha.
- Dos intentos por arreglo. Una prueba vieja no se toca: se apunta aquí con su porqué.
- Commits con los archivos por su nombre, `git add` y `git commit` juntos y `git log -1 --stat` después. Sin subir. Capturas y arte, solo en el privado.

## Lo que más puede fallar

1. **Que se cuele algo en la vista de siempre.** → Prueba de claves de textura (parte 0) y una de juego con `vista=a`.
2. **Que se mueva un botón y la mano señale al aire.** → `HUD_*` no se tocan.
3. **Memoria.** → Una lámina de retratos, que se suelta al cerrar; nunca las hojas de comer.
4. **Texturas de papel distintas por cada tamaño de ventana.** → Misma caché por clave que hoy (`ensure`).
5. **`pixelArt: true` deja dentado lo liso.** → `smooth()` en cada textura nueva.

---

### Parte 0: el interruptor y las piezas

**Ficheros:** crear `src/ui/look.ts`, `src/ui/wood.ts` y `tests/unit/look.test.ts`; `src/ui/theme.ts`.

```ts
// ui/look.ts — el aspecto nuevo va con la vista tumbada del parque, haya o no dibujos importados.
export const newLook = (search = window.location.search, dev = import.meta.env.DEV): boolean => groundRatio(search, dev) < 1;
```

- [x] Unitaria: `newLook('?vista=b', true)` sí; `('?vista=a', true)`, `('', true)` y `('?vista=b', false)` no.
- [x] `theme.ts`: `WOOD` con los colores de la spec.
- [x] `wood.ts`, con el `ensure` y el `fill` de `paint.ts` (exportarlos): `discTexture(scene, d, center)`, con `center` `'papel' | 'verde' | 'azul' | 'coral' | 'gris'`;
  `plankTexture(scene, w, h)`, marco y papel; `plaqueTexture(scene, w, h)`, tablilla; `counterTexture(scene, w, h)`. Claves con prefijo `madera-`.
- [x] Commit `feat(menus): piezas de madera y papel, apagadas`.

### Parte 1: botones, contador y avisos

**Ficheros:** `src/ui/widgets.ts`, `src/ui/pixelArt.ts` (`addHudButton`), `src/ui/redCross.ts`, `src/scenes/HudScene.ts`; crear `src/core/toastPlace.ts`, `tests/unit/toastPlace.test.ts`
y `tests/e2e/menus3d.spec.ts`.

- [x] `addPillButton`: con `newLook()`, si solo lleva icono, rodaja; si lleva letras, tablilla del mismo color. El orden y el encoger de los textos no cambian.
- [x] `addPanel`, `addRibbonTitle`, `addCloseBadge` y `addTile`: su textura nueva. Con esto **todas** las ventanas cambian de marco de una vez.
- [x] `addHudButton`: rodaja de papel y, dentro, `tienda_fachada` y `tablero_mapa` de la lámina del parque (`park3d()`); sin ella, el dibujo de hoy.
- [x] Cruz verde con huella: ya está puesta en todo menos en el iconito `CLINIC_ICON` del botón, que espera a David. **No se toca, ni su prueba:** la rodaja lleva dentro el icono que haya.
- [x] Contador: pastilla detrás, dentro del mismo contenedor; `set()` la ajusta. Si la de «sin leer» ya está, solo cambia su textura.
- [x] `toastPlace(size, screen, keeper, counter)`: arriba en el centro; si pisa el contador, a su derecha; si pisa a la cuidadora, abajo. Unitaria en 568×320, 800×360, 844×390 y 1280×800,
  con aviso corto y de dos líneas. Con `place: 'right'` (la tienda), como hoy.
- [x] De juego: los botones están en su sitio y se tocan; el aviso de recinto cerrado no pisa a la cuidadora; con `vista=a`, las texturas de hoy.
- [x] Repetir `guia.spec.ts` y `joystick.spec.ts`. Commit `feat(menus): botones de madera, contador con fondo y avisos que no tapan a la cuidadora`.

### Parte 2: el libro

**Ficheros:** repo privado: `art-work/menus-3d/retratos.py`. Aquí: `scripts/import-art.ts`, `src/art/manifest.ts`, `src/art/art.ts`, `src/scenes/BookScene.ts`; crear
`src/ui/bookArt.ts`, `src/core/bookGround.ts` y `tests/unit/bookArt.test.ts`.

- [x] `retratos.py`, a partir de `recortes.py`: `quieto0` de cada `<look>-comida`, recortado a 256×256 con los pies a la misma altura y el tamaño de `SIZE_3D`; `retratos.webp` y
  `retratos.json` (`{ ancho, alto, lado, nombres: string[] }`). Mirar la lámina entera antes de seguir.
- [x] Manifiesto: `retratos` opcional. Si falta o está mal, `null`, y el libro sale con los dibujos de siempre.
- [x] Unitaria: cada animal de `BOOK_PAGES` tiene retrato (salvo delfines y Luna), con los nombres propios de `OWN_LOOK_3D`; cada recinto tiene suelo en `bookGround`.
- [x] `bookArt.ts`: `bookPicture(scene, page, box, unlocked)` (retrato, o silueta con el mismo recorte), `penMedal(scene, penId, size)` (el cartel `jaula_*`; el acuario, su fachada) y
  `groundTexture(scene, kind, w, h)`. `picture()` de `BookScene` la llama con la vista nueva y, si no, hace lo de hoy.
- [x] Cargar `retratos` al abrir y soltarlo al cerrar. Mientras llega, el dibujo de siempre; al llegar, se repinta **esa** página una vez, sin repetir el aviso `book-page-shown`.
- [x] Páginas: medallón en vez de cinta, lomo, monedas, puntitos. Con más de 10 páginas en el capítulo, los puntitos son los del recinto; nunca más de 8.
- [x] Cerrado: silueta, candado y tiendita. Índice: fichas de 3 en 3 con barra. Portadilla: los medallones de sus recintos.
- [x] De juego: Gordi comprada sale con su retrato; sin comprar, silueta y tiendita; tocar la ficha de Granja lleva a su portadilla; cambio de tamaño en la página 5, sigue en la 5 y un solo
  aviso; cerrar suelta la textura; 568×320 y árabe, nada se pisa.
- [x] Repetir `-g libro` en `shop.spec.ts`, `polish.spec.ts` y `zoo-grande.spec.ts`. Commit `feat(libro): los animales en 3D, medallones y un índice sin letras`.

### Parte 3: el mapa

**Ficheros:** `src/scenes/PlanScene.ts`, `src/ui/planIcons.ts`.

- [x] Mesa de madera detrás; tocarla sigue cerrando. Marco de madera por fuera del zoo, sin quitarle sitio.
- [x] `keeperIcon` devuelve la cabeza: recorte de `quieta0` (el 56 % de arriba), en un círculo de papel con aro amarillo. A caballo, la cara del caballo al lado. El centro del círculo es su sitio.
- [x] Lo cerrado: gris y candado en un círculo oscuro, dentro de su icono.
- [x] De juego: con `vista=b&mapa=grande` se abre, la cabeza está donde la cuidadora y tocar pandas la lleva. Repetir `mapa.spec.ts` y las del mapa de `parque3d.spec.ts`.
- [x] Commit `feat(mapa): mesa de madera y la cabeza de la cuidadora`.

**Parte 3 bis: al comprar, el mapa se abre y parpadea dónde está** (elegido por David; se hace aquí y **no** en la 2.14.0, dicho por la principal). Solo con la vista nueva. Reglas: spec «sin leer»,
mejora 6, y bloque 6 de su plan.

**Ficheros:** crear `src/core/newPens.ts`, `tests/unit/newPens.test.ts` y `tests/e2e/mapa-compra.spec.ts`; `ShopScene.ts`, `WorldScene.ts` (`onResume`, `openPlan`), `PlanScene.ts`, `systems/events.ts`,
`systems/analyticsEvents.ts`, `core/eventCatalog.ts` y sus dos pruebas, `systems/testHooks.ts`, `tools/matomo/resumen.mjs`.

- [x] Unitarias de `newPens` (solo en memoria): se añade; dos compras del mismo recinto, uno; se quita al llegar, también sin mapa; Luna y la clínica no entran.
- [x] Unitarias: `plan-bought` → `plano | plano-compra` con cuántos; `plan-bought-go` → `plano | plano-compra-va | panda`, además de `plano-va`; abierto solo no manda `plano-abre`. La spec, en la
  lista de `eventCatalog.test.ts`.
- [x] La tienda devuelve `{ from: 'shop', bought }`, que también viaja al cambiar de tamaño. Orden al salir: aviso de lección, mapa, y en esa salida no hay anuncio. En el tutorial no se abre.
- [x] `PlanScene`: aro coral y latido suave en esos recintos; quietos con «reducir movimiento». Abierto solo no cuenta como descubrir el botón, que sigue latiendo.
- [x] De juego: panda, y parpadea solo panda; tocarlo lleva a su puerta; dos recintos, parpadean los dos y luego queda el no visitado; acuario; solo Luna, solo la clínica o nada, no se abre; ✕ deja en la
  puerta de la tienda; con lección pendiente, primero el aviso; cambio de tamaño; 568×320; con `vista=a`, no se abre.
- [x] Repetir `shop.spec.ts`, `lecciones.spec.ts` y `mapa.spec.ts`. Commit `feat(mapa): al comprar se abre y parpadea dónde está`.

### Parte 4: portada y carga

**Ficheros:** repo privado: `portada_fondo.py` (hecho). Aquí: `src/ui/titleBackdrop.ts`, `src/scenes/TitleScene.ts`, `src/scenes/PreloadScene.ts`, `scripts/import-art.ts`.

- [x] Volver a sacar el fondo si el parque ha cambiado. A la derecha del puente se ve una franja azul oscura: avisar a `parque-exterior` y repetirlo cuando esté.
- [x] El fondo se pide al principio de la carga, antes que lo demás. El arco tiene que verse entero en 4:3, 16:9 y 20:9: el recorte se ancla en él.
- [x] ▶ grande en rodaja verde. `playLabel()` y `playPos()` siguen: los usan las pruebas. Animales, de la lámina de retratos, si está.
- [x] El fondo se suelta al entrar en el zoo.
- [x] De juego: se ve el arco entero en 568×320 y 1280×800, y ▶ entra. Repetir `smoke.spec.ts`. Commit `feat(portada): la entrada del zoo nuevo`.

### Parte 5: ajustes y avisos

**Ficheros:** `SettingsScene.ts`, `TutorialOfferScene.ts`, `QuitScene.ts`, `AdOfferScene.ts`, `UpdateNoticeScene.ts`, `PollNoticeScene.ts`.

- [x] Ajustes: rodajas; apagado, gris y tachado. Lista de idiomas, con tablillas; su reparto (`pickerLayout`) no cambia.
- [x] Aprender y lecciones: retrato de la cabra, del cerdo embarrado (hoja `barro`) y de la cabra malita (hoja `cuidado`); la mano del juego y ▶ y ✕ sin letras. Sin dibujos, lo de hoy.
- [x] Salir: ▶ grande y puerta. Los demás ya tienen el marco: mirar que nada se salga.
- [x] De juego: apagar la música la deja tachada y apagada; ▶ y ✕ hacen lo de siempre; ajustes a 568×320 en alemán y árabe. Repetir `lecciones.spec.ts` y `languages.spec.ts`.
- [x] Commit `feat(menus): ajustes y avisos que se entienden sin leer`.

### Parte 6: paquetes A y B de «todo nuevo» (**Blender**, y después **el juego**)

Manda la [spec de todo nuevo](../specs/2026-12-26-todo-nuevo-design.md). Aquí, los guiones, dónde va cada pieza y con qué prueba se comprueba.

**Preparado el 2026-12-26, sin abrir Blender** (repo privado, `art-work/menus-3d/piezas/`): `paquete_a.py` (24 casillas) y `paquete_b.py` (43 de 48), con el nombre de cada casilla;
`sacar.py`, que las dibuja; `planas.py`, lo plano, que no pasa por Blender; y `lamina.py`, la muestra y la hoja del juego. Se han ejecutado con un Blender de mentira para cazar fallos y ver las
formas: a tamaño de juego se reconocen. **Sacadas el mismo día:** `juego/cosas-a.webp` y `cosas-b.webp`, 0,3 MB entre las dos. Ya en el juego (ver «Cómo quedó el código», más abajo).

- La **gallina** es la que ya está dibujada (`gallina-comida/feliz0`) y la **silla**, la del caballete del establo, sin él.
- La **cruz de la clínica** no es una pieza: es `addClinicCross` (verde con huella), que ya va por código y se ve también en GitHub.

#### Con Blender

- [x] `sacar.py -- a 8 <carpeta>/a/dibujos` y lo mismo con `b`; `python planas.py <carpeta>/b/dibujos`; `python lamina.py a|b <carpeta>/…/dibujos muestra`. Mirar las dos muestras. Lo que no se reconozca, se cambia de forma antes de seguir.
- [x] Las mismas a 64 pasadas y con `guarda` (deja los `.blend` en `modelo/`), en otra carpeta: si no, se salta las ya hechas. Después, `lamina.py a|b … juego`: `juego/cosas-a.webp` (1152×768) y `cosas-b.webp` (1024×768), con su `.json`.
- [x] Commit en el privado y soltar Blender.

#### En el juego

**Cómo entra.** `import-art.ts` copia las dos hojas y las apunta en el manifiesto (`cosas`), como los retratos. Un solo sitio las pinta, `ui/cosas.ts` (nuevo): `cosa(scene, nombre, x, y, tamaño)` y
`cosaTexture(scene, nombre)` para lo que se reutiliza. La hoja B se carga con el parque y se queda; la A, al abrir comer, limpiar, curar o el libro, y se suelta después (`SheetUse`). La mano lleva en el `.json` dónde
acaba el dedo (`punta`). Si la hoja no ha llegado, se espera o no se enseña nada; el emoji queda solo cuando no hay dibujos importados (GitHub).

| Pantalla (fichero) | Lo de hoy | Pieza | Prueba |
|---|---|---|---|
| Comer (`FeedScene`) | Las 13 comidas del pack | Las de su nombre, paquete A | `cosas3d`: la bandeja de cada especie usa la hoja nueva; repetir `cuidados`, `guia` |
| Comer | Conejo y gallina que se hacen amigos | `conejo`, `gallina` | `cosas3d`: conejo al león, sale la pieza y se va sola |
| Comer | 🤒 del malito · ❤️ 💕 💖 · 🪙 | `malita` · `corazon`, `corazon_rosa` · `moneda0`–`5` girando | `cosas3d`: tras comer, ningún texto con emoji en la escena |
| Comer | 😋 🤢 🤩 al final de la frase | Se quitan de la frase y sale al lado `relamida`, `asco` u `ojos_estrella` | `cosas3d`: las tres reacciones, y en árabe la carita al otro lado |
| Comer, y botón de bajarse (`ui/saddle.ts`) | Silla a píxeles | `silla` | Repetir `tutorial-montar` y `caballos` |
| Limpiar (`CleanScene`, `ui/towel.ts`) | 🥜 🪥 🧼 🚿 y toalla a píxeles | `cacahuete`, `cepillo`, `jabon`, `ducha`, `toalla`; al arrastrarla, `toalla_abierta` | `cosas3d`: el baño entero, con la pieza de cada paso; repetir `cuidados` |
| Limpiar | 😋 💨 🫧 💧 ✨ al frotar | `miguita`, `polvo`, `burbuja`, `gota`, `brillo` | La misma: lo que suelta cada paso |
| Curar (`CureScene`) | 💊 🩹 🧴 🌡️ | `pastilla`, `vendaje`, `jarabe`, `termometro` | `cosas3d`: una cura entera; repetir `cuidados`, `cruz-enfermo` |
| Curar | 🤒 → 😊 · corazones · 🪙 | `malita` → `contenta` · `corazon`… · `moneda` | La misma |
| Parque (`Pens`) | 😄 😊 🤩 al montar · 😋 🤢 🤩 · 🤒 · ❤️ 💕 💖 · ✨ | `encantada`, `contenta`, `ojos_estrella` · `relamida`, `asco`, `ojos_estrella` · `malita` · corazones · `brillo` | `cosas3d`: malito en su jaula, acariciar y comer; ninguna carita en texto |
| Parque (`ParkLife`) | 🪙 que sube · 🌽 que se echa | `moneda` · `granos` | `cosas3d`: las dos; `parque.spec` |
| Parque (`WorldScene`) | Aro blanco a píxeles donde va la cuidadora (`TEXTURES.marker`) | `destino`, tumbado en el suelo | `cosas3d`: al tocar el camino; repetir `smoke` |
| Parque (`Board`, `PawTrail`) | ⭐ del tablón · huellas a píxeles hasta la tienda | `estrella` · `huella_clara` | Repetir `board`, `guia` |
| Botones de arriba (`HudScene`, `ui/pixelArt.ts`) | Cruz roja (`CLINIC_ICON`) y tiendita a píxeles del aviso y del borde | Cruz verde con huella (`addClinicCross`) · la fachada de la tienda (`parkCut`), en `bocadillo` | `guia.test.ts`: la de «roja por dentro» pasa a exigir verde y huella (**David lo aprueba**). `menus3d`: el botón lleva la cruz verde |
| Tutorial (`TutorialScene`, `ui/hand.ts`) | Mano a píxeles, huella en su globito, ⬅️ | `mano` y, al tocar, `mano_aprieta` · `huella_color` en `bocadillo` · `flecha` girada | `cosas3d`: la punta del dedo cae en el sitio (±4 px); repetir `tutorial`, `guia` |
| Aprender (`TutorialOfferScene`) | 🐴 🐐 🐷 👆 y el dibujo de la silla, si falta el retrato | Retratos, `silla`, `mano` | Repetir `menus3d` («aprender»), `lecciones`, `tutorial-montar` |
| Mapa (`ui/planIcons.ts`, `PlanScene`) | Tiendita, cruz roja y delfín a píxeles, 🏪 🐾 🐬 | Fachadas del parque, cruz verde, `candado` en lo cerrado | Repetir `mapa`, `mapa-compra` |
| Todo (`coinTexture`, en `ui/paint.ts`) | La moneda «1» pintada por código | `moneda0`: contador, precios, premios y anuncio | `cosas3d`: contador, tienda y premio, la misma moneda |
| Libro (`BookScene`) | Comida del pack, ✨ y ⭐, ❔ 🐕 👩‍🌾 🏞️ y el león con su amigo | Paquete A, `brillo`, `estrella`, `pregunta`, `cuadro` y retratos. Luna y delfines, tras D y E | `cosas3d`: página de la cabra y una sin comprar; repetir `menus3d` («libro») |
| Tablón (`BoardScene`) | 🙋 ⭐ 💡 en las pestañas · 📡 · 🗳️ · 🖼️ · ✓ de tu voto | `mano`, `estrella`, `bombilla` · `antena` · `urna` · `cuadro` · el sello de `ui/wood.ts` | `cosas3d`: sin conexión y sin votación; repetir `board` |
| Aviso de votar (`PollNoticeScene`) | 🙋 🏆 | `urna`, `copa` | Repetir `board` |
| Tienda (`ShopScene`, `ShopHint`, `ShopBuilding`) | 📕 ✨ 💗 🪙 🐾 🏪 🔒 | `libro_secreto`, `brillo`, `corazon_rosa`, `moneda`, `huella_clara`, `bolsa`, `candado` | Repetir `shop`. **Lo pone `interior-tienda`** si ya ha empezado: se avisa antes |
| Tendero (`Shopkeeper`) | 👋 | `saludo` | Igual: `interior-tienda` |
| Clínica (`ClinicScene`) | 🤒 sobre el retrato | `malita` | Igual: `interior-clinica` |
| Acuario (`AquariumScene`, `TankScene`) | 😮 🤩 😄 👏 · 💙 · 🪙 · 🐟 | `sorprendida`, `ojos_estrella`, `encantada`, `contenta` · `corazon_azul` · `moneda` · `pescado` | Igual: `interior-acuario`; repetir `acuario` |
| Puerta de las salas (`ShopInterior`) | 🐾 y ⬇ | `huella_color`, `flecha` girada | Igual: `interior-tienda` |
| Girar el móvil (`RotateScene`) | 🦁 y ↻ | Retrato del león y dos `flecha` | `polish` («en vertical»): sin emoji |
| Error y legales (`errors.ts`, `legal.ts`) | 🐼🩹 🔄 ✖ | Dibujo SVG dentro del código: tiene que salir aunque no cargue nada | `polish` («¡Ups!»): sigue el botón `#error-retry`; el dibujo no es texto |

- [x] `cosas3d.spec.ts` con lo de la tabla, escrita **sin lanzar**. Una prueba por fila donde pone `cosas3d`; sin dibujos importados (GitHub) se saltan, como las demás del 3D.
- [x] Unitarias: nombres de las dos hojas (todas las comidas de `FOOD_IDS`, pasos de limpiar y medicinas tienen casilla); la mano lleva su `punta`; `guia.test.ts`, la cruz verde.
- [x] `ui/cosas.ts`, el importador y el manifiesto. Commit `feat(menus): hoja de cosas en 3D`.
- [x] Comer, limpiar y curar. Commit `feat(cuidados): comidas, jabón y medicinas en 3D`.
- [x] Parque, tutorial, botones y mapa. Commit `feat(parque): caritas, moneda, mano y señales nuevas`.
- [x] Libro, tablón, avisos, girar y error. Commit `feat(menus): sin emojis que hagan de dibujo`.
- [ ] Solo las pruebas de juego de lo tocado: `cosas3d menus3d cuidados cruz-enfermo guia tutorial lecciones tutorial-montar board mapa mapa-compra polish`, de una en una.

**Cómo quedó el código (2026-12-26).** Cambia de lo previsto:

- Las **dos hojas se cargan con el parque** y se quedan (solo en la vista nueva), en vez de soltar la A al cerrar: unos 3,5 MB más de memoria gráfica, y a cambio nada espera ni se queda en blanco.
- Los emojis de reserva están en un solo sitio, `core/cosas.ts`; se pinta siempre con `cosa`, `CosaPool` o `flyCoins`.
- **Tienda y puerta de las salas**, puestas por `interior-tienda` (2026-12-26). Clínica (`ClinicScene`), puesta por `interior-clinica` (2026-12-26). **Queda**, con las piezas ya listas: acuario (`AquariumScene`, `TankScene`).
- Mirado en el navegador, sin pasar pruebas de juego: comer, limpiar, curar, malito en su jaula, mapa, tutorial, libro, girar el móvil y error. **Sin ver todavía:** el tablón y el aviso de votar (necesitan servidor), las huellas, el aro, el botón de la clínica y el de bajarse del caballo.
- `cosas3d` no cubre aún la cura y el baño enteros, el conejo con el león, acariciar, los granos ni la moneda de los visitantes: se añaden al pasar las pruebas.

**Estadísticas:** ninguna nueva; no hay nada más que tocar, solo cambia el dibujo.

### Parte 7: tablón

**Ficheros:** `BoardScene.ts`.

- [x] Pestañas en rodaja y sellos ✅ ⭐ dibujados, si «sin leer» no los ha puesto ya. Repetir `board.spec.ts`. Commit `feat(tablon): marco y sellos nuevos`.

### Cierre

- [ ] `textos-caben.spec.ts`: añadir la vista nueva. Se lanza con la tanda final, no aquí.
- [x] Capturas del juego de cada pantalla en `art-work/menus-3d/en-el-juego/` y su lámina, para David.
- [x] «Cómo quedó» en la spec, `game/README.md` › Interfaz, README raíz, casillas de aquí y de la [lista del 3D](2026-12-25-animales-3d-pendientes.md) («Botones de tienda y mapa», «El mapa»).
- [ ] Al juntar con la 2.14.0: `picture()` de `BookScene`, `addCoinCounter` y `PlanScene` chocan. Vale lo de aquí para el dibujo y lo de allí para lo que hace.
