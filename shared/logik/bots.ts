import type { Frage, Namen } from './typen';
import type { Zufall } from './zufall';

export interface BotProfil {
  /** 0–1: wie tief das Wissen reicht (welche Seltenheit noch einfällt). */
  wissen: number;
  /** Mittlere Bedenkzeit in ms. */
  denken: number;
  /** ms pro Buchstabe. */
  tippen: number;
  /** Wahrscheinlichkeit für einen Fehlversuch (doppelt / passt nicht / Tippfehler). */
  patzer: number;
}

export interface BotZug { denkzeit: number; text: string; tippzeit: number }

/**
 * Was ein Bot als Nächstes eintippt. Kennt die Antwortliste – das ist nur offline erlaubt,
 * online laufen Bots auf dem Server.
 */
export function botZug(frage: Frage, namen: Namen, genannt: ReadonlySet<number>, p: BotProfil, r: Zufall, versuch = 0): BotZug {
  const offen = frage.antworten.map((a, i) => ({ a, i })).filter(({ i }) => !genannt.has(i));
  // Je mehr schon genannt ist, desto länger dauert's.
  const druck = 1 + genannt.size / Math.max(4, frage.antworten.length) * 1.4;
  let text: string;
  const patzer = r() < p.patzer + versuch * 0.1;
  if (patzer && r() < 0.4 && genannt.size) {
    const g = [...genannt];
    text = frage.antworten[g[Math.floor(r() * g.length)]].name; // war schon
  } else if (patzer && r() < 0.5) {
    const pool = namen[frage.art] ?? [];
    text = pool.length ? pool[Math.floor(r() * pool.length)] : 'Keine Ahnung'; // passt meist nicht
  } else {
    // Gewicht: Bekanntheit, abgeschwächt durch Wissen
    const gew = offen.map(({ a }) => Math.pow(a.bekanntheit, 3 - 2.5 * p.wissen));
    let x = r() * gew.reduce((s, g) => s + g, 0);
    let wahl = offen[0];
    for (let k = 0; k < offen.length; k++) { x -= gew[k]; if (x <= 0) { wahl = offen[k]; break; } }
    const a = wahl?.a;
    if (!a) text = 'Keine Ahnung';
    else {
      // Bots tippen gern nur den Nachnamen
      const teile = a.name.split(' ');
      text = frage.art === 'person' && teile.length > 1 && r() < 0.6 ? teile[teile.length - 1] : a.name;
      if (r() < 0.12 && text.length > 6) { const k = 1 + Math.floor(r() * (text.length - 2)); text = text.slice(0, k) + text[k + 1] + text[k] + text.slice(k + 2); }
    }
  }
  const denkzeit = Math.round(p.denken * druck * (0.5 + r()));
  return { denkzeit, text, tippzeit: Math.round(text.length * p.tippen * (0.8 + r() * 0.4)) };
}
