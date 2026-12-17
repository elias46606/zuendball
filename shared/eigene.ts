// Eigene Fragen einer Gruppe (auch ohne Fußball): kommen vom Handy des Chefs, der Server prüft und baut daraus Fragen.
import type { Frage } from './logik/typen';
import { kompakt } from './logik/text';
import { EIGENE_MAX, type EigeneFrage } from './protokoll';

const saeubern = (s: unknown, max: number) => (typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max) : '');

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36);
}

/** Eine eigene Frage prüfen. Gibt null zurück, wenn sie nicht taugt (zu kurz, zu wenig Antworten). */
export function pruefeEigene(e: unknown): EigeneFrage | null {
  if (!e || typeof e !== 'object') return null;
  const x = e as { text?: unknown; antworten?: unknown };
  const text = saeubern(x.text, EIGENE_MAX.text);
  if (text.length < 5 || !Array.isArray(x.antworten)) return null;
  const gesehen = new Set<string>();
  const antworten: string[][] = [];
  for (const a of x.antworten.slice(0, EIGENE_MAX.antworten * 2)) {
    const liste = (Array.isArray(a) ? a : [a]).slice(0, EIGENE_MAX.schreibweisen).map((s) => saeubern(s, EIGENE_MAX.antwort)).filter((s) => kompakt(s).length >= 1);
    const neu = liste.filter((s) => !gesehen.has(kompakt(s)));
    if (!neu.length || neu[0] !== liste[0]) continue; // Hauptname schon vergeben → doppelte Antwort
    for (const s of neu) gesehen.add(kompakt(s));
    antworten.push(neu);
    if (antworten.length >= EIGENE_MAX.antworten) break;
  }
  if (antworten.length < 3) return null;
  return { text, antworten };
}

/** Eigene Fragen → Spielfragen. Die ID hängt am Inhalt, damit gleiche Fragen denselben Index teilen. */
export function baueEigene(liste: unknown): Frage[] {
  if (!Array.isArray(liste)) return [];
  const aus: Frage[] = [];
  for (const roh of liste.slice(0, EIGENE_MAX.fragen)) {
    const e = pruefeEigene(roh);
    if (!e) continue;
    aus.push({
      id: 'eigen-' + hash(JSON.stringify(e)), text: e.text, stufe: 'kenner', art: 'frei', hinweis: '', stichtag: '', quellen: [],
      antworten: e.antworten.map((a, i) => ({ qid: 'e' + i, name: a[0], varianten: a.slice(1), sprachversionen: 0, bekanntheit: 0, etwa_1_von: 1 })),
    });
  }
  return aus;
}

/** Text aus dem Eingabefeld: eine Antwort je Zeile, andere Schreibweisen mit „/“ getrennt. */
export function zerlegeAntworten(text: string): string[][] {
  return text.split('\n').map((z) => z.split('/').map((s) => s.trim()).filter(Boolean)).filter((z) => z.length);
}
