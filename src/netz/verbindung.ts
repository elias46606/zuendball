// Zwei Wege zum Raum: online über WebSocket zum Server, oder die Übungsrunde, die denselben Raum im Browser laufen lässt.
import type { Aussehen } from '../art/figure';
import { Raum, type Raus } from '../../shared/raum';
import { FRAGEN, NAMEN } from '../../shared/daten';
import type { AnHandy, VomHandy, EigeneFrage } from '../../shared/protokoll';
import { lies, schreib } from '../spiel/speicher';

export type Status = 'verbinde' | 'verbunden' | 'weg' | 'aus';
export interface Hoerer { nachricht(e: AnHandy): void; status(s: Status): void }
export interface Verbindung { readonly online: boolean; readonly code: string; senden(m: VomHandy): void; schliessen(): void }

/** Online: verbindet sich nach Funkloch, Sperre oder App-Wechsel selbst wieder und behält den Platz (Token je Raum). */
export function online(code: string, name: () => string, h: Hoerer, aussehen?: () => Aussehen): Verbindung {
  const key = 'zb-platz-' + code;
  let ws: WebSocket | null = null;
  let aus = false, versuche = 0, da = false;
  let ping = 0, pruefTimer = 0, neuTimer = 0;
  let letztesPong = Date.now();

  const auf = () => {
    clearTimeout(neuTimer);
    if (aus) return;
    if (ws) { ws.onclose = ws.onmessage = ws.onopen = ws.onerror = null; try { ws.close(); } catch { /* egal */ } }
    da = false;
    h.status('verbinde');
    const s = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/raum/${code}`);
    ws = s;
    s.onopen = () => {
      s.send(JSON.stringify({ t: 'hallo', name: name(), token: lies(key) ?? undefined, aussehen: aussehen?.() } satisfies VomHandy));
      clearInterval(ping);
      ping = window.setInterval(() => { if (s.readyState === 1) s.send('ping'); }, 20_000);
    };
    s.onmessage = (ev) => {
      if (ev.data === 'pong') { letztesPong = Date.now(); clearTimeout(pruefTimer); return; }
      let e: AnHandy;
      try { e = JSON.parse(ev.data); } catch { return; }
      if (e.t === 'willkommen') { schreib(key, e.token); versuche = 0; da = true; h.status('verbunden'); }
      if (e.t === 'abgelehnt') { aus = true; h.status('aus'); }
      h.nachricht(e);
    };
    s.onclose = (ev) => {
      clearInterval(ping);
      if (ws !== s) return;
      da = false;
      // 4001: derselbe Platz ist in einem anderen Fenster offen; 4004/4009: Raum unbekannt oder voll
      if (aus || ev.code === 4001 || ev.code === 4004 || ev.code === 4009) {
        aus = true; h.status('aus');
        if (ev.code === 4001) h.nachricht({ t: 'abgelehnt', grund: 'unbekannt', text: 'Du bist in einem anderen Fenster im Raum. Hier ist Schluss.' });
        return;
      }
      h.status('weg');
      neuTimer = window.setTimeout(auf, Math.min(4000, 300 * 2 ** versuche++));
    };
  };

  // Zurück aus Sperre oder App-Wechsel: Safari hält tote Verbindungen oft für offen → kurz anklopfen
  const zurueck = () => {
    if (document.visibilityState !== 'visible' || aus) return;
    if (!ws || ws.readyState > 1) return auf();
    if (ws.readyState === 1) {
      const vorher = letztesPong;
      ws.send('ping');
      clearTimeout(pruefTimer);
      pruefTimer = window.setTimeout(() => { if (letztesPong === vorher) auf(); }, 2500);
    }
  };
  document.addEventListener('visibilitychange', zurueck);
  window.addEventListener('pageshow', zurueck);
  window.addEventListener('online', () => { if (!aus && (!ws || ws.readyState !== 1)) auf(); });
  auf();

  return {
    online: true, code,
    senden(m) { if (ws && ws.readyState === 1 && da) ws.send(JSON.stringify(m)); },
    schliessen() {
      aus = true; clearInterval(ping); clearTimeout(neuTimer);
      document.removeEventListener('visibilitychange', zurueck);
      if (ws && ws.readyState === 1) ws.send(JSON.stringify({ t: 'tschuess' } satisfies VomHandy));
      try { ws?.close(1000); } catch { /* egal */ }
    },
  };
}

/** Übungsrunde: derselbe Raum wie auf dem Server, nur im Browser, mit drei Bots und künstlicher Verzögerung. */
export function uebung(name: string, h: Hoerer, aussehen?: Aussehen, eigene?: EigeneFrage[]): Verbindung {
  const jetzt = () => Date.now();
  // Nur in der Entwicklerversion: /?frage=ID spielt genau diese Frage, ?runden=N ein kurzes Spiel,
  // ?herzen=N gibt mir weniger Herzen (zum Prüfen von Bank und Abpfiff)
  const q = import.meta.env.DEV ? new URLSearchParams(location.search) : new URLSearchParams();
  const nurFrage = q.get('frage');
  const runden = Number(q.get('runden')) || 0;
  let fragen = nurFrage ? FRAGEN.filter((f) => f.id === nurFrage) : FRAGEN;
  if (runden) fragen = fragen.filter((f) => f.stufe !== 'stammtisch').slice(0, runden);
  const raum = Raum.neu('UEBEN', (Math.random() * 2 ** 32) >>> 0, jetzt(), fragen.length ? fragen : FRAGEN, NAMEN);
  let aus = false, timer = 0, ich = '';
  // Reihenfolge bleibt erhalten, auch bei zufälliger Verzögerung
  let zuletzt = 0;
  const spaeter = (f: () => void) => {
    const um = Math.max(zuletzt + 1, jetzt() + 40 + Math.random() * 60);
    zuletzt = um;
    window.setTimeout(() => { if (!aus) f(); }, um - jetzt());
  };
  const ab = (raus: Raus[]) => {
    for (const r of raus) if (r.an === '*' ? r.ausser !== ich : r.an === ich) { const e = r.e; spaeter(() => h.nachricht(e)); }
    plane();
  };
  const plane = () => {
    clearTimeout(timer);
    const f = raum.frist();
    if (f !== undefined && !aus) timer = window.setTimeout(() => ab(raum.zeit(jetzt())), Math.max(0, f - jetzt()));
  };
  const hallo = raum.hallo(name, undefined, jetzt(), aussehen);
  ich = hallo.id!;
  h.status('verbunden');
  ab(hallo.raus);
  for (let i = 0; i < 3; i++) ab(raum.nachricht(ich, { t: 'bot' }, jetzt()));
  if (eigene?.length) ab(raum.nachricht(ich, { t: 'eigene', fragen: eigene, modus: 'nur' }, jetzt()));
  ab(raum.nachricht(ich, { t: 'anpfiff' }, jetzt()));
  const herzen = Number(q.get('herzen')) || 0;
  const sp = raum.stand().spiel;
  if (herzen && sp) sp.z = { ...sp.z, spieler: sp.z.spieler.map((x) => (x.id === ich ? { ...x, herzen } : x)) };
  return {
    online: false, code: '',
    senden(m) { spaeter(() => ab(raum.nachricht(ich, m, jetzt()))); },
    schliessen() { aus = true; clearTimeout(timer); },
  };
}

/** Raum auf dem Server aufmachen. */
export async function neuerRaum(): Promise<string> {
  const r = await fetch('/api/neu', { method: 'POST' });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.code) throw new Error(j.fehler || 'Server nicht erreichbar.');
  return j.code;
}

/** Gibt es hier einen Server? (Nicht in der Einzeldatei.) */
export async function serverDa(): Promise<boolean> {
  if (location.protocol === 'file:') return false;
  try { const r = await fetch('/api/da', { cache: 'no-store' }); return r.ok && (await r.json()).ok === true; } catch { return false; }
}
