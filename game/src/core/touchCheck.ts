/** Medidor de botones: los que tienen otro botón encima y no se pueden tocar en su centro. */
import type { Rect } from './textCheck';

export type TouchInfo = {
  scene: string;
  name: string;
  rect: Rect;
  /** Hace algo al tocarlo. Si no, solo para los toques (velo, panel): lo de detrás está cerrado a propósito. */
  button: boolean;
};

export type CoveredButton = { scene: string; name: string; by: string; detail: string };

const has = (r: Rect, x: number, y: number): boolean => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

/** `infos`, en orden de pintado: el último es el que está encima de todos. */
export function findCoveredButtons(infos: TouchInfo[]): CoveredButton[] {
  const out: CoveredButton[] = [];
  infos.forEach((info, i) => {
    if (!info.button) return;
    const x = info.rect.x + info.rect.w / 2;
    const y = info.rect.y + info.rect.h / 2;
    const above = infos.slice(i + 1).filter((other) => has(other.rect, x, y));
    if (above.length === 0 || above.some((other) => !other.button)) return;
    const top = above[above.length - 1];
    out.push({ scene: info.scene, name: info.name, by: top.name, detail: `centro ${Math.round(x)},${Math.round(y)}` });
  });
  return out;
}
