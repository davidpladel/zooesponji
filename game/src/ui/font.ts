import { withVersion } from '../core/cacheBust';
import {
  FONT,
  FONT_FILE,
  FONT_FILE_EXT,
  FONT_FILE_EXT_REGULAR,
  FONT_FILE_REGULAR,
  FONT_RANGE,
  FONT_RANGE_EXT,
} from './theme';

/**
 * Carga la letra antes de pintar nada. Si falla o tarda, se sigue con la letra del sistema.
 * Las cuatro caras (latin y latin-ext, 800 y 500) se cargan juntas: si una no llega, no se añade ninguna, y el
 * polaco o el turco no salen con letras mezcladas.
 */
export async function loadUiFont(timeoutMs = 2000): Promise<boolean> {
  if (typeof FontFace === 'undefined') return false;
  const faces = [
    new FontFace(FONT, `url(${withVersion(FONT_FILE)})`, { weight: '800', unicodeRange: FONT_RANGE }),
    new FontFace(FONT, `url(${withVersion(FONT_FILE_REGULAR)})`, { weight: '500', unicodeRange: FONT_RANGE }),
    new FontFace(FONT, `url(${withVersion(FONT_FILE_EXT)})`, { weight: '800', unicodeRange: FONT_RANGE_EXT }),
    new FontFace(FONT, `url(${withVersion(FONT_FILE_EXT_REGULAR)})`, { weight: '500', unicodeRange: FONT_RANGE_EXT }),
  ];
  const timeout = new Promise<boolean>((resolve) => setTimeout(() => resolve(false), timeoutMs));
  const load = Promise.all(faces.map((face) => face.load())).then(
    (loaded) => {
      loaded.forEach((face) => document.fonts.add(face));
      return true;
    },
    () => false,
  );
  return Promise.race([load, timeout]);
}
