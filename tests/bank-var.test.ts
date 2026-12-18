import { describe, it, expect } from 'vitest';
import { Raum, TIPP_FENSTER, type Raus } from '../shared/raum';
import { FRAGEN, NAMEN } from '../shared/daten';
import { TREFFER_FUER_COMEBACK, type AnHandy } from '../shared/protokoll';
import { baueEigene, zerlegeAntworten } from '../shared/eigene';

type E<T extends AnHandy['t']> = Extract<AnHandy, { t: T }>;
const nur = <T extends AnHandy['t']>(raus: Raus[], t: T) => raus.filter((r) => r.e.t === t).map((r) => r.e as E<T>);
const QUATSCH = 'Xqvbrz Plunkt';

/** Raum mit n Menschen, angepfiffen, erste Runde läuft. */
function spiel(n: number, seed = 3) {
  const r = Raum.neu('ABCD', seed, 0, FRAGEN, NAMEN);
  const ids = Array.from({ length: n }, (_, i) => r.hallo('Spieler' + i, undefined, 0).id!);
  r.nachricht(ids[0], { t: 'anpfiff' }, 0);
  const raus = r.zeit(2000);
  expect(nur(raus, 'runde')).toHaveLength(1);
  return { r, ids, t: 2000 };
}
const dran = (r: Raum) => r.stand().spiel!.z.dran;

describe('VAR', () => {
  it('unbekannte Antwort: bis 4 Spieler reicht eine Stimme, dann zählt sie als Pass', () => {
    const { r, ids, t } = spiel(3);
    const d = dran(r);
    const raus = r.nachricht(d, { t: 'antwort', text: QUATSCH }, t + 100);
    expect(nur(raus, 'fehler')[0].grund).toBe('unbekannt');
    const v = nur(raus, 'var')[0];
    expect(v).toMatchObject({ id: d, text: QUATSCH, noetig: 1, offen: true });
    // Der Absender selbst darf nicht abstimmen
    expect(r.nachricht(d, { t: 'gilt', nr: v.nr }, t + 200)).toEqual([]);
    const andere = ids.find((x) => x !== d)!;
    const ok = r.nachricht(andere, { t: 'gilt', nr: v.nr }, t + 300);
    const pass = nur(ok, 'pass')[0];
    expect(pass).toMatchObject({ von: d, name: QUATSCH, var: true, steil: false });
    expect(nur(ok, 'var').at(-1)!.offen).toBe(false);
    expect(dran(r)).not.toBe(d);
    // Gespeichert, damit sie später in die Liste kann
    expect(r.nimmVarFunde()).toMatchObject([{ text: QUATSCH }]);
    expect(r.nimmVarFunde()).toEqual([]);
    // Dieselbe Antwort nochmal: war schon
    const d2 = dran(r);
    const noch = r.nachricht(d2, { t: 'antwort', text: QUATSCH.toLowerCase() }, t + 400);
    expect(nur(noch, 'fehler')[0].grund).toBe('doppelt');
  });

  it('ab 5 Spielern braucht es zwei Stimmen; Ball weg schließt den VAR', () => {
    const { r, ids, t } = spiel(5);
    const d = dran(r);
    const v = nur(r.nachricht(d, { t: 'antwort', text: QUATSCH }, t + 100), 'var')[0];
    expect(v.noetig).toBe(2);
    const [x, y] = ids.filter((i) => i !== d);
    const eins = r.nachricht(x, { t: 'gilt', nr: v.nr }, t + 200);
    expect(nur(eins, 'var')[0]).toMatchObject({ stimmen: 1, offen: true });
    expect(nur(eins, 'pass')).toHaveLength(0);
    expect(r.nachricht(x, { t: 'gilt', nr: v.nr }, t + 250)).toEqual([]); // nicht zweimal
    // Richtige Antwort vorher: VAR ist vorbei, späte Stimme zählt nicht
    const f = FRAGEN.find((q) => q.id === r.stand().spiel!.fragen[0])!;
    const ball = r.nachricht(d, { t: 'antwort', text: f.antworten[0].name }, t + 300);
    expect(nur(ball, 'pass')).toHaveLength(1);
    expect(nur(ball, 'var')[0].offen).toBe(false);
    expect(nur(r.nachricht(y, { t: 'gilt', nr: v.nr }, t + 400), 'pass')).toHaveLength(0);
  });

  it('nur Bots als Mitspieler: kein VAR', () => {
    const r = Raum.neu('ABCD', 4, 0, FRAGEN, NAMEN);
    const a = r.hallo('Eli', undefined, 0).id!;
    r.nachricht(a, { t: 'bot' }, 0); r.nachricht(a, { t: 'bot' }, 0);
    r.nachricht(a, { t: 'anpfiff' }, 0);
    r.zeit(2000);
    const st = r.stand().spiel!;
    st.z = { ...st.z, dran: a };
    expect(nur(r.nachricht(a, { t: 'antwort', text: QUATSCH }, 2100), 'var')).toHaveLength(0);
  });
});

describe('Bank', () => {
  it('drei richtige Tipps: einmal pro Spiel mit einem Herz zurück', () => {
    const { r, ids } = spiel(4, 11);
    let t = 2000;
    const st = r.stand().spiel!;
    // Auf die Bank kommt einer, der den Ball nicht gerade hat (welcher anfängt, hängt vom Zufall und vom Fragenbestand ab)
    const bank = [...ids].reverse().find((id) => id !== st.z.dran)!;
    st.z = { ...st.z, spieler: st.z.spieler.map((s) => (s.id === bank ? { ...s, herzen: 0 } : s)) };
    // Auf der Bank darf man Lebende nicht tippen lassen, wer lebt, darf nicht tippen
    expect(r.nachricht(ids[0], { t: 'tipp', auf: ids[1] }, t)).toEqual([]);
    expect(r.nachricht(bank, { t: 'tipp', auf: bank }, t)).toEqual([]);
    for (let i = 0; i < TREFFER_FUER_COMEBACK; i++) {
      const ziel = dran(r);
      const l = nur(r.nachricht(bank, { t: 'tipp', auf: ziel }, t + 100), 'leute')[0];
      expect(l.spieler.find((s) => s.id === bank)!.tipp).toBe(ziel);
      const knall = r.zeit(r.stand().spiel!.z.knallUm);
      expect(nur(knall, 'knall')[0].verlierer).toBe(ziel);
      expect(nur(knall, 'knall')[0].spieler.find((s) => s.id === bank)!.treffer).toBe(i + 1);
      t = r.stand().spiel!.z.knallUm + 5000;
      const weiter = r.zeit(t);
      expect(r.phase).toBe('spiel');
      if (i === TREFFER_FUER_COMEBACK - 1) {
        const z = nur(weiter, 'zurueck')[0];
        expect(z.id).toBe(bank);
        expect(r.stand().spiel!.z.spieler.find((s) => s.id === bank)!.herzen).toBe(1);
        expect(nur(weiter, 'runde')).toHaveLength(1);
      } else expect(nur(weiter, 'zurueck')).toHaveLength(0);
      t = r.stand().spiel!.z.rundeSeit;
    }
  });

  it('später Tipp gilt erst für die nächste Runde; Reaktionen nur von der Bank, mit Abstand', () => {
    const { r, ids } = spiel(3, 12);
    const bank = ids[2];
    const st = r.stand().spiel!;
    st.z = { ...st.z, spieler: st.z.spieler.map((s) => (s.id === bank ? { ...s, herzen: 0 } : s)) };
    const runde = st.z.runde;
    r.nachricht(bank, { t: 'tipp', auf: ids[0] }, st.z.rundeSeit + TIPP_FENSTER + 10);
    expect(r.stand().spiel!.bank[bank].fuerRunde).toBe(runde + 1);
    expect(r.nachricht(ids[0], { t: 'reaktion', r: 0 }, 2500)).toEqual([]);
    expect(nur(r.nachricht(bank, { t: 'reaktion', r: 1 }, 2500), 'reaktion')).toEqual([{ t: 'reaktion', id: bank, r: 1 }]);
    expect(r.nachricht(bank, { t: 'reaktion', r: 2 }, 2600)).toEqual([]);
    expect(r.nachricht(bank, { t: 'reaktion', r: 99 }, 9000)).toEqual([]);
  });
});

describe('Ende und Spielbericht', () => {
  it('Bericht mit Schlagzeile, Chef pfeift mit „Nochmal“ gleich wieder an', () => {
    const { r, ids } = spiel(2, 21);
    let ende: E<'ende'> | undefined;
    for (let i = 0; i < 400 && !ende; i++) {
      const sp = r.stand().spiel!;
      const raus = r.zeit(Math.max(sp.z.knallUm, sp.weiterUm ?? 0) + 1);
      ende = nur(raus, 'ende')[0];
    }
    expect(ende).toBeDefined();
    expect(ende!.bericht.ueberschrift.length).toBeGreaterThan(5);
    expect(ende!.bericht.runden).toBeGreaterThan(0);
    expect(ende!.bericht.peinlich).toBeTruthy(); // mindestens „als Erstes raus“ oder „schneller Knall“
    expect(JSON.stringify(ende)).not.toContain('antworten');
    // Nicht-Chef: nur zurück in die Kabine
    expect(nur(r.nachricht(ids[1], { t: 'nochmal' }, 10_000_000), 'anpfiff')).toHaveLength(0);
    expect(r.phase).toBe('kabine');
    expect(nur(r.nachricht(ids[0], { t: 'nochmal' }, 10_000_001), 'anpfiff')).toHaveLength(1);
  });

  it('seltenste Antwort und Steilpässe landen im Bericht', () => {
    const { r, ids } = spiel(3, 22);
    const sp = r.stand().spiel!;
    const f = FRAGEN.find((q) => q.id === sp.fragen[0])!;
    const selten = [...f.antworten].sort((a, b) => b.etwa_1_von - a.etwa_1_von)[0];
    const d = dran(r);
    r.nachricht(d, { t: 'antwort', text: selten.name }, 2100);
    expect(r.stand().spiel!.stats.seltenste?.antwort).toBe(selten.name);
    void ids;
  });
});

describe('Eigene Fragen', () => {
  const schule = [
    { text: 'Lehrer an unserer Schule', antworten: zerlegeAntworten('Herr Becker / Becker\nFrau Yilmaz/Yilmaz\nHerr Schulz\nFrau Krämer / Kraemer') },
    { text: 'zu kurz', antworten: [['a']] },
  ];

  it('prüfen: zu wenig Antworten fliegt raus, Schreibweisen bleiben', () => {
    const f = baueEigene(schule);
    expect(f).toHaveLength(1);
    expect(f[0]).toMatchObject({ art: 'frei', text: 'Lehrer an unserer Schule' });
    expect(f[0].antworten.map((a) => a.name)).toEqual(['Herr Becker', 'Frau Yilmaz', 'Herr Schulz', 'Frau Krämer']);
    expect(f[0].antworten[0].varianten).toEqual(['Becker']);
    expect(baueEigene([{ text: '<script>x', antworten: [['a'], ['b'], ['c']] }])[0].text).toBe('scriptx');
    expect(baueEigene('quatsch')).toEqual([]);
  });

  it('Chef bringt sie ein, „nur eigene“ spielt nur sie, Antworten werden erkannt', () => {
    const r = Raum.neu('ABCD', 5, 0, FRAGEN, NAMEN);
    const a = r.hallo('Eli', undefined, 0).id!, b = r.hallo('Mats', undefined, 0).id!;
    expect(r.nachricht(b, { t: 'eigene', fragen: schule, modus: 'nur' }, 0)).toEqual([]); // nur der Chef
    const k = nur(r.nachricht(a, { t: 'eigene', fragen: schule, modus: 'nur' }, 0), 'kabine')[0];
    expect(k.eigene).toEqual({ anzahl: 1, modus: 'nur', von: 'Eli' });
    expect(JSON.stringify(k)).not.toContain('Yilmaz');
    // Nach Speichern und Laden noch da
    const r2 = new Raum(JSON.parse(JSON.stringify(r.stand())), FRAGEN, NAMEN);
    r2.nachricht(a, { t: 'anpfiff' }, 0);
    const runde = nur(r2.zeit(2000), 'runde')[0];
    expect(runde.frage.text).toBe('Lehrer an unserer Schule');
    expect(runde.frage.art).toBe('frei');
    const d = runde.dran;
    const p = nur(r2.nachricht(d, { t: 'antwort', text: 'yilmaz' }, 2100), 'pass')[0];
    expect(p.name).toBe('Frau Yilmaz');
    // Unbekannt → VAR
    const d2 = r2.stand().spiel!.z.dran;
    expect(nur(r2.nachricht(d2, { t: 'antwort', text: 'Herr Nowak' }, 2200), 'var')).toHaveLength(1);
    // Aus: wieder nur Fußball
    const r3 = Raum.neu('ABCD', 5, 0, FRAGEN, NAMEN);
    const c = r3.hallo('Eli', undefined, 0).id!; r3.hallo('Mats', undefined, 0);
    r3.nachricht(c, { t: 'eigene', fragen: schule, modus: 'mix' }, 0);
    expect(r3.stand().spiel).toBeUndefined();
    r3.nachricht(c, { t: 'anpfiff' }, 0);
    expect(r3.stand().spiel!.fragen.filter((x) => x.startsWith('eigen-'))).toHaveLength(1);
    expect(r3.stand().spiel!.fragen.length).toBeGreaterThan(10);
  });
});
