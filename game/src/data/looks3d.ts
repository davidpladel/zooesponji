import type { Species3d } from '../core/animal3d';
import { GESTURES, LION_FRAMES, range, REACTIONS, times, WALK_VIEWS, type Step } from '../core/leon3d';
import type { AnimalId } from './animals';
import type { ResidentDef } from './pens';

/**
 * Alto de pie en el recinto (px del mundo), por aspecto: `26 × (metros / 1,2)^0,65`, con el león en 26. Las crías y los
 * pequeños, un 75 %. El panda va a 28 a propósito: el oso se tiene que ver más grande que el león.
 */
export const HEIGHT_3D: Partial<Record<string, number>> = {
  jirafa: 66, 'elefante-africano': 49, 'elefante-asiatico': 45, caballo: 39, cebra: 35, panda: 28, 'panda-jose': 21,
  leon: 26, leona: 24, gacela: 21, 'gacela-pipa': 16, pantera: 20, oveja: 20, cerdo: 18,
  cabra: 20, 'cabra-gordi': 20, 'cabra-galleta': 20, 'cabra-tolon': 20, 'cabra-chispa': 15,
  pinguino: 17, 'pinguino-hielo': 13, gallo: 15, gallina: 13, pato: 13, 'pato-pio': 9,
};

const loop = (name: string, order: readonly number[], ms: number): Step[] => order.map((i): Step => [`${name}${i}`, ms]);

/** Estar malito y curarse: los mismos dibujos en todas las especies. */
const CARE_FRAMES: readonly string[] = [...range('enfermo', 4), ...range('estornuda', 4), ...range('feliz', 3)];

/** Cabras: de dónde sale cada gesto está en `art-work/cabra-3d/COMPORTAMIENTO.md` (repo privado). */
const CHEW: readonly Step[] = loop('mastica', [0, 1, 2, 3], 110);
const CHEER: readonly Step[] = loop('feliz', [0, 1, 2, 1], 100);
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
  reactions: {
    come: [['agacha0', 110], ['agacha1', 260], ['agacha0', 90], ...times(2, CHEW), ...loop('relame', [0, 1, 2, 1], 100), ...CHEER],
    especial: [['agacha0', 90], ['agacha1', 200], ['agacha0', 80], ...CHEW, ...times(3, CHEER), ...loop('relame', [0, 1, 2, 1], 100)],
    rechaza: times(3, loop('asco', [0, 1, 2, 1], 85)),
  },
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

/** Las especies que ya tienen dibujos en 3D (los leones llevan su código propio: `core/leon3d.ts`). */
export const SPECIES_3D: Partial<Record<AnimalId, Species3d>> = { cabra };

/** Los leones, solo para estar malitos: sanos los llevan `LionLife` y `LionMeal`. */
export const LION_3D: Species3d = {
  rest: 'sienta',
  gestures: GESTURES,
  own: {},
  reactions: REACTIONS,
  sheets: { ...LION_FRAMES, cuidado: CARE_FRAMES },
};
export const species3d = (id: AnimalId): Species3d | undefined => (id === 'leon' ? LION_3D : SPECIES_3D[id]);

/** El nombre de sus hojas: el de su aspecto, salvo la leona, que en los datos es la acompañante del león. */
export const look3d = (found: { resident: ResidentDef; companion?: true }): string => (found.companion ? 'leona' : found.resident.look);

/** Hojas que se cargan al arrancar (leones y cuidadora); las demás, al hacer falta (`ensure3d`). */
export const atStart3d = (sheet: string): boolean => /^(leona?-(paseo|comida)|cuidadora-.+)$/.test(sheet);
