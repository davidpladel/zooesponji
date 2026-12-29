import type { Sheet3d } from '../art/manifest';
import type { FoodId } from '../data/foods';
import { range, times, type Step } from './leon3d';

/** El amigo que no se come (el conejo) y se mueve al salir: qué dibujos lleva y cuándo (sin Phaser). Spec: 2026-12-26-todo-nuevo-design.md › Muestra del bloque 3. */
const SHEETS: Partial<Record<FoodId, string>> = { conejo: 'conejo-amigo' };
export const FRIEND_FRAMES: readonly string[] = [...range('quieto', 2), 'parpadeo0', ...range('oreja', 2), ...range('salta', 4), ...range('saluda', 2)];

/** Lo que tarda en aparecer, y los saltos, que van a la vez que los del animal. */
export const FRIEND_IN_MS = 220;
export const FRIEND_HOPS = 3;
export const FRIEND_HOP_MS = 320;
/** El achuchón: mueve las orejas pegado al animal. */
export const FRIEND_HUG_MS = 300;

/** Aparece, salta (el brinco ya va en el dibujo), se acerca moviendo las orejas y se pone de pie a saludar. */
export const FRIEND_PLAY: readonly Step[] = [
  ['quieto0', 70], ['parpadeo0', 70], ['quieto1', 80],
  ...times(FRIEND_HOPS, [['salta0', 90], ['salta1', 60], ['salta2', 110], ['salta3', 60]]),
  ['oreja0', FRIEND_HUG_MS / 2], ['oreja1', FRIEND_HUG_MS / 2],
  ['saluda0', 150], ['saluda1', 450],
];

/** La hoja de ese amigo, o null si no se mueve o le falta algún dibujo: entonces sale el de la bandeja. */
export function friendSheet(id: FoodId, sheets: Readonly<Record<string, Sheet3d>>): string | null {
  const name = SHEETS[id];
  const frames = name === undefined ? undefined : sheets[name]?.frames;
  return name !== undefined && frames && FRIEND_FRAMES.every((frame) => frames.includes(frame)) ? name : null;
}

/** A qué escala mide `height` px sentado, y dónde pisa dentro del cuadro (de 0 a 1). */
export function friendPlace(sheet: Sheet3d, height: number): { scale: number; originY: number } {
  return { scale: height / (sheet.frameHeight * (sheet.alto ?? 1)), originY: sheet.suelo ?? 1 };
}
