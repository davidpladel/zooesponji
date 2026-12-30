import { zooMapFile } from '../core/vista';
import * as Phaser from 'phaser';
import { heavyArt, queueArt, registerArtAnims, setArt } from '../art/art';
import { parseManifest, type ArtManifest } from '../art/manifest';
import type { TiledMap } from '../core/tiledmap';
import { withVersion } from '../core/cacheBust';
import { MAPS } from '../config';
import { loadMusic, phaserBackend, queueAudio, sfx } from '../systems/audio';
import { createCopyStore, createStore } from '../systems/createStore';
import { installAds } from '../systems/adsInstall';
import { installCommunity } from '../systems/communityInstall';
import { installReview } from '../systems/reviewInstall';
import { installSpaceGuard } from '../systems/spaceGuardInstall';
import { installUpdateNotice } from '../systems/updateNoticeInstall';
import { installAnalytics } from '../systems/analyticsInstall';
import { bus } from '../systems/events';
import { deviceLanguages, resolveLanguage, setLanguage } from '../systems/language';
import { Session, setSession } from '../systems/session';
import { testGiftAmount, testGiftKey } from '../core/testGift';
import { queueHand } from '../ui/hand';
import { queueIcons, smoothIcons } from '../ui/icons';
import { addTitleBackdrop } from '../ui/titleBackdrop';
import { pillImage } from '../ui/widgets';
import { openImage } from '../world/openImage';
import { loadStands } from '../world/standIn';

/** Sin arte importado, el archivo no existe (o el servidor devuelve otra cosa): se usa el arte provisional. */
async function fetchManifest(): Promise<unknown> {
  try {
    const response = await fetch('art/manifest.json', { cache: 'no-cache' });
    if (!response.ok) return null;
    return JSON.parse(await response.text()) as unknown;
  } catch {
    return null;
  }
}

/** Lo pesado, abierto fuera del hilo del juego. Lo que falle se queda sin cargar, como en el cargador de Phaser. */
async function loadHeavy(textures: Phaser.Textures.TextureManager, manifest: ArtManifest): Promise<void> {
  await Promise.all(
    heavyArt(manifest).map(async ({ key, url, sheet }) => {
      try {
        const image = (await openImage(url)) as HTMLImageElement;
        if (sheet) textures.addSpriteSheet(key, image, { frameWidth: sheet.frameWidth, frameHeight: sheet.frameHeight });
        else textures.addImage(key, image);
      } catch (error) {
        console.warn(`No se ha cargado ${key}`, error);
      }
    }),
  );
}

export class PreloadScene extends Phaser.Scene {
  constructor() {
    super('Preload');
  }

  private bar: Phaser.GameObjects.Image | null = null;
  /** 0: mapas, sonido e iconos (hasta el 40 %). 1: arte (el resto). */
  private phase = 0;

  preload(): void {
    const { width } = this.scale;
    const layout = addTitleBackdrop(this);
    const trackH = layout.buttonH * 0.5;
    pillImage(this, layout.buttonW, trackH, 'sand').setPosition(width / 2, layout.buttonY);
    this.bar = pillImage(this, layout.buttonW - trackH * 0.3, trackH * 0.62, 'yellow').setPosition(width / 2, layout.buttonY - trackH * 0.03);
    this.phase = 0;
    this.showProgress(0);
    this.load.on(Phaser.Loader.Events.PROGRESS, (value: number) => this.showProgress(this.phase === 0 ? value * 0.4 : 0.4 + value * 0.55));
    this.load.tilemapTiledJSON(MAPS.zoo, withVersion(`assets/maps/${zooMapFile(window.location.search, import.meta.env.DEV)}.tmj`));
    this.load.tilemapTiledJSON(MAPS.shop, withVersion('assets/maps/tienda.tmj'));
    this.load.tilemapTiledJSON(MAPS.clinic, withVersion('assets/maps/clinica.tmj'));
    this.load.tilemapTiledJSON(MAPS.aquarium, withVersion('assets/maps/acuario.tmj'));
    this.load.image('logo', withVersion('logo.png'));
    this.load.image('qr-ideas', withVersion('assets/ui/qr-ideas.png'));
    this.load.image('qr-ideas-en', withVersion('assets/ui/qr-ideas-en.png'));
    queueIcons(this);
    queueHand(this);
    queueAudio(this);
  }

  /** La barra nunca retrocede: se recorta la píldora amarilla de izquierda a derecha. */
  private showProgress(value: number): void {
    const bar = this.bar;
    if (!bar) return;
    bar.setCrop(0, 0, bar.width * Phaser.Math.Clamp(value, 0, 1), bar.height);
  }

  create(): void {
    smoothIcons(this);
    sfx.attach(phaserBackend(this.game));
    bus.on('settings-changed', () => sfx.syncMusic());
    void this.loadArt();
  }

  private async loadArt(): Promise<void> {
    const manifest = parseManifest(await fetchManifest());
    this.phase = 1;
    if (!manifest) {
      this.showProgress(1);
      setArt(null);
      void this.startSession();
      return;
    }
    // Antes de cargar: las figuritas lo miran, y se preparan a la vez que lo demás.
    setArt(manifest);
    queueArt(this, manifest, (this.cache.tilemap.get(MAPS.zoo) as { data?: TiledMap } | undefined)?.data ?? null);
    const rest = Promise.all([loadHeavy(this.textures, manifest), loadStands(this.textures)]);
    this.load.once(Phaser.Loader.Events.COMPLETE, () => {
      void rest.then(() => {
        this.showProgress(1);
        registerArtAnims(this, manifest);
        void this.startSession();
      });
    });
    this.load.start();
  }

  private async startSession(): Promise<void> {
    const session = await Session.load(createStore(), bus, createCopyStore());
    setSession(session);
    await giveTestGift(session);
    // El idioma elegido en Ajustes; si no hay ninguno, el del móvil.
    setLanguage(resolveLanguage(session.settings.language, deviceLanguages()));
    // Antes del título, para que su pantalla ya se cuente.
    await installAnalytics(this.game);
    session.reportSaveTroubles();
    // Después de las estadísticas: los avisos de la publicidad ya tienen quien los escuche.
    await installAds(this.game);
    // Después de las estadísticas: los avisos del tablón ya tienen quien los escuche. No espera a la red.
    await installCommunity();
    // Después del tablón: la clave `actualizacion` llega en su misma respuesta. Solo Android.
    installUpdateNotice(this.game);
    // La valoración en Play: solo Android. No envía nada ni espera a la red.
    installReview(this.game);
    // Sin sitio para guardar no se juega: la portada lo mira. Solo Android.
    installSpaceGuard(this.game);
    this.scene.start('Title');
    void loadMusic(this.game);
  }
}

/** Monedas de regalo en las versiones de prueba del móvil (core/testGift.ts). Solo suma, una vez. */
async function giveTestGift(session: Session): Promise<void> {
  const env = import.meta.env as Record<string, string | undefined>;
  const given = (key: string): boolean => {
    try {
      return localStorage.getItem(key) !== null;
    } catch {
      return true;
    }
  };
  const amount = testGiftAmount({ VITE_ADMOB_TESTING: env.VITE_ADMOB_TESTING, VITE_REGALO_PRUEBA: env.VITE_REGALO_PRUEBA }, given);
  if (amount <= 0) return;
  await session.earnCoins(amount);
  try {
    localStorage.setItem(testGiftKey(amount), new Date().toISOString());
  } catch {
    // Sin almacenamiento no se repite: given() ya devuelve true.
  }
}
