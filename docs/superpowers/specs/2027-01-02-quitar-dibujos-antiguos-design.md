# Retirar los dibujos anteriores al 3D

Fecha: 2027-01-02. Bloque de la 2.15.0.

## Qué entra en el paquete

| Retirar | Conservar |
|---|---|
| Hojas de píxeles de animales, acompañantes, Luna, cuidadora, tendero, veterinarios y visitantes | Dibujos de paseo, monta, comida y cuidados en 3D |
| Suelo, decorado, muebles, comida, pecera, piezas de monta y fauna de la etapa anterior | Exterior 3D del zoo grande, pecera y salas 3D, retratos, láminas de cosas y portada |
| Láminas 3D del mapa pequeño y fondo antiguo de portada | Mapa lógico del zoo grande y mapas lógicos de las tres salas, que siguen dando paredes, puertas y recorridos cuando falta el arte |
| Mapas de desarrollo y pruebas dentro de la compilación, y mano guía de píxeles | Iconos de interfaz, códigos QR y las dos poses de la mano de las láminas 3D |

El mapa grande sustituye todo el decorado antiguo que tiene textura. Comparé todos los aspectos del manifiesto publicado y los de cada especie tenían la misma caja. Las medidas se guardan por especie en `actorSizes.ts`. Un sprite transparente conserva la posición, el origen, la escala y el orden. La dirección y el paso se guardan explícitamente. Se pinta la figurita o la hoja 3D sobre esa base. Los charcos conservan el encaje de los hoyos del mapa grande y el cálculo de la charca por código que ya se usaba cuando faltaba una pieza. Los guardados siguen usando el mismo formato.

En desarrollo, `?vista=a&mapa=antes` sigue sirviendo para inspeccionar la proyección y la geometría del mapa pequeño con los dibujos provisionales por código. La vista publicada y GitHub siguen pudiendo arrancar con arte 3D y con emojis respectivamente. Los mapas de desarrollo se conservan para las herramientas y las pruebas que los leen.

No hay estadísticas nuevas porque retirar estos archivos no introduce acciones ni sucesos para el jugador.

## Comprobación

1. Medir el AAB publicado, la compilación web y el arte local. Guardar una copia privada antes de retirar archivos.
2. Cubrir con pruebas el manifiesto, las peticiones del cargador, el contenido de la compilación y el tamaño y alcance de los personajes.
3. Retirar las dependencias de imágenes antiguas, adaptar el importador y limpiar la copia local. Comprobar el juego con y sin los dibujos 3D.
4. Repetir las mediciones y anotar qué pruebas antiguas dependen del mapa o los dibujos retirados para que David decida cuándo actualizarlas.

## Medidas en el PC

| Medida | Antes | Después |
|---|---:|---:|
| AAB publicado, 2.14.0 | 47.113.906 bytes | Pendiente de un AAB nuevo |
| Compilación web | 44.886.796 bytes y 658 archivos | 41.065.328 bytes y 394 archivos |
| `public/art` | 39.369.312 bytes y 592 archivos | 36.287.361 bytes y 332 archivos |
| Tiempo hasta la portada, mediana de 5 | 6.631 ms | 5.080 ms |
| Archivos leídos hasta la portada, mediana de 5 | 156 | 68 |
| Bytes leídos hasta la portada, mediana de 5 | 9,1 MB | 8,5 MB |
| Subidas de texturas a la gráfica al arrancar, mediana de 5 | 192 MB | 188 MB |

La compilación web baja 3.821.468 bytes (8,5 %). La medición del navegador usa `node scripts/medir-arranque.mjs <antes> dist` con el mismo navegador y la misma reducción de CPU. La cifra de memoria suma las texturas enviadas a la gráfica hasta la portada.

El AAB de Play y la compilación anterior llevaban el mismo manifiesto. Las 264 entradas retiradas ocupaban 2.933.150 bytes comprimidos dentro del AAB de la 2.14.0. Gradle lee la configuración local de firma y anuncios al cargar el proyecto, por lo que la comparación de esta entrega usa la compilación web. El arte 3D conservado coincide byte a byte con la copia anterior. El respaldo local y el repositorio de arte privado permiten recuperar los 260 archivos retirados de `public/art`.

## Pruebas que necesitan explicación a David

Se conservan los ficheros de Playwright. Esta lista separa las expectativas antiguas de las comprobaciones de juego que siguen valiendo. Las pruebas que solo usan el mapa pequeño para tener coordenadas conocidas pueden seguir ejecutándose allí si comprueban reglas de juego y sus elementos de reserva. La comprobación de la 2.15 usa también el mapa publicado.

Estas son las 14 que ya fallaron y se volvieron a intentar al publicar la 2.14.0. [Ejecución de GitHub](https://github.com/davidpladel/zooesponji/actions/runs/52939635741)

| Caso | Qué comprobar con la 2.15 |
|---|---|
| `parque:48`, aparición de ardillas | Entre árboles del zoo grande cruzan, trepan y desaparecen. Se conservan los límites de tres ardillas y tres pavos. |
| `parque:68`, tocar una ardilla | Una ardilla 3D huye hacia el árbol adecuado y desaparece. |
| `parque:87`, dar grano | Un pavo 3D picotea, abre la cola, suena y da una moneda. Durante el plazo de espera solo abre la cola. |
| `parque:115`, dar grano a caballo | La cuidadora sigue montada al dar grano y se concede el premio. |
| `parque:130`, tocar el pavo en 568 × 320 | Se puede tocar su dibujo completo en pantalla baja y la moneda se suma. |
| `retoques-213:294`, acuario en 915 × 412 | Un dedo apoyado al entrar y el joystick al salir no provocan desplazamiento extra. Usar la puerta de la sala nueva. |
| `retoques-213:294`, clínica en 915 × 412 | La misma condición con la puerta y las camillas de la clínica nueva. |
| `mapa:87`, cierre de la ventana | Distinguir el área vacía dentro del plano grande, el exterior y el botón atrás para verificar los tres resultados de cierre. |
| `mapa:265`, tamaño de los botones | Medir los cuatro iconos actuales dentro de sus círculos, incluido el de bajarse. |
| `vista:107`, pantalla de 390 × 844 | Al caminar hasta los límites del mapa grande no aparece el borde y se mantiene la proyección. |
| `vista:107`, pantalla de 568 × 320 | La misma prueba en apaisado bajo. |
| `zoo-grande:86`, visita a las ovejas | Un visitante del reparto 3D entra al recinto abierto y produce el corazón. |
| `recorrido:102`, caminos | Recorrer todos los caminos publicados tocando la pantalla y comprobar que Luna sigue a la cuidadora. |
| `recorrido:109`, recintos abiertos | Recorrer todos los recintos publicados y comprobar que las piezas que se pisan quedan debajo y el juego sigue respondiendo. |

Otros casos con sitios, dibujos o modos de la etapa anterior:

| Pruebas | Qué se comprueba y cómo trasladarlo |
|---|---|
| `parque`: ardillas que cruzan el camino, ardilla que huye al tocarla, pavo que acepta grano, pavo que acepta grano desde el caballo, pago en 568 × 320, pavo delante y detrás de la cuidadora y del árbol | Usar los árboles y los puntos de aparición del zoo grande. Mantener el límite de ardillas, la huida, el sonido y el pago con su plazo, también desde la montura y en pantalla baja. Medir el orden usando el objeto 3D y un árbol real del parque. |
| `retoques-213`: silla con caballos sanos y malitos, dedos que cruzan de ventana, joystick en clínica, acuario y compra en pantalla baja | Mantener el resultado de cada toque, suelta y arrastre. Para las expectativas dependientes del dibujo o de una posición vieja, localizar la silla 3D, los botones y las peanas de la sala actual. |
| `mapa`: marca de la cuidadora, mapa desde el caballo, tamaño de los botones y alcance en 568 × 320 | Validar la cabeza de la cuidadora y el icono del establo al montar. Mantener las comprobaciones de posición, llegada a destino, toque con el dedo y tamaño dentro del círculo con los dibujos 3D. |
| `vista`: proyección, orden, carita de malito, silla y fachadas | Medir el pie de la base y el pie de la capa pintada, además del área de la fachada. Conservar también la prueba de partida compartida entre vistas. |
| `zoo-grande`: un visitante entra a acariciar ovejas | Identificar al visitante 3D que entra, comprobar el límite de aforo y esperar el corazón. Mantener la prueba inversa con el recinto cerrado. |
| `recorrido`: todos los caminos con Luna y todos los interiores abiertos | Sacar los destinos del mapa grande. Conservar rutas completas, seguimiento de Luna, toques, detección de piezas planas por encima de la cuidadora y salud del juego al terminar. |
| `parque3d`: puente, puerta de los leones, memoria de trozos, agua y viento, movimiento reducido, mapa A/B, carrera de carga al salir y reintentos | Las láminas del mapa pequeño salen del importador. Repetir cada caso con el suelo y los puestos del mapa grande. En A, medir proyección y suelo de reserva en lugar de pedir el dibujo anterior. |
| `caballos`, `monta3d`, `revision-213`, `repaso-213`, `tutorial-montar` | Las pruebas de hojas de jinete y aviso antiguos pasan a comparar caballo y jinete 3D, sus posiciones y pasos, el aviso sin palabras y el montaje. Conservar las pruebas de toque de silla, tiempos, esperas, anuncios falsos, salida y vuelta, dedos que cruzan de pantalla y limpieza de avisos. |
| `jirafas3d`, `gacelas3d`, `pinguinos3d`, `patos3d`, `pandas3d`, `cebras3d`, `leon3d` | Los casos que piden el dibujo de píxeles mientras falta una hoja deben pedir figurita y comprobar que el animal sigue en tierra si no puede nadar o beber. Alimentación, gestos, alcance, roces, enfermedad y movimiento conservan las mismas comprobaciones. |
| `cuidadora3d`, `correr3d`, `luna3d`, `luna` | Validar las direcciones, carrera, seguimiento, toque y entrada a las salas en el zoo grande. Si falta la hoja de la cuidadora, el personaje provisional debe caminar sin errores. |
| `alcance`, `play`, `shop`, `guia`, `tutorial`, `board`, `acuario` | Mantener los toques junto a obstáculos, compras, avisos, guardados y flujo sin leer. Sustituir posiciones del mapa antiguo por las equivalentes en el mapa grande y referencias a muebles, cristales, peanas y personajes por las de sus salas. |

En la tanda local de 26 pruebas pasaron 24. Los dos fallos conservan expectativas de la etapa anterior:

- `memoria3d:58` cuenta hojas 3D y el sprite antiguo. La captura muestra las figuritas al volver a la sabana. La prueba actualizada debe contar cada figurita y su hoja como alternativas para el mismo animal y mantener la exigencia de que se vea exactamente uno en cada instante. Las otras dos pruebas de `memoria3d` y la vuelta a la jaula de `nada-antiguo` pasaron.
- `tutorial-montar:83` exige la textura del aviso de píxeles. La captura muestra el caballo, el caballete, la silla y la mano en 3D, con los dos botones y sin palabras. La prueba actualizada debe verificar esos elementos y seguir hasta montar, señalar el botón de bajarse y terminar la lección.

## Comprobación final

`typecheck`, 10.619 pruebas unitarias, compilación web sin leer la configuración local y `check:dist` en verde. Con la mano de píxeles ya retirada, se recorrieron la portada, el parque, la tienda, el libro, el cartel redondo, la clínica y la cura, el baño, la comida, el acuario y la pecera, los ajustes, el aviso de montar y el mapa a caballo. Se vieron el charco, los bancos, el delfín del cristal, la silla y el botón de bajarse, y el icono del caballo en el mapa. No aparecieron texturas ausentes ni peticiones de los dibujos retirados. La consola dio un aviso al forzar el salto del libro a la clínica con el modo de pruebas mientras el parque seguía en pausa. Las pantallas se dibujaron y la prueba de clínica pasó.

Pendientes la revisión técnica y QA, el AAB nuevo y la prueba en un móvil.
