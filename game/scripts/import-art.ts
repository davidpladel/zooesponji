// Copia los dibujos 3D del repositorio privado a public/art.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { currentArtManifest } from '../src/art/publicFiles.ts';

const root = fileURLToPath(new URL('../', import.meta.url));
const config = JSON.parse(readFileSync(join(root, 'art/art.config.json'), 'utf8')) as { privateRepo: string };
const privateRepo = resolve(process.env.ZOO_PRIVATE_REPO ?? join(root, config.privateRepo));
const artWork = join(privateRepo, 'art-work');
if (!existsSync(artWork)) throw new Error('No se encuentra el directorio de arte 3D. Configura ZOO_PRIVATE_REPO.');
const outDir = join(root, 'public/art');
mkdirSync(outDir, { recursive: true });

const dibujos3d: Record<string, { file: string; frameWidth: number; frameHeight: number; frames: string[]; alto?: number; suelo?: number }> = {};
for (const who of readdirSync(artWork).filter((d) => d.endsWith('-3d')).sort()) {
  const dir = join(artWork, who, 'juego');
  if (!existsSync(join(dir, 'hojas.json'))) continue;
  const sheets = JSON.parse(readFileSync(join(dir, 'hojas.json'), 'utf8')) as typeof dibujos3d;
  for (const [name, s] of Object.entries(sheets)) {
    const file = `3d-${s.file}`;
    writeFileSync(join(outDir, file), readFileSync(join(dir, s.file)));
    dibujos3d[name] = { ...s, file };
  }
}

// El exterior del parque (suelo en trozos, láminas de piezas y dónde va cada una), uno por mapa: los dejan listos `parque.py` y `parque_grande.py`, en `art-work/parque-3d`.
function park(folder: string, prefix: string, map: string): unknown {
  const parkDir = join(artWork, 'parque-3d', folder);
  if (!existsSync(join(parkDir, 'parque.json'))) return null;
  const { mapa, ...art } = JSON.parse(readFileSync(join(parkDir, 'parque.json'), 'utf8')) as {
    mapa: string;
    suelo: { trozos: { file: string }[]; lejos: { file: string } };
    laminas: { file: string }[];
    plano?: { file: string };
    vivo?: { agua: Record<string, { file: string }> };
  };
  for (const image of [...art.suelo.trozos, art.suelo.lejos, ...art.laminas, ...(art.plano ? [art.plano] : []), ...Object.values(art.vivo?.agua ?? {})]) {
    const file = `${prefix}-${image.file}`;
    writeFileSync(join(outDir, file), readFileSync(join(parkDir, image.file)));
    image.file = file;
  }
  const zoo = readFileSync(join(root, `public/assets/maps/${map}.tmj`), 'utf8').replaceAll('\r\n', '\n');
  if (createHash('sha1').update(zoo).digest('hex') !== mapa) console.warn(`AVISO: el mapa ${map} ha cambiado y su parque en 3D es del de antes. Volver a lanzar su programa.`);
  return art;
}
const parque3dGrande = park('juego-grande', 'parque3d-grande', 'zoo-grande');

// La lámina de retratos del libro (`art-work/menus-3d/retratos.py`).
function portraits(): unknown {
  const dir = join(artWork, 'menus-3d', 'juego');
  if (!existsSync(join(dir, 'retratos.json'))) return undefined;
  const info = JSON.parse(readFileSync(join(dir, 'retratos.json'), 'utf8')) as { file: string };
  writeFileSync(join(outDir, info.file), readFileSync(join(dir, info.file)));
  return info;
}

// Las hojas de cosas: comidas y medicinas (a), caritas y señales (b) (`art-work/menus-3d/piezas/lamina.py`).
function things(): unknown[] {
  const dir = join(artWork, 'menus-3d', 'juego');
  return ['cosas-a.json', 'cosas-b.json'].filter((name) => existsSync(join(dir, name))).map((name) => {
    const info = JSON.parse(readFileSync(join(dir, name), 'utf8')) as { file: string };
    writeFileSync(join(outDir, info.file), readFileSync(join(dir, info.file)));
    return info;
  });
}

// Las salas por dentro (`art-work/interiores-3d/salas/juntar.py`): lámina, fondo y plano. La que aún no tenga dibujos no entra.
function rooms(): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const name of ['tienda', 'clinica', 'acuario']) {
    const dir = join(artWork, 'interiores-3d', 'salas', name);
    const from = (suffix: string): string => join(dir, 'juego', `${name}${suffix}`);
    if (![from('.json'), from('.webp'), from('-fondo.webp'), join(dir, 'sala.json')].every((path) => existsSync(path))) continue;
    const atlas = JSON.parse(readFileSync(from('.json'), 'utf8')) as {
      frames: Record<string, { frame: { x: number; y: number; w: number; h: number } }>;
      meta: { size: { w: number; h: number } };
    };
    const copy = (suffix: string): string => {
      const file = `sala-${name}${suffix}`;
      writeFileSync(join(outDir, file), readFileSync(from(suffix)));
      return file;
    };
    const plano = JSON.parse(readFileSync(join(dir, 'sala.json'), 'utf8')) as { fondo: [number, number] };
    out[name] = {
      file: copy('.webp'),
      width: atlas.meta.size.w,
      height: atlas.meta.size.h,
      recortes: Object.fromEntries(Object.entries(atlas.frames).map(([key, { frame: f }]) => [key, [f.x, f.y, f.w, f.h]])),
      fondo: { file: copy('-fondo.webp'), width: plano.fondo[0], height: plano.fondo[1] },
      plano,
    };
  }
  return out;
}

// La pecera, sus juguetes y los delfines (`art-work/interiores-3d/salas/juntar.py pecera`).
function tank(): unknown {
  const dir = join(artWork, 'interiores-3d', 'salas', 'acuario', 'juego');
  if (!existsSync(join(dir, 'pecera.json'))) return undefined;
  type Sheet = { file: string; frameWidth: number; frameHeight: number; frames: string[] };
  const info = JSON.parse(readFileSync(join(dir, 'pecera.json'), 'utf8')) as {
    delfines: Record<string, Sheet & { mini: Sheet; morro: unknown }>;
    pecera: Record<string, [string, number, number]>;
    juguetes: { file: string; orden: string[]; lado: number };
    peces: Sheet & { ancho: unknown };
    cristal_tam: [number, number];
    montaje: { corales: unknown; corales_der: unknown; algas: unknown };
  };
  const copy = (from: string): string => {
    const file = `pecera3d-${from.replace(/^pecera-/, '')}`;
    writeFileSync(join(outDir, file), readFileSync(join(dir, from)));
    return file;
  };
  const { lado, orden, file } = info.juguetes;
  return {
    delfines: Object.fromEntries(Object.entries(info.delfines).map(([look, s]) => [look, { ...s, file: copy(s.file), mini: { ...s.mini, file: copy(s.mini.file) } }])),
    capas: Object.fromEntries(Object.entries(info.pecera).map(([layer, [from, width, height]]) => [layer, { file: copy(from), width, height }])),
    juguetes: { file: copy(file), width: lado * orden.length, height: lado, lado, orden },
    cristal: { file: copy('cristal.webp'), width: info.cristal_tam[0], height: info.cristal_tam[1] },
    peces: { ...info.peces, file: copy(info.peces.file) },
    ...info.montaje,
  };
}

// El fondo de la portada (`art-work/menus-3d/portada_fondo.py`). Se pide antes que el manifiesto: va con nombre fijo.
const cover = join(artWork, 'menus-3d', 'piezas', 'portada-fondo.webp');
if (existsSync(cover)) writeFileSync(join(outDir, 'portada.webp'), readFileSync(cover));

const manifest = {
  version: 2,
  dibujos3d,
  parque3dGrande,
  retratos: portraits(),
  cosas: things(),
  salas: rooms(),
  pecera: tank(),
};
const output = JSON.stringify(manifest, null, 2);
if (!currentArtManifest(JSON.parse(output))) throw new Error('El manifiesto contiene archivos que no pertenecen al arte actual.');
writeFileSync(join(outDir, 'manifest.json'), output);
console.log(`Arte importado en ${outDir}`);
