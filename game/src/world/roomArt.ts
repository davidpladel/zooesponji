import * as Phaser from 'phaser';
import { artUrl, getArt } from '../art/art';
import type { RoomArt } from '../art/manifest';
import type { RoomPlan } from '../core/roomPlan';
import { SheetUse } from '../core/sheetUse';
import { newLook } from '../ui/look';
import { closeTexture, openImage } from './openImage';

/**
 * Los dibujos de las salas por dentro (tienda, clínica, acuario). Se cargan al entrar y se sueltan al salir: nunca hay dos a la vez,
 * salvo el instante de pasar de una a otra. La escena llama a `awaitRoom` en su `preload`: hasta que no están, no se abre la puerta y se
 * sigue viendo el parque.
 */
export type RoomName = 'tienda' | 'clinica' | 'acuario';

/** Veces que se piden, y lo más que se espera en la puerta (ms). Después, la sala sale lisa y se puede usar igual. */
const TRIES = 3;
const DOOR_MS = 5000;

export const roomKey = (name: RoomName): string => `sala-${name}`;
export const roomBackKey = (name: RoomName): string => `sala-${name}-fondo`;

let loader: { textures: Phaser.Textures.TextureManager; use: SheetUse } | null = null;

async function load(textures: Phaser.Textures.TextureManager, name: RoomName): Promise<boolean> {
  if (textures.exists(roomKey(name)) && textures.exists(roomBackKey(name))) return true;
  const art = getArt()?.salas[name];
  if (!art) return false;
  for (let i = 1; ; i++) {
    try {
      const [sheet, back] = await Promise.all([openImage(artUrl(art.file)), openImage(artUrl(art.fondo.file))]);
      if (!textures.exists(roomKey(name))) {
        const texture = textures.addImage(roomKey(name), sheet as HTMLImageElement);
        for (const [frame, [x, y, w, h]] of Object.entries(art.recortes)) texture?.add(frame, 0, x, y, w, h);
        texture?.setFilter(Phaser.Textures.FilterMode.LINEAR);
      }
      if (!textures.exists(roomBackKey(name))) textures.addImage(roomBackKey(name), back as HTMLImageElement)?.setFilter(Phaser.Textures.FilterMode.LINEAR);
      return true;
    } catch (error) {
      if (i >= TRIES) throw error;
    }
  }
}

/** La lámina, el fondo y los dibujos encogidos que salieron de ellos. */
function free(textures: Phaser.Textures.TextureManager, name: RoomName): void {
  for (const key of textures.getTextureKeys()) if (key === roomKey(name) || key === roomBackKey(name) || key.startsWith(`madera-${roomKey(name)}-`)) closeTexture(textures, key);
}

/** Un hueco en la cola de carga de la escena: Phaser no la crea hasta que `done` acaba, salga bien o mal. */
function door(loading: Phaser.Loader.LoaderPlugin, done: Promise<unknown>): Phaser.Loader.File {
  const file = new Phaser.Loader.File(loading, { type: 'sala', key: 'puerta', url: 'puerta', cache: false });
  file.load = () => {
    file.state = Phaser.Loader.FILE_LOADING;
    void done.finally(() => {
      if (loading.isLoading()) loading.nextFile(file, true);
    });
  };
  return file;
}

function roomsOf(scene: Phaser.Scene): SheetUse {
  const { textures } = scene;
  if (loader?.textures !== textures) loader = { textures, use: new SheetUse((n) => load(textures, n as RoomName), (n) => free(textures, n as RoomName)) };
  return loader.use;
}

const nearby = new WeakMap<Phaser.Scene, RoomName | null>();
/**
 * En el parque: la sala de cuya puerta está cerca la cuidadora (null: ninguna) se va cargando, y así la puerta se abre al momento. Solo una
 * a la vez; al alejarse, se suelta. Devuelve si ha cambiado.
 */
export function approachRoom(scene: Phaser.Scene, name: RoomName | null): boolean {
  const before = nearby.get(scene) ?? null;
  if (name === before || !newLook() || !getArt()) return false;
  if (!nearby.has(scene)) scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    roomsOf(scene).drop(scene);
    nearby.delete(scene);
  });
  nearby.set(scene, name);
  if (before) roomsOf(scene).drop(scene);
  if (name) void roomsOf(scene).hold(scene, [name]);
  return true;
}

/** En el `preload` de la escena: la sala es suya hasta que se cierre, y no se crea hasta que esté (y lo que haya en `also`). */
export function awaitRoom(scene: Phaser.Scene, name: RoomName, also: readonly Promise<unknown>[] = []): void {
  if (!newLook() || !getArt()) return;
  const use = roomsOf(scene);
  const user = {};
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => use.drop(user));
  const had = scene.textures.exists(roomKey(name)) && also.length === 0;
  const all = Promise.all([use.hold(user, [name]), ...also]);
  // Al girar el móvil ya están: la escena se rehace sin esperar.
  if (!had) awaitDrawings(scene, all);
}

/** La escena no se crea hasta que acabe `all`, bien o mal, o hasta que se cumpla la espera de la puerta. */
export function awaitDrawings(scene: Phaser.Scene, all: Promise<unknown>): void {
  scene.load.addFile(door(scene.load, Promise.race([all, new Promise((resolve) => setTimeout(resolve, DOOR_MS))])));
}

/** El plano de la sala con el aspecto nuevo, hayan llegado o no sus dibujos. Null (sin arte importado): los muebles de prueba. */
export const roomPlan = (name: RoomName): RoomPlan | null => (newLook() ? (getArt()?.salas[name]?.plano ?? null) : null);

/** Los dibujos de la sala si han llegado; null: sala lisa. */
export function roomArt(scene: Phaser.Scene, name: RoomName): RoomArt | null {
  const art = getArt()?.salas[name];
  return art && scene.textures.exists(roomKey(name)) && scene.textures.exists(roomBackKey(name)) ? art : null;
}
