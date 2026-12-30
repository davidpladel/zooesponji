import * as Phaser from 'phaser';
import type { Facing } from '../core/facing';
import { ANIMAL_IDS, type AnimalId } from '../data/animals';
import { FOOD_IDS, type FoodId } from '../data/foods';
import { atStart3d } from '../data/looks3d';
import { withVersion } from '../core/cacheBust';
import type { Park3dArt } from '../core/park3d';
import { readProps, type TiledMap } from '../core/tiledmap';
import { groundRatio, zooMapFile } from '../core/vista';
import { DECOR_KINDS, resolveLook, type ArtManifest, type DecorKind, type SheetInfo } from './manifest';

export type { Facing };

let current: ArtManifest | null = null;

export function getArt(): ArtManifest | null {
  return current;
}

export function setArt(manifest: ArtManifest | null): void {
  current = manifest;
}

export const ART_KEYS = { terrain: 'art-terrain', keeper: 'art-keeper', shopkeeper: 'art-shopkeeper' } as const;
export const animalKey = (look: string): string => `art-animal-${look}`;
export const visitorKey = (index: number): string => `art-visitor-${index}`;
export const vetKey = (index: number): string => `art-vet-${index}`;
export const decorKey = (kind: DecorKind): string => `art-decor-${kind}`;
export const propKey = (name: string): string => `art-prop-${name}`;
export const interiorKey = (piece: string): string => `art-interior-${piece}`;
export const propAnimKey = (name: string): string => `art-prop-${name}-anim`;
export const foodKey = (id: FoodId): string => `art-food-${id}`;
export const companionKey = (id: AnimalId): string => `art-companion-${id}`;

export const FACING_ROWS: Record<Facing, number> = { down: 0, left: 1, right: 2, up: 3 };
export const walkAnimKey = (textureKey: string, facing: Facing): string => `${textureKey}-walk-${facing}`;
/** Frame central de la fila: la pose "quieto". */
export const idleFrame = (facing: Facing): number => FACING_ROWS[facing] * 3 + 1;

export const artUrl = (file: string): string => withVersion(`art/${file}`);

/** Textura de una pieza de montar a caballo (`silla`). */
export const horseArtKey = (piece: string): string => `caballos-${piece}`;

/** Textura de una pieza del acuario (`delfin-ola`, `juguetes`, `fachada`, `pecera`). */
export const aquariumKey = (piece: string): string => `acuario-${piece}`;

/** Textura de una pieza del parque (`pavo`, `ardilla`, `ardilla-roja`). */
export const parkKey = (piece: string): string => `parque-${piece}`;

export function animalSheet(m: ArtManifest, look: string): SheetInfo {
  const sheet = m.animals[look];
  if (!sheet) throw new Error(`Falta la hoja del aspecto "${look}"`);
  return sheet;
}

/** El aspecto si su hoja está cargada; si no, el de su especie. */
export function lookOr(look: string, species: AnimalId): string {
  return resolveLook(getArt(), look, species);
}

/** Textura de una hoja de dibujos en 3D (prueba): `leon-paseo`, `cuidadora-parque`… */
export const key3d = (sheetName: string): string => `3d-${sheetName}`;

/** Textura de una hoja de cosas en 3D (comidas, medicinas, caritas, señales). */
export const cosasKey = (index: number): string => `cosas-${index}`;

/** Texturas del parque en 3D: las láminas de piezas, el suelo en pequeño y sus trozos. */
export const park3dKey = (name: string | number): string => `parque3d-${name}`;

/** El parque en 3D del mapa que se juega, si está importado y se ve con la vista tumbada: sus dibujos están hechos para ella. Null, el de siempre. */
export function park3d(m: ArtManifest | null = current): Park3dArt | null {
  const { search } = window.location;
  if (groundRatio(search, import.meta.env.DEV) >= 1) return null;
  // Cada mapa con el suyo: el de uno encima del otro no vale.
  return (zooMapFile(search, import.meta.env.DEV) === 'zoo' ? m?.parque3d : m?.parque3dGrande) ?? null;
}

/** Lo de siempre que con la vista nueva no se pinta en ningún sitio: no se carga. Con la de siempre, o si falta algo de lo nuevo, nada. */
export function unusedArt(m: ArtManifest, map: TiledMap | null): { rooms: boolean; riders: boolean; props: ReadonlySet<string> } {
  const isNew = groundRatio(window.location.search, import.meta.env.DEV) < 1;
  // Las tres salas, con sus dependientes y sus muebles, van en 3D (`world/roomArt.ts`).
  const rooms = isNew && ['tienda', 'clinica', 'acuario'].every((name) => m.salas[name] !== undefined);
  const riders = isNew && Object.keys(m.dibujos3d).some((name) => name.startsWith('monta-'));
  const park = park3d(m);
  if (!rooms || !park?.quitaDentro || !map) return { rooms, riders, props: new Set() };
  // El parque nuevo trae todo su decorado: del de siempre, solo lo que siga puesto en el mapa (`Decor`).
  const kept = new Set(readProps(map).map((p) => p.prop).filter((name) => !park.quita.includes(name)));
  return { rooms, riders, props: new Set(Object.keys(m.props).filter((name) => !kept.has(name))) };
}

/** Lo más pesado, que se abre fuera del hilo del juego (`openImage`) mientras el cargador trae lo demás: las láminas del parque y los leones. */
export function heavyArt(m: ArtManifest): { key: string; url: string; sheet?: SheetInfo }[] {
  const lions = Object.entries(m.dibujos3d).filter(([name]) => atStart3d(name) && name !== 'cuidadora-parque');
  return [
    ...(park3d(m)?.laminas ?? []).map((page, i) => ({ key: park3dKey(`lamina-${i}`), url: artUrl(page.file) })),
    ...lions.map(([name, sheet]) => ({ key: key3d(name), url: artUrl(sheet.file), sheet })),
  ];
}

/** Encola en el loader las imágenes del manifiesto que hacen falta para entrar al zoo, menos las de `heavyArt`. */
export function queueArt(scene: Phaser.Scene, m: ArtManifest, map: TiledMap | null): void {
  const unused = unusedArt(m, map);
  const heavy = new Set(heavyArt(m).map(({ key }) => key));
  const sheet = (key: string, s: SheetInfo) =>
    scene.load.spritesheet(key, artUrl(s.file), { frameWidth: s.frameWidth, frameHeight: s.frameHeight });
  scene.load.image(ART_KEYS.terrain, artUrl(m.terrain.file));
  sheet(ART_KEYS.keeper, m.keeper);
  sheet(ART_KEYS.shopkeeper, m.shopkeeper);
  m.visitors.forEach((v, i) => sheet(visitorKey(i), v));
  for (const [look, s] of Object.entries(m.animals)) sheet(animalKey(look), s);
  for (const kind of DECOR_KINDS) scene.load.image(decorKey(kind), artUrl(m.decor[kind].file));
  for (const [name, p] of Object.entries(m.props)) {
    if (unused.props.has(name)) continue;
    if (p.frames && p.frames > 1) scene.load.spritesheet(propKey(name), artUrl(p.file), { frameWidth: p.width, frameHeight: p.height });
    else scene.load.image(propKey(name), artUrl(p.file));
  }
  for (const id of FOOD_IDS) {
    const food = m.foods[id];
    if (food) scene.load.image(foodKey(id), artUrl(food.file));
  }
  for (const id of ANIMAL_IDS) {
    const companion = m.companions[id];
    if (companion) sheet(companionKey(id), companion);
  }
  for (const [name, s] of Object.entries(m.dibujos3d)) if (atStart3d(name) && !heavy.has(key3d(name))) sheet(key3d(name), s);
  const park = park3d(m);
  if (park) {
    scene.load.image(park3dKey('lejos'), artUrl(park.suelo.lejos.file));
    for (const [name, w] of Object.entries(park.vivo?.agua ?? {}))
      if (w.frames) scene.load.spritesheet(park3dKey(name), artUrl(w.file), { frameWidth: w.width, frameHeight: w.height });
      else scene.load.image(park3dKey(name), artUrl(w.file));
    if (park.plano) scene.load.image(park3dKey('plano'), artUrl(park.plano.file));
  }
  if (groundRatio(window.location.search, import.meta.env.DEV) < 1) m.cosas.forEach((s, i) => sheet(cosasKey(i), { file: s.file, frameWidth: s.lado, frameHeight: s.lado }));
  if (!unused.rooms) {
    m.vets.forEach((v, i) => sheet(vetKey(i), v));
    for (const [piece, img] of Object.entries(m.interior)) scene.load.image(interiorKey(piece), artUrl(img.file));
  }
  // Acuario (2.13.0): los delfines en hojas de 4x4 fotogramas de 48x32 (las `-grande`, de 96x64); los juguetes, de 16x16.
  // Con los nuevos (`world/tank3d.ts`) no se cargan: 8 MB menos.
  const oldTank = groundRatio(window.location.search, import.meta.env.DEV) < 1 && m.pecera ? {} : (m.acuario ?? {});
  for (const [piece, img] of Object.entries(oldTank)) {
    if (piece.startsWith('delfin')) scene.load.spritesheet(aquariumKey(piece), artUrl(img.file), { frameWidth: img.width / 4, frameHeight: img.height / 4 });
    else if (piece === 'pecera-viva') scene.load.spritesheet(aquariumKey(piece), artUrl(img.file), { frameWidth: img.width, frameHeight: img.height / 8 });
    else if (piece === 'juguetes') scene.load.spritesheet(aquariumKey(piece), artUrl(img.file), { frameWidth: img.height, frameHeight: img.height });
    else scene.load.image(aquariumKey(piece), artUrl(img.file));
  }
  // Caballos (2.13.0): la silla, en 2 fotogramas cuadrados (sola y en la valla); la cuidadora y los visitantes
  // montados, 3×4 como el caballo.
  for (const [piece, img] of Object.entries(m.caballos ?? {})) {
    const rider = piece.startsWith('montada') || piece.startsWith('visitante-');
    if (rider && unused.riders) continue;
    if (piece === 'silla-tronco' || piece === 'silla-grande' || piece === 'aviso-montar') scene.load.image(horseArtKey(piece), artUrl(img.file));
    else if (rider) scene.load.spritesheet(horseArtKey(piece), artUrl(img.file), { frameWidth: img.width / 3, frameHeight: img.height / 4 });
    else scene.load.spritesheet(horseArtKey(piece), artUrl(img.file), { frameWidth: img.height, frameHeight: img.height });
  }
  // Parque (2.13.0): el pavo en 3×5 fotogramas (4 filas de andar y la de la cola); las ardillas, 3×4 como un animal.
  for (const [piece, img] of Object.entries(m.parque ?? {})) {
    if (piece === 'icono-mapa') {
      scene.load.image(parkKey(piece), artUrl(img.file));
      continue;
    }
    const rows = piece === 'pavo' ? 5 : 4;
    scene.load.spritesheet(parkKey(piece), artUrl(img.file), { frameWidth: img.width / 3, frameHeight: img.height / rows });
  }
}

export function createWalkAnims(scene: Phaser.Scene, textureKey: string): void {
  for (const facing of Object.keys(FACING_ROWS) as Facing[]) {
    const key = walkAnimKey(textureKey, facing);
    if (scene.anims.exists(key)) continue;
    const start = FACING_ROWS[facing] * 3;
    scene.anims.create({
      key,
      frames: scene.anims.generateFrameNumbers(textureKey, { frames: [start, start + 1, start + 2, start + 1] }),
      frameRate: 7,
      repeat: -1,
    });
  }
}

export function registerArtAnims(scene: Phaser.Scene, m: ArtManifest): void {
  createWalkAnims(scene, ART_KEYS.keeper);
  createWalkAnims(scene, ART_KEYS.shopkeeper);
  m.visitors.forEach((_v, i) => createWalkAnims(scene, visitorKey(i)));
  for (const look of Object.keys(m.animals)) createWalkAnims(scene, animalKey(look));
  for (const id of ANIMAL_IDS) if (m.companions[id]) createWalkAnims(scene, companionKey(id));
  for (const piece of Object.keys(m.parque ?? {})) if (piece !== 'icono-mapa') createWalkAnims(scene, parkKey(piece));
  for (const [name, p] of Object.entries(m.props)) {
    if (!p.frames || p.frames < 2 || !scene.textures.exists(propKey(name)) || scene.anims.exists(propAnimKey(name))) continue;
    scene.anims.create({
      key: propAnimKey(name),
      frames: scene.anims.generateFrameNumbers(propKey(name), { start: 0, end: p.frames - 1 }),
      frameRate: p.fps ?? 4,
      repeat: -1,
    });
  }
}
