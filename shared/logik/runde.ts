import type { Frage } from './typen';
import type { Index, Pruefung } from './erkennen';
import { pruefe } from './erkennen';
import { luntenDauer, mindestzeit, startHerzen, STEILPASS_AB } from './lunte';
import type { Zufall } from './zufall';

export interface Spieler {
  id: string;
  name: string;
  herzen: number;
  /** Verbindung weg: wird übersprungen. */
  weg: boolean;
}

export type Phase = 'kabine' | 'laeuft' | 'knall' | 'leer' | 'ende';

export interface Genannt { idx: number; von: string; um: number; steil: boolean }

export interface Zustand {
  spieler: Spieler[]; // Reihenfolge im Kreis
  runde: number; // ab 1
  fragen: string[]; // Frage-IDs in Spielreihenfolge
  phase: Phase;
  dran: string;
  genannt: Genannt[];
  /** Nur der Server kennt das. Nie an Handys schicken. */
  knallUm: number;
  rundeSeit: number;
  ballSeit: number;
  verlierer?: string;
}

export const lebt = (s: Spieler) => s.herzen > 0;
export const lebende = (z: Zustand) => z.spieler.filter(lebt);

export function neuesSpiel(spieler: { id: string; name: string }[], fragen: string[]): Zustand {
  const h = startHerzen(spieler.length);
  return {
    spieler: spieler.map((s) => ({ ...s, herzen: h, weg: false })),
    runde: 0, fragen, phase: 'kabine', dran: spieler[0]?.id ?? '', genannt: [], knallUm: 0, rundeSeit: 0, ballSeit: 0,
  };
}

/** Nächster spielbarer Spieler im Kreis nach `id` (lebend, verbunden). sprung=1 → übernächster. */
export function naechster(z: Zustand, id: string, sprung = 0): string {
  const n = z.spieler.length;
  const start = z.spieler.findIndex((s) => s.id === id);
  const kandidaten: string[] = [];
  for (let k = 1; k <= n; k++) {
    const s = z.spieler[(start + k) % n];
    if (lebt(s) && !s.weg && s.id !== id) kandidaten.push(s.id);
  }
  if (!kandidaten.length) return id;
  return kandidaten[Math.min(sprung, kandidaten.length - 1)];
}

export function starteRunde(z: Zustand, jetzt: number, r: Zufall, starter?: string): Zustand {
  const runde = z.runde + 1;
  if (runde > z.fragen.length || lebende(z).length < 2) return { ...z, phase: 'ende' };
  let dran = starter ?? z.dran;
  const s = z.spieler.find((x) => x.id === dran);
  if (!s || !lebt(s) || s.weg) dran = naechster(z, dran);
  return {
    ...z, runde, phase: 'laeuft', dran, genannt: [], verlierer: undefined,
    knallUm: jetzt + luntenDauer(lebende(z).length, runde, r), rundeSeit: jetzt, ballSeit: jetzt,
  };
}

export type Ereignis =
  | { art: 'pass'; von: string; an: string; idx: number; steil: boolean; uebersprungen?: string }
  | { art: 'fehler'; von: string; pruefung: Pruefung }
  | { art: 'leergespielt'; von: string; idx: number }
  | { art: 'knall'; verlierer: string; raus: boolean }
  | { art: 'ignoriert'; grund: string };

/** Eine Antwort vom Spieler `von`. Der Server ruft das auf; nur wer dran ist, zählt. */
export function antworte(z: Zustand, frage: Frage, ix: Index, von: string, text: string, jetzt: number): { z: Zustand; e: Ereignis } {
  if (z.phase !== 'laeuft') return { z, e: { art: 'ignoriert', grund: 'keine Runde' } };
  if (von !== z.dran) return { z, e: { art: 'ignoriert', grund: 'nicht dran' } };
  if (jetzt >= z.knallUm) return { z, e: { art: 'ignoriert', grund: 'zu spät' } };
  const genannt = new Set(z.genannt.map((g) => g.idx));
  const p = pruefe(ix, text, genannt);
  if (p.art !== 'richtig') return { z, e: { art: 'fehler', von, pruefung: p } };
  return nimmAntwort(z, frage, von, p.idx, jetzt);
}

/** Antwort per Index (nach Auswahl bei mehrdeutigem Namen). */
export function nimmAntwort(z: Zustand, frage: Frage, von: string, idx: number, jetzt: number): { z: Zustand; e: Ereignis } {
  if (z.phase !== 'laeuft' || von !== z.dran) return { z, e: { art: 'ignoriert', grund: 'nicht dran' } };
  if (z.genannt.some((g) => g.idx === idx)) return { z, e: { art: 'fehler', von, pruefung: { art: 'doppelt', idx } } };
  const steil = (frage.antworten[idx]?.etwa_1_von ?? 0) >= STEILPASS_AB;
  const genannt = [...z.genannt, { idx, von, um: jetzt, steil }];
  if (genannt.length >= frage.antworten.length) {
    return { z: { ...z, genannt, phase: 'leer' }, e: { art: 'leergespielt', von, idx } };
  }
  const n = lebende(z).filter((s) => !s.weg).length;
  // Steilpass: Nächster wird übersprungen. Bei zwei Spielern geht das nicht – dann halbe Mindestzeit.
  const sprung = steil && n > 2 ? 1 : 0;
  const an = naechster(z, von, sprung);
  const uebersprungen = sprung ? naechster(z, von, 0) : undefined;
  const knallUm = Math.max(z.knallUm, jetzt + mindestzeit(n, steil));
  return { z: { ...z, genannt, dran: an, knallUm, ballSeit: jetzt }, e: { art: 'pass', von, an, idx, steil, uebersprungen } };
}

/** Zeit läuft. Gibt bei Knall das Ereignis zurück. */
export function tick(z: Zustand, jetzt: number): { z: Zustand; e?: Ereignis } {
  if (z.phase !== 'laeuft' || jetzt < z.knallUm) return { z };
  const spieler = z.spieler.map((s) => (s.id === z.dran ? { ...s, herzen: s.herzen - 1 } : s));
  const v = spieler.find((s) => s.id === z.dran)!;
  return { z: { ...z, spieler, phase: 'knall', verlierer: z.dran }, e: { art: 'knall', verlierer: z.dran, raus: v.herzen <= 0 } };
}

/** Wer die nächste Runde anfängt: der Verlierer, wenn er noch lebt, sonst der Nächste. */
export function naechsteRunde(z: Zustand, jetzt: number, r: Zufall): Zustand {
  const v = z.verlierer ?? z.dran;
  const vs = z.spieler.find((s) => s.id === v);
  const starter = vs && lebt(vs) && !vs.weg ? v : naechster(z, v);
  return starteRunde(z, jetzt, r, starter);
}

/** Verbindung weg / wieder da. Ist der Ball beim Weggegangenen, geht er weiter (mit Mindestzeit). */
export function setzeWeg(z: Zustand, id: string, weg: boolean, jetzt: number): Zustand {
  let neu: Zustand = { ...z, spieler: z.spieler.map((s) => (s.id === id ? { ...s, weg } : s)) };
  if (weg && neu.phase === 'laeuft' && neu.dran === id) {
    const an = naechster(neu, id);
    neu = { ...neu, dran: an, knallUm: Math.max(neu.knallUm, jetzt + mindestzeit(lebende(neu).length, false)), ballSeit: jetzt };
  }
  return neu;
}

/** Was ein Handy sehen darf: kein Knallzeitpunkt. */
export function sicht(z: Zustand) {
  const { knallUm: _k, ...rest } = z;
  return rest;
}
