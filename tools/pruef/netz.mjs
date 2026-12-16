// Prüft den Server ohne Browser: Raum aufmachen, zwei Leute + ein Bot, Spiel bis Abpfiff, einer verliert kurz die Verbindung.
// node tools/pruef/netz.mjs [http://127.0.0.1:8787]
const BASIS = process.argv[2] ?? 'http://127.0.0.1:8787';
const WS = BASIS.replace(/^http/, 'ws');
const RATEN = ['Müller', 'Neuer', 'Lahm', 'Klose', 'Kroos', 'Özil', 'Götze', 'Hummels', 'Boateng', 'Schweinsteiger', 'Khedira', 'Schürrle',
  'Brasilien', 'Frankreich', 'Argentinien', 'Japan', 'Spanien', 'Bayern', 'Dortmund', 'Schalke', 'Nürnberg', 'Hamburg', 'Gerd Müller', 'Lewandowski',
  'Messi', 'Ronaldo', 'Zidane', 'Beckenbauer', 'Matthäus', 'Sammer', 'Kane', 'Haaland', 'Modrić', 'Benzema', 'Ghana', 'Marokko', 'Kroatien', 'Stuttgart', 'Bremen'];
const warte = (ms) => new Promise((r) => setTimeout(r, ms));
const fehler = [];
function spieler(name, code, token) {
  const s = { name, id: '', token, log: [], dran: '', ws: null, ende: false, i: Math.floor(Math.random() * RATEN.length) };
  const auf = () => {
    s.ws = new WebSocket(`${WS}/api/raum/${code}`);
    s.ws.onopen = () => s.ws.send(JSON.stringify({ t: 'hallo', name, token: s.token }));
    s.ws.onmessage = (ev) => {
      const e = JSON.parse(ev.data);
      s.log.push(e);
      if (JSON.stringify(e).includes('knallUm')) fehler.push('knallUm verraten');
      if (e.t === 'willkommen') { s.id = e.id; s.token = e.token; }
      if (e.t === 'runde') s.dran = e.dran;
      if (e.t === 'pass' || e.t === 'weiter') s.dran = e.an;
      if (e.t === 'ende') s.ende = true;
      if ((e.t === 'runde' || e.t === 'pass' || e.t === 'weiter') && s.dran === s.id) setTimeout(() => s.rate(), 600 + Math.random() * 900);
      if (e.t === 'fehler' && e.id === s.id) {
        if (e.kandidaten) s.ws.send(JSON.stringify({ t: 'wahl', idx: e.kandidaten[0].idx }));
        else setTimeout(() => s.rate(), 400);
      }
    };
  };
  s.rate = () => {
    if (s.dran !== s.id || s.ws.readyState !== 1) return;
    const text = RATEN[s.i++ % RATEN.length];
    s.ws.send(JSON.stringify({ t: 'tippe', text }));
    s.ws.send(JSON.stringify({ t: 'antwort', text }));
  };
  s.auf = auf;
  auf();
  return s;
}
const { code } = await (await fetch(`${BASIS}/api/neu`, { method: 'POST' })).json();
console.log('Raum', code);
const a = spieler('Eli', code); await warte(300);
const b = spieler('Mats', code); await warte(300);
const kab = b.log.filter((e) => e.t === 'kabine').at(-1);
console.log('Kabine:', kab.leute.map((l) => l.name).join(', '), '| Chef:', kab.chef === a.id ? 'Eli' : kab.chef);
a.ws.send(JSON.stringify({ t: 'bot' })); await warte(200);
a.ws.send(JSON.stringify({ t: 'anpfiff' }));
// Unbekannter Raum
const x = new WebSocket(`${WS}/api/raum/ZZZZ`);
await new Promise((r) => { x.onmessage = (ev) => { console.log('ZZZZ:', JSON.parse(ev.data).t); r(); }; x.onclose = r; x.onopen = () => x.send(JSON.stringify({ t: 'hallo', name: 'x' })); });
// Nach 20 s verliert Mats kurz die Verbindung und kommt nach 5 s mit Token zurück
await warte(20000);
const idVorher = b.id;
b.ws.close(); console.log('Mats weg');
await warte(5000);
b.auf(); await warte(800);
console.log('Mats zurück, gleicher Platz:', b.id === idVorher, '| Nachgeholt:', b.log.slice(-4).map((e) => e.t).join(','));
const bis = Date.now() + 8 * 60_000;
while (!a.ende && Date.now() < bis) await warte(500);
const z = (s, t) => s.log.filter((e) => e.t === t).length;
console.log('Ende erreicht:', a.ende, b.ende, '| Runden', z(a, 'runde'), 'Pässe', z(a, 'pass'), 'Fehler', z(a, 'fehler'), 'Knalle', z(a, 'knall'), 'tippt', z(a, 'tippt'));
const ende = a.log.find((e) => e.t === 'ende');
if (ende) console.log('Abpfiff:', ende.spruch, ende.spieler.map((s) => `${s.name}:${s.herzen}`).join(' '));
console.log(fehler.length ? 'FEHLER ' + fehler.join(', ') : 'nichts verraten');
a.ws.close(); b.ws.close();
process.exit(0);
