import type * as Phaser from 'phaser';
import type { Settings } from '../core/save';
import { withVersion } from '../core/cacheBust';
import { getSession } from './session';
import { CARE_SOUND_IDS, type CareSoundId } from '../core/sounds';

const BASE_SOUNDS = ['come', 'rechaza', 'especial', 'coin', 'buy', 'unlock', 'tap', 'campanita', 'paso', 'pavo'] as const;
export type SoundId = (typeof BASE_SOUNDS)[number] | CareSoundId;
export const SOUND_IDS: readonly SoundId[] = [...BASE_SOUNDS, ...CARE_SOUND_IDS];

const WAV: ReadonlySet<SoundId> = new Set<SoundId>(['campanita', 'paso', 'pavo', ...CARE_SOUND_IDS]);

/** La campanita, el paso y el pavo real se sintetizan con scripts/make-*.mjs y los de cuidados vienen de CREDITS.md (wav); el resto son ogg de Kenney. */
export const soundFile = (id: SoundId): string => `audio/${id}.${WAV.has(id) ? 'wav' : 'ogg'}`;

export const soundKey = (id: SoundId): string => `sfx-${id}`;
export const MUSIC_KEY = 'music';

const SFX_VOLUME = 0.6;
const RECENT_MAX = 60;
const MUSIC_VOLUME = 0.25;

/** Motivos por los que la música se para: menú de ajustes, app en segundo plano, móvil en vertical, anuncio en pantalla. */
export type PauseReason = 'menu' | 'background' | 'rotate' | 'ad';

/** Lo mínimo del gestor de sonido de Phaser que usa el juego (se sustituye en los tests). */
export interface SoundBackend {
  has(key: string): boolean;
  play(key: string, volume: number): void;
  /** Bucle de música; null si no se pudo cargar. */
  loop(key: string, volume: number): { play(): void; pause(): void; resume(): void; readonly isPlaying: boolean; readonly isPaused: boolean } | null;
}

/** Samples CC0 (public/audio). Si un audio no cargó, simplemente no suena. */
export class AudioSystem {
  private backend: SoundBackend | null = null;
  private music: ReturnType<SoundBackend['loop']> = null;
  private unlocked = false;
  private readonly paused = new Set<PauseReason>();

  constructor(private readonly settings: () => Settings | null) {}

  attach(backend: SoundBackend): void {
    this.backend = backend;
    this.music = backend.has(MUSIC_KEY) ? backend.loop(MUSIC_KEY, MUSIC_VOLUME) : null;
    this.syncMusic();
  }

  /** Llamar tras el primer toque del jugador: los navegadores bloquean el audio hasta entonces. */
  unlock(): void {
    this.unlocked = true;
    this.syncMusic();
  }

  /** Los últimos efectos que ha pedido el juego (para las pruebas: qué suena en cada acción). */
  readonly recent: SoundId[] = [];

  play(id: SoundId): void {
    if (this.settings()?.sfx === false) return;
    this.recent.push(id);
    if (this.recent.length > RECENT_MAX) this.recent.shift();
    if (!this.backend) return;
    const key = soundKey(id);
    try {
      if (this.backend.has(key)) this.backend.play(key, SFX_VOLUME);
    } catch {
      // Un audio roto nunca debe romper el juego.
    }
  }

  setPaused(reason: PauseReason, paused: boolean): void {
    if (paused) this.paused.add(reason);
    else this.paused.delete(reason);
    this.syncMusic();
  }

  /** Pone o quita la música según el ajuste 🎵, las pausas y el desbloqueo del audio. */
  syncMusic(): void {
    const music = this.music;
    if (!music) return;
    const wanted = this.unlocked && this.settings()?.music !== false && this.paused.size === 0;
    try {
      if (wanted && !music.isPlaying) {
        if (music.isPaused) music.resume();
        else music.play();
      } else if (!wanted && music.isPlaying) {
        music.pause();
      }
    } catch {
      // Igual que con los efectos: sin música antes que un error.
    }
  }
}

export const sfx = new AudioSystem(() => {
  try {
    return getSession().settings;
  } catch {
    return null;
  }
});

/** Lo que Phaser usa donde hay Web Audio (el móvil, siempre): abre un audio por su cuenta. */
type Decoder = Phaser.Sound.BaseSoundManager & { decodeAudio?(key: string, data: ArrayBuffer): void };

/** Encola los efectos en el loader. La música no: tarda en abrirse y retrasaría la portada (`loadMusic`). Sin Web Audio, sí. */
export function queueAudio(scene: Phaser.Scene): void {
  for (const id of SOUND_IDS) scene.load.audio(soundKey(id), [withVersion(soundFile(id))]);
  if (!(scene.sound as Decoder).decodeAudio) scene.load.audio(MUSIC_KEY, [withVersion('audio/music.ogg'), withVersion('audio/music.mp3')]);
}

/** Con la portada ya puesta: trae la música y, si toca, la pone. Si falla, se juega sin ella. */
export async function loadMusic(game: Phaser.Game, audio: AudioSystem = sfx): Promise<void> {
  const sound = game.sound as Decoder;
  if (!sound.decodeAudio || game.cache.audio.exists(MUSIC_KEY)) return;
  try {
    const answer = await fetch(withVersion(`audio/music.${game.device.audio.ogg ? 'ogg' : 'mp3'}`));
    if (!answer.ok) return;
    const data = await answer.arrayBuffer();
    const ready = (key: string): void => {
      if (key !== MUSIC_KEY) return;
      sound.off('decoded', ready);
      audio.attach(phaserBackend(game));
    };
    sound.on('decoded', ready);
    sound.decodeAudio(MUSIC_KEY, data);
  } catch {
    // Sin música antes que un error.
  }
}

export function phaserBackend(game: Phaser.Game): SoundBackend {
  return {
    has: (key) => game.cache.audio.exists(key),
    play: (key, volume) => {
      game.sound.play(key, { volume });
    },
    loop: (key, volume) => game.sound.add(key, { loop: true, volume }),
  };
}
