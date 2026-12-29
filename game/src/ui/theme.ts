import type * as Phaser from 'phaser';
import { getLanguage, isRtl } from '../systems/language';

export const FONT = 'Baloo 2';
export const FONT_STACK = `"${FONT}", "Arial Rounded MT Bold", sans-serif`;
export const FONT_FILE = 'fonts/baloo-2-latin-800-normal.woff2';
/** Grosor normal, para textos que van al lado de otro en negrita (p. ej. «Idea de Lola.» en el muro). */
export const FONT_FILE_REGULAR = 'fonts/baloo-2-latin-500-normal.woff2';
/** Letras del polaco y el turco (ą ę ł ś ż ğ ş İ…): parte `latin-ext` de Baloo 2, en las mismas dos gruesas. */
export const FONT_FILE_EXT = 'fonts/baloo-2-latin-ext-800-normal.woff2';
export const FONT_FILE_EXT_REGULAR = 'fonts/baloo-2-latin-ext-500-normal.woff2';
/** `unicode-range` de cada parte, copiados de `@fontsource/baloo-2/unicode.json`: cada archivo solo se usa para sus letras. */
export const FONT_RANGE =
  'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
export const FONT_RANGE_EXT =
  'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF';

export const UI = {
  cream: '#fff6e0',
  frame: '#f0b24a',
  outline: '#8a4a18',
  brown: '#7a4a1c',
  rim: '#fff6dc',
  shadow: 'rgba(60,30,0,0.35)',
  ribbonTop: '#ff9d2e',
  ribbonBottom: '#f27612',
  sky: '#58b0f0',
  logo: '#ffd23c',
  veil: 0x142814,
} as const;

export type PillColor = 'yellow' | 'green' | 'blue' | 'red' | 'gray' | 'sand';

/** Degradado del cuerpo (top → bottom), canto de abajo y contorno del texto de cada color. */
export const PILL: Record<PillColor, { top: string; bottom: string; lip: string; stroke: string }> = {
  yellow: { top: '#ffd83a', bottom: '#ffab0a', lip: '#e08600', stroke: '#8a3b12' },
  green: { top: '#8fe04a', bottom: '#4fb52a', lip: '#358a18', stroke: '#24600f' },
  blue: { top: '#4cc3ff', bottom: '#1e8fe8', lip: '#1569b8', stroke: '#134a86' },
  red: { top: '#ff7a6b', bottom: '#e63a34', lip: '#b02320', stroke: '#7d1512' },
  gray: { top: '#d8d2c6', bottom: '#b3ab9c', lip: '#8f8777', stroke: '#5f584c' },
  sand: { top: '#ffe9b8', bottom: '#ffd98a', lip: '#e9b860', stroke: '#7a4a1c' },
};

/** Los menús nuevos: madera, papel y los colores del parque en 3D. */
export const WOOD = {
  edge: '#5b3a22',
  dark: '#94602f',
  mid: '#a26d3d',
  light: '#b07a48',
  paper: '#fff4d9',
  paperTop: '#fff8e6',
  paperLow: '#f6e3b8',
  line: '#d9b777',
  ink: '#5d3a1f',
  yellow: '#f7c52b',
  shadow: 'rgba(40,20,0,0.28)',
} as const;

export type WoodColor = 'papel' | 'verde' | 'azul' | 'coral' | 'gris' | 'amarillo';

/** Centro de cada rodaja y cuerpo de cada tablilla de color (arriba → abajo). */
export const WOOD_FILL: Record<WoodColor, { top: string; bottom: string }> = {
  papel: { top: '#fffaf0', bottom: WOOD.paper },
  verde: { top: '#8fd84e', bottom: '#5fb535' },
  azul: { top: '#7dd3f5', bottom: '#3fa9dc' },
  coral: { top: '#ff9484', bottom: '#e8695a' },
  gris: { top: '#ddd3c0', bottom: '#b9ad98' },
  amarillo: { top: '#ffdf6b', bottom: '#f2ad1c' },
};

/** Texto en tinta sobre papel, sin contorno. */
export function inkStyle(size: number): Phaser.Types.GameObjects.Text.TextStyle {
  return { ...textStyle(size, WOOD.ink, WOOD.ink), strokeThickness: 0 };
}

/** Letra de la interfaz: gordita, con contorno. */
/** Los nombres que flotan en el parque (jaulas, tienda, clínica, tablón): todos con la misma letra. Sin `rtl`: con `setResolution`, Phaser pintaría el
 * nombre fuera de su dibujo. Son de una línea y el navegador ya ordena solo las letras árabes. */
export const placeLabel = (): Phaser.Types.GameObjects.Text.TextStyle => ({ ...textStyle(7, '#ffffff', '#4e342e'), strokeThickness: 2, rtl: false });

export function textStyle(size: number, color = '#ffffff', stroke: string = UI.outline): Phaser.Types.GameObjects.Text.TextStyle {
  return {
    fontFamily: FONT_STACK,
    fontStyle: '800',
    fontSize: `${size}px`,
    color,
    stroke,
    strokeThickness: Math.max(3, Math.round(size / 6)),
    // El árabe se escribe de derecha a izquierda.
    rtl: isRtl(getLanguage()),
  };
}
