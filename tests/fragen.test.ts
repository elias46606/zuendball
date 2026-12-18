import { describe, it, expect } from 'vitest';
import { FRAGEN, NAMEN } from '../shared/daten';
import { baueIndex, pruefe } from '../shared/logik/erkennen';
import { nachnamen } from '../shared/logik/text';

// Jede Antwort muss sich mit ihrem vollen Namen nennen lassen, sonst wäre sie im Spiel unerreichbar.
describe('Fragenkatalog', () => {
  it('hat Quellen, Stichtag und keine doppelten Kennungen', () => {
    expect(new Set(FRAGEN.map((f) => f.id)).size).toBe(FRAGEN.length);
    for (const f of FRAGEN) {
      expect(f.quellen.length, f.id).toBe(2);
      expect(f.quellen.every((q) => q.revision > 0), f.id).toBe(true);
      expect(f.stichtag, f.id).toMatch(/^\d{4}-\d\d-\d\d$/);
      expect(f.antworten.length, f.id).toBeGreaterThanOrEqual(4);
      expect(new Set(f.antworten.map((a) => a.qid)).size, f.id).toBe(f.antworten.length);
    }
  });

  it('Deutschland-Bezug rund ein Drittel bis 45 % (Wunsch 2026-12-18: mehr international)', () => {
    const de = FRAGEN.filter((f) => /deutsch|bundesliga|dfb|ddr|bundestrainer|fußballer(in)? des jahres in deutschland|em 2024|weltmeisterinnen|spieler-(bayern|bvb|hsv|werder|gladbach|eintracht|vfb|arminia|fcn)|supercup|3\. liga|spiel-(bern|cl-finale-(1997|1999|2001|2002|2010|2012|2013|2020|2024))/i.test(f.text + f.id));
    expect(de.length / FRAGEN.length).toBeGreaterThanOrEqual(0.3);
    expect(de.length / FRAGEN.length).toBeLessThanOrEqual(0.45);
  });

  for (const f of FRAGEN) {
    it(`${f.id}: jede Antwort ist mit vollem Namen erreichbar`, () => {
      const ix = baueIndex(f, NAMEN);
      const leer = new Set<number>();
      f.antworten.forEach((a, i) => {
        const p = pruefe(ix, a.name, leer);
        const ok = (p.art === 'richtig' && p.idx === i) || (p.art === 'mehrdeutig' && p.kandidaten.includes(i));
        expect(ok, `${f.id}: „${a.name}“ → ${JSON.stringify(p)}`).toBe(true);
      });
    });
    if (f.art === 'person')
      it(`${f.id}: Nachnamen führen zur Antwort oder zur Auswahl`, () => {
        const ix = baueIndex(f, NAMEN);
        f.antworten.forEach((a, i) => {
          const n = nachnamen(a.name)[0];
          if (!n || n.length < 4) return;
          const p = pruefe(ix, n, new Set());
          const ok = (p.art === 'richtig' && p.idx === i) || (p.art === 'mehrdeutig' && p.kandidaten.includes(i)) || p.art === 'meinstdu';
          expect(ok, `${f.id}: „${n}“ (${a.name}) → ${JSON.stringify(p)}`).toBe(true);
        });
      });
  }
});
