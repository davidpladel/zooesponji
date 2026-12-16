# Siete idiomas nuevos: plan de trabajo

> **Para quien lo ejecute:** se hace en la propia sesión, tarea por tarea, sin subagentes (CLAUDE.md). Los pasos
> llevan casillas (`- [ ]`). **Las pruebas las lanza David:** en cada paso «Lanzar» se le da el comando en
> PowerShell (desde `C:\Projects\games\zooesponji\game`) y lo que tiene que salir, y se espera su resultado.

**Objetivo:** el juego en 18 idiomas (los 11 de ahora más `de`, `nl`, `pl`, `tr`, `id`, `ko` y `zh-TW`), con una
prueba que demuestra que ningún texto se sale en ninguna pantalla.

**Cómo:** primero se construye el medidor de textos y se pasa con los 11 idiomas de hoy, arreglando lo que ya
falle. Después, la letra, el corte de líneas, las traducciones y la lista de Ajustes. Al final, el medidor con los
18 idiomas, las capturas para David, el servidor, la web y la versión.

**Herramientas:** Phaser 3 + TypeScript, Vitest, Playwright, PHPUnit (servidor), `@fontsource/baloo-2`.

**Spec:** [`docs/superpowers/specs/2026-12-09-siete-idiomas-nuevos-design.md`](../specs/2026-12-09-siete-idiomas-nuevos-design.md)

## Reglas para todo el plan

- Rama `feat/release-2.12.0`. Versión 2.12.0, `versionCode` 16.
- Códigos nuevos exactos: `de`, `nl`, `pl`, `tr`, `id`, `ko`, `zh-TW`. `zh` sigue siendo el simplificado.
- Orden de `LANGUAGES`: `'es', 'en', 'fr', 'pt-BR', 'pt-PT', 'it', 'ru', 'ar', 'hi', 'zh', 'ja', 'de', 'nl', 'pl', 'tr', 'id', 'ko', 'zh-TW'`.
- Letra mínima: **16 px**; **12 px** solo en los textos marcados como pequeños a propósito.
- Botones de la lista de idiomas: **44 px** de alto como mínimo.
- Pantallas de la prueba, todas apaisadas (el juego no va en vertical): baja **568×320**, móvil alargado
  **800×360** y tableta **1280×800**.
- Una prueba de juego nueva no se le pasa a David sin haber comprobado antes **cada paso** en el navegador del
  panel (`window.__ZOO__`), y primero en un piloto pequeño (español, pantalla baja).
- Los nombres propios no se traducen (Bills, Sasha, Mary, Luna, Jose…, «Zoo Esponji»). Libro: 20 palabras por
  página como mucho (salvo `book.page.mary.text`). Palabras sencillas para niños de 5 años.
- Nada del servidor real (IP, rutas, base de datos) en el repo. Capturas fuera del repo.
- Pruebas pesadas con `--workers=1`, nunca dos navegadores a la vez.
- `git add` y `git commit` en el mismo comando; después, `git log -1 --stat`. Commits en español con prefijo.

## En qué fijarse al revisar

1. **Móvil en `zh-HK` o `zh-Hant-TW`** → chino tradicional, no simplificado (prueba en la tarea 6).
2. **Guardado de la 2.11.0 con `language: 'zh'`** → sigue en simplificado tras actualizar (prueba en la tarea 6).
3. **Una palabra alemana más ancha que su botón** → el medidor la detecta, y en los textos con varias líneas se
   parte con guion en vez de salirse (tareas 1 y 4).
4. **La 2.11.0 de Play recibe del servidor títulos con `ko` o `zh-TW`** → los ignora y sigue enseñando el resto
   (prueba en la tarea 8).
5. **Polaco o turco sin la letra cargada a tiempo** (móvil lento) → se ve la letra del sistema entera, no letras
   mezcladas a medias; la prueba de la tarea 3 comprueba que la parte `latin-ext` se carga con las otras dos antes
   de pintar.

---

### Tarea 1: Medidor de textos

**Archivos:**
- Crear: `game/src/ui/textBox.ts`, `game/src/ui/textCheck.ts`
- Modificar: `game/src/ui/text.ts` (`fitText` apunta su recuadro), `game/src/systems/testHooks.ts`
- Prueba: `game/tests/unit/textCheck.test.ts`

**Interfaces:**
- Produce:
  - `markBox(text: Phaser.GameObjects.Text, width: number, height?: number, opts?: { small?: boolean; overlay?: boolean }): void`
    (en `textBox.ts`): guarda en `text.setData('box', …)` el ancho y alto disponibles, centrados según el `origin`
    del texto. `fitText` la llama con `maxWidth`.
  - `type TextInfo = { scene: string; text: string; size: number; rect: Rect; box: Rect | null; small: boolean; overlay: boolean }`
    con `type Rect = { x: number; y: number; w: number; h: number }` (en `textCheck.ts`).
  - `findTextProblems(infos: TextInfo[], screen: { w: number; h: number }): TextProblem[]` con
    `type TextProblem = { kind: 'fuera-pantalla' | 'fuera-recuadro' | 'letra-pequena' | 'encima'; text: string; scene: string; detail: string }`.
  - Gancho `textReport(): TextInfo[]`: los `Text` visibles (y con `alpha > 0`) de las escenas activas, contenedores
    anidados incluidos; el `rect` sale de `getBounds()`, y el `size` es el tamaño final por la escala del
    contenedor.

- [x] **Paso 1: Prueba que falla** — `textCheck.test.ts`, un caso por regla, con pantalla `{ w: 568, h: 320 }`:
  - un texto con `rect.x + rect.w = 570` → `kind: 'fuera-pantalla'`; con 569 no (1 px de margen);
  - `rect` 10 px más ancho que su `box` → `'fuera-recuadro'`;
  - `size: 15` → `'letra-pequena'`; `size: 15, small: true` → nada; `size: 11, small: true` → `'letra-pequena'`;
  - dos textos que se cruzan más de 2 px → un `'encima'`; si uno lleva `overlay: true`, nada;
  - una lista con tres fallos distintos → devuelve los tres (no se para en el primero).
- [x] **Paso 2: Lanzar** `npx vitest run tests/unit/textCheck.test.ts` → falla porque no existe `textCheck`.
- [x] **Paso 3:** escribir `textBox.ts`, `textCheck.ts`, la llamada a `markBox` en `fitText` y el gancho `textReport`.
- [x] **Paso 4: Lanzar** `npx vitest run tests/unit/textCheck.test.ts` y `npm run typecheck` → todo en verde.
- [x] **Paso 5: Commit** `feat(textos): medidor de textos que se salen, se montan o quedan pequeños`.

### Tarea 2: Recorrido por todas las pantallas (11 idiomas de hoy)

**Archivos:**
- Crear: `game/tests/e2e/textos-caben.spec.ts`
- Modificar: escenas que muestren textos con varias líneas sin `fitText` (`BookScene`, `CleanScene`,
  `TutorialOfferScene`, `Shopkeeper`, `BoardScene`, `UpdateNoticeScene`…): `markBox` con su ancho y alto
  disponibles, y `small`/`overlay` donde toque. `game/src/systems/testHooks.ts` si falta algún gancho para abrir una
  pantalla. `game/src/data/strings/index.ts` para el modo `?textos-largos`.

**Interfaces:**
- Consume: `textReport()`, `findTextProblems()` de la tarea 1, y los ganchos ya existentes (`openSettings`,
  `openShop`, `openBook`/`bookNext`, `openFeed`, `openClean`, `openClinic`, `openBoard` + `communityStart`,
  `openTutorial`, `updateFake`/`updateCheck`, `reviewFake`, `adsFake`).
- Produce: `?textos-largos` (solo en `import.meta.env.DEV`): `t()` devuelve cada texto repetido tres veces. Sirve
  para comprobar que el medidor encuentra fallos.

*(Rehecha el 2026-12-10: la primera versión se escribió sin probar ningún paso en el juego, pedía vertical y el
gancho medía mal los textos del mapa. Se rehace así.)*

- [x] **Paso 0:** corregir spec y plan: tres medidas apaisadas, sin vertical.
- [x] **Paso 1: Gancho bien hecho** — `textReport` en coordenadas de **pantalla** (cámara de la escena: zoom y
  desplazamiento), sin contar las copias de sombra (mismo texto casi en el mismo sitio), esperando a que paren las
  animaciones (gancho `textReportStable`) y con `small` marcado en los textos pequeños a propósito (aviso legal de
  la portada…). Cada cambio, comprobado en el navegador del panel.
- [x] **Paso 2: Cada pantalla, comprobada a mano** en el navegador (568×320, español): cómo se abre con los ganchos,
  cómo se vuelve al zoo y qué devuelve el medidor. Si falta un gancho, se añade aquí. *(Hecho: hacía falta
  `openCure`; «¿Salir?» se abre con atrás en el zoo; el tablón avisa una sola vez por votación; los emojis y lo que
  queda tapado por un panel no se miden. El tutorial no tiene textos propios: basta con el primer paso de cada
  lección.)*
- [x] **Paso 3: Piloto** — `textos-caben.spec.ts` con las pantallas ya comprobadas, cada una en su `test.step` y
  **independiente**: si no se abre, apunta «no se pudo abrir X» y sigue con la siguiente. Al final
  `expect(problemas).toEqual([])` con todos juntos. Más el test `el medidor encuentra fallos` (`?textos-largos`).
  (David) `npx playwright test tests/e2e/textos-caben.spec.ts --workers=1 -g "es baja|medidor"` → unos minutos.
- [x] **Paso 4: Ampliar** a los 11 idiomas y las tres medidas. (David) la tanda entera → la lista de lo que ya se
  sale hoy.
- [x] **Paso 5:** *(hecho; tanda del 2026-12-14 sin fallos en los 11 idiomas y las 3 medidas. Antes: Ajustes, botones, aviso legal, tienda, limpieza, clínica, tablón y avisos ya
  arreglados y comprobados en el navegador; la lista de idiomas, en la tarea 7)* arreglar cada fallo real (más espacio, partir en líneas, encoger sin pasar del mínimo; en último
  caso, traducción más corta), un commit `fix(…)` por arreglo, y volver a lanzar → todo en verde.
- [x] **Paso 6: Commit** `test(textos): recorrido por todas las pantallas en los 11 idiomas`.

### Tarea 3: Letra de Baloo 2 para el polaco y el turco

**Archivos:**
- Crear: `game/public/fonts/baloo-2-latin-ext-500-normal.woff2`, `game/public/fonts/baloo-2-latin-ext-800-normal.woff2`
  (copiadas de `node_modules/@fontsource/baloo-2/files/`)
- Modificar: `game/src/ui/theme.ts` (`FONT_FILE_EXT`, `FONT_FILE_EXT_REGULAR`, `FONT_RANGE_EXT`), `game/src/ui/font.ts`,
  `game/scripts/check-dist.mjs` si lista las fuentes
- Prueba: `game/tests/e2e/languages.spec.ts` (caso nuevo)

**Interfaces:**
- Produce: `FONT_RANGE_EXT`: el `unicode-range` de `latin-ext` copiado del CSS de fontsource
  (`node_modules/@fontsource/baloo-2/latin-ext-800.css`). `loadUiFont` carga las 4 caras con `Promise.all`.

- [x] **Paso 1: Prueba** — en `languages.spec.ts`: tras cargar la portada,
  `document.fonts.check('800 20px "Baloo 2"', 'łęıİğş')` y `document.fonts.check('500 20px "Baloo 2"', 'łęıİğş')`
  dan `true`. *(Comprobado en el navegador: `fonts.check` da `true` también sin ninguna cara para esas letras, así
  que la prueba mira además que las caras `latin-ext` de 500 y 800 estén cargadas.)*
- [x] **Paso 2: Lanzar** (David) `npx playwright test tests/e2e/languages.spec.ts --workers=1 -g "letra"` → falla.
  *(Visto en el navegador del panel antes del cambio: ninguna cara `latin-ext`.)*
- [x] **Paso 3:** copiar las fuentes y añadir las dos `FontFace` con `unicodeRange: FONT_RANGE_EXT`. *(Las dos de
  `latin` llevan también su `FONT_RANGE`; `make-ui-assets.mjs` copia las cuatro. `check-dist` no lista las letras.)*
- [x] **Paso 4: Lanzar** el mismo comando → pasa *(David, con la tanda de la tarea 6)*. `npm run build` → sin errores.
- [x] **Paso 5: Commit** `feat(letra): Baloo 2 con las letras del polaco y el turco`.

### Tarea 4: Corte de líneas para coreano, chino tradicional y palabras largas

*(Hecha el 2026-12-11, antes de su turno: los nombres de Ajustes la necesitaban. «Der Elefant» da
`['Der', 'Elefant']`, sin espacio final, como el resto de `wrapLines`. Además: las kanas pequeñas del japonés
(ッ, ィ…) no empiezan línea, y el corte descuenta el contorno de la letra.)*

**Archivos:**
- Modificar: `game/src/ui/wrap.ts`
- Prueba: `game/tests/unit/wrap.test.ts`

**Interfaces:**
- Produce: `wrapLines(text, width, measure)` con la misma firma. Cambio: una palabra que sola ya no cabe en `width`
  se parte en trozos que caben, con `-` al final de cada trozo menos el último. Las palabras CJK siguen cortándose
  entre caracteres; el coreano, por espacios.

- [x] **Paso 1: Pruebas** en `wrap.test.ts`, con `measure = (s) => s.length * 10`:
  - `wrapLines('Tierpflegerinnenhaus', 100, m)` → `['Tierpfleg-', 'erinnenha-', 'us']` (cada línea ≤ 100);
  - `wrapLines('Der Elefant', 100, m)` → `['Der ', 'Elefant']` (las palabras que caben no se parten);
  - coreano `wrapLines('사자에게 먹이를 주세요', 60, m)` → corta solo en espacios: `['사자에게 ', '먹이를 ', '주세요']`;
  - chino tradicional `wrapLines('獅子餓了。給牠吃肉吧！', 50, m)` → ninguna línea empieza por `。` ni por `！`;
  - `「` no se queda solo al final de una línea.
- [x] **Paso 2: Lanzar** `npx vitest run tests/unit/wrap.test.ts` → fallan la palabra larga y `「`.
- [x] **Paso 3:** implementar el corte de palabras largas y una regla `NO_END` (`「『（【〔〈《(`) que pega esos signos
  al carácter siguiente.
- [x] **Paso 4: Lanzar** `npx vitest run tests/unit/wrap.test.ts` → todo en verde.
- [x] **Paso 5: Commit** `feat(i18n): corte de líneas para coreano, chino tradicional y palabras alemanas largas`.

### Tarea 5: Traducciones (7 archivos)

**Archivos:**
- Crear: `game/src/data/strings/{de,nl,pl,tr,id,ko,zh-TW}.ts`, cada uno `export const STRINGS_<X>: Record<StringKey, string>`
  (`STRINGS_DE`, `STRINGS_NL`, `STRINGS_PL`, `STRINGS_TR`, `STRINGS_ID`, `STRINGS_KO`, `STRINGS_ZH_TW`), con los
  mismos comentarios de sección que `en.ts`.
- Modificar: `game/tests/unit/strings.test.ts`

**Interfaces:**
- Produce: los 7 objetos, todavía sin conectar a `STRINGS` (eso es la tarea 6). `settings.language` de cada uno:
  `Deutsch`, `Nederlands`, `Polski`, `Türkçe`, `Bahasa Indonesia`, `한국어`, `繁體中文`.

- [x] **Paso 1: Pruebas** en `strings.test.ts` (sobre todos los idiomas de `STRINGS`, así que valen para los 18 en
  cuanto se conecten):
  - cada texto tiene exactamente los mismos `{marcadores}` que el español *(ya existía)*;
  - aviso de largo: `console.warn` con las claves que miden más del doble que en inglés (no falla).
- [x] **Paso 2: Lanzar** `npx vitest run tests/unit/strings.test.ts` → verde con los 11 (ninguna clave actual falla).
- [x] **Paso 3:** traducir los 7 archivos desde `en.ts` y `es.ts`, uno detrás de otro, con las reglas de arriba.
  Turco y polaco: textos con `{n}` que valgan con cualquier número. Chino tradicional: caracteres tradicionales y
  vocabulario de Taiwán (no una conversión letra a letra del simplificado). Cada archivo se comprueba con
  `npm run typecheck` (si falta o sobra una clave, no compila). *(Antes de conectarlos, cada uno pasó además una
  prueba temporal con las mismas reglas de `strings.test.ts`: marcadores, 20 palabras, nombres propios, «Zoo
  Esponji». Decisiones: Luna se queda «Luna» en alemán, polaco y turco —en alemán «Mond» es masculino; en turco «Ay»
  se confunde con «¡ay!»—; es «Maan» en neerlandés, «Bulan» en indonesio, «달이» en coreano y «月亮» en chino
  tradicional. Polaco: «Monety: {n}», «Zostało dni: {n}». Turco: el nombre no cambia con el número («{n} altın») y
  los sufijos van tras apóstrofo (Mary'nin). Coreano: la partícula según cómo suena el nombre (Tolón은, Bills는).
  Ninguna clave mide más del doble que en inglés.)*
- [x] **Paso 4: Commit** un commit por idioma: `feat(i18n): textos en alemán` y así con los demás.

### Tarea 6: Conectar los 18 idiomas y detectarlos en el móvil

**Archivos:**
- Modificar: `game/src/systems/language.ts`, `game/src/data/strings/index.ts`
- Prueba: `game/tests/unit/language.test.ts`, `game/tests/unit/save.test.ts`, `game/tests/unit/strings.test.ts`
  (`update.title` «en los 11 idiomas» pasa a los 18), `game/tests/e2e/languages.spec.ts`

**Interfaces:**
- Consume: los 7 `STRINGS_*` de la tarea 5.
- Produce: `LANGUAGES` con 18 (orden de arriba), `LANGUAGE_CHIP` con `DE NL PL TR ID KO TW`, y `detectLanguage`
  con estas reglas nuevas: `zh` con región `tw`/`hk`/`mo` o con escritura `hant` → `'zh-TW'`; `in` → `'id'`.

- [x] **Paso 1: Pruebas**
  - `language.test.ts`: `detectLanguage` con `['zh-TW']`, `['zh-HK']`, `['zh-MO']`, `['zh-Hant']`, `['zh-Hant-TW']`
    → `'zh-TW'`; `['zh-CN']`, `['zh']`, `['zh-SG']`, `['zh-Hans-CN']` → `'zh'`; `['in-ID']`, `['id']` → `'id'`;
    `['de-AT']`, `['de-CH']` → `'de'`; `['nl-BE']` → `'nl'`; `['ko-KR']` → `'ko'`; `['sv-SE']` → `'en'`.
    `nextLanguage('zh-TW')` → `'es'`. *(Además `zh-Hans-HK` → `'zh'`: manda la escritura sobre la región.)*
  - `save.test.ts`: `language: 'ko'` y `'zh-TW'` se leen tal cual; `'zh'` sigue siendo `'zh'`; `'xx'` se ignora.
  - `languages.spec.ts`: en la tabla de móviles, quitar `['de-DE', 'en', 'Play']` y añadir los 7 con su `play.label`
    (`de-DE`, `nl-NL`, `pl-PL`, `tr-TR`, `id-ID`, `ko-KR`, `zh-TW`) y `['zh-HK', 'zh-TW', …]`, `['sv-SE', 'en', 'Play']`.
- [x] **Paso 2: Lanzar** `npx vitest run tests/unit/language.test.ts tests/unit/save.test.ts` → fallan los nuevos (22).
- [x] **Paso 3:** cambiar `language.ts` y conectar los 7 en `STRINGS`. *(Al conectarlos, `strings.test.ts` pilló la
  página de Mary en neerlandés con 21 palabras: acortada.)*
- [x] **Paso 4: Lanzar** `npm test` y `npm run typecheck` → verde (salvo `legal.test.ts`, que ya fallaba). Comprobado
  en el navegador del panel (568×320): la lista enseña los 18 en 4 columnas, todos con su sitio, y elegir «Polski»
  cambia el idioma con las letras polacas en Baloo 2. (David) `npx playwright test tests/e2e/languages.spec.ts --workers=1` → verde (2026-12-15).
- [x] **Paso 5: Commit** `feat(i18n): el juego en 18 idiomas, con chino tradicional para Taiwán y Hong Kong`.

### Tarea 7: Lista de 18 idiomas en Ajustes

**Archivos:**
- Modificar: `game/src/scenes/SettingsScene.ts` (`openPicker`)
- Prueba: `game/tests/e2e/languages.spec.ts`

**Interfaces:**
- Produce: `pickerLayout(width: number, height: number, count: number): { cols: number; rows: number; btnW: number; btnH: number; scroll: boolean }`
  exportada de un archivo propio, `game/src/ui/pickerLayout.ts`, para probarla sin navegador. Escoge el menor
  número de columnas (de 3 a 6) con el que `btnH ≥ 44` y el nombre más largo cabe sin bajar de 16 px; si con 6 no
  cabe, `scroll: true` con 3 columnas.

- [x] **Paso 1: Pruebas**
  - `tests/unit/pickerLayout.test.ts`: `pickerLayout(568, 320, 18)` → `btnH >= 44` y `cols * rows >= 18`;
    `pickerLayout(800, 360, 18)` → `scroll === false`; `pickerLayout(1280, 720, 18)` → `btnH <= 64`.
  - `languages.spec.ts`, con pantalla 568×320: se abre la lista y se toca **cada uno** de los 18 con
    `settingsLanguageOptionPos`; tras cada toque, `language()` es ese idioma (con `scroll`, el gancho devuelve la
    posición tras desplazar).
- [x] **Paso 2: Lanzar** `npx vitest run tests/unit/pickerLayout.test.ts` → falla.
- [x] **Paso 3:** escribir `pickerLayout` y usarla en `openPicker`. El desplazamiento solo si `scroll` es `true`.
- [x] **Paso 4: Lanzar** la unitaria → verde. (David) `npx playwright test tests/e2e/languages.spec.ts --workers=1` → verde (2026-12-14). Tanda `textos-caben.spec.ts` del mismo día: los 11 idiomas en las 3 medidas, sin fallos.
- [x] **Paso 5: Commit** `feat(ajustes): la lista de idiomas cabe con 18, también en pantallas bajas`.
- **Cómo quedó (2026-12-14, adelantada):** `pickerLayout` en `game/src/ui/pickerLayout.ts`: panel del 92 % del
  ancho (780 px como mucho) y 90 % del alto, botones de 44 a 64 px de alto y 108 px de ancho como mínimo
  («Nederlands», la palabra más ancha, mide 84 px a 16 px; el botón deja al texto el 84 %). Con 18 idiomas:
  568×320 → 4 columnas × 5 filas, sin desplazar; 800×360 → 4 columnas; 1280×720 → 3 columnas. Los botones usan
  `addPillButton` (16 px como mínimo; «Português (Portugal)» va en dos líneas), con el árabe de derecha a izquierda
  solo en su botón. El desplazamiento queda de reserva para pantallas más bajas que las del juego: en Phaser 4 no
  hay máscara sencilla en WebGL, así que el botón que no se ve entero se esconde; arrastrar no elige idioma.
  Comprobado a mano en 568×320 con 18 botones (nombres repetidos para simularlos) en español, portugués de
  Portugal, japonés y árabe: el medidor no da fallos; y el desplazamiento en 480×220.

### Tarea 8: Tablón (servidor y juego)

**Archivos:**
- Modificar: `server/app/src/Contenido.php` (`OTROS_IDIOMAS`)
- Prueba: `server/tests/ContenidoTest.php`, `game/tests/unit/community.test.ts`

**Interfaces:**
- Produce: `OTROS_IDIOMAS = ['fr', 'pt-BR', 'pt-PT', 'it', 'ru', 'ar', 'hi', 'zh', 'ja', 'de', 'nl', 'pl', 'tr', 'id', 'ko', 'zh-TW']`.

- [x] **Paso 1: Pruebas** *(el desconocido es `sv`; el caso de la 2.11.0 lo cubre `sv`: es el mismo camino, solo mira los idiomas que conoce)*
  - `testGuardaLosOtrosIdiomasYDescartaLosDesconocidos`: `'de' => 'Delfine'` pasa a **guardarse**
    (`assertSame('Delfine', $titulo['de'])`), y el desconocido pasa a ser `'sv' => 'Delfiner'`
    (`assertArrayNotHasKey('sv', …)`). Uno más con `'zh-TW' => '海豚'` y `'ko' => '돌고래'`.
  - `community.test.ts`: un título con `ko` y `sv` → se lee `ko` y se descarta `sv`; con la lista de la 2.11.0
    (los 11 idiomas), un título con `ko` se sigue leyendo sin error (no se pierde la votación).
- [x] **Paso 2: Lanzar** (David, desde `C:\Projects\games\zooesponji\server`) `C:\xampp\php\php.exe herramientas\phpunit.phar` *(el plan decía `vendor/bin/phpunit`, que no existe; el paso 3 se hizo sin esperar al rojo)*
  → falla el de `de`.
- [x] **Paso 3:** cambiar `OTROS_IDIOMAS`.
- [x] **Paso 4: Lanzar** PHPUnit entero y `npx vitest run tests/unit/community.test.ts` → verde.
- [x] **Paso 5: Commit** `feat(comunidad): el servidor acepta títulos en los 7 idiomas nuevos`. La subida al servidor
  real se hace al sacar la versión (tarea 11), siguiendo las notas privadas y **con permiso de David**.

### Tarea 9: Medidor con los 18 idiomas y capturas para David

**Archivos:**
- Crear: `game/scripts/capturas-idiomas.mjs`; script `"capturas-idiomas"` en `game/package.json`
- Modificar: lo que haga falta para que todo quepa (escenas o traducciones)

**Interfaces:**
- Consume: `textos-caben.spec.ts` (tarea 2), que ya recorre `LANGUAGES` y por tanto los 18.
- Produce: `npm run capturas-idiomas -- --salida <carpeta>`: con el servidor de desarrollo en marcha, abre las
  mismas pantallas del recorrido en los 7 idiomas nuevos y en las dos medidas, y guarda
  `<carpeta>/<idioma>/<medida>-<nn>-<pantalla>.png`. Sin `--salida`, usa
  `C:\Users\david\Documents\zooesponji-capturas\idiomas-2.12.0` (fuera del repo).

- [x] **Paso 1: Lanzar** (David) `npx playwright test tests/e2e/textos-caben.spec.ts --workers=1` → sale la lista
  de lo que no cabe en los idiomas nuevos. *(2026-12-15: lanzado con los 7 nuevos (`-g`); los 21 casos —7 idiomas ×
  baja, alargada y tableta— dicen «sin fallos».)*
- [x] **Paso 2:** arreglar cada fallo (más espacio, partir en líneas o una traducción más corta), con un commit
  `fix(i18n): …` por arreglo. *(No hubo fallos que arreglar.)*
- [x] **Paso 3: Lanzar** el mismo comando → todo en verde, en los 18 idiomas. *(En dos tandas: los 11 de antes, sin
  fallos el 2026-12-14; los 7 nuevos, sin fallos el 2026-12-15. La lista de Ajustes con los 18 se midió en las
  tandas de los 7 nuevos, y es la misma en cualquier idioma.)*
- [ ] **Paso 4:** *(script escrito: reutiliza `textos-caben.spec.ts` con `ZOO_CAPTURAS`, sin recorrido propio; por defecto baja y alargada)* escribir el script de capturas. (David) `npm run capturas-idiomas` → una carpeta por idioma con
  unas 40 imágenes.
- [ ] **Paso 5:** **David revisa las capturas.** Lo que vea mal: primero una prueba que lo reproduzca, después el
  arreglo.
- [x] **Paso 6: Commit** `feat(herramientas): capturas de todas las pantallas en los idiomas nuevos`.

### Tarea 10: Estadísticas y documentación

**Archivos:**
- Modificar: `game/tests/unit/eventCatalog.test.ts` (añadir `2026-12-09-siete-idiomas-nuevos-design.md` a la lista
  de specs), `README.md` (raíz), `game/README.md` (idiomas, `textReport`, `markBox`, `?textos-largos`,
  `textos-caben.spec.ts`, `capturas-idiomas`), la spec («Cómo quedó») y las casillas de este plan.
- `tools/matomo/resumen.mjs`: hoy no nombra los idiomas, así que **no cambia**. Se dice en «Cómo quedó».

- [x] **Paso 1: Lanzar** `npx vitest run tests/unit/eventCatalog.test.ts` → verde.
- [x] **Paso 2: Commit** `docs: siete idiomas nuevos al día en README, spec y plan`.

### Tarea 11: Web, ficha y versión 2.12.0

**Archivos:**
- Modificar: `web/paginas/prensa.html` y las páginas de la web que digan «11 idiomas» (buscar con `grep -rn "11 idiomas\|11 languages" web`), los sitios
  de la tabla `game/README.md` › Versión (2.12.0, `versionCode` 16), notas de versión.

- [x] **Paso 1:** *(2026-12-16: portada con «21 idiomas y variantes» y kit de prensa `20261216` con PDF en los 18 idiomas, publicados; la línea de idiomas de los PDF dice «18 en el juego; 21 idiomas y variantes en Google Play» sin la lista, que no cabía)* web y prensa: «18 idiomas» con la lista; la línea de la ficha dice solo las variantes (inglés de
  Reino Unido y de la India, español de Latinoamérica). Commit `feat(web): el juego en 18 idiomas`.
- [x] **Paso 2:** *(sí: la del 9-dic ya está en `game/public` en esta rama y va sola en la 16)* comprobar si la privacidad nueva tiene que ir en esta versión (memoria «web al día»: «privacidad
  nueva en la vc 16») y decírselo a David.
- [x] **Paso 3:** subir la versión a 2.12.0 / 16 en todos los sitios de la tabla. Commit `chore(release): 2.12.0 con versionCode 16`.
- [x] **Paso 4:** *(aprobadas por David el 2026-12-15; `game/store/notas-version-2.12.0.txt`)* notas de versión en español → **David las revisa** → se traducen a los 13 idiomas de las notas.
- [x] **Paso 5:** *(2026-12-15: AAB 2.12.0 / 16 compilado, comprobado y subido a producción con permiso de David; publicado por Google el 2026-12-16. Ese día, ficha con «21 idiomas y variantes» en las 21 versiones enviada a revisión (ya no se podía mandar junto con la versión) y web publicada; falta el servidor del tablón)* con permiso de David: descripción de la ficha («11 idiomas» → «18») en los 21 idiomas por la API
  (`play-ficha.mjs`, privado), subida del servidor del tablón, pasos de la web (`web/README.md`) y AAB (se abre y se
  comprueban fecha, versión, identificadores y privacidad antes de dárselo).
