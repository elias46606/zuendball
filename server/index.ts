// Zündball-Server: Cloudflare Worker + ein Durable Object je Raum.
// Der Worker verteilt nur: /api/neu macht einen Raum auf, /api/raum/CODE ist der WebSocket.
// Alles andere ist die Seite (statische Dateien aus dist/).
import { pruefeAussehen } from '../shared/aussehen';
import { DurableObject } from 'cloudflare:workers';
import { Raum, type Raus, type RaumStand, type VarFund } from '../shared/raum';
import { FRAGEN, NAMEN } from '../shared/daten';
import { CODE_ZEICHEN, istCode, istTruppenCode, type VomHandy } from '../shared/protokoll';
import { tabellenName, tagBerlin, tagDavor, tagesFragen, werteTag } from '../shared/tag';
import { TruppeDO, WeltDO } from './tabelle';
export { TruppeDO, WeltDO } from './tabelle';
// Die ganze Seite als eine Datei (Bilder, Schriften, Skript eingebettet)
import SEITE from '../dist-einzel/index.html';

let seitenTag = '';
async function etag() {
  if (!seitenTag) {
    const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(SEITE));
    seitenTag = '"' + Array.from(new Uint8Array(h).slice(0, 12), (b) => b.toString(16).padStart(2, '0')).join('') + '"';
  }
  return seitenTag;
}

interface Env { RAUM: DurableObjectNamespace<RaumDO>; WELT: DurableObjectNamespace<WeltDO>; TRUPPE: DurableObjectNamespace<TruppeDO> }

const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

function zufallsCode(n = 4) {
  const b = crypto.getRandomValues(new Uint8Array(n));
  return Array.from(b, (x) => CODE_ZEICHEN[x % CODE_ZEICHEN.length]).join('');
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === '/api/da') return json({ ok: true });
    if (url.pathname === '/api/neu') {
      if (req.method !== 'POST') return json({ fehler: 'POST' }, 405);
      for (let i = 0; i < 8; i++) {
        const code = zufallsCode();
        const stub = env.RAUM.get(env.RAUM.idFromName(code));
        if (await stub.eroeffnen(code)) return json({ code });
      }
      return json({ fehler: 'Gerade kein Code frei. Gleich nochmal.' }, 503);
    }
    const m = url.pathname.match(/^\/api\/raum\/([A-Za-z]{4})$/);
    if (m) {
      const code = m[1].toUpperCase();
      if (!istCode(code)) return json({ fehler: 'Code' }, 404);
      if (req.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return json({ fehler: 'WebSocket erwartet' }, 426);
      return env.RAUM.get(env.RAUM.idFromName(code)).fetch(req);
    }
    if (url.pathname.startsWith('/api/tabelle/')) {
      if (req.method !== 'POST') return json({ fehler: 'POST' }, 405);
      return tabelle(url.pathname.slice(13), req, env);
    }
    // Per VAR anerkannte Antworten aus allen Räumen (keine Namen von Spielern), zum Nachtragen in die Listen
    if (url.pathname === '/api/var') return json(await env.RAUM.get(env.RAUM.idFromName(SAMMLUNG)).varListe());
    if (url.pathname.startsWith('/api/')) return json({ fehler: 'unbekannt' }, 404);
    // Jede andere Adresse (/, /r/CODE) ist die Seite
    if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Nur GET', { status: 405 });
    const tag = await etag();
    const kopf = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', etag: tag, 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' };
    if (req.headers.get('if-none-match') === tag) return new Response(null, { status: 304, headers: kopf });
    return new Response(req.method === 'HEAD' ? null : SEITE, { headers: kopf });
  },
} satisfies ExportedHandler<Env>;

// ---------- Bestenliste ----------

const hex = async (s: string) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))), (b) => b.toString(16).padStart(2, '0')).join('');
const FARBE = /^#[0-9a-f]{6}$/i;

/** Alle Tabellen-Aufrufe: POST mit JSON, darin der Geräteschlüssel `ich` (der Server speichert nur seinen Hash). */
async function tabelle(was: string, req: Request, env: Env): Promise<Response> {
  const roh = await req.text();
  if (roh.length > 8000) return json({ fehler: 'zu groß' }, 413);
  let b: Record<string, unknown>;
  try { b = JSON.parse(roh); } catch { return json({ fehler: 'JSON' }, 400); }
  if (!b || typeof b !== 'object' || typeof b.ich !== 'string' || b.ich.length < 16 || b.ich.length > 64) return json({ fehler: 'Geräteschlüssel fehlt' }, 400);
  const h = (await hex('zb-ich:' + b.ich)).slice(0, 32);
  const name = tabellenName(b.name, 'Spieler ' + parseInt(h.slice(0, 4), 16) % 1000);
  const aussehen = pruefeAussehen(b.aussehen) ?? null;
  const schal = Array.isArray(b.schal) && b.schal.length === 2 && b.schal.every((f) => typeof f === 'string' && FARBE.test(f)) ? b.schal as [string, string] : null;
  const code = typeof b.truppe === 'string' ? b.truppe.toUpperCase() : '';
  const truppe = istTruppenCode(code) ? env.TRUPPE.get(env.TRUPPE.idFromName(code)) : null;
  const welt = env.WELT.get(env.WELT.idFromName('welt'));
  const heute = tagBerlin();

  // Wer gründet oder beitritt, bringt sein Ergebnis von heute und gestern mit (sonst zählt der erste Tag nicht)
  const mitbringen = async (t: DurableObjectStub<TruppeDO>) => {
    for (const d of await welt.tageVon(h, tagDavor(heute))) await t.melde(h, name, aussehen, d.datum, d.punkte, d.selten, d.seltenName);
  };
  if (was === 'tag') {
    // Heute oder gestern (wer kurz vor Mitternacht angefangen hat)
    const datum = String(b.datum);
    if (datum !== heute && datum !== tagDavor(heute)) return json({ fehler: 'Diese Tagesaufgabe ist vorbei.' }, 409);
    const w = werteTag(datum, FRAGEN, NAMEN, b.antworten);
    if ('fehler' in w) return json({ fehler: w.fehler === 'fragen' ? 'Die Seite ist nicht mehr aktuell. Bitte neu laden.' : 'Ergebnis unvollständig.' }, 409);
    const ip = (await hex(heute + (req.headers.get('cf-connecting-ip') ?? 'lokal'))).slice(0, 16);
    // Seltenste Antwort des Tages (für den Seltenheits-Wimpel der Truppe)
    const fr = tagesFragen(datum, FRAGEN);
    let sel = 0, selName = '';
    w.antworten.forEach((a, i) => { if (a && a.etwa1von > sel) { sel = a.etwa1von; selName = fr[i].antworten[a.idx].name; } });
    const erg = await welt.melde(h, name, schal, datum, w.punkte, ip, sel, selName);
    if ('fehler' in erg) return json(erg, 429);
    if (truppe && !erg.doppelt) {
      try { await truppe.melde(h, name, aussehen, datum, w.punkte, sel, selName); } catch { /* Truppe gerade nicht erreichbar */ }
    }
    return json({ ...erg, punkte: w.punkte, antworten: w.antworten });
  }
  if (was === 'welt') return json(await welt.liste(b.art === 'ewig' ? 'ewig' : 'heute', heute, h));
  if (was === 'truppe-neu') {
    for (let i = 0; i < 8; i++) {
      const c = zufallsCode(5);
      const neu = env.TRUPPE.get(env.TRUPPE.idFromName(c));
      if (await neu.gruende(c, h, name, aussehen)) { await mitbringen(neu); return json({ code: c }); }
    }
    return json({ fehler: 'Gerade kein Code frei. Gleich nochmal.' }, 503);
  }
  if (was === 'vitrine') return json({ welt: await welt.ich(h, heute), truppe: truppe ? await truppe.meine(h, heute) : null });
  if (!truppe) return json({ fehler: 'Den Truppen-Code gibt es nicht.' }, 404);
  if (was === 'truppe-rein') {
    const r = await truppe.rein(h, name, aussehen);
    if (r === 'unbekannt') return json({ fehler: 'Diese Truppe gibt es nicht (mehr).' }, 404);
    if (r === 'voll') return json({ fehler: 'Die Truppe ist voll.' }, 409);
    await mitbringen(truppe);
    return json(await truppe.stand(h, heute));
  }
  if (was === 'truppe') {
    const st = await truppe.stand(h, heute);
    return st ? json(st) : json({ fehler: 'Diese Truppe gibt es nicht (mehr).' }, 404);
  }
  if (was === 'truppe-raus') { await truppe.raus(h); return json({ ok: true }); }
  return json({ fehler: 'unbekannt' }, 404);
}

interface Anhang { id?: string }
/** Name des Durable Objects, das die VAR-Funde sammelt (kein gültiger Raumcode). */
/** Größte Nachricht mit eigenen Fragen (Zeichen) */
const EIGENE_ZEICHEN = 120_000;
const SAMMLUNG = '__var__';
const VAR_MAX = 3000;

/** Ein Raum. Schläft, wenn nichts los ist (WebSocket-Hibernation); die Lunte läuft über den Alarm. */
export class RaumDO extends DurableObject<Env> {
  private raum?: Raum;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // Herzschlag der Handys beantworten, ohne aufzuwachen
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => {
      const st = await ctx.storage.get<RaumStand>('raum');
      if (st) this.raum = new Raum(st, FRAGEN, NAMEN);
    });
  }

  /** Neuen Raum anlegen. false, wenn der Code schon belegt ist. */
  async eroeffnen(code: string): Promise<boolean> {
    if (this.raum) return false;
    const seed = crypto.getRandomValues(new Uint32Array(1))[0];
    this.raum = Raum.neu(code, seed, Date.now(), FRAGEN, NAMEN);
    await this.sichern();
    return true;
  }

  /** Nur im Sammel-Objekt: VAR-Funde anhängen. */
  async merkeVar(neu: VarFund[]) {
    const alt = (await this.ctx.storage.get<VarFund[]>('var')) ?? [];
    await this.ctx.storage.put('var', [...alt, ...neu.slice(0, 50)].slice(-VAR_MAX));
  }

  /** Nur im Sammel-Objekt: alle Funde, zusammengefasst je Frage und Text. */
  async varListe() {
    const alle = (await this.ctx.storage.get<VarFund[]>('var')) ?? [];
    const je = new Map<string, { frage: string; fragetext: string; text: string; anzahl: number; zuletzt: string }>();
    for (const f of alle) {
      const k = f.frage + '|' + f.text.toLowerCase();
      const x = je.get(k) ?? { frage: f.frage, fragetext: f.fragetext, text: f.text, anzahl: 0, zuletzt: '' };
      x.anzahl++; x.zuletzt = new Date(f.um).toISOString().slice(0, 10);
      je.set(k, x);
    }
    return [...je.values()].sort((a, b) => a.frage.localeCompare(b.frage) || b.anzahl - a.anzahl);
  }

  async fetch(_req: Request): Promise<Response> {
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({} satisfies Anhang);
    if (!this.raum) {
      server.send(JSON.stringify({ t: 'abgelehnt', grund: 'unbekannt', text: 'Diesen Raum gibt es nicht (mehr). Code nochmal prüfen.' }));
      server.close(4004, 'unbekannt');
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, roh: string | ArrayBuffer) {
    // Eigene Fragen des Chefs dürfen größer sein, alles andere ist kurz
    if (!this.raum || typeof roh !== 'string' || roh.length > (roh.startsWith('{"t":"eigene"') ? EIGENE_ZEICHEN : 2000)) return;
    let m: VomHandy;
    try { m = JSON.parse(roh); } catch { return; }
    if (!m || typeof m !== 'object' || typeof m.t !== 'string') return;
    const jetzt = Date.now();
    const anhang = (ws.deserializeAttachment() ?? {}) as Anhang;
    let raus: Raus[];
    if (m.t === 'hallo') {
      if (anhang.id) return;
      const r = this.raum.hallo(String(m.name ?? '').slice(0, 20), typeof m.token === 'string' ? m.token.slice(0, 64) : undefined, jetzt, pruefeAussehen(m.aussehen));
      if (!r.id) {
        ws.send(JSON.stringify(r.raus[0].e));
        ws.close(4009, 'voll');
        return;
      }
      // Gleicher Platz in einem zweiten Tab: das alte Fenster abmelden
      for (const alt of this.ctx.getWebSockets()) {
        if (alt !== ws && (alt.deserializeAttachment() as Anhang | null)?.id === r.id) {
          alt.serializeAttachment({} satisfies Anhang);
          try { alt.close(4001, 'woanders'); } catch { /* schon zu */ }
        }
      }
      ws.serializeAttachment({ id: r.id } satisfies Anhang);
      raus = r.raus;
    } else {
      if (!anhang.id) return;
      if (m.t === 'antwort' && typeof m.text !== 'string') return;
      if (m.t === 'tippe' && typeof m.text !== 'string') return;
      if (m.t === 'wahl' && typeof m.idx !== 'number') return;
      raus = this.raum.nachricht(anhang.id, m, jetzt);
    }
    this.verteile(raus);
    // Erst abholen, dann speichern: sonst stünden die Funde nach einem Neustart doppelt an
    const funde = this.raum.nimmVarFunde();
    // Mittippen ändert nichts am Spiel – nicht bei jedem Buchstaben speichern
    if (m.t !== 'tippe' || raus.some((x) => x.e.t !== 'tippt')) await this.sichern();
    if (funde.length) {
      try { await this.env.RAUM.get(this.env.RAUM.idFromName(SAMMLUNG)).merkeVar(funde); } catch { /* Sammlung gerade nicht erreichbar: verschmerzbar */ }
    }
  }

  async webSocketClose(ws: WebSocket, code: number, grund: string) {
    await this.weg(ws);
    try { ws.close(code, grund); } catch { /* schon zu */ }
  }

  async webSocketError(ws: WebSocket) { await this.weg(ws); }

  private async weg(ws: WebSocket) {
    const id = (ws.deserializeAttachment() as Anhang | null)?.id;
    if (!this.raum || !id) return;
    ws.serializeAttachment({} satisfies Anhang);
    // Noch ein anderes Fenster mit demselben Platz offen? Dann ist er nicht weg.
    if (this.ctx.getWebSockets().some((w) => w !== ws && (w.deserializeAttachment() as Anhang | null)?.id === id)) return;
    this.verteile(this.raum.getrennt(id, Date.now()));
    await this.sichern();
  }

  async alarm() {
    if (!this.raum) return;
    const jetzt = Date.now();
    this.verteile(this.raum.zeit(jetzt));
    if (this.raum.verlassen(jetzt)) {
      this.raum = undefined;
      await this.ctx.storage.deleteAll();
      return;
    }
    await this.sichern();
  }

  private async sichern() {
    if (!this.raum) return;
    await this.ctx.storage.put('raum', this.raum.stand());
    const f = this.raum.frist();
    if (f !== undefined) await this.ctx.storage.setAlarm(Math.max(f, Date.now() + 1));
    else await this.ctx.storage.deleteAlarm();
  }

  private verteile(raus: Raus[]) {
    if (!raus.length) return;
    const offen = this.ctx.getWebSockets().map((w) => ({ w, id: (w.deserializeAttachment() as Anhang | null)?.id })).filter((x) => x.id);
    for (const r of raus) {
      const text = JSON.stringify(r.e);
      for (const { w, id } of offen) {
        if (r.an === '*' ? id !== r.ausser : id === r.an) {
          try { w.send(text); } catch { /* Verbindung gerade weg */ }
        }
      }
    }
  }
}
