/** frei = eigene Frage ohne Namensdatenbank (auch ohne Fußball). */
export type Art = 'person' | 'verein' | 'land' | 'stadion' | 'frei';
export type Stufe = 'stammtisch' | 'kenner' | 'nerd';

export interface Antwort {
  qid: string;
  name: string;
  varianten: string[];
  sprachversionen: number;
  bekanntheit: number;
  /** Vorläufige Schätzung: etwa jeder N-te kommt drauf. */
  etwa_1_von: number;
}

export interface Frage {
  id: string;
  text: string;
  stufe: Stufe;
  art: Art;
  hinweis: string;
  stichtag: string;
  quellen: { site: string; seite: string; revision: number }[];
  antworten: Antwort[];
}

export type Namen = Partial<Record<Art, string[]>>;
