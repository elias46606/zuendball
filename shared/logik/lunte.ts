import type { Zufall } from './zufall';

/** Grundwert in Sekunden: 12 + 4 × lebende Spieler. */
export const grundwert = (lebende: number) => 12 + 4 * lebende;

/** Länge der Lunte in ms für eine Runde: Grundwert ±35 % Zufall, jede Runde 4 % kürzer. */
export function luntenDauer(lebende: number, runde: number, r: Zufall): number {
  const zufall = 1 + (r() * 2 - 1) * 0.35;
  return Math.round(grundwert(lebende) * zufall * Math.pow(0.96, runde - 1) * 1000);
}

/** Nach jedem Pass hat der Nächste mindestens so lange (ms). Bei zwei Spielern halbiert ein Steilpass sie. */
export const MINDESTZEIT = 4000;
export function mindestzeit(lebende: number, steilpass: boolean): number {
  return steilpass && lebende === 2 ? MINDESTZEIT / 2 : MINDESTZEIT;
}

/** Herzen zu Beginn: 3, ab 8 Spielern 2. */
export const startHerzen = (spieler: number) => (spieler >= 8 ? 2 : 3);

/** Ab wann eine Antwort als selten zählt und einen Steilpass auslöst (etwa 1 von N). */
export const STEILPASS_AB = 5;
