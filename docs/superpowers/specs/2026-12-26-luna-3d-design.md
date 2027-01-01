# Luna en 3D

**Estado: publicado en la 2.14.0.** Luna lleva sus dibujos en 3D en el parque y la tienda. Las notas fechadas recogen la preparación.

**Estado (2026-12-26): aprobada por David («Luna perfecta»).** Su forma, color, brillo y tamaño (18 px) ya no se cambian. Sus movimientos, vistos,
y **puesta en el juego** (parque, salas, peana y libro). Falta que David la vea en el móvil y pasar su prueba de juego. Viene del [paquete D](2026-12-26-todo-nuevo-design.md). Cómo es ella no se describe aquí.

## Lo primero: cuatro imágenes

De frente, de lado, tumbada y al lado de la cuidadora, en una lámina con una tira a tamaño de juego sobre fondo claro y oscuro.
Alto propuesto de pie, con orejas: **18 px** (la cuidadora, 36). Es un número de `lamina.py`: se cambia sin volver a dibujar.

## Cómo está hecho

En el repo privado, `art-work/luna-3d/` (pasos en su `LEEME.md`):

- `luna_forma.py`: medidas, colores y posturas, solo números. Una función coloca las mismas piezas en cualquier postura; la cabeza se hace una vez y solo se mueve.
- `luna_juego.py`: lo hace en Blender con las luces y herramientas comunes.
- `boceto.py`: una vista rápida sin Blender, para corregir medidas. No es el dibujo bueno.
- `lamina.py`: junta la lámina y avisa si algo toca el borde.

Hechas en Blender el 2026-12-26, con dos correcciones tras mirar las muestras. El `.blend` está guardado y revisado (se abre entero).

## Movimientos

Salen del modelo aprobado: comprobado que, sin postura, las piezas quedan exactamente donde estaban.

| Hoja | Dibujos | Qué lleva |
|---|---|---|
| `luna-paseo` | 51 | `anda-<vista>0..5` y `pie-<vista>0` en cinco vistas; `quieto0..3`; `sienta0` y `sentada0..2`; `tumbada0`, `tumbada1`, `duerme0`, `duerme1`; `contenta0..3` |
| `luna-corre` | 31 | `corre-<vista>0..5` en cinco vistas, al galope, y `pie-lado0` para medir |
| `retratos/` | 2 | Libro: sentada y mirando al niño. Tienda: de pie, con una pata levantada |

Todas miran a la izquierda, como las demás especies. Son las del paquete D más las cinco de pie, que son norma en todas. El peluche lo hace la tienda.

Dibujados el 2026-12-26: dos hojas de 154 KB en total (unos 9 MB en memoria). Ningún dibujo toca el borde. Corregido al mirarlos: de espaldas no se veía el
rabo, negro sobre negro; ahora lo menea más hacia los lados. Para verlos: `luna-gestos.png` y `luna-gestos.gif`, en `art-work/luna-3d/` del repo privado.

## Cómo quedó en el juego (2026-12-26)

- **Qué dibujo toca:** `core/luna3d.ts` (`LunaLife`), sin Phaser. Anda según lo que avanza y corre cuando la cuidadora corre o va a caballo (77 px/s o más).
  Parada: mira hacia ella, menea el rabo, a los 4 s se sienta, luego se tumba y se duerme. En la puerta de un recinto se sienta antes.
- **Contenta:** al comprarla o llegar al parque, cuando la cuidadora vuelve de un recinto tras 3 s de espera, al tocarla y, a veces, al mirar algo en una sala (antes daba un saltito).
- **En pantalla:** `world/Luna3d.ts`, la misma en el parque y, con `ShopPet`, en la tienda, la clínica y el acuario. Mide 18 px en el parque y 19 dentro (la cuidadora, 38).
- **Sin Luna antigua:** fuera su hoja de píxeles y el 🐕, también con la vista de siempre. Si su hoja no llega, no se ve nada y se vuelve a pedir a los 10 s.
  `pet-luna.png` se sigue importando, sin usarse: se quita con los demás dibujos antiguos.
- **Retratos:** `menus-3d/retratos.py` mete en su lámina `luna` (libro) y `luna-tienda` (peana). Ahora el libro pide esa lámina también con la vista de siempre.
- **Zancada:** 40 px andando y 50 corriendo, más larga que la de sus patas: con la justa irían tan deprisa que serían un borrón.

**Pruebas.** Unitarias: `luna3d.test.ts`, y las de `bookArt`, `analyticsEvents` y `eventCatalog`. En `bookArt.test.ts` cambió una línea: decía que Luna no tenía retrato
y ahora lo tiene. De juego, `tests/e2e/luna3d.spec.ts`, escrita y **sin pasar** (tanda final), igual que `luna.spec.ts` con la Luna nueva. Mirado en el navegador:
parque (en las dos vistas), carrera, tienda, peana, clínica, acuario, libro y tocarla. Sin mirar: detrás del caballo y esperando en la puerta de un recinto.

## Lo que falta

1. Que David la vea en el móvil.
2. Pasar `luna3d` y `luna` en la tanda final.

## Estadísticas (Matomo)

| Cuándo | Categoría | Acción | Nombre |
|---|---|---|---|
| El niño toca a Luna en el parque | `parque` | `luna-toca` | — |

Lo que hace sola no se cuenta. Comprarla, mirarla en la tienda y tenerla (`tiene`) ya se contaban y no cambian.
