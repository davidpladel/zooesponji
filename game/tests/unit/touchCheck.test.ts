import { describe, expect, it } from 'vitest';
import { findCoveredButtons, type TouchInfo } from '../../src/core/touchCheck';

/** Un botón de 60×60 px con el centro en (x, y). La lista va en orden de pintado: el último, encima. */
function button(name: string, x: number, y: number, over: Partial<TouchInfo> = {}): TouchInfo {
  return { scene: 'Prueba', name, rect: { x: x - 30, y: y - 30, w: 60, h: 60 }, button: true, ...over };
}
const covered = (infos: TouchInfo[]) => findCoveredButtons(infos).map((p) => `${p.name}<${p.by}`);

describe('findCoveredButtons', () => {
  it('botones separados, o que solo se rozan por el borde: bien', () => {
    expect(covered([button('tienda', 100, 100), button('clinica', 200, 100)])).toEqual([]);
    expect(covered([button('tienda', 100, 100), button('clinica', 150, 100)])).toEqual([]);
  });

  it('la ✕ del tutorial 10 px por debajo del botón de la clínica: lo tapa (fallo real del 2026-11-10)', () => {
    expect(covered([button('clinica', 100, 100), button('cerrar', 100, 110, { scene: 'Tutorial' })])).toEqual(['clinica<cerrar']);
  });

  it('el de encima no cuenta como tapado', () => {
    expect(covered([button('cerrar', 100, 110), button('clinica', 100, 100)])).toEqual(['cerrar<clinica']);
  });

  it('lo que queda detrás de una ventana abierta (velo o panel) no cuenta: no se puede tocar a propósito', () => {
    const veil = button('velo', 284, 160, { button: false, rect: { x: 0, y: 0, w: 568, h: 320 } });
    expect(covered([button('tienda', 100, 100), veil, button('si', 100, 100)])).toEqual([]);
  });

  it('un botón encima de otro sobre el mismo panel sí cuenta', () => {
    const panel = button('panel', 284, 160, { button: false, rect: { x: 80, y: 40, w: 400, h: 240 } });
    expect(covered([panel, button('si', 200, 200), button('no', 205, 200)])).toEqual(['si<no']);
  });
});
