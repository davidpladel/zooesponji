import type * as Phaser from 'phaser';
import type { TouchInfo } from '../core/touchCheck';

type Touchable = Phaser.GameObjects.GameObject & {
  visible?: boolean; alpha?: number; width: number; height: number; originX: number; originY: number;
  scrollFactorX: number; scrollFactorY: number; texture?: Phaser.Textures.Texture;
  getWorldTransformMatrix(): Phaser.GameObjects.Components.TransformMatrix;
};

/** Cómo llamarlo en el informe: lo que pone dentro o, si no lleva letra, su dibujo. */
function nameOf(o: Touchable): string {
  const parts = o.type === 'Container' ? (o as unknown as Phaser.GameObjects.Container).getAll() : [o];
  const text = parts.find((p) => p.type === 'Text') as Phaser.GameObjects.Text | undefined;
  const keys = parts.map((p) => (p as Phaser.GameObjects.Image).texture?.key).filter(Boolean);
  return text?.text || o.name || keys.join('+') || o.type;
}

/**
 * Solo para las pruebas: lo que se puede tocar en las escenas activas, en px de pantalla y en orden de pintado (el último, encima).
 * Cuentan los botones de la interfaz, que no se mueven con la cámara; los animales y las cosas del suelo, no.
 */
export function touchReport(game: Phaser.Game): TouchInfo[] {
  const out: TouchInfo[] = [];
  const half = (game.scale.width * game.scale.height) / 2;
  for (const scene of game.scene.getScenes(true)) {
    const cam = scene.cameras.main;
    const walk = (list: Phaser.GameObjects.GameObject[], factor: { x: number; y: number } | null): void => {
      for (const obj of list) {
        const o = obj as Touchable;
        if (o.visible === false || o.alpha === 0) continue;
        const sf = factor ?? { x: o.scrollFactorX ?? 1, y: o.scrollFactorY ?? 1 };
        const fixed = (sf.x === 0 || cam.scrollX === 0) && (sf.y === 0 || cam.scrollY === 0) && cam.zoomX === 1 && cam.zoomY === 1;
        if (o.input?.enabled && fixed) {
          const m = o.getWorldTransformMatrix();
          const w = o.width * Math.hypot(m.a, m.b);
          const h = o.height * Math.hypot(m.c, m.d);
          out.push({
            scene: scene.scene.key,
            name: nameOf(o),
            rect: { x: cam.x + m.tx - w * o.originX, y: cam.y + m.ty - h * o.originY, w, h },
            // Lo que ocupa media pantalla es un velo, aunque se cierre al tocarlo.
            button: w * h < half && o.listenerCount('pointerup') + o.listenerCount('pointerdown') > 0,
          });
        }
        if (o.type === 'Container') walk((obj as Phaser.GameObjects.Container).list, sf);
      }
    };
    walk(scene.children.list, null);
  }
  return out;
}
