# CLAUDE.md

Contexto para agentes que trabajen en este repositorio. Visión general y estado en el [README](README.md); cómo
está hecho el juego, comandos y protocolos en [`game/README.md`](game/README.md). Léelos antes de planificar.

## Qué es esto

Zoo Esponji: juego infantil (5–12 años) para Android hecho con Phaser 4 + TypeScript + Capacitor (`game/`), publicado
en Google Play dentro de «Diseñado para Familias». Además: servidor de la comunidad (`server/`), web
www.zooesponji.com (`web/`) y herramientas (`tools/`: Matomo, comunidad). El repositorio es **público**.

## Comandos (desde `game/`)

```bash
npm run dev            # juego en http://localhost:5173
npm run typecheck
npm test               # Vitest (unitarias)
npm run test:e2e       # Playwright (pruebas de juego; la tanda completa, 2–3 horas: mejor npm run pruebas:todas)
npm run build
```

Más comandos (arte, mapa, tráiler, jugadores con IA) en `game/README.md`.

## Invariantes que no se tocan

**Nada privado en GitHub.** El repo es público. Nunca van aquí:
- Arte de los packs de VectoRaith, que se usó con licencia comercial hasta la 2.13.0 y sigue en archivos del paquete
  de la 2.14.0. La licencia prohíbe redistribuir los packs o sus recortes. Los dibujos propios hechos con Blender y
  ayuda de la IA, estrenados en la 2.14.0, también van al repo privado `zooesponji-private`. Las capturas del juego
  para revisar se guardan fuera del repo.
- Datos del servidor: IP, usuarios, rutas, nombres de base de datos, cifras de los frenos. Los hooks
  `.githooks/pre-commit` y `pre-push` (con gitleaks y la lista ignorada `.githooks/prohibido.local`) lo vigilan. Si
  aparece un dato del servidor nuevo, se **añade a esa lista**. En una carpeta de `.claude/worktrees/` hay que
  copiar antes `prohibido.local` desde la carpeta principal.
- Secretos: tokens (`tools/matomo/.env.local`), identificadores reales de AdMob, `keystore.properties`, claves de
  Play. Nunca se leen ni se muestran.
- Lo que mandan los jugadores al servidor (puede llevar nombres de menores).
- Lo que David diga que es privado (paneles de datos, guías de publicación): va en `zooesponji-private` o en
  `docs/privado/` (ignorado).
- Enlaces a GitHub desde el juego o la web.

**Es para niños.** Nada de identificadores del jugador en las estadísticas, ni enlaces externos, chat o datos
personales dentro del juego. Los anuncios, solo los de AdMob en modo infantil. Ninguna promesa en los textos legales
que no se haya comprobado en el servidor real. Nunca se tocan anuncios reales en el móvil de David: para probarlos,
`VITE_ADMOB_TESTING=1`.

**Sin palabras siempre que se pueda.** Muchos jugadores no leen: iconos, números, dibujos y la mano guía antes que el
texto (`game/README.md` › Interfaz). Lo que tenga que llevar texto va en **todos los idiomas del juego** (`game/src/data/strings/`),
árabe de derecha a izquierda incluido.

**Lo publicado no se rompe.** Un guardado viejo se tiene que poder leer siempre: los campos nuevos llevan su valor
por defecto y una prueba en `save.test.ts`. Un cambio en el servidor tiene que funcionar también con la versión del
juego que ya está en Play.

**Nombre público: David Plaza.** En la prensa, la web o un PDF nunca «David Pladel». `davidpladel` solo como cuenta,
dominio y correo.

## En cada evolutivo (cosa nueva del juego)

1. **Rama:** las novedades van en la rama abierta del momento (hoy `feat/release-2.15.0`, en GitHub). No
   se fusiona con `main` ni se crea otra rama sin que David lo pida.
2. **Spec y plan** en `docs/superpowers/specs/` y `plans/` antes de escribir código. El trabajo se reparte por
   oficios, cada tarea en su hilo ([`docs/equipo.md`](docs/equipo.md)); quien lo hace no lo revisa.
3. **Estadísticas de Matomo, siempre.** Todo lo que el niño pueda tocar o le pueda pasar lleva sus eventos. Se
   siguen los 7 pasos de `game/README.md` › «Estadísticas: qué hacer con cada cosa nueva»: aviso en el bus, traducción
   en `analyticsEvents.ts` con su prueba, acción única en `eventCatalog.ts`, tabla «Estadísticas (Matomo)» en la spec
   (y la spec añadida a la lista de `eventCatalog.test.ts`), `tiene` si se compra algo, apartado en
   `tools/matomo/resumen.mjs` y las estadísticas apagadas en los jugadores con IA. Si la novedad no lleva eventos, la
   spec dice por qué.
4. **Cada recinto lleva su cartel redondo** con el dibujo del animal, junto a la entrada: todas las jaulas y también los
   acuarios. Un recinto nuevo no se da por terminado sin él.
   **Textos en todos los idiomas del juego** y, si es un animal, su página del libro (`game/README.md` › Añadir un animal). Los
   dibujos propios siguen el protocolo de `game/README.md` › Arte.
5. **Pruebas de cada cosa, en todos sus casos.** Cada acción, evento o cosa que pase en el juego lleva su prueba
   (unitaria y, si se ve o se toca, de juego con Playwright), una por cada caso de uso posible: el normal, el que se
   salta o cancela, el que ya lo tenía de antes, el de la partida vieja, el que no lee, pantalla baja apaisada… Y
   **cada fallo que aparezca** (lo encuentre David jugando o salga en una revisión) lleva primero una prueba que lo
   reproduzca y falle; después se arregla y se ve pasar. Claude lanza los tipos, las unitarias y las pruebas de
   juego de lo que toca. La tanda entera la lanza David (`npm run pruebas:todas`) o GitHub (commit con `[juego]` en el
   mensaje). Una prueba no se cambia, se salta ni se borra para que pase: si la prueba es la que está mal, se le
   explica antes a David. Las pesadas van de una en una (`--workers=1`), nunca varios navegadores o jugadores con IA a la vez.
   **Para no atascarse:** solo se arregla lo del bloque. Un fallo que no es del bloque (textos de otra pantalla,
   pruebas viejas que se cuelgan) se apunta en la spec como pendiente y se sigue. Un mismo arreglo, como mucho dos
   intentos; al tercero se para, se apunta y se avisa. En cada bloque, solo las pruebas de juego (Playwright) de lo que se
   ha tocado: las nuevas y las de las pantallas que el cambio toca directamente. Las unitarias (`npm test`, rápidas)
   y `typecheck`, enteras. La tanda entera de pruebas de juego (`textos-caben` incluida), una sola vez, cuando estén
   todos los bloques de la versión y antes de sacarla. Si un bloque pasa de 3 horas, se para y se resume lo que queda.
   **Mientras duren los bloques de la 2.14.0** (David, 2026-12-28; manda sobre lo de arriba): en cada cambio, solo `typecheck` y las unitarias
   directamente relacionadas (`npx vitest related --run <ficheros>`). Las pruebas de juego nuevas se escriben, pero **ninguna de juego se lanza hasta que
   estén todos los cambios**; entonces, la tanda entera. Cada bloque deja apuntadas en `docs/ESTADO.md` las suyas sin lanzar.
6. **Lo visual lo valida David** jugando o con capturas: no se da por terminado sin su prueba.
7. **Documentación al día al cerrar cada bloque:** README raíz (estado y hoja de ruta), `game/README.md`, el apartado
   «Cómo quedó» o «Estado» de la spec y las casillas del plan.

## Al sacar versión

- La versión se cambia en los sitios de la tabla de `game/README.md` › Versión; el `versionCode` sube en 1 por cada
  subida a Play.
- **A Play se envía todo a la vez:** prueba cerrada, producción y cambios de la ficha, en un solo envío y con el permiso de
  David cada vez. Pasos en `docs/privado/play-store.md` §5.
- **Las notas de versión de Play las revisa David** en español antes de traducirlas a los idiomas de la ficha.
- Antes de dar el AAB, se abre y se comprueban la fecha, la versión, los identificadores y la privacidad.
- La web no se actualiza sola: pasos en `web/README.md`.
- El commit de la versión lleva `[juego]` en el mensaje y GitHub pasa las pruebas de juego. Solo vale si es el último de
  la subida y la subida toca `game/`. Se miran las 11 partes de `juego` acabadas: el verde de `rapida` no basta. Sin eso,
  no se saca.
- GitHub no tiene los dibujos y se salta las pruebas que los necesitan (busca `test.skip` en `game/tests/e2e/`): esas se
  pasan en el PC, con el arte importado, antes de sacar versión.
- Revisión doble, al final y por partes (David, 2026-12-28): primero Astra 6.3 (Codex), en un hilo nuevo y sin tocar nada; después Opus 5.6 con
  `/code-review`, en otro hilo que no haya escrito el código, que además comprueba los avisos de Astra. Solo se arregla lo que se confirme, cada
  fallo con su prueba antes.

## Git

- Git lo hace Claude (guardar, subir, fusionar cuando se pide). A David no se le dan comandos de git.
- Puede haber otra sesión trabajando en la misma carpeta: `git add` y `git commit` en el mismo comando, y después
  `git log -1 --stat` para comprobar que el commit es el tuyo.
- Mensajes de commit en español con prefijo (`feat(tutorial): …`, `docs: …`, `fix: …`).

## Qué modelo usar hasta el 4 de enero de 2027 a las 14:00 (David, 30/12/2026)

Queda poco Claude esta semana. Hasta esa hora, esto manda sobre cualquier «Opus» o «Sonnet» escrito en los planes. Después se vuelve a ellos.

- **Normal:** Codex, GPT-6.2 Sol (`gpt-6.2-sol`), esfuerzo medio. Un fallo difícil: el mismo, en alto.
- **Pequeño o repetitivo:** GPT-6.1 Terra (`gpt-6.1-terra`), esfuerzo medio.
- **Solo si Sol en alto no basta, y para la revisión de Codex:** GPT-6.3 Astra (`gpt-6.3-astra`), esfuerzo medio. Gasta cuatro veces más que Sol.
- Al lanzar un hilo o un agente se indica siempre el modelo. Nunca en modo rápido (`priority`): gasta el doble.
- Claude, solo si David lo pide. La segunda revisión, la de Opus, espera al 4 de enero o a que David la autorice.

## T3 Code (desde el 2026-12-28)

- David trabaja en T3 Code. Cada bloque va en su propio hilo, en la carpeta donde ya está la rama abierta («New thread in this worktree»),
  **de uno en uno**. El hilo principal lo lanza, recibe el aviso al acabar, encarga la revisión y abre el
  siguiente. El reparto por oficios, los principios y los objetivos están en [`docs/equipo.md`](docs/equipo.md) (David, 2027-01-01). Hilos visibles en
  el lateral; nada de ayudantes ocultos, y los agentes no lanzan otros.
- **El límite es de todo el PC** (David, 2026-12-29): tres agentes trabajando a la vez como mucho, sumando los de otros proyectos, y uno solo
  con navegador, Blender o midiendo. Antes de abrir un hilo o lanzar pruebas de juego se miran los hilos en marcha de todos los proyectos y la
  memoria libre: si ya hay tres o quedan menos de 3 GB, se espera. Aquí, un solo agente
  escribiendo cada vez y dos en total como mucho.
- No se usa «New worktree»: la copia nace sin los dibujos importados ni `prohibido.local`. La limpieza automática de worktrees, apagada: puede
  borrar esos ficheros, que git ignora.
- Los botones del proyecto (jugar, pruebas rápidas, tanda entera) están en los ajustes de T3 Code, no en el repo.
- Los identificadores `local_…` de planes viejos son de la app anterior y ya no sirven: los hilos se buscan por su título.

## Hablar con David

- En español llano, sin jerga de git ni de programación sin explicar.
- Lo que tenga que lanzar él va en PowerShell, un comando por bloque, diciendo desde qué carpeta y qué salida
  indica que ha ido bien, **al final del mensaje**.
- Lo que toque el servidor o el VPS: primero sus notas privadas del servidor (fuera del repo), nada sin preguntar.
