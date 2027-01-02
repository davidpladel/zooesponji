import type { Scene } from 'phaser';
import { depthForY, propDepth } from '../core/depth';
import { readEnclosures, readProps, type TiledMap } from '../core/tiledmap';
import { MEDALLION_HEIGHT, signOf } from '../core/penSigns';
import { PENS } from '../data/pens';
import { t } from '../data/strings';
import { placeLabel } from '../ui/theme';
import { medallionTexture } from './Medallion';
import { standUp } from './standing';

/** Carteles de reserva cuando se usa el mapa sin las láminas del parque. */
export function drawFallbackSigns(scene: Scene, map: TiledMap): void {
  const pens = readEnclosures(map);
  for (const prop of readProps(map)) {
    const sign = signOf(prop, pens);
    if (sign?.kind !== 'pen') continue;
    const pen = PENS[sign.id];
    const species = pen.residents[0]!.species;
    standUp(scene.add.image(prop.x, prop.y, medallionTexture(scene, species))).setOrigin(0.5, 1).setDepth(propDepth(prop));
    standUp(scene.add.text(prop.x, prop.y - MEDALLION_HEIGHT - 1, t(pen.nameKey), placeLabel()), prop.y)
      .setOrigin(0.5, 1)
      .setResolution(4)
      .setDepth(depthForY(prop.y) + 1);
  }
}
