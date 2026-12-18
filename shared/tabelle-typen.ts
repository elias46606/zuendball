// Antworten des Servers für die Bestenliste (Server und Handy).
import type { Aussehen } from '../src/art/figure';

export interface WeltZeile { name: string; schal: [string, string] | null; punkte: number; tage?: number; ich?: boolean }
export interface WeltListe { art: 'heute' | 'ewig'; datum: string; anzahl: number; oben: WeltZeile[]; ich: (WeltZeile & { platz: number }) | null; prozent: number | null }
export interface WeltErgebnis { platz: number; von: number; prozent: number; doppelt?: boolean }

export interface TruppenZeile { name: string; aussehen: Aussehen | null; tage: number; punkte: number; pokale: string[]; ich: boolean }
export interface TruppenStand {
  code: string; drin: boolean; mitglieder: TruppenZeile[];
  woche: { kw: number; name: string; punkte: number } | null;
  neu: { art: string; name: string; zeit: string; punkte: number; selten?: number; antwort?: string } | null;
}
export interface MeineTruppe {
  woche: number; monat: number; selten: { selten: number; name: string; zeit: string } | null;
  monatLaeuft: { fuehrer: string; rueckstand: number; ichVorn: boolean } | null;
}

