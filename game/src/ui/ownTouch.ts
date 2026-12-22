import * as Phaser from 'phaser';

/**
 * ¿El dedo bajó con esta escena en marcha? Llamar en `create`. Si bajó en otra ventana y se levanta cuando ya se ha
 * cerrado (o en el zoo, y se levanta ya en la tienda), ese toque no es para aquí: la cuidadora echaba a andar sola
 * hacia el dedo (David, 2026-12-22).
 */
export function trackOwnTouches(scene: Phaser.Scene): (pointer: Phaser.Input.Pointer) => boolean {
  // `downTime` es la hora del aviso del navegador, con el mismo reloj que `performance.now()`.
  let since = performance.now();
  const wake = (): void => void (since = performance.now());
  scene.events.on(Phaser.Scenes.Events.RESUME, wake);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.RESUME, wake));
  return (pointer) => !(pointer.downTime < since);
}
