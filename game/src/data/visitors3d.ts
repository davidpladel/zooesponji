/**
 * Los visitantes y los dos cuidadores en 3D (spec 2026-12-25-visitantes-3d-design.md). Añadir uno es sacar su hoja
 * (`<quien>-parque`) y escribir su ficha aquí.
 */
export interface VisitorCard {
  /** Nombre de sus hojas: `<quien>-parque`, `<quien>-mano`, `monta-<quien>`. */
  who: string;
  /** Px del mundo que mide, sin moño ni gorro. */
  height: number;
  child?: boolean;
  /** No monta a caballo (la silla de ruedas y el bastón; David, 2026-12-26). */
  rides?: false;
  /** Va en silla de ruedas: no se sienta en los bancos. */
  chair?: boolean;
}

/** Los que van siempre juntos (o uno solo). El primero guía. */
export interface PartyCard {
  /** De delante a detrás, por filas; en cada fila, primero quien va a la izquierda (o por abajo, andando de lado). */
  rows: readonly (readonly VisitorCard[])[];
  /** Px de pantalla por segundo. */
  speed: number;
  /** La fila que se da la mano: dos adultos, o los dos niños que van solos. */
  couple?: number;
}

const one = (who: string, height: number, rest: Partial<VisitorCard> = {}): VisitorCard => ({ who, height, ...rest });
const kid = (who: string, height: number, rest: Partial<VisitorCard> = {}): VisitorCard => one(who, height, { child: true, ...rest });
const WALK = 28;
const alone = (card: VisitorCard): PartyCard => ({ rows: [[card]], speed: WALK });
const couple = (a: VisitorCard, b: VisitorCard, speed = WALK): PartyCard => ({ rows: [[a, b]], speed, couple: 0 });

/** En orden de llegada, con los grupos juntos. */
export const PARTIES: readonly PartyCard[] = [
  alone(kid('amara', 27)),
  { rows: [[kid('grupo-nino', 19), kid('grupo-nina', 30)], [one('grupo-mujer', 36), one('grupo-hombre', 40)]], speed: WALK, couple: 1 },
  couple(one('duo-mujer', 37), one('duo-hombre', 40)),
  couple(one('duo2-rizos', 35), one('duo2-lunares', 38)),
  // Los abuelos, a su paso.
  couple(one('mayores-ella', 32), one('mayores-el', 36), 22),
  { rows: [[kid('trio-nino', 22)], [one('trio-mujer', 35), one('trio-hombre', 39)]], speed: WALK, couple: 1 },
  // Dos niños que van juntos: primero el más bajo, que así no queda tapado.
  couple(kid('duo3-nino', 23), kid('duo3-nina', 29)),
  alone(kid('volantes', 28)),
  alone(kid('iker', 26, { rides: false, chair: true })),
  alone(one('laila', 37)),
  alone(one('kofi', 40)),
  alone(kid('sofi', 22)),
  alone(one('wen', 33, { rides: false })),
  alone(one('priya', 33)),
  alone(kid('nayra', 30)),
  alone(one('ingrid', 35)),
  alone(one('hiro', 36)),
  alone(kid('omar', 27)),
  alone(one('mateo', 38)),
  couple(kid('hermanos-nina', 23), kid('hermanos-nino', 30)),
  alone(one('mayor-amarillo', 37)),
  alone(one('chica-mono', 36)),
  alone(one('joven-blanco', 42)),
];

/** Visitantes a la vez en el parque nuevo (los cuidadores, aparte). */
export const VISITORS_MAX = 33;

/** Estos visitantes tienen detalles que deben quedarse en su lado. */
export const hasRightViews = (who: string): boolean => who === 'joven-blanco' || who === 'mayor-amarillo';

/** Los que salen con ese tope: por orden, y sin partir ningún grupo. */
export function partiesFor(max: number): PartyCard[] {
  let room = max;
  return PARTIES.filter((p) => {
    const size = p.rows.flat().length;
    if (size > room) return false;
    room -= size;
    return true;
  });
}

/** Cuánto está quien va segundo de quien va primero al ir de la mano, en px de pantalla y con el dibujo sin voltear (`juego/parejas.json`). */
export const HAND_APART: Readonly<Record<string, readonly [number, number]>> = { abajo: [13.8, 0], lado: [-4.5, -6.5], arriba: [13.8, 0], bajando: [-12.9, -3.4], subiendo: [8.3, -5.3] };

/** Los dos niños cuidadores: el alto, por la mitad de arriba del parque; el bajo, por la de abajo. */
export const STAFF = [
  { who: 'cuidador-alto', height: 30, zone: 'arriba', antics: ['hojas', 'guitarra', 'equilibrio', 'torre'] },
  { who: 'cuidador-bajo', height: 24, zone: 'abajo', antics: ['arcoiris', 'mariposa', 'cubo', 'baila'] },
] as const;
export type StaffCard = (typeof STAFF)[number];

/** Px que avanza en cada vuelta de seis pasos un muñeco de ese alto: los pies no patinan. */
export const strideFor = (height: number): number => Math.max(10, (14 * height) / 37);

/** Todos salen de Blender al mismo tamaño: 20 px de hoja por unidad y 7,5 px del mundo. */
export const FIGURE_SCALE = 7.5 / 20;
