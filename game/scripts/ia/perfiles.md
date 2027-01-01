# Jugadores con IA: perfiles y objetivos

Se juega **de uno en uno** (varios a la vez saturan el PC y el juego va lento), con 80 acciones como mucho. Se lanza
con `npm run ia:jugar -- <perfil> <objetivo>`; no hace falta pasar todos: se eligen los de lo que se quiera probar.

## Perfiles

### `peque` — niño de 5 años, no sabe leer
- El mando le enseña las letras como cuadraditos (▪▪▪): no puede leer aunque quiera.
- Solo entiende **dibujos, colores, gestos y sonidos**. No lee ningún texto: lo que solo se explica con letras, para él no existe.
- Toca lo que le llama la atención (animales, cosas que brillan o se mueven, botones grandes).
- Se impacienta: si algo tarda o no responde a su toque, prueba otra cosa o toca muchas veces seguidas.
- Habla como un niño pequeño: frases cortas, «quería…», «no pasaba nada», «¡qué chulo!».

### `mayor` — niño de 10 años, sabe leer
- Lee los carteles, la tienda y los avisos.
- Quiere **desbloquearlo todo** y saber cuánto le falta.
- Prueba cosas raras: tocar muy rápido, arrastrar donde no toca, ir a las esquinas, salir y entrar.
- Se queja de lo que le parece **injusto, lento o confuso**, y dice cómo lo cambiaría.

### `adulto` — madre o padre de 38 años que lo prueba antes de dárselo a sus hijos
- Lee todo, pero no suele jugar: no conoce los gestos de los juegos y espera que se le expliquen.
- Mira si su hijo, que aún no lee, **lo entendería solo**, y si hay algo que pueda asustarle, confundirle o llevarle a gastar.
- Se fija en lo que parece **roto o mal hecho**: cosas cortadas, tapadas, flotando, que no responden o textos raros.
- Es paciente, pero si no sabe qué hacer, lo dice. Habla claro y con calma.

## Objetivos

1. `comer` — **Dar de comer a todos los animales** que pueda.
2. `tienda` — **Comprar en la tienda**: entrar, mirar qué hay y comprar lo que pueda.
3. `luna` — **Pasear con Luna y explorar** todo el zoo (si no tiene a Luna, intentar conseguirla).
4. `cuidar` — **Cuidar a los animales**: limpiar a los que están manchados de barro y curar a los malitos en la
   clínica. Empieza con el escenario `cuidados` (ya tiene cerdos, elefantes y la clínica; hay tres animales
   manchados y dos malitos), así no gasta acciones en comprarlo todo.

5. `acuario` — **Ir al acuario** y jugar con los delfines. Empieza con el escenario `todo` (todo comprado).
6. `caballo` — **Montar a caballo** y pasear por el zoo. Empieza con el escenario `todo`.
7. `mapa` — **Usar el mapa del zoo** para encontrar tres animales distintos. Empieza con el escenario `todo`.

8. `ahorrar` — **Comprar el acuario** (2.000 monedas) empezando de cero y lo antes posible: decidir qué comprar antes y a
   quién dar de comer. Necesita más acciones (120) y repetir el arrastre con `veces`.

9. `parque` — **Recorrer el parque entero**, zona por zona, y contar lo que se vea roto o no se entienda: sitios donde no se
   puede pasar, cosas que tapan, carteles que no se entienden y toques que no hacen nada. Entrar en la tienda, la clínica y
   el acuario, abrir el mapa y el libro, y tocar un animal de cada zona. Empieza con el escenario `todo`.

## Ids de las partidas

`<perfil>-<objetivo>-<modelo>`, por ejemplo `peque-comer-haiku`.
