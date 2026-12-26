import Phaser from 'phaser';

/** El verde de la cruz de la clínica (David, 2026-12-26: la roja está protegida y no se usa en ningún sitio). */
export const CLINIC_GREEN = 0x2e9650;
const WHITE = 0xffffff;
const OUTLINE = 0x4e342e;

/**
 * Cruz de la clínica: verde, redondeada y con una huella blanca, con borde blanco y contorno oscuro para que se vea sobre cualquier fondo. Se
 * dibuja con `Graphics` (no hace falta arte). `x`, `y` es el centro; `size`, el ancho total de la cruz. Con `bare`, solo la cruz: para ponerla
 * sobre un fondo blanco.
 */
export function addClinicCross(scene: Phaser.Scene, x: number, y: number, size: number, bare = false): Phaser.GameObjects.Container {
  const g = scene.add.graphics();
  const arm = size * 0.48;
  const half = size / 2;
  const plus = (inset: number, color: number): void => {
    g.fillStyle(color, 1);
    const round = Math.max(1, arm * 0.3 - inset * 0.5);
    g.fillRoundedRect(-arm / 2 + inset, -half + inset, arm - 2 * inset, size - 2 * inset, round);
    g.fillRoundedRect(-half + inset, -arm / 2 + inset, size - 2 * inset, arm - 2 * inset, round);
  };
  const border = Math.max(1, size / 16);
  if (!bare) {
    plus(-border, OUTLINE);
    plus(0, WHITE);
  }
  plus(bare ? 0 : border, CLINIC_GREEN);
  // La huella: la almohadilla y sus cuatro dedos.
  const paw = size * 0.115;
  g.fillStyle(WHITE, 1).fillEllipse(0, paw * 0.75, paw * 2.5, paw * 2);
  for (const [dx, dy] of [[-1.55, -0.35], [-0.6, -1.3], [0.6, -1.3], [1.55, -0.35]] as const) g.fillEllipse(dx * paw, dy * paw, paw * 0.95, paw * 1.2);
  const box = size + 2 * border;
  return scene.add.container(x, y, [g]).setSize(box, box);
}

/** Radio del botón redondo respecto al ancho de la cruz que lleva dentro. */
export const CROSS_BUTTON_RADIUS = 0.65;

/**
 * Cruz con aspecto de botón: disco blanco con borde verde, sombra y un aro que parpadea, con la cruz dentro.
 * Es redondo y la zona táctil es justo el disco (`Phaser.Geom.Circle`), para que no se pulse por accidente al lado.
 * `x`, `y` es el centro; `size`, el ancho de la cruz. Devuelve el botón y el aro (para que la escena lo haga latir).
 */
export function addClinicCrossButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  size: number,
): { button: Phaser.GameObjects.Container; ring: Phaser.GameObjects.Arc; radius: number } {
  const radius = Math.round(size * CROSS_BUTTON_RADIUS);
  const shadow = scene.add.circle(0, Math.max(3, radius * 0.1), radius, 0x000000, 0.28);
  const ring = scene.add.circle(0, 0, radius * 1.18, WHITE, 0.55);
  const disc = scene.add.circle(0, 0, radius, WHITE, 1).setStrokeStyle(Math.max(3, Math.round(radius * 0.14)), CLINIC_GREEN, 1);
  const outline = scene.add.circle(0, 0, radius + Math.max(2, Math.round(radius * 0.06)), OUTLINE, 0).setStrokeStyle(2, OUTLINE, 1);
  const cross = addClinicCross(scene, 0, 0, size * 0.84, true);
  const button = scene.add.container(x, y, [shadow, ring, disc, outline, cross]).setSize(radius * 2, radius * 2);
  return { button, ring, radius };
}
