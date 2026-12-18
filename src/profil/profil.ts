// Das Profil auf diesem Handy: Name, Figur, Lieblingsteams, Spielerpass, Album, Tagesaufgaben.
// Reine Funktionen (mit Zufall von außen), gespeichert wird in main über lies/schreib.
import type { Aussehen } from '../art/figure';
import { FIGUREN } from '../spiel/kader';
import { HAUT, HAARFARBE } from '../art/figure';
import { pruefeAussehen, HAARE, MUSTER, STATUREN } from '../../shared/aussehen';
import {
  KARTEN, KARTEN_STUFEN, MAX_STUFE, PASS_PUNKTE, PUNKTE_JE_STUFE, TUETEN_TEILE, belohnungFuer, teamNach,
  type Belohnung, type KartenStufe, type TeilArt, istFreiVonAnfang, TRIKOTFARBEN, SCHUHFARBEN,
} from './katalog';

export interface TagAntwort { frage: string; name?: string; etwa1von?: number; punkte: number; id?: string; text?: string; idx?: number }
/** welt: Platz in der weltweiten Liste, sobald der Server das Ergebnis nachgerechnet hat. */
export interface TagErgebnis { punkte: number; antworten: TagAntwort[]; gemeldet?: boolean; welt?: { platz: number; von: number; prozent: number } }

export interface Profil {
  v: 1;
  name: string;
  aussehen: Aussehen;
  verein: string | null;
  land: string | null;
  vereinsTrikot: boolean;
  punkte: number;
  /** freigeschaltete Teile (Schlüssel wie "haar:iro") */
  frei: string[];
  /** Kartennummer -> Anzahl */
  karten: Record<string, number>;
  tueten: number;
  legendenTueten: number;
  /** Datum (JJJJ-MM-TT) -> Ergebnis */
  tage: Record<string, TagErgebnis>;
  /** zuletzt neu bekommene Teile, für den „neu“-Zettel im Spind */
  neu: string[];
  /** Code der festen Gruppe (fünf Buchstaben) */
  truppe: string | null;
}

/** Gewürfelte Startfigur nur aus Teilen, die man von Anfang an hat, damit in einer Gruppe nicht alle gleich aussehen. */
export function startFigur(r: () => number = Math.random): Aussehen {
  const nimm = <T,>(xs: readonly T[]): T => xs[Math.min(xs.length - 1, Math.floor(r() * xs.length))];
  const farben = TRIKOTFARBEN.filter((f) => f.frei).map((f) => f.farbe);
  const trikot = nimm(farben);
  const trikot2 = nimm(farben.filter((f) => f !== trikot));
  return {
    ...FIGUREN[0],
    haut: Math.floor(r() * HAUT.length), haar: nimm(HAARE.filter((h) => istFreiVonAnfang('haar', h))), haarFarbe: Math.floor(r() * HAARFARBE.length),
    bart: 'keiner', brille: 'keine', trikot, trikot2, muster: nimm(MUSTER.filter((m) => istFreiVonAnfang('muster', m))),
    hose: nimm(['#1f2a44', '#f4f4f0', '#2b2b2f'].filter((h) => h !== trikot)), stutzen: trikot, stutzen2: trikot2,
    schuhe: nimm(SCHUHFARBEN.filter((f) => f.frei).map((f) => f.farbe)), nummer: nimm([1, 4, 6, 7, 8, 9, 10, 11, 13, 23]),
    statur: nimm(STATUREN), groesse: 1,
  };
}

export function neuesProfil(name = '', r: () => number = Math.random): Profil {
  return {
    v: 1, name, aussehen: startFigur(r), verein: null, land: null, vereinsTrikot: false,
    punkte: 0, frei: [], karten: {}, tueten: 1, legendenTueten: 0, tage: {}, neu: [], truppe: null,
  };
}

/** Liest ein gespeichertes Profil; Kaputtes wird durch Standardwerte ersetzt. */
export function ladeProfil(roh: string | null, altName = ''): Profil {
  const p = neuesProfil(altName);
  if (!roh) return p;
  try {
    const x = JSON.parse(roh) as Partial<Profil>;
    if (typeof x.name === 'string') p.name = x.name.slice(0, 14);
    p.aussehen = pruefeAussehen(x.aussehen) ?? p.aussehen;
    p.verein = teamNach(x.verein)?.id ?? null;
    p.land = teamNach(x.land)?.id ?? null;
    p.vereinsTrikot = !!x.vereinsTrikot && !!p.verein;
    p.punkte = Number.isFinite(x.punkte) ? Math.max(0, Math.floor(x.punkte!)) : 0;
    p.frei = Array.isArray(x.frei) ? x.frei.filter((s) => typeof s === 'string') : [];
    p.karten = x.karten && typeof x.karten === 'object' ? x.karten : {};
    p.tueten = Number.isInteger(x.tueten) ? Math.max(0, x.tueten!) : 1;
    p.legendenTueten = Number.isInteger(x.legendenTueten) ? Math.max(0, x.legendenTueten!) : 0;
    p.tage = x.tage && typeof x.tage === 'object' ? x.tage : {};
    p.neu = Array.isArray(x.neu) ? x.neu.filter((s) => typeof s === 'string') : [];
    p.truppe = typeof x.truppe === 'string' && /^[A-HJ-NP-Z]{5}$/.test(x.truppe) ? x.truppe : null;
  } catch { /* neues Profil */ }
  return p;
}

// ---------- Spielerpass ----------

export const stufe = (punkte: number) => Math.min(MAX_STUFE, 1 + Math.floor(punkte / PUNKTE_JE_STUFE));
/** Fortschritt in der aktuellen Stufe, 0 … 1 (bei Stufe 30 immer 1). */
export const stufenAnteil = (punkte: number) => (stufe(punkte) >= MAX_STUFE ? 1 : (punkte % PUNKTE_JE_STUFE) / PUNKTE_JE_STUFE);
export const bisNaechste = (punkte: number) => (stufe(punkte) >= MAX_STUFE ? 0 : PUNKTE_JE_STUFE - (punkte % PUNKTE_JE_STUFE));

export interface Aufstieg { stufe: number; belohnung: Belohnung }

/** Punkte gutschreiben. Gibt alle erreichten Stufen mit Belohnung zurück (die schon im Profil gelandet sind). */
export function punkteDazu(p: Profil, n: number): Aufstieg[] {
  const vorher = stufe(p.punkte);
  p.punkte += Math.max(0, Math.floor(n));
  const raus: Aufstieg[] = [];
  for (let s = vorher + 1; s <= stufe(p.punkte); s++) {
    const b = belohnungFuer(s);
    if (!b) continue;
    gib(p, b);
    raus.push({ stufe: s, belohnung: b });
  }
  return raus;
}

function gib(p: Profil, b: Belohnung) {
  if (b.art === 'tuete') { if (b.legende) p.legendenTueten++; else p.tueten++; }
  else schalteFrei(p, b.schluessel);
}

export function schalteFrei(p: Profil, schluessel: string) {
  if (!p.frei.includes(schluessel)) { p.frei.push(schluessel); p.neu.push(schluessel); }
}

export const istFrei = (p: Profil, art: TeilArt, wert: string) => istFreiVonAnfang(art, wert) || p.frei.includes(`${art}:${wert}`);

// ---------- Tütchen ----------

export type TuetenInhalt = { art: 'karte'; nr: number; neu: boolean } | { art: 'teil'; schluessel: string };

function zieheStufe(r: () => number, mindestens?: KartenStufe): KartenStufe {
  const stufen = (Object.keys(KARTEN_STUFEN) as KartenStufe[]).filter((s) => !mindestens || KARTEN_STUFEN[s].gewicht <= KARTEN_STUFEN[mindestens].gewicht);
  const summe = stufen.reduce((a, s) => a + KARTEN_STUFEN[s].gewicht, 0);
  let x = r() * summe;
  for (const s of stufen) { x -= KARTEN_STUFEN[s].gewicht; if (x < 0) return s; }
  return stufen[stufen.length - 1];
}

/**
 * Öffnet ein Tütchen: drei Karten. Manchmal ist statt der dritten ein Teil für die Figur drin (nur Teile, die man noch nicht hat).
 * Legenden-Tütchen: eine Karte ist mindestens Landesliga. Doppelte Karten geben Pass-Punkte.
 */
export function oeffneTuete(p: Profil, r: () => number, legende = false): { inhalt: TuetenInhalt[]; aufstiege: Aufstieg[] } | undefined {
  if (legende ? p.legendenTueten < 1 : p.tueten < 1) return undefined;
  if (legende) p.legendenTueten--; else p.tueten--;
  const inhalt: TuetenInhalt[] = [];
  const offen = TUETEN_TEILE.filter((s) => !p.frei.includes(s));
  const mitTeil = offen.length > 0 && r() < 0.3;
  let doppelt = 0;
  for (let i = 0; i < 3; i++) {
    if (i === 2 && mitTeil) {
      const s = offen[Math.floor(r() * offen.length)];
      schalteFrei(p, s);
      inhalt.push({ art: 'teil', schluessel: s });
      continue;
    }
    const st = zieheStufe(r, legende && i === 0 ? 'landesliga' : undefined);
    const auswahl = KARTEN.filter((k) => k.stufe === st);
    const k = auswahl[Math.floor(r() * auswahl.length)];
    const hatte = (p.karten[k.nr] ?? 0) > 0 || inhalt.some((x) => x.art === 'karte' && x.nr === k.nr);
    p.karten[k.nr] = (p.karten[k.nr] ?? 0) + 1;
    if (hatte) doppelt++;
    inhalt.push({ art: 'karte', nr: k.nr, neu: !hatte });
  }
  // Seltenste zuerst aufdecken? Nein: die beste kommt zuletzt (Spannung)
  const rang = (x: TuetenInhalt) => (x.art === 'teil' ? 2.5 : ['kreisliga', 'bezirksliga', 'landesliga', 'legende'].indexOf(KARTEN.find((k) => k.nr === x.nr)!.stufe));
  inhalt.sort((a, b) => rang(a) - rang(b));
  const aufstiege = punkteDazu(p, doppelt * PASS_PUNKTE.doppelteKarte);
  return { inhalt, aufstiege };
}

export const kartenAnzahl = (p: Profil) => KARTEN.filter((k) => (p.karten[k.nr] ?? 0) > 0).length;

/** Die Figur, wie sie auf dem Platz erscheint (mit Vereinstrikot, wenn gewünscht). */
export function spielAussehen(p: Profil): Aussehen {
  const t = p.vereinsTrikot ? teamNach(p.verein) : undefined;
  if (!t) return { ...p.aussehen };
  return { ...p.aussehen, trikot: t.f1, trikot2: t.f2, stutzen: t.f1, stutzen2: t.f2, muster: p.aussehen.muster === 'uni' ? 'uni' : p.aussehen.muster };
}
