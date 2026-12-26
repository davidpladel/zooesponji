# Luna en 3D

**Estado (2026-12-26): guion preparado, sin pasar por Blender.** Solo imágenes quietas; no hay hojas de animación ni nada en el juego hasta que David
diga que se parece. Viene del [paquete D](2026-12-26-todo-nuevo-design.md). Cómo es ella no se describe aquí.

## Lo primero: cuatro imágenes

De frente, de lado, tumbada y al lado de la cuidadora, en una lámina con una tira a tamaño de juego sobre fondo claro y oscuro.
Alto propuesto de pie, con orejas: **18 px** (la cuidadora, 36). Es un número de `lamina.py`: se cambia sin volver a dibujar.

## Cómo está hecho

En el repo privado, `art-work/luna-3d/` (pasos en su `LEEME.md`):

- `luna_forma.py`: medidas, colores y posturas, solo números. Una función coloca las mismas piezas en cualquier postura; la cabeza se hace una vez y solo se mueve.
- `luna_juego.py`: lo hace en Blender con las luces y herramientas comunes.
- `boceto.py`: una vista rápida sin Blender, para corregir medidas. No es el dibujo bueno.
- `lamina.py`: junta la lámina y avisa si algo toca el borde.

Comprobado: las posturas en boceto, la lámina con esos bocetos, y el guion entero con un Blender de mentira (nombres y cuentas).
**Sin comprobar:** cómo queda de verdad en Blender (piel, brillo, collar, unión de las orejas).

## Lo que falta

1. Con el turno de Blender: muestra, corregir hasta dos veces, lámina buena y `.blend`.
2. **David dice si se parece** y si el alto le vale.
3. Con su sí: andar y correr en cinco vistas, quieta, sentarse, dormitar y contenta, más retratos y peluche (tabla del paquete D). Son posturas nuevas en
   `cuerpo()`, no otro modelo; faltan por escribir las de andar, correr y sentarse.
4. Ponerla en el juego con sus pruebas.

## Estadísticas

Ninguna: aquí no hay nada que el niño toque. Al ponerla en el juego se mira si cambia algo de lo que hoy ya se cuenta de Luna.
