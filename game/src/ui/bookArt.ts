import * as Phaser from 'phaser';
import { artUrl, getArt, key3d } from '../art/art';
import type { Ground } from '../core/bookGround';
import { SheetUse } from '../core/sheetUse';
import { isBuildingPen, type PenId } from '../data/pens';
import { closeTexture, openImage } from '../world/openImage';
import { ensure, fill, roundedPath, smooth, vertical } from './paint';
import { fitted, parkCut } from './parkCut';
import { WOOD } from './theme';

/** Dibujos del libro nuevo, que valen también para los avisos y la portada: retratos de los animales, medallones de los recintos y suelos. */

const PORTRAITS = 'madera-retratos';
let loader: { textures: Phaser.Textures.TextureManager; use: SheetUse } | null = null;

async function load(textures: Phaser.Textures.TextureManager): Promise<boolean> {
  if (textures.exists(PORTRAITS)) return true;
  const info = getArt()?.retratos;
  if (!info) return false;
  const image = await openImage(artUrl(info.file));
  if (!textures.exists(PORTRAITS)) {
    const texture = textures.addImage(PORTRAITS, image as HTMLImageElement);
    const cols = Math.floor(info.width / info.lado);
    info.nombres.forEach((name, i) => texture?.add(name, 0, (i % cols) * info.lado, Math.floor(i / cols) * info.lado, info.lado, info.lado));
    texture?.setFilter(Phaser.Textures.FilterMode.LINEAR);
  }
  return textures.exists(PORTRAITS);
}

function portraitsOf(scene: Phaser.Scene): SheetUse {
  const { textures } = scene;
  if (loader?.textures !== textures) loader = { textures, use: new SheetUse(() => load(textures), () => closeTexture(textures, PORTRAITS)) };
  return loader.use;
}

export const hasPortraits = (scene: Phaser.Scene): boolean => scene.textures.exists(PORTRAITS);

/** Escenas que ya los sueltan al cerrarse: se pasa muchas veces por la puerta, y con un aviso basta. */
const watched = new WeakSet<Phaser.Scene>();

/** Tenerlos a mano mientras haga falta (cerca de la puerta de la tienda), sin cerrar la escena. */
export function keepPortraits(scene: Phaser.Scene, on: boolean): void {
  const use = portraitsOf(scene);
  if (!on) {
    use.drop(scene);
    return;
  }
  void use.hold(scene, [PORTRAITS]);
  if (watched.has(scene)) return;
  watched.add(scene);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    watched.delete(scene);
    use.drop(scene);
  });
}

/**
 * La escena usa la lámina de retratos (unos 15 MB) hasta que se cierra; un rato después de que la deje la última, se suelta. `ready`: al
 * llegar, si la escena sigue abierta y no estaba ya.
 */
export function holdPortraits(scene: Phaser.Scene, ready: () => void = () => {}): Promise<boolean> {
  const { textures } = scene;
  const use = portraitsOf(scene);
  const user = {};
  const had = textures.exists(PORTRAITS);
  let open = true;
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    open = false;
    use.drop(user);
  });
  return use.hold(user, [PORTRAITS]).then((ok) => {
    if (ok && open && !had) ready();
    return ok;
  });
}

/** El retrato de un aspecto, con el origen donde pisa; null si no está (o aún no ha llegado). */
export function portraitImage(scene: Phaser.Scene, look: string | null, x: number, footY: number, size: number): Phaser.GameObjects.Image | null {
  const info = getArt()?.retratos;
  if (!look || !info || !scene.textures.exists(PORTRAITS) || !scene.textures.get(PORTRAITS).has(look)) return null;
  return scene.add.image(x, footY, PORTRAITS, look).setOrigin(0.5, info.pie / info.lado).setDisplaySize(size, size);
}

/** El mismo retrato, encogido de una vez para un sitio pequeño (las peanas de la tienda); con `gray`, sin color. */
export function smallPortrait(scene: Phaser.Scene, look: string, x: number, footY: number, size: number, gray = false): Phaser.GameObjects.Image | null {
  const info = getArt()?.retratos;
  if (!info || !scene.textures.exists(PORTRAITS) || !scene.textures.get(PORTRAITS).has(look)) return null;
  return scene.add.image(x, footY, fitted(scene, { texture: PORTRAITS, frame: look }, size, gray)).setOrigin(0.5, info.pie / info.lado);
}

/** Medallón de un recinto: la cara del cartel de su jaula (el acuario, su fachada). Null sin el parque nuevo. */
export function penMedal(scene: Phaser.Scene, penId: PenId, size: number, gray = false): Phaser.GameObjects.Image | null {
  const cut = parkCut(scene, isBuildingPen(penId) ? 'acuario_fachada' : `jaula_${penId}`);
  return cut && scene.add.image(0, 0, fitted(scene, cut, size, gray));
}

/** La cuidadora nueva, de frente, o null si no está. */
export function keeperPortrait(scene: Phaser.Scene, x: number, footY: number, height: number): Phaser.GameObjects.Image | null {
  const key = key3d('cuidadora-parque');
  const info = getArt()?.dibujos3d['cuidadora-parque'];
  if (!info || !scene.textures.exists(key)) return null;
  smooth(scene, key);
  const image = scene.add.image(x, footY, key, 0);
  // `suelo`: a qué altura pisa, dentro de su cuadro; `alto`, lo que mide ella.
  return image.setOrigin(0.5, info.suelo ?? 0.95).setScale(height / (info.frameHeight * (info.alto ?? 0.75)));
}

const SOIL: Record<Ground, { sky: [string, string]; top: string; bottom: string; spot: string }> = {
  hierba: { sky: ['#a6e0f7', '#dff4ff'], top: '#8fcf55', bottom: '#6fb63c', spot: 'rgba(60,120,30,0.28)' },
  arena: { sky: ['#a6e0f7', '#fff1d0'], top: '#f0d79a', bottom: '#dcb870', spot: 'rgba(150,105,40,0.25)' },
  nieve: { sky: ['#9fd4f2', '#e6f6ff'], top: '#fbfeff', bottom: '#d5eaf6', spot: 'rgba(110,160,195,0.3)' },
  roca: { sky: ['#a6e0f7', '#e8f0f4'], top: '#c9c3b8', bottom: '#a59d90', spot: 'rgba(80,72,62,0.28)' },
  agua: { sky: ['#8fdcf5', '#5cc3ea'], top: '#46b1df', bottom: '#2487bd', spot: 'rgba(255,255,255,0.3)' },
};
/** A qué parte del alto de la foto empieza el suelo, y dónde se pisa. */
const HORIZON = 0.56;
export const FOOT = 0.92;

/** Foto con cielo y el suelo de un recinto, en un marco de papel. */
export function groundTexture(scene: Phaser.Scene, kind: Ground, w: number, h: number): string {
  const W = Math.round(w);
  const H = Math.round(h);
  return ensure(scene, `madera-suelo-${kind}-${W}x${H}`, W, H, (ctx) => {
    const c = SOIL[kind];
    const line = Math.max(3, Math.round(Math.min(W, H) * 0.018));
    const r = Math.min(W, H) * 0.08;
    fill(ctx, WOOD.line, 0, 0, W, H, r);
    ctx.save();
    roundedPath(ctx, line, line, W - 2 * line, H - 2 * line, r - line);
    ctx.clip();
    const y0 = H * HORIZON;
    ctx.fillStyle = vertical(ctx, 0, y0, c.sky[0], c.sky[1]);
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = vertical(ctx, y0, H, c.top, c.bottom);
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, y0 + H * 0.03);
    ctx.quadraticCurveTo(W * 0.5, y0 - H * 0.06, W, y0 + H * 0.03);
    ctx.lineTo(W, H);
    ctx.fill();
    // Matas, piedrecitas u olas: siempre en el mismo sitio.
    ctx.fillStyle = c.spot;
    for (const [x, y, s] of [[0.1, 0.72, 1], [0.24, 0.9, 1.3], [0.86, 0.7, 0.9], [0.74, 0.93, 1.2], [0.93, 0.86, 1], [0.06, 0.93, 0.8]] as const) {
      ctx.beginPath();
      ctx.ellipse(x * W, y * H, W * 0.035 * s, H * 0.012 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  });
}

/** Barra que se llena (de 0 a 1), centrada en (x, y); en árabe, de derecha a izquierda. */
export function addProgressBar(scene: Phaser.Scene, x: number, y: number, w: number, h: number, value: number, rtl: boolean): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics({ x, y });
  const r = h / 2;
  g.fillStyle(0xe2cb98).fillRoundedRect(-w / 2, -r, w, h, r);
  const full = value <= 0 ? 0 : Math.max(h, w * Math.min(1, value));
  if (full) g.fillStyle(0x5fb535).fillRoundedRect(rtl ? w / 2 - full : -w / 2, -r, full, h, r);
  return g;
}

/** Un puntito por página, con la abierta en coral y más grande. */
export function addDots(scene: Phaser.Scene, x: number, y: number, size: number, dots: { n: number; total: number }): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics({ x, y });
  const gap = size * 1.7;
  for (let i = 0; i < dots.total; i++) {
    const on = i === dots.n - 1;
    g.fillStyle(on ? 0xe8695a : 0xdcbf87).fillCircle((i - (dots.total - 1) / 2) * gap, 0, (size / 2) * (on ? 1.25 : 1));
  }
  return g;
}
