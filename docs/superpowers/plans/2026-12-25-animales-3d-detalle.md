# Animales en 3D — detalle de los bloques 6 a 14

> Borrador del 2026-12-25, escrito **sin Blender y sin tocar el juego**. Completa a `2026-12-24-animales-3d.md`: sus reglas mandan (una sesión por
> bloque, sin subagentes, cinco vistas, pruebas mínimas, dos intentos por arreglo, tres horas por bloque). La sesión principal repasa cada bloque antes
> de lanzarlo. Lo investigado de cada especie, en `art-work/<especie>-3d/COMPORTAMIENTO.md` del repo privado.

Los números de línea son de la mañana del 2026-12-25, con otra sesión tocando el código a la vez: si no cuadran, buscar por el nombre.

## Lo que vale para todos (leer antes de cualquier bloque)

Encontrado leyendo el código. Cada punto se arregla **una vez**, en el primer bloque al que le toque.

1. **Falta el alto de casi todos los aspectos.** `HEIGHT_3D` (`game/src/data/looks3d.ts:10`) solo tiene un alto por especie más algunas crías. Sin
   alto, `dressPenAnimal` (`game/src/world/Animal3d.ts:96`) deja el dibujo de siempre **sin avisar**. Cada bloque dice los que añade.
2. **La cabeza de los altos no se puede tocar.** La zona de toque se calcula con el radio, no con el alto (`tapDistance`, `game/src/core/interaction.ts:79`,
   con `TAP_REACH` 14, `WorldScene.ts:59`): llega a unos 22 px sobre los pies en caballo y cebra, 32 en la jirafa y 36 en los elefantes. En 3D miden 39,
   35, 66 y 49. Un niño toca la cara. Primero le toca a los **caballos**.
3. **La carita 🤒 y los corazones salen a media altura:** `anchorOf` (`Pens.ts:813`) sube 16 px más el radio, y `hearts` y `celebrate`, 14–16 fijos. En
   una jirafa quedan en mitad del cuello. Con el alto de `HEIGHT_3D` se arregla para todos. También en los caballos.
4. **Los amigos no se mastican.** `STOOP.especial` (`looks3d.ts:36`) agacha y mastica. Vale para manzanas; no para la gallina de las ovejas ni la piedra de los pingüinos.
5. **Memoria del móvil.** Medido con los 17 animales hechos: cada hoja `paseo` ocupa 4,4–5,8 MB ya abierta, aunque pese 0,1 MB en disco; cada `comida`,
   14,7 MB; cada `cuidado`, 4,9 MB. Ninguna se suelta nunca. Con los 52 animales, solo las de paseo serían unos 270 MB. Antes de la tanda final conviene:
   hojas `paseo` a 96 px en todo lo que mida menos de 16–20 px, y soltar `comida` y `cuidado` al cerrar su pantalla. **Es lo que más puede hacer que un
   móvil barato se cierre**, y el tope de 40 MB del plan no lo ve, porque mira el disco.
6. **Pruebas mínimas** de cada bloque, las del plan: tipos, `npx vitest related --run <archivos tocados>` y una prueba de juego de 3 casos como mucho.
7. **Al acabar cada bloque**, como siempre: tira, GIF y foto en el privado, documentos al día, commits en los dos repos sin subir e informe. No empezar el siguiente.

Hojas que se repiten en todos, y que abajo se llaman **«las comunes»**:
- `paseo`: `quieto0-3`, `parpadeo0-1`, `guino0-1`, `estornuda0-3`, `bosteza0-2` y, en las cinco vistas, `anda-*0-7` y `pie-*0`.
- `comida` (320 px): `quieto0-3`, `parpadeo0-1`, `guino0-1`, `mira-` y `abre-` a `izq`, `cen` y `der`, `agacha0-1`, `mastica0-3`, `relame0-2`, `asco0-2`, `feliz0-2`.
- `cuidado` (320 px): `enfermo0-3`, `estornuda0-3`, `feliz0-2`.

---

## Bloque 6 — Ovejas (una sesión)

Lana, Bolita, Trueno, Algodón y Rizos (`PENS.ovejas`, especie `oveja`; aspectos `oveja`, `oveja-bolita`, `oveja-trueno`, `oveja-algodon` y `oveja-rizos`: ya son
cinco, no hace falta `OWN_LOOK_3D`). En el libro (`es.ts:232-240`): Lana, «la primera oveja de la granja. Su mejor amiga es una gallina»; Bolita, «redonda
y tostada. Cuando corre parece una pelota de lana»; Trueno, «la oveja negra. Tiene nombre de tormenta, pero es muy miedoso»; Algodón, «tan suave que los
visitantes no quieren dejar de acariciarlo»; Rizos, «la lana gris y llena de caracoles. ¡Nunca se peina!».

- **Comidas** (`animals.ts:107`): lechuga y maíz, `come`; gallina, `especial` (**amiga**, `foods.ts`); carne y calcetín, `rechaza`.
- **Altos** (`HEIGHT_3D`): `oveja` 20 (ya está), `oveja-bolita` 19, `oveja-trueno` 20, `oveja-algodon` 21 y `oveja-rizos` 20.
- **Recinto:** 256×176 px, sin agua: **no beben**. Estorban el árbol (16×16) y el tocón (32×16); rocas, margaritas y girasoles se pisan.
- **Reutiliza:** la pieza común tal cual, como las cabras (`rest: 'pie'`). Ni `drinks` ni `swims`.

### Tarea 1: Dibujar

- [ ] Leer `oveja-3d/COMPORTAMIENTO.md`. Modelo de una pieza: el cuerpo es una nube lisa con bultos suaves, **no bolas pegadas**. Cara sin lana y ojos grandes con brillo.
  Blancos en crema, no puros (protocolo). Trueno, con bordes algo más claros, como las panteras.
- [ ] Imagen quieta de las cinco, también a 20 px, junto a Nube (la cabra blanca) y Bills. Si Lana y Nube se confunden, retocar: a las cabras ya les pasó al revés.
- [ ] Las comunes, más en `paseo`: `pasta0-3`, `rumia0-1`, `bala0-1`, `sacude0-3`, `estira0-1`, `brinca0-3` y `propio0-4`; en `comida`, `mimo0-2` (frota la cara contra la gallina).
  `propio`: Lana, la gallinita en la cabeza; Bolita, rueda y acaba sentada; Trueno, respingo y se asoma; Algodón, se infla; Rizos, sopla el rizo.

### Tarea 2: En el juego

- [ ] `especial` propio: `mimo` y `feliz`, sin `agacha` ni `mastica` (punto 4 de arriba). Prueba unitaria: en ese gesto no sale ningún dibujo de comer.
- [ ] **No romper las caricias.** `pet` (`Pens.ts:875`) las aparta de quien pasa a menos de 14 px, las lleva hacia el visitante parado y hace que sigan 5 s a la
  cuidadora. Pone un destino aunque estén a mitad de un gesto, y el gesto se corta: está bien así, pero hay que verlo. Los corazones, según el punto 3.
- [ ] Que Bolita no ruede de verdad por el recinto: gira en su sitio. Moverse durante un gesto se saltaría los choques de `core/flock.ts`.
- [ ] Ir en rebaño: **no se hace**. Lo de verdad sería seguirse, pero `follows` solo existe para los que nadan (`core/animal3d.ts:35`) y las caricias ya las juntan.

### Tarea 3: Pruebas y enseñar

- [ ] `tests/e2e/ovejas3d.spec.ts`, sin azar y que falle antes: las cinco con su hoja y un visitante que acaricia a una, con corazones; lechuga, `come`, gallina, `mimo` sin
  masticar, y carne, `asco`; malita y curada.
- [ ] Tira, GIF y foto con un visitante dentro. Para la tanda final: `recintos` y lo que haya de la granja de contacto.

**Puede fallar:** que parezcan cabras; que Trueno sea una mancha negra; que Rizos a 20 px sea solo una oveja gris (caracoles grandes y pocos, no muchos y finos).
