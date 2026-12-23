import { describe, expect, it } from 'vitest';
import { initialState } from '../../src/core/economy';
import { HORSE_REACH, horseMayStep, shouldRemount, MOUNTED_ORIGIN_Y, mountedPiece, visitorMountedPiece, MAX_RIDE_TICK_MS, RIDE_MS, RIDE_SPEED, canRide, hasRideableHorse, isHorse, isRideable, nearestHorse, rideExpired, rideMinutes, saddleHintDue, startRide, tickRide } from '../../src/core/riding';

describe('montar a caballo (2.13.0)', () => {
  it('valores de la spec: 10 minutos y 1,6 veces más deprisa', () => {
    expect(RIDE_MS).toBe(600_000);
    expect(RIDE_SPEED).toBe(1.6);
  });

  it('empieza a cero, por dónde se subió', () => {
    expect(startRide('canela', 'valla')).toEqual({ residentId: 'canela', via: 'valla', elapsedMs: 0, returning: false });
  });

  it('el reloj suma el rato de juego, sin negativos', () => {
    const ride = tickRide(tickRide(startRide('canela', 'comida'), 400), -50);
    expect(ride.elapsedMs).toBe(400);
  });

  it('un salto grande (vuelta de segundo plano) cuenta como mucho 1 s', () => {
    expect(MAX_RIDE_TICK_MS).toBe(1000);
    expect(tickRide(startRide('canela', 'comida'), 300_000).elapsedMs).toBe(1000);
  });

  it('se acaba a los 10 minutos, ni un segundo antes', () => {
    let ride = startRide('lucero', 'comida');
    for (let i = 0; i < 599; i++) ride = tickRide(ride, 1000);
    expect(rideExpired(ride)).toBe(false);
    ride = tickRide(ride, 1000);
    expect(rideExpired(ride)).toBe(true);
  });

  it('los minutos montada, con un decimal', () => {
    let ride = startRide('lucero', 'comida');
    for (let i = 0; i < 90; i++) ride = tickRide(ride, 1000);
    expect(rideMinutes(ride)).toBe(1.5);
  });

  it('solo se montan los caballos', () => {
    expect(isHorse('canela')).toBe(true);
    expect(isHorse('lucero')).toBe(true);
    expect(isHorse('pepa')).toBe(false);
    expect(isHorse('bills')).toBe(false);
    expect(isHorse('nadie')).toBe(false);
  });

  it('hace falta tener el establo', () => {
    const state = initialState();
    expect(canRide(state)).toBe(false);
    expect(canRide({ ...state, counts: { ...state.counts, establo: 1 } })).toBe(true);
  });

  it('el caballo más cercano, sin el que se excluye', () => {
    const horses = [
      { id: 'canela', pos: { x: 0, y: 0 } },
      { id: 'lucero', pos: { x: 10, y: 0 } },
      { id: 'tizon', pos: { x: 50, y: 0 } },
    ];
    expect(nearestHorse(horses, { x: 9, y: 0 })).toBe('lucero');
    expect(nearestHorse(horses, { x: 9, y: 0 }, 'lucero')).toBe('canela');
    expect(nearestHorse([], { x: 0, y: 0 })).toBeNull();
  });

  it('la mano de la silla, solo con un caballo y la primera vez', () => {
    expect(saddleHintDue({ saddleHinted: false }, 'canela')).toBe(true);
    expect(saddleHintDue({ saddleHinted: true }, 'canela')).toBe(false);
    expect(saddleHintDue({ saddleHinted: false }, 'pepa')).toBe(false);
  });
});

describe('la cuidadora montada, con su dibujo (revisión de David)', () => {
  it('cada caballo tiene su hoja: Canela la de siempre y los demás con su nombre', () => {
    expect(mountedPiece('caballo')).toBe('montada');
    expect(mountedPiece('caballo-lucero')).toBe('montada-lucero');
    expect(mountedPiece('caballo-tizon')).toBe('montada-tizon');
    expect(mountedPiece('caballo-mancha')).toBe('montada-mancha');
  });

  it('el caballo del dibujo (los 32 px de abajo de 48) cae justo donde el caballo sin jinete: sin saltos al subir o bajar', () => {
    // Caballo suelto: fotograma de 32 px con el punto a 0,75 → 24 px desde arriba.
    const horseAnchorFromBottom = 32 - 32 * 0.75;
    expect(48 - 48 * MOUNTED_ORIGIN_Y).toBeCloseTo(horseAnchorFromBottom);
  });
});

describe('los visitantes montados, con su dibujo (revisión de David, prompt 8)', () => {
  it('cada visitante (1 a 8, el número de su dibujo) tiene una hoja por caballo: Canela sin nombre y los demás con él', () => {
    expect(visitorMountedPiece(0, 'caballo')).toBe('visitante-1');
    expect(visitorMountedPiece(0, 'caballo-lucero')).toBe('visitante-1-lucero');
    expect(visitorMountedPiece(4, 'caballo-tizon')).toBe('visitante-5-tizon');
    expect(visitorMountedPiece(7, 'caballo-mancha')).toBe('visitante-8-mancha');
  });
});

// Segunda prueba de David (2026-12-20): el caballo, como Luna, no entra en recintos ni edificios.

describe('el caballo espera en la puerta, como Luna', () => {
  it('pisa los caminos y su establo; nunca otro recinto ni la puerta de un edificio', () => {
    expect(horseMayStep({ onPath: true, inStable: false, onDoor: false })).toBe(true);
    expect(horseMayStep({ onPath: false, inStable: true, onDoor: false })).toBe(true);
    expect(horseMayStep({ onPath: false, inStable: false, onDoor: false })).toBe(false);
    expect(horseMayStep({ onPath: true, inStable: false, onDoor: true })).toBe(false);
  });

  it('vuelve a subir solo al volver a un camino junto al caballo, después de haber entrado', () => {
    const near = HORSE_REACH - 1;
    expect(shouldRemount({ wentIn: true, mayStep: true, distance: near })).toBe(true);
    // Justo al bajarse sigue a su lado: no se vuelve a subir sin haber entrado.
    expect(shouldRemount({ wentIn: false, mayStep: true, distance: near })).toBe(false);
    // Dentro todavía, o lejos del caballo, no.
    expect(shouldRemount({ wentIn: true, mayStep: false, distance: near })).toBe(false);
    expect(shouldRemount({ wentIn: true, mayStep: true, distance: HORSE_REACH + 1 })).toBe(false);
  });
});

describe('un caballo malito no se monta (retoques del 2026-12-22)', () => {
  const care = (...sick: string[]) => ({ dirty: [], sick, muddy: [] });
  const stable = (count: number) => {
    const s = initialState();
    return { ...s, counts: { ...s.counts, establo: count } };
  };

  it('se monta un caballo sano; ni uno malito ni otro animal', () => {
    expect(isRideable(care(), 'canela')).toBe(true);
    expect(isRideable(care('canela'), 'canela')).toBe(false);
    expect(isRideable(care('canela'), 'lucero')).toBe(true);
    expect(isRideable(care(), 'pepa')).toBe(false);
  });

  it('hay silla si queda algún caballo sano de los que se tienen', () => {
    expect(hasRideableHorse(stable(0), care())).toBe(false);
    expect(hasRideableHorse(stable(1), care())).toBe(true);
    expect(hasRideableHorse(stable(1), care('canela'))).toBe(false);
    // Canela y Pepa (gallina): el único caballo es el malito.
    expect(hasRideableHorse(stable(2), care('canela'))).toBe(false);
    // Con Lucero ya hay uno sano; malito Lucero, queda Canela.
    expect(hasRideableHorse(stable(3), care('canela'))).toBe(true);
    expect(hasRideableHorse(stable(3), care('lucero'))).toBe(true);
    // Curado.
    expect(hasRideableHorse(stable(1), care())).toBe(true);
  });
});
