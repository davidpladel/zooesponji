import type * as Phaser from 'phaser';
import { footOf } from '../world/standing';
import type { TextBoxData } from '../ui/textBox';
import type { Rect, TextInfo } from '../core/textCheck';

type Item = { info: TextInfo; order: number[] };
type Cover = { rect: Rect; order: number[] };

/** Orden de pintado: escena, y dentro de ella la posición en la lista de cada nivel de contenedor. */
const before = (a: number[], b: number[]): boolean => {
  for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] < b[i];
  return a.length < b.length;
};

const inside = (r: Rect, c: Rect): boolean => r.x >= c.x - 1 && r.y >= c.y - 1 && r.x + r.w <= c.x + c.w + 1 && r.y + r.h <= c.y + c.h + 1;

/**
 * Solo para las pruebas: los textos que se ven en las escenas activas, en coordenadas de **pantalla** (con el zoom
 * y el desplazamiento de la cámara de cada escena) y con su tamaño de letra real en pantalla.
 * - En un mapa que se desplaza solo cuentan los textos que se ven enteros.
 * - Lo que queda debajo de un panel (`addPanel`, marcado con `cover`) no se ve y no cuenta.
 * - Los textos sin letras ni números (emojis) son dibujos y no cuentan.
 * - Las copias de sombra (el mismo texto casi en el mismo sitio, como el título) cuentan una sola vez.
 */
export function textReport(game: Phaser.Game): TextInfo[] {
  const screen = { w: game.scale.width, h: game.scale.height };
  const items: Item[] = [];
  const covers: Cover[] = [];

  game.scene.getScenes(true).forEach((scene, sceneIndex) => {
    const cam = scene.cameras.main;
    const ox = cam.width * cam.originX;
    const oy = cam.height * cam.originY;
    // Lo que está de pie (`foot`) no se aplasta con el suelo: se mide desde donde pisa.
    const toScreen = (r: Rect, sfx: number, sfy: number, foot: number | null): Rect => ({
      x: cam.x + ox + cam.zoomX * (r.x - cam.scrollX * sfx - ox),
      y: cam.y + oy + cam.zoomY * ((foot ?? r.y) - cam.scrollY * sfy - oy) + (foot === null ? 0 : (r.y - foot) * cam.zoomX),
      w: r.w * cam.zoomX,
      h: r.h * (foot === null ? cam.zoomY : cam.zoomX),
    });

    const walk = (list: Phaser.GameObjects.GameObject[], sf: { x: number; y: number } | null, order: number[], owner: number | null = null): void => {
      list.forEach((obj, index) => {
        const o = obj as Phaser.GameObjects.GameObject & { visible?: boolean; alpha?: number; scrollFactorX?: number; scrollFactorY?: number };
        if (o.visible === false || o.alpha === 0) return;
        const here = [...order, index];
        // En un contenedor manda el desplazamiento del de más arriba.
        const factor = sf ?? { x: o.scrollFactorX ?? 1, y: o.scrollFactorY ?? 1 };
        const foot = owner ?? footOf(obj);
        if (obj.type === 'Container') {
          walk((obj as Phaser.GameObjects.Container).list, factor, here, foot);
          return;
        }
        if (obj.getData?.('cover')) {
          const b = (obj as Phaser.GameObjects.Image).getBounds();
          covers.push({ rect: toScreen({ x: b.x, y: b.y, w: b.width, h: b.height }, factor.x, factor.y, foot), order: here });
          return;
        }
        if (obj.type !== 'Text') return;
        const t = obj as Phaser.GameObjects.Text;
        // Sin letras ni números es un dibujo (emoji, flecha): no se lee, no se mide.
        if (!/[\p{L}\p{N}]/u.test(t.text)) return;
        const m = t.getWorldTransformMatrix();
        const scale = Math.hypot(m.a, m.b) * cam.zoomX;
        const b = t.getBounds();
        const rect = toScreen({ x: b.x, y: b.y, w: b.width, h: b.height }, factor.x, factor.y, foot);
        const scrolls = (factor.x !== 0 || factor.y !== 0) && (cam.scrollX !== 0 || cam.scrollY !== 0);
        if (scrolls && !inside(rect, { x: 0, y: 0, w: screen.w, h: screen.h })) return;
        const data = t.getData('box') as TextBoxData | undefined;
        let box: Rect | null = null;
        if (data?.width !== undefined) {
          const w = data.width * scale;
          const h = data.height !== undefined ? data.height * scale : rect.h;
          box = { x: rect.x + rect.w * t.originX - w * t.originX, y: rect.y + rect.h * t.originY - h * t.originY, w, h };
        }
        items.push({
          order: here,
          info: {
            scene: scene.scene.key,
            text: t.text,
            size: Math.round(Number.parseFloat(String(t.style.fontSize)) * scale * 10) / 10,
            rect,
            box,
            small: data?.small ?? false,
            overlay: data?.overlay ?? false,
          },
        });
      });
    };
    // El orden de la lista ya es el de pintado (Phaser la ordena por profundidad).
    walk(scene.children.list, null, [sceneIndex]);
  });

  const out: TextInfo[] = [];
  for (const { info, order } of items) {
    if (covers.some((c) => before(order, c.order) && inside(info.rect, c.rect))) continue;
    const shadowOf = out.some(
      (p) => p.scene === info.scene && p.text === info.text &&
        Math.abs(p.rect.x + p.rect.w / 2 - (info.rect.x + info.rect.w / 2)) <= 8 &&
        Math.abs(p.rect.y + p.rect.h / 2 - (info.rect.y + info.rect.h / 2)) <= 8,
    );
    if (!shadowOf) out.push(info);
  }
  return out;
}

/** Hay alguna animación que termina sola (entrada de un panel, un botón que crece) todavía en marcha. */
export function animating(game: Phaser.Game): boolean {
  return game.scene.getScenes(true).some((scene) =>
    scene.tweens.getTweens().some((tw) => {
      const data = (tw as unknown as { data?: { repeat?: number }[] }).data ?? [];
      return tw.isPlaying() && !data.some((d) => d.repeat === -1);
    }),
  );
}
