// Spielleiter für die Übungsrunde, läuft im Browser. Macht genau das, was später der Server macht:
// kennt Knallzeit und Antworten, schickt dem Handy nur Ereignisse. Dazu Bots und eine künstliche Verzögerung.
import type { Frage, Namen } from '../../shared/logik/typen';
import { baueIndex, type Index } from '../../shared/logik/erkennen';
import { neuesSpiel, starteRunde, antworte, nimmAntwort, tick, naechsteRunde, lebende, type Zustand, type Ereignis } from '../../shared/logik/runde';
import { grundwert } from '../../shared/logik/lunte';
import { botZug, type BotProfil } from '../../shared/logik/bots';
import { zufall, mische, type Zufall } from '../../shared/logik/zufall';
import { spruch, type Situation } from '../../shared/sprueche';
import type { AnHandy, VomHandy, SpielerInfo } from '../../shared/protokoll';

const PAUSE_NACH_KNALL = 4600; // nächste Runde spätestens nach 5 s

export class LokalerRaum {
  private z: Zustand;
  private r: Zufall;
  private ix = new Map<string, Index>();
  private timer: ReturnType<typeof setTimeout>[] = [];
  private knallTimer?: ReturnType<typeof setTimeout>;
  private botTimer?: ReturnType<typeof setTimeout>;
  private zuletzt = new Map<Situation, string>();
  private namenVon = new Map<string, string>();

  constructor(
    spieler: { id: string; name: string }[],
    private fragen: Frage[],
    namen: Namen,
    private profile: Map<string, BotProfil>,
    private ichId: string,
    private anHandy: (e: AnHandy) => void,
    seed = Date.now(),
    private latenz = () => 40 + Math.random() * 60,
  ) {
    this.r = zufall(seed);
    this.namen = namen;
    for (const f of fragen) this.ix.set(f.id, baueIndex(f, namen));
    for (const s of spieler) this.namenVon.set(s.id, s.name);
    this.z = neuesSpiel(spieler, fragen.map((f) => f.id));
  }
  private namen: Namen;

  private jetzt() { return performance.now(); }
  private frage() { return this.fragen[this.z.runde - 1]; }
  private name(id: string) { return this.namenVon.get(id) ?? id; }
  private senden(e: AnHandy) { const t = setTimeout(() => this.anHandy(e), this.latenz()); this.timer.push(t); }
  private spr(s: Situation, w: Record<string, string> = {}) {
    const x = spruch(s, this.r, w, this.zuletzt.get(s)); this.zuletzt.set(s, x); return x;
  }
  private info(): SpielerInfo[] {
    const max = Math.max(...this.z.spieler.map((s) => s.herzen), 0);
    return this.z.spieler.map((s) => ({ id: s.id, name: s.name, herzen: s.herzen, herzenMax: Math.max(max, this.herzenStart), weg: s.weg }));
  }
  private herzenStart = 0;

  start(starter: string) {
    this.herzenStart = this.z.spieler[0]?.herzen ?? 3;
    this.z = starteRunde(this.z, this.jetzt(), this.r, starter);
    this.rundeLos();
  }

  stopp() {
    this.timer.forEach(clearTimeout);
    clearTimeout(this.knallTimer); clearTimeout(this.botTimer);
  }

  private rundeLos() {
    if (this.z.phase === 'ende') return this.ende();
    const f = this.frage();
    this.senden({
      t: 'runde', runde: this.z.runde, von: this.fragen.length, dran: this.z.dran, grundSek: grundwert(lebende(this.z).length),
      frage: { text: f.text, stufe: f.stufe, art: f.art, anzahl: f.antworten.length }, spieler: this.info(),
    });
    this.planeKnall();
    this.planeBot(800);
  }

  private planeKnall() {
    clearTimeout(this.knallTimer);
    this.knallTimer = setTimeout(() => this.pruefeKnall(), Math.max(0, this.z.knallUm - this.jetzt()) + 5);
  }

  private pruefeKnall() {
    const { z, e } = tick(this.z, this.jetzt());
    if (!e) return this.planeKnall();
    this.z = z;
    clearTimeout(this.botTimer);
    if (e.art !== 'knall') return;
    const f = this.frage();
    const genannt = new Set(z.genannt.map((g) => g.idx));
    const offen = f.antworten.map((a, i) => ({ a, i })).filter(({ i }) => !genannt.has(i));
    // 3–5 Antworten, die noch gegangen wären: zwei bekannte, der Rest gemischt
    const bekannt = offen.slice(0, 2), rest = mische(this.r, offen.slice(2)).slice(0, 1 + Math.floor(this.r() * 3));
    const nochMoeglich = [...bekannt, ...rest].map(({ a }) => a.name);
    const name = this.name(e.verlierer);
    this.senden({
      t: 'knall', verlierer: e.verlierer, raus: e.raus, spruch: this.spr('knall', { name }),
      rausSpruch: e.raus ? this.spr('raus', { name }) : undefined, nochMoeglich, spieler: this.info(),
    });
    this.timer.push(setTimeout(() => this.weiter(), PAUSE_NACH_KNALL));
  }

  private weiter() {
    this.z = naechsteRunde(this.z, this.jetzt(), this.r);
    this.rundeLos();
  }

  private ende() {
    const max = Math.max(...this.z.spieler.map((s) => s.herzen));
    const sieger = this.z.spieler.filter((s) => s.herzen === max && max > 0).map((s) => s.id);
    const n = sieger.map((id) => this.name(id));
    const spruch = n.length > 1
      ? this.spr('siegerMehrere', { namen: n.slice(0, -1).join(', ') + ' und ' + n[n.length - 1] })
      : this.spr('sieger', { name: n[0] ?? '' });
    this.senden({ t: 'ende', sieger, spruch, spieler: this.info() });
  }

  /** Nachricht vom Handy des echten Spielers. */
  vomHandy(m: VomHandy) {
    setTimeout(() => this.verarbeite(this.ichId, m), this.latenz());
  }

  private verarbeite(von: string, m: VomHandy) {
    if (m.t === 'tippe') return; // offline sieht niemand mit
    const f = this.frage();
    if (!f || this.z.phase !== 'laeuft') return;
    let r: { z: Zustand; e: Ereignis };
    let text = '';
    if (m.t === 'wahl') { r = nimmAntwort(this.z, f, von, m.idx, this.jetzt()); text = f.antworten[m.idx]?.name ?? ''; }
    else { r = antworte(this.z, f, this.ix.get(f.id)!, von, m.text, this.jetzt()); text = m.text; }
    this.nachZug(von, text, r);
  }

  private nachZug(von: string, text: string, { z, e }: { z: Zustand; e: Ereignis }) {
    const f = this.frage();
    if (e.art === 'ignoriert') return;
    this.z = z;
    if (e.art === 'fehler') {
      const p = e.pruefung;
      const genannt = new Map(z.genannt.map((g) => [g.idx, g.von]));
      const grund = p.art === 'richtig' ? 'unbekannt' : p.art;
      const sit: Situation = grund === 'doppelt' ? 'doppelt' : grund === 'passtnicht' ? 'passtnicht' : 'unbekannt';
      const wer = p.art === 'doppelt' ? this.name(genannt.get(p.idx) ?? '') : undefined;
      this.senden({
        t: 'fehler', id: von, text, grund: grund as never,
        vorschlag: p.art === 'meinstdu' ? f.antworten[p.idx].name : undefined,
        kandidaten: p.art === 'mehrdeutig' ? p.kandidaten.map((i) => ({ idx: i, name: f.antworten[i].name, schon: genannt.has(i) })) : undefined,
        wer, spruch: grund === 'mehrdeutig' || grund === 'meinstdu' || grund === 'leer' ? '' : this.spr(sit, { wer: wer ?? '' }),
      });
      if (von !== this.ichId) this.planeBot(500, p.art === 'mehrdeutig' ? p.kandidaten : undefined);
      return;
    }
    if (e.art === 'pass') {
      const a = f.antworten[e.idx];
      const n = lebende(z).filter((s) => !s.weg).length;
      const sp = e.steil
        ? (e.uebersprungen ? this.spr('steilpass', { x: this.name(e.uebersprungen) }) : n === 2 ? this.spr('steilpassZweier', { an: this.name(e.an) }) : this.spr('richtig'))
        : this.spr('richtig');
      this.senden({ t: 'pass', von, an: e.an, name: a.name, etwa1von: a.etwa_1_von, steil: e.steil, uebersprungen: e.uebersprungen, spruch: sp });
      this.planeKnall();
      this.planeBot(700);
      return;
    }
    if (e.art === 'leergespielt') {
      clearTimeout(this.knallTimer); clearTimeout(this.botTimer);
      this.senden({ t: 'leer', von, name: f.antworten[e.idx].name, spruch: this.spr('leer') });
      this.timer.push(setTimeout(() => this.weiter(), PAUSE_NACH_KNALL));
    }
  }

  // ---- Bots ----
  private versuch = 0;
  private planeBot(vorlauf: number, kandidaten?: number[]) {
    clearTimeout(this.botTimer);
    const id = this.z.dran;
    const p = this.profile.get(id);
    if (!p || this.z.phase !== 'laeuft') { this.versuch = 0; return; }
    const f = this.frage();
    const genannt = new Set(this.z.genannt.map((g) => g.idx));
    if (kandidaten) {
      // Bei Nachfrage: den ersten offenen nehmen
      const idx = kandidaten.find((i) => !genannt.has(i));
      if (idx !== undefined) {
        this.botTimer = setTimeout(() => this.nachZug(id, f.antworten[idx].name, nimmAntwort(this.z, f, id, idx, this.jetzt())), 900);
        return;
      }
    }
    const zug = botZug(f, this.namen, genannt, p, this.r, this.versuch++);
    const runde = this.z.runde;
    // Tippen sichtbar machen: Buchstabe für Buchstabe
    const start = vorlauf + zug.denkzeit;
    const schritt = zug.tippzeit / Math.max(1, zug.text.length);
    const tippZeiten: ReturnType<typeof setTimeout>[] = [];
    for (let i = 1; i <= zug.text.length; i++) {
      tippZeiten.push(setTimeout(() => {
        if (this.z.dran === id && this.z.runde === runde && this.z.phase === 'laeuft') this.senden({ t: 'tippt', id, text: zug.text.slice(0, i) });
      }, start + i * schritt));
    }
    this.timer.push(...tippZeiten);
    this.botTimer = setTimeout(() => {
      if (this.z.dran !== id || this.z.runde !== runde) return;
      const r = antworte(this.z, f, this.ix.get(f.id)!, id, zug.text, this.jetzt());
      if (r.e.art !== 'fehler') this.versuch = 0;
      this.nachZug(id, zug.text, r);
    }, start + zug.tippzeit + 250);
  }
}
