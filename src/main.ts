// Etappe 2: eine Übungsrunde gegen drei Bots, Look A.
import Phaser from 'phaser';
import '@fontsource/atkinson-hyperlegible-next/500.css';
import '@fontsource/atkinson-hyperlegible-next/700.css';
import '@fontsource/atkinson-hyperlegible-next/800.css';
import '@fontsource/alfa-slab-one';
import './styles/basis.css';
import './styles/look-a.css';
import './styles/spiel.css';
import { lies, schreib } from './spiel/speicher';
import { Spiel, type Figur, type BlasenArt } from './scene/Spiel';
import { LokalerRaum } from './spiel/lokal';
import { BOTS, ICH_AUSSEHEN } from './spiel/kader';
import { TON, entsperren, setzeTon, tonAn } from './spiel/ton';
import { FRAGEN, NAMEN } from '../shared/daten';
import { baueVorschlagIndex, vorschlaege, type VorschlagIndex } from '../shared/logik/erkennen';
import { seltenheit, type AnHandy, type SpielerInfo } from '../shared/protokoll';
import type { Art } from '../shared/logik/typen';

const ICH = 'ich';
const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;
const app = $('#app');
const input = $<HTMLInputElement>('#antwort');
const form = $<HTMLFormElement>('.eingabe');
const vorschlagBox = $('.vorschlaege');
const meldung = $('.meldung');
const lunte = $('.lunte');
const reduziert = matchMedia('(prefers-reduced-motion: reduce)').matches;
const dpr = Math.min(3, window.devicePixelRatio || 1);

// Reihenfolge der Fragen: von Stammtisch zu Kenner
const FOLGE = ['wm2014-kader', 'wm2022-teilnehmer', 'deutsche-meister', 'bl-torschuetzenkoenige', 'ballon-dor'];
const fragen = FOLGE.map((id) => FRAGEN.find((f) => f.id === id)!);
// Nur beim Entwickeln: ?test=leer spielt mit einer Mini-Frage, um "leer gespielt" zu sehen
if (import.meta.env.DEV && new URLSearchParams(location.search).get('test') === 'leer') fragen[0] = { ...fragen[0], antworten: fragen[0].antworten.slice(0, 3) };
const vIndex = new Map<Art, VorschlagIndex>((['person', 'verein', 'land'] as Art[]).map((a) => [a, baueVorschlagIndex(NAMEN[a])]));
const STUFE = { stammtisch: 'Stammtisch', kenner: 'Kenner', nerd: 'Nerd' };

let meinName = lies('zb-name') || '';
let szene: Spiel | null = null;
let game: Phaser.Game | null = null;
let raum: LokalerRaum | null = null;
let laeuft = false;
let dran = '';
let art: Art = 'person';
let rundeSeit = 0, grundMs = 28000, rundeNr = 1;
let tickNaechster = 0;
let rundeAktiv = false;
let namen = new Map<string, string>();

// ---------- Größe: sichtbare Fläche (iPhone mit Tastatur) ----------

function flaeche() {
  const fr = $('.frage').getBoundingClientRect(), dk = $('.dock').getBoundingClientRect(), ap = app.getBoundingClientRect();
  // Platz für die Meldungszeile über dem Dock freihalten
  const reserve = app.classList.contains('mit-tastatur') ? 30 : 50;
  return { x: 0, y: fr.bottom - ap.top, w: ap.width, h: Math.max(80, dk.top - fr.bottom - reserve) };
}

function masse() {
  const vv = window.visualViewport;
  const W = Math.round(vv ? vv.width : innerWidth), H = Math.round(vv ? vv.height : innerHeight);
  app.style.height = H + 'px';
  app.style.transform = vv && vv.offsetTop ? `translateY(${vv.offsetTop}px)` : '';
  app.classList.toggle('mit-tastatur', H < 560);
  if (game && szene) {
    game.scale.resize(W * dpr, H * dpr);
    szene.layout(flaeche(), W, H);
  }
  return { W, H };
}
window.visualViewport?.addEventListener('resize', masse);
window.visualViewport?.addEventListener('scroll', masse);
window.addEventListener('resize', masse);

// ---------- Szene ----------

function figuren(): Figur[] {
  const ich: Figur = { id: ICH, name: meinName, aussehen: ICH_AUSSEHEN, herzen: 3, herzenMax: 3, ich: true };
  return [ich, ...BOTS.map((b) => ({ id: b.id, name: b.name, aussehen: b.aussehen, herzen: 3, herzenMax: 3 }))];
}

function starteSzene(): Promise<void> {
  return new Promise((fertig) => {
    const { W, H } = masse();
    game = new Phaser.Game({
      type: Phaser.WEBGL, parent: 'buehne', backgroundColor: '#2f5a24',
      scale: { mode: Phaser.Scale.NONE, width: W * dpr, height: H * dpr, zoom: 1 / dpr },
      banner: false, scene: [],
    });
    game.scene.add('Spiel', Spiel, true, { figuren: figuren(), dpr, flaeche: flaeche(), reduziert });
    const warte = () => {
      const s = game!.scene.getScene('Spiel') as Spiel;
      if (s && s.sys.settings.status === Phaser.Scenes.RUNNING) { szene = s; fertig(); } else setTimeout(warte, 50);
    };
    warte();
  });
}

// ---------- HUD ----------

let meldungTimer = 0;
function melde(html: string, fehler = false, dauer = 2600) {
  meldung.innerHTML = `<span class="${fehler ? 'fehler' : ''}">${html}</span>`;
  clearTimeout(meldungTimer);
  meldungTimer = window.setTimeout(() => meldung.firstElementChild?.classList.add('weg'), dauer);
}
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

function setzeIchDran(ja: boolean) {
  app.classList.toggle('ich-dran', ja);
}

function zeigeVorschlaege() {
  vorschlagBox.innerHTML = '';
  const liste = vorschlaege(vIndex.get(art)!, input.value);
  for (const n of liste) vorschlagBox.append(knopf(n, () => { input.value = n; schiessen(); }));
}

function knopf(text: string, klick: () => void, klasse = '') {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = text; if (klasse) b.className = klasse;
  // Fokus bleibt im Eingabefeld: sonst klappt auf dem iPhone die Tastatur zu
  b.addEventListener('pointerdown', (e) => e.preventDefault());
  b.addEventListener('click', klick);
  return b;
}

function herzSVG(voll: boolean) {
  return `<svg viewBox="-12 -11 24 22" aria-hidden="true"><path d="M0 9 C -14 0 -11 -10 -5 -9 C -2 -9 0 -6 0 -5 C 0 -6 2 -9 5 -9 C 11 -10 14 0 0 9 Z" fill="${voll ? '#e5383b' : '#f3eadf'}" fill-opacity="${voll ? 1 : 0.5}" stroke="#2b1b14" stroke-width="2.4"/></svg>`;
}

// ---------- Eingabe ----------

input.addEventListener('input', () => {
  zeigeVorschlaege();
  raum?.vomHandy({ t: 'tippe', text: input.value });
});

form.addEventListener('submit', (e) => { e.preventDefault(); schiessen(); });

function schiessen() {
  const text = input.value.trim();
  if (!laeuft || !text) return;
  if (dran !== ICH) {
    form.classList.remove('wackeln'); void form.offsetWidth; form.classList.add('wackeln');
    melde('Noch nicht dran – schreib ruhig vor.');
    return;
  }
  // sofort ausholen, bevor der Spielleiter antwortet
  szene?.ausholen(ICH);
  TON.kick();
  raum?.vomHandy({ t: 'antwort', text });
}

// Fokus halten: jeder Tipp irgendwo holt das Feld zurück
document.addEventListener('pointerup', () => { if (laeuft && document.activeElement !== input) input.focus({ preventScroll: true }); });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && laeuft) {
    $('.zurueck').hidden = document.activeElement === input;
    masse();
  }
});
input.addEventListener('focus', () => { $('.zurueck').hidden = true; });

const tonKnopf = $<HTMLButtonElement>('.ton');
function zeigeTon() { tonKnopf.textContent = tonAn() ? 'Ton an' : 'Ton aus'; tonKnopf.setAttribute('aria-pressed', String(tonAn())); }
tonKnopf.addEventListener('pointerdown', (e) => e.preventDefault());
tonKnopf.addEventListener('click', () => { entsperren(); setzeTon(!tonAn()); zeigeTon(); });
zeigeTon();

// ---------- Uhr: Nervosität, Lunte, Ticken (absichtlich ungenau) ----------

function uhr() {
  requestAnimationFrame(uhr);
  if (!rundeAktiv) return;
  const jetzt = performance.now();
  const anteil = (jetzt - rundeSeit) / grundMs;
  const nerv = anteil < 0.3 ? 0 : anteil < 0.6 ? 1 : anteil < 0.88 ? 2 : 3;
  szene?.setzeNerv(nerv);
  lunte.style.setProperty('--rest', String(Math.max(0.05, 1 - anteil / 1.3)));
  TON.zischen(0.3 + nerv * 0.25);
  if (jetzt >= tickNaechster) {
    TON.tick(nerv);
    const abstand = 900 - 640 * Math.min(1, anteil);
    tickNaechster = jetzt + abstand * (0.85 + Math.random() * 0.3);
  }
}
requestAnimationFrame(uhr);

// ---------- Ereignisse vom Spielleiter ----------

function name(id: string) { return id === ICH ? 'Du' : namen.get(id) ?? id; }

function setzeSpieler(sp: SpielerInfo[]) {
  for (const s of sp) szene?.setzeHerzen(s.id, s.herzen);
}

async function ereignis(e: AnHandy) {
  if (!szene) return;
  switch (e.t) {
    case 'runde': {
      rundeAktiv = true; rundeNr = e.runde;
      rundeSeit = performance.now();
      grundMs = e.grundSek * 1000 * Math.pow(0.96, e.runde - 1);
      tickNaechster = 0;
      art = e.frage.art;
      $('.runde').textContent = `Runde ${e.runde}/${e.von}`;
      $('.stufe').textContent = STUFE[e.frage.stufe];
      $('.frage-text').textContent = e.frage.text;
      $('.genannt').innerHTML = '';
      $('.knall-text').classList.remove('an');
      $('.noch-moeglich').classList.remove('an');
      lunte.classList.remove('aus');
      lunte.style.setProperty('--rest', '1');
      setzeSpieler(e.spieler);
      dran = e.dran;
      szene.neuerBall(e.dran, e.dran === ICH);
      setzeIchDran(e.dran === ICH);
      masse();
      melde(e.dran === ICH ? 'Du hast Anstoß.' : `${esc(name(e.dran))} hat Anstoß.`);
      if (e.dran === ICH) TON.dran();
      zeigeVorschlaege();
      break;
    }
    case 'tippt':
      if (e.id !== ICH) szene.blase(e.id, e.text, 'tippen', undefined, 60000);
      break;
    case 'pass': {
      const s = seltenheit(e.etwa1von);
      const blasenArt: BlasenArt = s === 'extrem' ? 'extrem' : s === 'selten' ? 'selten' : 'richtig';
      szene.blase(e.von, e.name, blasenArt, `etwa 1 von ${e.etwa1von}`, 2200);
      const chip = document.createElement('span');
      chip.textContent = e.name; chip.className = 'neu';
      $('.genannt').querySelectorAll('.neu').forEach((x) => x.classList.remove('neu'));
      $('.genannt').prepend(chip); // neueste vorn, die Tafel wächst nicht
      melde(`${e.von === ICH ? '' : `<b>${esc(name(e.von))}:</b> `}${esc(e.spruch)}`);
      if (e.von === ICH) { input.value = ''; vorschlagBox.innerHTML = ''; TON.richtig(); }
      else TON.kick();
      if (e.steil) TON.steil(); else TON.flug(false);
      dran = e.an;
      setzeIchDran(false);
      szene.setzeDran(e.an, e.an === ICH);
      await szene.passe(e.von, e.an, e.steil, e.uebersprungen);
      TON.annahme();
      if (dran === e.an) {
        setzeIchDran(e.an === ICH);
        if (e.an === ICH) { TON.dran(); zeigeVorschlaege(); }
      }
      break;
    }
    case 'fehler': {
      const grund = { doppelt: 'war schon', passtnicht: 'passt nicht', unbekannt: 'kenn ich nicht', meinstdu: 'meinst du …?', mehrdeutig: 'welcher?', leer: '' }[e.grund];
      if (e.id === ICH) {
        szene.fehlversuch(ICH);
        if (e.grund === 'doppelt') TON.doppelt(); else if (e.grund !== 'mehrdeutig' && e.grund !== 'meinstdu') TON.pfiff();
        vorschlagBox.innerHTML = '';
        if (e.grund === 'meinstdu' && e.vorschlag) {
          melde(`<b>Meinst du ${esc(e.vorschlag)}?</b>`, true, 4000);
          vorschlagBox.append(knopf(`${e.vorschlag}?`, () => { input.value = e.vorschlag!; schiessen(); }));
        } else if (e.grund === 'mehrdeutig' && e.kandidaten) {
          melde('<b>Welchen meinst du?</b>', true, 4000);
          for (const k of e.kandidaten) vorschlagBox.append(knopf(k.name, () => raum?.vomHandy({ t: 'wahl', idx: k.idx }), k.schon ? 'schon' : ''));
        } else {
          const wer = e.grund === 'doppelt' && e.wer ? ` (${esc(e.wer === namen.get(ICH) ? 'du selbst' : e.wer)})` : '';
          melde(`<b>${grund}</b>${wer} · ${esc(e.spruch)}`, true);
        }
        input.select();
      } else {
        szene.fehlversuch(e.id);
        szene.blase(e.id, e.text, 'falsch', grund, 1600);
        if (e.spruch) melde(`<b>${esc(name(e.id))}:</b> ${grund} · ${esc(e.spruch)}`, true);
      }
      break;
    }
    case 'knall': {
      rundeAktiv = false;
      TON.zischen(0);
      lunte.classList.add('aus');
      lunte.style.setProperty('--rest', '0');
      setzeIchDran(false);
      vorschlagBox.innerHTML = '';
      meldung.innerHTML = '';
      const v = e.spieler.find((s) => s.id === e.verlierer)!;
      setTimeout(() => { TON.knall(); setTimeout(() => TON.herz(), 250); }, 420);
      const kt = $('.knall-text');
      setTimeout(() => {
        const herzZeile = e.verlierer === ICH ? `Du verlierst ein Herz · noch ${v.herzen}` : `${name(e.verlierer)} verliert ein Herz · noch ${v.herzen}`;
        kt.innerHTML = `${esc(e.spruch)}<small>${esc(e.raus && e.rausSpruch ? e.rausSpruch : herzZeile)}</small>`;
        kt.classList.add('an');
      }, 900);
      setTimeout(() => {
        if (e.nochMoeglich.length) {
          $('.noch-moeglich').innerHTML = `<div class="zettel"><b>Wär noch gegangen:</b>${e.nochMoeglich.map(esc).join(' · ')}</div>`;
          $('.noch-moeglich').classList.add('an');
        }
      }, 1900);
      await szene.knall(e.verlierer, e.raus, v.herzen);
      setzeSpieler(e.spieler);
      break;
    }
    case 'leer': {
      rundeAktiv = false;
      TON.zischen(0);
      lunte.classList.add('aus');
      setzeIchDran(false);
      TON.jubel();
      meldung.innerHTML = '';
      const letzter = document.createElement('span');
      letzter.textContent = e.name; letzter.className = 'neu';
      $('.genannt').querySelectorAll('.neu').forEach((x) => x.classList.remove('neu'));
      $('.genannt').prepend(letzter);
      if (e.von === ICH) { input.value = ''; vorschlagBox.innerHTML = ''; }
      szene.jubel();
      const kt = $('.knall-text');
      kt.innerHTML = `Leer gespielt!<small>${esc(e.spruch)}</small>`;
      kt.classList.add('an');
      break;
    }
    case 'ende': {
      laeuft = false; rundeAktiv = false;
      TON.zischen(0); TON.ende();
      $('.knall-text').classList.remove('an');
      $('.noch-moeglich').classList.remove('an');
      const liste = [...e.spieler].sort((a, b) => b.herzen - a.herzen);
      $('.ende-spruch').textContent = e.spruch;
      $('.tabelle').innerHTML = liste.map((s) => `<li><span>${esc(s.id === ICH ? `${meinName} (du)` : s.name)}</span><span>${Array.from({ length: s.herzenMax }, (_, i) => herzSVG(i < s.herzen)).join('')}</span></li>`).join('');
      $('.ende').hidden = false;
      input.blur();
      break;
    }
  }
}

// ---------- Start ----------

const nameFeld = $<HTMLInputElement>('#spitzname');
nameFeld.value = meinName;

function neuesSpiel() {
  raum?.stopp();
  namen = new Map([[ICH, meinName], ...BOTS.map((b) => [b.id, b.name] as [string, string])]);
  const spieler = [{ id: ICH, name: meinName }, ...BOTS.map((b) => ({ id: b.id, name: b.name }))];
  raum = new LokalerRaum(spieler, fragen, NAMEN, new Map(BOTS.map((b) => [b.id, b.profil])), ICH, (e) => void ereignis(e));
  laeuft = true;
  // Jule fängt an, dann Kofi, dann du: der Ball kommt schnell zu dir
  setTimeout(() => raum!.start('jule'), 700);
}

$('.bereit').addEventListener('click', () => {
  entsperren();
  meinName = nameFeld.value.trim().slice(0, 14) || 'Neuling';
  schreib('zb-name', meinName);
  // Fokus jetzt setzen (iPhone: nur im Tipp erlaubt) und das ganze Spiel über halten
  input.focus();
  $('.start').hidden = true;
  const go = () => { neuesSpiel(); };
  if (szene) go(); else starteSzene().then(go);
});

$('.nochmal').addEventListener('click', () => {
  entsperren();
  input.focus();
  $('.ende').hidden = true;
  szene?.scene.restart({ figuren: figuren(), dpr, flaeche: flaeche(), reduziert });
  const warte = () => {
    const s = game!.scene.getScene('Spiel') as Spiel;
    if (s.sys.settings.status === Phaser.Scenes.RUNNING) { szene = s; neuesSpiel(); } else setTimeout(warte, 50);
  };
  setTimeout(warte, 50);
});

document.fonts.ready.then(() => Promise.all([
  document.fonts.load('800 16px "Atkinson Hyperlegible Next"'), document.fonts.load('24px "Alfa Slab One"'),
])).then(() => starteSzene());

// Für Tests: Zugriff auf den Zustand
(window as unknown as { zb: unknown }).zb = { get dran() { return dran; }, get laeuft() { return laeuft; } };
