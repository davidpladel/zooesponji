import { describe, expect, it } from 'vitest';
import { clinicButtonVisible, dismountButtonVisible, gearVisible, planButtonVisible } from '../../src/core/hud';
import { GUIDE_PALETTE, MAP_ICON } from '../../src/core/guideArt';

describe('engranaje de ajustes', () => {
  it('se ve andando por el zoo', () => {
    expect(gearVisible(['World', 'Hud'])).toBe(true);
  });

  it.each(['Shop', 'Book', 'Sign', 'Board', 'Feed', 'Settings', 'Quit'])('no se ve con %s abierta', (overlay) => {
    expect(gearVisible(['World', 'Hud', overlay])).toBe(false);
  });

  it('no se ve si el mundo no está en marcha', () => {
    expect(gearVisible(['Hud'])).toBe(false);
    expect(gearVisible(['Hud', 'Shop'])).toBe(false);
  });

  it('con el aviso de aprender a jugar abierto, el engranaje no se ve; con el tutorial en marcha, sí', () => {
    expect(gearVisible(['World', 'Hud', 'TutorialOffer'])).toBe(false);
    expect(gearVisible(['World', 'Hud', 'Tutorial'])).toBe(true);
  });
});

describe('botón de la clínica (debajo del de la tienda)', () => {
  it('sale andando por el zoo después de la primera vez que se entra en la clínica', () => {
    expect(clinicButtonVisible(['World', 'Hud'], { visits: 1 })).toBe(true);
  });

  it('antes de entrar nunca en la clínica no sale', () => {
    expect(clinicButtonVisible(['World', 'Hud'], { visits: 0 })).toBe(false);
  });

  it('se esconde con una ventana abierta, como la tienda', () => {
    expect(clinicButtonVisible(['World', 'Hud', 'Shop'], { visits: 2 })).toBe(false);
    expect(clinicButtonVisible(['Hud'], { visits: 2 })).toBe(false);
  });
});

describe('botón de bajarse del caballo (2.13.0)', () => {
  it('solo se ve montada y andando por el zoo', () => {
    expect(dismountButtonVisible(['World', 'Hud'], true)).toBe(true);
    expect(dismountButtonVisible(['World', 'Hud'], false)).toBe(false);
  });

  it.each(['Shop', 'Feed', 'Book', 'Settings'])('no se ve con %s abierta', (overlay) => {
    expect(dismountButtonVisible(['World', 'Hud', overlay], true)).toBe(false);
  });
});

describe('botón del mapa (2.13.0)', () => {
  it('se ve andando por el zoo, desde el principio', () => {
    expect(planButtonVisible(['World', 'Hud'])).toBe(true);
  });

  it.each(['Plan', 'Shop', 'Feed', 'Book', 'Settings'])('no se ve con %s abierta', (overlay) => {
    expect(planButtonVisible(['World', 'Hud', overlay])).toBe(false);
  });

  it('no sale mientras el tutorial enseña a jugar', () => {
    expect(planButtonVisible(['World', 'Hud', 'Tutorial'])).toBe(false);
  });

  it('con el mapa abierto también se esconde el engranaje', () => {
    expect(gearVisible(['World', 'Hud', 'Plan'])).toBe(false);
  });

  it('el dibujo del mapa doblado mide 14×11, como la tiendita, y solo usa colores de la paleta', () => {
    expect(MAP_ICON).toHaveLength(11);
    for (const row of MAP_ICON) {
      expect(row).toHaveLength(14);
      for (const c of row) if (c !== '.') expect(GUIDE_PALETTE[c], `color ${c}`).toBeDefined();
    }
  });
});
