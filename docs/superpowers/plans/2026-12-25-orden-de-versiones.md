# Qué va en cada versión: propuesta de diciembre

Fecha: 2026-12-25 · Estado: **2.14.0 publicada el 31-12-2026**.

David eligió sacar juntos el 3D, los arreglos, los carteles y las mejoras para quien no lee. La tabla de abajo conserva la propuesta de diciembre. Las ideas pendientes pasan al [plan de la 2.15.0](2027-01-01-version-2-15.md).

## El orden propuesto

| Versión | Qué lleva | Cuándo se saca |
|---|---|---|
| **2.14.0** | 1. Los cuatro arreglos. 2. Los carteles que abren sus animales. 3. Las mejoras para quien no lee, menos la de los animales que se paran. 4. Año del copyright (hecho) y Sasha malita (hecha) | Cuando David la juegue y la dé por buena |
| **La del 3D** (2.15.0 o 3.0.0) | Animales, parque, Luna, interiores y visitantes en 3D. Los animales que se paran. Capturas nuevas de la ficha y descarga más pequeña | Cuando esté entera y medida en un móvil de verdad |
| **Después** | Lo que elija David: animales que se escapan, heladería, taquilla, día y noche. Y Capacitor 9, en un bloque propio | — |

La **cuenta de AdMob** va por su lado: entra en la primera versión que salga después de que Google la apruebe. No conviene que una versión
la espere, pero sí empezarla ya, porque ese plazo no depende de nosotros.

## ¿El 3D en la 2.14.0 o en otra?

| | A favor | En contra |
|---|---|---|
| **3D en la 2.14.0** | Un solo estreno grande. Se juntan las ramas una vez. Lo que toca `Pens` y los recintos se hace una sola vez | Los arreglos y los carteles esperan a que acabe todo el 3D, y faltan parque, Luna, interiores y visitantes. Si algo falla tras publicar, cuesta más saber qué ha sido. La memoria y la fluidez no se han medido en un móvil |
| **3D en otra versión (recomendado)** | Los fallos se arreglan antes para quien ya juega. El 3D no lleva prisa. Las estadísticas de los carteles se miden sin mezclarse con el cambio de dibujo | Hay que juntar la 2.14.0 en la rama del 3D: hoy chocan pocos ficheros, pero los carteles y la tienda añadirán alguno. Los carteles se dibujan dos veces, aunque su sitio y su toque no cambian |

**Sacar solo los animales en 3D,** con el parque de siempre, no se recomienda: se mezclarían dos estilos de dibujo.

## Para que juntar las ramas cueste poco

- Al cerrar cada bloque de la 2.14.0, llevarlo a la rama del 3D, en vez de todo al final. Lo pide David, como siempre.
- Hoy han cambiado en las dos: lo de Sasha, `CureScene`, `ClinicScene`, `game/README.md` y la lista viva. Con los arreglos se sumarán `Pens`,
  `WorldScene` y `CleanScene`.
- Los carteles pasan de 12 a 13: apuntarlo en la spec del parque.

## Orden dentro de la 2.14.0

1. Los arreglos (tareas 1 a 4 de su [plan](2026-12-23-arreglos-2-14.md)): son la base de lo demás.
2. Los [carteles](2026-12-25-carteles-recintos.md): la novedad.
3. Las mejoras [para quien no lee](2026-12-25-sin-leer.md), bloques 1 a 6. Si hay prisa, los 4 primeros y el resto en la siguiente.
4. Tanda entera de pruebas, revisión del código y los pasos de «Para sacar la versión» de la [lista](2026-12-23-version-2-14.md).
