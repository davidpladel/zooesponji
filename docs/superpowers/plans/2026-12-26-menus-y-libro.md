# Menús, mapa y libro: plan por partes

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

- [ ] Ajustes: rodajas; apagado, gris y tachado. Lista de idiomas, con tablillas; su reparto (`pickerLayout`) no cambia.
- [ ] Aprender y lecciones: retrato de la cabra, del cerdo embarrado (hoja `barro`) y de la cabra malita (hoja `cuidado`); la mano del juego y ▶ y ✕ sin letras. Sin dibujos, lo de hoy.
- [ ] Salir: ▶ grande y puerta. Los demás ya tienen el marco: mirar que nada se salga.
- [ ] De juego: apagar la música la deja tachada y apagada; ▶ y ✕ hacen lo de siempre; ajustes a 568×320 en alemán y árabe. Repetir `lecciones.spec.ts` y `languages.spec.ts`.
- [ ] Commit `feat(menus): ajustes y avisos que se entienden sin leer`.

### Parte 6: comer, limpiar y curar (**Blender**)

**Piezas:** 13 comidas (calcetín, carne, conejo, gallina, huevo, lechuga, maíz, manzana, pan, pescado, piedra, plátano y zanahoria) · 5 de limpiar (cacahuete, cepillo, jabón, ducha
y toalla) · 4 de curar (pastilla, tirita, jarabe y termómetro) · la mano que señala · la silla de montar. Y la cuidadora en grande, saludando, para la portada y su página del libro: la del parque mide
146 px y, ampliada, se ve borrosa.

- [ ] Una lámina con todas antes de sacar nada, al lado de un animal. El conejo y la gallina son comida del león y la pantera: que parezcan **de juguete**, no los animales del zoo.
- [ ] Hoja `cosas` (128 px por pieza, unos 3 MB), script y `.blend` en el privado. Entrada en el manifiesto, opcional pieza a pieza.
- [ ] `FeedScene`, `CleanScene` y `CureScene`: la pieza nueva si está; fondo de su jaula con `groundTexture`; la frase, en la tablilla.
- [ ] De juego: dar zanahoria a la cabra y piedra al león; un baño entero; una cura. Repetir `cuidados.spec.ts` y `cruz-enfermo.spec.ts`.
- [ ] Commit `feat(cuidados): comidas, jabón y medicinas en 3D`.

### Parte 7: tablón

**Ficheros:** `BoardScene.ts`.

- [ ] Pestañas en rodaja y sellos ✅ ⭐ dibujados, si «sin leer» no los ha puesto ya. Repetir `board.spec.ts`. Commit `feat(tablon): marco y sellos nuevos`.

### Cierre

- [ ] `textos-caben.spec.ts`: añadir la vista nueva. Se lanza con la tanda final, no aquí.
- [ ] Capturas del juego de cada pantalla en `art-work/menus-3d/en-el-juego/` y su lámina, para David.
- [ ] «Cómo quedó» en la spec, `game/README.md` › Interfaz, README raíz, casillas de aquí y de la [lista del 3D](2026-12-25-animales-3d-pendientes.md) («Botones de tienda y mapa», «El mapa»).
- [ ] Al juntar con la 2.14.0: `picture()` de `BookScene`, `addCoinCounter` y `PlanScene` chocan. Vale lo de aquí para el dibujo y lo de allí para lo que hace.
