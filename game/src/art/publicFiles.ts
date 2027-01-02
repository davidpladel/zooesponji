/** Archivos que produce el importador a partir de las fuentes 3D del juego. */
export const isCurrentArtFile = (name: string): boolean =>
  /^(?:(?:3d|parque3d-grande|pecera3d|sala|cosas)-[\w-]+|retratos|portada)\.(?:webp|png)$/.test(name);

export const isDevelopmentMap = (path: string): boolean =>
  path === 'assets/maps/zoo.tmj' || path === 'assets/maps/test-map.tmj';

export function retiredPublicFile(path: string): boolean {
  if (isDevelopmentMap(path) || path === 'assets/ui/title-bg.webp' || path === 'assets/ui/hand.png') return true;
  return path.startsWith('art/') && path !== 'art/manifest.json' && !isCurrentArtFile(path.slice('art/'.length));
}

const SECTIONS = new Set(['version', 'dibujos3d', 'parque3dGrande', 'retratos', 'cosas', 'salas', 'pecera']);

/** Un manifiesto anterior o una referencia a un dibujo retirado se rechazan antes de cargar nada. */
export function currentArtManifest(value: unknown): boolean {
  if (typeof value !== 'object' || value === null || !('version' in value) || value.version !== 2) return false;
  const validFiles = (part: unknown): boolean => {
    if (typeof part !== 'object' || part === null) return true;
    return Object.entries(part).every(([key, child]) =>
      key === 'file' ? typeof child === 'string' && isCurrentArtFile(child) : validFiles(child),
    );
  };
  return Object.keys(value).every((key) => SECTIONS.has(key)) && validFiles(value);
}
