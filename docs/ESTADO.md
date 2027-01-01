# Estado del proyecto

Actualizado el 1-1-2027.

## Versión publicada

- **2.14.0 (versionCode 18)** en Google Play desde el 31-12-2026, en producción y prueba cerrada, con la ficha en 21 idiomas. En `main` desde el 1-1-2027, etiqueta `v2.14.0`.
- David la probó el 1-1-2027 y dijo «todo ok». El aviso de actualización está encendido (`minima` 0, `ultima` 18, `grande` true). La portada web y el kit de prensa `20261231` se publicaron el 31-12. AdMob quedó «Lista» el 1-1.
- La [última tanda de GitHub con el commit de la versión](https://github.com/davidpladel/zooesponji/actions/runs/52939635741) quedó en rojo. Hay 14 pruebas que esperan el mapa o los dibujos anteriores: `parque` (5), `retoques-213` (2), `mapa` (2), `vista` (2), `zoo-grande` (1) y `recorrido` (2). No se observó un fallo del juego.
- Las validaciones, medidas de las copias de prueba y tandas anteriores están en el [histórico de la 2.14.0](historico/2026-12-31-estado-2.14.0.md).

## Por dónde seguir

La rama abierta es `feat/release-2.15.0`, creada desde `main` en la misma carpeta de trabajo que el 3D (`.claude/worktrees/3d-animals-game-fd2eec`). La 2.15.0 y el versionCode 19 son provisionales. El juego y Android siguen en la 2.14.0 (18).

El [plan de la 2.15.0](superpowers/plans/2027-01-01-version-2-15.md) recoge lo que queda: actualizar las 14 pruebas y repetir la tanda, quitar del paquete los dibujos antiguos (en marcha) y vigilar cierres y bloqueos en Play. La privacidad corregida y «Moon» en la portada inglesa se publicaron el 2-1-2027. David decide qué entra en la siguiente versión. La meta a 90 días es que más niños vuelvan a jugar. Los encargos propuestos están en [Equipo](equipo.md).

La copia local `refs/respaldo/antes-de-limpiar` **no se sube nunca**.

## Decidido por David (no volver a preguntarlo)

- **Todo nuevo:** en la 2.14.0 no se ve nada del diseño antiguo, ni emojis que hagan de dibujo, ni un dibujo viejo de reserva mientras carga otro. Las pruebas cambian en coherencia, sin exigir menos.
- **Los niños no pierden sus avances** al crecer el zoo.
- Vista B, la más tumbada. Estilo de las láminas aprobadas para todo el parque. «Zoo Esponji» en el arco, igual en todos los idiomas.
- Bancos, carritos y papeleras, junto al camino y mirando hacia él. Río, viento y cascada con vida; el viento, en el mismo sentido para todo. Sin pato en la barca.
- Los avisos del juego no tapan a la cuidadora; los objetos del parque sí pueden. Tableros con el mismo mapa del botón, sin «estás aquí».
- Cruz de la clínica verde con huella. Ojos A de los elefantes. Cuello largo de las jirafas.
- En el acuario solo se enseñan los animales que hay dentro: delfines. Por ahora, los delfines no se ponen malitos (28; ya es así y tiene su prueba en `acuario.test.ts`).
- **Que los animales suban al tocar** la montaña o el columpio: sí, pero en una versión posterior (28). En la 2.14.0 suben solos.
- **Tamaños de los animales** (pandas, Jose, Pío y panteras) y sus colores: se quedan como están, menos Miga y Kiko (28).
- **Cosas del parque que hacen algo al tocarlas y sonidos de los animales**, el canto de Kiko incluido: sí, pero cuando todo lo demás esté hecho y el juego esté bien (28).
- **Menús:** portada solo con ▶, índice del libro sin nombres, avisos de aprender sin frase, Ajustes con nombres, «¿Salir?» con dibujos y el mapa, como están (28).
- Luna no cambia de forma, color, brillo ni tamaño.
- **Visitantes:** cejas sobre la piel, nunca sobre pelo, velo o gorro; parejas de la mano; quien va en silla de ruedas y el abuelo del bastón no montan. Los dos cuidadores llevan el
  uniforme de la cuidadora y son graciosos, pero no tontos; saludan de varias maneras y no siempre.
- La cuidadora corre si el destino está lejos o en el borde, o tras unos 5 segundos de mando; a caballo va más deprisa.
