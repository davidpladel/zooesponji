# Recintos: lo que haré en mi turno del juego

**Estado: publicada el 31-12-2026.** Las comprobaciones que siguen pendientes pasan al [plan de la 2.15.0](2027-01-01-version-2-15.md). Las notas fechadas de abajo recogen el trabajo previo a la publicación.

Fecha: 2026-12-26 · Estado: **en marcha.** Las casillas marcadas están programadas, con tipos y unitarias en verde; sus pruebas de juego, escritas y sin lanzar. Cumple el «Paquete C» de [2.14.0 con todo nuevo](../specs/2026-12-26-todo-nuevo-design.md) y lo que quedó de
[trepar y jugar](../specs/2026-12-25-trepar-y-jugar-design.md). Los guiones de dibujo y sus bocetos, en el repo privado (`art-work/pavo-3d/` y `art-work/ardilla-3d/`).

## 1. Pavos y ardillas (`world/ParkLife.ts`)

Las reglas de `core/park.ts` no cambian: cuántos hay, velocidades, moneda y dos minutos entre granos.

- [x] **Lo primero, los árboles.** (`parkTrees3d` en `core/park.ts`.) En el zoo grande, `parkTrees` solo conoce seis: los cerezos del mapa (`cherry-tree`). Los otros 201 (`arbol`, `arbol_alto` y cinco cerezos más) son piezas del parque y no salen en el
      mapa. Sin tocarlo, solo habría ardillas junto a los cerezos. Con la vista nueva se sacan de `puestos` (`arbol`, `arbol_alto`, `cerezo`), quitando los de dentro de recintos, edificios y agua como hoy.
      Prueba: en cualquier trozo de camino con árboles a la vista sale una ardilla.
- [x] **Vestirlos con su hoja** (`world/ParkBeast.ts`). Alto: pavo 20; ardillas 12, con la cola (9 hasta las orejas).
- [x] **Sin dibujo antiguo de reserva:** hasta que llega la hoja no se ven, no se pueden tocar y no suenan. Si falla, se vuelve a pedir. La hoja de la ardilla roja se pide solo cuando toca una roja.
- [x] **Pavo:** `anda`, `pie` y `quieto` según esté; al comer, `pica` 0-1-2-1-2-3 hacia el lado del grano, y se quita el movimiento de agacharse por código. La cola se abre con los seis dibujos, tiembla y se cierra al revés.
      Con «reducir movimiento», abierta y sin temblar.
- [x] **Ardilla que trepa detrás de la copa.** Hoy sube 14 px y se desvanece. En los árboles nuevos la copa empieza a 20 px del pie (`arbol`), 18 (`cerezo`) y 23 (`arbol_alto`): sube eso más su alto, y se recorta por la línea de la copa
      en vez de desvanecerse. No vale ponerla detrás del árbol: el tronco y la copa son un solo dibujo y tampoco se la vería en el tronco. La línea, en una tabla por pieza, con su prueba.
- [x] **La ardilla que come:** la spec trae tres dibujos de sentada, pero hoy ninguna se para nunca. **Decidido el 2026-12-26 por la sesión principal:** 1,2 s comiendo al pie del árbol antes de echar a correr; si la tocan, huye en el acto. No da nada ni cambia cada cuánto salen. Con su prueba, también la de tocarla mientras come.
- [ ] El maíz y la moneda que sube son de los paquetes A y B: aquí solo se cambia de dónde se cogen.

**Estadísticas:** ninguna nueva; `squirrel-tapped` y `peacock-tapped` siguen igual.
**Pruebas:** unitarias de árboles, alto de la copa y orden de los dibujos; de juego, dar grano (normal, antes de dos minutos y yéndose a mitad), tocar una ardilla, verla subir, hoja que tarda y pantalla baja apaisada. `parque.spec.ts` y
`revision-213.spec.ts` miran los dibujos de hoy, con la vista de siempre, y siguen igual: cuando se encienda la vista nueva habrá que cambiarlas, explicándolo antes.
Las nuevas, en `pavos-ardillas-3d.spec.ts`: **escritas y sin lanzar**.

## 2. Ovejas que suben a la loma y a los fardos

**Dibujos nuevos: ninguno.** Para saltar vale `brinca` (4) y arriba valen `quieto`, `parpadeo`, `guino`, `bosteza` y `rumia`.

- [x] En `data/perches.ts`, dos piezas de `ovejas` (repisas ya medidas en `repisas.json`):

| Pieza | Repisas (lado, fondo, alto) | Entrada, desde el pie | Camino | A la vez |
|---|---|---|---|---|
| `loma_ovejas` | (-13, 5, 21) y (24, 2, 10) | (50, 22), delante de los escalones de piedra | 24 → -13, saltando | 2 |
| `fardos` | (-20, -3, 8), (0, 0, 17) y (18, 1, 25) | (-42, 4), por el fardo bajo | los tres, saltando | 1 |

- [x] La entrada de la loma cae a unos 28 px de la pelota de lana. `perch.test.ts` ya vigila que esté en suelo libre; si se tocan al verlo, se mueve la entrada, no la pelota.
- [x] En `looks3d.ts`, a `oveja`: `perches: { gestures: ['guina', 'bosteza', 'rumia'], leap: range('brinca', 4) }`. Nada de sacudirse, pastar ni balar arriba.
- [x] **Van en rebaño** (`herd: 0.8`): las demás no siguen a la que está arriba, ni un visitante la acaricia.
- [ ] Pruebas (escritas en `trepar.spec.ts`; falta lanzarlas): una sube y baja sola; la llaman y baja; malita no sube; siempre queda alguna en el suelo; con el mapa de hoy, nada cambia.

## 3. Jirafas que comen de lo alto

**Dibujos nuevos: sí, cuatro por jirafa, ocho en total.** Hoy hay cuello estirado con la boca cerrada (`vigila`) y lengua fuera con la cabeza a su altura (`lengua`), pero ninguna masca con la cabeza alta en la hoja del recinto: juntarlas daría
un salto del cuello de 9 px. Los ocho caben en los huecos que ya sobran en su hoja (81 dibujos en 88 casillas): **no gastan más memoria.**

Medido en los dibujos de hoy: el morro queda a 63 px del suelo, y a 72 con el cuello estirado del todo. Las puntas de los ramos se ven a unos 58 px en la acacia de tamaño 1 y algo más abajo en las otras dos; las hojas siguen hacia
arriba. Con el cuello a medio estirar, el morro cae dentro del ramo en las tres.

- [x] Para `jirafas_juego.py`, dentro de `if SHEET == "paseo":` (de medio lado, como al beber):

```python
ALTO = dict(view=62, yaw=0, estira=.5, nod=-14, lid=None)
F["alto0"] = de(ALTO, boca="cerrada", ojazos=1.08)                                    # mira la rama
F["alto1"] = de(ALTO, boca="abierta", larga=FUERA, estira=.6, nod=-22, rebote=-10)    # saca la lengua y agarra
F["alto2"] = de(ALTO, boca="cerrada", happy=(1, 1), tilt=5, orejas=14)                # masca
F["alto3"] = de(ALTO, boca="poco", happy=(1, 1), tilt=-5, orejas=6)
```

      Se sacan con los ocho nombres sueltos y se vuelve a pasar `hojas.py`. En la muestra hay que mirar que la lengua suba hacia la rama: `FUERA` cuelga hacia abajo, y puede hacer falta otra lista de puntos hacia arriba.
- [x] `core/branches.ts` y `data/branches.ts`: de cada acacia alta, sus ramos: (-35, 68) y (41, 68) en `acacia_alta`, sin contar el de dentro, que cae sobre el tronco; (-45, 68) y (23, 70) en `acacia_alta2`. Por su tamaño en el mapa (1, 0,92 y 0,9).
- [x] Se ponen a 22 px del ramo, por fuera, mirando al tronco y un poco por delante, para que la cabeza se pinte sobre las hojas. Una jirafa por árbol. Solo valen los sitios en suelo libre.
- [x] Copia de cómo beben (`drink` en `Pens.ts`): unas ganas propias cada 45 s, ir, comer unos 6 s y volver a pasear. Beber manda. Se corta si la llaman, está malita o empieza el tutorial.
- [x] Al agarrar, tres hojitas que caen, si no se ha pedido «reducir movimiento».
- [x] Al importar los dibujos: mirar que el morro cae en la rama (`reach: 22`; medido en los dibujos, el morro queda a 23 px del centro y a 58 del suelo) y que las hojitas salen de su boca.
- [ ] Pruebas (unitarias en verde; la de juego, escrita en `trepar.spec.ts` y sin lanzar): llega y come con el morro dentro del ramo en los tres árboles; se corta al llamarla; dos jirafas no van al mismo árbol; no pisa el agua ni la valla; con el mapa de hoy, nada.

**Estadísticas de 2 y 3:** ninguna; el niño no toca nada nuevo.

## Orden y dudas

1. **Dibujos sacados el 2026-12-26** (repo privado, `a3d4542`): el pavo abre la cola con los ojos abiertos (David). Eran: muestra de pavo y ardillas, mirarla, todos los dibujos, y los ocho de las jirafas.
2. Con el juego: **código hecho el 2026-12-26.** Los dibujos están importados. **Visto en el juego el 2026-12-26** con la vista nueva, sin errores: pavo que pica y abre la cola, ardilla que come, corre y se mete en la copa de `arbol`, `arbol_alto` y `cerezo`, ovejas en la loma y en los fardos, y jirafa comiendo de la rama.
   Corregido al mirarlo: la cuidadora se ponía delante del pavo y le tapaba la cola; ahora le echa el grano desde un lado (`feedingTile`). Falta el visto bueno de David y lanzar las pruebas de juego.

- Sin dudas abiertas. Los ocho dibujos de las jirafas, en este turno de Blender, después de pavos y ardillas.
