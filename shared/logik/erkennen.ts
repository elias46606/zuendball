import type { Frage, Namen, Art } from './typen';
import { norm, kompakt, kern, nachnamen, dist, toleranz } from './text';

/** Ergebnis einer Prüfung. idx zeigt in frage.antworten. */
export type Pruefung =
  | { art: 'richtig'; idx: number }
  | { art: 'doppelt'; idx: number }
  | { art: 'mehrdeutig'; kandidaten: number[] }
  | { art: 'meinstdu'; idx: number }
  | { art: 'passtnicht' }
  | { art: 'unbekannt' }
  | { art: 'leer' };

interface Schluessel { k: string; idx: number; voll: boolean }

export interface Index {
  frage: Frage;
  schluessel: Schluessel[];
  exakt: Map<string, Schluessel[]>;
  /** Namen aus der ganzen Datenbank derselben Art, die keine Antwort sind (kompakt). */
  fremd: Set<string>;
  fremdNachname: Set<string>;
}

// Füllwörter in Stadionnamen: "Allianz Arena" → "allianz", "Stade de France" → "france"
const STADIONWORT = new Set('stadion stadium arena estadio estadi stadio stade park de del da do of the'.split(' '));
const kernArt = (s: string, art: Art) => art === 'stadion' ? norm(s).split(' ').filter((w) => !STADIONWORT.has(w)).join('') : kern(s);

function schluesselFuer(name: string, art: Art): { k: string; voll: boolean }[] {
  const aus: { k: string; voll: boolean }[] = [{ k: kompakt(name), voll: true }];
  if (art === 'person') for (const n of nachnamen(name)) aus.push({ k: n, voll: false });
  if (art === 'verein' || art === 'stadion') {
    const kk = kernArt(name, art);
    if (kk.length > 3) aus.push({ k: kk, voll: true });
    // Einzelne Wörter wie "Dortmund", "Schalke", "Borussia" – mehrdeutige landen bei der Auswahl.
    for (const w of norm(name).split(' ')) if (w.length >= 4 && kernArt(w, art)) aus.push({ k: w, voll: false });
  }
  return aus.filter((x) => x.k.length >= 2);
}

export function baueIndex(frage: Frage, namen?: Namen): Index {
  const schluessel: Schluessel[] = [];
  frage.antworten.forEach((a, idx) => {
    const gesehen = new Set<string>();
    for (const n of [a.name, ...a.varianten])
      for (const s of schluesselFuer(n, frage.art)) {
        const id = s.k + (s.voll ? '!' : '');
        if (gesehen.has(id)) continue;
        gesehen.add(id);
        schluessel.push({ ...s, idx });
      }
  });
  const exakt = new Map<string, Schluessel[]>();
  for (const s of schluessel) (exakt.get(s.k) ?? exakt.set(s.k, []).get(s.k)!).push(s);
  const fremd = new Set<string>(), fremdNachname = new Set<string>();
  for (const n of namen?.[frage.art] ?? []) {
    const k = kompakt(n);
    if (exakt.has(k)) continue;
    fremd.add(k);
    if (frage.art === 'person') for (const nn of nachnamen(n)) fremdNachname.add(nn);
    if (frage.art === 'verein' || frage.art === 'stadion') { const kk = kernArt(n, frage.art); if (kk.length > 3) fremd.add(kk); }
  }
  return { frage, schluessel, exakt, fremd, fremdNachname };
}

const eindeutig = (xs: number[]) => [...new Set(xs)];

/**
 * Prüft eine Eingabe. genannt = Indizes, die in dieser Runde schon gefallen sind.
 * Reihenfolge: exakter Treffer → kleiner Tippfehler → "meinst du …?" → bekannter Name, passt aber nicht → unbekannt.
 */
export function pruefe(ix: Index, eingabe: string, genannt: ReadonlySet<number>): Pruefung {
  const q = kompakt(eingabe);
  if (q.length < 2) return { art: 'leer' };
  const mehrwortig = norm(eingabe).includes(' ');

  const auswerten = (treffer: Schluessel[]): Pruefung | null => {
    if (!treffer.length) return null;
    // Voller Name schlägt Nachname, wenn er eindeutig ist ("Gerd Müller" vs. "Müller")
    const voll = eindeutig(treffer.filter((t) => t.voll).map((t) => t.idx));
    let kand = voll.length === 1 && (mehrwortig || treffer.every((t) => t.voll)) ? voll : eindeutig(treffer.map((t) => t.idx));
    if (kand.length === 1) return genannt.has(kand[0]) ? { art: 'doppelt', idx: kand[0] } : { art: 'richtig', idx: kand[0] };
    const offen = kand.filter((i) => !genannt.has(i));
    if (!offen.length) return { art: 'doppelt', idx: kand[0] };
    return { art: 'mehrdeutig', kandidaten: kand };
  };

  const ex = auswerten(ix.exakt.get(q) ?? []);
  if (ex) return ex;

  // Ein bekannter Name, der keine Antwort ist, gewinnt vor einem Tippfehler-Treffer ("Kramer" ≠ "Kramaric").
  if (ix.fremd.has(q)) return { art: 'passtnicht' };

  const max = toleranz(q.length);
  let best = 99, beste: Schluessel[] = [], nah = 99, naechste: Schluessel[] = [];
  for (const s of ix.schluessel) {
    if (s.k.length <= 4) continue;
    const d = dist(q, s.k, max + 1);
    if (d <= max) { if (d < best) { best = d; beste = [s]; } else if (d === best) beste.push(s); }
    else if (d === max + 1) { if (d < nah) { nah = d; naechste = [s]; } else naechste.push(s); }
  }
  const fz = auswerten(beste);
  if (fz) return fz;
  if (ix.fremdNachname.has(q)) return { art: 'passtnicht' };
  const n = eindeutig(naechste.map((s) => s.idx));
  if (q.length >= 5 && n.length === 1 && !genannt.has(n[0])) return { art: 'meinstdu', idx: n[0] };
  for (const f of ix.fremd) if (f.length > 4 && dist(q, f, max) <= max) return { art: 'passtnicht' };
  return { art: 'unbekannt' };
}

export interface VorschlagIndex { namen: string[]; norm: string[] }
export const baueVorschlagIndex = (namen: string[]): VorschlagIndex => ({ namen, norm: namen.map(norm) });

/**
 * Bis zu 3 Vorschläge ab 3 Buchstaben, aus der GESAMTEN Namensdatenbank einer Art.
 * Rangfolge hängt nur vom Text ab, nie davon, ob ein Name richtig wäre.
 */
export function vorschlaege(v: VorschlagIndex, eingabe: string, max = 3): string[] {
  const q = norm(eingabe);
  if (q.replace(/ /g, '').length < 3) return [];
  const qw = q.split(' ');
  const treffer: { n: string; r: number }[] = [];
  v.norm.forEach((n, i) => {
    let r = -1;
    if (n.startsWith(q)) r = 0;
    else {
      const w = n.split(' ');
      // jedes Eingabewort muss Anfang eines Namensworts sein ("thom mul" → "Thomas Müller")
      if (qw.every((x) => w.some((y) => y.startsWith(x)))) r = 1;
      else if (n.replace(/ /g, '').includes(q.replace(/ /g, '')) && q.length >= 4) r = 2;
    }
    if (r >= 0) treffer.push({ n: v.namen[i], r });
  });
  treffer.sort((a, b) => a.r - b.r || a.n.length - b.n.length || a.n.localeCompare(b.n, 'de'));
  const aus: string[] = [];
  for (const t of treffer) if (!aus.includes(t.n)) { aus.push(t.n); if (aus.length === max) break; }
  return aus;
}
