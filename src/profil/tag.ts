// Tagesaufgabe: jeden Tag dieselben fünf Fragen für alle (aus dem Datum gewürfelt). Punkte nach Seltenheit der Antwort.
import type { Frage } from '../../shared/logik/typen';
import { zufall } from '../../shared/logik/zufall';

export const FRAGEN_JE_TAG = 5;
export const SEKUNDEN_JE_FRAGE = 30;

export function heute(d = new Date()): string {
  const z = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}

/** Datum → Startwert für den Zufall (gleich für alle, die am selben Tag spielen). */
const saat = (datum: string) => [...datum].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 2166136261);

export function tagesFragen(datum: string, fragen: readonly Frage[]): Frage[] {
  const r = zufall(saat(datum));
  const l = [...fragen];
  for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
  const stufe = { stammtisch: 0, kenner: 1, nerd: 2 };
  return l.slice(0, FRAGEN_JE_TAG).sort((a, b) => stufe[a.stufe] - stufe[b.stufe]);
}

/** Richtige Antwort: 100 Grundpunkte plus 100 je Verdopplung der Seltenheit („etwa 1 von 8“ → 400). */
export const punkteFuer = (etwa1von: number) => 100 + Math.round(100 * Math.log2(Math.max(1, etwa1von)));

export const tausender = (n: number) => n.toLocaleString('de-DE');

/** Text zum Teilen, ohne Antworten (verrät den anderen nichts). */
export function teilText(datum: string, punkte: number, seltenheiten: Array<number | undefined>): string {
  const [j, m, t] = datum.split('-');
  const zeilen = seltenheiten.map((n, i) => `${i + 1}. ${n ? `1 von ${n}` : 'nichts'}`);
  return `Zündball, Tagesaufgabe ${t}.${m}.${j}\n${zeilen.join('\n')}\nEndstand: ${tausender(punkte)}`;
}
