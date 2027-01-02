import { actorMotion } from './actorMotion';
import * as Phaser from 'phaser';
import { getArt, key3d } from '../art/art';
import { KEEPER_FRAMES, KeeperLife, RUN_FRAMES, type Gait } from '../core/cuidadora3d';
import { RUN_STRIDE, Stride } from '../core/pace';
import { seenDistance } from '../core/vista';
import { hold3d } from './Animal3d';
import { dress, headingOf } from './Leon3d';
import { ratioOf } from './standing';

/** Lado (px del mundo) del dibujo: de pie mide unos 36, para que el león (26) le llegue algo por encima de la cintura. */
const SIZE = 54;
/** Lo que mide de pie, con escala 1 (px del mundo). */
export const KEEPER_STANDS = 35;
/** Altura del suelo dentro del dibujo (0 arriba, 1 abajo), y cuánto baja respecto al punto de la cuidadora. */
const GROUND = 0.83;
const FEET = 4;
const RUN_SHEET = 'cuidadora-corre';
const GAIT = 'paso3d';
const RUNS = 'corre3d';
const GREET = 'saluda3d';

/** Cómo va: corriendo, frenando, saltando al caballo o nada de eso (andando o parada). */
export const setGait3d = (base: Phaser.GameObjects.GameObject, gait: 'corre' | 'frena' | 'salta' | null): void => void base.setData(GAIT, gait);
/** Que devuelva el saludo de un cuidador. */
export const greet3d = (base: Phaser.GameObjects.GameObject): void => void base.setData(GREET, true);
/** ¿Tiene ya los dibujos de correr? Sin ellos no corre: anda, como siempre. */
export const canRun3d = (base: Phaser.GameObjects.GameObject): boolean => base.getData(RUNS) === true && base.scene.textures.exists(key3d(RUN_SHEET));

/** ¿Están sus dibujos? Se cargan al arrancar y se quedan. */
export const canDressKeeper = (scene: Phaser.Scene): boolean => scene.textures.exists(key3d('cuidadora-parque'));

/** La cuidadora en 3D por el parque. Montada a caballo está escondida: ahí va su dibujo de jinete, o el de siempre. */
export function dressKeeper(scene: Phaser.Scene, base: Phaser.GameObjects.GameObject): void {
  if (!(base instanceof Phaser.GameObjects.Sprite)) return;
  const life = new KeeperLife();
  const heading = headingOf(base);
  const stride = new Stride(RUN_STRIDE);
  let at = { x: base.x, y: base.y };
  const gaitNow = (): Gait | null => {
    const step = stride.advance(seenDistance(base.x - at.x, base.y - at.y, ratioOf(scene)));
    at = { x: base.x, y: base.y };
    const gait = base.getData(GAIT) as 'corre' | 'frena' | 'salta' | null | undefined;
    return gait === 'corre' ? step : (gait ?? null);
  };
  const dressed = dress(
    scene,
    base,
    ['cuidadora-parque', RUN_SHEET],
    KEEPER_FRAMES,
    (delta) => {
      if (base.getData(GREET)) life.greet();
      base.setData(GREET, false);
      return life.update(delta, actorMotion(base).walking, heading(), !base.visible || scene.scene.isActive('Tutorial'), gaitNow());
    },
    (skin) => {
      const scale = SIZE / skin.width;
      skin.setOrigin(0.5, GROUND).setPosition(base.x, base.y + FEET * base.scaleY).setScale(base.scaleX * scale, base.scaleY * scale);
    },
  );
  if (!dressed) return;
  // La de correr llega después, sin alargar la carga del juego.
  const frames = getArt()?.dibujos3d[RUN_SHEET]?.frames;
  if (frames && RUN_FRAMES.every((name) => frames.includes(name))) void hold3d(scene, base, [RUN_SHEET]).then((ok) => base.setData?.(RUNS, ok));
  const touch = (): void => life.interrupt();
  scene.input.on(Phaser.Input.Events.POINTER_DOWN, touch);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.input.off(Phaser.Input.Events.POINTER_DOWN, touch));
}
