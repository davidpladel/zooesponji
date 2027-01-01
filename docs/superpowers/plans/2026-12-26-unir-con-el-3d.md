# Unir la 2.14.0 con la rama del 3D

**Estado: publicada el 31-12-2026.** Las comprobaciones que siguen pendientes pasan al [plan de la 2.15.0](2027-01-01-version-2-15.md). Las notas fechadas de abajo recogen el trabajo previo a la publicación.

Mirado el 2026-12-26 sin unir nada (`git merge-tree`), entre `feat/release-2.14.0` (`f6402d9`) y
`claude/3d-animals-game-fd2eec` (`b6a950b`), que sigue cambiando: **repetirlo antes de unir**. Solo cuenta lo guardado en esa rama, no lo
que esté a medias en su carpeta. Se une cuando lo pida David.

**David (2026-12-26): la 2.14.0 sale con los gráficos nuevos y no puede verse nada del diseño antiguo.**

```bash
git merge-tree --write-tree --name-only --messages feat/release-2.14.0 claude/3d-animals-game-fd2eec
```

**Ensayado:** con los tres ficheros de código resueltos como dice la tabla, en una copia temporal fuera del repo, `tsc` no da ningún
error. No se han pasado pruebas sobre esa copia: van en la tanda final.

## Chocan cuatro ficheros: tres de `game/src` y el README

| Fichero | Qué choca | Cómo queda |
|---|---|---|
| `world/Pens.ts` | Las importaciones de arriba | Se quedan todas, con una sola línea de `riding`: `import { isRideable, visitorMountedPiece } from '../core/riding';` más las de `placeSigns` y `standing`. El filtro de `startRides` se junta solo |
| `scenes/ClinicScene.ts` | Dos líneas que el 3D añade tras el retrato de la cama | Se quedan las dos del 3D (`animal = portrait;` y `dressCareAnimal(…)`). Lo de Sasha (`found.companion`) está en la línea de encima en las dos |
| `README.md` (raíz, estado) | El párrafo «Siguiente versión, 2.14.0» cambió en las dos | El apartado «sale con todo nuevo» y sus cinco pasos, del 3D; debajo, el párrafo de la 2.14.0 **de aquí**, que dice qué arreglos están hechos |
| `systems/analyticsEvents.ts` | Los avisos del mapa: aquí llevan su propia cuenta (`planAt`) y el 3D añade los de comprar | Los de aquí para `plan-opened`, `plan-go` y `plan-closed`; los dos del 3D para `plan-bought` y `plan-bought-go`; **y además lo de abajo** |

**Ojo con el mapa que se abre al comprar.** Avisa con `plan-bought` y nunca con `plan-opened`. Si solo se juntan las líneas, si la app
se cierra con ese mapa abierto no sale su `plano-cierra`, y el rato en segundo plano se cuenta de más. `plan-bought` también tiene que empezar la cuenta:

```ts
on('plan-bought', ({ pens }) => {
  this.planAt = this.time();
  this.send('plano', 'plano-compra', undefined, pens);
});
```

Con su prueba, que falla primero: comprar, 7 segundos con el mapa, `goingBackground`, y al volver a abrir sale `plano-cierra` = 7.

## Se juntan solos, pero hay que mirarlos

| Fichero | Qué comprobar |
|---|---|
| `CureScene.ts`, `CleanScene.ts` | Se conservan las dos cosas: el progreso (`resizeData`, `again`, `mountedTimes`) y el dibujo 3D (`skin`). Al cambiar el tamaño, el animal 3D vuelve en el paso en que estaba, con el barro que quedaba |
| `WorldScene.ts` | La condición de la lección de montar en `tickCare` sigue delante de `this.care.update`. El 3D ha cambiado mucho este fichero (correr y monta) |
| `care.ts`, `lessons.ts`, sus pruebas y `sasha-malita.spec.ts` | Sasha malita está hecha en las dos ramas; `sasha-malita.spec.ts` es idéntica. Que no quede nada repetido |
| `README.md`, `game/README.md`, `2026-12-23-version-2-14.md` | Leer lo juntado: son textos largos y puede quedar una frase vieja |

## Que no se vea nada del diseño antiguo

**1. Hoy, al unir, el juego publicado saldría entero con el parque antiguo.** El parque, los menús y el zoo grande solo se ven en desarrollo
(`?vista=b&mapa=grande`). Son **dos** interruptores en `core/vista.ts` y hay que encender los dos a la vez: `GROUND_RATIO` (parque y
menús) y `zooMapFile` (zoo grande). Con uno solo sale una mezcla.

**2. Lo que ya está programado de la 2.14.0 no mete ningún dibujo ni pantalla nueva.** Solo usa los que hay:

| Cosa | Con el 3D |
|---|---|
| Sasha malita en la clínica y en la cura | Sale en 3D: ya la visten `dressCareAnimal` y sus hojas |
| Cura y limpieza al cambiar el tamaño | Usan la ventana que haya. Medicinas y herramientas siguen siendo las de siempre (punto 4) |
| Caballos malitos, estadísticas y copyright | No dibujan nada |

**3. Lo que está escrito y sin programar sí nacería con el estilo antiguo si se hace desde esta rama.** Se programa **después de unir**,
con las piezas de `ui/wood.ts` y `ui/bookArt.ts`:

| Plan | Qué se vería antiguo |
|---|---|
| [Carteles](2026-12-25-carteles-recintos.md) | La ventana `SignScene`, las hojas y los animales y siluetas del recuento; en `picture()` vale la del 3D. El medallón del acuario del plan es el del zoo de siempre: usar el del parque nuevo |
| [Sin leer](2026-12-25-sin-leer.md), mejoras 1, 4, 5 y 7 | La mano y el globito, el tablón, las huellitas de la tienda y el fondo del contador |
| Sin leer, mejora 6 (mapa al comprar) | Ya hecha en el 3D: no se programa aquí |

El fondo del contador también está hecho en el 3D, así que la mejora 7 sobra si solo se publica la vista nueva.

**4. Lo antiguo que queda en la rama del 3D aunque se enciendan los dos interruptores** (leído en su código y sus documentos, sin verlo en el juego):

| Qué | Cómo está |
|---|---|
| **Animales mientras cargan sus hojas** | Mientras llega la hoja 3D, o si falta, se ve **el dibujo de siempre** (`Animal3d.ts`). En un móvil lento puede verse el antiguo un momento: habría que esconderlo o enseñar otra cosa |
| Visitantes, y los que van montados | Spec escrita; dibujos por hacer |
| Cuidadora a caballo y caballo montado | Programada en el 3D (`7412baf`, `8142241`): dice que el de siempre no se ve nunca al montar. Sin comprobar aquí |
| Interiores de tienda, clínica y acuario, con los tenderos y los veterinarios | Spec escrita; dibujos por hacer. `ShopScene`, `ClinicScene` y `AquariumScene` no miran el aspecto nuevo |
| 13 comidas, 5 herramientas de limpiar y 4 medicinas | 22 piezas de Blender por hacer (parte 6 de los menús) |
| Mano del tutorial | En píxeles |
| Luna, en el parque y en el libro | Hecha en la rama 3D el 2026-12-26: la antigua ya no sale |
| Delfines, en la pecera y en el libro | Sin empezar: David quiere hablarlo antes |
| Ardillas y pavos reales | Los de siempre: David no ha dicho si pasan a 3D |
| Emojis sueltos: 🤒 en la cama y en el recinto, 🪙 y corazones al cobrar, 🙋 y 🏆 de votar, 🦁 de girar el móvil | No son del diseño antiguo del zoo, pero desentonan: que decida David |

**Fuera del juego** también se ve lo antiguo: las capturas de la ficha de Play, la web, los tráileres y el kit de prensa.

## Después de unir

1. `npm run typecheck` y `npm test`.
2. De juego, con el PC libre: `arreglos-214`, `cuidados`, `lecciones`, `sasha-malita`, `caballos`, `tutorial-montar`, `mapa-compra`, `menus3d` y las del 3D de la cura y la limpieza.
3. **Al encender la vista nueva para todos,** las pruebas de juego que dan por hecho el mapa y los sitios de siempre pueden fallar. Pasarlas y
   mirar una por una si es la prueba o el juego; ninguna se cambia sin explicárselo antes a David.
4. Una prueba nueva que falle si en el juego publicado sale alguna textura antigua: es la única manera de asegurar la norma de David.
5. Copyright: si el 3D ha traído textos con «© 2026», `strings.test.ts` lo avisa.
