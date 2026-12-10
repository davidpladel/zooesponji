/** Medidor de textos: lo que se sale de la pantalla o de su recuadro, se pisa o queda con letra pequeña. */

export type Rect = { x: number; y: number; w: number; h: number };

export type TextInfo = {
  scene: string;
  text: string;
  /** Tamaño de letra final en pantalla (con la escala de los contenedores). */
  size: number;
  rect: Rect;
  /** Sitio que tiene el texto (de `markBox`), o null si no lo tiene apuntado. */
  box: Rect | null;
  /** Texto pequeño a propósito: su mínimo es 12 px en vez de 16. */
  small: boolean;
  /** Va encima de otros textos a propósito (globos, avisos): no cuenta como pisado. */
  overlay: boolean;
};

export type TextProblem = {
  kind: 'fuera-pantalla' | 'fuera-recuadro' | 'letra-pequena' | 'encima';
  text: string;
  scene: string;
  detail: string;
};

export const MIN_SIZE = 16;
export const MIN_SIZE_SMALL = 12;
/** Margen para no contar el redondeo de píxeles. */
const SLACK = 1;
/** Cuánto se pueden cruzar dos textos sin contar como pisados. */
const OVERLAP = 2;

const fmt = (r: Rect) => `${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.w)}×${Math.round(r.h)}`;

function sticksOut(inner: Rect, outer: Rect): boolean {
  return (
    inner.x < outer.x - SLACK ||
    inner.y < outer.y - SLACK ||
    inner.x + inner.w > outer.x + outer.w + SLACK ||
    inner.y + inner.h > outer.y + outer.h + SLACK
  );
}

function overlap(a: Rect, b: Rect): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return Math.min(w, h);
}

export function findTextProblems(infos: TextInfo[], screen: { w: number; h: number }): TextProblem[] {
  const problems: TextProblem[] = [];
  const add = (kind: TextProblem['kind'], t: TextInfo, detail: string) =>
    problems.push({ kind, text: t.text, scene: t.scene, detail });
  const full: Rect = { x: 0, y: 0, w: screen.w, h: screen.h };

  for (const t of infos) {
    if (sticksOut(t.rect, full)) add('fuera-pantalla', t, `texto ${fmt(t.rect)} en pantalla ${screen.w}×${screen.h}`);
    if (t.box && sticksOut(t.rect, t.box)) add('fuera-recuadro', t, `texto ${fmt(t.rect)} en recuadro ${fmt(t.box)}`);
    const min = t.small ? MIN_SIZE_SMALL : MIN_SIZE;
    if (t.size < min) add('letra-pequena', t, `${t.size} px (mínimo ${min})`);
  }

  for (let i = 0; i < infos.length; i++) {
    for (let j = i + 1; j < infos.length; j++) {
      const a = infos[i];
      const b = infos[j];
      if (a.scene !== b.scene || a.overlay || b.overlay) continue;
      const o = overlap(a.rect, b.rect);
      if (o > OVERLAP) add('encima', a, `se pisa ${Math.round(o)} px con «${b.text}»`);
    }
  }
  return problems;
}
