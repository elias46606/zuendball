// Tagesaufgabe: jeden Tag dieselben fünf Fragen für alle (aus dem Datum gewürfelt). Punkte nach Seltenheit der Antwort.
// Läuft im Handy und genauso auf dem Server, der die Punkte für die Tabelle nachrechnet.
import type { Frage, Namen } from './logik/typen';
import { zufall } from './logik/zufall';
import { baueIndex, pruefe } from './logik/erkennen';

export const FRAGEN_JE_TAG = 5;
export const SEKUNDEN_JE_FRAGE = 30;

const BERLIN = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' });
/** Der Tag der Tagesaufgabe ist der Kalendertag in Deutschland (gleiche Fragen für alle, auch weltweit). */
export const tagBerlin = (ms = Date.now()) => BERLIN.format(new Date(ms));

/** Datum → Startwert für den Zufall (gleich für alle, die am selben Tag spielen). */
const saat = (datum: string) => [...datum].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 2166136261);

export function tagesFragen(datum: string, fragen: readonly Frage[]): Frage[] {
  const r = zufall(saat(datum));
  const l = [...fragen];
  for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
  const stufe = { stammtisch: 0, kenner: 1, nerd: 2 };
  return l.slice(0, FRAGEN_JE_TAG).sort((a, b) => stufe[a.stufe] - stufe[b.stufe]);
}

/** Richtige Antwort: 100 Grundpunkte plus 100 je Verdopplung der Seltenheit („etwa 1 von 8“ → 400). */
export const punkteFuer = (etwa1von: number) => 100 + Math.round(100 * Math.log2(Math.max(1, etwa1von)));

/** Was das Handy je Frage schickt: Frage-ID, getippter Text, gewählte Antwort (Index). null = abgepfiffen. */
export type TagEingabe = { id: string; text: string; idx: number } | null;
export interface TagWertung { punkte: number; antworten: Array<{ idx: number; etwa1von: number; punkte: number } | null> }

/**
 * Rechnet eine Tagesaufgabe nach. Gilt nur, was der getippte Text wirklich trifft
 * (auch über „meinst du …?“ oder die Auswahl bei mehrdeutigen Namen). Falsche Fragen-IDs → Fehler (alte Seite).
 */
export function werteTag(datum: string, fragen: readonly Frage[], namen: Namen, eingaben: unknown): TagWertung | { fehler: string } {
  const heute = tagesFragen(datum, fragen);
  if (!Array.isArray(eingaben) || eingaben.length !== heute.length) return { fehler: 'form' };
  const antworten: TagWertung['antworten'] = [];
  for (let i = 0; i < heute.length; i++) {
    const e = eingaben[i] as TagEingabe | undefined;
    const f = heute[i];
    if (e == null) { antworten.push(null); continue; }
    if (typeof e !== 'object' || e.id !== f.id) return { fehler: 'fragen' };
    if (typeof e.text !== 'string' || e.text.length > 80 || !Number.isInteger(e.idx) || e.idx < 0 || e.idx >= f.antworten.length) { antworten.push(null); continue; }
    const p = pruefe(baueIndex(f, namen), e.text, new Set());
    const passt = (p.art === 'richtig' || p.art === 'meinstdu') ? p.idx === e.idx : p.art === 'mehrdeutig' ? p.kandidaten.includes(e.idx) : false;
    if (!passt) { antworten.push(null); continue; }
    const etwa1von = f.antworten[e.idx].etwa_1_von;
    antworten.push({ idx: e.idx, etwa1von, punkte: punkteFuer(etwa1von) });
  }
  return { punkte: antworten.reduce((s, a) => s + (a?.punkte ?? 0), 0), antworten };
}

// ---------- Kalender (Wochen Mo–So, Monate) ----------

const alsUTC = (datum: string) => Date.UTC(+datum.slice(0, 4), +datum.slice(5, 7) - 1, +datum.slice(8, 10));
const ausUTC = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const tagDavor = (datum: string, n = 1) => ausUTC(alsUTC(datum) - n * 86_400_000);

/** ISO-Kalenderwoche: { jahr, kw, montag }. */
export function kalenderwoche(datum: string) {
  const t = alsUTC(datum);
  const wt = (new Date(t).getUTCDay() + 6) % 7; // Mo = 0
  const donnerstag = t + (3 - wt) * 86_400_000;
  const jahr = new Date(donnerstag).getUTCFullYear();
  const kw = 1 + Math.floor((donnerstag - Date.UTC(jahr, 0, 1)) / (7 * 86_400_000));
  return { jahr, kw, montag: ausUTC(t - wt * 86_400_000), schluessel: `${jahr}-W${String(kw).padStart(2, '0')}` };
}

// ---------- Pokale einer Truppe ----------

export interface TruppenTag { datum: string; wer: string; punkte: number; selten: number; seltenName: string }
export type PokalArt = 'woche' | 'monat' | 'selten';
export interface Pokal { art: PokalArt; wer: string; zeit: string; punkte: number; selten?: number; name?: string; bis: string }

const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
export const monatName = (m: string) => MONATE[+m.slice(5, 7) - 1];

/**
 * Pokale aus allen gespeicherten Tagen, nur abgeschlossene Wochen/Monate, nur wenn mindestens zwei mitgespielt haben.
 * Wochenpokal: meiste Punkte Mo–So. Monatsschale: meiste Punkte im Monat. Seltenheits-Wimpel: seltenste Antwort im Monat.
 * Gleichstand: alle Besten bekommen ihn.
 */
export function truppenPokale(tage: readonly TruppenTag[], heute: string): Pokal[] {
  const aus: Pokal[] = [];
  const dieseWoche = kalenderwoche(heute).schluessel, dieserMonat = heute.slice(0, 7);
  const gruppen = (schl: (d: string) => string) => {
    const g = new Map<string, TruppenTag[]>();
    for (const t of tage) (g.get(schl(t.datum)) ?? g.set(schl(t.datum), []).get(schl(t.datum))!).push(t);
    return g;
  };
  const summen = (ts: TruppenTag[]) => { const s = new Map<string, number>(); for (const t of ts) s.set(t.wer, (s.get(t.wer) ?? 0) + t.punkte); return s; };
  const letzter = (ts: TruppenTag[]) => ts.reduce((m, t) => (t.datum > m ? t.datum : m), '');
  for (const [w, ts] of gruppen((d) => kalenderwoche(d).schluessel)) {
    if (w >= dieseWoche) continue;
    const s = summen(ts);
    if (s.size < 2) continue;
    const max = Math.max(...s.values());
    if (max <= 0) continue;
    const kw = `KW ${+w.slice(6)}`;
    const sonntag = ausUTC(alsUTC(kalenderwoche(ts[0].datum).montag) + 6 * 86_400_000);
    for (const [wer, p] of s) if (p === max) aus.push({ art: 'woche', wer, zeit: kw, punkte: p, bis: sonntag });
  }
  for (const [m, ts] of gruppen((d) => d.slice(0, 7))) {
    if (m >= dieserMonat) continue;
    const s = summen(ts);
    if (s.size < 2) continue;
    const max = Math.max(...s.values());
    const bis = letzter(ts);
    if (max > 0) for (const [wer, p] of s) if (p === max) aus.push({ art: 'monat', wer, zeit: monatName(m), punkte: p, bis });
    const sel = Math.max(...ts.map((t) => t.selten));
    if (sel > 0) for (const t of ts) if (t.selten === sel && !aus.some((x) => x.art === 'selten' && x.zeit === monatName(m) && x.wer === t.wer))
      aus.push({ art: 'selten', wer: t.wer, zeit: monatName(m), punkte: t.punkte, selten: sel, name: t.seltenName, bis });
  }
  return aus.sort((a, b) => (a.bis < b.bis ? -1 : a.bis > b.bis ? 1 : 0));
}

/** Wer führt in der laufenden Woche bzw. im laufenden Monat (Summe der Punkte je Person). */
export function fuehrung(tage: readonly TruppenTag[], heute: string, art: 'woche' | 'monat') {
  const kw = kalenderwoche(heute);
  const drin = (d: string) => art === 'woche' ? d >= kw.montag && d <= heute : d.slice(0, 7) === heute.slice(0, 7);
  const s = new Map<string, number>();
  for (const t of tage) if (drin(t.datum)) s.set(t.wer, (s.get(t.wer) ?? 0) + t.punkte);
  const liste = [...s].sort((a, b) => b[1] - a[1]);
  return { kw: kw.kw, liste };
}

// ---------- Spitznamen für die Tabellen ----------

// Kurze Sperrliste (Teilwörter, nach dem Vereinfachen). Lieber zu streng: ein gesperrter Name wird nur ersetzt.
const SPERRE = ['arschloch', 'fick', 'fotze', 'hure', 'nutte', 'wichs', 'schlampe', 'neger', 'nigg', 'nazi', 'hitler', 'siegheil', 'kanake', 'schwuchtel',
  'spast', 'missgeburt', 'vergas', 'ss88', '88', 'fuck', 'shit', 'cunt', 'bitch', 'whore', 'faggot', 'rape', 'porn', 'penis', 'pimmel', 'muschi', 'titten', 'kkk', 'retard'];
const einfach = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's').replace(/7/g, 't').replace(/[^a-z0-9]/g, '');

/** Spitzname für Tabellen: 2–14 Zeichen, Buchstaben, Ziffern, Leerzeichen, . - _ '. Sonst oder bei Schimpfwörtern: Ersatz. */
export function tabellenName(roh: unknown, ersatz: string): string {
  const n = typeof roh === 'string' ? roh.replace(/\s+/g, ' ').trim() : '';
  if (n.length < 2 || n.length > 14 || !/^[\p{L}\p{N} .\-_']+$/u.test(n)) return ersatz;
  const e = einfach(n);
  // „88“ nur als ganze Zahl sperren (nicht „1988“), der Rest als Teilwort
  if (SPERRE.some((w) => (w === '88' ? /(^|[^0-9])88([^0-9]|$)/.test(n) : e.includes(w)))) return ersatz;
  return n;
}
