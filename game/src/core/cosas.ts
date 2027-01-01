import type { MedicineId } from './care';
import type { CleanStep } from './cleaning';
import { FOODS, type FoodId } from '../data/foods';

/**
 * Las «cosas» en 3D: comidas, jabón, medicinas, caritas, monedas y señales. Cada una es una casilla de `cosas-a` o `cosas-b`
 * (repo privado, `art-work/menus-3d/`). El emoji solo se ve cuando no hay dibujos importados.
 */
const OTHER = {
  platano_pelado: '🍌', cacahuete: '🥜', cepillo: '🪥', jabon: '🧼', ducha: '🚿', toalla: '🧻', toalla_abierta: '🧻',
  pastilla: '💊', vendaje: '🩹', jarabe: '🧴', termometro: '🌡️',
  moneda0: '🪙', moneda1: '🪙', moneda2: '🪙', moneda3: '🪙', moneda4: '🪙', moneda5: '🪙',
  corazon: '❤️', corazon_rosa: '💖', corazon_azul: '💙',
  contenta: '😊', encantada: '😄', ojos_estrella: '🤩', relamida: '😋', asco: '🤢', malita: '🤒', tranquila: '😌', sorprendida: '😮',
  miguita: '😋', gota: '💧', granos: '🌽', polvo: '💨', burbuja: '🫧', brillo: '✨',
  mano: '👆', mano_aprieta: '👆', saludo: '👋', flecha: '⬆️', candado: '🔒', candado_abierto: '🔓', estrella: '⭐', bombilla: '💡',
  urna: '🗳️', copa: '🏆', antena: '📡', pregunta: '❔', bolsa: '🛍️', libro_secreto: '📕', silla: '🐴', cuadro: '🖼️',
  huella_clara: '🐾', huella_color: '🐾', bocadillo: '⚪', destino: '⚪',
} as const;

export type CosaName = FoodId | keyof typeof OTHER;

export const cosaEmoji = (name: CosaName): string => (name in OTHER ? OTHER[name as keyof typeof OTHER] : FOODS[name as FoodId].emoji);

export const COSAS: readonly CosaName[] = [...(Object.keys(FOODS) as FoodId[]), ...(Object.keys(OTHER) as (keyof typeof OTHER)[])];

export const HEARTS = ['corazon', 'corazon_rosa'] as const satisfies readonly CosaName[];
/** La moneda, de frente y girando. */
export const COIN_TURN = ['moneda0', 'moneda1', 'moneda2', 'moneda3', 'moneda4', 'moneda5'] as const satisfies readonly CosaName[];

/** Con qué se limpia en cada paso, y lo que va soltando. */
export const TOOL_COSA: Readonly<Record<CleanStep, CosaName>> = { cacahuete: 'cacahuete', cepillo: 'cepillo', jabon: 'jabon', agua: 'ducha', toalla: 'toalla' };
export const TRAIL_COSA: Readonly<Record<CleanStep, CosaName>> = { cacahuete: 'miguita', cepillo: 'polvo', jabon: 'burbuja', agua: 'gota', toalla: 'brillo' };
export const MEDICINE_COSA: Readonly<Record<MedicineId, CosaName>> = { pastilla: 'pastilla', vendaje: 'vendaje', jarabe: 'jarabe', termometro: 'termometro' };
/** La carita de cada reacción a la comida. */
export const REACTION_COSA = { come: 'relamida', rechaza: 'asco', especial: 'ojos_estrella' } as const satisfies Record<string, CosaName>;
