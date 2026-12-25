# Plan: correr a pie, trotar y montar en 3D

> Specs: `../specs/2026-12-25-correr-y-trotar-design.md` y `../specs/2026-12-25-monta-3d-design.md`. Lo hace la sesión «Caballos en 3D», sin subagentes. Commits locales, nada subido;
> el arte, solo en el repo privado. Blender, **solo con «Te toca»**. `game/src`, cuando el exterior y recintos hayan guardado lo suyo.

## 1. Reglas, sin dibujos ni Blender (cuando se abra `game/src`)

- [ ] `core/pace.ts` y su prueba, primero la prueba: ¿corre?, el mando (5 segundos en `STICK_RUN_AFTER_MS`, margen de 0,3 s), la frenada y el dibujo según la distancia. Sin Phaser.
- [ ] Partir en trozos de 8 px los pasos de las rutas y mirar la puerta en cada uno. Primero la prueba que falla con un tirón de 500 ms.
- [ ] Luna, con la velocidad real de cada momento y sin bajar de 80. Prueba: 60 s de carrera y de trote sin perderla.

## 2. Láminas para David (Blender, lo primero del turno)

- [ ] La carrera: tira de 8 dibujos de lado, de frente y en diagonal, y GIF moviéndose por el suelo a 90 px por segundo, al lado del andar. Mirar que los pies no patinen, a 160 y a 200 px.
- [ ] El trote: lo mismo con Canela y la cuidadora encima, a 144, con el caballo suelto al lado para ver que no encoge.
- [ ] La cuidadora montada en los cuatro caballos (lámina quieta de la monta).
- [ ] David dice sí, o qué cambia. **Sin su sí no se sacan las hojas.**

## 3. Hojas (Blender)

- [ ] `cuidadora-corre`: 45 dibujos.
- [ ] `caballo-*-trote`: 160 dibujos, los cuatro caballos.
- [ ] `monta-cuidadora`: 40 del trote, 5 de pie y 5 con la silla vacía.
- [ ] Revisar bordes, guardar los scripts y los `.blend`, y commit en el repo privado.

## 4. Conectarlo

- [ ] Importar. `atStart3d`, solo para `cuidadora-parque`; las demás, al hacer falta.
- [ ] A pie: regla en `goTo`, mando y teclado, jaulas, tutorial, y arrancar y frenar en 0,2 s.
- [ ] A caballo: `Mount` en 3D (spec de la monta), trote, velocidades y diagonales.
- [ ] `NEAR_PX` a 145 y medir la memoria en el peor recorrido a caballo.

## 5. Comprobar y cerrar

- [ ] Tipos y unitarias, enteras. De juego, `correr3d` y `monta3d`, tres casos cada una, de una en una.
- [ ] Explicar a David las pruebas viejas que cambian, **antes** de tocarlas.
- [ ] Capturas en móvil, tableta y 568×320. Tiempos medidos en el juego frente a los de la spec.
- [ ] README, `game/README.md`, «Cómo quedó» en las dos specs y pendientes al día.
- [ ] David lo prueba en su móvil: velocidad, mareo y mando.

## 6. Después

- [ ] Visitantes montados, cuando su sesión tenga los modelos.
- [ ] Luna en 3D, con carrera.
