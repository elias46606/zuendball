// Ein Spielraum: Kabine, Plätze, Bots, Spielablauf, Wiederverbinden.
// Läuft auf dem Server (Durable Object) und genauso im Browser für die Übungsrunde.
// Keine Timer: Wer den Raum benutzt, fragt frist() und ruft zur Zeit zeit(jetzt) auf.
// Der ganze Zustand ist reines JSON (stand()), damit der Server zwischendurch schlafen kann.
import type { Aussehen } from '../src/art/figure';
import type { Frage, Namen } from './logik/typen';
import { baueIndex, type Index } from './logik/erkennen';
import { neuesSpiel, starteRunde, antworte, nimmAntwort, tick, naechsteRunde, lebende, setzeWeg, type Zustand, type Ereignis } from './logik/runde';
import { grundwert } from './logik/lunte';
import { botZug, type BotProfil } from './logik/bots';
import { zufallAus, mische, type Zufall } from './logik/zufall';
import { spruch, type Situation } from './sprueche';
import { BOT_POOL } from './bots';
import type { AnHandy, VomHandy, SpielerInfo, KabinenPlatz, RaumPhase } from './protokoll';

export const MAX_SPIELER = 10;
export const PAUSE_NACH_KNALL = 4600; // nächste Runde spätestens nach 5 s
export const WEG_FRIST = 60_000; // so lange bleibt der Platz frei
export const ANPFIFF_PAUSE = 1400;
export const AUFRAEUMEN = 6 * 3600_000; // leerer Raum verschwindet

export interface Platz {
  id: string; name: string; figur: number; bot: boolean; aussehen?: Aussehen;
  token?: string; verbunden: boolean; wegSeit?: number;
  profil?: BotProfil;
  /** kam während eines Spiels dazu, spielt ab dem nächsten */
  zuschauer: boolean;
}

interface BotPlan { id: string; runde: number; schritte: { um: number; text: string }[]; gesendet: number; abgabeUm: number; text: string; idx?: number }

interface SpielStand {
  nr: number; z: Zustand; fragen: string[]; herzenStart: number;
  starter: string; weiterUm?: number; plan?: BotPlan; versuch: number;
}

export interface RaumStand {
  code: string; zufall: { a: number }; plaetze: Platz[]; chef: string; phase: RaumPhase;
  spiel?: SpielStand; spielNr: number; zuletzt: Partial<Record<Situation, string>>;
  aktivUm: number; naechsteId: number; ende?: AnHandy;
}

/** Eine ausgehende Nachricht: an einen Spieler oder an alle (außer einem). */
export interface Raus { an: string; ausser?: string; e: AnHandy }
const ALLE = '*';

const indexe = new Map<string, Index>();

export class Raum {
  private s: RaumStand;
  private r: Zufall;
  private fragenNach: Map<string, Frage>;

  constructor(stand: RaumStand, private fragen: Frage[], private namen: Namen) {
    this.s = stand;
    this.r = zufallAus(stand.zufall);
    this.fragenNach = new Map(fragen.map((f) => [f.id, f]));
  }

  static neu(code: string, seed: number, jetzt: number, fragen: Frage[], namen: Namen) {
    return new Raum({ code, zufall: { a: seed >>> 0 }, plaetze: [], chef: '', phase: 'kabine', spielNr: 0, zuletzt: {}, aktivUm: jetzt, naechsteId: 1 }, fragen, namen);
  }

  stand(): RaumStand { return this.s; }
  get code() { return this.s.code; }
  get phase() { return this.s.phase; }
  get plaetze(): readonly Platz[] { return this.s.plaetze; }

  /** Niemand mehr verbunden und lange nichts los: Raum kann weg. */
  verlassen(jetzt: number) {
    return !this.s.plaetze.some((p) => !p.bot && p.verbunden) && jetzt - this.s.aktivUm >= AUFRAEUMEN;
  }

  // ---------- Kabine ----------

  /** Jemand meldet sich (neu oder mit Token zurück). */
  hallo(name: string, token: string | undefined, jetzt: number, aussehen?: Aussehen): { id?: string; raus: Raus[] } {
    this.s.aktivUm = jetzt;
    const raus: Raus[] = [...this.zeit(jetzt)];
    const alt = token ? this.s.plaetze.find((p) => !p.bot && p.token === token) : undefined;
    if (alt) {
      alt.verbunden = true; alt.wegSeit = undefined;
      const neueFigur = !!aussehen && JSON.stringify(aussehen) !== JSON.stringify(alt.aussehen);
      if (aussehen) alt.aussehen = aussehen;
      const sp = this.s.spiel;
      const warWeg = this.s.phase === 'spiel' && sp && sp.z.spieler.some((x) => x.id === alt.id && x.weg);
      if (warWeg) sp!.z = setzeWeg(sp!.z, alt.id, false, jetzt);
      if (this.s.phase === 'spiel' && (warWeg || neueFigur)) raus.push({ an: ALLE, ausser: alt.id, e: { t: 'leute', spieler: this.info() } });
      if (!this.chefDa()) this.s.chef = alt.id;
      raus.push({ an: alt.id, e: { t: 'willkommen', id: alt.id, token: alt.token!, code: this.s.code } });
      raus.push(this.kabine());
      raus.push(...this.nachholen(alt.id, jetzt));
      return { id: alt.id, raus };
    }
    if (this.s.plaetze.length >= MAX_SPIELER) {
      return { raus: [{ an: '', e: { t: 'abgelehnt', grund: 'voll', text: 'Kabine ist voll – zehn Leute sind das Maximum.' } }] };
    }
    const id = 'p' + this.s.naechsteId++;
    const neuerToken = Array.from({ length: 4 }, () => Math.floor(this.r() * 2 ** 32).toString(36)).join('');
    this.s.plaetze.push({
      id, name: this.freierName(name), figur: this.freieFigur(), bot: false, token: neuerToken, verbunden: true, aussehen,
      zuschauer: this.s.phase === 'spiel',
    });
    if (!this.chefDa()) this.s.chef = id;
    raus.push({ an: id, e: { t: 'willkommen', id, token: neuerToken, code: this.s.code } });
    raus.push(this.kabine());
    if (this.s.phase === 'ende' && this.s.ende) raus.push({ an: id, e: this.s.ende });
    return { id, raus };
  }

  /** Verbindung weg. Platz bleibt 60 s frei. */
  getrennt(id: string, jetzt: number): Raus[] {
    const p = this.platz(id);
    if (!p || p.bot || !p.verbunden) return [];
    const raus = this.zeit(jetzt);
    p.verbunden = false; p.wegSeit = jetzt;
    if (this.s.chef === id) this.s.chef = this.neuerChef();
    raus.push(...this.getrenntImSpiel(id, jetzt));
    return raus;
  }

  /** Nachricht von einem Handy. */
  nachricht(id: string, m: VomHandy, jetzt: number): Raus[] {
    const p = this.platz(id);
    if (!p) return [];
    const raus = this.zeit(jetzt);
    if (m.t !== 'tippe') this.s.aktivUm = jetzt;
    switch (m.t) {
      case 'bot': {
        if (id !== this.s.chef || this.s.phase !== 'kabine' || this.s.plaetze.length >= MAX_SPIELER) break;
        const frei = BOT_POOL.filter((b) => !this.s.plaetze.some((x) => x.bot && x.name === b.name));
        const b = frei[0];
        if (!b) break;
        this.s.plaetze.push({ id: 'b' + this.s.naechsteId++, name: this.freierName(b.name), figur: this.freieFigur(), bot: true, verbunden: true, profil: b.profil, zuschauer: false });
        raus.push(this.kabine());
        break;
      }
      case 'botweg': {
        if (id !== this.s.chef || this.s.phase !== 'kabine') break;
        const i = this.s.plaetze.findIndex((x) => x.id === m.id && x.bot);
        if (i >= 0) { this.s.plaetze.splice(i, 1); raus.push(this.kabine()); }
        break;
      }
      case 'tschuess': {
        p.verbunden = false; p.wegSeit = jetzt - WEG_FRIST; // sofort frei
        if (this.s.chef === id) this.s.chef = this.neuerChef();
        raus.push(...this.getrenntImSpiel(id, jetzt), ...this.zeit(jetzt));
        break;
      }
      case 'anpfiff': {
        if (id !== this.s.chef || this.s.phase !== 'kabine') break;
        raus.push(...this.anpfiff(jetzt));
        break;
      }
      case 'kabine': {
        if (this.s.phase !== 'ende') break;
        this.s.phase = 'kabine'; this.s.spiel = undefined; this.s.ende = undefined;
        // Wer im Spiel rausgeflogen ist, weil er weg war, räumt jetzt den Platz
        this.s.plaetze = this.s.plaetze.filter((x) => x.bot || x.verbunden || x.wegSeit !== undefined);
        for (const x of this.s.plaetze) x.zuschauer = false;
        if (!this.chefDa()) this.s.chef = this.neuerChef();
        raus.push(this.kabine());
        break;
      }
      case 'tippe': {
        const sp = this.s.spiel;
        if (this.s.phase === 'spiel' && sp && sp.z.phase === 'laeuft' && sp.z.dran === id) {
          raus.push({ an: ALLE, ausser: id, e: { t: 'tippt', id, text: m.text.slice(0, 40) } });
        }
        break;
      }
      case 'antwort': case 'wahl': {
        const sp = this.s.spiel;
        if (this.s.phase !== 'spiel' || !sp || sp.z.phase !== 'laeuft') break;
        const f = this.frage()!;
        let r: { z: Zustand; e: Ereignis }, text: string;
        if (m.t === 'wahl') { r = nimmAntwort(sp.z, f, id, m.idx, jetzt); text = f.antworten[m.idx]?.name ?? ''; }
        else { text = m.text.slice(0, 60); r = antworte(sp.z, f, this.index(f), id, text, jetzt); }
        raus.push(...this.nachZug(id, text, r, jetzt));
        break;
      }
      case 'hallo': break;
    }
    return raus;
  }

  // ---------- Zeit ----------

  /** Der nächste Zeitpunkt, zu dem zeit() etwas zu tun hat. */
  frist(): number | undefined {
    const t: number[] = [];
    const sp = this.s.spiel;
    if (this.s.phase === 'spiel' && sp) {
      if (sp.z.phase === 'laeuft') t.push(sp.z.knallUm);
      if (sp.weiterUm !== undefined) t.push(sp.weiterUm);
      if (sp.plan) t.push(sp.plan.gesendet < sp.plan.schritte.length ? sp.plan.schritte[sp.plan.gesendet].um : sp.plan.abgabeUm);
    }
    for (const p of this.s.plaetze) if (!p.bot && !p.verbunden && p.wegSeit !== undefined) t.push(p.wegSeit + WEG_FRIST);
    if (!this.s.plaetze.some((p) => !p.bot && p.verbunden)) t.push(this.s.aktivUm + AUFRAEUMEN);
    return t.length ? Math.min(...t) : undefined;
  }

  /** Alles erledigen, was bis `jetzt` fällig war – der Reihe nach, jeweils zu seiner Zeit. */
  zeit(jetzt: number): Raus[] {
    const raus: Raus[] = [];
    for (let schutz = 0; schutz < 500; schutz++) {
      const f = this.faellig();
      if (!f || f.um > jetzt) break;
      raus.push(...f.tu());
    }
    return raus;
  }

  private faellig(): { um: number; tu: () => Raus[] } | undefined {
    const kandidaten: { um: number; tu: () => Raus[] }[] = [];
    const sp = this.s.spiel;
    if (this.s.phase === 'spiel' && sp) {
      if (sp.z.phase === 'laeuft') kandidaten.push({ um: sp.z.knallUm, tu: () => this.knall(sp.z.knallUm) });
      if (sp.weiterUm !== undefined) { const um = sp.weiterUm; kandidaten.push({ um, tu: () => this.weiter(um) }); }
      const pl = sp.plan;
      if (pl) {
        if (pl.gesendet < pl.schritte.length) {
          const schritt = pl.schritte[pl.gesendet];
          kandidaten.push({ um: schritt.um, tu: () => this.botTippt(schritt.um) });
        } else kandidaten.push({ um: pl.abgabeUm, tu: () => this.botAbgabe(pl.abgabeUm) });
      }
    }
    for (const p of this.s.plaetze) {
      if (!p.bot && !p.verbunden && p.wegSeit !== undefined) {
        const um = p.wegSeit + WEG_FRIST;
        kandidaten.push({ um, tu: () => this.platzVerfallen(p.id, um) });
      }
    }
    // Knall vor allem anderen, wenn gleichzeitig
    kandidaten.sort((a, b) => a.um - b.um);
    return kandidaten[0];
  }

  // ---------- Spiel ----------

  private anpfiff(jetzt: number): Raus[] {
    const mit = this.s.plaetze.filter((p) => p.bot || p.verbunden);
    if (mit.length < 2) return [];
    // Standard für eine fußballfeste Gruppe: Kenner und Nerd, Stammtisch nur, wenn sonst zu wenig da ist.
    // Eher leichter zuerst, aber gemischt: Rang = Stufe + Zufall, damit nicht jedes Spiel gleich anfängt.
    const reihe = { stammtisch: 0, kenner: 1, nerd: 2 };
    const ohne = this.fragen.filter((f) => f.stufe !== 'stammtisch');
    const pool = ohne.length >= 12 ? ohne : this.fragen;
    const ids = mische(this.r, pool).map((f) => ({ f, k: reihe[f.stufe] + this.r() * 1.4 })).sort((a, b) => a.k - b.k).map((x) => x.f.id);
    const z = neuesSpiel(mit.map((p) => ({ id: p.id, name: p.name })), ids);
    this.s.spielNr++;
    this.s.phase = 'spiel';
    const starter = mit[Math.floor(this.r() * mit.length)].id;
    this.s.spiel = { nr: this.s.spielNr, z, fragen: ids, herzenStart: z.spieler[0].herzen, starter, weiterUm: jetzt + ANPFIFF_PAUSE, versuch: 0 };
    for (const p of this.s.plaetze) p.zuschauer = !mit.includes(p);
    return [this.kabine(), { an: ALLE, e: { t: 'anpfiff', spiel: this.s.spielNr, spieler: this.info() } }];
  }

  private weiter(t: number): Raus[] {
    const sp = this.s.spiel!;
    sp.weiterUm = undefined;
    sp.z = sp.z.phase === 'kabine' ? starteRunde(sp.z, t, this.r, sp.starter) : naechsteRunde(sp.z, t, this.r);
    if (sp.z.phase === 'ende') return this.ende();
    return [{ an: ALLE, e: this.rundeNachricht() }, ...this.planeBot(t, 800)];
  }

  private rundeNachricht(nachholen?: { genannt: string[]; seitMs: number }): AnHandy {
    const sp = this.s.spiel!;
    const f = this.frage()!;
    return {
      t: 'runde', spiel: sp.nr, runde: sp.z.runde, von: sp.fragen.length, dran: sp.z.dran, grundSek: grundwert(lebende(sp.z).length),
      frage: { text: f.text, stufe: f.stufe, art: f.art, anzahl: f.antworten.length }, spieler: this.info(), nachholen,
    };
  }

  /** Wer mitten im Spiel wiederkommt, bekommt den aktuellen Stand. */
  private nachholen(id: string, jetzt: number): Raus[] {
    const sp = this.s.spiel;
    if (this.s.phase === 'ende' && this.s.ende) return [{ an: id, e: this.s.ende }];
    if (this.s.phase !== 'spiel' || !sp || !sp.z.spieler.some((x) => x.id === id)) return [];
    const raus: Raus[] = [{ an: id, e: { t: 'anpfiff', spiel: sp.nr, spieler: this.info() } }];
    if (sp.z.runde > 0 && sp.z.phase === 'laeuft') {
      const f = this.frage()!;
      raus.push({ an: id, e: this.rundeNachricht({ genannt: sp.z.genannt.map((g) => f.antworten[g.idx].name), seitMs: jetzt - sp.z.rundeSeit }) });
    }
    return raus;
  }

  private knall(t: number): Raus[] {
    const sp = this.s.spiel!;
    const { z, e } = tick(sp.z, t);
    if (!e || e.art !== 'knall') return [];
    sp.z = z; sp.plan = undefined;
    const f = this.frage()!;
    const genannt = new Set(z.genannt.map((g) => g.idx));
    const offen = f.antworten.map((a, i) => ({ a, i })).filter(({ i }) => !genannt.has(i));
    // 3–5 Antworten, die noch gegangen wären: zwei bekannte, der Rest gemischt
    const bekannt = offen.slice(0, 2), rest = mische(this.r, offen.slice(2)).slice(0, 1 + Math.floor(this.r() * 3));
    const name = this.name(e.verlierer);
    sp.weiterUm = t + PAUSE_NACH_KNALL;
    return [{ an: ALLE, e: {
      t: 'knall', verlierer: e.verlierer, raus: e.raus, spruch: this.spr('knall', { name }),
      rausSpruch: e.raus ? this.spr('raus', { name }) : undefined, nochMoeglich: [...bekannt, ...rest].map(({ a }) => a.name), spieler: this.info(),
    } }];
  }

  private ende(): Raus[] {
    const sp = this.s.spiel!;
    const max = Math.max(...sp.z.spieler.map((s) => s.herzen));
    const sieger = sp.z.spieler.filter((s) => s.herzen === max && max > 0).map((s) => s.id);
    const n = sieger.map((id) => this.name(id));
    const text = n.length > 1
      ? this.spr('siegerMehrere', { namen: n.slice(0, -1).join(', ') + ' und ' + n[n.length - 1] })
      : this.spr('sieger', { name: n[0] ?? '' });
    this.s.phase = 'ende';
    sp.plan = undefined; sp.weiterUm = undefined;
    this.s.ende = { t: 'ende', sieger, spruch: text, spieler: this.info() };
    return [{ an: ALLE, e: this.s.ende }, this.kabine()];
  }

  private nachZug(von: string, text: string, { z, e }: { z: Zustand; e: Ereignis }, t: number): Raus[] {
    const sp = this.s.spiel!;
    const f = this.frage()!;
    if (e.art === 'ignoriert') return [];
    sp.z = z;
    if (e.art === 'fehler') {
      const p = e.pruefung;
      const genannt = new Map(z.genannt.map((g) => [g.idx, g.von]));
      const grund = p.art === 'richtig' ? 'unbekannt' : p.art;
      const sit: Situation = grund === 'doppelt' ? 'doppelt' : grund === 'passtnicht' ? 'passtnicht' : 'unbekannt';
      const wer = p.art === 'doppelt' ? this.name(genannt.get(p.idx) ?? '') : undefined;
      const sp2 = grund === 'mehrdeutig' || grund === 'meinstdu' || grund === 'leer' ? '' : this.spr(sit, { wer: wer ?? '' });
      // Vorschlag und Kandidaten sind Antworten: nur der Spieler selbst sieht sie
      const fuerIhn: AnHandy = {
        t: 'fehler', id: von, text, grund: grund as never, wer, spruch: sp2,
        vorschlag: p.art === 'meinstdu' ? f.antworten[p.idx].name : undefined,
        kandidaten: p.art === 'mehrdeutig' ? p.kandidaten.map((i) => ({ idx: i, name: f.antworten[i].name, schon: genannt.has(i) })) : undefined,
      };
      const raus: Raus[] = [{ an: von, e: fuerIhn }, { an: ALLE, ausser: von, e: { t: 'fehler', id: von, text, grund: grund as never, wer, spruch: sp2 } }];
      if (this.platz(von)?.bot) raus.push(...this.planeBot(t, 500, p.art === 'mehrdeutig' ? p.kandidaten : undefined));
      return raus;
    }
    if (e.art === 'pass') {
      sp.versuch = 0;
      const a = f.antworten[e.idx];
      const n = lebende(z).filter((s) => !s.weg).length;
      const text2 = e.steil
        ? (e.uebersprungen ? this.spr('steilpass', { x: this.name(e.uebersprungen) }) : n === 2 ? this.spr('steilpassZweier', { an: this.name(e.an) }) : this.spr('richtig'))
        : this.spr('richtig');
      return [{ an: ALLE, e: { t: 'pass', von, an: e.an, name: a.name, etwa1von: a.etwa_1_von, steil: e.steil, uebersprungen: e.uebersprungen, spruch: text2 } },
        ...this.planeBot(t, 700)];
    }
    if (e.art === 'leergespielt') {
      sp.plan = undefined;
      sp.weiterUm = t + PAUSE_NACH_KNALL;
      return [{ an: ALLE, e: { t: 'leer', von, name: f.antworten[e.idx].name, spruch: this.spr('leer') } }];
    }
    return [];
  }

  private getrenntImSpiel(id: string, t: number): Raus[] {
    const sp = this.s.spiel;
    const raus: Raus[] = [];
    if (this.s.phase === 'spiel' && sp && sp.z.spieler.some((x) => x.id === id && x.herzen > 0 && !x.weg)) {
      const vorher = sp.z.dran;
      sp.z = setzeWeg(sp.z, id, true, t);
      if (sp.z.phase === 'laeuft' && sp.z.dran !== vorher) {
        raus.push({ an: ALLE, e: { t: 'weiter', von: vorher, an: sp.z.dran } }, ...this.planeBot(t, 900));
      }
      raus.push({ an: ALLE, e: { t: 'leute', spieler: this.info() } });
    }
    raus.push(this.kabine());
    return raus;
  }

  /** 60 s um: In der Kabine ist der Platz weg, im Spiel ist man raus. */
  private platzVerfallen(id: string, t: number): Raus[] {
    const p = this.platz(id);
    if (!p) return [];
    p.wegSeit = undefined;
    const raus: Raus[] = [];
    const sp = this.s.spiel;
    if (this.s.phase === 'spiel' && sp && sp.z.spieler.some((x) => x.id === id)) {
      sp.z = { ...sp.z, spieler: sp.z.spieler.map((x) => (x.id === id ? { ...x, herzen: 0, weg: true } : x)) };
      raus.push({ an: ALLE, e: { t: 'leute', spieler: this.info() } });
      if (lebende(sp.z).length < 2) return [...raus, ...this.ende()];
      // Platz bleibt bis zum Spielende in der Liste, danach fliegt er raus
      return raus;
    }
    this.s.plaetze = this.s.plaetze.filter((x) => x.id !== id);
    if (this.s.chef === id || !this.chefDa()) this.s.chef = this.neuerChef();
    raus.push(this.kabine());
    return raus;
  }

  // ---------- Bots ----------

  private planeBot(t: number, vorlauf: number, kandidaten?: number[]): Raus[] {
    const sp = this.s.spiel!;
    sp.plan = undefined;
    const id = sp.z.dran;
    const p = this.platz(id);
    if (!p?.bot || !p.profil || sp.z.phase !== 'laeuft') { sp.versuch = 0; return []; }
    const f = this.frage()!;
    const genannt = new Set(sp.z.genannt.map((g) => g.idx));
    if (kandidaten) {
      const idx = kandidaten.find((i) => !genannt.has(i));
      if (idx !== undefined) { sp.plan = { id, runde: sp.z.runde, schritte: [], gesendet: 0, abgabeUm: t + 900, text: f.antworten[idx].name, idx }; return []; }
    }
    const zug = botZug(f, this.namen, genannt, p.profil, this.r, sp.versuch++);
    const start = t + vorlauf + zug.denkzeit;
    const n = zug.text.length;
    // Tippen sichtbar machen: in Häppchen von 2–3 Buchstaben
    const schritte: { um: number; text: string }[] = [];
    for (let i = 2; i < n; i += 3) schritte.push({ um: start + (zug.tippzeit * i) / n, text: zug.text.slice(0, i) });
    schritte.push({ um: start + zug.tippzeit, text: zug.text });
    sp.plan = { id, runde: sp.z.runde, schritte, gesendet: 0, abgabeUm: start + zug.tippzeit + 250, text: zug.text };
    return [];
  }

  private planGilt(pl: BotPlan) {
    const sp = this.s.spiel!;
    return sp.z.phase === 'laeuft' && sp.z.dran === pl.id && sp.z.runde === pl.runde;
  }

  private botTippt(t: number): Raus[] {
    const sp = this.s.spiel!; const pl = sp.plan!;
    if (!this.planGilt(pl)) { sp.plan = undefined; return []; }
    const s = pl.schritte[pl.gesendet++];
    void t;
    return [{ an: ALLE, ausser: pl.id, e: { t: 'tippt', id: pl.id, text: s.text } }];
  }

  private botAbgabe(t: number): Raus[] {
    const sp = this.s.spiel!; const pl = sp.plan!;
    sp.plan = undefined;
    if (!this.planGilt(pl)) return [];
    const f = this.frage()!;
    const r = pl.idx !== undefined ? nimmAntwort(sp.z, f, pl.id, pl.idx, t) : antworte(sp.z, f, this.index(f), pl.id, pl.text, t);
    return this.nachZug(pl.id, pl.text, r, t);
  }

  // ---------- Hilfen ----------

  private frage() { const sp = this.s.spiel; return sp ? this.fragenNach.get(sp.fragen[sp.z.runde - 1]) : undefined; }
  private index(f: Frage) {
    let ix = indexe.get(f.id);
    if (!ix) { ix = baueIndex(f, this.namen); indexe.set(f.id, ix); }
    return ix;
  }
  private platz(id: string) { return this.s.plaetze.find((p) => p.id === id); }
  private name(id: string) { return this.platz(id)?.name ?? this.s.spiel?.z.spieler.find((s) => s.id === id)?.name ?? id; }
  private chefDa() { const c = this.platz(this.s.chef); return !!c && !c.bot && c.verbunden; }
  private neuerChef() { return this.s.plaetze.find((p) => !p.bot && p.verbunden)?.id ?? ''; }
  private spr(s: Situation, w: Record<string, string> = {}) {
    const x = spruch(s, this.r, w, this.s.zuletzt[s]); this.s.zuletzt[s] = x; return x;
  }
  private freierName(wunsch: string) {
    const basis = wunsch.trim().replace(/\s+/g, ' ').slice(0, 14) || 'Neuling';
    const belegt = new Set(this.s.plaetze.map((p) => p.name.toLowerCase()));
    if (!belegt.has(basis.toLowerCase())) return basis;
    for (let i = 2; ; i++) { const n = `${basis.slice(0, 12)} ${i}`; if (!belegt.has(n.toLowerCase())) return n; }
  }
  private freieFigur() {
    const belegt = new Set(this.s.plaetze.map((p) => p.figur));
    for (let i = 0; ; i++) if (!belegt.has(i)) return i;
  }

  private info(): SpielerInfo[] {
    const sp = this.s.spiel;
    if (!sp) return [];
    return sp.z.spieler.map((s) => {
      const p = this.platz(s.id);
      return { id: s.id, name: s.name, herzen: s.herzen, herzenMax: sp.herzenStart, weg: s.weg, figur: p?.figur ?? 0, bot: !!p?.bot, aussehen: p?.aussehen };
    });
  }

  private kabine(): Raus {
    const sp = this.s.spiel;
    const leute: KabinenPlatz[] = this.s.plaetze.map((p) => ({ id: p.id, name: p.name, figur: p.figur, bot: p.bot, verbunden: p.verbunden, zuschauer: p.zuschauer, aussehen: p.aussehen }));
    return { an: ALLE, e: { t: 'kabine', code: this.s.code, phase: this.s.phase, chef: this.s.chef, leute,
      stand: this.s.phase === 'spiel' && sp ? { runde: sp.z.runde, von: sp.fragen.length } : undefined } };
  }
}
