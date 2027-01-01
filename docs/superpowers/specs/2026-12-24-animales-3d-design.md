# Animales en 3D, por especies (spec)

**Estado: publicado en la 2.14.0.** Se estrenó con el zoo grande y los dibujos de todo el parque. Las notas fechadas recogen la preparación.

El diseño sigue a la [prueba del león y la leona](2026-12-24-prueba-leon-3d-design.md). David lo aprobó el 2026-12-24. Los dibujos se guardan en el repositorio privado.

## Qué se quiere y por qué

Que los animales del zoo pasen a 3D con el estilo de los leones, que se comporten **como el animal de verdad pero con
gracia**, y que un niño reconozca a cada uno por lo que cuenta su página del libro. Primero las cabras; David las ve y,
con su sí, siguen las demás especies sin esperarle.

**No entra:** tienda, libro y carteles (siguen con el dibujo de siempre), montar a caballo en 3D (aparte, al final),
cambiar el mapa, ni textos nuevos.
**Sería un fracaso** aunque funcione: animales que solo cambian de color, un pingüino como un león, o un juego pesado.

## Formas de hacerlo

| Forma | A favor | En contra |
|---|---|---|
| **Una sesión por especie, una detrás de otra** (elegida por David) | Mismo cuerpo para toda la especie, contexto pequeño, PC tranquilo | Más lenta que en paralelo |
| Una sesión por animal | Más mimo a cada uno | Repite cinco veces el mismo cuerpo; gasta más |
| Varias a la vez | Más rápida en teoría | Blender ya ocupa los 4 hilos del PC; tocarían los mismos archivos |

## Reglas para todas las especies

1. **Primero se investiga.** Cada sesión busca en al menos dos fuentes serias (zoológicos, manuales veterinarios,
   universidades), leídas en su página, cómo anda, come, bebe, descansa, juega y se rasca ese animal, y cuánto mide. Lo
   apunta con enlaces en `art-work/<especie>-3d/COMPORTAMIENTO.md` (repo privado): qué hace de verdad → cómo se
   exagera para que haga gracia → nombre del gesto. Lo de la tabla de abajo es el punto de partida, no la prueba.
2. **Gestos:** los de todos (parpadear, guiñar, rascarse, estornudar, bostezar), **al menos tres propios de la especie**
   y uno propio de cada animal, sacado de su texto del libro. El andar también es el suyo. Nunca asustan ni hacen daño.
3. **Al comer** adopta la postura de su especie (agachar la cabeza, trompa, cuello…), sigue la comida, abre la boca,
   mastica a su manera, pone cara de asco y se alegra con su favorita.
4. **Agua:** el animal que tiene agua en su recinto se acerca a la orilla y bebe a su manera; los que nadan, nadan. Las
   cabras, los leones y las ovejas no tienen agua en su recinto: no beben. No se añade agua al mapa.
5. **Malito** (cualquiera): ojos caídos, cabeza baja, respiración lenta, algún estornudo. Al comer, en la clínica y al
   curarlo; curado, alegría.
6. **Barro y baño:** solo cerdos y elefantes se manchan. Sus dibujos de baño van de frente, por los dos lados y por el
   culete, con y sin barro; el barro se va al cepillar.
7. **Diferencias:** color, forma, tamaño y un rasgo que se reconozca a 20 px de alto sin leer.
8. **El cuerpo mira hacia donde anda, también en diagonal** (lo pidió David el 2026-12-24). La hoja del recinto lleva cinco vistas
   de andar y de pie: de frente, de lado, de espaldas, `bajando` (45°) y `subiendo` (135°); la derecha es la izquierda del revés.
   Vale para **todas** las especies.
9. **Sin dibujos 3D, todo sale como siempre.** Nada durante el tutorial. Al tocar o andar, el gesto se corta.
10. **Estadísticas:** ninguna nueva; no hay nada nuevo que tocar ni comprar, y dar de comer, bañar y curar ya se cuentan.

## Tamaños

Alto en el parque, de pie, en px del mundo. El tamaño real exacto no cabe (una jirafa mediría ocho gallinas), así que
se guarda **el orden** y se acercan los extremos: `alto = 26 × (metros / 1,2)^0,65`, con el león en 26, como ya está.
Los metros son el alto que se ve (cabeza incluida) y son aproximados: cada sesión confirma los suyos y avisa si cambia el orden.

| Animal | Metros | Px | | Animal | Metros | Px |
|---|---|---|---|---|---|---|
| Jirafa | 5,0 | 74 (66 y 8 más de cuello) | | Gacela | 0,85 | 21 |
| Elefante africano | 3,2 | 49 | | Pantera | 0,8 | 23 |
| Elefante asiático | 2,75 | 45 | | Cabra | 0,8 | 20 |
| Caballo | 2,2 | 39 | | Oveja | 0,8 | 20 |
| Cuidadora (ya hecha) | 1,65 | 36 | | Cerdo | 0,7 | 18 |
| Cebra | 1,9 | 35 | | Pingüino | 0,65 | 17 |
| Panda | — | 28 | | Gallo | 0,5 | 15 |
| León (ya hecho) | 1,2 | 26 | | Gallina, pato | 0,4 | 13 |
| Leona (ya hecha) | 1,05 | 24 | | Pío (patito) | — | 9 |

El panda va a 28 a propósito: David quiere que el oso se vea más grande que el león. Las crías y pequeños (Jose,
Chispa, Pipa, Hielo) miden un 75 % de su especie. La zona donde se toca no encoge. Al comer, bañar y curar, todos
salen grandes, como ahora. Los delfines viven en su pecera y se miden al llegar a ellos.

## Punto de partida por especie

| Bloque | Animales y su rasgo (libro) | De verdad → en el juego |
|---|---|---|
| 1 Cabras | **Gordi** crema, redonda, saca un calcetín de la boca; **Nube** blanca, siesta al sol; **Galleta** canela, salta más alto; **Tolón** gris, barba y campanita que sacude; **Chispa** oscura y pequeña, saltitos sin parar | Brincos de lado, ponerse a dos patas y dar un topetazo al aire, rumiar de lado, levantar el labio, «beee» |
| 2 Leones | Bills y Sasha | Solo lo que les falta: malitos |
| 3 Panteras | **Noche** negra, sale disparada; **Sombra** se tapa y se asoma; las dos, ojos verdes | Agazaparse, estirarse, lavarse con la pata, beber de su cascada a lengüetazos |
| 4 Pandas | **Mochi** come bambú y duerme; **Pompón** volteretas; **Jose** cría de manchas grises | Comer sentado con las manos, rascarse la espalda, rodar |
| 5 Patos | **Cuac** blanco; **Charco** cabeza verde; **Pluma**; **Remo** nada rápido; **Pío** pequeño, detrás de Cuac | Nadar, meter la cabeza con el culete arriba, sacudirse, andar a tumbos |
| 6 Ovejas | **Lana**; **Bolita** redonda y tostada; **Trueno** negra y miedosa; **Algodón** suave; **Rizos** gris con caracoles | Pastar, seguirse, saltito, sacudir la lana |
| 7 Cerdos | **Rosita**; **Morrito** morro grande; **Trufa** melocotón presumida; **Bellota** marrón; **Churro** negro, ronca | Revolcarse en el barro, hozar, mover el rabito, rascarse el culete |
| 8 Caballos | **Canela**; **Lucero** estrella en la frente; **Tizón** negro; **Mancha** patas blancas | Relinchar, resoplar, espantar moscas con la cola, escarbar |
| 9 Gallinas y gallo | **Pepa** pone un huevo; **Clo** naranja; **Miga** blanca y esponjosa; **Kiko** canta | Picotear, escarbar, baño de polvo, cabeza adelante y atrás al andar |
| 10 Pingüinos | **Pingu**; **Copito** regala piedrecitas; **Frac** elegante; **Tobogán** se tira de barriga; **Hielo** pequeño y azulado | Andar bamboleándose, deslizarse, aletear, nadar |
| 11 Jirafas | **Lola**; **Pecas** manchas oscuras, lengua azul | Abrir las patas para beber, lengua larguísima |
| 12 Cebras | **Raya**; **Zigzag** rayas chocolate | Revolcarse en el polvo, enseñar los dientes, cocear al aire |
| 13 Gacelas | **Brisa**; **Salto**; **Miel** clara; **Pipa** pequeña | Botar con las cuatro patas tiesas, mover la cola |
| 14 Elefantes | **Tembo** orejas enormes; **Kali** se echa tierra; **Raja** ducha a quien pasa; **Mali** marrón, pela plátanos | Beber y ducharse con la trompa, levantarla, abanicarse; africano y asiático con sus orejas y lomo propios |
| 15 Delfines | **Burbuja**, **Ola**, **Perla**, **Sam** | Se decide con David al llegar al acuario |

## Cómo entra en el juego

- Una pieza común sustituye al código propio de cada especie: qué gestos tiene cada una son **datos**.
- Hojas por animal: `<look>-paseo`, `<look>-comida` y `<look>-cuidado`, en **WebP** (medido: las del león pasan de
  3,3 MB a 0,6 MB por animal). Se compara a tamaño de juego antes de dar la calidad por buena.
- Se cargan al hacer falta, no todas al arrancar: las de paseo, las de los animales que tiene el niño; las de comida y
  cuidado, al abrir su pantalla. Mientras llegan, se ve el dibujo de siempre.
- Una biblioteca común de Blender (luces, cámara, colores, ojos) para que todos parezcan de la misma película.

## Lo decidido por David el 2026-12-24

- **Una sesión nueva de Opus 5.6 por especie, de una en una.** La sesión principal escribe el detalle, lanza, revisa y enseña.
- **Orden mandado:** leones malitos (hecho) → panteras (hecho) → pandas (hecho) → patos (hecho) → ovejas (hecho) → cerdos (hecho) → caballos (hecho) → gallinas y gallo (hecho) →
  pingüinos (hecho) → jirafas (hecho) → cebras (hecho) → gacelas (hecho) → elefantes (hecho). **Todas seguidas, sin parar entre ellas:** al acabar una se revisa, se le enseña y
  se abre la siguiente. Los delfines se hablan con él al llegar.
- **Las pruebas de juego largas, al acabar todos los diseños.** Por especie, lo mínimo: tipos, unitarias de lo tocado y una prueba de juego de esa
  especie, de 3 casos como mucho; ninguna de otros animales. No se quita ni se cambia ninguna; las que quedan, en la «Tanda final» del plan.
- **Pandas, aprobados. Panteras, rehechas** (2026-12-25): eligió la propuesta «cachorrona», de cabeza grande, ojos enormes y cuerpo liso.
- Parecidos al animal real, investigados, y graciosos; que se note quién es cada uno; tamaños proporcionales.
- Diagonales en todas las especies y en la cuidadora (hecho). **Sasha también enferma** (hecho, aquí y en `feat/release-2.14.0`).
- **Después de los animales, el parque** en el mismo estilo: cada jaula donde está hoy, caminos curvos, estanque con puente y arco, piezas
  de Blender reutilizables y un parque vivo (agua, viento). Boceto aprobado; falta su diseño escrito, que David aprueba antes de construir.
  Primero una muestra que prueba en su móvil, luego el exterior y una sesión por jaula.
- **Después, en sesiones nuevas:** Luna y los interiores (tienda, clínica, acuario). **Los visitantes, lo último de todo.**

## Cuándo se para

- Al acabar las cabras, hasta el sí de David (dado). Entre especies ya no se para.
- Si la semana de uso llega al 90 %, o un bloque pasa de 3 horas: se apunta lo que queda y se avisa.
- El peso del arte 3D no pasa de 40 MB en total; si va camino de pasarse, se avisa antes de seguir.

## Cambios de David al ver los animales juntos (2026-12-28)

Tamaños y colores, bien. Dos no: «no parecen de verdad».

- [ ] **Miga:** que sea una gallina sedosa. Lo que se ve hoy (lectura de Claude): bolas de algodón pegadas y un gorro de bolas en la cabeza. Propuesta: cuerpo de una pieza con plumón fino, copete suelto, ala y cola que se distingan.
- [ ] **Kiko:** que sea un gallo. Lo que se ve hoy (lectura de Claude): cuerpo liso, como de plástico, con los colores a bloques y la cola de tiras planas. Propuesta: plumas en el cuello, el pecho y el ala, y cola de plumas curvas con volumen.
- [ ] Mirar fotos de los dos antes, y una muestra para David antes de sacar todas las hojas: recinto, comer, clínica, cura y retrato del libro. Que Pepa y Clo sigan pareciendo de la misma familia.

**Puestos en el juego el 2026-12-29, en todas sus hojas y en el libro, para que David los juegue, sin su visto bueno** (muestra en el repo privado, `art-work/bloque3/laminas/`, `7-miga.png` y `8-kiko.png`): cuatro posturas de cada uno, el retrato del libro y su tamaño en el parque.

- **Miga:** cuerpo de una pieza con miles de hilos de plumón, copete suelto, ala y cola que se distinguen, y pantalones. Los mismos colores y los ojos azules. Por la cara, plumón corto: lisa parecía una careta.
- **Kiko:** plumas una a una: gola dorada, escamas verdes en el pecho, ala con su banda verde y cola de plumas curvas. Cresta de una pieza y la cara roja, como los gallos de verdad. Los mismos colores.
- Pepa y Clo no cambian: mismo pico, ojos y patas que ellos.

El canto de Kiko y los demás sonidos, al final de todo.

## Dudas para David

Contestadas el 2026-12-28, en el apartado de arriba. Se dejan para saber qué se preguntó.

- **Pandas (2026-12-25):** más pequeños, como pidió: al comer y curarse, los adultos al 85 % y Jose al 60 %; sentados, 27, 29 y 20 px. ¿Le valen esos tamaños?
- **Patos (2026-12-25):** Remo es un pato corredor, alto y canela: el libro solo dice que es rápido y la raza se eligió aquí. ¿Le gusta?
- **Patos:** Pío, al comer y curarse, va al 70 % de los mayores, por lo que pidió con Jose. ¿Está bien ese tamaño?
- **Panteras (2026-12-25):** miden 23 px y no 20, casi como la leona (24), porque con la cabeza tan grande el cuerpo quedaba pequeño. ¿Le vale ese tamaño?
- **Ovejas (2026-12-25):** Algodón lleva la cara y las patas marrones, para que de lejos no se confunda con Lana; el libro no dice de qué color las tiene. ¿Le gusta?
- **Ovejas:** van en rebaño: 8 de cada 10 veces, la que echa a andar va hacia donde están las demás. ¿Se ven demasiado juntas?
- **Cerdos (2026-12-25):** Bellota lleva la coronilla oscura con un rabillo, como el sombrero de una bellota; Trufa, pestañas y flequillo. El libro no lo dice. ¿Le gustan?
- **Cerdos:** se revuelcan solos cada minuto y medio o más, y nunca dos en menos de 30 segundos. ¿Se ensucian demasiado a menudo?
- **Caballos (2026-12-25):** Canela lleva las patas de abajo claras y Lucero, oscuras, para que no parezcan el mismo; el libro no lo dice. ¿Le gustan?
- **Caballos:** en 3D miden 39 px y montados van con el dibujo de siempre, más pequeño: se ve encoger al subirse y crecer al bajarse. ¿Vale hasta que se haga la monta en 3D?
- **Gallinas (2026-12-25):** Pepa es crema y Miga, blanca, para que no parezcan la misma; Clo tiene los ojos verdes y la cola marrón. El libro no lo dice. ¿Le gustan?
- **Elefantes (2026-12-25):** ~~¿Quiere que también se revuelquen?~~ Sí, a su manera: hecho el mismo día (ver el bloque 14). ¿Le gustan los pasos y el ritmo?
- **Elefantes:** ~~¿Merece la pena que Mali pele también el plátano que le dan?~~ Sí: hecho el mismo día.
- **Kiko:** su canto es solo un gesto, sin sonido, y no mira la hora. ¿Quiere que se le oiga?
- **Pingüinos (2026-12-25):** Pingu es azul marino con collar amarillo, Copito azul con un montoncito de nieve en la cabeza, Tobogán verdoso con el copete amarillo y Hielo celeste. El
  libro solo habla del traje de Frac y de las plumas azuladas de Hielo. ¿Le gustan?
- **Jirafas (2026-12-25):** Lola lleva pestañas largas y Pecas los ojos verdes; el libro no lo dice. La lengua de Lola es rosa oscura, para que la azul sea solo de Pecas. ¿Le gustan?
- **Jirafas:** David vio el cuello corto y se alargó el 2026-12-25 (`cuello-antes-despues.png`, en el repo privado). ¿Así, o todavía más largo?
- **Jirafas:** al comer, en la clínica y en la cura salen de cuerpo entero con el cuello largo, no solo cabeza y hombros como decía el plan; para que quepan, el cuerpo y la cara salen
  algo más pequeños que antes. ¿Le parece bien?
- **Jirafas:** la hoja del recinto va a 208 px, para que no se vean borrosas; ocupa más memoria. Falta verla en su móvil y decidir si basta con menos.
- **Cebras (2026-12-25):** Zigzag lleva los ojos verdes y las rayas quebradas de verdad; el libro solo dice que son de color chocolate. ¿Le gusta?
- **Cebras:** Raya tiene pocas rayas y gruesas, aunque el libro diga que nadie ha podido contarlas: con más, a su tamaño se volvían grises. En las fotos del juego se leen bien; falta ver
  en su móvil que no parpadeen al andar.
- **Cebras:** la crin es lisa y oscura, sin rayas, para que se distinga del cuello. ¿La prefiere a rayas, como la de verdad?
- **Gacelas (2026-12-25):** Pipa lleva manchitas claras, como un cervatillo, aunque las crías de verdad no las tienen: es para que se lea que es la pequeña. ¿Le gusta?
- **Gacelas:** Pipa va casi siempre con Lola, a un lado y por detrás, así que pasea menos por su cuenta. ¿Demasiado pegada?
- **Prueba cambiada:** la que decía «nadan solo los patos» (`animal3d.test.ts`) ahora dice «los patos y los pingüinos», porque es lo que se ha pedido.

## Cómo quedó

### Bloque 1 — Cabras (2026-12-24)

- Las cinco están en 3D en el recinto, al comer, en la clínica y en la cura. Lo investigado, con sus enlaces, en
  `art-work/cabra-3d/COMPORTAMIENTO.md` (repo privado). Ni beben ni se bañan.
- **Peso:** 1,9 MB las cinco (con las diagonales), unos 0,4 MB por cabra (el tope era 0,8). El WebP a calidad 90 no se distingue del original a
  tamaño de juego. Blender: unos 50 minutos con el PC ocupado, 540 dibujos; las diagonales, 90 más
  en las cabras y 48 en los leones, 8 minutos.
- El gesto propio de cada una es **el primero que hace**, para que se la reconozca pronto; después, al azar con 10–20 s de descanso.
- Galleta sube de verdad: su salto no cabía en el cuadro del dibujo, así que el juego la levanta del suelo (`lift`).
- A mitad de un gesto no echa a andar, y si la cuidadora va a verla lo deja.
- En comida, clínica y cura mide de pie un 5 % más que el dibujo de siempre: con un 25 % los cuernos se metían bajo el cartel.
- `pie-*` lleva un dibujo por vista. Con las diagonales, la hoja del recinto pasa de 64 dibujos a 82 (77 en los leones).
- David dio por buenos el diseño y los movimientos, y pidió que cabras y leones giraran el cuerpo en diagonal: hecho en los siete.
- Las hojas se cargan sin el cargador de la escena, para que cerrar la ventana a medias no deje nada colgado.

### Bloque 2 — Leones malitos (2026-12-24)

- Bills y Sasha se ven malitos en 3D en el recinto, al comer, en la clínica y en la cura, y contentos al curarse. Lo investigado, en
  `art-work/leon-3d/COMPORTAMIENTO.md` (repo privado). **Falta que David los vea.**
- Se reconoce sin leer: nariz colorada con su gota, párpados a media asta, orejas caídas, cabeza hundida y, en Bills, la melena lacia. El
  estornudo se la deja de punta.
- **Sanos siguen igual:** mismos dibujos, `LionLife`, `LionMeal`, tamaño y sitio. Para estar malitos usan la pieza común con `LION_3D`.
- En el recinto y al comer, el malito mide lo mismo que sano; en la clínica y la cura, lo mismo que las cabras (`portraitPlace`).
- **Peso:** las seis hojas de los dos, 1,4 MB en WebP (las cuatro de antes, en PNG, 6,4 MB). Las de malito, 0,2 MB, no se cargan al arrancar.
  Blender: unos 5 minutos con las muestras, 24 dibujos.
- **Pruebas:** la de las diagonales (`cabras3d.spec.ts`) depende del azar: espera 60 s a que alguna cabra y algún león anden en cada
  diagonal. El 2026-12-24 falló una vez con el PC lento, porque ninguna cabra bajó en diagonal; la dirección nunca salió mal. No se ha cambiado.
- **Sasha ya enferma en una partida normal** (lo decidió David el 2026-12-24): las reglas la dejaban fuera por ser la acompañante de
  Bills. Nunca los dos a la vez. Arreglado también en `feat/release-2.14.0`, con los dibujos de siempre.

### Bloque 3 — Panteras (2026-12-24, rehechas el 2026-12-25)

- Noche y Sombra están en 3D en el recinto, al comer, en la clínica y en la cura, con diagonales. Lo investigado, con sus enlaces, en
  `art-work/pantera-3d/COMPORTAMIENTO.md` (repo privado). **Falta que David las vea en el juego.**
- **Diseño:** David descartó dos (parecían gatos; luego, cuerpo de bolas y cabeza pequeña) y eligió la «cachorrona»: cabeza grande y redonda, ojos
  verdes enormes, cara más clara que el cuerpo, hocico ancho, orejas pequeñas y separadas, zarpas gordas y una sola piel mate con manchas
  suaves. Noche, negra y verde esmeralda; Sombra, azul noche, verde lima y la punta de una oreja doblada. Descansan de pie.
- **Su gesto:** Noche sale disparada y deja una nubecita; Sombra se tapa los ojos y se asoma. Las dos se agazapan, se estiran, se lavan,
  se rascan, bostezan, estornudan y guiñan un ojo.
- **Dos aspectos, un solo animal:** `OWN_LOOK_3D` da `pantera-sombra` a Sombra solo en 3D. El dibujo de siempre, el guardado y las
  estadísticas siguen con `pantera`.
- **Beber es un dato de la especie** (`drinks`: con qué dibujos y cada cuánto, 40–80 s). Va a la orilla libre más cercana (`waterEdge`),
  mira al agua y da lengüetazos con las patas en seco. La otra no la empuja ni le quita el sitio. Lo deja si se pone malita o si va a verla la
  cuidadora. Cabras y leones no beben, igual que antes.
- Se queda a 4 px de la charca: el dibujo del agua lleva 8 px de tierra por dentro y el hocico asoma 13. Comprobado en la foto: la lengua toca el agua.
- La oreja doblada de Sombra cambia de lado al mirar a la derecha, porque el dibujo se da la vuelta. A 20 px no se nota.
- **Peso:** 0,7 MB las dos. El WebP no se distingue del original a tamaño de juego. **Blender:** 69 minutos los 254 dibujos definitivos, con
  dos hilos y el PC ocupado (los primeros, 21 con el PC libre).
- **Pruebas:** `panteras3d.spec.ts` (11), sin azar. Solo en el PC: GitHub no tiene los dibujos. Con las nuevas se han pasado dos (las hojas y beber),
  los tipos y todas las unitarias; las otras nueve, en la tanda final.
- **Estadísticas:** ninguna. Beber y los gestos los hace el animal solo, sin que el niño toque nada; comer y curar ya tenían las suyas.

### Bloque 4 — Pandas (2026-12-24)

- Mochi, Pompón y Jose están en 3D en el recinto, al comer, en la clínica y en la cura, con las cinco vistas. Lo investigado, con sus
  enlaces, en `art-work/panda-3d/COMPORTAMIENTO.md` (repo privado). **Falta que David los dé por buenos.**
- **Se distinguen sin leer, también a 20 px:** Mochi, el más redondo y con los párpados a medio cerrar; Pompón, delgado, con una ceja levantada y un
  mechón negro de punta; Jose, pequeño, cabezón y con las manchas grises.
- **Descansan y comen sentados**, enseñando las plantas de los pies, y se llevan la comida a la boca con las manos (`coge` en vez de `agacha`).
- **Su gesto:** Mochi muerde una caña de bambú y se queda dormido a medias, con su burbuja; Pompón da dos volteretas y acaba mareado, con
  estrellas; Jose lo intenta, patalea, se cae de culete y le da la risa. Los tres se rascan la espalda contra una caña, ruedan panza arriba, bostezan,
  guiñan un ojo y estornudan (a Jose el estornudo lo tumba).
- **`panda-pompon` es solo del 3D**, como Sombra: el dibujo de siempre, el guardado y las estadísticas siguen con `panda`.
- **Beber:** lo que se arriman a la charca y el sitio que se les deja son ya datos de la especie (`reach`, `snout` y `room` en `drinks`). La pantera sigue
  con 7 y 17 px; los pandas, con 5 y 21, porque el hocico de Jose es más corto.
- **Más pequeños, y Jose mucho más que los dos adultos** (David, 2026-12-25). Sentados se veían más altos que a cuatro patas; ahora encogen al sentarse
  (`SIZE_3D.seat`): Mochi 27 px, Pompón 29 con el mechón y Jose 20. El alto de la tabla es de pie y no cambia. Al comer, en la clínica y en la cura
  (`SIZE_3D.portrait`), los adultos van al 85 % y Jose al 60 %.
  `pandas3d.spec.ts` pasa entera (3 casos) con el arreglo de `smoothOnce`; antes, el de comer y curar se pasaba de tiempo.
- **Peso:** 1,1 MB los tres. **Blender:** 363 dibujos, 19 minutos, más unos pocos de muestras.
- **Pruebas:** `pandas3d.spec.ts` (3), sin azar. Solo en el PC: GitHub no tiene los dibujos.
- **Estadísticas:** ninguna, por lo mismo que las panteras.

### Bloque 5 — Patos (2026-12-25)

- Cuac, Charco, Pluma, Remo y Pío están en 3D en el estanque, al comer, en la clínica y en la cura, con las cinco vistas andando y nadando. Lo
  investigado, con sus enlaces, en `art-work/pato-3d/COMPORTAMIENTO.md` (repo privado). **Falta que David los dé por buenos.**
- **Se distinguen sin leer, también a 13 px:** Cuac, blanco y con la cola rizada; Charco, cabeza verde y collar blanco; Pluma, marrón con motas y una
  pluma de punta azul en la cabeza; Remo, un pato corredor: alto, erguido, color canela y de pies grandes; Pío, amarillo, diminuto y cabezón.
- **Nadar es un dato de la especie** (`swims`: cuánto les gusta el agua, lo rápido que va cada uno, a quién sigue y qué hacen a flote). Solo para ella el
  agua deja de ser obstáculo (`core/swim.ts`). Nadan con el cuerpo entero dentro del agua y no se paran en la tierra de la orilla.
- Pasan más rato nadando que en tierra. Remo va más rápido y Pío sigue a Cuac, dentro y fuera, a unos 20 px y rodeando a quien se cruce.
- **Siempre se les puede tocar:** el que está en el agua sale por la orilla libre más cercana, y la cuidadora lo espera allí. El malito también sale, y no vuelve
  a entrar hasta que se cura.
- **La línea del agua va en el dibujo:** el cuerpo sale ya cortado por ahí, con sus ondas, así que el juego no recoloca nada. Los nenúfares los tapan si
  están por delante.
- **Su gesto:** Cuac grazna hasta quedarse sin aire; Charco salta y cae salpicando; Pluma se atusa, mira de reojo y guiña un ojo; Remo pedalea a toda prisa; Pío
  salta y aletea sin despegar, y acaba de culete. Todos meten la cabeza con las patitas al aire, beben, se arreglan las plumas y se sacuden.
- **Altos:** Remo 16 px, por ser de una raza alta, y Pluma 16 porque cuenta la pluma de la cabeza (sin ella, 13). Los demás, los de la tabla.
- **Pío, al comer, en la clínica y en la cura, al 70 %** (`SIZE_3D`), como pidió David con la cría de los pandas.
- **Fallo encontrado y arreglado, de todos los animales en 3D:** el suavizado se pedía a la gráfica por cada dibujo y no por cada hoja. En este PC son 0,2 s cada vez:
  entrar al parque pasaba de 80 s o se caía la página; ahora, 3,5 s (`smoothOnce`). En un móvil flojo también se notaría.
- **Las hojas del recinto van a 96 px** y no a 128: llevan muchos más dibujos y un pato mide la mitad que una cabra.
- **Peso:** 2,0 MB los cinco. **Blender:** 810 dibujos, 25 minutos, más las muestras.
- **Pruebas:** `patos3d.spec.ts` (3), sin azar. Solo en el PC: GitHub no tiene los dibujos.
- **Estadísticas:** ninguna: nadan solos, y dar de comer y curar ya tenían las suyas.

### Bloque 6 — Ovejas (2026-12-25)

- Lana, Bolita, Trueno, Algodón y Rizos están en 3D en el recinto, al comer, en la clínica y en la cura, con las cinco vistas. Lo investigado, con sus
  enlaces, en `art-work/oveja-3d/COMPORTAMIENTO.md` (repo privado). **Falta que David las dé por buenas.**
- **La lana es una sola pieza** con bultos suaves (`nube`, en `comun-3d/piel.py`), no bolas pegadas. La cara y las patas van sin lana.
- **Se distinguen sin leer, también a 20 px:** Lana, crema y con la cara rosada; Bolita, tostada, redonda y de patas cortas; Trueno, negra, con la cara lila más
  clara y los ojos dorados; Algodón, la más grande y esponjosa, con la cara marrón; Rizos, gris, con caracoles y uno que le cae en el ojo.
- **Su gesto:** a Lana se le sube la gallina a la cabeza y se echa sin tirarla; Bolita rueda en su sitio y acaba sentada; Trueno da un respingo, se tapa los ojos con
  las orejas y se asoma; Algodón se infla y se frota contra el aire; Rizos sopla el caracol, que vuelve a caer. Todas pastan, rumian, balan, brincan, se
  sacuden la lana, se estiran, bostezan, estornudan y guiñan un ojo. No beben: no hay agua en su recinto.
- **Caricias, igual que siempre** (se apartan de quien pasa, van con quien se para y siguen a la cuidadora), y ahora con cara de gusto: `cuddle` en la especie.
  Sale con los corazones; si la pillan llegando, espera a pararse. Malita o si van a darle de comer, no.
- **Se siguen unas a otras** (`herd` en la especie, `herdTarget` en `core/flock.ts`): la que echa a andar va casi siempre hacia las demás; si va por su cuenta, las que
  descansan la siguen enseguida. El detalle proponía no hacerlo; el encargo de la noche lo pedía. Nunca cortan un gesto ni pisan un obstáculo.
- **La gallina es su amiga:** con ella se frotan la cara (`mimo`) y no sale ningún dibujo de comer.
- **Peso:** 1,9 MB las cinco. **Blender:** 645 dibujos, 20 minutos en dos procesos, más las muestras.
- **Pruebas:** `ovejas3d.spec.ts` (3), sin azar. Solo en el PC: GitHub no tiene los dibujos.
- **Estadísticas:** ninguna: acariciar lo hacen los visitantes solos, y dar de comer y curar ya tenían las suyas.

### Bloque 7 — Cerdos (2026-12-25)

- Rosita, Morrito, Trufa, Bellota y Churro están en 3D en el recinto, al comer, en la clínica, en la cura y **en el baño**, con las cinco vistas. Lo investigado, con
  sus enlaces, en `art-work/cerdo-3d/COMPORTAMIENTO.md` (repo privado), con la tira, el GIF y las fotos del recinto y del baño. **Falta que David los dé por buenos.**
- **Se distinguen sin leer:** Rosita, rosa; Morrito, con manchas negras y el morro enorme; Trufa, melocotón, con flequillo y pestañas; Bellota, marrón, con su sombrero de
  bellota; Churro, casi negro, con la cara clara, ojeras y ojos dorados medio cerrados.
- **Su gesto:** Rosita chapotea sentada; Morrito huele algo, el morro tira de él y encuentra una zanahoria; Trufa desfila; Bellota corre en el sitio, frena, se cae de
  culo y se ríe; Churro ronca, la burbuja crece, estalla y se despierta. Todos hozan, se rascan el culete en un poste, bostezan, estornudan y guiñan un ojo.
- **Revolcarse** (`wallows` en la especie, `rollInMud` en `Pens.ts`): con el charco de barro, uno limpio va al centro, se tumba, patalea panza arriba y sale sucio. Se
  ensucia al empezar, con la misma regla de siempre (`soil`), así que cuenta igual en las estadísticas; pisar el charco sigue ensuciando como antes. Cada
  90–180 s por cerdo (Bellota, el doble) y como mucho uno cada 30 s en todo el recinto. Los demás lo rodean.
- **Sucios:** hoja aparte `<look>-barro`, que solo se pide al ensuciarse; sus dibujos empiezan por `barro-`. Mientras llega, los cuadraditos de siempre. Sucio solo se sacude.
- **El baño** (`core/bath3d.ts` y `dressCleanAnimal`): tres posturas, limpias y con barro, en la hoja `cuidado` (el otro lado es el mismo del revés). El de barro va encima y
  se borra según se frota esa cara. Con jabón, agua y toalla le da la risa; al acabar, fiesta. No cambian los pasos, el esfuerzo, los sonidos ni las estadísticas.
- **Piezas comunes para los elefantes:** `piel_pintada` (`comun-3d/piel.py`), manchas y barro que crece sobre la piel; y en el juego, `wallows`, `soiled`, la hoja `barro` y el baño, todo
  por datos de la especie.
- **Peso:** 2,4 MB los cinco. **Blender:** 915 dibujos, 32 minutos en dos procesos, más las muestras.
- **Pruebas:** `cerdos3d.spec.ts` (3), sin azar. Solo en el PC: GitHub no tiene los dibujos.
- **Estadísticas:** ninguna nueva: ensuciarse, limpiar, dar de comer y curar ya tenían las suyas, y siguen iguales.
- **Ficha de Play:** en los países de mayoría musulmana va sin cerdos; estas imágenes no se usan ahí.

### Bloque 8 — Caballos (2026-12-25)

- Canela, Lucero, Tizón y Mancha están en 3D en el recinto, al comer, en la clínica y en la cura, con las cinco vistas. Lo investigado, con sus enlaces, en
  `art-work/caballo-3d/COMPORTAMIENTO.md` (repo privado), con la tira, el GIF y la foto del recinto. **Falta que David los dé por buenos.**
- **Se distinguen sin leer:** Canela, canela claro con la crin rubia; Lucero, castaño con crin oscura y una estrella blanca en la frente; Tizón, negro azulado con el hocico
  claro y los ojos celestes; Mancha, marrón rojizo con cuatro calcetines blancos.
- **Su gesto:** Canela se revuelca panza arriba y se levanta despeinado; a Lucero le brilla la estrella y bizquea para vérsela; Tizón cierra los ojos y los abre enormes; Mancha
  taconea y se mira los calcetines. Todos relinchan, resoplan, dan coletazos a una mosca, escarban, enseñan los dientes, dan una cabezada, bostezan, estornudan y guiñan.
- **Montados, con el dibujo de siempre:** `Mount` pide su caballo a `createAnimal` con `skin` a null, y así no se viste nunca en 3D. Al subir y al bajar se ve siempre un caballo,
  ni dos ni ninguno: la prueba lo mira en cada fotograma. Mientras no se le ve, no hace gestos, así que no vuelve a medias de uno.
- **Tocar a los altos** (`tappedBody`, `core/interaction.ts`): en 3D cuenta todo su alto, también la cara. Si el dedo cae encima de varios, gana el de delante: la gallina no pierde su
  toque. La carita de malito, los corazones y la reacción salen junto a la cabeza (`topOf`, `Pens.ts`). Vale para todas las especies; con el dibujo de siempre, todo igual.
- **La manzana** solo se dibuja en su boca cuando come manzana (`agacha2`).
- **Para las cebras:** el modelo y las posturas están en `comun-3d/equino.py`; cada especie pone colores, manchas o rayas (`pinta`) y sus dibujos. Trae ya la crin de cepillo y la cola fina.
- **La hoja del recinto va a 160 px** por dibujo y no a 128: miden 39 px y con 128 se verían borrosos.
- **Peso:** 1,6 MB los cuatro. **Blender:** 500 dibujos, 19 minutos en dos procesos, más las muestras.
- **Pruebas:** `caballos3d.spec.ts` (3). Solo en el PC: GitHub no tiene los dibujos.
- **Estadísticas:** ninguna nueva: montar, dar de comer y curar ya tenían las suyas, y siguen iguales.

### Bloque 9 — Gallinas y gallo (2026-12-25)

- Pepa, Clo, Miga y Kiko están en 3D en el establo, al comer, en la clínica y en la cura, con las cinco vistas. Lo investigado, con sus enlaces, en
  `art-work/gallina-3d/COMPORTAMIENTO.md` (repo privado), con la tira, el GIF y la foto del recinto. **Falta que David las dé por buenas.**
- **Se distinguen sin leer:** Pepa, crema con cresta roja; Clo, naranja con la cola marrón y los ojos verdes; Miga, un pompón blanco con copete y plumas en las patas, sin
  cresta; Kiko, cabeza dorada, cresta enorme, pecho verde y la cola de colores. No parecen patos: pico corto y en punta, barbas rojas, dedos sueltos y cola hacia arriba.
- **Andan con la cabeza adelante y atrás:** se queda atrás tres dibujos y salta de golpe en uno, dos veces por vuelta.
- **Su gesto:** Pepa aprieta los ojos, ¡pop!, un huevo, y lo cuenta a gritos con las alas abiertas; Clo rebusca con el culete arriba y enseña un grano en el pico; Miga ve una miga de
  pan, tiembla y da vueltas como una peonza; Kiko coge aire, canta de puntillas y se cae de culo. Todos picotean, escarban, se bañan en tierra, se arreglan las plumas,
  bostezan, estornudan y guiñan un ojo. Kiko, además, presume girando con un ala caída.
- El huevo, el grano y la miga son parte del dibujo: ni se quedan en el suelo ni se cogen. **El canto no suena** ni mira la hora.
- **Dos especies, un solo juego de gestos:** `gallo` copia los datos de `gallina` y añade lo suyo. Al acariciarlas se ahuecan de gusto (`cuddle`).
- **Kiko no tiene comida favorita**, como siempre: con pan y maíz, come; las gallinas se vuelven locas con el pan.
- **Altos:** 13 px las gallinas y 15 el gallo, contando la cresta o el copete. Las hojas del recinto, a 96 px.
- **Se tapan a ratos:** los caballos miden el triple y, cuando se juntan en la puerta, esconden a las gallinas. Se les puede tocar igual si asoman. Queda para la jaula nueva del parque.
- **Peso:** 1,3 MB los cuatro. **Blender:** 484 dibujos, 15 minutos en dos procesos, más las muestras.
- **Pruebas:** `gallinas3d.spec.ts` (3). Solo en el PC: GitHub no tiene los dibujos.
- **Estadísticas:** ninguna nueva: dar de comer y curar ya tenían las suyas, y siguen iguales.

### Bloque 10 — Pingüinos (2026-12-25)

- Pingu, Copito, Frac, Tobogán y Hielo están en 3D en su recinto, al comer, en la clínica y en la cura, con las cinco vistas. Lo investigado, con sus enlaces, en
  `art-work/pinguino-3d/COMPORTAMIENTO.md` (repo privado), con la tira, el GIF y las fotos. **Falta que David los dé por buenos.**
- **Se distinguen sin leer:** Pingu, collar y mejillas amarillas; Copito, un montoncito de nieve en la cabeza; Frac, negro, con pajarita y botones en el plumaje; Tobogán, barrigón y con el
  copete despeinado; Hielo, celeste, pequeño y cabezón.
- **Andan a tumbos**, con las aletas tiesas, y dan saltitos con los pies juntos.
- **Resbalan de barriga** (`slides`): es otra manera de ir a un sitio, no un gesto, así que los choques siguen igual. Solo por la nieve y si van a 60 px o más: Tobogán, la mitad de
  las veces; los demás, una de cada seis. Malitos, nunca.
- **Nadan tumbados** con lo que dejaron los patos (`swims`), en la charca y no en la catarata: `poolOf` cogía la primera agua del recinto, que era la catarata. Caben dos a la vez
  (`atMost`), por turnos, y los demás la rodean. Dentro se zambullen y salen como un cohete. Pingu nada al doble. Si va la cuidadora o se ponen malitos, salen a la orilla.
- **Su gesto:** Pingu mira un reloj que no tiene, corre y se da de bruces; Copito limpia una piedrecita y te la ofrece; Frac se alisa la pechera y hace una reverencia; Tobogán gira de
  barriga como una peonza; Hielo tirita y estornuda un copo de nieve.
- **Comen el pescado entero**, de cabeza, y se ve bajar el bulto. **La piedra no se come** (`regalo`): la cogen, la miran y la dejan a sus pies.
- **Altos:** 17 px; Copito y Tobogán, 19 porque cuenta el copete; Hielo, 13. Las hojas del recinto, a 96 px.
- **Peso:** 1,9 MB los cinco. **Blender:** 800 dibujos, 15 minutos en dos procesos, más las muestras.
- **Pruebas:** `pinguinos3d.spec.ts` (3) y unitarias de la charca y de resbalar. Solo en el PC: GitHub no tiene los dibujos.
- **Estadísticas:** ninguna nueva: dar de comer y curar ya tenían las suyas, y nadar o resbalar lo hacen ellos solos.

### Bloque 11 — Jirafas (2026-12-25)

- Lola y Pecas están en 3D en la sabana, al comer, en la clínica y en la cura, con las cinco vistas. Lo investigado, con sus enlaces, en
  `art-work/jirafa-3d/COMPORTAMIENTO.md` (repo privado), con la tira, el GIF y las fotos. **Falta que David las dé por buenas.**
- **Se distinguen sin leer:** Lola, clara, con manchas de color caramelo y pestañas largas; Pecas, con manchas de chocolate, pecas en el hocico, ojos verdes y la lengua azul.
- **Su gesto:** Lola estira el cuello como un periscopio, ve la comida y avisa dando saltitos; Pecas se pasa la lengua por toda la cara y se le queda fuera. Las dos vigilan desde lo alto,
  se limpian la nariz y la oreja con la lengua, dan una cabezada con todo el cuello, bostezan, estornudan y guiñan.
- **Beben en la charca de la sabana** (`drinks`), la mitad de veces que los demás: las patas de delante resbalan en dos tiempos y por fin llega el hocico. Se plantan a 20 px del agua y el
  hocico asoma 37, medido sobre el dibujo. Beben por las dos orillas, aunque la acacia pequeña tapa un trozo de la izquierda. Con los ocho dentro encuentran sitio tres de cada cuatro
  veces; si no, lo intentan un poco después.
- **El plátano** solo se dibuja en su boca cuando come plátano (`agacha2`).
- **Cuello más largo (2026-12-25):** a David le pareció corto. Tiene más manchas, no estiradas, y es más fino hacia arriba; cabeza, cuerpo y patas, iguales. Es `LARGO` en `jirafa.py`.
- **Retratos de cuerpo entero**, con el cuello igual de largo que en el recinto y un 14 % más grandes (`SIZE_3D`), lo que cabe. Al saltar de alegría no se meten bajo el cartel.
- **Se les toca la cabeza** y la carita de malita sale a su altura: ya lo dejaron hecho los caballos (`tappedBody`). Si una jirafa tapa a una gacela que tiene detrás, el toque es de la jirafa.
- **Alto:** 74 px las dos, el mayor del zoo: 66 y lo que creció el cuello, para que el cuerpo no encoja. La hoja del recinto, a 208 px por dibujo (igual de nítida que antes a 192).
- **Peso:** 1,2 MB las dos. **Blender:** 244 dibujos, 11 minutos en dos procesos, más las muestras.
- **Pruebas:** `jirafas3d.spec.ts` (3) y unitarias de sus datos y de la charca. Solo en el PC: GitHub no tiene los dibujos.
- **Estadísticas:** ninguna nueva: beben solas, y dar de comer y curar ya tenían las suyas.

### Bloque 12 — Cebras (2026-12-25)

- Raya y Zigzag están en 3D en la sabana, al comer, en la clínica y en la cura, con las cinco vistas. Lo investigado, con sus enlaces, en `art-work/cebra-3d/COMPORTAMIENTO.md` (repo
  privado), con la tira, el GIF y la foto. **Falta que David las dé por buenas.**
- **Se distinguen sin leer:** Raya, rayas negras y ojos marrones; Zigzag, rayas de color chocolate en zigzag y ojos verdes. Del caballo las separan las rayas, la crin corta de punta, las orejas
  grandes, el morro oscuro, el cuello corto y la cola fina con borla.
- **Las rayas** van pintadas por el sitio del cuerpo y se doblan con el cuello y las patas (`dobla`, en `comun-3d/equino.py`). Los caballos salen igual: tres dibujos repetidos y comparados.
- **Su gesto:** Raya se mira el costado, cuenta las rayas con la cabeza, se lía y se marea; Zigzag va de lado, se cruza de patas y acaba sentada, tan digna. Las dos se revuelcan en el polvo, se rascan el
  lomo con los dientes, marean a una mosca, gritan «¡cua-já!», dan una cabezada, bostezan, estornudan y guiñan.
- **Zigzag nunca anda recto:** se balancea y cruza las patas. Es solo el dibujo; su camino no cambia.
- **Beben en la charca de la sabana** (`drinks`), tanto como las panteras: a 6 px del agua, con el hocico a 20, medido sobre el dibujo.
- **La manzana** solo se dibuja en su boca cuando come manzana (`agacha2`).
- **Alto:** 35 px las dos. La hoja del recinto, a 160 px por dibujo.
- **Peso:** 1,2 MB las dos. **Blender:** 256 dibujos, 13 minutos en dos procesos, más las muestras.
- **Pruebas:** `cebras3d.spec.ts` (3) y unitarias de sus datos y de la charca. Solo en el PC: GitHub no tiene los dibujos.
- **Estadísticas:** ninguna nueva: beben solas, y dar de comer y curar ya tenían las suyas.

### Bloque 13 — Gacelas (2026-12-25)

- Brisa, Salto, Miel y Pipa están en 3D en la sabana, al comer, en la clínica y en la cura, con las cinco vistas. **Con ellas, los ocho de la sabana.** Lo investigado, en
  `art-work/gacela-3d/COMPORTAMIENTO.md` (repo privado), con la tira, el GIF y la foto. **Falta que David las dé por buenas.**
- **Se distinguen sin leer:** Brisa, canela con un mechón echado hacia atrás; Salto, rojiza, de patas y cuernos largos; Miel, dorada y mofletuda; Pipa, la pequeña, sin cuernos y con manchitas. De
  las cabras las separan la raya negra del costado, el cuello y las patas largas, los cuernos con anillos y el culete blanco.
- **Su gesto:** Brisa corre en el sitio hasta que las patas son un borrón y frena derrapando; Salto bota altísimo y se marea; Miel sueña con una mazorca, se relame y suspira; Pipa se tapa los ojos y asoma
  uno. Todas botan con las cuatro patas a la vez, se quedan de piedra con las orejas tiesas, pastan, se rascan, bostezan, estornudan y guiñan, y la colita no para.
- **Salto no anda, bota** (`lift`): menos de 8 px en total. **Brisa** anda 1,6 veces más rápido (`walk`).
- **Pipa va detrás de Lola** (`follows`), a un lado para que no la tape entera y se la pueda tocar. Malita, o sin Lola en el recinto, va a su aire. A Lola no le corta el paso (una simulación
  daba hasta 142 s clavada): se aparta Pipa, y por eso a ratos Lola la tapa.
- **La charca, con alturas tan distintas:** quien va a beber se aparta de quien ya bebe lo que ese necesite (`gap` en `waterEdge`). Antes elegía sitios a los que luego no le dejaban llegar. Junto a una
  jirafa que bebe no cabe nadie más por ese lado: espera o va por el otro.
- **El maíz** solo se dibuja en su boca cuando come maíz (`agacha2`).
- **La boca, corregida (2026-12-25; David vio que sobresalía al saltar):** la quijada era la del caballo, más ancha que su hocico. Ahora tienen la suya (`quijada` en `comun-3d/equino.py`), que sale de la cara y se
  abre menos; también al masticar, con la boca entreabierta y con la lengua fuera. 143 dibujos otra vez; mismas medidas en el juego. Caballos y cebras salen igual (12 dibujos comparados). Imagen: `gacela-3d/boca-antes-despues.png` (privado).
- **Alto:** 21 px Brisa y Salto, 20 Miel y 16 Pipa.
- **Peso:** 1,5 MB las cuatro. **Blender:** 496 dibujos, 15 minutos en dos procesos, más las muestras. El cuerpo fino son datos nuevos de `comun-3d/equino.py`; las cebras y los caballos salen igual (tres dibujos repetidos y comparados).
- **Pruebas:** `gacelas3d.spec.ts` (3) y unitarias de sus datos, de la charca y de ir detrás. Solo en el PC: GitHub no tiene los dibujos.
- **Estadísticas:** ninguna nueva: beben y se siguen solas, y dar de comer y curar ya tenían las suyas.

### Bloque 14 — Elefantes (2026-12-25)

- Tembo, Kali, Raja y Mali están en 3D en sus dos recintos, al comer, en la clínica, en la cura y en el baño, con las cinco vistas. **Con ellos, todos los animales de los recintos** (los delfines del acuario, no). Lo investigado, en
  `art-work/elefante-3d/COMPORTAMIENTO.md` (repo privado), con la tira, el GIF y las fotos. **Falta que David los dé por buenos.**
- **Africano y asiático se distinguen por la silueta:** los africanos, orejas de abanico y lomo hundido; los asiáticos, orejas pequeñas, lomo redondo y dos bultos en la frente. Y por el tamaño: 49 y 48 px
  contra 45 y 43.
- **Cada uno, sin leer:** Tembo, gris con flequillo; Kali, de color arena, con pestañas y ojos verdes; Raja, gris azulado con cuatro pelos de punta; Mali, marrón, con motas rosas y sin colmillos.
- **Ojos nuevos (2026-12-25):** los de antes no gustaron: muy grandes, y de tres cuartos el del otro lado asomaba como pegado. De dos propuestas (A, pequeños y dulces; B, como los demás), David elige
  los **A**, para los cuatro. Lámina: `elefantes-ojos-propuestas.png` (repo privado). Hechos en los 776 dibujos, los dos carteles redondos y el libro, y puestos en el juego (2026-12-26): `elefantes-ojos-nuevos.png` y `elefantes-ojos-en-el-juego.png`.
- **La trompa** sale de la cara sin costura y es una curva con nombre (`TROMPA` en `elefantes_juego.py`): al suelo, al agua, a la boca, en alto, hacia atrás. Con ella beben, se duchan, se echan tierra, huelen una flor,
  comen y estornudan.
- **Su gesto:** Tembo se abanica cada vez más deprisa hasta que casi despega; Kali se echa tierra, se queda blanca de polvo y se sacude; Raja disimula, ducha a quien pase y se ríe; Mali pela un plátano y se
  come lo de dentro. Todos se abanican, dan una cabezada, bostezan y guiñan. La ducha de Raja es solo el dibujo: no moja a nadie.
- **Beben por la izquierda de la charca** (`drinks`): a 21 px del agua los africanos y a 18 los asiáticos, con la trompa a 33 y a 30, medido sobre el dibujo. A la derecha no caben.
- **Barro:** se manchan al pisar el charco, como siempre, y salen con barro en su dibujo; sucios solo se sacuden. El baño es el de los cerdos; ahí se quedaban diminutos en una pantalla baja (su dibujo de siempre solo cabía a la mitad) y ahora crecen hasta llenar su sitio, con la piscina
  y la zona de frotar (`bathGrow`); los cerdos siguen igual.
- **Se rebozan a su manera** (pedido por David el 2026-12-25; los vídeos mirados, en `COMPORTAMIENTO.md`). `wallows`, unos 6 segundos y despacio, que pesan mucho. Tembo y Kali: remueven el barro con la trompa, patada,
  patada, ¡plof!, sentados, y se dejan caer de lado a restregarse. Raja y Mali: pegote al lomo con la trompa, otro en toda la cara, y de rodillas a menear el culo en pompa. Ninguno da la voltereta de los cerdos. Salen sucios.
- **En el charco de agua, juegan** (`wallows.water`): patalean, se duchan y se sientan de golpe. Salen limpios: no ensucia, no baña y no cambia nada. Los cerdos, sin `water`, no van al charco limpio. En los dos, los pies van 9 px por debajo del centro del charco (`low`), para que el cuerpo les quede dentro.
- **Ritmo:** cada 100 segundos o más (los cerdos, 90), nunca dos en menos de 30 y de uno en uno. En el barro solo va uno limpio, así que hasta que lo bañen no repite. Lo dejan si va la cuidadora, si echan a andar o si se ponen malitos.
- **Mali pela el plátano que le dan** (`treats`: reacción por aspecto y comida): lo coge, tira, la piel sale volando y a la boca. Dura lo mismo que comer otra cosa; las monedas y los sonidos no cambian. Los otros tres, como estaban.
- **Un fallo arreglado antes de que saliera:** son los primeros que beben y además se manchan. Uno sucio en la orilla se habría quedado allí clavado hasta el baño; ahora la deja.
- **Comen con la trompa** (`coge`). Se dibuja su favorita (el plátano en los africanos y la manzana en los asiáticos) y el plátano de Mali.
- **Peso:** 3,0 MB los cuatro. **Blender:** 776 dibujos, 53 minutos en dos procesos, más las muestras. La hoja del recinto, a 192 px por dibujo.
- **Pruebas:** `elefantes3d.spec.ts` (3) y unitarias de sus datos, de las dos charcas, del sucio en la orilla, del barro, del agua y del plátano de Mali. Dos cambian porque David cambió lo que decían: que solo se revolcaban los cerdos, y que Mali hacía como que cogía el plátano. Solo en el PC: GitHub no tiene los dibujos.
- **Pendiente, no es de este bloque:** en `cerdos3d.spec.ts`, el caso de Churro falla en este PC en `jabon bano-risa`, también con la pantalla del baño como estaba antes. La risa dura 350 ms y la prueba solo mira entre
  pasada y pasada, así que con el PC lento se la pierde. La de los elefantes mira sin parar y pasa. Cambiar la de los cerdos lo decide David.
- **Estadísticas:** ninguna nueva. Beben, juegan y se rebozan solos, sin que el niño toque nada; ensuciarse en el barro avisa como siempre (`animal-soiled`), y dar de comer, bañar y curar ya tenían las suyas. Pelar el plátano es solo el dibujo de comer.

### Bocas de seis especies, corregidas (2026-12-28)

David, al validar: «arreglar todos, quedan muy mal». En cabras, cerdos, ovejas, caballos, cebras y jirafas la boca abierta era una pieza roja delante de la barbilla y se salía de la cara.

- **Ahora la boca se abre en la propia cara** (`abre_boca`, en `comun-3d/piel.py` del repo privado): se corta la piel por los labios, baja la barbilla y lo rojo va hacia dentro. Al masticar se mueve la misma piel (`masca_piel`).
- 899 dibujos otra vez, en 23 animales, con todos sus gestos. Mismas medidas de hoja, tamaño y suelo: en el código del juego no cambia nada.
- Sin eventos de Matomo: solo cambian dibujos.
- **David (2026-12-29):** aprobadas cabras, ovejas, caballos, cebras y jirafas. En los cerdos no se reconocía la lengua: rehecha, roja y con forma de lengua (35 dibujos).
- **Pendiente:** que David vea la lengua nueva de los cerdos (puesta sin su visto bueno) y verlo todo en el móvil.

### Diagonales de la cuidadora (2026-12-24)

- Lo pidió David después de verlas en cabras y leones. Mira en ocho direcciones con el joystick y el teclado, y al parar se queda
  así un momento antes de volverse.
- **Tocando el suelo también** (lo pidió David el mismo día): el camino a pie ataja en diagonal por donde hay sitio, sin rozar esquinas
  (`withDiagonals` en `core/pathfinding.ts`), y las huellas de Luna van por ese mismo camino. A caballo, dentro de la tienda, el acuario
  y la clínica, y los visitantes, como siempre: ahí se ve el dibujo de cuatro lados.
- **Coleta con vida** (lo pidió David: como la cola de los leones, pero más pelo): se dobla por tramos, la punta llega más tarde que la goma y acaba en
  tres mechones. Al andar se balancea mucho y parada, poco. Se sacaron de nuevo los 105 dibujos.
- La derecha es la izquierda del revés: la coleta queda siempre por detrás y la chapa de la camisa cambia de lado, como ya pasaba de perfil.
- 24 dibujos nuevos (105 en total). La hoja pasa a WebP: de 1,3 MB a 0,3 MB con las diagonales incluidas.
- Travesuras, tamaño y sitio, igual. Si falta la hoja o una diagonal, sale la de siempre. Pruebas: `cuidadora3d.spec.ts`, sin azar.
- **Otra prueba justa de tiempo:** «recinto: malita…» (`cabras3d.spec.ts`) da un segundo para ver curada a Gordi. Falló una vez en la tanda
  larga y pasó tres de tres repetida sola. No se ha cambiado; la de las diagonales de las cabras pasó.

**Pendiente:** ver cómo va en el móvil de David (aquí solo se ha probado en el PC).
