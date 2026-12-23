/**
 * Silla de montar provisional (2.13.0), a píxeles: la sola (pantalla de comida y botón de bajarse) y la apoyada en
 * la valla del establo. Dibujo propio (va al repo). El juego la pinta desde aquí si no hay arte cargado, y
 * `npm run make:horse-art` saca de aquí `art/caballos/silla.png` (32×16) para `art:import`.
 * Contorno #414040, colores planos y sin semitransparencia.
 */
export const SADDLE_PALETTE: Record<string, string> = {
  o: '414040',
  d: '6b3f27',
  b: '8d5a3b',
  l: 'c98d5a',
  r: 'e0b07a',
  s: 'b8b8b8',
  w: '9a6a3a',
  W: 'c48a4e',
};

/** La silla sola, vista de lado: cuero marrón, borde más claro y un estribo colgando. */
export const SADDLE_ALONE: readonly string[] = [
  '................',
  '................',
  '..oo........oo..',
  '.olro......orlo.',
  '.olbbo....obblo.',
  '..obbboooobbbo..',
  '..olllllllllo...',
  '.olbbbbbbbbbblo.',
  '.obbbbbbbbbbbbo.',
  '.odbbbbbbbbbbdo.',
  '..oddddddddddo..',
  '...oooo.ooooo...',
  '.....od.........',
  '....osso........',
  '....o..o........',
  '....oooo........',
];

/** La misma silla apoyada en el travesaño de una valla de madera. */
export const SADDLE_ON_FENCE: readonly string[] = [
  '................',
  '..oo........oo..',
  '.olro......orlo.',
  '.olbbo....obblo.',
  '..obbboooobbbo..',
  '..olllllllllo...',
  'oolbbbbbbbbbbloo',
  'oWbbbbbbbbbbbbWo',
  'owdbbbbbbbbbbdwo',
  'owwoddddddddowwo',
  'oooooooodooooooo',
  '.ow.o..osso..wo.',
  '.ow....o..o..wo.',
  '.ow....oooo..wo.',
  '.ow..........wo.',
  '.oo..........oo.',
];
