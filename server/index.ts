// Zündball-Server: Cloudflare Worker + ein Durable Object je Raum.
// Der Worker verteilt nur: /api/neu macht einen Raum auf, /api/raum/CODE ist der WebSocket.
// Alles andere ist die Seite (statische Dateien aus dist/).
import { pruefeAussehen } from '../shared/aussehen';
import { DurableObject } from 'cloudflare:workers';
import { Raum, type Raus, type RaumStand, type VarFund } from '../shared/raum';
import { FRAGEN, NAMEN } from '../shared/daten';
import { CODE_ZEICHEN, istCode, type VomHandy } from '../shared/protokoll';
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

interface Env { RAUM: DurableObjectNamespace<RaumDO> }

const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

function zufallsCode() {
  const b = crypto.getRandomValues(new Uint8Array(4));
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
