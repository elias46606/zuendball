// Nachrichten zwischen Spielleiter (später: Server) und Handy. Das Handy bekommt nie den Knallzeitpunkt
// und nie die Antwortliste – nur, was gerade passiert.
import type { Stufe, Art } from './logik/typen';

export type Seltenheit = 'gewoehnlich' | 'selten' | 'extrem';
export const seltenheit = (etwa1von: number): Seltenheit => (etwa1von >= 12 ? 'extrem' : etwa1von >= 5 ? 'selten' : 'gewoehnlich');

export interface SpielerInfo { id: string; name: string; herzen: number; herzenMax: number; weg: boolean }

export type AnHandy =
  | { t: 'runde'; runde: number; von: number; frage: { text: string; stufe: Stufe; art: Art; anzahl: number }; dran: string; grundSek: number; spieler: SpielerInfo[] }
  | { t: 'tippt'; id: string; text: string }
  | { t: 'pass'; von: string; an: string; name: string; etwa1von: number; steil: boolean; uebersprungen?: string; spruch: string }
  | { t: 'fehler'; id: string; text: string; grund: 'doppelt' | 'passtnicht' | 'unbekannt' | 'meinstdu' | 'mehrdeutig' | 'leer';
      vorschlag?: string; kandidaten?: { idx: number; name: string; schon: boolean }[]; wer?: string; spruch: string }
  | { t: 'knall'; verlierer: string; raus: boolean; spruch: string; rausSpruch?: string; nochMoeglich: string[]; spieler: SpielerInfo[] }
  | { t: 'leer'; von: string; name: string; spruch: string }
  | { t: 'ende'; sieger: string[]; spruch: string; spieler: SpielerInfo[] };

export type VomHandy =
  | { t: 'antwort'; text: string }
  | { t: 'wahl'; idx: number }
  | { t: 'tippe'; text: string };
