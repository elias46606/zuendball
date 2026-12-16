import { describe, it, expect } from 'vitest';
import { frageNach, NAMEN } from '../shared/daten';
import { baueIndex } from '../shared/logik/erkennen';
import { neuesSpiel, starteRunde, antworte, tick, naechsteRunde, setzeWeg, sicht, nimmAntwort } from '../shared/logik/runde';
import { luntenDauer, grundwert, startHerzen } from '../shared/logik/lunte';
import { zufall } from '../shared/logik/zufall';

const f = frageNach('wm2014-kader');
const ix = baueIndex(f, NAMEN);
const vier = ['a', 'b', 'c', 'd'].map((id) => ({ id, name: id.toUpperCase() }));
const idxVon = (n: string) => f.antworten.findIndex((a) => a.name === n);

describe('Lunte', () => {
  it('Grundwert 12 + 4 × lebende, ±35 %, 4 % kürzer je Runde', () => {
    expect(grundwert(4)).toBe(28);
    const r = zufall(1);
    for (let i = 0; i < 500; i++) {
      const d = luntenDauer(4, 1, r);
      expect(d).toBeGreaterThanOrEqual(28000 * 0.65 - 1);
      expect(d).toBeLessThanOrEqual(28000 * 1.35 + 1);
    }
    expect(luntenDauer(4, 3, () => 0.5)).toBe(Math.round(28000 * 0.96 * 0.96));
  });
  it('3 Herzen, ab 8 Spielern 2', () => {
    expect(startHerzen(7)).toBe(3);
    expect(startHerzen(8)).toBe(2);
  });
});

describe('Runde', () => {
  const start = () => starteRunde(neuesSpiel(vier, ['wm2014-kader']), 0, zufall(7), 'a');

  it('richtige Antwort passt weiter, mindestens 4 s für den Nächsten', () => {
    let z = start();
    z = { ...z, knallUm: 1000 };
    const { z: z2, e } = antworte(z, f, ix, 'a', 'Neuer', 500);
    expect(e.art).toBe('pass');
    expect(z2.dran).toBe('b');
    expect(z2.knallUm).toBe(4500);
  });

  it('nur wer dran ist, zählt', () => {
    const z = start();
    expect(antworte(z, f, ix, 'b', 'Neuer', 10).e.art).toBe('ignoriert');
  });

  it('falsche Antwort kostet nur Zeit', () => {
    const z = start();
    const { z: z2, e } = antworte(z, f, ix, 'a', 'Ballack', 10);
    expect(e.art).toBe('fehler');
    expect(z2).toBe(z);
  });

  it('seltene Antwort ist ein Steilpass: der Nächste wird übersprungen', () => {
    const z = start();
    const selten = f.antworten.findIndex((a) => a.etwa_1_von >= 5);
    const { z: z2, e } = nimmAntwort(z, f, 'a', selten, 10);
    expect(e).toMatchObject({ art: 'pass', steil: true, an: 'c', uebersprungen: 'b' });
    expect(z2.dran).toBe('c');
  });

  it('bei zwei Spielern halbiert der Steilpass die Mindestzeit', () => {
    let z = starteRunde(neuesSpiel(vier.slice(0, 2), ['wm2014-kader']), 0, zufall(3), 'a');
    z = { ...z, knallUm: 100 };
    const selten = f.antworten.findIndex((a) => a.etwa_1_von >= 5);
    const { z: z2 } = nimmAntwort(z, f, 'a', selten, 50);
    expect(z2.dran).toBe('b');
    expect(z2.knallUm).toBe(2050);
  });

  it('Knall: wer den Ball hat, verliert ein Herz und fängt die nächste Runde an', () => {
    let z = neuesSpiel(vier, ['wm2014-kader', 'ballon-dor']);
    z = starteRunde(z, 0, zufall(1), 'c');
    const { z: z2, e } = tick(z, z.knallUm);
    expect(e).toMatchObject({ art: 'knall', verlierer: 'c', raus: false });
    expect(z2.spieler.find((s) => s.id === 'c')!.herzen).toBe(2);
    const z3 = naechsteRunde(z2, z.knallUm + 3000, zufall(2));
    expect(z3.dran).toBe('c');
    expect(z3.runde).toBe(2);
  });

  it('leer gespielt: alle jubeln, niemand verliert ein Herz', () => {
    let z = start();
    z = { ...z, knallUm: 1e12 };
    let e;
    for (let i = 0; i < f.antworten.length; i++) ({ z, e } = nimmAntwort(z, f, z.dran, i, i));
    expect(e!.art).toBe('leergespielt');
    expect(z.phase).toBe('leer');
    expect(z.spieler.every((s) => s.herzen === 3)).toBe(true);
  });

  it('Verbindung weg: wird übersprungen', () => {
    let z = start();
    z = setzeWeg(z, 'b', true, 0);
    const { z: z2 } = antworte(z, f, ix, 'a', 'Neuer', 10);
    expect(z2.dran).toBe('c');
    z = setzeWeg(z2, 'c', true, 20);
    expect(z.dran).toBe('d');
  });

  it('Handys sehen keinen Knallzeitpunkt', () => {
    expect('knallUm' in sicht(start())).toBe(false);
  });

  it('doppelt per Index wird abgelehnt', () => {
    let z = { ...start(), knallUm: 1e9 };
    ({ z } = nimmAntwort(z, f, 'a', idxVon('Manuel Neuer'), 1));
    expect(nimmAntwort(z, f, 'b', idxVon('Manuel Neuer'), 2).e).toMatchObject({ art: 'fehler' });
  });
});
