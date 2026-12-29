import { clinicVisited, type ClinicProgress } from './save';

/** Ventanas con las que el engranaje se esconde. */
const OVERLAYS = ['Plan', 'Shop', 'Book', 'Sign', 'Board', 'Feed', 'PollNotice', 'TutorialOffer', 'Settings', 'Quit'] as const;

/** El engranaje solo se ve mientras la cuidadora anda por el zoo. */
export function gearVisible(activeScenes: readonly string[]): boolean {
  return activeScenes.includes('World') && !OVERLAYS.some((key) => activeScenes.includes(key));
}

/** El botón de la clínica: como el engranaje, y solo después de haber entrado alguna vez en ella. */
export function clinicButtonVisible(activeScenes: readonly string[], clinic: ClinicProgress): boolean {
  return gearVisible(activeScenes) && clinicVisited(clinic);
}

/** El botón de la silla para bajarse del caballo (2.13.0): como el engranaje, y solo montada. */
export function dismountButtonVisible(activeScenes: readonly string[], riding: boolean): boolean {
  return riding && gearVisible(activeScenes);
}

/** El botón del mapa del zoo (2.13.0): como el engranaje, desde el principio, pero no mientras el tutorial enseña. */
export function planButtonVisible(activeScenes: readonly string[]): boolean {
  return gearVisible(activeScenes) && !activeScenes.includes('Tutorial');
}
