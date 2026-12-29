import * as Phaser from 'phaser';
import { getArt, key3d } from '../art/art';
import { FRIEND_PLAY, friendPlace, friendSheet } from '../core/friend3d';
import { Strip } from '../core/leon3d';
import type { FoodId } from '../data/foods';
import { newLook } from '../ui/look';
import { holdUntil } from './Animal3d';

const sheetOf = (id: FoodId): string | null => (newLook() ? friendSheet(id, getArt()?.dibujos3d ?? {}) : null);

/** Pide ya los dibujos de los amigos que haya en la bandeja; son de `owner` hasta que desaparece. */
export function holdFriends(scene: Phaser.Scene, owner: Phaser.GameObjects.GameObject, foods: readonly FoodId[]): void {
  const sheets = foods.map(sheetOf).filter((name) => name !== null);
  if (sheets.length > 0) void holdUntil(scene, owner, sheets);
}

/** El amigo moviéndose, de `height` px sentado y con las patas en su (x, y). Null si no se mueve o sus dibujos aún no han llegado. */
export function addFriend3d(scene: Phaser.Scene, id: FoodId, height: number): Phaser.GameObjects.Sprite | null {
  const name = sheetOf(id);
  const info = name && getArt()?.dibujos3d[name];
  if (!name || !info || !scene.textures.exists(key3d(name))) return null;
  const { scale, originY } = friendPlace(info, height);
  const strip = new Strip(FRIEND_PLAY);
  const friend = scene.add.sprite(0, 0, key3d(name)).setScale(scale).setOrigin(0.5, originY);
  const show = (frame: string | null): void => {
    if (frame === null || friend.name === frame) return; // al acabar, se queda en el último
    friend.setName(frame).setFrame(info.frames.indexOf(frame));
  };
  const step = (_time: number, delta: number): void => show(strip.advance(delta));
  show(strip.advance(0));
  scene.events.on(Phaser.Scenes.Events.UPDATE, step);
  friend.once(Phaser.GameObjects.Events.DESTROY, () => scene.events.off(Phaser.Scenes.Events.UPDATE, step));
  return friend;
}
