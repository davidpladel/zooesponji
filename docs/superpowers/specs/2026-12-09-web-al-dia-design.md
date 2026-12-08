# La web y la privacidad, al día con la 2.11.0

Fecha: 2026-12-09 · Estado: **borrador, pendiente de que David apruebe las decisiones y los textos**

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

Borrador. Falta: decisiones D1–D5 y revisión de los textos por David.
