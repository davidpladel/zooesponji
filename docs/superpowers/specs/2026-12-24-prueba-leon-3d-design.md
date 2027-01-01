# Prueba: león y leona en 3D (spec y plan)

**Estado: publicado en la 2.14.0.** Esta fue la primera prueba del diseño que se publicó en la versión. Las notas fechadas recogen la preparación.

Rama `prueba/leon-3d`, sacada de `feat/release-2.14.0`. Es **solo una prueba**: según quede, David decide si se cambia
el resto del zoo. No se fusiona sin que lo pida.

## Qué se quiere

- Bills y Sasha se ven en 3D **en su recinto** y **al darles de comer**. El resto del juego sigue igual (también el
  libro, la tienda, los carteles, limpiar y curar, que siguen con el dibujo de siempre).
- En el recinto andan y, cuando se paran, respiran, mueven la cola, parpadean, guiñan un ojo, se pasan la pata por la
  cara y se rascan.
- Al comer: respiran y hacen los mismos gestos mientras esperan, siguen la comida con la cabeza, abren la boca cuando
  está cerca, mastican, se relaman, ponen cara de asco si no les gusta y se alegran con su favorita.

## Cómo

- El juego no pasa a 3D: Blender saca los dibujos (`art-work/leon-3d/leones_juego.py`, en el repo privado) y el juego
  los enseña. Son dibujos propios, con las medidas del león de `store/make_icon.py`.
- `art:import` copia las hojas de `art-work/leon-3d/juego/` y las apunta en `dibujos3d` del manifiesto. **Sin ellas, sale
  el león de siempre.**
- `core/leon3d.ts` decide qué dibujo toca (sin Phaser, con pruebas). `world/Leon3d.ts` pone el dibujo 3D encima del
  sprite de siempre, que deja de pintarse pero sigue mandando: posición, toques, zona donde se suelta la comida,
  tamaño y efectos no cambian.

## Estadísticas (Matomo)

Ninguna nueva: no hay nada nuevo que tocar ni comprar. Dar de comer y tocar al animal ya se cuentan.

## Plan

- [x] Modelo de león y leona, de pie y sentados
- [x] Hojas de dibujos (recinto y comida)
- [x] Importar y cargar, con reserva si faltan
- [x] Recinto: andar y gestos
- [x] Comida: mirada, boca, masticar, relamerse, asco y alegría
- [x] Pruebas unitarias y de juego
- [ ] David lo prueba y decide

## Cómo quedó (2026-12-24)

- 53 dibujos de recinto (128 px) y 36 de comida (320 px) por animal: unos 6 MB más de arte.
- Al pararse descansan 3 s más que los demás animales, para que les dé tiempo a sentarse y hacer gestos.
- El león no tiene comida favorita: levanta las patas de alegría al acabar de comer.
- Pendiente si sigue adelante: limpiar, curar, tienda, libro y cartel siguen con el dibujo del pack; malito, en 3D no
  tiene cara propia (solo el aviso de siempre); y mirar cómo va en un móvil modesto.

## Segunda parte: la cuidadora (2026-12-24)

David lo probó en el móvil: los leones se ven bien, pero la cuidadora queda pequeña a su lado (19 px de alto frente a 26).

- **Qué:** la cuidadora en 3D **solo por el parque**, como la de su vídeo (coleta alta con goma verde, camisa verde,
  cinturón, pantalón corto beige, calcetines blancos y botas), de unos 36 px. En la tienda, la clínica, el acuario y
  montada a caballo sigue la de siempre. Los visitantes, también.
- **Travesuras** (`core/cuidadora3d.ts`): tras 3,5–7 s sin moverla hace una, y descansa 10–20 s hasta la siguiente (David: con 2–4 iban muy seguidas): saluda, salta abriendo
  brazos y piernas, se estira, yoga a la pata coja, yoga flotando (sin esterilla: el morado del suelo quedaba raro), da saltitos, lee un libro y se ríe, baila, hace
  malabares con manzanas y gira el aro. No repite ninguna hasta que han salido todas. Al andar o tocar la pantalla, la
  deja. Durante el tutorial no hace ninguna.
- **Dibujos:** 81 de 200 px, `art-work/cuidadora-3d/cuidadora_juego.py` (repo privado).
- **Estadísticas:** ninguna nueva; no se toca ni se compra nada, las travesuras salen solas.
- **Pendiente si sigue adelante:** interiores, montada a caballo y visitantes, que a su lado quedan pequeños.
- **Probado por David (2026-12-24):** le convence; pidió espaciar las travesuras y quitar lo morado del suelo (hecho).

## Los siguientes personajes

David los irá pidiendo en esta misma rama. Los pasos, la referencia y el diario están en `art-work/PROTOCOLO-3D.md` del
repo privado. Los dibujos y modelos se suben solo a ese repo; el código se queda en esta rama, sin subir, hasta que él lo diga.
