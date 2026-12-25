/**
 * La imagen, ya abierta y colocada como la quiere la gráfica (del revés y con la transparencia multiplicada). Se prepara fuera
 * del hilo del juego: subir una jirafa pasa de 180 ms a 20. Donde no se pueda, la imagen normal.
 */
export async function openImage(url: string): Promise<HTMLImageElement | ImageBitmap> {
  if (typeof createImageBitmap === 'function') {
    const answer = await fetch(url);
    if (!answer.ok) throw new Error(`${url}: ${answer.status}`);
    return createImageBitmap(await answer.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'premultiply' });
  }
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}
