import * as Phaser from 'phaser';
import type { Rect } from '../core/interaction';
import { uprightMatrix } from '../core/vista';

/**
 * Con la vista tumbada la cámara aplasta el suelo (`zoomY` menor que `zoomX`). Lo que está de pie se endereza al pintarlo: se le pasa
 * al motor una matriz que estira lo mismo, alrededor de la raya donde pisa. Su posición, su escala y su giro no se tocan. Donde la
 * cámara no aplasta (tienda, comer…), no hace nada.
 */
type Foot = () => number;
type Thing = Phaser.GameObjects.GameObject & { y: number };

const feet = new WeakMap<Phaser.GameObjects.GameObject, Foot>();
const flat = new WeakSet<Phaser.GameObjects.GameObject>();
const upright = new Phaser.GameObjects.Components.TransformMatrix();

/** Cuánto se ve de alto el suelo en esta escena. */
export function ratioOf(scene: Phaser.Scene): number {
  const camera = scene.cameras.main;
  return camera.zoomY / camera.zoomX;
}

/** Dónde pisa: lo que se dijo en `standUp`, o su propia Y. Null si está tumbado o no se ha dicho nada. */
export function footOf(object: Phaser.GameObjects.GameObject): number | null {
  return feet.get(object)?.() ?? null;
}

/** Pone algo de pie. `foot`: dónde pisa, si no es su Y (la Y de un número fijo, o la de su dueño: un corazón, el jinete). */
export function standUp<T extends Thing>(object: T, foot?: number | Thing): T {
  const known = feet.has(object);
  feet.set(object, foot === undefined ? () => object.y : typeof foot === 'number' ? () => foot : () => footOf(foot) ?? foot.y);
  flat.delete(object);
  if (known) return object;
  const draw = object.renderWebGLStep;
  object.renderWebGLStep = function (renderer, src, context, parent, step, list, index) {
    const camera = context.camera as Phaser.Cameras.Scene2D.Camera;
    const ratio = camera.zoomY / camera.zoomX;
    let matrix = parent;
    if (!parent && ratio !== 1) matrix = upright.setTransform(...uprightMatrix(footOf(object) ?? object.y, ratio));
    draw.call(this, renderer, src, context, matrix, step, list, index);
  };
  return object;
}

/** Dice que algo va tumbado en el suelo (la cámara ya lo aplasta): para que las pruebas vean que no se ha olvidado nada. */
export function layFlat<T extends Phaser.GameObjects.GameObject>(object: T): T {
  flat.add(object);
  return object;
}

/** Lo que se ve en la escena sin decir si va de pie o tumbado (para pruebas: tiene que salir vacío). */
export function undeclared(scene: Phaser.Scene): string[] {
  return scene.children.list
    .filter((o) => !feet.has(o) && !flat.has(o))
    .map((o) => [o.type, (o as Phaser.GameObjects.Image).texture?.key, (o as Phaser.GameObjects.Text).text].filter(Boolean).join(' '));
}

/** Lo que tapa la fachada de un edificio, desde su base hacia arriba: su dibujo, o su hueco del mapa si es más alto. */
export function facadeOf(info: Rect, front?: { displayWidth: number; displayHeight: number }): Rect {
  const width = Math.max(info.width, front?.displayWidth ?? 0);
  const height = Math.max(info.height, front?.displayHeight ?? 0);
  return { x: info.x + (info.width - width) / 2, y: info.y + info.height - height, width, height };
}
