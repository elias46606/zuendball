import { describe, it, expect } from 'vitest';
import { FRAGEN, NAMEN } from '../shared/daten';
import { simuliere } from '../shared/logik/simulation';
import { SPRUECHE } from '../shared/sprueche';

describe('1.000 simulierte Partien', () => {
  it('2–10 Spieler: keine hängt, am Ende bleibt genau einer übrig', () => {
    const dauer5: number[] = [];
    for (let i = 0; i < 1000; i++) {
      const n = 2 + (i % 9);
      const s = simuliere(FRAGEN, NAMEN, n, i + 1);
      expect(s.uebrig).toBe(1);
      if (n === 5) dauer5.push(s.dauer);
    }
    dauer5.sort((a, b) => a - b);
    const median = dauer5[Math.floor(dauer5.length / 2)] / 60000;
    console.log(`Median bei 5 Spielern: ${median.toFixed(1)} min (n=${dauer5.length})`);
    expect(median).toBeGreaterThanOrEqual(6);
    expect(median).toBeLessThanOrEqual(12);
  }, 120000);
});

describe('Sprüche', () => {
  it('mindestens 15 Varianten je Situation, keine doppelt', () => {
    for (const [k, v] of Object.entries(SPRUECHE)) {
      expect(v.length, k).toBeGreaterThanOrEqual(15);
      expect(new Set(v).size, k).toBe(v.length);
    }
  });
});
