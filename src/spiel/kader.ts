// Trikots auf dem Platz: jeder Platz im Raum hat seine eigene Figur (Erkennbarkeit bei zehn Leuten).
// Figur 0–3 sind die aus der Übungsrunde: du, Linus, Jule, Kofi. Keine Signalfarbe in Trikots.
import type { Aussehen } from '../art/figure';

export const A = (x: Partial<Aussehen>): Aussehen => ({
  haut: 1, haar: 'kurz', haarFarbe: 1, bart: 'keiner', brille: 'keine', trikot: '#d8322f', trikot2: '#ffffff', muster: 'uni',
  hose: '#ffffff', stutzen: '#d8322f', stutzen2: '#ffffff', schuhe: '#1d1d1f', nummer: 7, statur: 'normal', groesse: 1, ...x,
});

export const FIGUREN: Aussehen[] = [
  A({ trikot: '#c62f2b', trikot2: '#ffffff', muster: 'streifen', hose: '#1f2a44', stutzen: '#c62f2b', haar: 'kurz', haarFarbe: 2, nummer: 10, schuhe: '#e8455a' }),
  A({ trikot: '#1f5fbf', trikot2: '#ffffff', muster: 'uni', hose: '#ffffff', stutzen: '#1f5fbf', haut: 0, haar: 'locken', haarFarbe: 4, brille: 'rund', nummer: 4, statur: 'schmal', groesse: 0.96 }),
  A({ trikot: '#f2c230', trikot2: '#1f2a44', muster: 'schaerpe', hose: '#1f2a44', stutzen: '#f2c230', stutzen2: '#1f2a44', haut: 2, haar: 'zopf', haarFarbe: 0, nummer: 8, groesse: 0.94, schuhe: '#f4f4f0' }),
  A({ trikot: '#1b8a4a', trikot2: '#ffffff', muster: 'ringel', hose: '#ffffff', stutzen: '#1b8a4a', haut: 4, haar: 'iro', haarFarbe: 0, nummer: 9, statur: 'kraeftig', groesse: 1.06, schuhe: '#2b6fd6' }),
  A({ trikot: '#7a1f2b', trikot2: '#e9d9b0', muster: 'haelfte', hose: '#e9d9b0', stutzen: '#7a1f2b', haut: 3, haar: 'vokuhila', haarFarbe: 1, bart: 'schnauzer', nummer: 6, groesse: 1.02 }),
  A({ trikot: '#f4f4f0', trikot2: '#1d1d1f', muster: 'streifen', hose: '#1d1d1f', stutzen: '#f4f4f0', stutzen2: '#1d1d1f', haut: 1, haar: 'glatze', haarFarbe: 0, bart: 'vollbart', nummer: 5, statur: 'kraeftig', groesse: 1.04 }),
  A({ trikot: '#e87722', trikot2: '#1f2a44', muster: 'uni', hose: '#1f2a44', stutzen: '#e87722', haut: 5, haar: 'kurz', haarFarbe: 0, brille: 'sport', nummer: 11, groesse: 0.98, schuhe: '#f4f4f0' }),
  A({ trikot: '#5d8fd6', trikot2: '#ffffff', muster: 'ringel', hose: '#1f2a44', stutzen: '#ffffff', stutzen2: '#5d8fd6', haut: 0, haar: 'scheitel', haarFarbe: 3, nummer: 2, statur: 'schmal', groesse: 0.95 }),
  A({ trikot: '#2b2b2f', trikot2: '#d8322f', muster: 'schaerpe', hose: '#2b2b2f', stutzen: '#2b2b2f', stutzen2: '#d8322f', haut: 2, haar: 'locken', haarFarbe: 1, bart: 'stoppel', nummer: 3, groesse: 1.03 }),
  A({ trikot: '#0f6e6a', trikot2: '#f5e7b8', muster: 'haelfte', hose: '#f5e7b8', stutzen: '#0f6e6a', haut: 3, haar: 'zopf', haarFarbe: 2, nummer: 14, groesse: 0.97, schuhe: '#c62f2b' }),
];

export const figur = (i: number): Aussehen => FIGUREN[((i % FIGUREN.length) + FIGUREN.length) % FIGUREN.length];

/** Gleiche Trikots auf dem Platz vermeiden: Wer dieselbe Trikotfarbe trägt wie jemand vor ihm, bekommt die erste noch freie Trikotfarbe ab seinem Platz
 *  (Kopf, Frisur und Nummer bleiben). Reihenfolge = Platzreihenfolge, damit alle Handys dasselbe sehen. */
export function entdoppeln(leute: Array<{ figur: number; aussehen?: Aussehen }>): Aussehen[] {
  const schluessel = (a: Aussehen) => a.trikot; // Hauptfarbe zählt: Grün gestreift und Grün geringelt sind auf dem Handy kaum zu unterscheiden
  const gesehen = new Set<string>();
  return leute.map((x) => {
    let a = x.aussehen ?? figur(x.figur);
    if (gesehen.has(schluessel(a))) {
      // erste freie Platzfarbe ab dem eigenen Platz (auch ein Bot kann dieselbe Farbe haben wie ein Mensch vor ihm)
      let p = figur(x.figur);
      for (let k = 0; k < FIGUREN.length && gesehen.has(p.trikot); k++) p = figur(x.figur + k);
      a = { ...a, trikot: p.trikot, trikot2: p.trikot2, muster: p.muster, hose: p.hose, stutzen: p.stutzen, stutzen2: p.stutzen2 };
    }
    gesehen.add(schluessel(a));
    return a;
  });
}
