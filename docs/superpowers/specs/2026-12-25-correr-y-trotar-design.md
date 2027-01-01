# Correr a pie y trotar a caballo

**Estado: publicado en la 2.14.0.** La cuidadora corre y el caballo trota. Las notas fechadas recogen la preparación.

> Escrita el 2026-12-25 leyendo el código, sin Blender y sin tocar el juego. Hermana de `2026-12-25-monta-3d-design.md` (silla, jinete, subir y bajar).
> **Decidido por David:** que corra cuando va lejos, qué es «lejos», y que a caballo vaya mucho más rápido y trotando. **Los números y todo lo marcado con (P) son
> propuesta.** Plan: `../plans/2026-12-25-correr-y-trotar.md`.

En palabras de David: «que corra cuando va lejos, que tenga movimiento de correr cuando va lejos; lejos es cerca de los bordes que ve en pantalla o si ha pinchado más allá de su zona que ve en el juego
dentro del mapa. Y con el caballo irá mucho más rápido, trotando».

**Por qué:** el zoo pasa de 117×75 a 184×111 casillas. **No entra:** el mapa nuevo (sesión de recintos), correr dentro de la tienda, la clínica o el acuario, y rehacer dibujos de andar.

## Velocidades y tiempos

En px de pantalla por segundo, iguales en todas las direcciones (vista B: lo vertical × 0,68, `core/vista.ts`).

| | Hoy | Zoo grande |
|---|---|---|
| Andando | 64 | 64 |
| Corriendo | – | **90** (partida, por las cuentas de recintos) |
| A caballo | 102 | **144** (P): 1,6 veces la carrera, la misma ventaja que hoy sobre andar |
| De vuelta al establo | 128 | **144** (P): si no, volvería más lento que la ida |

Segundos de puerta a puerta, con las rutas del juego sobre `mapa-nuevo/zoo-grande.tmj` (184×111, recalculado el 2026-12-26), atajando en diagonal y sin contar arranques:

| Trayecto | Distancia | Andando | Corriendo (toque) | Con el mando | A caballo |
|---|---|---|---|---|---|
| El más largo: acuario – cerdos | 2.626 px | 41 | 29 | 31 | 18 |
| De la entrada a los cerdos | 1.697 px | 27 | 19 | 20 | 12 |
| El normal entre dos sitios (mediana) | 1.090 px | 17 | 12 | 14 | 8 |
| *Hoy, el más largo* | *1.731 px* | *27* | – | *27* | *17* |

Con el mando: 5 segundos andando y el resto corriendo, a tope y sin pararse.

El plano que vio David dice 45 y 32 segundos: es acuario – elefantes asiáticos, 2.864 px del mapa, sin atajar en diagonal y sin la vista B. Confirmado por recintos, que da por
buenos estos. Las curvas y el camino a la cascada pueden mover algo las distancias; las puertas no se mueven. Si cambian más de un 5 %, avisa y se rehace la tabla.

## Cuándo corre

Se decide **una vez, al tocar**, con lo que se ve en ese momento. Nada de metros: así vale igual en un móvil y en una tableta.

1. **Corre si el camino llega a la franja del borde o se sale de la pantalla.** La franja es el **20 % de cada lado** (P). En un móvil de 844×390 queda en el centro una zona tranquila
   de 506×234, donde anda.
2. **Cuenta el camino, no solo el dedo** (P): si toca cerca pero hay que dar toda la vuelta a una jaula, también corre.
3. **Si queda muy poco, anda** (P): menos del 30 % del alto de la pantalla de camino. Es para las esquinas del zoo, donde la cámara no la centra y todo cae en la franja.
4. **Elegido en el mapa:** la misma regla, con lo que se ve al cerrarlo. Casi siempre queda fuera, y corre.
5. **Acaba andando** los últimos 24 px, unos tres pasos (P). Pasa de una velocidad a otra en 0,2 s, sin golpe.
6. **Otro toque a mitad** decide de nuevo. Tocar cerca es la manera de frenar.
7. **Dentro de una jaula, siempre anda** (P): allí se va a ver y tocar animales.

Vale para todo lo que la manda a un sitio: suelo, animal, puerta, tablón, pavo, silla y huellas. Pasa por `WorldScene.goTo`, así que la regla se escribe una vez.

### Con el mando

**Decidido por David:** «cuando lleva más de 5-6 segundos moviéndose, directamente se pone a correr, por ejemplo». Corre a los **5 segundos seguidos de movimiento**. Es un solo número, `STICK_RUN_AFTER_MS` en `core/pace.ts`.

- **Girar no reinicia la cuenta,** ni siquiera dar media vuelta.
- **La reinician** soltar el mando y quedarse parada contra una valla. Rozarla y seguir avanzando de lado cuenta como moverse.
- **Margen de 0,3 s** (P): un dedo que se levanta un instante, o un tropiezo corto con una esquina, no la reinician. Ese rato no suma.
- **Al soltar, frena ya,** sin esperar al margen: baja a cero en 0,2 s con el dibujo de frenar, y como los pies van con la distancia, no patina. Si vuelve a tocar dentro del margen, sigue corriendo.
- **De andar a correr,** la velocidad sube en 0,2 s y el dibujo cambia al apoyar un pie (P).
- **Con el mando a medias** (P): cuenta como moverse, pero solo corre por encima del 80 %. Por debajo anda más despacio, como hoy, sin perder la cuenta.
- **Dentro de una jaula** (P): anda, sin perder la cuenta. Al salir sin haberse parado, corre.
- **Abrir una pantalla, subir al caballo o tocar un sitio** ponen la cuenta a cero.
- **El teclado,** igual que el mando (P).

**A caballo siempre trota,** desde el primer paso y también con el mando. No hay motivo en contra: ya es la forma rápida de ir, y el caballo no entra en jaulas ni edificios.

**En el tutorial, a pie, anda siempre** (P): la mano guía señala sitios cercanos y conviene que no salga disparada. En la lección de montar, el caballo trota.

## La carrera de la cuidadora

Hoja nueva `cuidadora-corre`, con el modelo de `art-work/cuidadora-3d/`:

| Dibujos | Cuántos | |
|---|---|---|
| `corre-{abajo,lado,arriba,bajando,subiendo}0-7` | 40 | Ocho direcciones: la derecha es la izquierda del revés |
| `frena-{…}0` | 5 | Cuerpo atrás y un pie delante, al pasar de correr a andar |

**Carrera de verdad, no el andar acelerado:**
- Los dos pies en el aire dos veces por vuelta, con un bote de unos 2 px.
- Cuerpo echado adelante unos 12°. Codos doblados a 90°; la mano sube hasta el pecho y va al revés que la pierna.
- Rodilla alta delante y talón casi en el culete detrás.
- Coleta volando hacia atrás, con la punta más tarde que la goma (`ola`). Boca abierta y contenta.

**Que no patine:** cada vuelta avanza **38 px** (5 unidades del modelo) y tiene 8 dibujos, uno por cada 4,7 px. A 90 px por segundo son 52 ms por dibujo. Cada pie toca suelo dos
dibujos y en ese rato va hacia atrás lo mismo que ella avanza, que a su pierna le cabe. **El dibujo avanza con la distancia, no con el reloj:** si frena o arranca, los pies siguen
clavados.

*Aparte, sin tocar:* al andar, los pies patinan hoy bastante (avanza 38 px por vuelta y las piernas dan para 16). Si al lado de la carrera se nota, se le enseña a David.

## El trote del caballo

El caballo solo tiene paso (`anda-*`, 40 dibujos) y de pie. A 144 px por segundo el paso patinaría, así que hace falta una hoja más por caballo, `caballo-*-trote`, **con el mismo
modelo**: no se rehace nada.

- **Trote de verdad:** patas en diagonal, dos a dos, con un momento en el aire entre medias. Cabeza alta y casi quieta, crin y cola con rebote.
- **Zancada de 46 px** por vuelta, 8 dibujos, 40 ms cada uno a 144. Los pies casi clavados: habrá que mirar si resbalan algo.
- **La cuidadora bota a compás:** se levanta de la silla con una pareja de patas y se sienta con la otra, unos 2 px. Coleta y riendas, detrás del bote.
- Sus dibujos (`monta-cuidadora`) se hacen **sobre el trote**, con los mismos nombres: `trota-*0-7`. Sustituyen a los `anda-*` que decía la spec de la monta.
- Los visitantes van a 14 px por segundo: siguen al paso, con sus 5 dibujos.

**Cambio en la spec de la monta:** el trote deja de ser una duda. Lo pide David.

## Que nada se quede atrás

- **Luna:** ya corre en proporción a la cuidadora (`updatePet`: 1,25 veces su velocidad): 113 con la carrera y 180 con el caballo. Lo que falta es que use **la velocidad real de cada momento**
  y que, cuando la cuidadora frena, Luna siga a la suya hasta alcanzarla. Nunca menos de 80. Si la pierde de vista, aparece a su lado, como hoy (160 px). Sus patas se
  verán rápidas hasta que sea en 3D; se apunta que esa hoja lleve carrera. No hay otra mascota en el juego.
- **Cámara:** hoy va pegada a ella, sin retraso, y así se queda. Lo que evita el tirón es arrancar y frenar en 0,2 s. Nada de adelantarla ni de alejarla (P): es lo que más marea.
  A caballo, el paisaje cruza la pantalla en unos 3 s en un móvil y en **menos de 2 en una tableta** de 1280×800, que ve menos ancho. Se prueba en las dos; si marea, se baja a 128.
- **Hojas de animales y suelo:** a 144 px por segundo, los 120 px de margen de `NEAR_PX` son 0,83 s. Propuesta: **145 px**, un segundo. Sube algo la memoria: se mide. Al suelo por
  trozos se le piden 220 px, segundo y medio.
- **Puertas:** en las rutas no se pasa de largo, porque el paso se gasta casilla a casilla. Pero con un tirón del móvil un paso puede medir más de una casilla, y solo se mira dónde acaba. Se parte
  en trozos de 8 px, como ya hace el mando (`walkBy`), y se comprueba la puerta en cada uno.

## Memoria

| Hoja | Dibujos | Lado | Memoria | Cuándo |
|---|---|---|---|---|
| `cuidadora-corre` | 45 | 160 px | **4,6 MB** | En el parque, siempre |
| `caballo-*-trote` | 40 | 160 px | **4,1 MB**, solo el que se monta | De subir a bajar |
| `monta-cuidadora` (ya contada en la monta) | 50 | 144 px | 4,1 MB | De subir a bajar |

- A 200 px, como la de andar, la carrera ocuparía 7,2 MB. En la lámina se comprueba que a 160 no se ve borrosa al lado, también en tableta.
- `cuidadora-corre` se pide al empezar, **sin alargar la carga**: `atStart3d` hoy cargaría cualquier `cuidadora-*` al arrancar, y hay que dejarlo solo para `cuidadora-parque`.
- En total son 45 dibujos de la cuidadora y 160 de los cuatro caballos, además de los 50 de la monta.

## Sin las hojas, como hoy

Velocidad y dibujo van juntos: **sin la hoja de correr, anda a 64; sin el arte 3D importado, monta a 102 con el dibujo de siempre.** Con él, si una hoja no llega no hay paseo (spec de la monta, «Cómo quedó»). Nunca un andar acelerado. A pie, si la hoja llega a mitad de un camino, se usa en el
siguiente toque. A caballo se decide al subir y vale todo el paseo.

## Casos

| Caso | Qué pasa |
|---|---|
| Toca cerca | Anda |
| Toca en la franja, o elige un sitio lejos en el mapa | Corre y acaba andando |
| Cambia de destino a mitad | Decide de nuevo; de correr a andar, con el dibujo de frenar |
| Toca un animal lejano | Corre hasta la jaula y anda dentro; se abre la comida al llegar, como hoy |
| Llega a una puerta de edificio | Entra igual que hoy |
| Camino de dos casillas en la esquina del zoo | Anda |
| Sube al caballo mientras corre | Se para, el caballo llega y salta; al bajar, a pie y parada |
| Se baja en una puerta trotando | Se baja en la puerta, no dentro. Si seguía un camino, dentro de la jaula anda |
| Se acaba el tiempo del caballo | Trota al establo |
| Mando: 4,9 segundos | Anda todavía |
| Mando: 5,1 segundos | Corre |
| Mando: gira o da media vuelta | Sigue la cuenta, o sigue corriendo |
| Mando: suelta y vuelve antes de 0,3 s | Sigue como iba |
| Mando: suelta y vuelve más tarde | Frena; anda otros 5 segundos |
| Mando: contra una valla más de 0,3 s | Se para y la cuenta vuelve a cero |
| Mando: se abre una pantalla a mitad | Al volver, cuenta de cero |
| Mando: sube al caballo corriendo | Se para, sube y trota. Al bajar, cuenta de cero |
| Del mando al toque | Manda la regla del toque: cerca, anda; lejos, sigue corriendo |
| Del toque al mando, corriendo | Pasa a andar y cuenta 5 segundos (P) |
| Visitantes o cuidadores delante | Los atraviesa, como hoy: nadie choca. Saludan si da tiempo |
| Tutorial | A pie anda |
| Pantalla baja apaisada (568×320) | Misma regla. Los botones mandan sobre la franja |
| Giro o cambio de tamaño a mitad | Sigue como iba hasta el siguiente toque |
| Vuelve de segundo plano | El paso largo se parte; no se salta nada |

## Pruebas

**Unitarias,** en un archivo de reglas sin dibujo (`core/pace.ts`): franja en móvil, tableta y 568×320; camino que se sale; camino corto; dentro de una jaula; el mando (4,9 y 5,1 s, giro, media vuelta, soltar 0,2 y 0,5 s, valla, roce, a medias, pantalla abierta, caballo, y del toque al mando y al revés); frenada final; el dibujo
según la distancia; Luna sin quedarse atrás en 60 s de carrera y trote; pasos a trozos con un tirón de 500 ms frente a una puerta.

**De juego, un archivo (`correr3d.spec.ts`) con tres casos:** toque cercano, toque en la franja con cambio a mitad, y mando hasta que corre y suelta; caballo trotando hasta una puerta, con Luna detrás; y sin
las hojas, todo como hoy.

**Pruebas de hoy que cambian porque lo pide David** (se le explican antes de tocarlas):
- `caballos.spec.ts` («montada: va más deprisa…») y `repaso-213.spec.ts` («cambiar de idioma con el caballo esperando…») esperan 1,6 veces andar. Con las hojas nuevas serán 2,25. Sin ellas, como en GitHub, siguen
  igual.
- Por mirar, porque quizá ahora corra donde antes andaba: `cuidadora3d`, `joystick`, `luna`, `mapa` y `tutorial`.

**Estadísticas: ninguna nueva.** Correr no se toca ni se elige: sale solo del toque, que ya se cuenta por su lado (toque, mando o teclado, mapa y monta). Un aviso por carrera serían
cientos por partida sin decir nada nuevo.

## Dudas para David

- ~~¿Le gusta 144 a caballo o lo quiere aún más rápido?~~ Aprobados la carrera y el trote a 144 (David, 2026-12-28). Se confirma en el móvil; se cambia en un número.
- ¿Que dentro de las jaulas ande siempre?

## Cómo quedó (2026-12-26)

Hecho como dice esta spec, con los números propuestos: 90 corriendo, 144 al trote y 5 segundos con el mando. Las reglas, en `core/pace.ts`; quien las usa, `WorldScene.moveKeeper`.

- **La carrera** se ve en el parque con `cuidadora-corre` (46 dibujos: uno es para medir). Llega después de arrancar el juego: hasta entonces, anda.
- **De andar a correr** la velocidad sube en 0,2 s, pero el dibujo cambia en el mismo momento, no al apoyar un pie. En el juego no se nota.
- **Del toque al mando, corriendo:** en vez de pasar a andar de golpe, frena en 0,2 s y cuenta 5 segundos.
- **Luna** va 1,25 veces lo que la cuidadora en cada momento y no afloja hasta alcanzarla.
- **Medido en el juego** (2026-12-26, PC, zoo grande con la vista nueva): de la entrada a los cerdos, 19,0 s corriendo; de los cerdos a los leones, 19,9 s corriendo y 12,4 al trote. Luna, nunca a más de 33 px.
- **Memoria de las hojas en 3D** en ese recorrido, con todas las jaulas compradas: 151 MB a pie y 161 a caballo, como mucho. En un móvil está sin medir.
- **Un arreglo de paso:** cada dibujo en 3D que desaparecía dejaba un aviso sin quitar en la escena (`dress`, `world/Leon3d.ts`). Lo cazó «montar y bajarse muchas veces…», de `repaso-213.spec.ts`.
- **Pasos partidos** en trozos de 8 px también en las rutas: ni una valla ni la puerta donde se baja del caballo se saltan con un tirón.

## Para que David lo revise

Todo en `zooesponji-private/art-work/monta-3d/`:
- `carrera.gif` y `lamina-pasos.png`: ¿le gusta cómo corre?
- `trote.gif`: ¿144 a caballo, o más rápido?
- `capturas/`: en el juego, en móvil, tableta, 568×320 y con la vista nueva.
- En su móvil: si marea a caballo, y si con el mando 5 segundos son muchos o pocos.

**Pruebas viejas cambiadas** (David lo aprueba el 2026-12-26: «los test tienen que cambiarse en coherencia con TODO lo nuevo»):

| Prueba | Antes | Ahora |
|---|---|---|
| `caballos3d.spec.ts`, «los cuatro con su hoja…» | Montado, el dibujo de siempre | En cada fotograma, un solo Canela en 3D: suelto, montado y otra vez suelto |
| `caballos3d.spec.ts`, «sin sus hojas…» | Sin hojas, montaba con el dibujo de siempre | No monta: ella sigue a pie, el caballo vuelve y el dibujo de siempre no sale al montar. En el recinto, sin sus hojas, sigue el de siempre |
| `repaso-213.spec.ts`, «cambiar de idioma con el caballo esperando…» | 1,6 veces andar | 2,25 con los dibujos en 3D; 1,6 sin ellos |
| `caballos.spec.ts`, «la cuidadora montada…» | El dibujo de siempre montada | Una nueva, en 3D: con la hoja tardando, espera a pie, y en ningún fotograma sale el de siempre ni se separan jinete y caballo. La vieja queda solo para cuando hay arte sin los dibujos en 3D |

«Montada: va más deprisa…» (`caballos.spec.ts`) pasa sin tocarla: mide antes de que ella acabe de subirse.
