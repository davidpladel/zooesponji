# Carteles de los recintos: plan de implementación

**Estado: publicada el 31-12-2026.** Las comprobaciones que siguen pendientes pasan al [plan de la 2.15.0](2027-01-01-version-2-15.md). Las notas fechadas de abajo recogen el trabajo previo a la publicación.

> **Para quien lo ejecute:** usa superpowers:executing-plans, todo en la propia sesión y sin subagentes (`CLAUDE.md`). Casillas para marcar.

**Estado:** aprobado por David el 2026-12-28, para la 2.14.0. **Programado el 2026-12-29, a falta de que David lo vea.** Cambios sobre lo escrito: `core/signs.ts` se
llama `core/penSigns.ts`; el cartel va en el zoo grande (`make-zoo-map-grande.mjs`), no en el pequeño; todo va en un commit y no en uno por tarea; las pruebas
de juego están en `carteles-libro.spec.ts` y ninguna se ha lanzado. «Cómo quedó», en la spec.
**Spec:** [2026-12-25-carteles-recintos-design.md](../specs/2026-12-25-carteles-recintos-design.md)

**Objetivo:** tocar un cartel redondo o de zona abre sus páginas del libro con el recuento de cada tipo; el acuario gana su cartel.

**Arquitectura:** qué hojas salen (`core/signPages.ts`) y dónde se toca (`core/signs.ts`) son lógica pura con unitarias. La ventana es una
escena nueva, `SignScene` (clave `Sign`), que hereda de `BookScene` el dibujo de las hojas. No se reutiliza la escena `Book` por tres razones
vistas en el código: `BookScene` guarda página y leídas y avisa al grupo `libro`; `analyticsInstall` contaría la pantalla como `libro`; y la
tienda lanza `Book` sin datos, así que Phaser le daría los del último cartel.

## Normas

- Rama `feat/release-2.14.0`. Commits en español, `git add` y `git commit` juntos y `git log -1 --stat` después. Sin líneas de atribución.
- Pruebas: `npm run typecheck` y `npm test` enteras; de juego, solo las que se nombran aquí, con `--workers=1`. Dos intentos por arreglo.
- Cada paso de una prueba de juego se comprueba antes en el navegador. Nada de arte ni capturas en el repo.
- Sin textos nuevos y sin campos nuevos en el guardado.

## Lo que más puede fallar

1. **El libro se mueve o se marca leído por mirar un cartel.** → Prueba que compara `session.book` antes y después (tarea 4).
2. **Un animal pegado al cartel ya no se puede tocar.** → Dos zonas, dibujo y margen, con prueba (tareas 2 y 5).
3. **El cartel del acuario se asigna al recinto más cercano,** porque `readEnclosures` no incluye edificios. → Propiedad `pen` (tarea 1).
4. **Al cerrar salta un anuncio o un aviso.** → `onResume` con `from: 'sign'` vuelve pronto, como `plan` (tarea 5).
5. **Los cinco dibujos no caben en 568×320.** → Prueba en esa pantalla (tarea 4).

---

### Tarea 1: el cartel del acuario y «ningún recinto sin cartel»

**Ficheros:** `game/scripts/make-zoo-map.mjs`, `game/public/assets/maps/zoo.tmj` (generado), `game/src/core/tiledmap.ts` (`PropInfo.penId`),
`game/src/world/Decor.ts`, `game/src/world/Medallion.ts`, crear `game/src/core/signs.ts` y `game/tests/unit/signs.test.ts`.

- [x] Pruebas primero, con el `zoo.tmj` real:
  - `readSigns(map)` da un cartel para **cada** `PEN_IDS`, sin repetir. Hoy falla: falta `acuario`.
  - Los 12 de siempre siguen en su casilla (lista fija en la prueba) y los tres de zona también.
  - Ningún cartel pisa camino, puerta ni otra pieza.
- [x] `core/signs.ts`: `interface SignInfo { kind: 'pen' | 'zone'; id: PenId | ZoneId; x: number; y: number }` y
  `readSigns(map): SignInfo[]`. El recinto sale de `penId` si lo trae; si no, del más cercano (la función se mueve aquí desde `Decor.ts`).
- [x] En el mapa, después del reparto de farolas y de los demás carteles, para no mover nada: `at('sign', 16, 58, { pen: 'acuario' })`
  (opción A; si David elige la B, fila 61). `prop()` tiene que escribir `pen` como ya escribe `zone`.
- [x] `npm run make:zoo-map` y mirar el `git diff` del mapa: solo puede salir un objeto nuevo (y `nextobjectid`).
- [x] `Medallion.ts`: para `delfin`, el dibujo del letrero del edificio (`AquariumBuilding.ts`), no `animalKey`. Sin arte, el emoji.
- [x] Capturas de A y B para David, fuera del repo. **Parar aquí solo si David no ha elegido ya.**
- [ ] Foto del zoo entero al histórico privado (`foto-mapa.mjs`), porque cambia el mapa. Al sacar la versión, con el zoo grande encendido.
- [x] `npm test`, `npm run typecheck`, commit `feat(carteles): el acuario lleva su cartel redondo`.

### Tarea 2: qué hojas salen y dónde se toca

**Ficheros:** crear `game/src/core/signPages.ts` y `game/tests/unit/signPages.test.ts`; ampliar `core/signs.ts` y su prueba.

```ts
export type SignRef = { kind: 'pen'; id: PenId } | { kind: 'zone'; id: ZoneId };
export type SignPage =
  | { kind: 'animal'; page: BookPage }
  | { kind: 'divider'; page: BookPage }
  | { kind: 'count'; penId: PenId; species: AnimalId; animals: { residentId: string; owned: boolean }[] };
export function signPages(ref: SignRef, state: GameState): SignPage[];
export function signName(ref: SignRef): string; // 'recinto/cabra' | 'zona/granja'
```

- [x] Pruebas de `signPages`, viéndolas fallar:
  - Cabras: 5 páginas y recuento. Con 3 compradas, tres `owned` y las cinco páginas siguen saliendo.
  - Establo: caballos y recuento, gallinas y recuento, gallo y recuento, en ese orden.
  - Sabana (jaula): jirafas, cebras y gacelas, cada una con su recuento.
  - Leones: Bills, Sasha y un recuento de 2, los dos `owned` en una partida nueva.
  - Acuario sin comprar: 4 páginas y recuento con 0.
  - Zona `granja`: empieza en `chapter-granja`, solo páginas de ese capítulo, en el orden de `BOOK_PAGES`, y cada recuento justo detrás
    del último animal de su especie. Lo mismo con `polo` y `sabana` (esta, con los elefantes).
  - En todos los recintos y zonas: ninguna página de Luna, cuidadora, portada, índice o contraportada, ni con el zoo completo; y la suma de los
    recuentos es el número de animales.
- [x] Pruebas de `signAt(signs, punto, margen)`: dentro, en el borde del margen, fuera, y entre dos carteles gana el más cercano. Sin
  margen, un punto a 3 px no vale.
- [x] Escribirlo. Las medidas del cartel (24 de ancho; alto, `MEDALLION_HEIGHT`) van en `core/signs.ts` y `Medallion.ts` las importa de ahí.
- [x] `npm test`, `npm run typecheck`, commit `feat(carteles): qué páginas salen en cada cartel`.

### Tarea 3: estadísticas

**Ficheros:** `systems/events.ts`, `systems/analyticsEvents.ts`, `core/eventCatalog.ts`, `systems/analyticsInstall.ts` (`SCREENS.Sign = 'cartel'`),
`tests/unit/analyticsEvents.test.ts`, `tests/unit/eventCatalog.test.ts`, `tools/matomo/resumen.mjs`.

- [x] Pruebas: `sign-opened` → `cartel-abre` con su nombre; `sign-page` → `cartel-pagina` una vez por apertura aunque se vuelva atrás, y otra
  vez al abrir de nuevo; `sign-count` → `cartel-recuento` con los que tiene; `sign-closed` → `cartel-cierra` con los segundos, sin el rato en
  segundo plano (como `libro-fin`); y con todo eso, **ninguna** acción de `libro`.
- [x] Avisos: `'sign-opened': { sign: string }`, `'sign-page': { sign: string; residentId: string }`,
  `'sign-count': { sign: string; species: AnimalId; owned: number }`, `'sign-closed': Record<string, never>`. Solo ids, nunca textos.
- [x] Spec añadida a la lista de `eventCatalog.test.ts`.
- [x] `resumen.mjs`: apartado «Carteles» («Desde la 2.14.0»): aperturas por cartel, recinto frente a zona, recuentos y segundos. Ejecutarlo.
- [x] Si la tarea 3 de los arreglos ya está (`core/openWindows.ts`), añadir ahí la ventana `sign` con su prueba. Si no, apuntarlo en ella.
- [x] `npm test`, `npm run typecheck`, commit `feat(carteles): estadísticas de los carteles`.

### Tarea 4: la ventana

**Ficheros:** `scenes/BookScene.ts`, crear `scenes/SignScene.ts`, `main.ts`, `core/hud.ts` (`OVERLAYS`), `core/updatePolicy.ts` (`BUSY`),
`systems/platform.ts` (atrás), `scenes/SettingsScene.ts` (su lista de ventanas), `systems/testHooks.ts`, `tests/unit/hud.test.ts`, la prueba de
`updatePolicy`, crear `tests/e2e/carteles.spec.ts`, `tests/e2e/textos-caben.spec.ts` (añadir, sin lanzar entera).

- [x] Unitarias: con `Sign` abierta el HUD no se ve y no es momento de avisar de una versión.
- [x] En `BookScene`, separar sin cambiar nada lo que solo es del libro, en métodos `protected`: `openedOnce()` (`markBookOpened`),
  `shown(page)` (`setBookPage`, aviso, ✨ y leídas) y `closed()` (aviso y `resume('Shop')`). Las pruebas del libro
  (`shop.spec.ts`, `polish.spec.ts` y `zoo-grande.spec.ts` con `-g libro`, y `book.test.ts`) tienen que seguir en verde.
- [x] `SignScene extends BookScene`: `init({ sign, page?, resized? })`, hojas de `signPages`, esos tres métodos con los avisos `sign-*`, y
  `resume('World', { from: 'sign' })` al cerrar. `restartOnResize` pasa `{ sign, page, resized: true }` y no repite `sign-opened`.
  Número de página: en ninguno, tampoco en el libro (David, 2026-12-28).
- [x] Hoja del recuento: nombre arriba; fila con los dibujos (`picture()`) a escala entera, silueta si falta; «3 de 5» grande con
  `t('book.count')`. En árabe, la fila se da la vuelta.
- [x] Ganchos: `openSign(kind, id)`, `signPos(kind, id)`, `signPage()` y `signCount()` (dibujos en color y en silueta, y cajas).
- [x] De juego, escritas y sin lanzar (`carteles.spec.ts`): cabras con 1 de 5 (pasar hasta el recuento, contar colores); cerrado (panda, todo en silueta y 0);
  establo (tres recuentos); zona Granja; ✕, Escape y atrás; cambio de tamaño en la hoja 3 (sigue en la 3, un solo `sign-opened`); libro
  igual antes y después, y al abrirlo desde la tienda sale entero; a 568×320 y en árabe, nada se pisa.
- [x] Commit `feat(carteles): la ventana con las páginas y el recuento`.

### Tarea 5: el toque en el mundo

**Ficheros:** `scenes/WorldScene.ts` (`onPointerUp`, `onResume`, `openSign`), `tests/e2e/carteles.spec.ts`.

- [x] `openSign(sign)`, como `openPlan`: no hace nada con `Sign` activa o `busyRiding()`; `cancelFeedTarget()`, `stopWalking()`,
  `trail` como está, `scene.pause()`, `launch('Sign', { sign })`.
- [x] En `onPointerUp`: tras la silla, `signAt` sin margen; tras el tablón y antes de `lockedPenAt`, `signAt` con 4 px. Las dos, solo si no están
  activas `Tutorial` ni `TutorialOffer`.
- [x] En `onResume`, `from: 'sign'` sale pronto en el mismo sitio que `plan`.
- [x] De juego, escritas y sin lanzar: tocar el cartel de las cabras desde lejos abre y la posición no cambia al cerrar; panda cerrado no lanza `locked-tap`;
  acuario; durante el tutorial anda y no abre; montada abre y sigue montada; dos toques, una ventana; un animal junto al cartel se
  sigue pudiendo tocar; al cerrar no hay anuncio con `adsFake('visto')` y el tiempo cumplido.
- [ ] Repetir `mapa.spec.ts` y `caballos.spec.ts`. Commit `feat(carteles): tocar un cartel abre sus animales`.

### Tarea 6: cierre

- [x] Capturas para David (cabras, establo, Granja, acuario; 568×320 y árabe), fuera del repo.
- [x] «Cómo quedó» en la spec, `game/README.md` (carteles y grupo `cartel`), README raíz, casillas de aquí y de la
  [lista de la 2.14.0](2026-12-23-version-2-14.md). `docs(carteles): …`.
- [ ] `textos-caben.spec.ts` queda para la tanda final de la versión.

**Al juntar con la rama del 3D:** no toca `Decor.ts`, `Medallion.ts` ni `BookScene.ts`; sí `WorldScene.ts` (dos sitios pequeños). Avisar de
que los carteles son 13.
