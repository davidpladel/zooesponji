# Siete idiomas nuevos: alemán, neerlandés, polaco, turco, indonesio, coreano y chino tradicional

Fecha: 2026-12-09 · Estado: aprobado por David (2026-12-09); plan en `docs/superpowers/plans/2026-12-09-siete-idiomas-nuevos.md` · Rama: `feat/release-2.12.0` (sale de
`feat/release-2.11.0`) · Versión: **2.12.0**, `versionCode` **16**

## Por qué

La ficha de Google Play está en 21 idiomas, pero el juego solo en 11. Quien llega por la ficha en alemán, neerlandés,
polaco, turco, indonesio, coreano o chino tradicional se encuentra el juego en inglés. Con esto el juego pasa a **18
idiomas** y cubre todos los de la ficha. Los tres que quedan (en-GB, en-IN y es-419) son variantes que el juego ya
resuelve con el inglés y el español.

## Objetivos

- Los 7 idiomas completos: todas las claves de `game/src/data/strings/`, libro incluido.
- El móvil elige el idioma solo, como ya pasa con los otros 11. En Ajustes se pueden elegir los 18.
- **Ningún texto se sale, se corta ni se vuelve ilegible** en ninguna pantalla apaisada (de
  la más baja a la tableta), en ninguno de los 18 idiomas. Lo comprueba una prueba de forma automática y David lo valida con
  capturas.
- El tablón de la comunidad enseña los títulos en los idiomas nuevos.
- Web, prensa y documentación dicen «18 idiomas».

## Lo que no se hace

- Ningún cambio en cómo se juega. Los dibujos y la ficha de Play no cambian: las fichas de ar, id y tr siguen sin
  cerdos, y el juego tampoco cambia en esos países, igual que ahora.
- Las variantes en-GB, en-IN y es-419 no se traducen aparte.
- La página de privacidad del juego sigue en español e inglés, como ahora.

## Lo que sería un fracaso aunque funcione

- Un botón o una página del libro con el texto cortado o fuera de su recuadro, sobre todo en alemán.
- Letras polacas o turcas con otra fuente, mezcladas con Baloo 2.
- Un móvil en chino de Taiwán o de Hong Kong que salga en chino simplificado.
- Una partida guardada que deje de abrirse, o la versión de Play (2.11.0) rota por el cambio del servidor.
- Textos difíciles para un niño de 5 años: se escribe con palabras sencillas, como en los otros idiomas.

## Cómo es hoy

- `systems/language.ts`: lista `LANGUAGES` (orden de Ajustes), `LANGUAGE_CHIP`, `detectLanguage` (mira el idioma
  del móvil sin la región, salvo para el portugués; si no lo tenemos, inglés), `isRtl`.
- `data/strings/<idioma>.ts`, uno por idioma, de unas 300 claves, con el tipo `Record<StringKey, string>`: si falta
  una clave, no compila. Se juntan en `strings/index.ts`.
- La letra es **Baloo 2**, pero solo su parte `latin` (`public/fonts/baloo-2-latin-{500,800}-normal.woff2`, cargada en
  `ui/font.ts`). El ruso, el árabe, el hindi, el chino y el japonés usan la letra del móvil.
- `ui/wrap.ts` corta las líneas por espacios y, en chino y japonés, entre caracteres. Nunca parte una palabra.
- `ui/text.ts` › `fitText` encoge el texto hasta que cabe, con un **mínimo de 9 px**: hoy un texto demasiado largo no
  se sale, pero puede quedar diminuto sin que nadie se entere. El tablón y el libro usan `wordWrap` con `ui/wrap.ts`.
- La lista de idiomas de Ajustes (`SettingsScene.openPicker`) es una rejilla de 3 columnas. Con 18 idiomas serían
  6 filas, y en una pantalla de 320 px de alto los botones quedarían de unos 36 px.
- Tablón: el servidor (`server/app/src/Contenido.php`, `OTROS_IDIOMAS`) solo acepta títulos en los 9 idiomas que no
  son es/en. El juego (`core/community.ts` › `readLocalized`) solo lee los idiomas de `LANGUAGES` y, si falta uno,
  pone el inglés.
- Estadísticas: cada visita lleva el idioma y cambiarlo en Ajustes manda `ajustes/idioma/<código>`.

## Enfoques que se valoraron (para que nada se salga)

| Enfoque | Qué da | Qué cuesta |
|---|---|---|
| **A. Prueba que recorre las pantallas y mide los textos** + capturas para David | Lo comprueba en cada cambio y en los 18 idiomas, no solo en los nuevos. Es lo que ya funcionó con el tablón (`board.spec.ts`) | Una prueba e2e larga y unos ganchos de prueba nuevos |
| B. Solo capturas para que las mire David | Barato | 7 idiomas × ~20 pantallas a ojo: es fácil que se escape algo, y no protege de cambios futuros |
| C. Límite de largo por clave, comparado con el español | Avisa muy rápido (unitaria) | No ve la pantalla de verdad: un texto corto en una letra ancha también se sale |

**Elegido por David: A**, con las capturas para su revisión. De C se toma solo un aviso suave (ver 6.3).

## Diseño

### 1. Idiomas y detección (`systems/language.ts`)

- Códigos nuevos: `de`, `nl`, `pl`, `tr`, `id`, `ko`, `zh-TW`. El chino que ya hay (`zh`) sigue siendo el
  simplificado, para que los guardados que ya dicen `zh` no cambien.
- Orden en `LANGUAGES` (el de la lista de Ajustes): los 11 de ahora en su orden y detrás los 7 nuevos:
  `…, 'zh', 'ja', 'de', 'nl', 'pl', 'tr', 'id', 'ko', 'zh-TW'`. *(Decisión mía: así nadie encuentra su idioma
  cambiado de sitio. Si David prefiere ordenarlos de otra forma, es solo cambiar el orden de esta lista.)*
- `LANGUAGE_CHIP`: `DE`, `NL`, `PL`, `TR`, `ID`, `KO`, `TW`.
- `detectLanguage`:
  - `zh` con región `tw`, `hk` o `mo`, o con escritura `hant` (`zh-Hant`, `zh-Hant-TW`…), da `zh-TW`. Cualquier
    otro chino (`zh`, `zh-CN`, `zh-SG`, `zh-Hans…`) sigue dando `zh`.
  - `in` (el código antiguo del indonesio que algunos Android todavía dan) da `id`.
  - El resto, por el idioma sin la región, como ahora.
- `isRtl` no cambia: ninguno de los nuevos se escribe de derecha a izquierda.

### 2. Guardado

`Settings.language` ya es opcional y `isLanguage` acepta lo que esté en `LANGUAGES`. No sube `SAVE_VERSION`.
`save.test.ts`: un guardado con `language: 'ko'` y otro con `'zh-TW'` se leen bien, y uno viejo con `'zh'` sigue
dando `zh`.

### 3. Letra

- Se añade la parte **`latin-ext`** de Baloo 2 (500 y 800), que ya está en `@fontsource/baloo-2`, a `public/fonts/`.
  Se carga en `ui/font.ts` como dos `FontFace` más con el mismo nombre y su `unicodeRange`
  (`U+0100-02AF, U+1E00-1EFF, …`, el que trae fontsource), así que el navegador solo la usa para esas letras.
  Cubre el polaco (ą ć ę ł ń ś ź ż) y el turco (ı İ ğ ş). El alemán, el neerlandés y el indonesio ya caben en la
  parte `latin`.
- La licencia de Baloo 2 (OFL, `Baloo2-LICENSE.txt`) es la misma y permite redistribuirla: puede ir en el repo
  público.
- El coreano y el chino tradicional usan la letra del móvil, como el chino y el japonés.
- Una prueba comprueba que, con el juego en polaco y en turco, `document.fonts.check('800 20px "Baloo 2"', 'łığş')`
  da verdadero.

### 4. Corte de líneas (`ui/wrap.ts`)

- El chino tradicional ya está en el rango `一-鿿`, pero hay que añadir su puntuación propia (「」『』 y ，。！？
  de ancho completo, que ya están) y comprobarla en `wrap.test.ts`.
- El coreano separa las palabras con espacios: se corta por espacios. Se añade a `NO_START` lo que haga falta y una
  prueba con una frase coreana.
- El alemán: una palabra más ancha que la línea se queda entera y se sale. Para el libro y los bocadillos,
  `wrapLines` **parte una palabra que no cabe ella sola en la línea** (con un guion al final). Es el último recurso:
  antes se intenta encoger el texto. Si no queda bien, se cambia la traducción por una palabra más corta.

### 5. Lista de idiomas en Ajustes

- La rejilla calcula las columnas según el espacio: de 3 a 6 columnas según el ancho de la pantalla. Las
  filas no bajan de **44 px** de alto (para el dedo de un niño). Si no caben las 18 opciones, la lista se puede
  desplazar con el dedo.
  *(Decisión mía: probar primero la rejilla flexible, que es lo más sencillo. El desplazamiento solo se añade si la
  prueba demuestra que no cabe en 568×320.)*
- Cada idioma se escribe en su propio idioma, como ahora (`settings.language` de cada archivo: «Deutsch»,
  «Nederlands», «Polski», «Türkçe», «Bahasa Indonesia», «한국어», «繁體中文»).

### 6. Que nada se salga (la prueba de la opción A)

#### 6.1 Lo que se mide

Un gancho de prueba nuevo, `window.__ZOO__.textReport()`, recorre los textos visibles de las escenas activas y
devuelve, de cada uno: escena, clave o texto, tamaño de letra final, recuadro en pantalla y, si lo tiene, el
recuadro de su contenedor (botón, tarjeta, página). Un texto **falla** si:

1. se sale de la pantalla (con 1 px de margen);
2. se sale del recuadro del botón, la tarjeta o la página que lo contiene;
3. su letra queda por debajo de **16 px**, o de **12 px** en los textos que ya son pequeños a propósito (contadores,
   versión…), que se marcan en el código;
4. se monta encima de otro texto de la misma pantalla (salvo los que van superpuestos a propósito, como la sombra de
   un título, que se marcan en el código).

Para saber el «recuadro que lo contiene», `fitText` y los textos con varias líneas (`markBox`) apuntan en el propio texto el ancho y el alto que
se les dio (`setData('fit', …)`). Así la prueba no tiene que adivinarlo.

#### 6.2 Por dónde pasa

*(Corrección del 2026-12-10: la primera versión pedía también vertical 360×740, pero el juego solo va en apaisado
(Android lo fija con `sensorLandscape` y en el navegador, en vertical, solo sale la pantalla de girar el móvil). Se
cambia por tres medidas apaisadas.)*

`tests/e2e/textos-caben.spec.ts`: para cada idioma de los 18 y en tres pantallas apaisadas (baja 568×320, móvil
alargado 800×360 y tableta 1280×800), abre una tras otra con los ganchos que ya existen: portada, mundo con el HUD, Ajustes (y la lista de
idiomas), tienda (con y sin monedas), libro (todas las páginas), comida, limpieza, cura, clínica, tablón (votar,
resultado y cerrada, con los títulos más largos de cada idioma), aviso de votación, oferta de anuncio, tutorial (cada
paso), oferta de tutorial, salir, aviso de actualización (los tres niveles) y la tarjeta de valoración. En cada una
llama a `textReport()` y apunta los fallos. Al final enseña **todos** los fallos juntos, no solo el primero.

Es una prueba larga (18 idiomas × 3 pantallas). Se lanza con `--workers=1` y se puede filtrar por idioma
(`--grep "de "`). Además se dejan unos textos de prueba de largo exagerado (`?textos-largos`) para comprobar que la
prueba de verdad encuentra fallos.

#### 6.3 Aviso de largo (unitaria)

`strings.test.ts` avisa, sin fallar, de las claves que en un idioma son más del doble de largas que en inglés. Sirve
para saber qué textos mirar primero en las capturas; no sustituye a la prueba de pantalla.

#### 6.4 Capturas para David

`npm run capturas-idiomas` (script nuevo) hace las mismas pantallas en los 7 idiomas nuevos y las guarda **fuera del
repo**, en una carpeta por idioma. David las revisa; sin su visto bueno no se cierra.

### 7. Traducciones

- Se traducen desde el inglés y el español, con las mismas reglas de los otros idiomas: los nombres propios no se
  traducen (Bills, Sasha, Mary, Luna, Jose…, «Zoo Esponji»); las especies, zonas y comidas, sí. Frases cortas y
  palabras que entienda un niño de 5 años. El libro, con 20 palabras por página como mucho.
- Los textos con `{marcadores}` los conservan todos (lo comprueba una prueba unitaria nueva).
- Turco y polaco: los marcadores que llevan un número (`{n} monedas`) se escriben para que valgan con cualquier
  número, sin depender del plural.
- El tablón: los títulos de las votaciones del servidor también se traducen a los 7 (ver 8).
- No hay hablantes nativos en el equipo. Las traducciones las hace Claude con cuidado y David decide si alguna se la
  enseña a alguien que hable el idioma. *(Lo apunto como riesgo, no como paso.)*

### 8. Servidor del tablón

- `Contenido::OTROS_IDIOMAS` pasa a tener también `de`, `nl`, `pl`, `tr`, `id`, `ko` y `zh-TW`, con su prueba en
  PHPUnit.
- Funciona con la 2.11.0, que ya está en Play: esa versión ignora los idiomas que no conoce (`readLocalized` solo lee
  `LANGUAGES`). Una prueba unitaria del juego lo confirma con un título que trae claves de más.
- La votación de diciembre (abierta hasta el 20) no se toca: en los idiomas nuevos sus títulos salen en inglés. Las
  votaciones que se creen después ya llevan los 7. *(Decisión mía: no se cambia nada vivo en el servidor por una
  votación que se cierra antes de que salga la versión.)* Subir el cambio al servidor real se hace siguiendo las
  notas privadas del servidor y **solo con el permiso de David**. Los datos del servidor no van al repo.

### 9. Estadísticas (Matomo)

No hay nada nuevo que el niño pueda tocar: son los mismos botones con otro idioma. **No hacen falta eventos nuevos.**

| Evento | Cambia |
|---|---|
| `ajustes/idioma/<código>` | Valores nuevos: `de`, `nl`, `pl`, `tr`, `id`, `ko`, `zh-TW` |
| Idioma de la visita | Los mismos 7 valores |

`tools/matomo/resumen.mjs`: si agrupa o nombra los idiomas, se añaden los 7. Esta spec se añade a la lista de
`eventCatalog.test.ts` con la tabla de arriba.

### 10. Web, prensa y documentos

- Web y kit de prensa: «18 idiomas» y la lista nueva. La línea de la ficha («21 idiomas, también…») pasa a decir solo
  las variantes (inglés de Reino Unido y de la India, español de Latinoamérica). La web no se actualiza sola: pasos
  en `web/README.md`.
- Ficha de Play: donde la descripción diga «11 idiomas», se cambia en los 21 (se sube por la API, `play-ficha.mjs`,
  privado, con permiso de David).
- README raíz (estado, versión, hoja de ruta), `game/README.md` (idiomas, nuevo `textReport`, nueva prueba y
  script), y el apartado «Cómo quedó» de esta spec.

### 11. Versión

2.12.0 con `versionCode` 16, en los sitios de la tabla de `game/README.md` › Versión. Las notas de versión las revisa
David en español antes de traducirlas. *(La nota de memoria dice que la privacidad nueva de la web va también en la
vc 16: se comprueba al preparar la versión.)*

## Pruebas (quién las lanza)

David lanza todas las pruebas locales; Claude le da los comandos y el resultado esperado. Las pesadas, de una en una
(`--workers=1`).

- Unitarias: detección (zh-TW, zh-HK, zh-Hant, zh-CN, `in`, `de-AT`, `ko-KR`…), guardado, marcadores, corte de líneas
  (coreano, chino tradicional, palabra alemana larga), lector del tablón con claves de más, aviso de largo.
- PHPUnit: el servidor acepta y devuelve los 7 idiomas nuevos; un título sin ellos sigue valiendo.
- e2e: `languages.spec.ts` (los 7 móviles nuevos y `de-DE` deja de dar inglés; un idioma que seguimos sin tener, por
  ejemplo `sv-SE`, da inglés), lista de Ajustes en 568×320 (todas las opciones se pueden tocar y miden 44 px como
  mínimo), letra latin-ext cargada, y `textos-caben.spec.ts` en los 18 idiomas.
- Cada fallo que salga (en la prueba o jugando) lleva primero una prueba que lo reproduzca.

## Lo que se deja a quien lo construya

- Cómo recorre `textReport()` los textos dentro de contenedores anidados y cómo marca los «pequeños a propósito».
- Qué pantallas se abren directamente con un gancho y cuáles hay que alcanzar jugando.
- El orden de trabajo: primero la prueba (que fallará con los idiomas de hoy si ya hay algo que no cabe), después los
  idiomas.

## Cómo quedó

*(2026-12-15: 2.12.0 / versionCode 16 subida a producción en Play; publicada el 2026-12-16, y ese día enviada la ficha, publicados la web y el kit de prensa en 18 idiomas (edición `20261216`) y fusionada la rama en `main`. En la ficha, las notas y la web se dice «21 idiomas y variantes», por decisión de David: 18 traducciones y 21 versiones de la ficha.)*

- **Idiomas:** los 18 en `LANGUAGES`. Un móvil con escritura tradicional (`Hant`) o de Taiwán, Hong Kong o Macao
  elige `zh-TW`; uno con `Hans` o cualquier otro chino, `zh`. Un guardado de la 2.11.0 con `zh` sigue en
  simplificado. Los 7 archivos de textos se tradujeron desde `en.ts` y `es.ts`.
- **Letra:** Baloo 2 con su parte `latin-ext` en las dos gruesas, cargada junto con la normal (`ui/font.ts`).
- **Corte de líneas (`ui/wrap.ts`):** las palabras más anchas que su sitio se parten con guion; «「『（【〔〈《(» no se
  quedan al final de línea. El coreano se corta por espacios, como el latín.
- **Ajustes:** la lista de idiomas es una rejilla (`ui/pickerLayout.ts`); detalles en «Cómo quedó» de la tarea 7
  del plan.
- **Medidor:** `core/textCheck.ts` + gancho `textReport()`; recorrido `tests/e2e/textos-caben.spec.ts` por todas las
  pantallas, en tres medidas apaisadas. Los 11 idiomas de antes, sin fallos el 2026-12-14; los 7 nuevos, sin fallos
  el 2026-12-15 (no hizo falta acortar ninguna traducción).
- **Capturas (6.4):** `npm run capturas-idiomas` no tiene recorrido propio: lanza el mismo `textos-caben.spec.ts` con
  `ZOO_CAPTURAS=<carpeta>`, y cada pantalla medida se guarda también como foto. Por defecto, los 7 idiomas nuevos en
  baja y alargada, en `Documentos\zooesponji-capturas\idiomas-2.12.0`. Así no hay dos recorridos que mantener.
- **Servidor del tablón:** `OTROS_IDIOMAS` con los 7, y sus pruebas (PHPUnit y `community.test.ts`, con un idioma
  que el juego no tiene). Sin subir todavía al servidor real.
- **Estadísticas:** sin eventos nuevos; esta spec, en la lista de `eventCatalog.test.ts`. `tools/matomo/resumen.mjs`
  no nombra los idiomas, así que no cambia.
