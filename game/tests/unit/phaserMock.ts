/**
 * Un Phaser de mentira para probar la lógica de una escena o de un recinto sin navegador: aquí no se dibuja nada.
 * Se usa con `vi.mock('phaser', () => import('./phaserMock'))`. Lo que se ve y se toca va en las pruebas de juego.
 */
export class Scene {}
class Base {}
const names = new Proxy({}, { get: (_t, key) => String(key) });

export const Scenes = { Events: names };
export const Input = { Events: names, Keyboard: { KeyCodes: names } };
export const Scale = { Events: names };
export const Core = { Events: names };
const PhaserMath = { Clamp: (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), Between: (a: number) => a };
export { PhaserMath as Math };
export const GameObjects = { Components: { TransformMatrix: Base }, Sprite: Base, Text: Base, Image: Base, Container: Base, Graphics: Base, Zone: Base, Events: names };
export const Geom = { Rectangle: Base };
export const Textures = { FilterMode: names };
export const Display = {};
export const TintModes = names;
export const Utils = { Array: {} };
