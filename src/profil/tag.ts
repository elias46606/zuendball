// Tagesaufgabe im Handy. Die Regeln (Fragen des Tages, Punkte) liegen in shared/tag.ts, weil der Server sie nachrechnet.
export { FRAGEN_JE_TAG, SEKUNDEN_JE_FRAGE, punkteFuer, tagesFragen } from '../../shared/tag';
import { tagBerlin } from '../../shared/tag';

/** Heutiger Tag der Tagesaufgabe (deutsche Zeit, gleich für alle). Mit d: dieser Zeitpunkt. */
export const heute = (d = new Date()) => tagBerlin(d.getTime());

export const tausender = (n: number) => n.toLocaleString('de-DE');

/** Text zum Teilen, ohne Antworten (verrät den anderen nichts). */
export function teilText(datum: string, punkte: number, seltenheiten: Array<number | undefined>): string {
  const [j, m, t] = datum.split('-');
  const zeilen = seltenheiten.map((n, i) => `${i + 1}. ${n ? `1 von ${n}` : 'nichts'}`);
  return `Zündball, Tagesaufgabe ${t}.${m}.${j}\n${zeilen.join('\n')}\nEndstand: ${tausender(punkte)}`;
}
