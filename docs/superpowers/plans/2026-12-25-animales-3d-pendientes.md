# Lista de trabajo del 3D en la 2.14.0

**Estado: publicada el 31-12-2026.** David la probó el 1-1-2027 y dijo «todo ok». Las notas fechadas de abajo recogen la preparación. El trabajo que queda pasa al [plan de la 2.15.0](2027-01-01-version-2-15.md); las comprobaciones y medidas anteriores están en el [histórico de la 2.14.0](../../historico/2026-12-31-estado-2.14.0.md).

Todo lo que David ha pedido o hay que mirar, en un solo sitio, para que no se pase nada. Se marca al acabarlo. Lo decidido y las dudas
de gusto, con más detalle, en la spec `2026-12-24-animales-3d-design.md` («Dudas para David»).

## Pedido por David el 2026-12-25, por orden

- [x] **Jirafas:** cuello más largo en el recinto, al comer, en la clínica y en la cura. Hecho el 2026-12-25 y enseñado a David; falta verlo en su móvil.
- [x] **Gacelas:** al saltar, la quijada se sale de la cara; repasar todos los gestos con la boca abierta. Hecho; **David lo da por bueno** el 2026-12-25.
- [x] (2026-12-25, Aprobado por David el 28.) **Elefantes:** ver en vídeos cómo se meten en las charcas y el lodo y cómo se rebozan, y hacerlo a su manera, no como los cerdos.
- [x] (2026-12-25, falta que David lo vea) **Mali:** que pele el plátano también cuando se lo dan para comer (ahora solo cuando pasea).
- [x] **Jaulas más grandes** (David, 2026-12-25, tras ver las doce láminas; sustituye a «solo crece la de los pingüinos»): sobre todo las de más de dos animales, «quedan muy muy pequeñas».
      David da permiso para agrandar el zoo entero lo que haga falta. La de las jirafas, cebras y gacelas, mucho más grande. El agua donde nadan los animales, más grande todavía.
- [x] **Plano del zoo grande, aprobado por David** (2026-12-25): 175×109 casillas, cada jaula en su zona. Medidas en la spec del parque, «El zoo grande»; mapa puesto en el juego, apagado (`?vista=b&mapa=grande`), con su parque dibujado (2026-12-26). Falta que David lo vea.
      Al trazarlo con caminos y río en curva, paseo hasta la cascada, y tienda y clínica sin tapar a las cabras, queda en 184×111 casillas.
- [x] **La cuidadora corre cuando va lejos** (David), con su movimiento de correr. Lejos es tocar cerca de los bordes de lo que se ve, o elegir en el mapa un sitio fuera de la pantalla.
      A caballo, mucho más rápido y trotando. Hecho el 2026-12-26 (también con el mando, a los 5 segundos); aprobado por David el 28: `2026-12-25-correr-y-trotar-design.md`, «Para que David lo revise».
- [ ] **Que la cascada grande se vea andando por el parque** (David, 2026-12-25): «parece espectacular», pero hoy queda muy lejos del camino y la cuidadora no la ve.
      En el mapa grande hay un paseo hasta ella; la cámara se aleja delante de ella para que quepa entera, también en móvil apaisado. Falta verla con su dibujo.
- [ ] **Suelo equivocado al entrar** (visto en la copia de prueba el 2026-12-25): una de dos veces, la entrada salió con el suelo de otra zona, sin río ni puente. Buscar la causa.
      Encontrados y arreglados tres fallos en la carga del suelo, cada uno con su prueba: si el parque empezaba otra vez a media carga, el viejo pintaba trozos que nadie quitaba; lo que
      llegaba con el parque en pausa no se pintaba nunca; y un trozo que fallaba no se volvía a pedir. **La imagen exacta que se vio no se ha conseguido repetir:** volver a mirarlo en la próxima copia.
- [x] **Fuentes de elefante de los caminos, sin agua en movimiento** (David, jugando, 2026-12-25): que echen agua y se mueva.
      Hecho: chorro por la trompa, gotas y ondas. Aprobado por David el 28.
- [x] **Carteles del juego y la cuidadora** (David, jugando): los de comprar o abrir (la clínica, por ejemplo) le tapan la cabeza al pasar.
      Los objetos del parque sí pueden taparla; los avisos y mensajes del juego, no. Revisarlos todos.
      Visto en el código: precios y nombres de tienda, clínica, acuario y jaulas van en la capa de arriba del todo (10000), también en la vista de siempre, la de Play.
      Hecho el 2026-12-26 con una sola regla para todos (`world/placeSigns.ts`): si tapan a la cuidadora, a Luna o a un animal, se transparentan mientras está detrás. Cambia también lo de siempre. Falta que David lo vea.
- [x] (Hecho; aprobado por David el 2026-12-28.) **Viento más espectacular** (David, jugando): se ve bien en algunos árboles; añadir banderines u otras cosas que se muevan.
      Hechos: banderines, estandartes que ondean, molinillos, y árboles y flores que se doblan más. Puestos también en el zoo grande. Aprobado por David el 28.
- [x] **Pato en la barca de la entrada** (David, 2026-12-25): a su hijo no le gusta. Quitarlo de la barca; los patos, nadando.
      Hecho en el zoo grande: barca vacía en el río y patos nadando.
- [x] **Repaso del parque del 2026-12-25** (lo pidió David; visto en las capturas del exterior):
      - [x] Ballena tumbada en la hierba junto al acuario: ahora en el estanque del acuario, despierta y con chorro. Falta que David la vea.
      - [x] Mirador de la cascada: tejado de teja roja, dibujado. En el zoo grande no está puesto: delante de la cascada no va nada alto.
      - [x] Puentecito de troncos sin agua debajo: fuera del zoo grande.
      - [x] Piedras de la cascada grande: dos repisas pegadas a la roca y una piedra que asoma de la espuma, con el agua abriéndose. Aprobado por David el 28.
      - [x] Bancos y papeleras de lado: en el zoo grande, solo de frente o de espaldas.
      - [x] Tablero del mapa: lleva el mismo mapa que sale con el botón, en pequeño. Aprobado por David el 28.
      - [x] Muchos patos y elefantes de adorno: en el zoo grande, macetas de león y panda y bancos de león, y menos fuentes de elefante. La de la plaza, igual.
      - [x] Nidos de los pingüinos: parecen botones. Leones: una cueva o roca alta para tumbarse. Hecho para el zoo grande; Aprobado por David el 28.
            El león ya sube a su roca (`trepar.spec.ts`); arriba se sienta: tumbado no hay dibujo.
      - [x] Silla de montar del establo: en 3D en el zoo grande (la de píxeles, en el mapa de hoy). Cartel del establo: gallina puesta en el del zoo grande.
      - [x] Postes con flechas y dibujos en los cruces del zoo grande, y claros con sus rincones (casa del árbol, campamento, tobogán, molino). Tres cruces se quedan sin poste: no cabe. Falta que David lo vea.
      - [x] Botones de tienda y mapa: con el dibujo del parque nuevo, en rodajas de madera ([menús y libro](../specs/2026-12-26-menus-y-libro-design.md)). Falta que David los vea.
      - [x] (Hecho también el icono del botón, el 2026-12-29: `CLINIC_ICON` es verde con huella y pasa `guia.test.ts`. Falta que David lo vea.) **Cruz de la clínica: verde con una huella blanca** (decidido por David, 2026-12-25), en la fachada y en todo el juego (`game/src/ui/clinicCross.ts`).
            Hecho el 2026-12-26 en la fachada, la comida, la tienda, el tutorial, el edificio de siempre y el letrero de dentro. **Queda rojo el iconito a píxeles del botón de la clínica**, porque una
            prueba lo exige y David tiene que saberlo antes. Cuando diga que sí, las dos cosas juntas: en `core/guideArt.ts`, un color nuevo en la paleta (`#2e9650`), `CLINIC_ICON` con ese color en
            vez de `l` y una huella blanca; y en `tests/unit/guia.test.ts`, «roja por dentro» pasa a «verde por dentro», mirando el color nuevo en vez de `l`.
- [x] **Acuario por fuera, con forma de cúpula** (David, 2026-12-25): a una niña le pareció feo; hoy es una caja larga con tejado a rayas. Gran cúpula de cristal con el agua y los peces dentro, en el estilo del juego.
      Primero, dos propuestas para que David elija. Los edificios reales son solo referencia: ni copiarlos ni poner sus marcas.
      Más grande que las tiendas y con mucho más volumen, con efecto WOW (David, 2026-12-26): el edificio más grande del zoo, aunque haya que darle más sitio en el mapa.
      Hechas las dos (2026-12-26): cúpula con un tiburón ballena dentro, puesta en el zoo grande, y un pulpo gigante que abraza el cristal. **Elegida la cúpula** (David, 2026-12-26: «mejor así grande, genial»), a ese tamaño.
      - [x] Retoques (2026-12-26): la ballena y el delfín, dentro del foso y medio hundidos; la cola del tiburón ballena, dentro del cristal. Ya no valen: esos animales se cambian por delfines.
      - [x] **Delfines en vez de la ballena, el tiburón ballena y los peces** (David, 2026-12-26): por fuera solo se enseña lo que hay dentro de verdad. Van aparte del edificio, para añadir otros el día
            que haya más animales. Dentro del juego y mirados en pantalla: `laminas/acuario-en-el-juego.png` (repo privado). Falta que David los vea.
      - [ ] El edificio del mapa de hoy (vista nueva, apagada) aún enseña peces en las ventanas redondas: se quitan si ese mapa llega a encenderse con la vista nueva.
- [x] **Una segunda cúpula en el zoo grande:** era un banderín azul que al ondear se dibujaba como el acuario. Arreglado el 2026-12-26, con su prueba (`parque3d.spec.ts`).
- [x] **Franja azul oscura a la derecha del puente de la entrada:** cambiada por una sombra suave en `suelo_grande.py` (repo privado), con el parque vuelto a montar.
- [x] **Cambios de David a las jaulas grandes** (2026-12-26). Leones y patos, aprobados.
      Hechas y puestas en el zoo grande (2026-12-26). **Aprobadas por David** (2026-12-26): `laminas/propuestas/jaula-grande-*.png`.
      - [x] Sabana: menos simétrica, y acacias más altas que las jirafas para que coman de ellas.
      - [x] (Hecho, `17b7569`; aprobado por David el 2026-12-28.) Jirafas: el gesto de comer de lo alto (coger hojas con la lengua y masticar con la cabeza arriba). Dónde cuelgan las ramas, en `repisas.json` → `ramas`.
      - [x] Elefantes: la charca a la izquierda en una jaula y a la derecha en la otra, con formas distintas.
      - [x] Cerdos y ovejas: más cosas.
      - [x] (Hecho, `599e61e`; aprobado por David el 2026-12-28.) Ovejas que suben a la loma y a los fardos: las repisas están medidas; falta el código, y ver cómo se acarician estando arriba.
      - [x] Caballos: la silla de montar cerca de la entrada, en 3D.
- [x] **Ojos de los elefantes:** A, confirmado por David tras verlos junto a los A2 (2026-12-26).
- [x] **Al crecer el zoo, ningún niño pierde sus avances** (David): monedas, animales, jaulas abiertas y todo lo guardado. Con pruebas que abran partidas de versiones publicadas.
      Pruebas hechas (32 partidas escritas por el código de ocho versiones, y una de la 1.1): pasan con el mapa de hoy y con el nuevo en borrador. Abiertas también dentro del juego con el mapa grande (`mapa-grande.spec.ts`).
- [ ] **Charca de los elefantes** (David): mucho más grande, para que se mojen dentro.
- [x] **Ojos de los elefantes** (David): los A, pequeños y dulces. Rehechas las hojas de los cuatro y los dos carteles, y puestos en el juego (2026-12-26).
- [x] (Hecho, `2834581`; aprobado por David el 2026-12-28.) **Cabras** (David): relieve de montaña para que suban, mirando cómo es en los zoos, y una cueva que parezca una cueva.
      Dibujadas y montadas en su jaula. Ya suben (zoo grande, apagado): spec `2026-12-25-trepar-y-jugar-design.md`.
- [x] (Hecho, `2834581` y `c399fdc`; aprobado por David el 2026-12-28.) **Pandas** (David): bambú y cosas para jugar y subirse, mirando cómo son sus jaulas en los zoos.
      Dibujadas y montadas en su jaula. Ya suben a las tarimas, cruzan el tronco, se columpian y empujan la pelota. Misma spec.
- [x] (Hecho, en el zoo grande; aprobadas por David el 2026-12-28.) **Cascadas de panteras y pingüinos** (David): quedan feas; mejor agua. La de las panteras acaba en un río, no en un charquito; la de los pingüinos empieza raro por arriba.
      Agua rehecha y dos bocetos en movimiento (2026-12-25); riscos dibujados y agua con espuma. Hechos también el final del río, que se mete en una roca, y el tobogán, mayor y hasta el agua. Falta que David los vea.
      La puerta y el cartel, donde están. Dibujado y simulado con los cinco el 2026-12-25; falta ponerlo en el juego.
- [ ] **Originales de Blender:** script y `.blend` de cada animal (hechos los 53) y de cada pieza del parque. Volver a sacar los de lo que cambie.

## Después de los animales, por orden

- [ ] **Repaso de bocas de todos los animales** (David, 2026-12-25), al acabar los elefantes: mirar ampliados, en las 13 especies que quedan además de las gacelas,
      todos los gestos con la boca abierta (saltar, bostezar, estornudar, comer, asco, contento, malito, gesto propio), de lado, en diagonal y de frente. Que la
      quijada, la lengua o los dientes no se salgan de la cara. Una lámina por especie para David, y arreglar lo que salga.
  - [x] Sacadas las 16 láminas ampliadas el 2026-12-26 (repo privado, `art-work/bocas/laminas/`). Miradas por Claude el 2026-12-28; David, el mismo día: «arreglar todos, quedan muy mal». Va en el bloque 1 de «Cambios pedidos» de `docs/historico/2026-12-31-estado-2.14.0.md`. El 2026-12-29 aprobó cinco de las seis corregidas; la lengua de los cerdos, rehecha ese día, puesta para que la juegue, sin su visto bueno.
  - [x] **Caballos y cebras, ya visto que les pasa:** al relinchar y al ladrar, casi de perfil, el rojo de la boca y la lengua se adelantan un poco al morro.
  - [x] **Visto el 2026-12-28:** lo mismo al comer y al bostezar (caballos y cebras), en las cabras (la boca es un recorte que asoma por debajo de la barbilla) y en las jirafas al comer; leve en ovejas y cerdos. Bien: leones, panteras, elefantes, pandas, patos, pingüinos, gallinas y gallo.
  - [x] **Corregidas las seis especies el 2026-12-28:** cabras (171 dibujos), cerdos (155), ovejas (133), caballos (288, trote incluido), cebras (77) y jirafas (75). La boca se abre en la propia cara. Cómo quedó cada una, en `docs/historico/2026-12-31-estado-2.14.0.md`, bloque 1.
  - [ ] Que David vea las láminas nuevas y diga si valen.
- [x] **Memoria:** medir con el zoo completo y soltar las hojas que no se usan. Programado el 2026-12-25: de 409 a 173 MB parado y de 409 a 234 recorriendo el zoo (punto 5 del plan de detalle).
  - [x] Sus pruebas de juego: pasan las de todos los animales menos la de Churro en el baño, que ya fallaba antes (apuntada abajo).
  - [x] Soltar también las de comer de los leones (30 MB): hoy se cargan al arrancar.
- [ ] **Parque nuevo, diseño** (lo que más le preocupa a David, 2026-12-25: que quede «chulo y bonito»): mirar qué decoración tienen por dentro los zoos y
      parques de verdad, inventario completo (bancos, papeleras, fuentes, quioscos, señales…) y guía de estilo en `2026-12-25-parque-3d-inventario.md`.
- [x] **La vista del parque:** David elige el 2026-12-25 la **B, la más tumbada** (suelo al 68 %), viendo la misma escena de tres formas. Ya funciona en el juego, apagada (`?vista=b` en desarrollo).
  - [x] Encenderla para todos, a la vez que el suelo y las vallas nuevos. Antes: verla en el móvil de David, y contarle que tres pruebas (cebras, gacelas y jirafas) tienen que medir con `zoomX`.
  - [ ] Mirar en pantalla la mano del tutorial y los corazones con la B.
- [ ] **Los bancos y todo lo que tenga frente, junto al camino y mirándolo** (lo corrige David el 2026-12-25). Hecho en las láminas; al construir, comprobarlo en el mapa entero con `mirar.py` (repo privado).
- [x] **Estilo aprobado por David para todo el parque** (2026-12-25), viendo la entrada, la plaza y la sabana. Con la vista B: tres láminas y dos muestras en movimiento, entrada y cascada (repo privado, `estilo-b-*`).
- [x] **Cada cosa, junto a su camino y mirando hacia él** (David, 2026-12-25): bancos, carritos, papeleras, tableros… Quien se siente mira al camino. Ninguno suelto en mitad del césped.
- [ ] **La cascada, con más fuerza** (David, 2026-12-25): el agua que cae se ve plana; el resto, «espectacular». Lo mismo en las otras cascadas del parque.
- [ ] **El río y el parque, con vida propia** (lo pide David): que el río lleve corriente, no solo brillos; viento, cascada, fuente y bichitos. El viento, en el mismo sentido para árboles, flores y todo lo
      demás; los animalitos del agua nadan o flotan de verdad; la cascada cae sin parar, con espuma. Muestras hechas el 2026-12-25; falta que David las vea y medirlo en el móvil.
- [x] **Pasar el juego a la vista B, antes de poner piezas:** posiciones, toques, joystick, cámara y pruebas. Las partidas viejas siguen valiendo. El cómo, en `2026-12-25-parque-3d-design.md`.
- [x] **Parque nuevo, tres láminas para David antes de construir:** entrada con arco y puente, plaza y una jaula con su rincón. Hechas el 2026-12-25 con la vista A (repo privado, `art-work/parque-3d/laminas/estilo-*.png`); falta que David las vea.
- [x] (Hecho el 2026-12-29; el saltito al acercarse, el 30.) **Tableros con el mapa** (idea de David, 2026-12-25): repartidos por caminos alejados entre sí, para el niño que no ve el icono de arriba. Al tocarlos sale
      **el mismo mapa que con el botón**, sin añadirle nada. Con sus estadísticas.
- [x] (Hecho el 2026-12-26, falta que David lo vea: es la cabeza.) **El mapa, con el diseño nuevo del parque**, y en él la cuidadora nueva en pequeño (la cabeza o algo de cuerpo) en vez de la muñequita de ahora, para saber
      dónde está el niño.
- [x] **Parque nuevo, exterior:** caminos curvos, estanque con puente, arco de entrada, árboles, farolas, papeleras, fachadas, carteles y mapa. Vivo: agua, viento,
      flores y bichitos. Cada jaula, en su sitio de hoy. En el juego desde el 2026-12-25, apagado (`?vista=b`); «El exterior en el juego» en la spec del parque.
  - [ ] Que David lo vea, y medirlo en su móvil.
  - [x] Volver a colocarlo todo cuando entre el mapa del zoo grande: el código vale, los sitios no.
  - [x] Encenderlo para todos (`GROUND_RATIO` en `core/vista.ts`), con los interiores ya puestos.
- [ ] **Parque nuevo, recintos:** todas las jaulas con el mismo estilo. En el establo, que los caballos no tapen a las gallinas en la puerta.
  - [x] Dibujadas y montadas las doce por dentro (2026-12-25), fuera del juego. Falta que David las vea.
  - [ ] Elefantes: que se bañen en la charca grande, de uno en uno. Chapotear y revolcarse ya están dibujados; falta que usen esa charca y el agua de delante que les tape las patas.
  - [x] (Hecho el 2026-12-29; falta que David lo vea.) Cartel de la sabana con jirafa, cebra y gacela (sí de David, 2026-12-28).
  - [ ] Ponerlas en el juego, después de la vista B («Los recintos por dentro» en `2026-12-25-parque-3d-design.md`).
- [ ] Foto del zoo entero para el histórico del mapa, al acabar el parque.
- [x] **Luna, la perrita, en 3D** (2026-12-26): aprobada por David y puesta en el juego ([spec](../specs/2026-12-26-luna-3d-design.md)).
  - [ ] Pasar `luna3d` y `luna` en la tanda final de pruebas de juego, y que David la vea en el móvil.
- [ ] **Interiores:** tienda, clínica y acuario, cada uno en su sesión. Decoración nueva, toda con Blender (David, 2026-12-25). Spec: `2026-12-25-interiores-3d-design.md`.
  - Spec escrita (2026-12-25): [interiores](../specs/2026-12-25-interiores-3d-design.md). Valen sus seis recomendaciones, salvo lo que cambia David el 28.
  - [x] **Rehacer las tres salas** (David, 2026-12-28): parecen 2D; misma perspectiva que el parque, con una muestra antes. Camillas, báscula y pedestales más grandes, ventanas de verdad,
    otros pósters y peluches, y pecera como un mar vivo. Lista completa en la spec › «Cambios de David al verlos en el juego».
  - [x] **Tienda** (2026-12-26): dibujos aprobados por David y código montado, con `?vista=b`. Falta lanzar sus pruebas de juego y que David la vea en el móvil.
    Luna, también en 3D desde el 2026-12-26. El delfín ya tiene retrato para su peana.
  - [x] **Clínica** (2026-12-26): código montado con `?vista=b`, dibujos buenos puestos y sus tres pruebas de juego pasadas (con los de muestra). Vista por David el 28, con cambios.
  - [x] **Acuario** (2026-12-26): sala, pecera, juguetes y los cuatro delfines montados con `?vista=b`; delfines también en el libro y la tienda.
    Falta que David lo vea, lanzar `acuario3d.spec.ts`, pasar los delfines a grises (David, 2026-12-28; los textos no cambian) y medir la memoria en el móvil.
    En el zoo pequeño, el medallón del libro sigue con el edificio antiguo.
  - [x] Mirar cómo son las tiendas de verdad: recuerdos, estanterías y cartelería.
  - [x] **Cruz de la clínica por dentro:** verde con huella, en el farolillo de la pared (2026-12-26).
  - [x] Pósters de los animales que ya se tienen: la tienda va creciendo con el zoo.
  - [ ] Animaciones pequeñas dentro.
  - [ ] Muy visual: muchos niños no leen. Texto, solo de adorno y nunca necesario.
- [x] **Delfines y acuario:** decidido por David el 2026-12-26: mismos cuatro y mismo juego, con dibujos nuevos.
- [x] **Monta en 3D de la cuidadora** (David la pide el 2026-12-25; hecha el 2026-12-26, `2026-12-25-monta-3d-design.md`): el caballo montado es el mismo que suelto. Aprobada por David el 28.
- [x] **Visitantes montados en 3D** (2026-12-26), con la vista nueva. Con la de siempre siguen sobre el caballo de siempre.
- [x] Ardillas y pavos reales del parque, en 3D (2026-12-26). Aprobados por David el 28, salvo los ojos del pavo. Falta pasar `pavos-ardillas-3d` en la tanda final.
- [ ] Atardecer y luciérnagas.
- [x] **Visitantes en 3D:** David pide el 2026-12-25 empezarlos ya. Spec: [visitantes](../specs/2026-12-25-visitantes-3d-design.md). El código está hecho (2026-12-26). Dibujos rehechos el 2026-12-26 con las cejas y las pestañas que pidió David, importados y mirados en el juego el 2026-12-28 (cejas de la niña del gorro de oso, bien; a la mujer del velo le asoma la oreja por detrás del borde, solo se nota ampliado). David aprueba el 2026-12-28 las caras, las cejas y cómo andan. Pide boca como la del resto para `cuidador-bajo`, `grupo-nino`, `grupo-hombre` y `mayores-el`, y ajustar el velo de `laila`. Faltan: esos cambios y lanzar `visitantes3d.spec.ts` en la tanda final.

## Para las pruebas finales

- [x] (La prueba mira sin parar desde `1914c84` y pasa, `docs/historico/2026-12-31-estado-2.14.0.md`. Verlo reír a ojo, con lo de probar en el móvil.) **Churro en el baño:** su prueba (`cerdos3d.spec.ts`) falla porque la risa dura un instante y no llega a verla. Que mire sin parar, como la de los
      elefantes, sin dejar de exigir que se ría. David lo deja para el final (2026-12-25); comprobar también a ojo que se ríe.
- [ ] Tanda completa de pruebas de juego con todos los animales (lista en el plan, «Tanda final completa»), incluidas limpieza, montar y visitantes.
  - Por la clínica en 3D (2026-12-26), sin pasar con el código nuevo: `cuidados`, `leon3d-malito`, `sasha-malita`, `cruz-enfermo` y `tienda3d` (usa `Room3d`, que ha cambiado un poco). Se cortaron a medias, sin resultado. `clinica3d` sí pasó, sus tres casos, con los dibujos de muestra.
- [x] (2026-12-25) Elefantes: zona de toque y carita con el tamaño nuevo. Bien las dos.
- [ ] Baño en pantallas muy bajas: el letrero del cacahuete roza las orejas.
- [ ] En el móvil de David: memoria y fluidez, que las rayas de las cebras no parpadeen y que las jirafas se vean nítidas.

## Visitantes (David, 2026-12-28)

- [x] (Hecho y aprobado por David el 2026-12-29, `3450819`.) Dos niños más: de 26 a 28. Detalle en `docs/historico/2026-12-31-estado-2.14.0.md`, bloque 1.

## Cambios de las piezas pequeñas (David, 2026-12-28)

- [ ] Conejo vivo y animado, tirita sin venda, caritas sin borde perdido, las dos manos y el candado abierto. Spec: `2026-12-26-todo-nuevo-design.md` › «Cambios de David al ver las piezas».
- [x] Pavo con la cola abierta: ojos abiertos al empezar.
- [x] Miga y Kiko no parecen de verdad: rehacerlos, con muestra antes para David. Spec: `2026-12-24-animales-3d-design.md` › «Cambios de David al ver los animales juntos».

## Cambios del parque (David, 2026-12-28)

- [x] Los animales antiguos no salen en ningún momento, tampoco mientras cargan los nuevos (2026-12-29; falta que David lo vea). Queda el libro, en el bloque 5.
- [x] Un solo poste de flechas en el cruce de encima de los leones (2026-12-29; falta que David lo vea).
- [x] Cartel de la sabana con jirafa, cebra y gacela (2026-12-29; falta que David lo vea).
- [ ] Más adelante, no en la 2.14.0: que los animales suban también al tocar la montaña o el columpio.
- [x] Aprobados: animales que suben y comen de lo alto, elefantes en barro y agua, cascadas, viento, fuentes, tableros, nidos y carritos.

## Gustos que David todavía no ha dicho

- [x] Kiko: su canto, con los sonidos de los animales, al final de todo (David, 2026-12-28).
- [x] Caballos: ¿vale que se vean encoger al montarlos hasta hacer la monta en 3D? Ya no encogen con la cuidadora; con los visitantes, sí.
- [x] Colores y detalles inventados, y tamaños de pandas, Pío y panteras: bien, menos Miga y Kiko (David, 2026-12-28).
- [x] Parque: David contestó el 2026-12-25. Curvas suaves, setos y árboles en vez de muro, mucha más vegetación, río y cascada solo para mirar, «Zoo Esponji» en el arco
      igual en todos los idiomas y bichitos que no se tocan (spec `2026-12-25-parque-3d-design.md`).
- [x] Móvil de prueba: un Samsung A52 (David, 2026-12-28). Lo que hay que mirar en él, en `docs/historico/2026-12-31-estado-2.14.0.md` › «Por ver en el A52».

## Versión 2.14.0 (apuntado antes del 3D)

El detalle de cada cosa está en `2026-12-23-version-2-14.md` y en `2026-12-23-arreglos-2-14.md`; aquí, solo para no olvidarlas.

En marcha desde el 2026-12-25, en su propia sesión: specs y planes de carteles y mejoras para quien no lee, repaso de los arreglos y año del copyright.

**Con prisa**
- [ ] **Cambiar la cuenta de AdMob:** Google revisa la cuenta y la app antes de servir todos los anuncios. El primer paso es de David: preguntar al soporte. **2026-12-28:** lo tiene pendiente; se sigue con la de ahora y se le recuerda cuando diga de compilar para producción.
- [x] (2026-12-25; la web, sin publicar) **Año del copyright:** «© 2026-2027» en los 18 idiomas, la privacidad y la web.
- [x] Visto bueno de David al plan de los arreglos.

**Novedad**
- [x] (Hecho el 2026-12-29, `83ac04b`, con el del acuario; falta que David lo vea.) **Carteles de los recintos y de zona:** al tocarlos se abren las páginas del libro de sus animales, con su recuento. Falta también el cartel del acuario. **Aprobado el 2026-12-28:** el del acuario, junto a la puerta.
- [x] (Hecho el 2026-12-29, `83ac04b`; falta que David lo vea.) **Libro sin números de página** en ningún sitio (David, 2026-12-28).

**Fallos**
- [x] Sasha no se ponía malita nunca. Falta que David la vea.
- [x] (Hecho el 2026-12-26, `825f016`; comprobado el 2026-12-30: `Pens.startRides` pide `isRideable`, y pasa `caballoMalito.test.ts`.) Los visitantes pueden montar un caballo malito.
- [x] (Hecho el 2026-12-26, `825f016`; comprobado el 2026-12-30: durante esa lección se para el reloj de las enfermedades, y pasa `caballoMalito.test.ts`.) Si un caballo se pone malito en la lección de montar, la lección se queda parada.
- [x] (Hecho el 2026-12-26, `f0da5ad`; comprobado el 2026-12-30: pasa `cuidadosTamano.test.ts`.) Al cambiar el tamaño de la ventana, la cura y la limpieza empiezan de cero.
- [x] (Hecho el 2026-12-26, `b4a918a`; comprobado el 2026-12-30: salen al volver a abrir el juego, y pasan `openWindows` y `analyticsEvents`.) Tres avisos de estadísticas no salen si se cierra la app con el plano, la tienda o el libro abiertos.
- [ ] Pruebas que a veces fallan: `zoo-grande` («sin comprar las ovejas…») y `cuidados` («comer con un malito…»): repetirlas con el PC libre.

**Manejo, para quien no lee**
- [x] (Hecho el 2026-12-29, `2335658`; comprobado el 2026-12-30: con huellas, la mano va a la siguiente; si no se ve ninguna, al botón, que las vuelve a sacar. Pasa `sinLeer.test.ts`. Falta que David lo vea.) La mano sigue señalando el botón de la tienda cuando ya hay huellas.
- [x] (Hecho el 2026-12-29, `2335658`; falta que David lo vea.) Animales que se paran al acercarse la cuidadora, para poder tocarlos.
- [x] (Hecho el 2026-12-29 con las siete peanas, `ad4beea`: quien ahorra 2.000 monedas lo ve. Falta que David lo vea.) El acuario no sale en la tienda hasta casi el final.
- [x] El tablón solo se abre al tocarlo. El rediseño sin letras quedó fuera por decisión de David.
- [x] (Hecho el 2026-12-29 con las huellitas, `2335658`; falta que David lo vea.) El «Tienes 1 de 5» de la tienda no se entiende sin leer.
- [x] (Hecho: al salir de la tienda se abre el mapa y parpadea su recinto, `mapa-compra.spec.ts`; falta que David lo vea.) No se ve adónde va el animal recién comprado.
- [x] (Hecho: lleva fondo, `a81fa47`, y los precios del parque no asoman debajo, `3568fca`; falta que David lo vea.) El contador de monedas se confunde con lo que tiene detrás.

**Publicación:** David decidió incluir el 3D en la 2.14.0.

## Cuando todo lo demás esté hecho (David, 2026-12-28)

Aprobado, pero no se empieza hasta que el juego entero esté bien. Cada cosa, con su spec, sus estadísticas y sus pruebas.

- [ ] **Sonidos de los animales**, el canto de Kiko incluido. Propuesta: bajitos, solo cerca de la cuidadora y callados con el sonido quitado. Antes, mirar cuáles suenan ya.
- [ ] **Papelera** que mastica y eructa bajito.
- [ ] **Prismáticos** que llevan la vista hasta un animal y vuelven.
- [ ] **Fuente** donde Luna bebe.
- [ ] **Tobogán y columpio** para la cuidadora.
- [ ] **Carrito** que regala un helado de adorno; decidirlo junto con la heladería de la votación.

## Guardado de partidas (revisión de Astra, 2026-12-28; arreglado el 2026-12-29)

Pedido por David el 29: «lo vital es no perder la partida anterior guardada o perder monedas o avances». Cómo quedó, en la [spec](../specs/2026-12-29-guardado-seguro-design.md); los tres fallos estaban ya en la 2.13.0.

- [x] **Si falla la lectura al abrir** ya no se guarda encima: se reintenta, se sigue con la copia y donde no se ha podido leer no se escribe.
- [x] **Un solo dato malo** ya no tira la partida: se usa la copia o se salva dato a dato. Lo dañado se guarda aparte y no se pisa.
- [x] **Si no se puede guardar,** se reintenta solo, y hay dos copias en dos sitios del móvil.
- [x] Contador de monedas descomunal, y pruebas con páginas reales del libro, compras recién hechas y cada cantidad de animales.
- [x] (Pasada el 2026-12-29, `docs/historico/2026-12-31-estado-2.14.0.md` › Tanda entera.) Lanzar `guardado.spec.ts` (guardar y reabrir, también en el zoo grande) en la tanda final.
- [ ] Probarlo en el A52: [pasos](2026-12-29-guardado-seguro.md).
- [x] **La copia automática de Google se queda encendida** (David, 2026-12-29).
- [x] **Corregir los textos de privacidad** en español e inglés dentro del juego y en el código de la web.
- [ ] Publicar el cambio en la web, trasladado al [plan de la 2.15.0](2027-01-01-version-2-15.md).
- [ ] **Repasar la ficha de Play** por lo mismo (David, 2026-12-29), sobre todo «Seguridad de los datos».
- [x] **Sin sitio para guardar no se juega:** pantalla en la portada, publicada en la 2.14.0. La comprobación en un móvil queda en el [plan de la 2.15.0](2027-01-01-version-2-15.md).
- No se arregla, por decisión de David (29): el premio de una cura, un baño o un anuncio si se cierra justo en medio.

## Ideas para más adelante (David elige)

- [ ] Animales que se escapan (votación, idea de Jose).
- [ ] Heladería para los visitantes (votación, idea de Susana).
- [ ] Entrada con taquilla: spec escrita, sin aprobar.
- [ ] Día y noche.

## Mantenimiento y fuera del juego

- [ ] Capacitor 9 y AGP 9, en un bloque propio y con prueba en el móvil.
- [ ] Descarga más pequeña: imágenes en WebP sin pérdida y quitar `music.mp3`. Medir antes, contando los dibujos en 3D.
- [x] Tráileres nuevos para la web y el kit de prensa, publicados el 31-12.
- [x] Ficha de Play: capturas nuevas del juego en 3D, publicadas el 31-12.
- [ ] Próxima votación de la comunidad.
