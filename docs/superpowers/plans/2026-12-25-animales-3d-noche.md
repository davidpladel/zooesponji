# Animales en 3D — normas de la noche del 2026-12-25

David lo pidió así: «mientras duermo tienes que acabar todos los animales […] no deben parar para pedir permisos ni nada, ya revisaré todos cuando
acabes, tienes todas las pautas». Este documento manda sobre lo que digan los bloques si se contradicen.

## Orden

Patos → pantera 1 → ovejas → cerdos → caballos → gallinas y gallo → pingüinos → jirafas → cebras → gacelas → elefantes → muestra del parque.
Cada uno en su sesión y **de uno en uno**: comparten carpeta, Blender y PC. Nadie empieza hasta que la sesión anterior le escribe «te toca».

## Qué leer

`CLAUDE.md`; las reglas y el último bloque hecho en `2026-12-24-animales-3d.md`; la spec `../specs/2026-12-24-animales-3d-design.md` (reglas, tamaños,
«Lo decidido por David» y el último «Cómo quedó»); el detalle de tu especie en `2026-12-25-animales-3d-detalle.md` y su `COMPORTAMIENTO.md` en el repo
privado (si aún no están, los investigas y escribes tú); y `art-work/PROTOCOLO-3D.md`, con `art-work/comun-3d/` y el modelo de la especie más parecida.

## Lo que hay que conseguir en cada especie

- Parecidos al animal real, tiernos y graciosos; que cada uno se distinga sin leer; cabeza grande, ojos grandes con pupila y brillo, cuerpo liso y mate de
  una pieza. Nada de bolas pegadas ni ojos con aro. Altos de `HEIGHT_3D`.
- Hojas `paseo`, `comida` y `cuidado`, con las cinco vistas, su gesto propio, agua o barro si le toca, malito y curado.
- Reutilizar las piezas comunes; lo nuevo, como dato de la especie. A los demás animales no les cambia nada. Sin hojas, sale el dibujo de siempre.
- Antes de sacar todos los dibujos: una imagen quieta de todos, también a tamaño de juego y junto a Bills, mirada con ojo crítico. Si no convence, se
  corrige una vez y se sigue.

## Pruebas mínimas

Tipos; unitarias de lo tocado (`npx vitest related --run <archivos>`); y una prueba de juego de esa especie, de 3 casos como mucho, con `--workers=1`. Ninguna
de otros animales: se apuntan en la «Tanda final». Ninguna prueba se cambia, se salta ni se borra para que pase.

## Sin esperar a David

- Las dudas de gusto se deciden con estas pautas y se apuntan en «Dudas para David» de la spec. No se acaba el turno con una pregunta.
- Si algo se bloquea o se deniega, no se rodea por otra vía: se hace el resto, se apunta y se sigue.
- Dos intentos por arreglo y unos 60 minutos por especie; tope, 2 horas. Al pasarse, se guarda lo que funcione y lo que falte queda apuntado. Lo que se guarda no
  rompe el juego: si una especie no llega, se queda con su dibujo de siempre.

## Al acabar

1. Tira, GIF y foto del recinto en el repo privado. Casillas, spec («Cómo quedó»), `README.md` y `game/README.md` al día.
2. Commits locales en los dos repos: solo los archivos propios, por su nombre, y luego `git log -1 --stat`. **No se sube nada**, ni se fusiona, ni se crean ramas.
3. Nada en marcha: ni Blender, ni pruebas, ni el puerto 5173. Solo se paran los procesos propios.
4. Escribir a la sesión siguiente «Te toca: …», con lo aprendido que le sirva en pocas líneas. **También si no se ha podido terminar.**
5. Informe final corto en español llano: qué hay, qué falta, dónde están las imágenes y qué pruebas se pasaron.
