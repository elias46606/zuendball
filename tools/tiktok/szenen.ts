// Drehbücher der TikTok-Kurzfilme. Zeiten in Sekunden. Antworten und Seltenheit („etwa 1 von N“) aus data/fragen.json.
import type { Pose } from '../../src/art/figure';

export interface Szene {
  stufe: string; frage: string; dauer: number;
  leute: Array<{ figur: number; x: number; y: number; s: number }>; // Füße bei (x, y), s = Maßstab
  start: number;                                                      // wer den Ball zuerst hat
  paesse: Array<{ t0: number; t1: number; von: number; nach: number; steil?: boolean }>;
  sprueche: Array<{ wer: number; t0: number; t1: number; text: string; marke?: { t: number; art: 'passt' | 'doppelt' | 'steil' | 'frage'; text: string; klein?: string } }>;
  posen: Array<[number, number, number, Pose]>;                       // [ab, bis, wer, Pose]
  nerv: Array<[number, number]>;                                      // [ab, Nervosität 0–3]
  kamera: Array<[number, number, number, number, number?]>;           // [ab, Maßstab, x, y, Fahrtdauer]
  knall: number; opfer: number;
  pointe: { t: number; text: string };
  endeT: number; ende: string;
}

const HINTEN_L = { x: 136, y: 404, s: 0.8 }, HINTEN_R = { x: 228, y: 404, s: 0.8 };
const VORNE_L = { x: 80, y: 515, s: 1 }, VORNE_R = { x: 272, y: 515, s: 1 };

export const SZENEN: Record<string, Szene> = {
  // Wer doppelt nennt, fliegt: „Neuer“ war schon.
  neuer: {
    stufe: 'Stammtisch', frage: 'Nenn einen deutschen Weltmeister von 2014', dauer: 11.5,
    leute: [{ figur: 1, ...HINTEN_L }, { figur: 2, ...HINTEN_R }, { figur: 3, ...VORNE_R }, { figur: 5, ...VORNE_L }],
    start: 0,
    paesse: [{ t0: 0.9, t1: 1.3, von: 0, nach: 1 }, { t0: 1.95, t1: 2.35, von: 1, nach: 2 }, { t0: 3.0, t1: 3.4, von: 2, nach: 3 }],
    sprueche: [
      { wer: 0, t0: 0.3, t1: 1.2, text: 'Neuer!', marke: { t: 0.55, art: 'passt', text: 'passt' } },
      { wer: 1, t0: 1.4, t1: 2.25, text: 'Lahm!', marke: { t: 1.6, art: 'passt', text: 'passt' } },
      { wer: 2, t0: 2.45, t1: 3.3, text: 'Götze!', marke: { t: 2.65, art: 'passt', text: 'passt' } },
      { wer: 3, t0: 3.95, t1: 4.6, text: 'Äh …' },
      { wer: 3, t0: 4.7, t1: 5.75, text: 'Neuer!', marke: { t: 5.0, art: 'doppelt', text: 'war schon' } },
      { wer: 3, t0: 5.95, t1: 7.0, text: 'Manuel Neuer?', marke: { t: 6.4, art: 'doppelt', text: 'war schon' } },
    ],
    posen: [[3.5, 7.0, 3, 'panik']],
    nerv: [[0, 1], [2.4, 2], [3.6, 3]],
    kamera: [[0, 1.1, 180, 380], [3.45, 1.4, 105, 335], [6.98, 1.08, 150, 360, 0.2]],
    knall: 7.0, opfer: 3,
    pointe: { t: 8.0, text: 'Neuer war schon.' },
    endeT: 9.3, ende: 'Wer doppelt nennt, fliegt.',
  },
  // Seltene Antwort = Steilpass: der Ball fliegt über den Nächsten hinweg.
  igor: {
    stufe: 'Kenner', frage: 'Nenn einen Sieger des<br>Ballon\u00a0d’Or', dauer: 11,
    leute: [{ figur: 4, ...VORNE_L }, { figur: 2, ...HINTEN_L }, { figur: 1, ...HINTEN_R }, { figur: 3, ...VORNE_R }],
    start: 0,
    paesse: [{ t0: 0.9, t1: 1.3, von: 0, nach: 1 }, { t0: 1.95, t1: 2.35, von: 1, nach: 2 }, { t0: 3.35, t1: 4.15, von: 2, nach: 0, steil: true }],
    sprueche: [
      { wer: 0, t0: 0.3, t1: 1.2, text: 'Messi!', marke: { t: 0.55, art: 'passt', text: 'passt' } },
      { wer: 1, t0: 1.4, t1: 2.25, text: 'CR7!', marke: { t: 1.6, art: 'passt', text: 'passt' } },
      { wer: 2, t0: 2.45, t1: 3.95, text: 'Igor Belanow.', marke: { t: 2.95, art: 'steil', text: 'Steilpass!', klein: 'etwa 1 von 17' } },
      { wer: 3, t0: 3.5, t1: 4.3, text: 'Wer?' },
      { wer: 0, t0: 4.45, t1: 5.0, text: 'Äh …' },
      { wer: 0, t0: 5.1, t1: 6.2, text: '… Messi?', marke: { t: 5.5, art: 'doppelt', text: 'war schon' } },
    ],
    posen: [[4.2, 6.2, 0, 'panik']],
    nerv: [[0, 1], [2.4, 2], [4.1, 3]],
    kamera: [[0, 1.1, 180, 380], [2.5, 1.3, 228, 250], [3.35, 1.05, 180, 360, 0.6], [4.15, 1.4, 105, 335], [6.18, 1.08, 150, 360, 0.2]],
    knall: 6.2, opfer: 0,
    pointe: { t: 7.2, text: 'Wer Igor kennt,<br>spielt weiter.' },
    endeT: 8.6, ende: 'Je seltener die Antwort, desto weiter fliegt der Ball.',
  },
  // Nur der Abspann (zum Anhängen an das KI-Video, Ton kommt von dort)
  schluss: {
    stufe: '', frage: '', dauer: 3, leute: [{ figur: 0, x: -200, y: 500, s: 1 }], start: 0, paesse: [], sprueche: [], posen: [],
    nerv: [[0, 1]], kamera: [[0, 1, 180, 330]], knall: 99, opfer: 0, pointe: { t: 99, text: '' },
    endeT: 0, ende: 'Wer ihn beim Knall hat, fliegt.',
  },
};
