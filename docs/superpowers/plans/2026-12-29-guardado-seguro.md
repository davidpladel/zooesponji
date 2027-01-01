# Plan: guardado seguro

**Estado: publicada el 31-12-2026.** Las comprobaciones que siguen pendientes pasan al [plan de la 2.15.0](2027-01-01-version-2-15.md). Las notas fechadas de abajo recogen el trabajo previo a la publicación.

Spec: [2026-12-29-guardado-seguro-design](../specs/2026-12-29-guardado-seguro-design.md). Primero la prueba que falla, después el arreglo. Solo tipos y unitarias relacionadas; las de juego se escriben y no se lanzan.

- [x] Los tres fallos, reproducidos con unitarias.
- [x] `core/save.ts`: `readSave` salva dato a dato y dice qué estaba mal; tope de monedas exacto.
- [x] `core/saveKeeper.ts`: dos copias con sello, elegir, rescatar, escribir en orden y reintentar.
- [x] `systems/storage.ts` y `createStore.ts`: los fallos se dicen, espera con tope, un solo almacén y el de la copia.
- [x] `systems/session.ts`: usa el guardián; el juego no espera al disco.
- [x] Estadística `guardado-fallo` (los 7 pasos).
- [x] Casos de «Qué falta por probar» de Astra, con unitarias. Partidas viejas con páginas reales, compras recién hechas y dos enfermos.
- [x] Pruebas de juego escritas, sin lanzar. Pasos para el A52.
- [x] Documentación, guardar y subir.
- [x] Sin sitio en el móvil no se juega: `SpaceGuard`, `NoSpaceScene`, `FreeSpacePlugin.java`, textos en 18 idiomas y estadística `espacio`.
- [x] Los tres fallos raros de la revisión doble: juntar las dos copias en dos casos y estadísticas apagadas si el corte se las llevó.
- [ ] Lanzar las pruebas de juego, en la tanda final: `sitio.spec.ts` (nueva, 7 pruebas), el paso «móvil sin sitio» de `textos-caben.spec.ts`, `guardado.spec.ts` (nueva, 5 pruebas) y la de la 2.12.0 en `acuario.spec.ts` (retocada).
- [ ] Probarlo en el A52, con los pasos de abajo.

## Pasos para el Samsung A52

Para cuando haya una app de prueba de la 2.14.0. Tiene que ir firmada igual que la instalada, o Android obliga a desinstalar y se pierden los datos. Con anuncios de prueba. Apuntar antes las monedas y los animales.

1. **Actualizar.** Con la 2.13.0 y una partida avanzada (Luna, clínica, varias jaulas, libro empezado, estadísticas apagadas), instalar encima la nueva. Tiene que estar todo igual, también las estadísticas apagadas.
2. **Cerrar y abrir** tres veces, jugando un poco cada vez. No se pierde nada.
3. **Matar la app mientras guarda.** Comprar un animal y, al momento, forzar la detención desde los ajustes de Android. Diez veces, unas al instante y otras a los 2 o 3 segundos. Al abrir: o está la compra con las monedas ya descontadas, o no está y las monedas siguen. Nunca una cosa sin la otra.
4. **Quitarla de recientes** nada más comprar, y **apagar el móvil** con el juego abierto. Lo mismo.
5. **La segunda copia existe.** Con el móvil conectado al PC (lo hace Claude, solo con la app de prueba), comprobar que `zooesponji_v3_save_copia` está en el WebView. Después, estropear la principal y abrir: sigue todo.
6. **Poco espacio.** Llenar el móvil hasta dejar menos de 10 MB: en la portada sale «¡Llama a un mayor!» y no se puede jugar. Borrar algo y volver al juego: la pantalla se quita sola y está la partida anterior. Probar también «mirar otra vez» y la puerta.
   Después, llenarlo a mitad de una partida, cerrar, liberar y abrir: está la partida anterior, como mínimo. Si Android no deja llenarlo tanto, subir el límite.
7. **Volver de segundo plano** tras una llamada y tras un anuncio de prueba. Sigue todo.
8. **Que no se note.** Comprar y dar de comer seguido: sin tirones ni esperas nuevas.
