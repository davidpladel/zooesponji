// Extrae de los packs (repo privado) solo lo que usa el juego y lo deja en public/art/ (ignorado por git).
// Uso: npm run art:import
import { PNG } from 'pngjs';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { animatedStrip, composedStrip, characterSheet, crop, editSheet, erase, overlay, refill } from './art/pngTools.ts';
import { buildLook, finished } from './art/looks.ts';
import { assertPrivateRepo, config, privateRepo, readOverlay, readSource, root } from './art/source.ts';

assertPrivateRepo();
const outDir = join(root, 'public/art');

const sheet = (png: PNG) => ({ frameWidth: png.width / 3, frameHeight: png.height / 4 });
function save(png: PNG, file: string): string {
  writeFileSync(join(outDir, file), PNG.sync.write(png));
  return file;
}
const image = (png: PNG, file: string) => ({ file: save(png, file), width: png.width, height: png.height });

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

const terrain = readSource(config.terrain);
const decor: Record<string, { file: string; width: number; height: number }> = {};
for (const [name, d] of Object.entries(config.decor)) {
  decor[name] = image(crop(readSource(d), d.x, d.y, d.w, d.h), `decor-${name}.png`);
}

const keeper = characterSheet(readSource(config.keeper), config.keeper.character);
const shopkeeper = characterSheet(readSource(config.shopkeeper), config.shopkeeper.character);
const visitors = config.visitors.map((v, i) => {
  const png = characterSheet(readSource(v), v.character);
  return { file: save(png, `visitor-${i}.png`), ...sheet(png) };
});

const animals: Record<string, { file: string; frameWidth: number; frameHeight: number }> = {};
for (const [id, look] of Object.entries(config.animals)) {
  const { png, fromOverride } = buildLook(id, look);
  if (fromOverride) console.log(`  ${id}: usando el dibujo de los niños (${look.override})`);
  animals[id] = { file: save(png, `animal-${id}.png`), ...sheet(png) };
}

const props: Record<string, { file: string; width: number; height: number; frames?: number; fps?: number }> = {};
for (const [name, p] of Object.entries(config.props ?? {})) {
  if (p.compose) {
    const strip = editSheet(composedStrip(readSource(p), p.w, p.h, p.compose), p.edits ?? [], p.compose.frames, 1);
    props[name] = { file: save(strip, `prop-${name}.png`), width: p.w, height: p.h, frames: p.compose.frames, fps: p.compose.fps ?? 4 };
    continue;
  }
  if (p.animate) {
    // Hoja de fotogramas (agua): cada fotograma del tamaño de la pieza fija.
    const strip = animatedStrip(readSource(p), p, p.animate);
    if (p.refill) refill(strip, p.w, p.refill);
    for (const o of p.overlay ?? []) overlay(strip, p.w, readOverlay(o), o.dx, o.dy);
    // Retoques de color en todos los fotogramas (el barro: la misma charca con los azules cambiados).
    props[name] = { file: save(editSheet(strip, p.edits ?? [], p.animate.count, 1), `prop-${name}.png`), width: p.w, height: p.h, frames: p.animate.count, fps: p.animate.fps ?? 4 };
    continue;
  }
  props[name] = image(erase(crop(readSource(p), p.x, p.y, p.w, p.h), p.erase ?? []), `prop-${name}.png`);
}

const foods: Record<string, { file: string; width: number; height: number }> = {};
for (const [id, f] of Object.entries(config.foods ?? {})) {
  if ('override' in f) {
    if (!existsSync(finished(f.override))) continue; // sin dibujo todavía: el juego usa el emoji
    foods[id] = image(PNG.sync.read(readFileSync(finished(f.override))), `food-${id}.png`);
    console.log(`  comida ${id}: usando el dibujo de los niños (${f.override})`);
  } else {
    foods[id] = image(crop(readSource(f), f.x, f.y, f.w, f.h), `food-${id}.png`);
  }
}

const companions: Record<string, { file: string; frameWidth: number; frameHeight: number }> = {};
for (const [id, c] of Object.entries(config.companions ?? {})) {
  const png = readSource(c);
  companions[id] = { file: save(png, `companion-${id}.png`), ...sheet(png) };
}

// Mascotas: dibujo propio en game/art/ (repo público).
const pets: Record<string, { file: string; frameWidth: number; frameHeight: number }> = {};
for (const [id, p] of Object.entries(config.pets ?? {})) {
  const png = PNG.sync.read(readFileSync(join(root, 'art', p.file)));
  pets[id] = { file: save(png, `pet-${id}.png`), ...sheet(png) };
}

const vets = (config.vets ?? []).map((v, i) => {
  const png = characterSheet(readSource(v), v.character);
  return { file: save(png, `vet-${i}.png`), ...sheet(png) };
});

const interior: Record<string, { file: string; width: number; height: number }> = {};
for (const [name, p] of Object.entries(config.interior ?? {})) {
  interior[name] = image(crop(readSource(p), p.x, p.y, p.w, p.h), `interior-${name}.png`);
}

// Acuario y caballos (2.13.0): el dibujo final si está en el repo privado y mide lo que toca; si no, el provisional.
function finalOrDraft(section: 'acuario' | 'caballos' | 'parque'): Record<string, { file: string; width: number; height: number }> {
const result: Record<string, { file: string; width: number; height: number }> = {};
for (const [name, a] of Object.entries(config[section] ?? {})) {
  if (!a.override) continue; // las ardillas del pack van aparte
  const final = finished(a.override);
  let png: PNG | null = null;
  if (existsSync(final)) {
    const candidate = PNG.sync.read(readFileSync(final));
    if (candidate.width === a.w && candidate.height === a.h) {
      png = candidate;
      console.log(`  ${section} ${name}: usando el dibujo final (${a.override})`);
    } else {
      console.warn(`  ${section} ${name}: ${a.override} mide ${candidate.width}x${candidate.height} y debe medir ${a.w}x${a.h}: se usa el provisional`);
    }
  }
  if (!png && a.file) png = PNG.sync.read(readFileSync(join(root, `art/${section}`, a.file)));
  if (png) result[name] = image(png, `${section}-${name}.png`);
}
return result;
}
const acuario = finalOrDraft('acuario');
const caballos = finalOrDraft('caballos');
// Parque (2.13.0): el pavo como el acuario; las ardillas, la hoja entera del pack (3×4 de 16×16), solo en local.
const parque = finalOrDraft('parque');
for (const [name, p] of Object.entries(config.parque ?? {})) {
  if (!p.zip || !p.file) continue;
  parque[name] = image(readSource({ zip: p.zip, file: p.file }), `parque-${name}.png`);
}

// Animales y cuidadora en 3D (dibujos propios sacados de Blender): cada carpeta `art-work/*-3d` que tenga hojas. Sin
// ellos, el juego usa los del pack.
const dibujos3d: Record<string, { file: string; frameWidth: number; frameHeight: number; frames: string[]; alto?: number; suelo?: number }> = {};
const artWork = join(privateRepo, 'art-work');
for (const who of existsSync(artWork) ? readdirSync(artWork).filter((d) => d.endsWith('-3d')).sort() : []) {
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
const parque3d = park('juego', 'parque3d', 'zoo');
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
  version: 1,
  terrain: { file: save(terrain, 'terrain.png'), columns: config.terrain.columns },
  keeper: { file: save(keeper, 'keeper.png'), ...sheet(keeper) },
  shopkeeper: { file: save(shopkeeper, 'shopkeeper.png'), ...sheet(shopkeeper) },
  visitors,
  animals,
  decor,
  props,
  foods,
  companions,
  pets,
  vets,
  interior,
  acuario,
  caballos,
  parque,
  dibujos3d,
  parque3d,
  parque3dGrande,
  retratos: portraits(),
  cosas: things(),
  salas: rooms(),
  pecera: tank(),
};
writeFileSync(join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log(`Arte importado en ${outDir}`);
