import * as Phaser from 'phaser';
import { KEEPER_FRAMES, KeeperLife } from '../core/cuidadora3d';
import { dress, headingOf } from './Leon3d';

/** Lado (px del mundo) del dibujo: de pie mide unos 36, para que el león (26) le llegue algo por encima de la cintura. */
const SIZE = 54;
/** Altura del suelo dentro del dibujo (0 arriba, 1 abajo), y cuánto baja respecto al punto de la cuidadora. */
const GROUND = 0.83;
const FEET = 4;

/** Prueba: la cuidadora en 3D por el parque. Montada a caballo está escondida: ahí sigue la de siempre. */
export function dressKeeper(scene: Phaser.Scene, base: Phaser.GameObjects.GameObject): void {
  if (!(base instanceof Phaser.GameObjects.Sprite)) return;
  const life = new KeeperLife();
  const heading = headingOf(base);
  const dressed = dress(
    scene,
    base,
    'cuidadora-parque',
    KEEPER_FRAMES,
    (delta) => life.update(delta, base.anims.isPlaying, heading(), !base.visible || scene.scene.isActive('Tutorial')),
    (skin) => {
      const scale = SIZE / skin.width;
      skin.setOrigin(0.5, GROUND).setPosition(base.x, base.y + FEET * base.scaleY).setScale(base.scaleX * scale, base.scaleY * scale);
    },
  );
  if (!dressed) return;
  const touch = (): void => life.interrupt();
  scene.input.on(Phaser.Input.Events.POINTER_DOWN, touch);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.input.off(Phaser.Input.Events.POINTER_DOWN, touch));
}
