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
import { kompakt } from './logik/text';
import { baueEigene } from './eigene';
import { BOT_POOL } from './bots';
import { REAKTIONEN, TREFFER_FUER_COMEBACK, type AnHandy, type VomHandy, type SpielerInfo, type KabinenPlatz, type RaumPhase, type Bericht, type EigeneModus } from './protokoll';

export const MAX_SPIELER = 10;
export const PAUSE_NACH_KNALL = 4600; // nächste Runde spätestens nach 5 s
export const WEG_FRIST = 60_000; // so lange bleibt der Platz frei
export const ANPFIFF_PAUSE = 1400;
export const AUFRAEUMEN = 6 * 3600_000; // leerer Raum verschwindet
export const TIPP_FENSTER = 6000; // so lange nach Rundenbeginn zählt ein Bank-Tipp noch für diese Runde
export const REAKTION_ABSTAND = 1500;

export interface Platz {
  id: string; name: string; figur: number; bot: boolean; aussehen?: Aussehen;
  token?: string; verbunden: boolean; wegSeit?: number;
  profil?: BotProfil;
  /** kam während eines Spiels dazu, spielt ab dem nächsten */
  zuschauer: boolean;
}

interface BotPlan { id: string; runde: number; schritte: { um: number; text: string }[]; gesendet: number; abgabeUm: number; text: string; idx?: number }

interface VarStand { nr: number; von: string; text: string; stimmen: string[]; noetig: number; runde: number }
interface BankStand { auf?: string; fuerRunde?: number; treffer: number; zurueck: boolean }
interface Statistik {
  seltenste?: { antwort: string; von: string; etwa1von: number; frage: string };
  steil: Record<string, number>;
  fehler: Record<string, number>; // "runde:id" → Fehlversuche
  maxFehler?: { id: string; n: number; runde: number };
  eigen?: { id: string; text: string };
  schnell?: { id: string; ms: number };
  erster?: string;
  /** Reihenfolge des Ausscheidens (für die Platzierung) */
  raus: string[];
  var: number;
}

interface SpielStand {
  nr: number; z: Zustand; fragen: string[]; herzenStart: number;
  starter: string; weiterUm?: number; plan?: BotPlan; versuch: number;
  /** per VAR anerkannte Antworten der laufenden Runde (hängen hinten an die Antwortliste an) */
  extra: string[];
  var?: VarStand; varNr: number;
  bank: Record<string, BankStand>;
  comeback: string[];
  reaktionUm: Record<string, number>;
  stats: Statistik;
}

/** Per VAR anerkannte Antwort, die der Server sammelt (zum späteren Nachtragen in die Liste). */
export interface VarFund { frage: string; fragetext: string; text: string; um: number }

export interface RaumStand {
  code: string; zufall: { a: number }; plaetze: Platz[]; chef: string; phase: RaumPhase;
  spiel?: SpielStand; spielNr: number; zuletzt: Partial<Record<Situation, string>>;
  aktivUm: number; naechsteId: number; ende?: AnHandy;
  eigene?: { fragen: Frage[]; modus: EigeneModus; von: string };
  /** neu per VAR anerkannt, holt der Server ab (nimmVarFunde) */
  varFunde?: VarFund[];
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
    for (const f of stand.eigene?.fragen ?? []) this.fragenNach.set(f.id, f);
    // Ältere gespeicherte Stände (vor VAR/Bank) ergänzen
    const sp = stand.spiel;
    if (sp) {
      sp.extra ??= []; sp.varNr ??= 0; sp.bank ??= {}; sp.comeback ??= []; sp.reaktionUm ??= {};
      sp.stats ??= { steil: {}, fehler: {}, raus: [], var: 0 };
      sp.stats.raus ??= [];
    }
  }

  /** Per VAR anerkannte Antworten seit dem letzten Abholen. */
  nimmVarFunde(): VarFund[] {
    const f = this.s.varFunde ?? [];
    this.s.varFunde = undefined;
    return f;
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
        raus.push(...this.zurKabine());
        break;
      }
      case 'nochmal': {
        // Chef: alle zurück und sofort wieder Anpfiff. Andere: wie „zurück in die Kabine“.
        if (this.s.phase === 'spiel') break;
        if (this.s.phase === 'ende') raus.push(...this.zurKabine());
        if (id === this.s.chef) raus.push(...this.anpfiff(jetzt));
        break;
      }
      case 'eigene': {
        if (id !== this.s.chef || this.s.phase !== 'kabine') break;
        const fragen = m.modus === 'aus' ? [] : baueEigene(m.fragen);
        if (this.s.eigene) for (const f of this.s.eigene.fragen) this.fragenNach.delete(f.id);
        const modus: EigeneModus = m.modus === 'nur' ? 'nur' : 'mix';
        this.s.eigene = fragen.length ? { fragen, modus, von: p.name } : undefined;
        for (const f of fragen) this.fragenNach.set(f.id, f);
        raus.push(this.kabine());
        break;
      }
      case 'gilt': raus.push(...this.gilt(id, m.nr, jetzt)); break;
      case 'tipp': raus.push(...this.tipp(id, m.auf, jetzt)); break;
      case 'reaktion': {
        const sp = this.s.spiel;
        const ich = sp?.z.spieler.find((x) => x.id === id);
        if (this.s.phase !== 'spiel' || !sp || !ich || ich.herzen > 0) break;
        if (!Number.isInteger(m.r) || m.r < 0 || m.r >= REAKTIONEN.length) break;
        if (jetzt - (sp.reaktionUm[id] ?? -Infinity) < REAKTION_ABSTAND) break;
        sp.reaktionUm[id] = jetzt;
        raus.push({ an: ALLE, e: { t: 'reaktion', id, r: m.r } });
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
        const f = this.frageX()!;
        let r: { z: Zustand; e: Ereignis }, text: string;
        if (m.t === 'wahl') {
          if (!Number.isInteger(m.idx) || m.idx < 0 || m.idx >= f.antworten.length) break;
          r = nimmAntwort(sp.z, f, id, m.idx, jetzt); text = f.antworten[m.idx].name;
        } else { text = m.text.slice(0, 60); r = this.antworteX(id, text, jetzt); }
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
    let ids = mische(this.r, pool).map((f) => ({ f, k: reihe[f.stufe] + this.r() * 1.4 })).sort((a, b) => a.k - b.k).map((x) => x.f.id);
    // Eigene Fragen: nur die, oder zufällig zwischen die Fußballfragen gestreut
    const eigene = this.s.eigene ? mische(this.r, this.s.eigene.fragen).map((f) => f.id) : [];
    if (eigene.length && this.s.eigene!.modus === 'nur') ids = eigene;
    else for (const e of eigene) ids.splice(Math.floor(this.r() * (Math.min(ids.length, eigene.length * 3) + 1)), 0, e);
    const z = neuesSpiel(mit.map((p) => ({ id: p.id, name: p.name })), ids);
    this.s.spielNr++;
    this.s.phase = 'spiel';
    const starter = mit[Math.floor(this.r() * mit.length)].id;
    this.s.spiel = { nr: this.s.spielNr, z, fragen: ids, herzenStart: z.spieler[0].herzen, starter, weiterUm: jetzt + ANPFIFF_PAUSE, versuch: 0,
      extra: [], varNr: 0, bank: {}, comeback: [], reaktionUm: {}, stats: { steil: {}, fehler: {}, raus: [], var: 0 } };
    for (const p of this.s.plaetze) p.zuschauer = !mit.includes(p);
    return [this.kabine(), { an: ALLE, e: { t: 'anpfiff', spiel: this.s.spielNr, spieler: this.info() } }];
  }

  private weiter(t: number): Raus[] {
    const sp = this.s.spiel!;
    sp.weiterUm = undefined;
    const raus: Raus[] = [];
    // Comeback von der Bank: mit einem Herz zurück, bevor die nächste Runde beginnt
    for (const id of sp.comeback) {
      const p = this.platz(id);
      if (!p || (!p.bot && !p.verbunden)) continue;
      sp.z = { ...sp.z, spieler: sp.z.spieler.map((x) => (x.id === id ? { ...x, herzen: 1, weg: false } : x)) };
      raus.push({ an: ALLE, e: { t: 'zurueck', id, spruch: this.spr('zurueck', { name: this.name(id) }), spieler: this.info() } });
    }
    sp.comeback = [];
    sp.extra = [];
    sp.z = sp.z.phase === 'kabine' ? starteRunde(sp.z, t, this.r, sp.starter) : naechsteRunde(sp.z, t, this.r);
    if (sp.z.phase === 'ende') return [...raus, ...this.ende()];
    this.botTipps();
    return [...raus, { an: ALLE, e: this.rundeNachricht() }, ...this.planeBot(t, 800)];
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
      const f = this.frageX()!;
      raus.push({ an: id, e: this.rundeNachricht({ genannt: sp.z.genannt.map((g) => f.antworten[g.idx].name), seitMs: jetzt - sp.z.rundeSeit }) });
      const v = sp.var;
      if (v && v.von !== id) raus.push({ an: id, e: { t: 'var', id: v.von, text: v.text, noetig: v.noetig, stimmen: v.stimmen.length, offen: true, nr: v.nr } });
    }
    return raus;
  }

  private knall(t: number): Raus[] {
    const sp = this.s.spiel!;
    const ballMs = t - sp.z.ballSeit;
    const { z, e } = tick(sp.z, t);
    if (!e || e.art !== 'knall') return [];
    sp.z = z; sp.plan = undefined;
    const varZu = this.varZu();
    const st = sp.stats;
    if (ballMs < 2000 && (!st.schnell || ballMs < st.schnell.ms)) st.schnell = { id: e.verlierer, ms: ballMs };
    if (e.raus && !st.erster) st.erster = e.verlierer;
    if (e.raus) st.raus.push(e.verlierer);
    const zurueck = this.werteTippsAus(e.verlierer);
    const f = this.frage()!;
    const genannt = new Set(z.genannt.map((g) => g.idx));
    const offen = f.antworten.map((a, i) => ({ a, i })).filter(({ i }) => !genannt.has(i));
    // 3–5 Antworten, die noch gegangen wären: zwei bekannte, der Rest gemischt
    const bekannt = offen.slice(0, 2), rest = mische(this.r, offen.slice(2)).slice(0, 1 + Math.floor(this.r() * 3));
    const name = this.name(e.verlierer);
    sp.weiterUm = t + PAUSE_NACH_KNALL;
    const raus: Raus[] = [...varZu, { an: ALLE, e: {
      t: 'knall', verlierer: e.verlierer, raus: e.raus, spruch: this.spr('knall', { name }),
      rausSpruch: e.raus ? this.spr('raus', { name }) : undefined, nochMoeglich: [...bekannt, ...rest].map(({ a }) => a.name), spieler: this.info(),
    } }];
    // Bots auf der Bank reagieren manchmal
    for (const s of z.spieler) {
      const p = this.platz(s.id);
      if (p?.bot && s.herzen <= 0 && s.id !== e.verlierer && this.r() < 0.35) raus.push({ an: ALLE, e: { t: 'reaktion', id: s.id, r: Math.floor(this.r() * REAKTIONEN.length) } });
    }
    void zurueck;
    return raus;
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
    const varZu = this.varZu();
    this.s.ende = { t: 'ende', sieger, spruch: text, spieler: this.info(), bericht: this.bericht(n, text) };
    return [...varZu, { an: ALLE, e: this.s.ende }, this.kabine()];
  }

  /** Spielbericht: Schlagzeile, seltenste Antwort, peinlichster Moment, meiste Steilpässe. */
  private bericht(sieger: string[], spruch = ''): Bericht {
    const sp = this.s.spiel!;
    const st = sp.stats;
    // Überschrift und Spruch darunter sollen nicht gleich anfangen („Keiner gibt nach: …“ zweimal)
    const anfang = (t: string) => t.split(/\s+/).slice(0, 2).join(' ').toLowerCase();
    let ueberschrift = '';
    for (let i = 0; i < 6 && (!ueberschrift || anfang(ueberschrift) === anfang(spruch)); i++)
      ueberschrift = sieger.length > 1
        ? this.spr('schlagzeileMehrere', { namen: sieger.slice(0, -1).join(', ') + ' und ' + sieger[sieger.length - 1] })
        : sieger.length ? this.spr('schlagzeile', { name: sieger[0] }) : 'Abpfiff am Sportplatz';
    const peinlich: { w: number; text: string }[] = [];
    if (st.eigen) peinlich.push({ w: 3, text: this.spr('peinlichEigen', { name: this.name(st.eigen.id), text: st.eigen.text }) });
    if (st.schnell) peinlich.push({ w: 2.5, text: this.spr('peinlichSchnell', { name: this.name(st.schnell.id) }) });
    if (st.maxFehler && st.maxFehler.n >= 3) peinlich.push({ w: st.maxFehler.n / 2, text: this.spr('peinlichVersuche', { name: this.name(st.maxFehler.id), n: String(st.maxFehler.n), runde: String(st.maxFehler.runde) }) });
    if (st.erster) peinlich.push({ w: 1, text: this.spr('peinlichErster', { name: this.name(st.erster) }) });
    peinlich.sort((a, b) => b.w - a.w);
    const steil = Object.entries(st.steil).sort((a, b) => b[1] - a[1])[0];
    // Platzierung: Lebende nach Herzen (gleich viele = gleicher Platz), dann wer später rausflog
    const lebend = sp.z.spieler.filter((s) => s.herzen > 0).sort((a, b) => b.herzen - a.herzen);
    const raus = sp.z.spieler.filter((s) => s.herzen <= 0).sort((a, b) => st.raus.lastIndexOf(b.id) - st.raus.lastIndexOf(a.id));
    const rangfolge: { id: string; platz: number }[] = [];
    lebend.forEach((s, i) => rangfolge.push({ id: s.id, platz: i > 0 && s.herzen === lebend[i - 1].herzen ? rangfolge[i - 1].platz : i + 1 }));
    raus.forEach((s, i) => rangfolge.push({ id: s.id, platz: lebend.length + i + 1 }));
    return {
      ueberschrift, runden: sp.z.runde, rangfolge, seltenste: st.seltenste, peinlich: peinlich[0]?.text,
      steil: steil && steil[1] > 0 ? { name: this.name(steil[0]), n: steil[1] } : undefined, var: st.var,
    };
  }

  private zurKabine(): Raus[] {
    this.s.phase = 'kabine'; this.s.spiel = undefined; this.s.ende = undefined;
    // Wer im Spiel rausgeflogen ist, weil er weg war, räumt jetzt den Platz
    this.s.plaetze = this.s.plaetze.filter((x) => x.bot || x.verbunden || x.wegSeit !== undefined);
    for (const x of this.s.plaetze) x.zuschauer = false;
    if (!this.chefDa()) this.s.chef = this.neuerChef();
    return [this.kabine()];
  }

  private nachZug(von: string, text: string, { z, e }: { z: Zustand; e: Ereignis }, t: number): Raus[] {
    const sp = this.s.spiel!;
    const f = this.frageX()!;
    const nOriginal = this.frage()!.antworten.length;
    if (e.art === 'ignoriert') return [];
    sp.z = z;
    const st = sp.stats;
    if (e.art === 'fehler') {
      const p = e.pruefung;
      const genannt = new Map(z.genannt.map((g) => [g.idx, g.von]));
      const grund = p.art === 'richtig' ? 'unbekannt' : p.art;
      if (grund === 'doppelt' || grund === 'passtnicht' || grund === 'unbekannt') {
        const k = `${z.runde}:${von}`;
        const n = (st.fehler[k] = (st.fehler[k] ?? 0) + 1);
        if (!st.maxFehler || n > st.maxFehler.n) st.maxFehler = { id: von, n, runde: z.runde };
      }
      if (p.art === 'doppelt' && genannt.get(p.idx) === von) st.eigen = { id: von, text: f.antworten[p.idx].name };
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
      if (grund === 'unbekannt') raus.push(...this.starteVar(von, text));
      if (this.platz(von)?.bot) raus.push(...this.planeBot(t, 500, p.art === 'mehrdeutig' ? p.kandidaten : undefined));
      return raus;
    }
    const varZu = this.varZu();
    if (e.art === 'pass') {
      sp.versuch = 0;
      const a = f.antworten[e.idx];
      const istVar = e.idx >= nOriginal;
      if (!istVar && a.etwa_1_von > (st.seltenste?.etwa1von ?? 1)) st.seltenste = { antwort: a.name, von: this.name(von), etwa1von: a.etwa_1_von, frage: f.text };
      if (e.steil) st.steil[von] = (st.steil[von] ?? 0) + 1;
      const n = lebende(z).filter((s) => !s.weg).length;
      const text2 = istVar ? this.spr('varGilt', { name: this.name(von) }) : e.steil
        ? (e.uebersprungen ? this.spr('steilpass', { x: this.name(e.uebersprungen) }) : n === 2 ? this.spr('steilpassZweier', { an: this.name(e.an) }) : this.spr('richtig'))
        : this.spr('richtig');
      return [...varZu, { an: ALLE, e: { t: 'pass', von, an: e.an, name: a.name, etwa1von: a.etwa_1_von, steil: e.steil, uebersprungen: e.uebersprungen, spruch: text2, var: istVar || undefined } },
        ...this.planeBot(t, 700)];
    }
    if (e.art === 'leergespielt') {
      sp.plan = undefined;
      sp.weiterUm = t + PAUSE_NACH_KNALL;
      for (const b of Object.values(sp.bank)) if (b.fuerRunde === z.runde) { b.auf = undefined; b.fuerRunde = undefined; }
      return [...varZu, { an: ALLE, e: { t: 'leer', von, name: f.antworten[e.idx].name, spruch: this.spr('leer') } }];
    }
    return varZu;
  }

  // ---------- VAR ----------

  /** Wer beim VAR abstimmen darf: alle anderen Menschen im Spiel (auch auf der Bank), die verbunden sind. */
  private varWaehler(von: string) {
    const sp = this.s.spiel!;
    return sp.z.spieler.filter((s) => s.id !== von).map((s) => this.platz(s.id)).filter((p): p is Platz => !!p && !p.bot && p.verbunden);
  }

  private starteVar(von: string, text: string): Raus[] {
    const sp = this.s.spiel!;
    const t = text.replace(/\s+/g, ' ').trim();
    if (this.platz(von)?.bot || t.length < 2 || sp.z.dran !== von) return [];
    const waehler = this.varWaehler(von);
    if (!waehler.length) return this.varZu();
    const noetig = Math.min(sp.z.spieler.length <= 4 ? 1 : 2, waehler.length);
    sp.var = { nr: ++sp.varNr, von, text: t, stimmen: [], noetig, runde: sp.z.runde };
    return [{ an: ALLE, e: { t: 'var', id: von, text: t, noetig, stimmen: 0, offen: true, nr: sp.var.nr } }];
  }

  /** VAR beenden (Ball weg, Knall, Ende). */
  private varZu(): Raus[] {
    const sp = this.s.spiel;
    const v = sp?.var;
    if (!sp || !v) return [];
    sp.var = undefined;
    return [{ an: ALLE, e: { t: 'var', id: v.von, text: v.text, noetig: v.noetig, stimmen: v.stimmen.length, offen: false, nr: v.nr } }];
  }

  private gilt(id: string, nr: number, t: number): Raus[] {
    const sp = this.s.spiel;
    const v = sp?.var;
    if (this.s.phase !== 'spiel' || !sp || !v || nr !== v.nr || id === v.von || v.stimmen.includes(id)) return [];
    if (!this.varWaehler(v.von).some((p) => p.id === id)) return [];
    v.stimmen.push(id);
    if (v.stimmen.length < v.noetig) return [{ an: ALLE, e: { t: 'var', id: v.von, text: v.text, noetig: v.noetig, stimmen: v.stimmen.length, offen: true, nr: v.nr } }];
    if (sp.z.phase !== 'laeuft' || sp.z.dran !== v.von || sp.z.runde !== v.runde) return this.varZu();
    const f = this.frage()!;
    const name = v.text.slice(0, 40);
    sp.extra.push(name);
    sp.stats.var++;
    if (!f.id.startsWith('eigen-')) (this.s.varFunde ??= []).push({ frage: f.id, fragetext: f.text, text: name, um: t });
    const fx = this.frageX()!;
    return this.nachZug(v.von, name, nimmAntwort(sp.z, fx, v.von, fx.antworten.length - 1, t), t);
  }

  /** Antwort prüfen, auch gegen die per VAR anerkannten Antworten dieser Runde. */
  private antworteX(id: string, text: string, t: number): { z: Zustand; e: Ereignis } {
    const sp = this.s.spiel!;
    const f = this.frage()!;
    const k = kompakt(text);
    const i = sp.extra.findIndex((x) => kompakt(x) === k);
    if (i >= 0 && sp.z.phase === 'laeuft' && sp.z.dran === id && t < sp.z.knallUm) {
      return { z: sp.z, e: { art: 'fehler', von: id, pruefung: { art: 'doppelt', idx: f.antworten.length + i } } };
    }
    return antworte(sp.z, this.frageX()!, this.index(f), id, text, t);
  }

  // ---------- Bank ----------

  /** Für welche Runde ein Tipp jetzt zählt: in den ersten Sekunden noch für die laufende, sonst für die nächste. */
  private tippRunde(t: number) {
    const z = this.s.spiel!.z;
    return z.phase === 'laeuft' && t - z.rundeSeit < TIPP_FENSTER ? z.runde : z.runde + 1;
  }

  private tipp(id: string, auf: string, t: number): Raus[] {
    const sp = this.s.spiel;
    if (this.s.phase !== 'spiel' || !sp) return [];
    const ich = sp.z.spieler.find((s) => s.id === id);
    if (!ich || ich.herzen > 0 || !sp.z.spieler.some((s) => s.id === auf && s.herzen > 0)) return [];
    const b = (sp.bank[id] ??= { treffer: 0, zurueck: false });
    b.auf = auf; b.fuerRunde = this.tippRunde(t);
    return [{ an: ALLE, e: { t: 'leute', spieler: this.info() } }];
  }

  /** Beim Knall: richtige Tipps zählen. Wer genug hat, kommt (einmal pro Spiel) zur nächsten Runde zurück. */
  private werteTippsAus(verlierer: string): string[] {
    const sp = this.s.spiel!;
    const zurueck: string[] = [];
    for (const [id, b] of Object.entries(sp.bank)) {
      if (b.fuerRunde !== sp.z.runde || !b.auf) continue;
      if (b.auf === verlierer) b.treffer++;
      b.auf = undefined; b.fuerRunde = undefined;
      if (b.treffer >= TREFFER_FUER_COMEBACK && !b.zurueck) { b.zurueck = true; zurueck.push(id); }
    }
    sp.comeback.push(...zurueck);
    return zurueck;
  }

  /** Bots auf der Bank tippen zu Rundenbeginn auf irgendwen. */
  private botTipps() {
    const sp = this.s.spiel!;
    const lebend = lebende(sp.z);
    for (const s of sp.z.spieler) {
      if (s.herzen > 0 || !this.platz(s.id)?.bot || !lebend.length) continue;
      const b = (sp.bank[s.id] ??= { treffer: 0, zurueck: false });
      b.auf = lebend[Math.floor(this.r() * lebend.length)].id; b.fuerRunde = sp.z.runde;
    }
  }

  private getrenntImSpiel(id: string, t: number): Raus[] {
    const sp = this.s.spiel;
    const raus: Raus[] = [];
    if (this.s.phase === 'spiel' && sp && sp.z.spieler.some((x) => x.id === id && x.herzen > 0 && !x.weg)) {
      const vorher = sp.z.dran;
      sp.z = setzeWeg(sp.z, id, true, t);
      if (sp.z.phase === 'laeuft' && sp.z.dran !== vorher) {
        raus.push(...this.varZu(), { an: ALLE, e: { t: 'weiter', von: vorher, an: sp.z.dran } }, ...this.planeBot(t, 900));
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
      if (sp.z.spieler.some((x) => x.id === id && x.herzen > 0)) sp.stats.raus.push(id);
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
    const r = pl.idx !== undefined ? nimmAntwort(sp.z, this.frageX()!, pl.id, pl.idx, t) : this.antworteX(pl.id, pl.text, t);
    return this.nachZug(pl.id, pl.text, r, t);
  }

  // ---------- Hilfen ----------

  private frage() { const sp = this.s.spiel; return sp ? this.fragenNach.get(sp.fragen[sp.z.runde - 1]) : undefined; }
  /** Die Frage samt den per VAR anerkannten Antworten dieser Runde (hinten angehängt, Seltenheit 1). */
  private frageX(): Frage | undefined {
    const f = this.frage(); const sp = this.s.spiel;
    if (!f || !sp?.extra.length) return f;
    return { ...f, antworten: [...f.antworten, ...sp.extra.map((name, i) => ({ qid: 'var' + i, name, varianten: [], sprachversionen: 0, bekanntheit: 0, etwa_1_von: 1 }))] };
  }
  private index(f: Frage) {
    let ix = indexe.get(f.id);
    if (!ix) {
      if (indexe.size > 400) for (const k of indexe.keys()) if (k.startsWith('eigen-')) indexe.delete(k);
      ix = baueIndex(f, this.namen); indexe.set(f.id, ix);
    }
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
      const b = sp.bank[s.id];
      return { id: s.id, name: s.name, herzen: s.herzen, herzenMax: sp.herzenStart, weg: s.weg, figur: p?.figur ?? 0, bot: !!p?.bot, aussehen: p?.aussehen,
        tipp: b?.auf, treffer: b?.treffer, zurueckGenutzt: b?.zurueck || undefined };
    });
  }

  private kabine(): Raus {
    const sp = this.s.spiel;
    const leute: KabinenPlatz[] = this.s.plaetze.map((p) => ({ id: p.id, name: p.name, figur: p.figur, bot: p.bot, verbunden: p.verbunden, zuschauer: p.zuschauer, aussehen: p.aussehen }));
    return { an: ALLE, e: { t: 'kabine', code: this.s.code, phase: this.s.phase, chef: this.s.chef, leute,
      stand: this.s.phase === 'spiel' && sp ? { runde: sp.z.runde, von: sp.fragen.length } : undefined,
      eigene: this.s.eigene ? { anzahl: this.s.eigene.fragen.length, modus: this.s.eigene.modus, von: this.s.eigene.von } : undefined } };
  }
}
