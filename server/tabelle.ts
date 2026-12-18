// Bestenliste: weltweite Tagesaufgaben-Liste (ein Durable Object für alle) und je Truppe ein Durable Object.
// Gespeichert werden nur: Hash des Geräteschlüssels, Spitzname, Figur bzw. Schal-Farben, Punkte je Tag.
import { DurableObject } from 'cloudflare:workers';
import type { Aussehen } from '../src/art/figure';
import type { MeineTruppe, TruppenStand, TruppenZeile, WeltErgebnis, WeltListe } from '../shared/tabelle-typen';
import { fuehrung, tagDavor, truppenPokale, type TruppenTag } from '../shared/tag';

/** Tagesergebnisse bleiben so lange in der weltweiten Liste (danach zählt nur noch die Summe). */
const WELT_TAGE = 60;
/** Ergebnisse je Anschluss und Tag (gegen massenhaft erfundene Geräte) */
const JE_ANSCHLUSS = 30;
const JAHR_MS = 365 * 86_400_000;
export const TRUPPE_MAX = 30;

const zahl = (v: unknown) => Number(v ?? 0);
const schalAus = (s: unknown): [string, string] | null => { try { const x = JSON.parse(String(s)); return Array.isArray(x) && x.length === 2 ? [String(x[0]), String(x[1])] : null; } catch { return null; } };

export class WeltDO extends DurableObject {
  private sql: SqlStorage;
  constructor(ctx: DurableObjectState, env: unknown) {
    super(ctx, env as never);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS geraet(h TEXT PRIMARY KEY, name TEXT, schal TEXT, gesamt INTEGER DEFAULT 0, tage INTEGER DEFAULT 0,
        letzter TEXT DEFAULT '', serie INTEGER DEFAULT 0, beste_serie INTEGER DEFAULT 0, bester_platz INTEGER DEFAULT 0);
      CREATE INDEX IF NOT EXISTS geraet_g ON geraet(gesamt DESC);
      CREATE TABLE IF NOT EXISTS tag(datum TEXT, h TEXT, punkte INTEGER, um INTEGER, selten INTEGER DEFAULT 0, selten_name TEXT DEFAULT '', PRIMARY KEY(datum, h));
      CREATE INDEX IF NOT EXISTS tag_p ON tag(datum, punkte DESC);
      CREATE TABLE IF NOT EXISTS anschluss(datum TEXT, ip TEXT, n INTEGER, PRIMARY KEY(datum, ip));`);
  }

  private platzAm(datum: string, punkte: number) {
    const r = this.sql.exec('SELECT SUM(punkte > ?) AS besser, SUM(punkte < ?) AS schlechter, COUNT(*) AS alle FROM tag WHERE datum = ?', punkte, punkte, datum).one();
    const von = zahl(r.alle);
    return { platz: zahl(r.besser) + 1, von, prozent: von > 1 ? Math.round((100 * zahl(r.schlechter)) / (von - 1)) : 100 };
  }

  /** Ein Tagesergebnis eintragen (je Gerät und Tag nur einmal). */
  async melde(h: string, name: string, schal: [string, string] | null, datum: string, punkte: number, ip: string, selten = 0, seltenName = ''): Promise<WeltErgebnis | { fehler: string }> {
    const alt = this.sql.exec('SELECT punkte FROM tag WHERE datum = ? AND h = ?', datum, h).toArray()[0];
    if (alt) return { ...this.platzAm(datum, zahl(alt.punkte)), doppelt: true };
    const a = this.sql.exec('SELECT n FROM anschluss WHERE datum = ? AND ip = ?', datum, ip).toArray()[0];
    if (a && zahl(a.n) >= JE_ANSCHLUSS) return { fehler: 'Von diesem Anschluss kamen heute schon zu viele Ergebnisse.' };
    this.sql.exec('INSERT INTO anschluss(datum, ip, n) VALUES(?, ?, 1) ON CONFLICT(datum, ip) DO UPDATE SET n = n + 1', datum, ip);
    this.sql.exec('INSERT INTO tag(datum, h, punkte, um, selten, selten_name) VALUES(?, ?, ?, ?, ?, ?)', datum, h, punkte, Date.now(), selten, seltenName);
    const g = this.sql.exec('SELECT letzter, serie, beste_serie FROM geraet WHERE h = ?', h).toArray()[0];
    const serie = g && g.letzter === tagDavor(datum) ? zahl(g.serie) + 1 : g && g.letzter === datum ? zahl(g.serie) : 1;
    this.sql.exec(`INSERT INTO geraet(h, name, schal, gesamt, tage, letzter, serie, beste_serie) VALUES(?, ?, ?, ?, 1, ?, ?, ?)
      ON CONFLICT(h) DO UPDATE SET name = excluded.name, schal = excluded.schal, gesamt = gesamt + excluded.gesamt, tage = tage + 1,
        letzter = MAX(letzter, excluded.letzter), serie = excluded.serie, beste_serie = MAX(beste_serie, excluded.serie)`,
      h, name, JSON.stringify(schal), punkte, datum, serie, Math.max(serie, zahl(g?.beste_serie)));
    const erg = this.platzAm(datum, punkte);
    this.sql.exec('UPDATE geraet SET bester_platz = CASE WHEN bester_platz = 0 OR bester_platz > ? THEN ? ELSE bester_platz END WHERE h = ?', erg.platz, erg.platz, h);
    this.aufraeumen(datum);
    return erg;
  }

  private aufraeumen(datum: string) {
    this.sql.exec('DELETE FROM tag WHERE datum < ?', tagDavor(datum, WELT_TAGE));
    this.sql.exec('DELETE FROM anschluss WHERE datum < ?', tagDavor(datum, 1));
    // Geräte, die ein Jahr nicht gespielt haben, fallen raus
    this.sql.exec('DELETE FROM geraet WHERE letzter < ?', tagDavor(datum, 365));
  }

  /** Liste „heute“ (Tagesaufgabe dieses Tages) oder „ewig“ (Summe aller Tage), mit dem eigenen Platz. */
  async liste(art: 'heute' | 'ewig', datum: string, h: string, n = 50): Promise<WeltListe> {
    if (art === 'heute') {
      const oben = this.sql.exec('SELECT t.h, t.punkte, g.name, g.schal FROM tag t JOIN geraet g ON g.h = t.h WHERE t.datum = ? ORDER BY t.punkte DESC, t.um ASC LIMIT ?', datum, n).toArray();
      const anzahl = zahl(this.sql.exec('SELECT COUNT(*) AS n FROM tag WHERE datum = ?', datum).one().n);
      const mein = this.sql.exec('SELECT t.punkte, g.name, g.schal FROM tag t JOIN geraet g ON g.h = t.h WHERE t.datum = ? AND t.h = ?', datum, h).toArray()[0];
      const p = mein ? this.platzAm(datum, zahl(mein.punkte)) : null;
      return {
        art, datum, anzahl,
        oben: oben.map((r) => ({ name: String(r.name), schal: schalAus(r.schal), punkte: zahl(r.punkte), ich: r.h === h })),
        ich: mein && p ? { name: String(mein.name), schal: schalAus(mein.schal), punkte: zahl(mein.punkte), platz: p.platz, ich: true } : null,
        prozent: p ? p.prozent : null,
      };
    }
    const oben = this.sql.exec('SELECT h, name, schal, gesamt, tage FROM geraet WHERE gesamt > 0 ORDER BY gesamt DESC, tage ASC LIMIT ?', n).toArray();
    const anzahl = zahl(this.sql.exec('SELECT COUNT(*) AS n FROM geraet WHERE gesamt > 0').one().n);
    const mein = this.sql.exec('SELECT name, schal, gesamt, tage FROM geraet WHERE h = ?', h).toArray()[0];
    let ich: WeltListe['ich'] = null, prozent: number | null = null;
    if (mein && zahl(mein.gesamt) > 0) {
      const r = this.sql.exec('SELECT SUM(gesamt > ?) AS besser, SUM(gesamt < ?) AS schlechter FROM geraet WHERE gesamt > 0', mein.gesamt, mein.gesamt).one();
      ich = { name: String(mein.name), schal: schalAus(mein.schal), punkte: zahl(mein.gesamt), tage: zahl(mein.tage), platz: zahl(r.besser) + 1, ich: true };
      prozent = anzahl > 1 ? Math.round((100 * zahl(r.schlechter)) / (anzahl - 1)) : 100;
    }
    return { art, datum, anzahl, oben: oben.map((r) => ({ name: String(r.name), schal: schalAus(r.schal), punkte: zahl(r.gesamt), tage: zahl(r.tage), ich: r.h === h })), ich, prozent };
  }

  /** Ergebnisse eines Geräts ab einem Tag (wer einer Truppe beitritt, bringt heute und gestern mit). */
  async tageVon(h: string, ab: string) {
    return this.sql.exec('SELECT datum, punkte, selten, selten_name FROM tag WHERE h = ? AND datum >= ?', h, ab).toArray()
      .map((r) => ({ datum: String(r.datum), punkte: zahl(r.punkte), selten: zahl(r.selten), seltenName: String(r.selten_name ?? '') }));
  }

  /** Für die Vitrine: Serien und bester Platz eines Geräts. */
  async ich(h: string, heute: string) {
    const g = this.sql.exec('SELECT letzter, serie, beste_serie, bester_platz FROM geraet WHERE h = ?', h).toArray()[0];
    if (!g) return { serie: 0, besteSerie: 0, besterPlatz: 0 };
    const laeuft = g.letzter === heute || g.letzter === tagDavor(heute);
    return { serie: laeuft ? zahl(g.serie) : 0, besteSerie: zahl(g.beste_serie), besterPlatz: zahl(g.bester_platz) };
  }
}

/** Eine feste Gruppe. Löscht sich selbst nach einem Jahr ohne Tagesaufgabe. */
export class TruppeDO extends DurableObject {
  private sql: SqlStorage;
  constructor(ctx: DurableObjectState, env: unknown) {
    super(ctx, env as never);
    this.sql = ctx.storage.sql;
  }

  /** Tabellen erst beim Gründen anlegen: ein falsch getippter Code legt so nichts an. */
  private tabellen() {
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT);
      CREATE TABLE IF NOT EXISTS mitglied(h TEXT PRIMARY KEY, name TEXT, aussehen TEXT, seit INTEGER);
      CREATE TABLE IF NOT EXISTS tag(datum TEXT, h TEXT, punkte INTEGER, selten INTEGER, selten_name TEXT, PRIMARY KEY(datum, h));`);
  }

  /** Code der Truppe, undefined wenn es sie (noch oder nicht mehr) nicht gibt. */
  private code(): string | undefined {
    try { return this.sql.exec("SELECT v FROM meta WHERE k = 'code'").toArray()[0]?.v as string | undefined; } catch { return undefined; }
  }
  private async loeschen() { await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); }
  private async lebt() { await this.ctx.storage.setAlarm(Date.now() + JAHR_MS); }

  /** Neue Truppe. false, wenn es den Code schon gibt. */
  async gruende(code: string, h: string, name: string, aussehen: Aussehen | null): Promise<boolean> {
    if (this.code()) return false;
    this.tabellen();
    this.sql.exec("INSERT INTO meta(k, v) VALUES('code', ?)", code);
    this.sql.exec('INSERT INTO mitglied(h, name, aussehen, seit) VALUES(?, ?, ?, ?)', h, name, JSON.stringify(aussehen), Date.now());
    await this.lebt();
    return true;
  }

  async rein(h: string, name: string, aussehen: Aussehen | null): Promise<'ok' | 'unbekannt' | 'voll'> {
    if (!this.code()) return 'unbekannt';
    const schon = this.sql.exec('SELECT 1 FROM mitglied WHERE h = ?', h).toArray().length > 0;
    if (!schon && zahl(this.sql.exec('SELECT COUNT(*) AS n FROM mitglied').one().n) >= TRUPPE_MAX) return 'voll';
    this.sql.exec('INSERT INTO mitglied(h, name, aussehen, seit) VALUES(?, ?, ?, ?) ON CONFLICT(h) DO UPDATE SET name = excluded.name, aussehen = excluded.aussehen',
      h, name, JSON.stringify(aussehen), Date.now());
    await this.lebt();
    return 'ok';
  }

  /** Austreten: Mitglied und seine Tage werden gelöscht. Letzter raus → Truppe weg. */
  async raus(h: string) {
    if (!this.code()) return;
    this.sql.exec('DELETE FROM mitglied WHERE h = ?', h);
    this.sql.exec('DELETE FROM tag WHERE h = ?', h);
    if (zahl(this.sql.exec('SELECT COUNT(*) AS n FROM mitglied').one().n) === 0) await this.loeschen();
  }

  /** Tagesergebnis eines Mitglieds (Server hat es nachgerechnet). */
  async melde(h: string, name: string, aussehen: Aussehen | null, datum: string, punkte: number, selten: number, seltenName: string) {
    if (!this.code()) return false;
    if (!this.sql.exec('SELECT 1 FROM mitglied WHERE h = ?', h).toArray().length) return false;
    this.sql.exec('UPDATE mitglied SET name = ?, aussehen = ? WHERE h = ?', name, JSON.stringify(aussehen), h);
    this.sql.exec('INSERT OR IGNORE INTO tag(datum, h, punkte, selten, selten_name) VALUES(?, ?, ?, ?, ?)', datum, h, punkte, selten, seltenName);
    // Ältere Tage als 13 Monate braucht keine Wertung mehr (die ewige Summe steht im Mitglied … und in den Pokalen)
    this.sql.exec('DELETE FROM tag WHERE datum < ?', tagDavor(datum, 400));
    await this.lebt();
    return true;
  }

  private tage(): TruppenTag[] {
    return this.sql.exec('SELECT datum, h, punkte, selten, selten_name FROM tag').toArray()
      .map((r) => ({ datum: String(r.datum), wer: String(r.h), punkte: zahl(r.punkte), selten: zahl(r.selten), seltenName: String(r.selten_name ?? '') }));
  }

  async stand(h: string, heute: string): Promise<TruppenStand | null> {
    const code = this.code();
    if (!code) return null;
    const mitglieder = this.sql.exec('SELECT h, name, aussehen FROM mitglied ORDER BY seit').toArray();
    const tage = this.tage();
    const pokale = truppenPokale(tage, heute);
    const namen = new Map(mitglieder.map((m) => [String(m.h), String(m.name)] as [string, string]));
    const zeilen: TruppenZeile[] = mitglieder.map((m) => {
      const meine = tage.filter((t) => t.wer === m.h);
      let aussehen: Aussehen | null = null;
      try { aussehen = JSON.parse(String(m.aussehen)); } catch { /* keine Figur */ }
      return {
        name: String(m.name), aussehen, tage: meine.length, punkte: meine.reduce((s, t) => s + t.punkte, 0), ich: m.h === h,
        pokale: pokale.filter((p) => p.wer === m.h).map((p) => p.art === 'woche' ? 'p' : p.art === 'monat' ? 's' : 'w'),
      };
    }).sort((a, b) => b.punkte - a.punkte || b.tage - a.tage);
    const f = fuehrung(tage, heute, 'woche');
    const vorn = f.liste.find(([wer]) => namen.has(wer));
    const letzte = [...pokale].reverse().find((p) => namen.has(p.wer));
    return {
      code, drin: namen.has(h), mitglieder: zeilen,
      woche: vorn ? { kw: f.kw, name: namen.get(vorn[0])!, punkte: vorn[1] } : null,
      neu: letzte ? { art: letzte.art, name: namen.get(letzte.wer)!, zeit: letzte.zeit, punkte: letzte.punkte, selten: letzte.selten, antwort: letzte.name } : null,
    };
  }

  /** Für die Vitrine: Pokale eines Mitglieds und der Stand im laufenden Monat. */
  async meine(h: string, heute: string): Promise<MeineTruppe | null> {
    if (!this.code() || !this.sql.exec('SELECT 1 FROM mitglied WHERE h = ?', h).toArray().length) return null;
    const tage = this.tage();
    const p = truppenPokale(tage, heute).filter((x) => x.wer === h);
    const sel = p.filter((x) => x.art === 'selten').sort((a, b) => (b.selten ?? 0) - (a.selten ?? 0))[0];
    const namen = new Map(this.sql.exec('SELECT h, name FROM mitglied').toArray().map((m) => [String(m.h), String(m.name)] as [string, string]));
    const m = fuehrung(tage, heute, 'monat').liste.filter(([wer]) => namen.has(wer));
    const mein = m.find(([wer]) => wer === h)?.[1] ?? 0;
    return {
      woche: p.filter((x) => x.art === 'woche').length, monat: p.filter((x) => x.art === 'monat').length,
      selten: sel ? { selten: sel.selten!, name: sel.name ?? '', zeit: sel.zeit } : null,
      monatLaeuft: m.length ? { fuehrer: namen.get(m[0][0])!, rueckstand: m[0][1] - mein, ichVorn: m[0][0] === h } : null,
    };
  }

  async alarm() {
    // Ein Jahr ohne Tagesaufgabe und ohne Beitritt: Truppe löschen
    await this.loeschen();
  }
}
