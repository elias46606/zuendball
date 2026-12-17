import { describe, it, expect } from 'vitest';
import { Raum, WEG_FRIST, type Raus } from '../shared/raum';
import { FRAGEN, NAMEN } from '../shared/daten';
import { botZug } from '../shared/logik/bots';
import { zufall } from '../shared/logik/zufall';
import type { AnHandy } from '../shared/protokoll';

const neu = (seed = 1) => Raum.neu('ABCD', seed, 0, FRAGEN, NAMEN);
const nur = (raus: Raus[], t: string) => raus.filter((r) => r.e.t === t);

/** Prüft, dass nichts rausgeht, was ein Handy nicht wissen darf. */
function pruefeGeheim(raus: Raus[]) {
  for (const r of raus) {
    const j = JSON.stringify(r.e);
    expect(j).not.toContain('knallUm');
    expect(j).not.toContain('antworten');
    expect(j).not.toContain('"token"'); // Token nur in "willkommen"
    if (r.e.t === 'fehler' && r.an !== r.e.id) {
      expect(r.e.kandidaten).toBeUndefined();
      expect(r.e.vorschlag).toBeUndefined();
    }
  }
}
// Token-Prüfung oben ist zu streng für willkommen – dort gezielt erlauben
function geheim(raus: Raus[]) { pruefeGeheim(raus.filter((r) => r.e.t !== 'willkommen')); }

describe('Kabine', () => {
  it('erster ist Chef, zweiter kommt dazu, Bot dazu, nur Chef pfeift an', () => {
    const r = neu();
    const a = r.hallo('Eli', undefined, 0);
    const b = r.hallo('Mats', undefined, 10);
    expect(a.id).toBeDefined(); expect(b.id).toBeDefined();
    const kab = nur(b.raus, 'kabine').at(-1)!.e as Extract<AnHandy, { t: 'kabine' }>;
    expect(kab.chef).toBe(a.id);
    expect(kab.leute.map((l) => l.name)).toEqual(['Eli', 'Mats']);
    expect(r.nachricht(b.id!, { t: 'bot' }, 20)).toEqual([]);
    expect(nur(r.nachricht(a.id!, { t: 'bot' }, 20), 'kabine')).toHaveLength(1);
    expect(r.plaetze).toHaveLength(3);
    expect(r.nachricht(b.id!, { t: 'anpfiff' }, 30)).toEqual([]);
    const los = r.nachricht(a.id!, { t: 'anpfiff' }, 30);
    expect(nur(los, 'anpfiff')).toHaveLength(1);
    expect(r.phase).toBe('spiel');
    const runde = r.zeit(5000);
    expect(nur(runde, 'runde')).toHaveLength(1);
    geheim([...los, ...runde]);
  });

  it('eigene Figur kommt bei allen an und wird beim Zurückkommen aktualisiert', () => {
    const r = neu();
    const figur = { haut: 2, haar: 'locken', haarFarbe: 1, bart: 'ohne', brille: 'rund', trikot: '#c62f2b', trikot2: '#1f2a44', muster: 'streifen', nummer: 23, hose: '#1f2a44', stutzen: '#c62f2b', schuhe: '#1a1a1a', statur: 'normal', groesse: 1 } as any;
    const a = r.hallo('Eli', undefined, 0, figur);
    const b = r.hallo('Mats', undefined, 10);
    const kab = nur(b.raus, 'kabine').at(-1)!.e as Extract<AnHandy, { t: 'kabine' }>;
    expect(kab.leute.find((l) => l.name === 'Eli')!.aussehen).toEqual(figur);
    expect(kab.leute.find((l) => l.name === 'Mats')!.aussehen).toBeUndefined();
    const los = r.nachricht(a.id!, { t: 'anpfiff' }, 30);
    const an = nur(los, 'anpfiff')[0].e as Extract<AnHandy, { t: 'anpfiff' }>;
    expect(an.spieler.find((s) => s.name === 'Eli')!.aussehen).toEqual(figur);
    // Mit neuer Figur zurück (gleicher Token): neue Figur gilt
    const neuFigur = { ...figur, nummer: 7 };
    const token = (nur(a.raus, 'willkommen')[0].e as Extract<AnHandy, { t: 'willkommen' }>).token;
    const zur = r.hallo('Eli', token, 40, neuFigur);
    expect(zur.id).toBe(a.id);
    const leute = nur(zur.raus, 'leute').at(-1)!.e as Extract<AnHandy, { t: 'leute' }>;
    expect(leute.spieler.find((s) => s.name === 'Eli')!.aussehen!.nummer).toBe(7);
  });

  it('gleicher Name bekommt eine Nummer, Figuren sind verschieden', () => {
    const r = neu();
    r.hallo('Eli', undefined, 0); r.hallo('eli', undefined, 0);
    expect(r.plaetze.map((p) => p.name)).toEqual(['Eli', 'eli 2']);
    expect(new Set(r.plaetze.map((p) => p.figur)).size).toBe(2);
  });

  it('mehr als zehn: abgelehnt', () => {
    const r = neu();
    for (let i = 0; i < 10; i++) expect(r.hallo('S' + i, undefined, 0).id).toBeDefined();
    const x = r.hallo('Elf', undefined, 0);
    expect(x.id).toBeUndefined();
    expect(x.raus[0].e.t).toBe('abgelehnt');
  });

  it('weg in der Kabine: 60 s Platz, dann frei; Chef geht weiter', () => {
    const r = neu();
    const a = r.hallo('Eli', undefined, 0), b = r.hallo('Mats', undefined, 0);
    r.getrennt(a.id!, 1000);
    expect(r.stand().chef).toBe(b.id);
    expect(r.frist()).toBe(1000 + WEG_FRIST);
    r.zeit(1000 + WEG_FRIST - 1);
    expect(r.plaetze).toHaveLength(2);
    r.zeit(1000 + WEG_FRIST);
    expect(r.plaetze.map((p) => p.id)).toEqual([b.id]);
  });

  it('mit Token zurück: derselbe Platz', () => {
    const r = neu();
    const a = r.hallo('Eli', undefined, 0);
    const token = (a.raus.find((x) => x.e.t === 'willkommen')!.e as Extract<AnHandy, { t: 'willkommen' }>).token;
    r.getrennt(a.id!, 100);
    const wieder = r.hallo('Egal', token, 30_000);
    expect(wieder.id).toBe(a.id);
    expect(r.plaetze).toHaveLength(1);
    expect(r.plaetze[0].name).toBe('Eli');
  });
});

// ---------- Simulierte Partien ----------

interface Mensch { id: string; token: string; verbunden: boolean; antwortUm?: number; zurueckUm?: number; naechsteWegUm?: number }

/** Spielt eine ganze Partie in virtueller Zeit. Menschen antworten wie Bots, manche verlieren kurz die Verbindung. */
function partie(seed: number, menschen: number, bots: number, wackelig: boolean, umladen = true) {
  const rz = zufall(seed * 7 + 3);
  let r = neu(seed);
  let t = 0;
  const leute: Mensch[] = [];
  const alle: Raus[] = [];
  for (let i = 0; i < menschen; i++) {
    const h = r.hallo('M' + i, undefined, t);
    const w = h.raus.find((x) => x.e.t === 'willkommen')!.e as Extract<AnHandy, { t: 'willkommen' }>;
    leute.push({ id: h.id!, token: w.token, verbunden: true, naechsteWegUm: wackelig && rz() < 0.4 ? 20_000 + rz() * 200_000 : undefined });
  }
  for (let i = 0; i < bots; i++) r.nachricht(leute[0].id, { t: 'bot' }, t);
  alle.push(...r.nachricht(leute[0].id, { t: 'anpfiff' }, t));
  let schritte = 0;
  const profil = { wissen: 0.6, denken: 2500, tippen: 150, patzer: 0.2 };
  while (r.phase === 'spiel' && schritte++ < 20_000) {
    const st = r.stand();
    const sp = st.spiel!;
    // Wer als Mensch dran ist und verbunden, plant eine Antwort
    for (const m of leute) {
      if (m.verbunden && sp.z.phase === 'laeuft' && sp.z.dran === m.id && m.antwortUm === undefined) m.antwortUm = t + 1500 + rz() * 5000;
      if (sp.z.dran !== m.id) m.antwortUm = undefined;
    }
    const kandidaten = [r.frist() ?? Infinity, ...leute.flatMap((m) => [m.antwortUm ?? Infinity, m.zurueckUm ?? Infinity, m.verbunden ? m.naechsteWegUm ?? Infinity : Infinity])];
    const naechst = Math.min(...kandidaten);
    if (!isFinite(naechst)) throw new Error('Spiel hängt: nichts mehr geplant');
    t = Math.max(t, naechst);
    alle.push(...r.zeit(t));
    for (const m of leute) {
      if (m.antwortUm !== undefined && m.antwortUm <= t) {
        m.antwortUm = undefined;
        const s2 = r.stand().spiel!;
        if (s2.z.phase === 'laeuft' && s2.z.dran === m.id) {
          const f = FRAGEN.find((x) => x.id === s2.fragen[s2.z.runde - 1])!;
          const zug = botZug(f, NAMEN, new Set(s2.z.genannt.map((g) => g.idx)), profil, rz);
          const raus = r.nachricht(m.id, { t: 'antwort', text: zug.text }, t);
          alle.push(...raus);
          const fe = raus.find((x) => x.e.t === 'fehler' && x.an === m.id)?.e as Extract<AnHandy, { t: 'fehler' }> | undefined;
          if (fe?.kandidaten) {
            const k = fe.kandidaten.find((x) => !x.schon) ?? fe.kandidaten[0];
            alle.push(...r.nachricht(m.id, { t: 'wahl', idx: k.idx }, t + 400));
          }
        }
      }
      if (m.verbunden && m.naechsteWegUm !== undefined && m.naechsteWegUm <= t) {
        m.verbunden = false; m.naechsteWegUm = undefined; m.antwortUm = undefined;
        // meist kurz weg, manchmal zu lang
        m.zurueckUm = t + (rz() < 0.8 ? 3000 + rz() * 40_000 : WEG_FRIST + 5000);
        alle.push(...r.getrennt(m.id, t));
      }
      if (!m.verbunden && m.zurueckUm !== undefined && m.zurueckUm <= t) {
        m.verbunden = true; m.zurueckUm = undefined;
        const h = r.hallo('egal', m.token, t);
        expect(h.id).toBe(m.id);
        alle.push(...h.raus);
      }
    }
    // Ab und zu: Zustand speichern und neu laden, wie beim schlafenden Server
    if (umladen && schritte % 37 === 0) r = new Raum(JSON.parse(JSON.stringify(r.stand())), FRAGEN, NAMEN);
  }
  return { r, t, alle, schritte };
}

describe('ganze Partien im Raum', () => {
  it('2 Menschen + 3 Bots: endet, nichts Geheimes geht raus', () => {
    const { r, alle } = partie(1, 2, 3, false);
    expect(r.phase).toBe('ende');
    geheim(alle);
    expect(nur(alle, 'ende')).toHaveLength(1);
    expect(nur(alle, 'runde').length).toBeGreaterThan(0);
  });

  it('Verbindung weg: Ball springt weiter, Rückkehr behält den Platz', () => {
    const r = neu(5);
    const a = r.hallo('A', undefined, 0), b = r.hallo('B', undefined, 0), c = r.hallo('C', undefined, 0);
    const tokenB = (b.raus.find((x) => x.e.t === 'willkommen')!.e as Extract<AnHandy, { t: 'willkommen' }>).token;
    r.nachricht(a.id!, { t: 'anpfiff' }, 0);
    r.zeit(2000);
    const sp = r.stand().spiel!;
    const dran = sp.z.dran;
    const raus = r.getrennt(dran, 2500);
    if (dran !== a.id) {
      const w = nur(raus, 'weiter');
      expect(w).toHaveLength(1);
      expect(r.stand().spiel!.z.dran).not.toBe(dran);
    }
    void c;
    // B geht und kommt mit Token zurück
    if (dran !== b.id) r.getrennt(b.id!, 3000);
    const zurueck = r.hallo('B', tokenB, 9000);
    expect(zurueck.id).toBe(b.id);
    expect(r.stand().spiel!.z.spieler.find((s) => s.id === b.id)!.weg).toBe(false);
    expect(nur(zurueck.raus, 'anpfiff')).toHaveLength(1); // Stand nachholen
  });

  it('zu lange weg im Spiel: raus, bei nur noch einem ist Schluss', () => {
    const r = neu(9);
    const a = r.hallo('A', undefined, 0), b = r.hallo('B', undefined, 0);
    r.nachricht(a.id!, { t: 'anpfiff' }, 0);
    r.zeit(2000);
    r.getrennt(b.id!, 3000);
    r.zeit(3000 + WEG_FRIST);
    expect(r.phase).toBe('ende');
  });

  it('Speichern und Laden mitten im Spiel ändert nichts am Ablauf', () => {
    const mit = partie(77, 2, 3, true, true), ohne = partie(77, 2, 3, true, false);
    expect(JSON.stringify(mit.alle)).toBe(JSON.stringify(ohne.alle));
  });

  it('1.000 Partien mit 2–10 Leuten, Menschen und Bots gemischt, wackelige Verbindungen: jede endet', () => {
    const dauern: number[] = [], fuenf: number[] = [];
    for (let i = 0; i < 1000; i++) {
      const n = 2 + (i % 9);
      const menschen = 1 + (i % n);
      const { r, t, alle } = partie(1000 + i, menschen, n - menschen, i % 3 === 0);
      expect(r.phase, `Partie ${i}`).toBe('ende');
      if (i % 50 === 0) geheim(alle);
      dauern.push(t);
      if (n === 5) fuenf.push(t);
    }
    const median = (x: number[]) => [...x].sort((a, b) => a - b)[Math.floor(x.length / 2)] / 60000;
    // Auftrag: bei fünf Spielern im Mittel zwischen 6 und 12 Minuten
    expect(median(fuenf)).toBeGreaterThan(6);
    expect(median(fuenf)).toBeLessThan(12);
    expect(median(dauern)).toBeLessThan(15);
    console.log(`Median: 5 Spieler ${median(fuenf).toFixed(1)} min, alle ${median(dauern).toFixed(1)} min`);
  }, 120_000);
});
