import type * as Phaser from 'phaser';

const PERCHED = 'subido';
const LEAP = 'salto';
/** Subido a una pieza de su jaula: cuánto se ve por encima de sus pies (px), y por dónde va del salto (0 a 1). `null`, en el suelo. */
export const setPerched3d = (base: Phaser.GameObjects.GameObject, up: number | null, leap: number | null = null): void => void base.setData(PERCHED, up).setData(LEAP, leap);
export const perchedUp3d = (base: Phaser.GameObjects.GameObject): number => (base.getData(PERCHED) as number | null | undefined) ?? 0;
export const isPerched3d = (base: Phaser.GameObjects.GameObject): boolean => typeof base.getData(PERCHED) === 'number';
export const leapOf3d = (base: Phaser.GameObjects.GameObject): number | null => (base.getData(LEAP) as number | null | undefined) ?? null;
