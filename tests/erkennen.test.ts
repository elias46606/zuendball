import { describe, it, expect } from 'vitest';
import { FRAGEN, NAMEN, frageNach } from '../shared/daten';
import { baueIndex, pruefe, vorschlaege, baueVorschlagIndex } from '../shared/logik/erkennen';

const ix = (id: string) => baueIndex(frageNach(id), NAMEN);
const name = (id: string, i: number) => frageNach(id).antworten[i].name;
const leer = new Set<number>();

function richtig(id: string, text: string) {
  const p = pruefe(ix(id), text, leer);
  if (p.art !== 'richtig') throw new Error(`${text}: ${JSON.stringify(p)}`);
  return name(id, p.idx);
}

describe('Daten', () => {
  it('jede Frage hat zwei Quellen, Stichtag und Antworten', () => {
    expect(FRAGEN.length).toBeGreaterThanOrEqual(50);
    for (const f of FRAGEN) {
      expect(f.quellen).toHaveLength(2);
      expect(f.stichtag).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(f.antworten.length).toBeGreaterThanOrEqual(4);
      for (const a of f.antworten) expect(a.name).toBeTruthy();
    }
  });
});

describe('Antworten erkennen', () => {
  it('voller Name, Nachname, ohne Akzent, kleiner Tippfehler', () => {
    expect(richtig('wm2014-kader', 'Thomas Müller')).toBe('Thomas Müller');
    expect(richtig('wm2014-kader', 'mueller')).toBe('Thomas Müller');
    expect(richtig('wm2014-kader', 'Schweinsteiger')).toBe('Bastian Schweinsteiger');
    expect(richtig('wm2014-kader', 'schwiensteiger')).toBe('Bastian Schweinsteiger');
    expect(richtig('wm2014-kader', 'Ozil')).toBe('Mesut Özil');
    expect(richtig('wm2014-kader', 'boateng')).toBe('Jérôme Boateng');
    expect(richtig('ballon-dor', 'Modric')).toBe('Luka Modrić');
    expect(richtig('ballon-dor', 'van basten')).toBe('Marco van Basten');
    expect(richtig('ballon-dor', 'CR7')).toBe('Cristiano Ronaldo');
    expect(richtig('wm2022-teilnehmer', 'USA')).toBe('Vereinigte Staaten');
    expect(richtig('wm2022-teilnehmer', 'Suedkorea')).toBe('Südkorea');
    expect(richtig('deutsche-meister', 'Schalke')).toBe('FC Schalke 04');
    expect(richtig('deutsche-meister', '1. FC Köln')).toBe('1. FC Köln');
    expect(richtig('deutsche-meister', 'Dortmund')).toBe('Borussia Dortmund');
  });

  it('mehrdeutiger Nachname fragt nach statt still zu wählen', () => {
    const p = pruefe(ix('bl-torschuetzenkoenige'), 'Müller', leer);
    expect(p.art).toBe('mehrdeutig');
    if (p.art === 'mehrdeutig') expect(p.kandidaten.map((i) => name('bl-torschuetzenkoenige', i)).sort()).toEqual(['Dieter Müller', 'Gerd Müller']);
    expect(pruefe(ix('deutsche-meister'), 'Borussia', leer).art).toBe('mehrdeutig');
    expect(pruefe(ix('ballon-dor', ), 'Ronaldo', leer).art).toBe('mehrdeutig');
    expect(richtig('bl-torschuetzenkoenige', 'Gerd Müller')).toBe('Gerd Müller');
  });

  it('doppelt: "war schon"', () => {
    const i = ix('wm2014-kader');
    const p = pruefe(i, 'Neuer', leer);
    if (p.art !== 'richtig') throw new Error();
    expect(pruefe(i, 'Manuel Neuer', new Set([p.idx])).art).toBe('doppelt');
  });

  it('bekannter Name, der nicht passt, ist "passt nicht"; Fantasie ist "unbekannt"', () => {
    expect(pruefe(ix('wm2014-kader'), 'Michael Ballack', leer).art).toBe('passtnicht');
    expect(pruefe(ix('ballon-dor'), 'Thomas Müller', leer).art).toBe('passtnicht');
    expect(pruefe(ix('wm2022-teilnehmer'), 'Italien', leer).art).toBe('passtnicht');
    expect(pruefe(ix('wm2014-kader'), 'Blubberbart', leer).art).toBe('unbekannt');
  });

  it('knapp daneben: "meinst du …?"', () => {
    const p = pruefe(ix('wm2014-kader'), 'Schweinstaiga', leer);
    expect(p.art).toBe('meinstdu');
  });
});

describe('Vorschläge', () => {
  const v = baueVorschlagIndex(NAMEN.person!);
  it('erst ab 3 Buchstaben, höchstens 3', () => {
    expect(vorschlaege(v, 'Kr')).toEqual([]);
    expect(vorschlaege(v, 'Kram').length).toBeGreaterThan(0);
    expect(vorschlaege(v, 'Mül').length).toBeLessThanOrEqual(3);
  });
  it('kommen aus der ganzen Datenbank, nicht nur aus richtigen Antworten', () => {
    const f = frageNach('ballon-dor');
    const richtige = new Set(f.antworten.map((a) => a.name));
    const alle = ['Mül', 'Kra', 'Sch', 'Rob', 'Mar'].flatMap((t) => vorschlaege(v, t));
    expect(alle.some((n) => !richtige.has(n))).toBe(true);
  });
});
