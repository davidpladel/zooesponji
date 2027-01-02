import type { GameObjects } from 'phaser';
import type { Facing } from '../core/facing';

interface Motion {
  facing: Facing;
  walking: boolean;
}

const poses = new WeakMap<GameObjects.Sprite, Motion>();
const still: Motion = { facing: 'down', walking: false };

export function actorMotion(base: GameObjects.Sprite): Readonly<Motion> {
  return poses.get(base) ?? still;
}

export function setActorMotion(base: GameObjects.Sprite, facing: Facing, walking: boolean): void {
  const pose = poses.get(base);
  if (pose) {
    pose.facing = facing;
    pose.walking = walking;
  } else poses.set(base, { facing, walking });
}
