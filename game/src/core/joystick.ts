import type { Vec } from './movement';

export const JOYSTICK_RADIUS = 60;
export const JOYSTICK_DEADZONE = 0.2;

export function joystickVector(
  origin: Vec,
  current: Vec,
  radius = JOYSTICK_RADIUS,
  deadzone = JOYSTICK_DEADZONE,
): Vec {
  const dx = current.x - origin.x;
  const dy = current.y - origin.y;
  const distance = Math.hypot(dx, dy);
  if (distance < deadzone * radius) return { x: 0, y: 0 };
  const power = Math.min(distance, radius) / radius;
  return { x: (dx / distance) * power, y: (dy / distance) * power };
}

export function knobOffset(origin: Vec, current: Vec, radius = JOYSTICK_RADIUS): Vec {
  const dx = current.x - origin.x;
  const dy = current.y - origin.y;
  const distance = Math.hypot(dx, dy);
  if (distance <= radius) return { x: dx, y: dy };
  return { x: (dx / distance) * radius, y: (dy / distance) * radius };
}

/** Sitios por donde anda la cuidadora: ahí funciona el joystick. */
const WALK_SCENES = ['World', 'Shop', 'Aquarium', 'Clinic'] as const;
export type WalkScene = (typeof WALK_SCENES)[number];

/** Dónde anda ahora la cuidadora (con la comida, los ajustes, la pecera o la cura abiertos está en pausa: null). */
export function walkScene(activeScenes: readonly string[]): WalkScene | null {
  if (activeScenes.includes('Tank') || activeScenes.includes('Cure')) return null;
  return WALK_SCENES.find((key) => activeScenes.includes(key)) ?? null;
}

/**
 * ¿Se suelta solo el joystick que se cogió en `from`? Al abrirse algo encima del acuario o la clínica, y al entrar o
 * salir de ellos: con el dedo aún puesto, seguiría andando sola (hacia arriba, hasta abrir la pecera). Entre el zoo y la
 * tienda, como siempre.
 */
export function stickLetsGo(from: WalkScene, now: WalkScene | null): boolean {
  const indoors = (s: WalkScene | null) => s === 'Aquarium' || s === 'Clinic';
  return from !== now && (indoors(from) || indoors(now));
}

/** Zona de la pantalla (abajo a la izquierda) donde un toque maneja el joystick. */
export function inJoystickZone(point: Vec, viewWidth: number, viewHeight: number): boolean {
  return point.x <= viewWidth * 0.4 && point.y >= viewHeight * 0.45;
}
