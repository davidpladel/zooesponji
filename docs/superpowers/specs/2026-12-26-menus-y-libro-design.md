# Menús, mapa y libro con el aspecto del parque nuevo

**Estado: publicado en la 2.14.0.** Se publicaron también los dibujos de comidas, baño y medicinas. Las notas fechadas recogen la preparación.

Fecha: 2026-12-26 · Plan: [2026-12-26-menus-y-libro.md](../plans/2026-12-26-menus-y-libro.md)

David: «mejorar ya que estamos los menús, el libro?, y puede que más cosas». El parque y los animales ya son de madera, papel y
muñecos redondos; los botones siguen en píxeles y las ventanas, con el marco naranja de antes.

**Maqueta:** `art-work/menus-3d/lamina-menus.png` del repo privado, hecha con dibujos que ya existen. No es el juego.

## Lo más importante

1. **Un solo estilo:** botones como rodajas de madera (iguales que el cartel redondo de las jaulas) y ventanas de papel con marco de madera.
2. **Se pinta por código,** como hoy: nítido en cualquier pantalla y sin gastar memoria. Botones y ventanas no esperan a Blender.
3. **El libro enseña a los animales en 3D** con una sola imagen de retratos, sacada de las hojas que ya hay.
4. **Quien no lee entiende cada pantalla:** el dibujo va primero, y la palabra solo se queda donde hace falta.
5. **Con la vista de siempre no cambia nada:** ni un dibujo, ni un sitio, ni un texto.

## Lo que hay hoy

Mirado en el código y en las capturas de los jugadores con IA del 2026-12-23.

| Pantalla | Aspecto viejo | Qué no se entiende sin leer | Parte |
|---|---|---|---|
| **Portada y carga** | Fondo pintado de otro estilo; no sale el zoo | Nada: el ▶ se entiende | 4 |
| **Contador** | Moneda y número sueltos: se mezclan con lo de detrás | — | 1 |
| **Botones de arriba** | Tienda, clínica, mapa y silla, en píxeles | La tienda: un jugador vio «un cofre» | 1 |
| **Aviso de texto** | Letras sueltas en medio; pueden tapar a la cuidadora | «Cómpralo en la tienda» lleva la tiendita en píxeles | 1 |
| **Libro** | Animales en píxeles; marco naranja | El índice y las portadillas son solo letras; «???» en lo cerrado | 2 |
| **Mapa** | Con el parque nuevo ya lleva zoo, caras y cuidadora nuevos. Marco fino y candados sueltos | La cuidadora de cuerpo entero se ve muy pequeña | 3 |
| **Ajustes** | Fichas de color plano | Apagado es solo «gris»: no se ve que esté apagado | 5 |
| **¿Aprendemos?, lecciones** | Emojis 🐐 🐷 👆 | Los botones dicen «Aprender» y «Saltar» | 5 |
| **¿Salir?** | Marco naranja | «Salir» no lleva dibujo | 5 |
| **Anuncio, actualizar, votar** | Marco naranja; emojis 🏆 🙋 | Votar | 5 |
| **Comer** | 13 comidas en píxeles, al lado de un animal en 3D; cielo y prado iguales para todos | La cara de asco dura muy poco | 6 |
| **Limpiar** | Emojis 🥜 🪥 🧼 🚿 y toalla en píxeles | La frase de cada paso | 6 |
| **Curar** | Emojis 💊 🩹 🧴 🌡️ | «Está malito» | 6 |
| **Tutorial** | Mano y globito en píxeles | Mano y globito tapan las monedas y el botón de la tienda | 1 y 6 |
| **Tablón** | Marco naranja, emojis | Casi todo son letras | 7 |

**Además, al mirar:** la cruz roja sigue en `ui/redCross.ts` (David ya decidió la verde con huella) y las letras de colores de los avisos van sin
fondo, así que sobre la nieve o la arena se leen peor.

## El estilo

| Pieza | Cómo es |
|---|---|
| **Botón redondo** | Rodaja de madera con el centro de papel y el dibujo. 64 px; los importantes, 88 o 112. Nunca se toca en menos de 64 |
| **Botón de acción** | La misma rodaja con el centro de color: verde, seguir · azul, moverse o información · coral, cerrar o salir · gris, apagado |
| **Ventana** | Marco de tablas con una bola amarilla en cada esquina (las del arco de la entrada) y dentro papel crema |
| **Título** | Una tablilla colgada arriba o, mejor, el **medallón** del recinto. La tablilla lleva dibujo; letras, solo si no hay otra manera |
| **Contador** | Pastilla de papel con borde de madera, que crece con el número |
| **Precio o recuento** | Barra que se llena, o puntitos, en vez de «2 de 5» |

Colores, sacados del parque: madera `#8A5A33` `#B07A48`, borde `#5B3A22`, papel `#FFF4D9`, amarillo `#F7C52B`, coral `#E8695A`, hoja `#5FB535`,
agua `#3FA9DC`, tinta `#5D3A1F`. El texto es tinta sobre papel, sin contorno.

**Color y dibujo a la vez:** ningún botón se distingue solo por el color, para quien no ve bien los colores.

## Cada pantalla

### Portada y carga
El arco de la entrada ya dice «Zoo Esponji» en los 18 idiomas (el nombre no se traduce), así que se quita el título de encima. Debajo, un ▶ verde
enorme sin letras, y cuatro animales contentos. El fondo es el parque del juego recortado, sin Blender. Créditos y aviso legal siguen, pequeños.
En la carga, el mismo fondo con la barra de madera: al pasar de una a otra no salta nada.

### En el parque
- **Mismo sitio** para todos los botones (`HUD_COIN`, `HUD_SHOP`…): ahí apuntan la mano, el vuelo de monedas y los dedos de los niños.
- Dibujos: fachada de la tienda, tablero del mapa, cruz verde con huella, silla de montar y rueda.
- **Los avisos no tapan a la cuidadora** (David): salen arriba, en una tablilla, entre el contador y el borde. Dos líneas como mucho. Si ni así caben en
  pantalla baja, se pasan abajo.

### Libro
- **Página de animal:** a la izquierda, su retrato en 3D sobre el suelo de su jaula (hierba, arena, nieve o roca) y sus monedas; a la derecha, nombre y
  texto grandes. Arriba, el medallón de su recinto en vez del nombre del capítulo. Abajo, un puntito por página del recinto.
- **Lo que falta:** su silueta de verdad, un candado y la tiendita: «esto se compra ahí». El texto de hoy se queda debajo para quien lee.
- **Índice:** una ficha por capítulo con el medallón y una barra que se llena. Sin letras; el nombre está en su portadilla.
- **Portadilla:** los medallones de todos sus recintos, y el nombre.
- **La historia, Mary y Luna:** el arco nuevo, la cuidadora nueva y Luna. Luna sigue con el dibujo de siempre hasta que David diga que la de 3D se parece.
- **Delfines:** el dibujo de hoy, hasta que se hable de ellos.
- No cambian el orden, por dónde se abre, lo leído ni lo que se guarda.

**Una imagen de retratos y no las hojas de comer.** Cada hoja de comer abierta ocupa unos 15 MB; la página del recuento de las cabras necesitaría cinco: 74 MB. Un
retrato por animal, de 256 px, todos en una lámina de 2048 px de ancho, son **unos 15 MB en total**. Se carga al abrir el libro y se suelta al cerrarlo. La hace un script
con las hojas que ya existen y vale también para los carteles, los avisos y la portada.

### Mapa
El zoo grande dibujado, sobre una mesa de madera. En vez de la cuidadora entera, **su cabeza dentro de un aro amarillo que late**. Lo cerrado, en gris y con un candado redondo
encima. A caballo, la cabeza y la del caballo al lado. Mismos sitios que tocar que hoy.

**Al salir de la tienda con animales nuevos** (elegido por David), el mapa se abre solo y sus recintos parpadean con un aro coral. Tocar uno lleva allí.

### Ajustes, avisos y salir
- **Ajustes:** cinco rodajas y tres botones. Apagado: gris **y tachado**. Los nombres se quedan: aquí también entran los padres.
- **¿Aprendemos? y lecciones:** animal en 3D, la mano y dos botones, ▶ y ✕, sin letras. La lección de limpieza y la de clínica pierden la frase de la
  ventana: la cabra malita y el cerdo embarrado ya lo dicen.
- **¿Salir?:** ▶ verde grande y puerta coral pequeña. La pregunta se queda.
- **Actualizar, anuncio y votar:** marco y botones nuevos. Ni los tiempos ni las condiciones cambian.

### Comer, limpiar y curar
- Marco nuevo y **fondo de su jaula** en lugar de un prado para todos.
- **Comidas, herramientas y medicinas en 3D:** 22 piezas de Blender. Hasta tenerlas, las de hoy.
- La frase de cada paso va en la tablilla de arriba y el número del paso, en una rodaja.
- No cambian las reacciones, los tiempos ni lo que se arrastra.

### Tablón
Marco y pestañas nuevos y, en el muro, ✅ y ⭐ dibujados. Rehacerlo sin letras es otro bloque, como ya dice la spec «sin leer».

## Con los otros dos planes

Están en la rama de la 2.14.0: [sin leer](../plans/2026-12-25-sin-leer.md) y [carteles](../plans/2026-12-25-carteles-recintos.md) (los enlaces valdrán al juntar las
ramas). **Lo que hace el juego es suyo; cómo se ve es de aquí.**

| Cosa | Se hace allí | Se hace aquí |
|---|---|---|
| Fondo del contador | Que exista y crezca con el número, en la vista de siempre | Su versión de madera. La que llegue segunda usa la misma función |
| Tablón que se abre sin querer | Todo | Solo el marco |
| Mano y globito en el tutorial | Adónde señalan y qué esquivan | El dibujo del globito y de la mano |
| Huellitas «1 de 5» en la tienda | Todo | Nada |
| Mapa que parpadea tras comprar | Nada: solo quedan escritas sus reglas (mejora 6) | **Todo** (parte 3 bis), solo con la vista nueva y con el aro coral: el amarillo es el de la cuidadora |
| Carteles que abren el libro | La ventana `SignScene`, qué páginas y sus estadísticas | Las hojas que hereda de `BookScene`, y el retrato y la silueta del recuento |

`BookScene` gana aquí una función para el dibujo de una página (`bookPicture`) y `SignScene` la hereda. Quien junte las ramas tiene un choque seguro en `picture()`:
vale la de aquí, que con la vista de siempre hace lo mismo que la de allí.

Los interiores de tienda, clínica y acuario son de [su spec](2026-12-25-interiores-3d-design.md). Los cuatro tableros del mapa, del
[inventario del parque](2026-12-25-parque-3d-inventario.md).

## Casos

| Caso | Qué pasa |
|---|---|
| Vista de siempre | Todo como hoy |
| Sin los dibujos (GitHub) | Marcos y botones nuevos, que son código; dentro, los iconos y emojis de hoy |
| Falta el retrato de un animal | Ese sale con el dibujo de siempre. No se rompe la página |
| Pantalla baja (568×320) | El libro, los ajustes y el índice caben; letra de 16 px como poco |
| Tableta | Los botones no crecen más de lo que crecen hoy |
| Árabe | Texto de derecha a izquierda; la tiendita del aviso y la barra del índice, también. Las flechas del libro, como hoy |
| 18 idiomas | Ningún texto nuevo. Donde se quita una palabra, su clave se queda: la usa la vista de siempre |
| Partida vieja | Nada nuevo en el guardado |
| Girar o cambiar de tamaño | Se vuelve a montar en la misma página, como hoy |
| Reducir movimiento | El latido de los botones y del aro se quedan quietos |
| Cambiar de idioma con el libro abierto | Como hoy: se cierra |

## Estadísticas (Matomo)

Dos acciones nuevas, las del mapa que se abre al comprar (grupo `plano`). Esta spec entra en la lista de `eventCatalog.test.ts`.

| Acción | Cuándo | Nombre | Valor |
|---|---|---|---|
| `plano-compra` | El mapa se abre solo al salir de la tienda | — | Recintos que parpadean |
| `plano-compra-va` | Se toca un recinto que parpadea | `panda` | — |

Al abrirse solo no cuenta en `plano-abre`; `plano-va` y `plano-cierra` siguen igual. En `resumen.mjs`, sus filas en «Mapa del zoo». Lo demás solo cambia cómo se ve, y se mide con lo que ya hay:

| Pregunta | Acción que ya existe |
|---|---|
| ¿Se entiende el índice sin letras? | `libro \| indice` |
| ¿Lo cerrado lleva a comprar? | `libro \| bloqueada`, y después la compra |
| ¿Se lee más el libro? | `libro \| lee` y `libro-fin` |
| ¿Se entiende el botón de la tienda? | `mapa \| boton-tienda` |
| ¿Se usa el mapa? | `plano \| plano-abre` y `plano-va` |
| ¿Se acepta aprender sin letras? | `tutorial \| tutorial-aprende` frente a `tutorial-salta` |

## Pruebas

- **Unitarias:** qué vista toca y con qué claves; con la de siempre, las mismas texturas que hoy; todo animal del libro tiene retrato o cae al de siempre; el aviso no pisa a la
  cuidadora en las cuatro pantallas de prueba; el contador crece con 3, 87 y 84.670.
- **De juego** (`menus3d.spec.ts`, pocos casos): HUD, libro, índice, mapa y ajustes a 844×390; libro y ajustes a 568×320 y en árabe; y uno con la vista de siempre.
- Las que ya hay del libro, el mapa y los ajustes tienen que seguir en verde **sin tocarlas**.
- `textos-caben` se amplía con la vista nueva, pero se lanza una sola vez, con la tanda final.

## Para que David lo revise

**Visto en el juego y aprobado por David el 2026-12-28:** los puntos 1 a 4, tal como se recomendaban, y también «¿Salir?» y el mapa. Se cambian dos cosas: la mano (ya pedida) y los bordes a escalones de la cruz de la clínica.

1. **Portada:** arco con animales y solo ▶ (recomendado), o conservar el título grande y la palabra «Jugar».
2. **Índice del libro:** sin nombres (recomendado), o con el nombre pequeño debajo.
3. **Lecciones de limpieza y clínica:** sin frase (recomendado), o con ella.
4. **Los nombres en Ajustes:** se quedan (recomendado).
5. **Ideas que no se construyen:** tocar al animal del libro para que salte y suene; una pegatina al completar un recinto. Llevarían estadísticas y su propia spec.

## Cómo quedó (2026-12-26)

Hechas las partes 0 a 5, la 3 bis y la 7. Con la vista de siempre no cambia nada. Capturas del juego: `art-work/menus-3d/en-el-juego/` del repo privado.

- **Portada:** el arco del zoo grande, ▶ sin letras y cuatro animales que saltan (en pantallas cuadradas, dos: los otros no caben). El fondo son 126 KB, se
  pide lo primero de todo y se suelta al entrar. Sin el dibujo importado, la portada de siempre.
- **Mapa tras comprar:** un recinto deja de ser nuevo cuando la cuidadora pasa 2 segundos a su lado, con mapa o sin él. En el mapa de hoy la tienda está pegada
  a las cabras: comprada otra cabra, deja de parpadear si se queda en la puerta de la tienda.
- **Avisos de aprender:** la cabra malita y el cerdo con barro van en la lámina de retratos, en huecos que sobraban: no gastan más memoria. El de montar enseña el
  caballo y la silla en su caballete.
- **¿Salir?:** ▶ y la puerta sin letras; la pregunta se queda.
- **Tablón:** pestañas en rodaja y, en el muro, ✓ verde (hecha) y estrella (elegida) en vez de la palabra.

**Falta:** la cuidadora en grande, y lo de las salas (tienda, clínica y acuario), que lo ponen sus sesiones.

- **Comidas, medicinas, caritas y señales** (parte 6 del plan): código puesto y mirado en el navegador; faltan las pruebas de juego y la revisión de David. La cruz de la clínica es verde con huella en todas partes.

## Fuera

Rehacer el tablón, los delfines, la página de privacidad (es para adultos), sonidos nuevos y cualquier cambio en lo que se guarda.
