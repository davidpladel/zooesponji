import * as Phaser from 'phaser';
import { AdOfferScene } from './scenes/AdOfferScene';
import { PollNoticeScene } from './scenes/PollNoticeScene';
import { BootScene } from './scenes/BootScene';
import { FeedScene } from './scenes/FeedScene';
import { CleanScene } from './scenes/CleanScene';
import { ClinicScene } from './scenes/ClinicScene';
import { AquariumScene } from './scenes/AquariumScene';
import { TankScene } from './scenes/TankScene';
import { CureScene } from './scenes/CureScene';
import { HudScene } from './scenes/HudScene';
import { PreloadScene } from './scenes/PreloadScene';
import { QuitScene } from './scenes/QuitScene';
import { RotateScene } from './scenes/RotateScene';
import { SettingsScene } from './scenes/SettingsScene';
import { BookScene } from './scenes/BookScene';
import { SignScene } from './scenes/SignScene';
import { BoardScene } from './scenes/BoardScene';
import { PlanScene } from './scenes/PlanScene';
import { ShopScene } from './scenes/ShopScene';
import { TitleScene } from './scenes/TitleScene';
import { UpdateNoticeScene } from './scenes/UpdateNoticeScene';
import { NoSpaceScene } from './scenes/NoSpaceScene';
import { TutorialOfferScene } from './scenes/TutorialOfferScene';
import { TutorialScene } from './scenes/TutorialScene';
import { WorldScene } from './scenes/WorldScene';
import { installErrorHandlers } from './systems/errors';
import { Platform } from './systems/platform';
import { installTestHooks } from './systems/testHooks';

installErrorHandlers();

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#1d2b1f',
  pixelArt: true,
  roundPixels: true,
  scale: { mode: Phaser.Scale.RESIZE, width: window.innerWidth, height: window.innerHeight },
  // El orden importa: Hud se dibuja encima de Feed/Shop; el panel del anuncio, ajustes, salir y girar, encima de todo.
  scene: [BootScene, PreloadScene, TitleScene, WorldScene, FeedScene, CleanScene, ShopScene, ClinicScene, CureScene, AquariumScene, TankScene, BookScene, SignScene, BoardScene, PlanScene, HudScene, AdOfferScene, PollNoticeScene, TutorialOfferScene, TutorialScene, UpdateNoticeScene, NoSpaceScene, SettingsScene, QuitScene, RotateScene],
});

const platform = new Platform(game);
platform.install();
installTestHooks(game, platform);
