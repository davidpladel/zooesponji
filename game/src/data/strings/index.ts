import { getLanguage, type Language } from '../../systems/language';
import { STRINGS_AR } from './ar';
import { STRINGS_DE } from './de';
import { STRINGS_EN } from './en';
import { STRINGS_ES, type StringKey } from './es';
import { STRINGS_FR } from './fr';
import { STRINGS_HI } from './hi';
import { STRINGS_ID } from './id';
import { STRINGS_IT } from './it';
import { STRINGS_JA } from './ja';
import { STRINGS_KO } from './ko';
import { STRINGS_NL } from './nl';
import { STRINGS_PL } from './pl';
import { STRINGS_PT_BR } from './pt-BR';
import { STRINGS_PT_PT } from './pt-PT';
import { STRINGS_RU } from './ru';
import { STRINGS_TR } from './tr';
import { STRINGS_ZH } from './zh';
import { STRINGS_ZH_TW } from './zh-TW';

export { STRINGS_EN, STRINGS_ES };
export type { StringKey };

export const STRINGS: Record<Language, Record<StringKey, string>> = {
  es: STRINGS_ES,
  en: STRINGS_EN,
  fr: STRINGS_FR,
  'pt-BR': STRINGS_PT_BR,
  'pt-PT': STRINGS_PT_PT,
  it: STRINGS_IT,
  ru: STRINGS_RU,
  ar: STRINGS_AR,
  hi: STRINGS_HI,
  zh: STRINGS_ZH,
  ja: STRINGS_JA,
  de: STRINGS_DE,
  nl: STRINGS_NL,
  pl: STRINGS_PL,
  tr: STRINGS_TR,
  id: STRINGS_ID,
  ko: STRINGS_KO,
  'zh-TW': STRINGS_ZH_TW,
};

/** ¿Existe esta clave? Para las que se montan con datos del mapa (p. ej. `zone.<zona>`). */
export function hasKey(key: string): key is StringKey {
  return Object.hasOwn(STRINGS_ES, key);
}

/** Texto en el idioma activo. Los marcadores `{nombre}` se sustituyen por `vars`. */
/** Solo en desarrollo: `?textos-largos` repite cada texto tres veces, para ver que el medidor encuentra fallos. */
const LONG_TEXTS = import.meta.env.DEV && typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('textos-largos');

export function t(key: StringKey, vars: Record<string, string | number> = {}): string {
  const base = STRINGS[getLanguage()][key];
  return (LONG_TEXTS ? `${base} ${base} ${base}` : base).replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match,
  );
}
