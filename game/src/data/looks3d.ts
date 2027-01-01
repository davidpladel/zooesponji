import type { Size3d, Species3d } from '../core/animal3d';
import { GESTURES, LION_FRAMES, range, REACTIONS, times, WALK_VIEWS, type Step } from '../core/leon3d';
import { BATH_FRAMES } from '../core/bath3d';
import type { AnimalId } from './animals';
import type { ResidentDef } from './pens';

/**
 * Alto de pie en el recinto (px del mundo), por aspecto: `26 × (metros / 1,2)^0,65`, con el león en 26. Las crías y los
 * pequeños, un 75 %. El panda va a 28 a propósito: el oso se tiene que ver más grande que el león.
 * Las jirafas pasan de los 66 que les tocan: son 8 más de cuello, para que el cuerpo no encoja (lo pidió David).
 */
export const HEIGHT_3D: Partial<Record<string, number>> = {
  jirafa: 74, 'jirafa-pecas': 74, 'elefante-africano': 49, 'elefante-africano-kali': 48, 'elefante-asiatico': 45, 'elefante-asiatico-mali': 43, caballo: 39, 'caballo-lucero': 39, 'caballo-tizon': 39, 'caballo-mancha': 39, cebra: 35, 'cebra-zigzag': 35, panda: 28, 'panda-pompon': 28, 'panda-jose': 21,
  leon: 26, leona: 24, gacela: 21, 'gacela-salto': 21, 'gacela-miel': 20, 'gacela-pipa': 16, pantera: 23, 'pantera-sombra': 23,
  cerdo: 18, 'cerdo-morrito': 18, 'cerdo-trufa': 17, 'cerdo-bellota': 18, 'cerdo-churro': 19,
  oveja: 20, 'oveja-bolita': 19, 'oveja-trueno': 20, 'oveja-algodon': 21, 'oveja-rizos': 20,
  cabra: 20, 'cabra-gordi': 20, 'cabra-galleta': 20, 'cabra-tolon': 20, 'cabra-chispa': 15,
  pinguino: 17, 'pinguino-copito': 19, 'pinguino-frac': 17, 'pinguino-tobogan': 19, 'pinguino-hielo': 13, gallo: 15, gallina: 13, 'gallina-clo': 13, 'gallina-miga': 13,
  // A Copito y a Tobogán, el copete les cuenta en el alto; sin él, como Pingu.
  // Remo es un pato corredor, más alto y tieso; a Pluma, la pluma de la cabeza le cuenta en el alto (sin ella mide 13).
  pato: 13, 'pato-charco': 13, 'pato-pluma': 16, 'pato-remo': 16, 'pato-pio': 9,
};

/**
 * Quien no va a su tamaño de siempre: `seat`, cuánto encoge en el recinto cuando no está a cuatro patas (sentado se ve más alto que de pie);
 * `portrait`, cuánto mide al comer, en la clínica y en la cura, frente a los demás. Los pandas, más pequeños, y Jose, mucho más que los adultos (lo pidió David); quien lleva copete, algo más, para que el cuerpo no encoja.
 */
export const SIZE_3D: Partial<Record<string, Size3d>> = {
  panda: { seat: 0.9, portrait: 0.85 }, 'panda-pompon': { seat: 0.85, portrait: 0.85 }, 'panda-jose': { seat: 0.85, portrait: 0.6 },
  // A las jirafas, el cuello largo les deja el cuerpo y la cara pequeños: todo lo que cabe bajo el cartel.
  jirafa: { seat: 1, portrait: 1.14 }, 'jirafa-pecas': { seat: 1, portrait: 1.14 },
  // A las gacelas les cuentan los cuernos; Pipa es la pequeña.
  gacela: { seat: 1, portrait: 1.1 }, 'gacela-salto': { seat: 1, portrait: 1.15 }, 'gacela-miel': { seat: 1, portrait: 1.08 }, 'gacela-pipa': { seat: 1, portrait: 0.8 },
  'pato-pio': { seat: 1, portrait: 0.7 }, 'pinguino-hielo': { seat: 1, portrait: 0.8 }, 'pinguino-copito': { seat: 1, portrait: 1.12 }, 'pinguino-tobogan': { seat: 1, portrait: 1.12 },
};

const loop = (name: string, order: readonly number[], ms: number): Step[] => order.map((i): Step => [`${name}${i}`, ms]);

/** Estar malito y curarse: los mismos dibujos en todas las especies. */
const CARE_FRAMES: readonly string[] = [...range('enfermo', 4), ...range('estornuda', 4), ...range('feliz', 3)];

/** Cabras: de dónde sale cada gesto está en `art-work/cabra-3d/COMPORTAMIENTO.md` (repo privado). */
const CHEW: readonly Step[] = loop('mastica', [0, 1, 2, 3], 110);
const CHEER: readonly Step[] = loop('feliz', [0, 1, 2, 1], 100);
/** Comer agachándose a por la comida: cabras y panteras. */
const STOOP: Species3d['reactions'] = {
  come: [['agacha0', 110], ['agacha1', 260], ['agacha0', 90], ...times(2, CHEW), ...loop('relame', [0, 1, 2, 1], 100), ...CHEER],
  especial: [['agacha0', 90], ['agacha1', 200], ['agacha0', 80], ...CHEW, ...times(3, CHEER), ...loop('relame', [0, 1, 2, 1], 100)],
  rechaza: times(3, loop('asco', [0, 1, 2, 1], 85)),
};
const cabra: Species3d = {
  rest: 'pie',
  gestures: {
    guina: [['guino0', 80], ['guino1', 650], ['guino0', 80]],
    rasca: [['rasca0', 160], ...times(5, loop('rasca', [1, 2, 3, 2], 55)), ['rasca0', 160]],
    estornuda: [['estornuda0', 220], ['estornuda1', 480], ['estornuda2', 300], ['estornuda3', 500]],
    bosteza: [['bosteza0', 220], ['bosteza1', 1000], ['bosteza0', 160], ['bosteza2', 600]],
    brinca: times(2, [['brinco0', 130], ['brinco1', 170], ['brinco2', 190], ['brinco3', 160]]),
    topetazo: [['topetazo0', 260], ['topetazo1', 170], ['topetazo2', 420], ['topetazo3', 420], ['topetazo0', 160]],
    rumia: times(5, loop('rumia', [0, 1], 260)),
    labio: [['labio0', 260], ['labio1', 1300], ['labio0', 200]],
    bala: [['bala0', 140], ...times(2, [['bala1', 420], ['bala0', 110]])],
  },
  own: {
    // Un calcetín le sale de la boca, poco a poco; y se lo vuelve a tragar.
    'cabra-gordi': [['propio0', 500], ['propio1', 380], ['propio2', 380], ['propio3', 1500], ['propio2', 160], ['propio1', 160], ['propio0', 450]],
    // Siesta al sol, con su burbuja.
    cabra: [['propio0', 300], ['propio1', 600], ...times(4, loop('propio', [2, 3], 650)), ['propio1', 400], ['propio0', 260]],
    'cabra-galleta': times(2, [['propio0', 260], ['propio1', 130], ['propio2', 380], ['propio1', 110], ['propio3', 200]]),
    'cabra-tolon': times(4, loop('propio', [0, 1, 2, 3], 105)),
    'cabra-chispa': times(5, loop('propio', [0, 1, 2, 3], 105)),
  },
  lift: { 'cabra-galleta': { propio1: 0.3, propio2: 0.8 } },
  // En una repisa, nada de topetazos ni brincos: se saldrían.
  perches: { gestures: ['guina', 'rasca', 'bosteza', 'rumia', 'labio'], leap: range('brinco', 4) },
  reactions: STOOP,
  sheets: {
    paseo: [
      ...range('quieto', 4), ...range('parpadeo', 2), ...range('guino', 2), ...range('rasca', 4), ...range('estornuda', 4), ...range('bosteza', 3),
      ...WALK_VIEWS.flatMap((v) => [...range(`anda-${v}`, 8), `pie-${v}0`]),
      ...range('brinco', 4), ...range('topetazo', 4), ...range('rumia', 2), ...range('labio', 2), ...range('bala', 2), ...range('propio', 4),
    ],
    comida: [
      ...range('quieto', 4), ...range('parpadeo', 2), ...range('guino', 2), ...range('rasca', 4),
      ...['izq', 'cen', 'der'].flatMap((v) => [`mira-${v}`, `abre-${v}`]),
      ...range('agacha', 2), ...range('mastica', 4), ...range('relame', 3), ...range('asco', 3), ...range('feliz', 3),
    ],
    cuidado: CARE_FRAMES,
  },
};

/** Panteras: de dónde sale cada gesto está en `art-work/pantera-3d/COMPORTAMIENTO.md` (repo privado). */
const LAP: readonly Step[] = [['bebe1', 210], ['bebe2', 190]];
const pantera: Species3d = {
  rest: 'pie',
  gestures: {
    guina: [['guino0', 80], ['guino1', 650], ['guino0', 80]],
    rasca: [['rasca0', 160], ...times(5, loop('rasca', [1, 2, 3, 2], 55)), ['rasca0', 160]],
    estornuda: [['estornuda0', 220], ['estornuda1', 480], ['estornuda2', 300], ['estornuda3', 500]],
    bosteza: [['bosteza0', 220], ['bosteza1', 1100], ['bosteza0', 160], ['bosteza2', 600]],
    agazapa: [['agazapa0', 700], ...times(5, loop('agazapa', [1, 2], 120)), ['agazapa0', 260], ['agazapa3', 340], ['agazapa0', 220]],
    estira: [['estira0', 260], ['estira1', 1300], ['estira2', 700], ['estira0', 260]],
    // Se lame la zarpa y se la pasa por la oreja.
    lava: [...times(2, [...times(3, loop('lava', [0, 1], 140)), ...times(2, loop('lava', [2, 3], 190))]), ['lava0', 160]],
  },
  own: {
    // Noche sale disparada: corre tanto que solo se ve la nubecita.
    pantera: [['propio0', 700], ...times(8, loop('propio', [1, 2], 85)), ['propio3', 1100]],
    // Sombra juega al escondite: se tapa los ojos, espía un poco y ¡cucú!
    'pantera-sombra': [['propio0', 160], ['propio1', 1000], ['propio2', 500], ['propio1', 600], ['propio2', 600], ['propio0', 120], ['propio3', 1200]],
  },
  drinks: { steps: [['bebe0', 350], ...times(7, LAP), ['bebe0', 450], ...times(5, LAP), ['bebe3', 1100]], every: 40_000, reach: 4, snout: 13, room: 17 },
  reactions: STOOP,
  sheets: {
    paseo: [
      ...range('quieto', 4), ...range('parpadeo', 2), ...range('guino', 2), ...range('lava', 4), ...range('rasca', 4), ...range('estornuda', 4), ...range('bosteza', 3),
      ...WALK_VIEWS.flatMap((v) => [...range(`anda-${v}`, 8), `pie-${v}0`]),
      ...range('agazapa', 4), ...range('estira', 3), ...range('bebe', 4), ...range('propio', 4),
    ],
    comida: [
      ...range('quieto', 4), ...range('parpadeo', 2), ...range('guino', 2), ...range('lava', 4),
      ...['izq', 'cen', 'der'].flatMap((v) => [`mira-${v}`, `abre-${v}`]),
      ...range('agacha', 2), ...range('mastica', 4), ...range('relame', 3), ...range('asco', 3), ...range('feliz', 3),
    ],
    cuidado: CARE_FRAMES,
  },
};

/** Pandas: de dónde sale cada gesto está en `art-work/panda-3d/COMPORTAMIENTO.md` (repo privado). */
const MUNCH: readonly Step[] = loop('mastica', [0, 1, 2, 3], 130);
const panda: Species3d = {
  rest: 'sienta',
  gestures: {
    guina: [['guino0', 80], ['guino1', 750], ['guino0', 80]],
    estornuda: [['estornuda0', 220], ['estornuda1', 520], ['estornuda2', 320], ['estornuda3', 800]],
    bosteza: [['bosteza0', 240], ['bosteza1', 1200], ['bosteza0', 160], ['bosteza2', 700]],
    // La espalda, contra una caña gorda: arriba y abajo.
    espalda: [['espalda1', 260], ...times(6, loop('espalda', [0, 1, 2, 3], 120)), ['espalda1', 400]],
    // Panza arriba, cogiéndose los pies.
    rueda: [['rueda1', 260], ...times(4, loop('rueda', [0, 1, 2, 3], 200)), ['rueda1', 300]],
  },
  own: {
    // Mochi come una caña de bambú, le puede el sueño y se queda frito a medias.
    panda: [['propio0', 350], ...times(5, loop('propio', [1, 2], 170)), ['propio0', 300], ...times(3, loop('propio', [2, 1], 260)), ['propio3', 800], ...times(4, loop('propio', [4, 5], 650)), ['propio3', 350]],
    // Pompón da dos volteretas y acaba sentado y mareado.
    'panda-pompon': [['propio0', 500], ...times(2, loop('propio', [1, 2, 3], 120)), ...times(6, loop('propio', [4, 5], 210))],
    // Jose quiere hacer lo mismo: patalea, no llega, se cae de culete… y le da la risa.
    'panda-jose': [['propio0', 450], ...times(4, loop('propio', [1, 0], 130)), ['propio2', 200], ['propio3', 220], ['propio4', 900], ['propio5', 1100]],
  },
  perches: { gestures: ['guina', 'bosteza', 'estornuda'] },
  drinks: { steps: [['bebe0', 400], ...times(6, loop('bebe', [1, 2], 230)), ['bebe0', 450], ...times(4, loop('bebe', [1, 2], 230)), ['bebe3', 1100]], every: 40_000, reach: 5, snout: 15, room: 21 },
  reactions: {
    come: [['coge0', 160], ['coge1', 240], ...times(3, MUNCH), ...loop('relame', [0, 1, 2, 1], 110), ...CHEER],
    especial: [['coge0', 130], ['coge1', 200], ...times(2, MUNCH), ...times(3, CHEER), ...loop('relame', [0, 1, 2, 1], 110)],
    rechaza: STOOP.rechaza,
  },
  sheets: {
    paseo: [
      ...range('quieto', 4), ...range('parpadeo', 2), ...range('guino', 2), ...range('estornuda', 4), ...range('bosteza', 3),
      ...WALK_VIEWS.flatMap((v) => [...range(`anda-${v}`, 8), `pie-${v}0`]),
      ...range('espalda', 4), ...range('rueda', 4), ...range('bebe', 4), ...range('propio', 6),
    ],
    comida: [
      ...range('quieto', 4), ...range('parpadeo', 2), ...range('guino', 2), ...range('bosteza', 3),
      ...['izq', 'cen', 'der'].flatMap((v) => [`mira-${v}`, `abre-${v}`]),
      ...range('coge', 2), ...range('mastica', 4), ...range('relame', 3), ...range('asco', 3), ...range('feliz', 3),
    ],
    cuidado: CARE_FRAMES,
  },
};

/** Patos: de dónde sale cada gesto está en `art-work/pato-3d/COMPORTAMIENTO.md` (repo privado). */
const NIBBLE: readonly Step[] = loop('mastica', [0, 1, 2, 3], 90);
const GULP: readonly Step[] = [['traga0', 220], ['traga1', 420], ['traga2', 380]];
const patoOwn: Species3d['own'] = {
  // Cuac grazna a voces, cada vez menos, hasta quedarse sin aire.
  pato: [['propio0', 600], ...times(3, [['propio1', 260], ['propio2', 110]]), ...times(3, [['propio1', 150], ['propio2', 160]]), ...times(3, loop('propio', [3, 4], 260))],
  // Charco salta y cae salpicando.
  'pato-charco': times(2, [['propio0', 300], ['propio1', 340], ['propio2', 240], ['propio3', 420], ['propio4', 500]]),
  // Pluma se atusa y mira de reojo, a un lado y a otro.
  'pato-pluma': [...times(3, loop('propio', [0, 1], 170)), ['propio2', 900], ...times(2, loop('propio', [0, 1], 170)), ['propio3', 900], ['propio4', 1000]],
  // Remo pedalea a toda prisa y saca pecho.
  'pato-remo': [...times(8, loop('propio', [0, 1, 2, 3], 60)), ['propio4', 1300]],
  // Pío da saltitos aleteando y no despega.
  'pato-pio': [['propio0', 350], ...times(4, loop('propio', [1, 2, 3, 2], 90)), ['propio0', 200], ...times(3, loop('propio', [1, 2, 3, 2], 90)), ['propio4', 1300]],
};
/** Lo mismo, flotando. */
const patoWet: Species3d['own'] = Object.fromEntries(Object.entries(patoOwn).map(([look, steps]) => [look, steps.map(([name, ms]): Step => [name.replace('propio', 'propioagua'), ms])]));
const pato: Species3d = {
  rest: 'pie',
  gestures: {
    guina: [['guino0', 80], ['guino1', 700], ['guino0', 80]],
    estornuda: [['estornuda0', 220], ['estornuda1', 480], ['estornuda2', 320], ['estornuda3', 600]],
    bosteza: [['bosteza0', 220], ['bosteza1', 1000], ['bosteza0', 160], ['bosteza2', 600]],
    sacude: times(5, loop('sacude', [0, 1, 2, 3], 65)),
    plumas: times(4, loop('plumas', [0, 1, 2, 3], 170)),
  },
  own: patoOwn,
  swims: {
    share: 0.8,
    speed: { 'pato-remo': 2, 'pato-pio': 1.4 },
    walk: { 'pato-pio': 1.4 },
    follows: { 'pato-pio': 'pato' },
    gestures: {
      // La cabeza al agua, el culete arriba y las patitas al aire.
      buzo: [['buzo0', 260], ...times(5, loop('buzo', [1, 2], 170)), ...times(3, loop('buzo', [3, 4], 170)), ['buzo0', 160], ['buzo5', 800]],
      bebe: times(2, [['bebe0', 260], ['bebe1', 380], ['bebe2', 420], ['bebe3', 420]]),
      sacude: times(5, loop('flotasacude', [0, 1, 2, 3], 65)),
    },
    own: patoWet,
  },
  reactions: {
    come: [['agacha0', 110], ['agacha1', 240], ['agacha0', 80], ...times(2, NIBBLE), ...GULP, ...CHEER],
    especial: [['agacha0', 90], ['agacha1', 200], ['agacha0', 70], ...NIBBLE, ['traga1', 350], ...times(3, CHEER)],
    rechaza: STOOP.rechaza,
  },
  sheets: {
    paseo: [
      ...range('quieto', 4), ...range('parpadeo', 2), ...range('guino', 2), ...range('estornuda', 4), ...range('bosteza', 3), ...range('sacude', 4), ...range('plumas', 4),
      ...WALK_VIEWS.flatMap((v) => [...range(`anda-${v}`, 8), `pie-${v}0`, ...range(`nada-${v}`, 4)]),
      ...range('flota', 4), ...range('flotaparpadeo', 2), ...range('flotasacude', 4), ...range('buzo', 6), ...range('bebe', 4), ...range('propio', 5), ...range('propioagua', 5),
    ],
    comida: [
      ...range('quieto', 4), ...range('parpadeo', 2), ...range('guino', 2), ...range('sacude', 4),
      ...['izq', 'cen', 'der'].flatMap((v) => [`mira-${v}`, `abre-${v}`]),
      ...range('agacha', 2), ...range('mastica', 4), ...range('traga', 3), ...range('asco', 3), ...range('feliz', 3),
    ],
    cuidado: CARE_FRAMES,
  },
};

/** Ovejas: de dónde sale cada gesto está en `art-work/oveja-3d/COMPORTAMIENTO.md` (repo privado). */
const GRAZE: readonly Step[] = [['pasta0', 260], ...times(5, loop('pasta', [1, 2], 170))];
const oveja: Species3d = {
  rest: 'pie',
  gestures: {
    guina: [['guino0', 80], ['guino1', 650], ['guino0', 80]],
    estornuda: [['estornuda0', 220], ['estornuda1', 480], ['estornuda2', 320], ['estornuda3', 600]],
    bosteza: [['bosteza0', 220], ['bosteza1', 1000], ['bosteza0', 160], ['bosteza2', 600]],
    // Pasta, levanta la cabeza para ver dónde están las demás y sigue.
    pasta: [...GRAZE, ['pasta3', 1100], ...GRAZE, ['pasta0', 200]],
    rumia: times(5, loop('rumia', [0, 1], 260)),
    bala: [['bala0', 140], ...times(2, [['bala1', 460], ['bala0', 110]])],
    sacude: times(5, loop('sacude', [0, 1, 2, 3], 70)),
    estira: [['estira0', 260], ['estira1', 1300], ['estira0', 260]],
    brinca: times(2, [['brinca0', 160], ['brinca1', 140], ['brinca2', 230], ['brinca1', 90], ['brinca3', 220]]),
  },
  own: {
    // A Lana se le sube a la cabeza su amiga la gallina, y se echa con cuidado para no tirarla.
    oveja: [['propio0', 500], ['propio1', 900], ...times(3, loop('propio', [2, 3], 520)), ['propio4', 1300]],
    // Bolita rueda como una pelota de lana, en su sitio, y acaba sentada.
    'oveja-bolita': [['propio0', 450], ...times(4, loop('propio', [1, 2, 3], 95)), ['propio4', 1500]],
    // Trueno da un respingo, se tapa los ojos con las orejas, tiembla y se asoma.
    'oveja-trueno': [['propio0', 420], ...times(5, loop('propio', [1, 2], 90)), ['propio3', 900], ...times(3, loop('propio', [1, 2], 90)), ['propio3', 600], ['propio4', 1000]],
    // Algodón se infla como una nube y se frota contra el aire.
    'oveja-algodon': [['propio0', 350], ['propio1', 260], ['propio2', 700], ...times(3, loop('propio', [3, 4], 320)), ['propio2', 500], ['propio1', 200]],
    // Rizos sopla el caracol que le cae en el ojo; vuelve a caer, y otra vez.
    'oveja-rizos': [...times(2, [['propio0', 700], ['propio1', 180], ['propio2', 500], ['propio3', 200]]), ['propio4', 1300]],
  },
  cuddle: [...times(3, loop('gusto', [0, 1, 2, 1], 210)), ['gusto0', 400]],
  perches: { gestures: ['guina', 'bosteza', 'rumia'], leap: range('brinca', 4) },
  herd: 0.8,
  reactions: {
    ...STOOP,
    // La gallina es su amiga: se frota la cara con ella. No se la come.
    especial: [...times(3, loop('mimo', [0, 1, 2, 1], 190)), ...times(3, CHEER)],
  },
  sheets: {
    paseo: [
      ...range('quieto', 4), ...range('parpadeo', 2), ...range('guino', 2), ...range('estornuda', 4), ...range('bosteza', 3),
      ...WALK_VIEWS.flatMap((v) => [...range(`anda-${v}`, 8), `pie-${v}0`]),
      ...range('pasta', 4), ...range('rumia', 2), ...range('bala', 2), ...range('sacude', 4), ...range('estira', 2), ...range('brinca', 4), ...range('gusto', 3), ...range('propio', 5),
    ],
    comida: [
      ...range('quieto', 4), ...range('parpadeo', 2), ...range('guino', 2),
      ...['izq', 'cen', 'der'].flatMap((v) => [`mira-${v}`, `abre-${v}`]),
      ...range('agacha', 2), ...range('mastica', 4), ...range('relame', 3), ...range('asco', 3), ...range('mimo', 3), ...range('feliz', 3),
    ],
    cuidado: CARE_FRAMES,
  },
};

/** Cerdos: de dónde sale cada gesto está en `art-work/cerdo-3d/COMPORTAMIENTO.md` (repo privado). */
const muddy = (names: readonly string[]): string[] => names.map((name) => `barro-${name}`);
const WALK_FRAMES: readonly string[] = WALK_VIEWS.flatMap((v) => [...range(`anda-${v}`, 8), `pie-${v}0`]);
const cerdo: Species3d = {
  rest: 'pie',
  gestures: {
    guina: [['guino0', 80], ['guino1', 650], ['guino0', 80]],
    estornuda: [['estornuda0', 220], ['estornuda1', 480], ['estornuda2', 320], ['estornuda3', 600]],
    bosteza: [['bosteza0', 220], ['bosteza1', 1000], ['bosteza0', 160], ['bosteza2', 600]],
    // Empuja el suelo con el morro y salta un terrón.
    hoza: [['hoza0', 350], ...times(3, [['hoza1', 240], ['hoza2', 300], ['hoza3', 200]]), ['hoza0', 260]],
    // El culete, contra un poste.
    rasca: times(5, loop('rasca', [0, 1, 2, 3], 110)),
  },
  own: {
    // Rosita chapotea sentada, a palmadas.
    cerdo: [['propio0', 500], ...times(4, loop('propio', [1, 2], 170)), ['propio3', 420], ['propio4', 380], ['propio5', 1300]],
    // Morrito huele algo, el morro tira de él, hoza… y encuentra una zanahoria.
    'cerdo-morrito': [...times(3, loop('propio', [0, 1], 190)), ['propio2', 800], ...times(3, loop('propio', [3, 4], 200)), ['propio5', 1700]],
    // Trufa desfila como en una pasarela.
    'cerdo-trufa': [...times(3, loop('propio', [0, 1, 2, 3], 190)), ['propio4', 1000], ['propio5', 1300]],
    // Bellota corre sin moverse, frena, se cae de culo y le da la risa.
    'cerdo-bellota': [...times(7, loop('propio', [0, 1], 75)), ['propio2', 420], ['propio3', 700], ...times(4, loop('propio', [4, 5], 210))],
    // Churro ronca: la burbuja crece, estalla y se despierta del susto.
    'cerdo-churro': [['propio0', 700], ['propio1', 700], ...times(2, [['propio2', 550], ['propio3', 750], ['propio2', 350], ['propio1', 500]]), ['propio2', 500], ['propio3', 900], ['propio4', 600], ['propio5', 1300]],
  },
  wallows: { steps: [['revuelca0', 500], ['revuelca1', 450], ['revuelca2', 220], ...times(5, loop('revuelca', [3, 4], 210)), ['revuelca2', 220], ['revuelca5', 1200]], every: 90_000, eager: { 'cerdo-bellota': 2 }, room: 20 },
  soiled: { sacude: times(5, loop('barro-sacude', [0, 1, 2, 3], 70)) },
  reactions: STOOP,
  sheets: {
    paseo: [
      ...range('quieto', 4), ...range('parpadeo', 2), ...range('guino', 2), ...range('estornuda', 4), ...range('bosteza', 3), ...WALK_FRAMES,
      ...range('hoza', 4), ...range('rasca', 4), ...range('revuelca', 6), ...range('propio', 6),
    ],
    barro: muddy([...range('quieto', 4), ...range('parpadeo', 2), ...WALK_FRAMES, ...range('sacude', 4)]),
    comida: [
      ...range('quieto', 4), ...range('parpadeo', 2), ...range('guino', 2),
      ...['izq', 'cen', 'der'].flatMap((v) => [`mira-${v}`, `abre-${v}`]),
      ...range('agacha', 2), ...range('mastica', 4), ...range('relame', 3), ...range('asco', 3), ...range('feliz', 3),
    ],
    cuidado: [...CARE_FRAMES, ...BATH_FRAMES],
  },
};

/** Caballos: de dónde sale cada gesto está en `art-work/caballo-3d/COMPORTAMIENTO.md` (repo privado). Montados van con el dibujo de siempre (`Mount`). */
const SWAT: readonly Step[] = [['mosca0', 480], ...times(3, loop('mosca', [1, 2], 130))];
const caballo: Species3d = {
  rest: 'pie',
  gestures: {
    guina: [['guino0', 80], ['guino1', 650], ['guino0', 80]],
    estornuda: [['estornuda0', 220], ['estornuda1', 480], ['estornuda2', 320], ['estornuda3', 600]],
    bosteza: [['bosteza0', 220], ['bosteza1', 1000], ['bosteza0', 160], ['bosteza2', 600]],
    // Coletazos a la mosca, que vuelve… y se le posa en el hocico.
    mosca: [...times(2, SWAT), ['mosca3', 1500]],
    // Escarba con la mano y te mira: «¿y mi manzana?».
    escarba: [...times(3, [['escarba0', 200], ['escarba1', 130], ['escarba2', 260]]), ['escarba3', 1300]],
    labio: [['labio0', 280], ['labio1', 1400], ['labio0', 200]],
    // Se duerme de pie, da una cabezada y se despierta.
    cabezada: [['cabezada0', 900], ['cabezada1', 1300], ['cabezada0', 350], ['cabezada1', 1100], ['cabezada2', 800]],
    relincha: [['relincha0', 200], ...times(4, loop('relincha', [1, 2], 170)), ['relincha0', 180]],
    resopla: times(2, [['resopla0', 260], ['resopla1', 460]]),
  },
  own: {
    // Canela se tumba, se revuelca panza arriba y se levanta despeinado.
    caballo: [['propio0', 320], ['propio1', 700], ['propio2', 260], ...times(5, loop('propio', [3, 4], 230)), ['propio2', 260], ['propio1', 500], ['propio0', 280], ['propio5', 1500]],
    // A Lucero le brilla la estrella y bizquea para vérsela.
    'caballo-lucero': [['propio0', 700], ['propio1', 260], ['propio0', 160], ['propio1', 320], ['propio2', 900], ['propio3', 900], ['propio4', 700], ['propio5', 1000]],
    // Tizón cierra los ojos y casi desaparece; los abre de golpe, enormes.
    'caballo-tizon': [['propio0', 420], ['propio1', 700], ['propio2', 1300], ['propio3', 900], ['propio4', 110], ['propio3', 500], ['propio4', 110], ['propio5', 1300]],
    // Mancha taconea y se mira los calcetines.
    'caballo-mancha': [...times(3, loop('propio', [0, 1, 2, 3], 150)), ['propio4', 1300], ...loop('propio', [0, 1, 2, 3], 130), ['propio5', 1300]],
  },
  // Cuando los rascan, estiran el labio de gusto.
  cuddle: [['labio0', 240], ...times(2, [['labio1', 700], ['labio0', 180]])],
  reactions: {
    ...STOOP,
    // La manzana, con los labios: es la única que sale dibujada en su boca.
    especial: [['agacha0', 100], ['agacha2', 420], ['agacha0', 90], ...times(2, CHEW), ...times(3, CHEER), ...loop('relame', [0, 1, 2, 1], 100)],
  },
  sheets: {
    paseo: [
      ...range('quieto', 4), ...range('parpadeo', 2), ...range('guino', 2), ...range('estornuda', 4), ...range('bosteza', 3), ...WALK_FRAMES,
      ...range('mosca', 4), ...range('escarba', 4), ...range('labio', 2), ...range('cabezada', 3), ...range('relincha', 3), ...range('resopla', 2), ...range('propio', 6),
    ],
    comida: [
      ...range('quieto', 4), ...range('parpadeo', 2), ...range('guino', 2),
      ...['izq', 'cen', 'der'].flatMap((v) => [`mira-${v}`, `abre-${v}`]),
      ...range('agacha', 3), ...range('mastica', 4), ...range('relame', 3), ...range('asco', 3), ...range('feliz', 3),
    ],
    cuidado: CARE_FRAMES,
  },
};

/** Gallinas y gallo: de dónde sale cada gesto está en `art-work/gallina-3d/COMPORTAMIENTO.md` (repo privado). Son dos especies con los mismos gestos. */
const PECK: readonly Step[] = [['pica1', 110], ['pica0', 90]];
const FOWL_PEN: readonly string[] = [
  ...range('quieto', 4), ...range('parpadeo', 2), ...range('guino', 2), ...range('estornuda', 4), ...range('bosteza', 3), ...WALK_FRAMES,
  ...range('pica', 3), ...range('escarba', 4), ...range('peina', 3), ...range('polvo', 4), ...range('propio', 6),
];
const gallina: Species3d = {
  rest: 'pie',
  gestures: {
    guina: [['guino0', 80], ['guino1', 700], ['guino0', 80]],
    estornuda: [['estornuda0', 220], ['estornuda1', 480], ['estornuda2', 320], ['estornuda3', 600]],
    bosteza: [['bosteza0', 220], ['bosteza1', 1000], ['bosteza0', 160], ['bosteza2', 600]],
    // Tac, tac, tac, y se queda mirando.
    pica: times(2, [['pica0', 260], ...times(3, PECK), ['pica2', 750]]),
    // Dos patadas hacia atrás y mira qué ha salido.
    escarba: times(2, [['escarba0', 170], ['escarba1', 190], ['escarba0', 130], ['escarba2', 190], ['escarba0', 130], ['escarba3', 900]]),
    peina: [...times(4, loop('peina', [0, 1], 180)), ['peina2', 900]],
    // El baño de tierra: se echa, se revuelve y se sacude.
    polvo: [['polvo0', 500], ...times(7, loop('polvo', [1, 2], 120)), ['polvo0', 350], ['polvo3', 700]],
  },
  own: {
    // Pepa aprieta, ¡pop!, un huevo: lo mira y lo cuenta a gritos.
    gallina: [...times(5, loop('propio', [0, 1], 150)), ['propio2', 380], ['propio3', 900], ...times(4, loop('propio', [4, 5], 210)), ['propio3', 600]],
    // Clo rebusca con el culete arriba y encuentra un grano.
    'gallina-clo': [...times(5, loop('propio', [0, 1], 160)), ['propio2', 650], ['propio3', 700], ...times(3, loop('propio', [4, 5], 230)), ['propio3', 500]],
    // Miga ve una miga de pan, tiembla de emoción y da vueltas como una peonza.
    'gallina-miga': [['propio0', 700], ...times(5, loop('propio', [1, 0], 90)), ...times(5, loop('propio', [2, 3, 4], 90)), ['propio5', 1400]],
  },
  // Cuando las acarician, se ahuecan de gusto.
  cuddle: [['peina2', 800], ['guino1', 500], ['peina2', 700]],
  reactions: {
    come: [['agacha0', 100], ...times(3, [['agacha1', 130], ['agacha0', 80]]), ...times(2, NIBBLE), ...GULP, ...CHEER],
    especial: [['agacha0', 80], ...times(4, [['agacha1', 90], ['agacha0', 60]]), ...NIBBLE, ['traga1', 350], ...times(3, CHEER)],
    rechaza: STOOP.rechaza,
  },
  sheets: {
    paseo: FOWL_PEN,
    comida: [
      ...range('quieto', 4), ...range('parpadeo', 2), ...range('guino', 2),
      ...['izq', 'cen', 'der'].flatMap((v) => [`mira-${v}`, `abre-${v}`]),
      ...range('agacha', 2), ...range('mastica', 4), ...range('traga', 3), ...range('asco', 3), ...range('feliz', 3),
    ],
    cuidado: CARE_FRAMES,
  },
};
const gallo: Species3d = {
  ...gallina,
  gestures: {
    ...gallina.gestures,
    // Presume dando medio giro, con un ala arrastrando.
    presume: [...times(2, loop('presume', [0, 1, 2, 3, 2, 1], 190)), ['presume0', 500]],
  },
  own: {
    // Kiko coge aire, se pone de puntillas y canta tan fuerte que se cae de culo. Solo es un gesto: ni suena ni mira la hora.
    gallo: [['propio0', 750], ['propio1', 260], ...times(3, loop('propio', [2, 3], 150)), ['propio3', 900], ['propio4', 700], ['propio5', 1300]],
  },
  sheets: { ...gallina.sheets, paseo: [...FOWL_PEN, ...range('presume', 4)] },
};

/** Pingüinos: de dónde sale cada gesto está en `art-work/pinguino-3d/COMPORTAMIENTO.md` (repo privado). */
const pinguino: Species3d = {
  rest: 'pie',
  gestures: {
    guina: [['guino0', 80], ['guino1', 700], ['guino0', 80]],
    estornuda: [['estornuda0', 220], ['estornuda1', 480], ['estornuda2', 320], ['estornuda3', 600]],
    bosteza: [['bosteza0', 220], ['bosteza1', 1000], ['bosteza0', 160], ['bosteza2', 600]],
    // Saltitos con los pies juntos, con cara de esfuerzo.
    salta: times(3, [['salta0', 260], ['salta1', 230], ['salta2', 330]]),
    sacude: times(5, loop('sacude', [0, 1, 2, 3], 65)),
    atusa: [...times(4, loop('atusa', [0, 1], 180)), ['atusa2', 900]],
  },
  own: {
    // Pingu mira el reloj que no tiene, ¡qué tarde!, corre… y se da de bruces.
    pinguino: [['propio0', 900], ['propio1', 650], ...times(7, loop('propio', [2, 3], 85)), ['propio4', 900], ['propio5', 1400]],
    // Copito encuentra una piedrecita, la limpia y te la ofrece.
    'pinguino-copito': [['propio0', 700], ['propio1', 600], ...times(4, loop('propio', [2, 3], 170)), ['propio4', 1100], ['propio5', 1500]],
    // Frac se estira, se alisa la pechera y hace una reverencia.
    'pinguino-frac': [['propio0', 700], ...times(3, loop('propio', [1, 2], 220)), ['propio3', 220], ['propio4', 1100], ['propio3', 220], ['propio5', 1200]],
    // Tobogán coge carrerilla, se tira de barriga y gira como una peonza.
    'pinguino-tobogan': [['propio0', 300], ['propio1', 280], ...times(6, loop('propio', [2, 3, 4], 90)), ['propio2', 300], ['propio5', 1500]],
    // Hielo tirita y estornuda un copo de nieve.
    'pinguino-hielo': [...times(8, loop('propio', [0, 1], 80)), ['propio2', 550], ['propio3', 420], ['propio4', 1000], ['propio5', 1400]],
  },
  swims: {
    // La charca es pequeña: de dos en dos, por turnos.
    share: 0.3,
    atMost: 2,
    speed: { pinguino: 2 },
    walk: {},
    follows: {},
    gestures: {
      // Se zambulle, solo se ven burbujas… y sale como un cohete.
      zambulle: times(2, [['zambulle0', 350], ['zambulle1', 300], ['zambulle2', 900], ['zambulle3', 800]]),
      chapotea: times(6, loop('chapotea', [0, 1], 160)),
    },
    own: {},
  },
  slides: { usual: 1 / 6, share: { 'pinguino-tobogan': 0.5 }, far: 60, speed: 2.2 },
  reactions: {
    // El pescado, entero y de cabeza: se ve bajar el bulto.
    come: [...loop('mastica', [0, 1, 0, 1, 2, 3], 150), ['traga0', 260], ['traga1', 340], ['traga2', 500], ...CHEER],
    // La piedra no se come: la coge, la mira y la deja a sus pies.
    especial: [['regalo0', 380], ['regalo1', 900], ['regalo2', 420], ['regalo3', 700], ...times(2, CHEER), ['regalo3', 500]],
    rechaza: STOOP.rechaza,
  },
  sheets: {
    paseo: [
      ...range('quieto', 4), ...range('parpadeo', 2), ...range('guino', 2), ...range('estornuda', 4), ...range('bosteza', 3), ...WALK_FRAMES,
      ...WALK_VIEWS.flatMap((v) => [...range(`nada-${v}`, 4), ...range(`desliza-${v}`, 2)]),
      ...range('flota', 4), ...range('flotaparpadeo', 2), ...range('zambulle', 4), ...range('chapotea', 2),
      ...range('salta', 3), ...range('sacude', 4), ...range('atusa', 3), ...range('propio', 6),
    ],
    comida: [
      ...range('quieto', 4), ...range('parpadeo', 2), ...range('guino', 2),
      ...['izq', 'cen', 'der'].flatMap((v) => [`mira-${v}`, `abre-${v}`]),
      ...range('mastica', 4), ...range('traga', 3), ...range('regalo', 4), ...range('asco', 3), ...range('feliz', 3),
    ],
    cuidado: CARE_FRAMES,
  },
};

/** Jirafas: de dónde sale cada gesto está en `art-work/jirafa-3d/COMPORTAMIENTO.md` (repo privado). */
const GIRAFFE_SIP: readonly Step[] = loop('bebe', [2, 3], 230);
const jirafa: Species3d = {
  rest: 'pie',
  gestures: {
    guina: [['guino0', 80], ['guino1', 700], ['guino0', 80]],
    estornuda: [['estornuda0', 300], ['estornuda1', 620], ['estornuda2', 360], ['estornuda3', 700]],
    bosteza: [['bosteza0', 240], ['bosteza1', 1100], ['bosteza0', 160], ['bosteza2', 600]],
    // Se limpia la nariz, un ojo y casi la oreja con la lengua.
    lengua: [['lengua0', 420], ...times(2, loop('lengua', [1, 2], 420)), ['lengua3', 900], ['lengua0', 260]],
    // El cuello se le va doblando de sueño… y vuelve de golpe.
    cabezada: [['cabezada0', 900], ['cabezada1', 1300], ['cabezada0', 350], ['cabezada1', 1100], ['cabezada2', 900]],
    // Estira el cuello todavía más y mira a un lado y a otro.
    vigila: [['vigila0', 500], ['vigila1', 900], ['vigila0', 200], ['vigila2', 900], ['vigila0', 400]],
  },
  own: {
    // Lola hace de periscopio, ve la comida y avisa dando saltitos.
    jirafa: [['propio0', 450], ['propio1', 800], ['propio2', 800], ['propio3', 900], ...times(4, loop('propio', [5, 4], 170)), ['propio5', 700]],
    // Pecas se pasa la lengua azul por toda la cara… y se le queda fuera.
    'jirafa-pecas': [['propio0', 600], ['propio1', 420], ['propio2', 420], ['propio3', 420], ['propio4', 700], ['propio2', 320], ['propio5', 1700]],
  },
  // Las patas de delante resbalan hacia fuera en dos tiempos, ¡uy!, y por fin bebe. Va la mitad que los demás.
  drinks: { steps: [['bebe0', 500], ['bebe1', 800], ...times(6, GIRAFFE_SIP), ['bebe1', 450], ...times(4, GIRAFFE_SIP), ['bebe1', 260], ['bebe0', 260], ['bebe4', 1100]], every: 80_000, reach: 20, snout: 37, room: 37 },
  // Mira la rama, saca la lengua, agarra y masca con el cuello en alto. Los dibujos, en la spec de recintos: hasta que no estén en su hoja, no lo hace.
  browses: { steps: [['alto0', 700], ...times(3, [['alto1', 420], ...times(3, loop('alto', [2, 3], 230))]), ['alto0', 500]], frames: range('alto', 4), every: 45_000, reach: 22 },
  reactions: {
    ...STOOP,
    // El plátano es el único que sale dibujado en su boca.
    especial: [['agacha0', 100], ['agacha2', 420], ['agacha0', 90], ...times(2, CHEW), ...times(3, CHEER), ...loop('relame', [0, 1, 2, 1], 130)],
  },
  sheets: {
    paseo: [
      ...range('quieto', 4), ...range('parpadeo', 2), ...range('guino', 2), ...range('estornuda', 4), ...range('bosteza', 3), ...WALK_FRAMES,
      ...range('lengua', 4), ...range('cabezada', 3), ...range('vigila', 3), ...range('bebe', 5), ...range('propio', 6),
    ],
    comida: [
      ...range('quieto', 4), ...range('parpadeo', 2), ...range('guino', 2),
      ...['izq', 'cen', 'der'].flatMap((v) => [`mira-${v}`, `abre-${v}`]),
      ...range('agacha', 3), ...range('mastica', 4), ...range('relame', 3), ...range('asco', 3), ...range('feliz', 3),
    ],
    cuidado: CARE_FRAMES,
  },
};

/** Cebras: de dónde sale cada gesto está en `art-work/cebra-3d/COMPORTAMIENTO.md` (repo privado). */
const ZEBRA_SIP: readonly Step[] = [['bebe1', 230], ['bebe2', 210]];
const cebra: Species3d = {
  rest: 'pie',
  gestures: {
    guina: [['guino0', 80], ['guino1', 650], ['guino0', 80]],
    estornuda: [['estornuda0', 220], ['estornuda1', 480], ['estornuda2', 320], ['estornuda3', 600]],
    bosteza: [['bosteza0', 220], ['bosteza1', 1000], ['bosteza0', 160], ['bosteza2', 600]],
    // Se revuelca en el polvo y se levanta en una nubecita.
    polvo: [['polvo0', 600], ...times(5, loop('polvo', [1, 2], 230)), ['polvo0', 420], ['polvo3', 1200]],
    // Se rasca el lomo con los dientes: ¡qué gusto!
    rasca: [['rasca0', 380], ...times(5, loop('rasca', [1, 2], 130)), ['rasca1', 400], ['rasca0', 200], ['rasca3', 1100]],
    // Una mosca se acerca, se marea con tantas rayas y se va haciendo eses.
    mosca: [['mosca0', 600], ...times(4, loop('mosca', [1, 2], 220)), ['mosca3', 1500]],
    // Ni relincha ni ladra: «¡cua-já, cua-já!».
    ladra: [['ladra0', 260], ...times(4, [['ladra1', 230], ['ladra0', 130]])],
    cabezada: [['cabezada0', 900], ['cabezada1', 1300], ['cabezada0', 350], ['cabezada1', 1100], ['cabezada2', 800]],
  },
  own: {
    // Raya se mira el costado, cuenta las rayas con la cabeza, se lía y se marea.
    cebra: [['propio0', 700], ...times(4, loop('propio', [1, 2], 260)), ['propio0', 500], ...times(5, loop('propio', [3, 4], 230)), ['propio5', 1200]],
    // Zigzag va de lado, se cruza de patas… y acaba sentada, tan digna.
    'cebra-zigzag': [...times(3, loop('propio', [0, 1], 320)), ['propio2', 700], ['propio3', 900], ['propio4', 1400], ['propio5', 1200]],
  },
  drinks: { steps: [['bebe0', 400], ...times(7, ZEBRA_SIP), ['bebe0', 450], ...times(5, ZEBRA_SIP), ['bebe0', 220], ['bebe3', 1100]], every: 40_000, reach: 6, snout: 20, room: 22 },
  reactions: {
    ...STOOP,
    // La manzana es la única que sale dibujada en su boca.
    especial: [['agacha0', 100], ['agacha2', 420], ['agacha0', 90], ...times(2, CHEW), ...times(3, CHEER), ...loop('relame', [0, 1, 2, 1], 100)],
  },
  sheets: {
    paseo: [
      ...range('quieto', 4), ...range('parpadeo', 2), ...range('guino', 2), ...range('estornuda', 4), ...range('bosteza', 3), ...WALK_FRAMES,
      ...range('polvo', 4), ...range('rasca', 4), ...range('mosca', 4), ...range('ladra', 2), ...range('cabezada', 3), ...range('bebe', 4), ...range('propio', 6),
    ],
    comida: [
      ...range('quieto', 4), ...range('parpadeo', 2), ...range('guino', 2),
      ...['izq', 'cen', 'der'].flatMap((v) => [`mira-${v}`, `abre-${v}`]),
      ...range('agacha', 3), ...range('mastica', 4), ...range('relame', 3), ...range('asco', 3), ...range('feliz', 3),
    ],
    cuidado: CARE_FRAMES,
  },
};

/** Gacelas: de dónde sale cada gesto está en `art-work/gacela-3d/COMPORTAMIENTO.md` (repo privado). */
const GAZELLE_SIP: readonly Step[] = [['bebe1', 180], ['bebe2', 170]];
/** Salto no anda: bota con las cuatro patas a la vez. Entre lo dibujado y esto, menos de 8 px: con más parecería que vuela. */
const HOPS = [0, 0.12, 0.25, 0.3, 0.3, 0.22, 0.08, 0];
const gacela: Species3d = {
  rest: 'pie',
  gestures: {
    guina: [['guino0', 80], ['guino1', 650], ['guino0', 80]],
    estornuda: [['estornuda0', 220], ['estornuda1', 480], ['estornuda2', 320], ['estornuda3', 600]],
    bosteza: [['bosteza0', 220], ['bosteza1', 1000], ['bosteza0', 160], ['bosteza2', 600]],
    // ¡Boing, boing!, con las cuatro patas tiesas a la vez.
    bota: times(3, [['bota0', 190], ['bota1', 110], ['bota2', 260], ['bota1', 90], ['bota3', 170]]),
    // De piedra, con las orejas tiesas: ¿qué ha sido eso? Nada.
    alerta: [['alerta0', 1100], ['alerta1', 1000], ['alerta0', 700]],
    pasta: [['pasta0', 260], ...times(6, loop('pasta', [1, 2], 130)), ['pasta0', 220]],
    rasca: [['rasca0', 260], ...times(7, loop('rasca', [1, 2], 65)), ['rasca0', 160], ['rasca3', 900]],
  },
  own: {
    // Brisa corre en el sitio, tan deprisa que las patas son un borrón, y frena derrapando.
    gacela: [['propio0', 500], ...times(7, loop('propio', [1, 2, 3], 60)), ['propio4', 700], ['propio5', 1100]],
    // Salto bota altísimo, cae, se comprime como un muelle, rebota… y se marea.
    'gacela-salto': [...times(3, [['propio0', 260], ['propio1', 120], ['propio2', 420], ['propio1', 110], ['propio3', 200]]), ...times(4, loop('propio', [4, 5], 240))],
    // Miel sueña con maíz, se relame y suspira.
    'gacela-miel': [['propio0', 500], ['propio1', 800], ...times(3, loop('propio', [2, 3], 330)), ['propio4', 700], ['propio5', 1200]],
    // Pipa se tapa los ojos y cree que nadie la ve; asoma uno, se vuelve a esconder, asoma el otro… ¡y aquí está!
    'gacela-pipa': [['propio0', 450], ['propio1', 900], ['propio2', 650], ['propio1', 600], ['propio3', 650], ['propio1', 700], ['propio4', 400], ['propio5', 900]],
  },
  lift: {
    gacela: { bota1: 0.3, bota2: 0.6 },
    'gacela-salto': { bota1: 0.45, bota2: 0.9, propio1: 0.6, propio2: 1.2, ...Object.fromEntries(WALK_VIEWS.flatMap((v) => HOPS.map((up, i) => [`anda-${v}${i}`, up]))) },
    'gacela-miel': { bota1: 0.3, bota2: 0.6 },
    'gacela-pipa': { bota1: 0.3, bota2: 0.6 },
  },
  walk: { gacela: 1.6, 'gacela-pipa': 1.3 },
  // Pipa se esconde detrás de Lola, la jirafa.
  follows: { 'gacela-pipa': 'jirafa' },
  drinks: { steps: [['bebe0', 350], ...times(7, GAZELLE_SIP), ['bebe0', 450], ...times(5, GAZELLE_SIP), ['bebe0', 220], ['bebe3', 1000]], every: 40_000, reach: 2, snout: 11, room: 16 },
  reactions: {
    ...STOOP,
    // El maíz es lo único que sale dibujado en su boca.
    especial: [['agacha0', 100], ['agacha2', 420], ['agacha0', 90], ...times(2, CHEW), ...times(3, CHEER), ...loop('relame', [0, 1, 2, 1], 100)],
  },
  sheets: {
    paseo: [
      ...range('quieto', 4), ...range('parpadeo', 2), ...range('guino', 2), ...range('estornuda', 4), ...range('bosteza', 3), ...WALK_FRAMES,
      ...range('bota', 4), ...range('alerta', 2), ...range('pasta', 3), ...range('rasca', 4), ...range('bebe', 4), ...range('propio', 6),
    ],
    comida: [
      ...range('quieto', 4), ...range('parpadeo', 2), ...range('guino', 2),
      ...['izq', 'cen', 'der'].flatMap((v) => [`mira-${v}`, `abre-${v}`]),
      ...range('agacha', 3), ...range('mastica', 4), ...range('relame', 3), ...range('asco', 3), ...range('feliz', 3),
    ],
    cuidado: CARE_FRAMES,
  },
};

/** Elefantes: de dónde sale cada gesto está en `art-work/elefante-3d/COMPORTAMIENTO.md` (repo privado). Africanos y asiáticos, dos especies con los mismos gestos. */
const TRUNKFUL: readonly Step[] = [['bebe0', 320], ...times(3, loop('bebe', [1, 2], 260)), ['bebe3', 420], ['bebe4', 700]];
/** En el charco de agua: tantea, patalea, se ducha y, ¡chof!, se sienta. */
const SPLASH: readonly Step[] = [['bebe0', 420], ...times(2, [['chapotea0', 280], ['bebe0', 200]]), ['ducha1', 260], ...times(3, loop('ducha', [2, 3], 220)), ['chapotea1', 1200]];
const africano: Species3d = {
  rest: 'pie',
  gestures: {
    guina: [['guino0', 80], ['guino1', 700], ['guino0', 80]],
    // Se le escapa por la trompa, que sale disparada.
    estornuda: [['estornuda0', 260], ['estornuda1', 560], ['estornuda2', 380], ['estornuda3', 800]],
    bosteza: [['bosteza0', 240], ['bosteza1', 1200], ['bosteza0', 160], ['bosteza2', 700]],
    // Llena la trompa y se ducha el lomo.
    ducha: [['ducha0', 700], ['ducha1', 320], ...times(4, loop('ducha', [2, 3], 220)), ['ducha1', 400]],
    // Coge tierra, ¡puf!, y se la echa por encima.
    tierra: times(2, [['tierra0', 340], ['tierra1', 240], ['tierra0', 180], ['tierra2', 220], ['tierra3', 620]]),
    abanica: times(5, loop('abanica', [0, 1, 2, 3], 130)),
    // Coge una flor, la huele, y casi estornuda.
    huele: [['huele0', 600], ['huele1', 1200], ['huele2', 620], ['huele1', 700]],
    cabezada: [['cabezada0', 900], ['cabezada1', 1500], ['cabezada0', 350], ['cabezada1', 1200], ['cabezada2', 800]],
  },
  own: {
    // Tembo tiene calor: se abanica cada vez más deprisa, hasta que casi despega.
    'elefante-africano': [['propio0', 800], ...loop('propio', [1, 2], 260), ...loop('propio', [1, 2], 190), ...loop('propio', [1, 2], 130), ...times(3, loop('propio', [1, 2], 80)), ...times(6, loop('propio', [3, 4], 80)), ['propio5', 1300]],
    // Kali se echa tierra hasta quedarse blanca de polvo, y se sacude.
    'elefante-africano-kali': [['propio0', 600], ['propio1', 700], ['propio0', 400], ['propio1', 700], ['propio2', 1000], ...times(4, loop('propio', [3, 4], 110)), ['propio5', 1200]],
  },
  drinks: { steps: [...times(2, TRUNKFUL), ['bebe5', 1100]], every: 40_000, reach: 21, snout: 33, room: 24 },
  // En el barro: remueve con la trompa, patada, patada, ¡plof! sentado, y se deja caer de lado a restregarse, despacio: pesa mucho.
  wallows: {
    steps: [...loop('tierra', [0, 1, 0], 380), ['barrizal0', 260], ['tierra0', 220], ['barrizal0', 340], ['tierra0', 260], ['barrizal1', 1000], ...times(3, loop('barrizal', [2, 3], 400)), ['barrizal1', 800]],
    water: SPLASH,
    every: 100_000, eager: {}, room: 26, low: 9,
  },
  soiled: { sacude: times(5, loop('barro-sacude', [0, 1, 2, 3], 90)) },
  reactions: {
    come: [['coge0', 200], ['coge1', 320], ...times(3, CHEW), ...loop('relame', [0, 1, 2, 1], 110), ...CHEER],
    // Su favorita, el plátano, es lo único que sale dibujado en la trompa; en los asiáticos, la manzana.
    especial: [['coge2', 320], ['coge3', 380], ...times(2, CHEW), ...times(3, CHEER), ...loop('relame', [0, 1, 2, 1], 110)],
    rechaza: STOOP.rechaza,
  },
  sheets: {
    paseo: [
      ...range('quieto', 4), ...range('parpadeo', 2), ...range('guino', 2), ...range('estornuda', 4), ...range('bosteza', 3), ...WALK_FRAMES,
      ...range('bebe', 6), ...range('ducha', 4), ...range('tierra', 4), ...range('abanica', 4), ...range('huele', 3), ...range('cabezada', 3), ...range('propio', 6),
      ...range('barrizal', 4), ...range('chapotea', 2),
    ],
    barro: muddy([...range('quieto', 4), ...range('parpadeo', 2), ...WALK_FRAMES, ...range('sacude', 4)]),
    comida: [
      ...range('quieto', 4), ...range('parpadeo', 2), ...range('guino', 2),
      ...['izq', 'cen', 'der'].flatMap((v) => [`mira-${v}`, `abre-${v}`]),
      ...range('coge', 4), ...range('mastica', 4), ...range('relame', 3), ...range('asco', 3), ...range('feliz', 3),
    ],
    cuidado: [...CARE_FRAMES, ...BATH_FRAMES],
  },
};
const asiatico: Species3d = {
  ...africano,
  // Más bajos: la trompa les llega un poco menos.
  drinks: { ...africano.drinks!, reach: 18, snout: 30 },
  // En el barro: pegote al lomo, otro en toda la cara, y de rodillas, a menear el culo.
  wallows: {
    ...africano.wallows!,
    steps: [...loop('tierra', [0, 1, 0], 380), ['barrizal0', 700], ['tierra0', 340], ['barrizal1', 1200], ...times(4, loop('barrizal', [2, 3], 330)), ['barrizal2', 500]],
  },
  own: {
    // Raja llena la trompa, disimula, ¡chof!, ducha a quien pase… y le da la risa. Es solo el dibujo: no moja a nadie.
    'elefante-asiatico': [['propio0', 800], ['propio1', 900], ...times(3, loop('propio', [2, 3], 210)), ...times(4, loop('propio', [4, 5], 210))],
    // Mali pela un plátano con la trompa y se come lo de dentro.
    'elefante-asiatico-mali': [['propio0', 900], ...times(3, [['propio1', 260], ['propio0', 200]]), ['propio2', 1000], ['propio3', 450], ['propio4', 1100], ['propio5', 1300]],
  },
  // Y también cuando se lo da el niño: lo coge, tira, la piel por los aires y a la boca. Dura lo mismo que comer otra cosa.
  treats: { 'elefante-asiatico-mali': { platano: [['pela0', 300], ['pela1', 340], ['pela2', 420], ['pela3', 320], ...times(2, CHEW), ...CHEER] } },
};

/** Las especies que ya tienen dibujos en 3D (los leones llevan su código propio: `core/leon3d.ts`). */
export const SPECIES_3D: Partial<Record<AnimalId, Species3d>> = { cabra, pantera, panda, pato, oveja, cerdo, caballo, gallina, gallo, pinguino, jirafa, cebra, gacela, 'elefante-africano': africano, 'elefante-asiatico': asiatico };

/** Los leones, solo para estar malitos: sanos los llevan `LionLife` y `LionMeal`. */
export const LION_3D: Species3d = {
  rest: 'sienta',
  gestures: GESTURES,
  own: {},
  reactions: REACTIONS,
  sheets: { ...LION_FRAMES, cuidado: CARE_FRAMES },
};
export const species3d = (id: AnimalId): Species3d | undefined => (id === 'leon' ? LION_3D : SPECIES_3D[id]);

/** Quien en 3D tiene hojas propias aunque su dibujo de siempre sea el mismo que el de otro. */
const OWN_LOOK_3D: Readonly<Record<string, string>> = { sombra: 'pantera-sombra', pompon: 'panda-pompon' };

/** El nombre de sus hojas: el de su aspecto, salvo la leona (en los datos, la acompañante del león), Sombra y Pompón. */
export const look3d = (found: { resident: ResidentDef; companion?: true }): string => (found.companion ? 'leona' : (OWN_LOOK_3D[found.resident.id] ?? found.resident.look));

/** Hojas que se cargan al arrancar (leones y cuidadora andando); las demás, la de correr y las de comer incluidas, al hacer falta (`hold3d`). */
export const atStart3d = (sheet: string): boolean => /^(leona?-paseo|cuidadora-parque)$/.test(sheet);
