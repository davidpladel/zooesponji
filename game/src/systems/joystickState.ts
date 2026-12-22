import type { Vec } from '../core/movement';

/**
 * Dirección actual del joystick virtual (magnitud 0..1). La escribe el HUD y la lee el mundo. `pushed`: con el último
 * dedo que lo cogió se llegó a andar (sigue puesto al soltarlo): ese dedo no era un toque, aunque acabe donde empezó.
 */
export const joystickState: { vector: Vec; pushed: boolean } = { vector: { x: 0, y: 0 }, pushed: false };
