# Luna en 3D

**Estado (2026-12-26): aprobada por David («Luna perfecta»).** Su forma, color, brillo y tamaño (18 px) ya no se cambian. Sus movimientos y los dos
retratos están dibujados; falta que David la vea moverse y ponerla en el juego. Viene del [paquete D](2026-12-26-todo-nuevo-design.md). Cómo es ella no se describe aquí.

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

## Lo que falta

1. Que David la vea moverse.
2. Ponerla en el juego con sus pruebas (hoy usa la hoja 2D de mascotas: `createPet` y `petPortrait` en `Actors.ts`).
3. Su retrato en la lámina del libro (`menus-3d/retratos.py`), que hoy solo recoge animales con hoja de comida.

## Estadísticas

Ninguna: aquí no hay nada que el niño toque. Al ponerla en el juego se mira si cambia algo de lo que hoy ya se cuenta de Luna.
