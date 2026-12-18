// Nachrichten zwischen Server (bzw. Übungs-Spielleiter) und Handy. Das Handy bekommt nie den Knallzeitpunkt
// und nie die Antwortliste – nur, was gerade passiert.
import type { Stufe, Art } from './logik/typen';
import type { Aussehen } from '../src/art/figure';

export type Seltenheit = 'gewoehnlich' | 'selten' | 'extrem';
export const seltenheit = (etwa1von: number): Seltenheit => (etwa1von >= 12 ? 'extrem' : etwa1von >= 5 ? 'selten' : 'gewoehnlich');

export interface SpielerInfo {
  id: string; name: string; herzen: number; herzenMax: number; weg: boolean; figur: number; bot: boolean; /** selbst gebaute Figur, sonst gilt figur */ aussehen?: Aussehen;
  /** Bank: auf wen getippt wird (für die laufende/nächste Runde), richtige Tipps, Comeback schon verbraucht */
  tipp?: string; treffer?: number; zurueckGenutzt?: boolean;
}
/** Bank: so viele richtige Tipps bringen einmal pro Spiel mit einem Herz zurück. */
export const TREFFER_FUER_COMEBACK = 3;
/** Reaktionen von der Bank (Text, keine Emojis). */
export const REAKTIONEN = ['Schiri!', 'Uiuiui', 'Knapp!', 'Hahaha', 'Weiter so', 'Abseits!', 'Oha', 'Pfeif ab!', 'Bravo'] as const;

/** Spielbericht nach dem Abpfiff, im Stil der Lokalzeitung. */
export interface Bericht {
  ueberschrift: string; runden: number;
  /** Platzierung: wer zuletzt rausflog, steht weiter oben; gleiche Herzen = gleicher Platz */
  rangfolge: { id: string; platz: number }[];
  seltenste?: { antwort: string; von: string; etwa1von: number; frage: string };
  peinlich?: string;
  steil?: { name: string; n: number };
  var: number;
}

/** Eigene Frage, wie sie vom Handy kommt: Antworten mit Schreibweisen (erste ist der Name). */
export interface EigeneFrage { text: string; antworten: string[][] }
export type EigeneModus = 'aus' | 'mix' | 'nur';
export const EIGENE_MAX = { fragen: 40, antworten: 150, schreibweisen: 6, text: 90, antwort: 40 };
export interface KabinenPlatz { id: string; name: string; figur: number; bot: boolean; verbunden: boolean; zuschauer: boolean; aussehen?: Aussehen }
export type RaumPhase = 'kabine' | 'spiel' | 'ende';

export type AnHandy =
  | { t: 'willkommen'; id: string; token: string; code: string }
  | { t: 'abgelehnt'; grund: 'unbekannt' | 'voll'; text: string }
  | { t: 'kabine'; code: string; phase: RaumPhase; chef: string; leute: KabinenPlatz[]; stand?: { runde: number; von: number };
      /** eigene Fragen im Raum (vom Chef) */ eigene?: { anzahl: number; modus: EigeneModus; von: string } }
  | { t: 'anpfiff'; spiel: number; spieler: SpielerInfo[] }
  | { t: 'runde'; spiel: number; runde: number; von: number; frage: { text: string; stufe: Stufe; art: Art; anzahl: number }; dran: string; grundSek: number;
      spieler: SpielerInfo[]; /** nur beim Wiederkommen mitten in der Runde */ nachholen?: { genannt: string[]; seitMs: number } }
  | { t: 'tippt'; id: string; text: string }
  | { t: 'pass'; von: string; an: string; name: string; etwa1von: number; steil: boolean; uebersprungen?: string; spruch: string; /** per VAR anerkannt */ var?: boolean }
  /** VAR: unbekannte Antwort, die anderen dürfen „Gilt!“ tippen. offen=false: vorbei (Ball weg, Knall, neue Antwort). */
  | { t: 'var'; id: string; text: string; noetig: number; stimmen: number; offen: boolean; nr: number }
  | { t: 'reaktion'; id: string; r: number }
  | { t: 'zurueck'; id: string; spruch: string; spieler: SpielerInfo[] }
  /** Ball springt weiter, weil der Spieler die Verbindung verloren hat. */
  | { t: 'weiter'; von: string; an: string }
  | { t: 'fehler'; id: string; text: string; grund: 'doppelt' | 'passtnicht' | 'unbekannt' | 'meinstdu' | 'mehrdeutig' | 'leer';
      vorschlag?: string; kandidaten?: { idx: number; name: string; schon: boolean }[]; wer?: string; spruch: string }
  | { t: 'knall'; verlierer: string; raus: boolean; spruch: string; rausSpruch?: string; nochMoeglich: string[]; spieler: SpielerInfo[] }
  | { t: 'leer'; von: string; name: string; spruch: string }
  | { t: 'leute'; spieler: SpielerInfo[] }
  | { t: 'ende'; sieger: string[]; spruch: string; spieler: SpielerInfo[]; bericht: Bericht };

export type VomHandy =
  | { t: 'hallo'; name: string; token?: string; aussehen?: Aussehen }
  | { t: 'bot' }
  | { t: 'botweg'; id: string }
  | { t: 'anpfiff' }
  | { t: 'kabine' }
  | { t: 'tschuess' }
  | { t: 'antwort'; text: string }
  | { t: 'wahl'; idx: number }
  | { t: 'tippe'; text: string }
  | { t: 'gilt'; nr: number }
  | { t: 'tipp'; auf: string }
  | { t: 'reaktion'; r: number }
  | { t: 'nochmal' }
  | { t: 'eigene'; fragen: EigeneFrage[]; modus: EigeneModus };

/** Raumcodes: vier Buchstaben, ohne I und O (Verwechslung mit 1 und 0). */
export const CODE_ZEICHEN = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export const istCode = (s: string) => /^[A-HJ-NP-Z]{4}$/.test(s);
/** Truppen-Code: fünf Buchstaben (anders als Raumcodes), Link /t/CODE */
export const istTruppenCode = (s: string) => /^[A-HJ-NP-Z]{5}$/.test(s);
