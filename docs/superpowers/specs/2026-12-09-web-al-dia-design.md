# La web y la privacidad, al día con la 2.11.0

Fecha: 2026-12-09 · Estado: **publicada y validada por David el 2026-12-09** (ver «Estado»)

## Por qué

En la revisión de www.zooesponji.com del 2026-12-09 se vio que lo publicado coincide con el repositorio y que los
enlaces y las descargas funcionan, pero que el contenido se quedó en octubre:

1. La **privacidad** (web y juego) dice «Última actualización: 15 de octubre de 2026». Desde entonces el juego pide
   a Google Play la tarjeta de reseñas y le pregunta si hay una versión nueva (2.11.0, en producción), manda eventos
   del tutorial, el baño, la clínica, el aviso para actualizar y la valoración, y guarda más cosas en el móvil. La
   spec de la valoración (`2026-11-21-valoracion-en-play-design.md`, «Antes de publicar», punto 3) dejaba pendiente
   revisar los textos legales, y nunca se hizo.
2. La **portada** usa el icono de octubre (el león sentado) como icono de la app, en la pestaña del navegador y en
   el del iPhone. Desde la 2.11.0 el icono de la app es el león con la moneda (`game/store/play/icono-512.png`). El
   león sentado sigue siendo el **logo** (kit de prensa, `web/prensa/README.md`).
3. Las **capturas de la portada** son del 15 de octubre: la tienda enseña precios viejos (ovejas a 250 🪙; desde la
   2.9.0 cuestan 120).
4. La **portada no cuenta** el baño, la clínica ni a Luna. El kit de prensa sí habla del baño y la clínica.
5. El **README raíz** dice «niños de 6 a 9 años» y la web y Play dicen de 5 a 12.

## Alcance

- Las 15 páginas de la web, en español y en inglés (son los dos idiomas de la web). Las 2 que no están en git
  (`aviso-legal.html` y `legal-notice.html`) se tocan solo si cambia algo común (el icono).
- La privacidad del juego (`game/public/privacidad.html` y `privacidad-en.html`), que es la misma página leída desde
  el menú ⚙️. Llega a los móviles con la siguiente versión del juego; la de la web se publica ya.
- **Fuera de alcance:** los tráileres (grabados con la 2.6.0; rehacerlos es un trabajo aparte), las fichas de Play en
  21 idiomas y su formulario de «Seguridad de los datos» (se revisa aparte, con permiso de David, ver «Después»),
  el kit de prensa y sus PDF en 11 idiomas (al día desde el 2026-11-26).

## Decisiones (David elige; la recomendada va primero)

| # | Pregunta | Recomendación |
|---|---|---|
| D1 | ¿Qué león va en cada sitio? | **Icono nuevo** (león con moneda) donde representa a la app: tarjeta de la portada junto al botón de Play, icono del navegador (favicon), icono del iPhone y la imagen de los datos estructurados (JSON-LD). **Logo** (león sentado) en la marca de la cabecera, como en el kit de prensa. |
| D2 | ¿Imagen al compartir la web (`compartir-1200*.jpg`)? | **Se queda**: es el logo con el título, no el icono de la app. Si David la quiere nueva, es un dibujo aparte. |
| D3 | Pie de la portada «Daniela (9) y Adrián (5)» | Lo dice David: ¿mismas edades, otras, o quitar las edades? |
| D4 | ¿Cerdos en la portada? | **No**: la web y el kit de prensa enseñan el juego sin cerdos (fichas de ar, id, tr). Se nombran ovejas y caballos. |
| D5 | Rama | **`feat/release-2.11.0`**, donde están los últimos cambios de la web y del kit de prensa. |

## Cambios

### Privacidad (web y juego, español e inglés)

La fecha nueva es el día en que se publique la web, igual en las cuatro páginas. Lo que se dice de Google sale de
sus guías oficiales leídas enteras (In-App Review e In-App Updates de Android); lo que no venga ahí no se escribe.

Borradores en español (el inglés se traduce igual; David los revisa antes de guardar):

- **En pocas palabras**, añadir al final: «A veces el juego pide a Google Play que enseñe su ventana para valorar el
  juego, o le pregunta si hay una versión nueva; las dos cosas las hace Google, sin salir del juego (ver «Google
  Play: valoraciones y actualizaciones»).»
- **Qué guarda el juego**: añadir a la partida «lo aprendido en el tutorial, Luna, la clínica y qué animales están
  manchados o malitos»; y a lo que se guarda aparte, «cuándo se ha pedido la valoración (como mucho dos veces) y
  qué avisos para actualizar se han enseñado».
- **Estadísticas anónimas**: añadir a la lista «el tutorial (si se aprende o se salta y hasta qué paso), el baño y la
  clínica (qué animal se ensucia o se pone malito, y si se limpia o se cura), el aviso para actualizar (si se acepta o
  se deja para luego) y si se ha pedido la valoración».
- **Apartado nuevo «Google Play: valoraciones y actualizaciones»**, después de «Publicidad»: «Solo en Android. Cuando
  se lleva un rato jugando y se ha comprado el primer animal, el juego pide a Google Play su ventana para valorar el
  juego, como mucho dos veces. Es la ventana de Google: la nota y el texto, si alguien los escribe, se envían a
  Google y se publican con su cuenta de Google según sus normas; el juego no los ve y no sabe si se ha valorado. El
  juego también pregunta a Google Play si hay una versión nueva y, si nuestro servidor dice que conviene
  actualizar, ofrece hacerlo con la ventana de Google, sin salir del juego. Nuestro servidor solo dice cuál es la
  última versión: el juego no le manda nada para eso.» (Cada frase sobre Google se comprueba en sus guías.)
- **Permisos**: añadir «Las ventanas de Google Play para valorar y actualizar no piden ningún permiso».
- **Condiciones de uso**: «El arte es de VectoRaith y se usa con licencia comercial; el panda y la pantera los
  pintaron Daniela y Adrián, el icono se hizo con ChatGPT y algunos sonidos son libres (CC0).» (Se contrasta con los
  créditos del menú ⚙️ antes de escribirlo.)
- **Cambios en esta página**: «Último cambio (fecha): se añade el apartado «Google Play: valoraciones y
  actualizaciones» y se ponen al día lo que guarda el juego, sus estadísticas y los créditos.» y lo anterior pasa a
  «Antes».

### Iconos (las 15 páginas)

Archivos nuevos con nombre nuevo, porque el servidor guarda `assets/` en el navegador 10 años: `assets/img/app-32.png`,
`app-180.png`, `app-192.png` y `app-512.png`, hechos de `game/store/play/icono-512.png`. Los viejos no se borran.

### Portada (`inicio.html` y `home.html`)

- Capturas: las miniaturas del kit de prensa `20261126/miniaturas/` (960 × 540, sin cerdos), copiadas a
  `assets/img/` con nombre nuevo (`comer-2.webp`, `tienda-2.webp`, `libro-2.webp`, `leones-2.webp`, `banar-2.webp`).
- Tarjeta nueva «Bañar y curar» con `banar-2.webp`: «Si se llenan de barro, los bañas; si se ponen malitos, los
  curas en la clínica.» / «Bath and care»: «If they get muddy, you bath them; if they feel poorly, you treat them at
  the clinic.»
- «La tienda»: «… el tendero te trae animales nuevos, abre recintos y hasta te vende a Luna, la perrita.»
- «Muchos animales»: «Leones, panteras, pandas, jirafas, pingüinos, elefantes, ovejas, caballos…».
- Pie: según D3.

### Documentos

README raíz: «6 a 9 años» → «5 a 12 años». `web/README.md`: los nombres de los iconos y que la portada usa las
miniaturas del kit de prensa.

## Estadísticas (Matomo)

Sin eventos nuevos: la web no gana nada que se pueda tocar (Matomo ya cuenta las visitas de cada página) y el juego
no cambia de comportamiento, solo el texto de su página de privacidad.

## Pruebas

`server/tests/WebTest.php` (PHPUnit), que ya revisa todas las `paginas/*.html`. Cada cambio lleva su prueba, que
falla antes de cambiar la página. Lo visual lo valida David en la vista previa local y en la web publicada.

## Después (fuera de este trabajo)

- Formulario de «Seguridad de los datos» de Play: comprobar si las reseñas obligan a declarar algo (con permiso de
  David, desde Play Console).
- Tráileres nuevos con la 2.11.0.

## Estado

**2026-12-09.** Decisiones de David: D1, D2, D4 y D5 como se recomendaban; D3, las edades del pie se quedan
(«Daniela (9) y Adrián (5)»), y la edad del juego en los documentos pasa a «de 5 a 12 años». David pidió no abrir la
web en el navegador para comprobarla: basta con leer el código y con las pruebas (`WebTest.php`, 10 pruebas, `OK`), que
lanza Claude.

Hecho, en `feat/release-2.11.0`:

- **Privacidad** (web y juego, es/en, fecha 9 de diciembre de 2026): apartado «Google Play: valoraciones y
  actualizaciones», y al día el resumen, lo que guarda el juego, las estadísticas, los permisos, los créditos y los
  cambios. Fuentes leídas enteras el 2026-12-09: guías de Android «In-App Review» (resumen y Kotlin/Java) e «In-App
  Updates» (resumen y Kotlin/Java). De ahí sale: la tarjeta la enseña Google Play y decide si sale (cupo); la app no
  sabe si se ha valorado; la nota y el comentario van a Google Play y se publican como reseña; se pueden borrar desde
  la cuenta; para las actualizaciones Google recibe datos del aparato, la versión y los módulos instalados, y dice que
  no los pasa a terceros. Que no piden permisos: los manifiestos de `@capawesome/capacitor-app-review` y
  `capacitor-app-update` están vacíos (las guías no hablan de permisos). Del código del juego: el aviso para actualizar
  usa la clave `actualizacion` del mismo `estado.php` del tablón (sin enviar nada), la valoración se pide como mucho dos
  veces tras comprar el primer animal y un rato de juego, y lo que se guarda (`zooesponji_v3_review`,
  `zooesponji_v3_update`, tutorial, Luna, clínica y cuidados en la partida). Créditos: el icono con ChatGPT (kit de
  prensa) y los sonidos CC0 (2.10.0, README).
- **Icono:** `app-32/180/192/512.png` en las 15 páginas (`404.html` tenía sus enlaces en otro formato y quedó como las
  demás); el logo sigue en la cabecera.
- **Portada:** capturas del kit de prensa con nombre nuevo, tarjetas nuevas, Luna, ovejas y caballos.
- **Decisión tomada al hacerlo:** **6 tarjetas, no 5**. Con 5 y la rejilla de entonces (`minmax(240px, 1fr)`, 4 por
  fila) la quinta quedaba sola a todo lo ancho. Se añade «Recorre el zoo» / «Explore the zoo» con la captura de las
  panteras y la rejilla pasa a `repeat(auto-fill, minmax(min(300px, 100%), 1fr))`: 3+3 en el ordenador, 2+2+2 en
  tableta y 1 por fila en el móvil (también a 320 px). `sitio.css?v=20261209` en las 15 páginas. La página de prensa
  usa la misma clase pero su `prensa.css` fija sus columnas, así que no cambia. Si sale mal: se ve en la portada
  publicada, sin romper nada más.
- **Documentos:** README raíz (5 a 12 años y fila en la tabla), `web/README.md` (los dos leones, capturas, privacidad
  igual en web y juego) y la spec del motor (público de 5 a 12).

**Publicada el 2026-12-09** (servidor idéntico a lo publicado antes de pisar, copia previa, 15 direcciones 200 con
CSP, 404 bien, las 10 imágenes nuevas 200, comprobar-webs TODO OK; apuntado en el registro del VPS). **David la validó en el PC y el móvil el 2026-12-09.**
**Añadido el mismo día, a petición de David:** en `/prensa` y `/press`, una línea «Ficha de Google Play: en 21
idiomas (también alemán, neerlandés, polaco, turco, indonesio, coreano y chino tradicional)», aparte de los 11 idiomas
del juego, que no cambian (quien tenga el móvil en esos 7 juega en inglés). Los PDF no se tocan. Publicado y
comprobado.
Lo de «Después» (tráileres y formulario de «Seguridad de los datos» de Play) queda para más adelante, por decisión de
David, apuntado en la lista de pendientes del README raíz. La privacidad del
juego sale con la próxima versión (versionCode 16).
