/** Hasta aquí, las huellitas van en una fila; con más (establo, sabana), en dos. */
const ONE_ROW = 5;

const columns = (max: number): number => (max <= ONE_ROW ? max : Math.ceil(max / 2));

/** Las huellitas de un recinto en la tienda, por filas y de izquierda a derecha: rellenas las que se tienen. `rtl`: en árabe, al revés. */
export function pawCount(have: number, max: number, rtl: boolean): boolean[][] {
  const cols = columns(max);
  const rows: boolean[][] = [];
  for (let from = 0; from < max; from += cols) {
    const row = Array.from({ length: Math.min(cols, max - from) }, (_, i) => from + i < have);
    rows.push(rtl ? row.reverse() : row);
  }
  return rows;
}

/** Lo que mide cada huellita para que quepan en `room` px de ancho, lo que las separa y lo que ocupa la fila. */
export function pawLayout(max: number, room: number): { size: number; gap: number; width: number } {
  const cols = columns(max);
  const gap = Math.max(1, Math.round(room * 0.02));
  // Pocas no crecen sin fin: como mucho, un cuarto del sitio.
  const size = Math.floor(Math.min(room / 4, (room - (cols - 1) * gap) / cols));
  return { size, gap, width: cols * size + (cols - 1) * gap };
}
