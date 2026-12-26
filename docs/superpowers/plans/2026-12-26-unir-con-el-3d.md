# Unir la 2.14.0 con la rama del 3D

Mirado el 2026-12-26 sin unir nada (`git merge-tree`), entre `feat/release-2.14.0` (`b4a918a`) y `claude/3d-animals-game-fd2eec`
(`d5c5e60`), que sigue cambiando: **repetirlo antes de unir**. Solo cuenta lo guardado en esa rama, no lo que esté a medias en su carpeta.
Se une cuando lo pida David.

```bash
git merge-tree --write-tree --name-only --messages feat/release-2.14.0 claude/3d-animals-game-fd2eec
```

## Chocan dos ficheros, los dos fáciles

| Fichero | Qué choca | Cómo queda |
|---|---|---|
| `game/src/world/Pens.ts` | Las importaciones de arriba | Las tres: `import { layFlat, ratioOf, standUp } from './standing';` y `import { isRideable, visitorMountedPiece } from '../core/riding';` (sin repetir la de `riding`). El filtro de `startRides` se junta solo |
| `game/src/scenes/ClinicScene.ts` | Dos líneas que el 3D añade tras el retrato de la cama | Se quedan las dos del 3D (`animal = portrait;` y `dressCareAnimal(…)`). Lo de Sasha (`found.companion`) está en la línea de encima en las dos |

## Se juntan solos, pero hay que mirarlos

| Fichero | Qué comprobar |
|---|---|
| `CureScene.ts`, `CleanScene.ts` | Se conservan las dos cosas: el progreso (`resizeData`, `again`, `mountedTimes`) y el dibujo 3D (`skin`). Al cambiar el tamaño, el animal 3D tiene que volver en el paso en que estaba: el barro que quedaba en la limpieza y, tras curar, sin la cara de malito |
| `WorldScene.ts` | La condición de la lección de montar en `tickCare` sigue delante de `this.care.update` |
| `care.ts`, `lessons.ts`, `care.test.ts`, `lessons.test.ts`, `sasha-malita.spec.ts` | Sasha malita está hecha en las dos ramas: que no quede nada repetido |
| `README.md`, `game/README.md`, `2026-12-23-version-2-14.md` | Leer lo juntado: son textos largos y puede quedar una frase vieja |

## Después de unir

1. `npm run typecheck` y `npm test`.
2. De juego, con el PC libre: `arreglos-214`, `cuidados`, `lecciones`, `sasha-malita`, `caballos`, `tutorial-montar` y las del 3D de la cura y la limpieza.
3. Copyright: si el 3D ha traído páginas o textos con «© 2026», `strings.test.ts` lo avisa.
