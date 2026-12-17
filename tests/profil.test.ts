import { describe, it, expect } from 'vitest';
import { startFigur, neuesProfil, ladeProfil, punkteDazu, stufe, oeffneTuete, istFrei, spielAussehen, kartenAnzahl } from '../src/profil/profil';
import { KARTEN, VEREINE, LAENDER, TRIKOTFARBEN, SCHUHFARBEN, TEILE, TUETEN_TEILE, belohnungFuer, MAX_STUFE } from '../src/profil/katalog';
import { tagesFragen, punkteFuer, teilText } from '../src/profil/tag';
import { pruefeAussehen, istSignalNah } from '../shared/aussehen';
import { FIGUREN } from '../src/spiel/kader';
import { FRAGEN } from '../shared/daten';
import { zufall } from '../shared/logik/zufall';

describe('Profil', () => {
  it('Startfigur ist gewürfelt und trägt nur freie Teile', () => {
    const r = zufall(5);
    const figuren = Array.from({ length: 200 }, () => startFigur(r));
    for (const f of figuren) {
      const p = neuesProfil();
      expect(pruefeAussehen(f)).toEqual(f);
      expect(istFrei(p, 'trikot', f.trikot) && istFrei(p, 'trikot', f.trikot2) && istFrei(p, 'haar', f.haar) && istFrei(p, 'muster', f.muster) && istFrei(p, 'schuhe', f.schuhe)).toBe(true);
      expect(f.trikot).not.toBe(f.trikot2);
    }
    // Fünf Leute: meist alle verschieden
    expect(new Set(figuren.slice(0, 5).map((f) => f.trikot + f.trikot2 + f.muster)).size).toBe(5);
  });
  it('startet mit einem Tütchen und Stufe 1', () => {
    const p = neuesProfil('Eli');
    expect(p.tueten).toBe(1); expect(stufe(p.punkte)).toBe(1);
  });
  it('übersteht kaputte Daten', () => {
    expect(ladeProfil('{kaputt', 'Alt').name).toBe('Alt');
    const p = ladeProfil(JSON.stringify({ name: 'X', aussehen: { haar: 'irgendwas' }, punkte: -5, verein: 'gibtsnicht' }));
    expect(pruefeAussehen(p.aussehen)).toEqual(p.aussehen); expect(p.aussehen.haar).not.toBe('irgendwas'); expect(p.punkte).toBe(0); expect(p.verein).toBeNull();
  });
  it('speichern und laden ergibt dasselbe', () => {
    const p = neuesProfil('Eli'); p.verein = 'scf'; p.vereinsTrikot = true; punkteDazu(p, 1234);
    expect(ladeProfil(JSON.stringify(p))).toEqual(p);
  });
  it('Stufen geben ihre Belohnung genau einmal', () => {
    const p = neuesProfil();
    const a = punkteDazu(p, 199); expect(a).toHaveLength(0);
    const b = punkteDazu(p, 1); expect(b.map((x) => x.stufe)).toEqual([2]); expect(p.tueten).toBe(2);
    const c = punkteDazu(p, 400); expect(c.map((x) => x.stufe)).toEqual([3, 4]);
    expect(istFrei(p, 'haar', 'vokuhila')).toBe(true);
    punkteDazu(p, 1e6); expect(stufe(p.punkte)).toBe(MAX_STUFE);
    expect(istFrei(p, 'schuhe', '#d9a52b')).toBe(true);
    expect(punkteDazu(p, 500)).toHaveLength(0);
  });
  it('jede Stufe 2–30 hat eine Belohnung, jedes Teil kommt aus Pass oder Tütchen', () => {
    for (let s = 2; s <= MAX_STUFE; s++) expect(belohnungFuer(s)).toBeDefined();
    const ausPass = new Set<string>();
    for (let s = 2; s <= MAX_STUFE; s++) { const b = belohnungFuer(s)!; if (b.art === 'teil') ausPass.add(b.schluessel); }
    for (const t of TEILE) expect(ausPass.has(t.schluessel) || TUETEN_TEILE.includes(t.schluessel)).toBe(true);
    expect(TUETEN_TEILE.length).toBeGreaterThan(0);
  });
  it('Tütchen: drei Teile, Legenden-Tütchen hat mindestens Landesliga', () => {
    const r = zufall(7);
    for (let i = 0; i < 300; i++) {
      const p = neuesProfil(); p.tueten = 1; p.legendenTueten = 1;
      const a = oeffneTuete(p, r)!; expect(a.inhalt).toHaveLength(3);
      const b = oeffneTuete(p, r, true)!;
      expect(b.inhalt.some((x) => x.art === 'karte' && ['landesliga', 'legende'].includes(KARTEN.find((k) => k.nr === x.nr)!.stufe))).toBe(true);
      expect(oeffneTuete(p, r)).toBeUndefined();
    }
  });
  it('Seltenheit passt ungefähr zu den Gewichten, Doppelte geben Punkte', () => {
    const p = neuesProfil(); p.tueten = 3000; const r = zufall(11);
    const zahl: Record<string, number> = {};
    for (let i = 0; i < 3000; i++) for (const x of oeffneTuete(p, r)!.inhalt) if (x.art === 'karte') { const s = KARTEN.find((k) => k.nr === x.nr)!.stufe; zahl[s] = (zahl[s] ?? 0) + 1; }
    const summe = Object.values(zahl).reduce((a, b) => a + b, 0);
    expect(zahl.legende / summe).toBeGreaterThan(0.015); expect(zahl.legende / summe).toBeLessThan(0.05);
    expect(kartenAnzahl(p)).toBe(KARTEN.length);
    expect(p.punkte).toBeGreaterThan(0);
    expect(TUETEN_TEILE.every((s) => p.frei.includes(s))).toBe(true);
  });
  it('40 Karten mit eindeutigen Nummern', () => {
    expect(new Set(KARTEN.map((k) => k.nr)).size).toBe(40);
  });
  it('keine Signalfarbe in Paletten und Teamfarben, Vereinstrikot ist gültig', () => {
    for (const f of [...TRIKOTFARBEN, ...SCHUHFARBEN]) expect(istSignalNah(f.farbe), f.farbe).toBe(false);
    for (const t of [...VEREINE, ...LAENDER]) { expect(istSignalNah(t.f1), t.name).toBe(false); expect(istSignalNah(t.f2), t.name).toBe(false); }
    expect(istSignalNah('#e4ff1a')).toBe(true);
    const p = neuesProfil();
    for (const t of VEREINE) { p.verein = t.id; p.vereinsTrikot = true; expect(pruefeAussehen(spielAussehen(p)), t.name).toBeDefined(); }
  });
  it('Server-Prüfung der Figur', () => {
    expect(pruefeAussehen(FIGUREN[3])).toEqual(FIGUREN[3]);
    expect(pruefeAussehen({ ...FIGUREN[0], trikot: '#e4ff1a' })).toBeUndefined();
    expect(pruefeAussehen({ ...FIGUREN[0], haar: '<script>' })).toBeUndefined();
    expect(pruefeAussehen({ ...FIGUREN[0], nummer: 1000 })).toBeUndefined();
    expect(pruefeAussehen('x')).toBeUndefined();
  });
});

describe('Tagesaufgabe', () => {
  it('gleiche Fragen am gleichen Tag, andere Reihenfolge an anderen Tagen', () => {
    const a = tagesFragen('2026-12-17', FRAGEN).map((f) => f.id);
    expect(tagesFragen('2026-12-17', FRAGEN).map((f) => f.id)).toEqual(a);
    expect(a.length).toBe(Math.min(5, FRAGEN.length));
  });
  it('Punkte steigen mit der Seltenheit', () => {
    expect(punkteFuer(1)).toBe(100); expect(punkteFuer(2)).toBe(200); expect(punkteFuer(8)).toBe(400);
    expect(punkteFuer(40)).toBeGreaterThan(punkteFuer(9));
  });
  it('Teilen verrät keine Antworten', () => {
    const t = teilText('2026-12-17', 2715, [40, undefined, 9]);
    expect(t).toContain('17.12.2026'); expect(t).toContain('1 von 40'); expect(t).toContain('2.715');
  });
});

describe('Gleiche Trikots auf dem Platz', () => {
  it('der Spätere bekommt die Farben seines Platzes, Kopf bleibt', async () => {
    const { entdoppeln } = await import('../src/spiel/kader');
    const a = { ...FIGUREN[0], haar: 'locken' as const };
    const b = { ...FIGUREN[0], haar: 'glatze' as const, nummer: 23 };
    const [x, y, z] = entdoppeln([{ figur: 0, aussehen: a }, { figur: 1, aussehen: b }, { figur: 2 }]);
    expect(x).toEqual(a);
    expect(y.trikot).toBe(FIGUREN[1].trikot); expect(y.haar).toBe('glatze'); expect(y.nummer).toBe(23);
    expect(z).toEqual(FIGUREN[2]);
  });
});

describe('Gleiche Trikotfarbe bei Bots', () => {
  it('Bot mit derselben Farbe wie ein Mensch davor bekommt eine freie', async () => {
    const { entdoppeln } = await import('../src/spiel/kader');
    const mensch = { ...FIGUREN[3], haar: 'kurz' as const };
    const liste = entdoppeln([{ figur: 0, aussehen: mensch }, { figur: 3 }, { figur: 4 }]);
    expect(new Set(liste.map((a) => a.trikot)).size).toBe(3);
  });
});
