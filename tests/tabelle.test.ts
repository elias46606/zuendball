import { describe, expect, it } from 'vitest';
import { FRAGEN, NAMEN } from '../shared/daten';
import { fuehrung, kalenderwoche, punkteFuer, tabellenName, tagBerlin, tagDavor, tagesFragen, truppenPokale, werteTag, type TruppenTag } from '../shared/tag';

const DATUM = '2026-12-18';

describe('Tagesaufgabe nachrechnen', () => {
  const fr = tagesFragen(DATUM, FRAGEN);
  const voll = fr.map((f) => { const i = f.antworten.length - 1; return { id: f.id, text: f.antworten[i].name, idx: i }; });

  it('zählt richtige Antworten mit denselben Punkten wie das Handy', () => {
    const w = werteTag(DATUM, FRAGEN, NAMEN, voll);
    if ('fehler' in w) throw new Error(w.fehler);
    const soll = fr.reduce((s, f) => s + punkteFuer(f.antworten[f.antworten.length - 1].etwa_1_von), 0);
    expect(w.punkte).toBe(soll);
    expect(w.antworten.every((a) => a && a.punkte >= 100)).toBe(true);
  });

  it('abgepfiffene Fragen geben 0', () => {
    const w = werteTag(DATUM, FRAGEN, NAMEN, [null, null, null, null, null]);
    expect(w).toEqual({ punkte: 0, antworten: [null, null, null, null, null] });
  });

  it('erfundener Index zum Text zählt nicht (Text muss die Antwort treffen)', () => {
    const f = fr[0];
    const selten = f.antworten.reduce((b, a, i) => (a.etwa_1_von > f.antworten[b].etwa_1_von ? i : b), 0);
    const haeufig = f.antworten.reduce((b, a, i) => (a.etwa_1_von < f.antworten[b].etwa_1_von ? i : b), 0);
    const e = [...voll];
    e[0] = { id: f.id, text: f.antworten[haeufig].name, idx: selten };
    const w = werteTag(DATUM, FRAGEN, NAMEN, e);
    if ('fehler' in w) throw new Error(w.fehler);
    expect(w.antworten[0]).toBeNull();
    e[0] = { id: f.id, text: 'Quatschname Xyz', idx: selten };
    const w2 = werteTag(DATUM, FRAGEN, NAMEN, e);
    if ('fehler' in w2) throw new Error(w2.fehler);
    expect(w2.antworten[0]).toBeNull();
  });

  it('Tippfehler und „meinst du“ zählen wie im Handy', () => {
    const e = [...voll];
    const f = fr.find((x) => x.art === 'person')!;
    const i = fr.indexOf(f);
    const a = f.antworten.findIndex((x) => x.name.length > 8);
    if (a < 0) return;
    const name = f.antworten[a].name;
    e[i] = { id: f.id, text: name.slice(0, -1) + (name.endsWith('e') ? 'a' : 'e'), idx: a };
    const w = werteTag(DATUM, FRAGEN, NAMEN, e);
    if ('fehler' in w) throw new Error(w.fehler);
    expect(w.antworten[i]?.idx).toBe(a);
  });

  it('andere Fragen (alte Seite) → Fehler', () => {
    const e = [...voll];
    e[2] = { ...e[2]!, id: 'gibts-nicht' };
    expect(werteTag(DATUM, FRAGEN, NAMEN, e)).toEqual({ fehler: 'fragen' });
    expect(werteTag(DATUM, FRAGEN, NAMEN, voll.slice(0, 3))).toEqual({ fehler: 'form' });
    expect(werteTag(DATUM, FRAGEN, NAMEN, 'x')).toEqual({ fehler: 'form' });
  });
});

describe('Kalender', () => {
  it('Tag in deutscher Zeit', () => {
    expect(tagBerlin(Date.UTC(2026, 11, 18, 22, 59))).toBe('2026-12-18');
    expect(tagBerlin(Date.UTC(2026, 11, 18, 23, 1))).toBe('2026-12-19');
    expect(tagBerlin(Date.UTC(2026, 6, 1, 21, 59))).toBe('2026-07-01');
    expect(tagBerlin(Date.UTC(2026, 6, 1, 22, 1))).toBe('2026-07-02');
  });
  it('Kalenderwochen nach ISO', () => {
    expect(kalenderwoche('2026-12-18')).toMatchObject({ jahr: 2026, kw: 51, montag: '2026-12-14' });
    expect(kalenderwoche('2027-01-01')).toMatchObject({ jahr: 2026, kw: 53 });
    expect(kalenderwoche('2026-01-01')).toMatchObject({ jahr: 2026, kw: 1, montag: '2025-12-29' });
    expect(tagDavor('2026-03-01')).toBe('2026-02-28');
  });
});

describe('Pokale der Truppe', () => {
  const t = (datum: string, wer: string, punkte: number, selten = 1, seltenName = ''): TruppenTag => ({ datum, wer, punkte, selten, seltenName });
  const tage = [
    // KW 49 (30.11.–6.12.): A gewinnt
    t('2026-11-30', 'A', 900), t('2026-11-30', 'B', 800), t('2026-12-01', 'A', 500, 240, 'Patrik Andersson'),
    // KW 50: Gleichstand A und B
    t('2026-12-07', 'A', 1000), t('2026-12-08', 'B', 1000),
    // KW 51 läuft (heute 18.12.): kein Pokal
    t('2026-12-14', 'B', 3000),
    // November: nur A und B, B allein am 2.11. (KW 45, nur einer → kein Wochenpokal)
    t('2026-11-02', 'B', 5000, 30, 'Rudi Völler'),
  ];
  const p = truppenPokale(tage, '2026-12-18');
  it('Wochenpokal nur für abgeschlossene Wochen mit mindestens zwei Leuten, Gleichstand für beide', () => {
    const wochen = p.filter((x) => x.art === 'woche').map((x) => `${x.zeit}:${x.wer}`);
    expect(wochen.sort()).toEqual(['KW 49:A', 'KW 50:A', 'KW 50:B']);
  });
  it('Monatsschale und Seltenheits-Wimpel nur für abgeschlossene Monate', () => {
    expect(p.filter((x) => x.art === 'monat').map((x) => `${x.zeit}:${x.wer}`)).toEqual(['November:B']);
    expect(p.filter((x) => x.art === 'selten').map((x) => `${x.zeit}:${x.wer}:${x.selten}:${x.name}`)).toEqual(['November:B:30:Rudi Völler']);
  });
  it('Führung in der laufenden Woche', () => {
    expect(fuehrung(tage, '2026-12-18', 'woche')).toEqual({ kw: 51, liste: [['B', 3000]] });
    expect(fuehrung(tage, '2026-12-18', 'monat').liste[0]).toEqual(['B', 4000]);
  });
});

describe('Spitznamen in Tabellen', () => {
  it('lässt normale Namen durch', () => {
    for (const n of ['Jule', 'Kevin aus Kiel', 'Libero_86', 'Opa Gerd', 'Jürgen', "D'Artagnan", 'Jude', 'Siegfried', 'Heiko 1988'])
      expect(tabellenName(n, 'X')).toBe(n);
  });
  it('ersetzt Schimpfwörter, Sonderzeichen und zu Lange', () => {
    for (const n of ['F1ck dich', 'Hurensohn', 'Hitler', 'SS 88', 'a', 'Name<script>', 'Viel zu langer Spitzname', '', 42])
      expect(tabellenName(n, 'Ersatz')).toBe('Ersatz');
  });
});
