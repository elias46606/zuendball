// Zündball, Look A: Start, Kabine, Spiel. Der Raum (Server oder Übung im Browser) sagt, was passiert.
import Phaser from 'phaser';
import '@fontsource/atkinson-hyperlegible-next/500.css';
import '@fontsource/atkinson-hyperlegible-next/700.css';
import '@fontsource/atkinson-hyperlegible-next/800.css';
import '@fontsource/alfa-slab-one';
import './styles/basis.css';
import './styles/look-a.css';
import './styles/spiel.css';
import './styles/menue.css';
import * as Menue from './menue/menue';
import { PASS_PUNKTE } from './profil/katalog';
import { lies, schreib } from './spiel/speicher';
import { Spiel, type Figur, type BlasenArt } from './scene/Spiel';
import { entdoppeln } from './spiel/kader';
import { figurSVG, type Aussehen } from './art/figure';
import platzBild from './assets/platz-a.jpg';
import { online, uebung, neuerRaum, serverDa, type Verbindung, type Status } from './netz/verbindung';
import { TON, entsperren, setzeTon, tonAn } from './spiel/ton';
import { FRAGEN, NAMEN } from '../shared/daten';
import { baueVorschlagIndex, vorschlaege, type VorschlagIndex } from '../shared/logik/erkennen';
import { seltenheit, istCode, istTruppenCode, REAKTIONEN, TREFFER_FUER_COMEBACK, type AnHandy, type SpielerInfo, type VomHandy, type EigeneFrage, type EigeneModus } from '../shared/protokoll';
import { ladeEigene, zumSchicken } from './profil/eigene';
import { berichtBild } from './spiel/bericht';
import type { Art } from '../shared/logik/typen';

let ICH = '';
const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;
const app = $('#app');
const input = $<HTMLInputElement>('#antwort');
const form = $<HTMLFormElement>('.eingabe');
const vorschlagBox = $('.vorschlaege');
const meldung = $('.meldung');
const lunte = $('.lunte');
const reduziert = matchMedia('(prefers-reduced-motion: reduce)').matches;
const dpr = Math.min(3, window.devicePixelRatio || 1);

const vIndex = new Map<Art, VorschlagIndex>((['person', 'verein', 'land', 'stadion'] as Art[]).map((a) => [a, baueVorschlagIndex(NAMEN[a] ?? [])]));
const STUFE = { stammtisch: 'Stammtisch', kenner: 'Kenner', nerd: 'Nerd' };

let meinName = '';
let szene: Spiel | null = null;
let game: Phaser.Game | null = null;
let verb: Verbindung | null = null;
let spielNr = -1;
let kab: Extract<AnHandy, { t: 'kabine' }> | null = null;
let imRaum = false;
let bereit = false; // in der Kabine „Bereit“ getippt: Feld hat Fokus, Tastatur bleibt offen
let laeuft = false;
let dran = '';
let art: Art = 'person';
let rundeSeit = 0, grundMs = 28000, rundeNr = 1;
let tickNaechster = 0;
let rundeAktiv = false;
let namen = new Map<string, string>();
let varOffen: Extract<AnHandy, { t: 'var' }> | null = null;
let varGestimmt = -1;
let ichAufBank = false;
let treffer = new Map<string, number>();
let spielerJetzt: SpielerInfo[] = [];
let berichtBlob: Promise<Blob> | null = null;
let letztesEnde: Extract<AnHandy, { t: 'ende' }> | null = null;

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
// iPad (und manchmal iPhone): das erste resize kommt, bevor die Tastatur fertig aufgeklappt ist, ein letztes fehlt.
// Darum nach jedem Anlass ein paar Bilder lang nachmessen, bis die sichtbare Höhe 250 ms gleich bleibt (höchstens 1,5 s).
let nachmessen = 0;
function masseBald() {
  cancelAnimationFrame(nachmessen);
  let letzte = -1, seit = performance.now();
  const start = performance.now();
  const schritt = () => {
    const h = Math.round(window.visualViewport?.height ?? innerHeight);
    if (h !== letzte) { letzte = h; seit = performance.now(); masse(); }
    if (performance.now() - seit < 250 && performance.now() - start < 1500) nachmessen = requestAnimationFrame(schritt);
    else masse();
  };
  nachmessen = requestAnimationFrame(schritt);
}
window.visualViewport?.addEventListener('resize', () => { masse(); masseBald(); });
window.visualViewport?.addEventListener('scroll', masse);
window.addEventListener('resize', () => { masse(); masseBald(); });
window.addEventListener('orientationchange', masseBald);

// ---------- Szene ----------

function figurenAus(sp: SpielerInfo[]): Figur[] {
  const aussehen = entdoppeln(sp);
  return sp.map((x, i) => ({ id: x.id, name: x.name, aussehen: aussehen[i], herzen: x.herzen, herzenMax: x.herzenMax, ich: x.id === ICH }));
}

function warteAufSzene(fertig: () => void) {
  const s = game!.scene.getScene('Spiel') as Spiel | null;
  if (s && s.sys.settings.status === Phaser.Scenes.RUNNING) { szene = s; fertig(); } else setTimeout(() => warteAufSzene(fertig), 40);
}

/** Szene für ein neues Spiel bauen (beim ersten Mal das Phaser-Spiel anlegen). */
function baueSzene(sp: SpielerInfo[]): Promise<void> {
  return new Promise((fertig) => {
    app.classList.remove('vor-dem-spiel');
    const { W, H } = masse();
    const daten = { figuren: figurenAus(sp), dpr, flaeche: flaeche(), reduziert };
    szene = null;
    if (!game) {
      game = new Phaser.Game({
        type: Phaser.WEBGL, parent: 'buehne', backgroundColor: '#2f5a24',
        scale: { mode: Phaser.Scale.NONE, width: W * dpr, height: H * dpr, zoom: 1 / dpr },
        banner: false, scene: [],
      });
      game.scene.add('Spiel', Spiel, true, daten);
    } else {
      game.scene.getScene('Spiel')!.scene.restart(daten);
    }
    setTimeout(() => warteAufSzene(fertig), 40);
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
  // Eigene Fragen bekommen keine Vorschläge: es gibt keine große Namensliste, die nichts verrät
  const vi = vIndex.get(art);
  const liste = vi ? vorschlaege(vi, input.value) : [];
  // Nur neu zeichnen, wenn sich etwas ändert: ein ausgetauschter Knopf verschluckt sonst den Tipp, der gerade läuft
  const da = [...vorschlagBox.children] as HTMLElement[];
  if (da.length === liste.length && da.every((k, i) => k.dataset.v === liste[i])) return;
  vorschlagBox.innerHTML = '';
  for (const n of liste) { const k = knopf(n, () => { input.value = n; schiessen(); }); k.dataset.v = n; vorschlagBox.append(k); }
}

function knopf(text: string, klick: () => void, klasse = '') {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = text; if (klasse) b.className = klasse;
  // Schon beim Berühren auslösen (nicht erst beim Loslassen): auf dem iPad gingen Tipps verloren, wenn der Knopf
  // dazwischen neu gezeichnet wurde. preventDefault hält den Fokus im Eingabefeld, sonst klappt die Tastatur zu.
  let schonAusgeloest = false;
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (!e.isPrimary || e.button > 0) return;
    schonAusgeloest = true;
    klick();
  });
  // Klick ohne Zeiger (Tastatur, Bedienhilfen) oder falls pointerdown nicht kam
  b.addEventListener('click', () => { if (schonAusgeloest) { schonAusgeloest = false; return; } klick(); });
  return b;
}

function herzSVG(voll: boolean) {
  return `<svg viewBox="-12 -11 24 22" aria-hidden="true"><path d="M0 9 C -14 0 -11 -10 -5 -9 C -2 -9 0 -6 0 -5 C 0 -6 2 -9 5 -9 C 11 -10 14 0 0 9 Z" fill="${voll ? '#e5383b' : '#f3eadf'}" fill-opacity="${voll ? 1 : 0.5}" stroke="#2b1b14" stroke-width="2.4"/></svg>`;
}

// ---------- VAR ----------

const varKarte = $('.var-karte');
function zeigeVar() {
  const v = varOffen;
  if (!v || !v.offen || !dabei) { varKarte.hidden = true; varKarte.innerHTML = ''; return; }
  varKarte.hidden = false;
  const vonMir = v.id === ICH;
  const stand = `${v.stimmen} von ${v.noetig} ${v.noetig === 1 ? 'Stimme' : 'Stimmen'}`;
  varKarte.innerHTML = `<span class="var-stempel">VAR</span><p>${vonMir ? 'Deine Antwort' : `<b>${esc(name(v.id))}:</b>`} „${esc(v.text)}“ kennt das Spiel nicht. Gilt sie?</p>`;
  if (vonMir) varKarte.insertAdjacentHTML('beforeend', `<p class="var-stand">Die anderen entscheiden · ${stand}</p>`);
  else if (varGestimmt === v.nr) varKarte.insertAdjacentHTML('beforeend', `<p class="var-stand">Du hast „Gilt!“ getippt · ${stand}</p>`);
  else {
    const zeile = document.createElement('div');
    zeile.className = 'var-zeile';
    zeile.append(knopf('Gilt!', () => { varGestimmt = v.nr; sende({ t: 'gilt', nr: v.nr }); zeigeVar(); }, 'gilt'));
    zeile.insertAdjacentHTML('beforeend', `<span class="var-stand">${stand}</span>`);
    varKarte.append(zeile);
  }
}

// ---------- Bank ----------

const bankBox = $('.bank');
REAKTIONEN.forEach((r, i) => $('.bank-reaktionen').append(knopf(r, () => sende({ t: 'reaktion', r: i }))));

/** Bin ich raus? Dann statt Eingabe die Bank: tippen, wen es erwischt, und Reaktionen schicken. */
function setzeBank(sp: SpielerInfo[]) {
  if (sp.length) spielerJetzt = sp;
  const ich = sp.find((s) => s.id === ICH);
  const jetzt = !!ich && ich.herzen <= 0 && laeuft && dabei;
  if (jetzt !== ichAufBank) {
    ichAufBank = jetzt;
    app.classList.toggle('auf-bank', jetzt);
    bankBox.hidden = !jetzt;
    if (jetzt) { input.blur(); vorschlagBox.innerHTML = ''; }
    masse();
  }
  if (!jetzt || !ich) return;
  const t = ich.treffer ?? 0;
  $('.bank-treffer').textContent = ich.zurueckGenutzt ? 'Comeback genutzt' : `Richtig getippt: ${t} von ${TREFFER_FUER_COMEBACK}`;
  $('.bank-frage').textContent = ich.zurueckGenutzt ? 'Wen erwischt es? Jetzt nur noch zum Spaß.' : `Wen erwischt es? ${TREFFER_FUER_COMEBACK} Treffer holen dich zurück.`;
  const box = $('.bank-tipps');
  box.innerHTML = '';
  for (const s of sp.filter((x) => x.herzen > 0)) box.append(knopf(s.name, () => sende({ t: 'tipp', auf: s.id }), ich.tipp === s.id ? 'gewaehlt' : ''));
}

/** Nach dem Knall: wer von der Bank richtig getippt hat. */
function meldeTreffer(sp: SpielerInfo[]) {
  const neu: string[] = [];
  for (const s of sp) {
    const n = s.treffer ?? 0;
    if (n > (treffer.get(s.id) ?? 0)) neu.push(s.id === ICH ? `Richtig getippt! ${n} von ${TREFFER_FUER_COMEBACK}` : `${s.name} hat richtig getippt (${n} von ${TREFFER_FUER_COMEBACK})`);
    treffer.set(s.id, n);
  }
  if (neu.length) melde(esc(neu.join(' · ')), false, 3200);
}

// ---------- Spielbericht ----------

function datumHeute() { return new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }); }

function zeigeBericht(e: Extract<AnHandy, { t: 'ende' }>) {
  const b = e.bericht;
  $('.z-rubrik').textContent = `${datumHeute()} – Sport: Zündball nach ${b.runden} ${b.runden === 1 ? 'Runde' : 'Runden'}`;
  $('.z-schlagzeile').textContent = b.ueberschrift;
  $('.ende-spruch').textContent = e.spruch;
  $('.tabelle').innerHTML = b.rangfolge.map(({ id, platz }) => {
    const s = e.spieler.find((x) => x.id === id)!;
    return `<li><span><span class="platz">${platz}.</span>${esc(s.id === ICH ? `${meinNameImSpiel()} (du)` : s.name)}</span><span>${Array.from({ length: s.herzenMax }, (_, h) => herzSVG(h < s.herzen)).join('')}</span></li>`;
  }).join('');
  const teile: string[] = [];
  if (b.seltenste) teile.push(`<section><h3>Antwort des Tages</h3><p>„${esc(b.seltenste.antwort)}“ von ${esc(b.seltenste.von)}. Darauf kommt etwa 1 von ${b.seltenste.etwa1von}.</p><p class="klein">${esc(b.seltenste.frage)}</p></section>`);
  if (b.peinlich) teile.push(`<section><h3>Szene des Spiels</h3><p>${esc(b.peinlich)}</p></section>`);
  if (b.steil) teile.push(`<section><h3>Steilpass-König</h3><p>${esc(b.steil.name)}, ${b.steil.n}-mal über die Kette.</p></section>`);
  if (b.var) teile.push(`<section><h3>Videobeweis</h3><p>Der Keller griff ${b.var}-mal ein.</p></section>`);
  $('.z-spalten').innerHTML = teile.join('');
  // Bild schon jetzt zeichnen: Teilen muss direkt im Tipp passieren (iPhone)
  const figuren = figurenAus(e.spieler);
  berichtBlob = berichtBild({
    bericht: b, spruch: e.spruch, datum: datumHeute(),
    spieler: b.rangfolge.map(({ id, platz }) => {
      const i = e.spieler.findIndex((x) => x.id === id), s = e.spieler[i];
      return { name: s.name, platz, herzen: s.herzen, herzenMax: s.herzenMax, aussehen: figuren[i].aussehen, sieger: e.sieger.includes(s.id) };
    }),
  });
  berichtBlob.catch(() => undefined);
  $('.teilen-hinweis').hidden = true;
}

$('.bericht-teilen').addEventListener('click', async () => {
  const hinweis = $('.teilen-hinweis');
  const e = letztesEnde;
  if (!e || !berichtBlob) return;
  try {
    const blob = await berichtBlob;
    const datei = new File([blob], 'zuendball-spielbericht.png', { type: 'image/png' });
    const text = `${e.bericht.ueberschrift} – Spielbericht aus Zündball`;
    if (navigator.canShare?.({ files: [datei] })) { await navigator.share({ files: [datei], text }); return; }
    // Kein Teilen mit Bild (z. B. am Rechner): Bild speichern und Text für WhatsApp vorbereiten
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = datei.name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    hinweis.innerHTML = `Bild gespeichert. <a href="https://wa.me/?text=${encodeURIComponent(text)}" target="_blank" rel="noopener">In WhatsApp öffnen</a> und das Bild anhängen.`;
    hinweis.hidden = false;
  } catch (err) {
    if ((err as Error).name === 'AbortError') return;
    hinweis.textContent = 'Teilen hat nicht geklappt. Mach ein Bildschirmfoto vom Bericht.';
    hinweis.hidden = false;
  }
});

// ---------- Eingabe ----------

input.addEventListener('input', () => {
  zeigeVorschlaege();
  sende({ t: 'tippe', text: input.value });
});

form.addEventListener('submit', (e) => { e.preventDefault(); schiessen(); });
function sende(m: VomHandy) { verb?.senden(m); }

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
  sende({ t: 'antwort', text });
}

// Fokus halten: jeder Tipp irgendwo holt das Feld zurück
document.addEventListener('pointerup', (e) => {
  if ((laeuft || bereit) && document.activeElement !== input && !(e.target as HTMLElement).closest('input, .start')) input.focus({ preventScroll: true });
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && (laeuft || bereit)) {
    $('.weiter-tippen').hidden = document.activeElement === input;
    masse();
  }
});
input.addEventListener('focus', () => { $('.weiter-tippen').hidden = true; masseBald(); });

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
const meinNameImSpiel = () => namen.get(ICH) ?? meinName;

function setzeSpieler(sp: SpielerInfo[]) {
  for (const s of sp) { szene?.setzeHerzen(s.id, s.herzen); namen.set(s.id, s.name); }
}

async function ereignis(e: AnHandy) {
  if (!szene || !dabei) return;
  switch (e.t) {
    case 'runde': {
      rundeAktiv = true; rundeNr = e.runde;
      rundeSeit = performance.now();
      grundMs = e.grundSek * 1000 * Math.pow(0.96, e.runde - 1);
      tickNaechster = 0;
      art = e.frage.art;
      $('.runde').textContent = `Runde ${e.runde}/${e.von}`;
      $('.stufe').textContent = e.frage.art === 'frei' ? 'Eigene Frage' : STUFE[e.frage.stufe];
      $('.frage-text').textContent = e.frage.text;
      $('.genannt').innerHTML = '';
      if (e.nachholen) {
        rundeSeit = performance.now() - e.nachholen.seitMs;
        for (const n of e.nachholen.genannt) { const c = document.createElement('span'); c.textContent = n; $('.genannt').prepend(c); }
      }
      $('.knall-text').classList.remove('an');
      $('.noch-moeglich').classList.remove('an');
      lunte.classList.remove('aus');
      lunte.style.setProperty('--rest', '1');
      setzeSpieler(e.spieler);
      dran = e.dran;
      szene.neuerBall(e.dran, e.dran === ICH);
      setzeIchDran(e.dran === ICH);
      masse();
      for (const x of e.spieler) szene.setzeStatus(x.id, x.weg, x.herzen <= 0);
      varOffen = null; zeigeVar();
      setzeBank(e.spieler);
      if (!treffer.size) for (const x of e.spieler) treffer.set(x.id, x.treffer ?? 0);
      if (e.nachholen) melde('Wieder drin.');
      else melde(e.dran === ICH ? 'Du hast Anstoß.' : `${esc(name(e.dran))} hat Anstoß.`);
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
      szene.blase(e.von, e.name, e.var ? 'richtig' : blasenArt, e.var ? 'per VAR' : `etwa 1 von ${e.etwa1von}`, 2200);
      const chip = document.createElement('span');
      chip.textContent = e.name; chip.className = 'neu';
      $('.genannt').querySelectorAll('.neu').forEach((x) => x.classList.remove('neu'));
      $('.genannt').prepend(chip); // neueste vorn, die Tafel wächst nicht
      melde(`${e.von === ICH ? '' : `<b>${esc(name(e.von))}:</b> `}${esc(e.spruch)}`);
      if (e.von === ICH) { input.value = ''; vorschlagBox.innerHTML = ''; TON.richtig(); }
      else TON.kick();
      if (e.steil) TON.steil(); else TON.flug(false);
      if (e.von === ICH && e.steil && dabei) Menue.passPunkte(PASS_PUNKTE.steilpass);
      dran = e.an;
      setzeIchDran(false);
      szene.setzeDran(e.an, e.an === ICH);
      await szene.passe(e.von, e.an, e.steil, e.uebersprungen);
      TON.annahme();
      if (dran === e.an) {
        setzeIchDran(e.an === ICH);
        if (e.an === ICH) { TON.dran(); zeigeVorschlaege(); if (input.value) sende({ t: 'tippe', text: input.value }); }
      }
      break;
    }
    case 'weiter': {
      szene.blase(e.von, 'weg', 'info', undefined, 1600);
      dran = e.an;
      setzeIchDran(false);
      szene.setzeDran(e.an, e.an === ICH);
      await szene.passe(e.von, e.an, false);
      if (dran === e.an) {
        setzeIchDran(e.an === ICH);
        melde(e.an === ICH ? `${esc(name(e.von))} ist weg – Ball zu dir.` : `${esc(name(e.von))} ist weg – Ball zu ${esc(name(e.an))}.`);
        if (e.an === ICH) { TON.dran(); zeigeVorschlaege(); if (input.value) sende({ t: 'tippe', text: input.value }); }
      }
      break;
    }
    case 'leute':
      setzeSpieler(e.spieler);
      for (const x of e.spieler) szene.setzeStatus(x.id, x.weg, x.herzen <= 0 && x.weg);
      setzeBank(e.spieler);
      break;
    case 'var':
      if (e.offen && varOffen?.nr !== e.nr) TON.pfiff();
      varOffen = e.offen ? e : varOffen?.nr === e.nr ? null : varOffen;
      zeigeVar();
      break;
    case 'reaktion':
      szene.blase(e.id, REAKTIONEN[e.r] ?? '', 'info', undefined, 1800);
      break;
    case 'zurueck': {
      setzeSpieler(e.spieler);
      szene.zurueck(e.id);
      TON.jubel();
      melde(esc(e.spruch), false, 3200);
      setzeBank(e.spieler);
      if (e.id === ICH) $('.weiter-tippen').hidden = false; // Tastatur kommt erst mit einem Tipp zurück (iPhone)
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
          for (const k of e.kandidaten) vorschlagBox.append(knopf(k.name, () => sende({ t: 'wahl', idx: k.idx }), k.schon ? 'schon' : ''));
        } else {
          const wer = e.grund === 'doppelt' && e.wer ? ` (${esc(e.wer === meinNameImSpiel() ? 'du selbst' : e.wer)})` : '';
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
      setzeBank(e.spieler);
      meldeTreffer(e.spieler);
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
      varOffen = null; zeigeVar();
      setzeBank(e.spieler);
      setzeIchDran(false);
      letztesEnde = e;
      zeigeBericht(e);
      app.classList.add('abpfiff');
      szene.siegerAufTisch(e.sieger);
      $('.ende').hidden = false;
      $('.ende').scrollTop = 0;
      $('.nochmal').textContent = !verb?.online ? 'Nochmal' : kab?.chef === ICH ? 'Nochmal mit allen' : 'Zurück in die Kabine';
      if (dabei) Menue.passPunkte(PASS_PUNKTE.spielEnde);
      input.blur();
      break;
    }
  }
}

// ---------- Nachrichten vom Raum ----------

let szeneBereit: Promise<void> = Promise.resolve();
let dabei = false; // spiele ich in diesem Spiel mit (oder schaue ich nur zu)?

function empfange(e: AnHandy) {
  switch (e.t) {
    case 'willkommen':
      ICH = e.id;
      if (verb?.online) history.replaceState(null, '', `/r/${e.code}`);
      return;
    case 'abgelehnt':
      zeigeStart(e.text);
      return;
    case 'kabine':
      kab = e;
      zeigeKabine();
      return;
    case 'anpfiff': {
      dabei = e.spieler.some((x) => x.id === ICH);
      if (!dabei) return;
      if (e.spiel === spielNr && szene) return; // Stand nachgeholt, Szene steht schon
      spielNr = e.spiel;
      namen = new Map(e.spieler.map((x) => [x.id, x.name]));
      laeuft = true;
      $('.ende').hidden = true; $('.kabine').hidden = true; $('.start').hidden = true;
      app.classList.remove('abpfiff', 'auf-bank'); ichAufBank = false; bankBox.hidden = true;
      varOffen = null; varGestimmt = -1; treffer = new Map(); zeigeVar();
      $('.frage-text').textContent = 'Anpfiff!';
      $('.runde').textContent = 'Gleich geht’s los';
      $('.genannt').innerHTML = '';
      szeneBereit = baueSzene(e.spieler).then(() => { $('.weiter-tippen').hidden = document.activeElement === input; });
      return;
    }
  }
  if (e.t === 'ende') laeuft = false;
  szeneBereit.then(() => ereignis(e));
}

function status(s: Status) {
  $('.netz').hidden = !(s === 'weg' || (s === 'verbinde' && imRaum && ICH !== ''));
}

// ---------- Kabine ----------

const avatare = new Map<string, string>();
function avatar(a: Aussehen) {
  const k = JSON.stringify(a);
  if (!avatare.has(k)) avatare.set(k, 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(figurSVG(a, { pose: 'stehen', ansicht: 'vorne', stil: 'kreis', blick: 0 })));
  return avatare.get(k)!;
}

function zeigeKabine() {
  if (!kab || !verb?.online) return;
  const k = kab;
  const ich = k.leute.find((l) => l.id === ICH);
  const chef = k.chef === ICH;
  $('.k-code').textContent = k.code;
  const figuren = entdoppeln(k.leute);
  $('.k-leute').innerHTML = k.leute.map((l, i) => `<li class="${l.verbunden ? '' : 'weg'}"><img alt="" src="${avatar(figuren[i])}"><span class="n">${esc(l.name)}</span>${
    l.id === ICH ? '<em>du</em>' : ''}${l.id === k.chef ? '<em>Chef</em>' : ''}${l.bot ? '<em class="bot">Bot</em>' : ''}${!l.verbunden && !l.bot ? '<em class="weg">weg</em>' : ''}${
    chef && l.bot && k.phase === 'kabine' ? `<button class="raus" type="button" data-bot="${esc(l.id)}" aria-label="${esc(l.name)} raus">×</button>` : ''}</li>`).join('');
  const mit = k.leute.filter((l) => l.bot || l.verbunden).length;
  $('.k-chef').hidden = !chef || k.phase !== 'kabine';
  const kb = $('.k-bereit');
  kb.hidden = chef || k.phase !== 'kabine' || !!ich?.zuschauer;
  kb.textContent = bereit ? 'Du bist bereit' : 'Bereit';
  kb.classList.toggle('ist-bereit', bereit);
  zeigeEigeneWahl(k, chef);
  $<HTMLButtonElement>('.anpfiff').disabled = mit < 2;
  $<HTMLButtonElement>('.bot-dazu').disabled = k.leute.length >= 10;
  const chefName = k.leute.find((l) => l.id === k.chef)?.name ?? '';
  $('.k-warten').textContent =
    k.phase === 'spiel' && ich?.zuschauer ? `Läuft gerade${k.stand ? `: Runde ${k.stand.runde}/${k.stand.von}` : ''}. Du bist ab der nächsten Partie dabei.`
    : k.phase === 'spiel' ? '' : k.phase === 'ende' ? 'Abpfiff. Gleich geht’s weiter.'
    : chef ? (mit < 2 ? 'Mindestens zwei auf dem Platz. Link schicken oder Bot dazu.' : '') : bereit ? `Warten, bis ${chefName} anpfeift.` : 'Tipp auf Bereit, dann geht’s los, sobald angepfiffen ist.';
  // Sichtbar, solange kein Spiel mit mir läuft und kein Abpfiff-Bild offen ist
  const zeigen = k.phase === 'kabine' ? $('.ende').hidden : k.phase === 'spiel' ? !!ich?.zuschauer || !dabei : false;
  if (k.phase === 'kabine') { laeuft = false; dabei = false; rundeAktiv = false; TON.zischen(0); }
  $('.kabine').hidden = !zeigen;
  if (zeigen) $('.start').hidden = true;
}

/** Eigene Fragen in der Kabine: der Chef schaltet seine dazu, alle sehen, ob welche mitspielen */
function zeigeEigeneWahl(k: Extract<AnHandy, { t: 'kabine' }>, chef: boolean) {
  const box = $('.k-eigene');
  const meine = chef && k.phase === 'kabine' ? ladeEigene() : [];
  const modus = k.eigene?.modus ?? 'aus';
  if (meine.length) {
    const wahl = (m: string, text: string) => `<button type="button" data-modus="${m}" class="${modus === m ? 'an' : ''}" aria-pressed="${modus === m}">${text}</button>`;
    box.innerHTML = `<span class="ke-titel">Eure ${meine.length === 1 ? 'Frage' : `${meine.length} Fragen`}</span><div class="ke-wahl">${wahl('aus', 'Aus')}${wahl('mix', 'Gemischt')}${wahl('nur', 'Nur eigene')}</div>`;
  } else if (k.eigene) {
    box.innerHTML = `<span class="ke-titel">${k.eigene.modus === 'nur' ? 'Nur eigene Fragen' : 'Mit eigenen Fragen'}</span><span class="ke-info">${k.eigene.anzahl} von ${esc(k.eigene.von)}</span>`;
  } else box.innerHTML = '';
  box.hidden = !box.innerHTML;
}
$('.k-eigene').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-modus]');
  if (!b) return;
  const modus = b.dataset.modus as EigeneModus;
  sende({ t: 'eigene', fragen: modus === 'aus' ? [] : zumSchicken(ladeEigene()), modus });
});

$('.k-leute').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-bot]');
  if (b) sende({ t: 'botweg', id: b.dataset.bot! });
});
$('.bot-dazu').addEventListener('click', () => sende({ t: 'bot' }));
$('.k-bereit').addEventListener('click', () => { entsperren(); bereit = true; input.focus({ preventScroll: true }); zeigeKabine(); });
$('.anpfiff').addEventListener('click', () => { entsperren(); bereit = true; input.focus({ preventScroll: true }); sende({ t: 'anpfiff' }); });
$('.teilen').addEventListener('click', async () => {
  if (!kab) return;
  const url = `${location.origin}/r/${kab.code}`;
  const b = $('.teilen');
  try {
    if (navigator.share) { await navigator.share({ title: 'Zündball', text: `Komm in die Kabine – Code ${kab.code}`, url }); return; }
    await navigator.clipboard.writeText(url);
    b.textContent = 'Link kopiert';
  } catch (err) {
    if ((err as Error).name === 'AbortError') return;
    b.textContent = url.replace(/^https?:\/\//, '');
  }
  setTimeout(() => { b.textContent = 'Link schicken'; }, 2600);
});
$('.verlassen').addEventListener('click', () => {
  verb?.schliessen(); verb = null; imRaum = false; kab = null; ICH = '';
  history.replaceState(null, '', '/');
  input.blur();
  zeigeStart();
});

// ---------- Start: Hauptmenü, Einladung ----------

const nameFeld = $<HTMLInputElement>('#spitzname');
const einladung = (() => {
  const m = location.pathname.match(/^\/r\/([A-Za-z]{4})\/?$/) ?? location.hash.match(/^#([A-Za-z]{4})$/);
  const c = m?.[1].toUpperCase();
  return c && istCode(c) ? c : '';
})();
// Einladung in eine Truppe (/t/CODE): nach der Server-Prüfung die Tabelle mit „Beitreten?“ zeigen
const truppenEinladung = (() => {
  const c = location.pathname.match(/^\/t\/([A-Za-z]{5})\/?$/)?.[1].toUpperCase();
  return c && istTruppenCode(c) ? c : '';
})();
let mitServer = false, serverGeprueft = false;
let einladungOffen = !!einladung;

function nimmName() {
  entsperren();
  bereit = false;
  const p = Menue.profil();
  if (!$('.start').hidden && nameFeld.value.trim()) { p.name = nameFeld.value.trim().slice(0, 14); Menue.speichere(); }
  meinName = p.name || 'Neuling';
  // Fokus jetzt setzen (iPhone: nur im Tipp erlaubt) und bis zum Abpfiff halten
  input.focus({ preventScroll: true });
}

function zeigeStart(fehler = '') {
  $('.kabine').hidden = true; $('.ende').hidden = true;
  laeuft = false; imRaum = false;
  szene?.scene.pause();
  // Eingeladen, Server noch nicht geprüft: kurz nichts zeigen statt Menü aufblitzen zu lassen
  if (einladungOffen && !fehler && !serverGeprueft) { Menue.verstecke(); $('.start').hidden = true; return; }
  if (einladungOffen && !fehler && mitServer) {
    // Eingeladen: kurze Tafel mit Name und „Rein in die Kabine“
    Menue.verstecke();
    $('.start').hidden = false;
    $('.start-fehler').textContent = '';
    $('.ein-code').textContent = einladung;
    nameFeld.value = Menue.profil().name;
    $('.kabine-rein').textContent = lies('zb-platz-' + einladung) ? 'Zurück in die Kabine' : 'Rein in die Kabine';
    return;
  }
  // Einladung erst verwerfen, wenn feststeht, dass es keinen Server gibt (vorher: Menü zeigen, Einladung merken)
  if (serverGeprueft || fehler) einladungOffen = false;
  $('.start').hidden = true;
  if (!einladungOffen && location.pathname !== '/' && !history.state?.menue) history.replaceState(null, '', '/');
  Menue.zeige('start', false);
  if (fehler) Menue.fehlerAmStart(fehler);
}

function betrete(code: string) {
  verb?.schliessen();
  ICH = ''; kab = null; dabei = false; spielNr = -1; imRaum = true;
  $('.start').hidden = true;
  Menue.verstecke();
  szene?.scene.resume();
  verb = online(code, () => meinName, { nachricht: empfange, status }, Menue.meinAussehen);
}

async function aufmachen() {
  nimmName();
  Menue.verstecke();
  try { betrete(await neuerRaum()); }
  catch (err) { zeigeStart((err as Error).message || 'Server nicht erreichbar.'); }
}

let uebenMit: EigeneFrage[] | undefined;
function ueben(eigene?: EigeneFrage[]) {
  uebenMit = eigene?.length ? zumSchicken(eigene) : undefined;
  nimmName();
  verb?.schliessen();
  ICH = ''; kab = null; dabei = false; spielNr = -1; imRaum = false;
  $('.start').hidden = true;
  Menue.verstecke();
  szene?.scene.resume();
  bereit = true;
  verb = uebung(meinName, { nachricht: empfange, status }, Menue.meinAussehen(), uebenMit);
}

$('.kabine-rein').addEventListener('click', () => { nimmName(); betrete(einladung); });
$('.zum-menue').addEventListener('click', () => { einladungOffen = false; zeigeStart(); });
function zurueckInsMenue() {
  verb?.schliessen(); verb = null; imRaum = false; kab = null; ICH = ''; dabei = false; spielNr = -1;
  input.blur();
  $('.ende').hidden = true;
  app.classList.remove('abpfiff');
  zeigeStart();
}
$('.menue-zurueck').addEventListener('click', zurueckInsMenue);
// Im Spiel: erster Tipp fragt „Raus?“, zweiter Tipp innerhalb von 3 s geht ins Hauptmenü (online: Platz wird sofort frei).
const rausKnopf = $('.raus-knopf');
let rausTimer = 0;
rausKnopf.addEventListener('pointerdown', (e) => e.preventDefault()); // Eingabefeld behält den Fokus (iPhone-Tastatur bleibt offen)
rausKnopf.addEventListener('click', () => {
  if (!rausKnopf.classList.contains('sicher')) {
    rausKnopf.classList.add('sicher');
    rausKnopf.setAttribute('aria-label', 'Nochmal tippen: zurück ins Hauptmenü');
    clearTimeout(rausTimer);
    rausTimer = window.setTimeout(() => { rausKnopf.classList.remove('sicher'); rausKnopf.setAttribute('aria-label', 'Zurück ins Hauptmenü'); }, 3000);
    return;
  }
  clearTimeout(rausTimer);
  rausKnopf.classList.remove('sicher');
  rausKnopf.setAttribute('aria-label', 'Zurück ins Hauptmenü');
  zurueckInsMenue();
});

$('.nochmal').addEventListener('click', () => {
  entsperren();
  bereit = true;
  input.focus({ preventScroll: true });
  $('.ende').hidden = true;
  app.classList.remove('abpfiff');
  if (verb?.online) {
    if (kab?.chef === ICH) sende({ t: 'nochmal' }); // Chef: alle zurück und gleich wieder Anpfiff
    else if (kab?.phase === 'ende') sende({ t: 'kabine' });
    else zeigeKabine();
  } else {
    verb?.schliessen();
    ICH = ''; dabei = false; spielNr = -1;
    verb = uebung(meinName, { nachricht: empfange, status }, Menue.meinAussehen(), uebenMit);
  }
});

app.classList.add('vor-dem-spiel');
app.style.setProperty('--platz', `url(${platzBild})`);
masse();
Menue.setzePlatzBild(platzBild);
Menue.init($('.menue-wurzel'), { freunde: aufmachen, code: (c) => { nimmName(); betrete(c); }, ueben });
meinName = Menue.profil().name;
zeigeStart();
serverDa().then((ja) => { mitServer = ja; serverGeprueft = true; Menue.setzeServer(ja); if (einladungOffen) zeigeStart(); else if (ja && truppenEinladung) Menue.truppenEinladung(truppenEinladung); });
document.fonts.ready.then(() => Promise.all([
  document.fonts.load('800 16px "Atkinson Hyperlegible Next"'), document.fonts.load('24px "Alfa Slab One"'),
]));

// Für Tests: Zugriff auf den Zustand
(window as unknown as { zb: unknown }).zb = { get dran() { return dran; }, get laeuft() { return laeuft; }, get ich() { return ICH; }, get code() { return kab?.code ?? ''; } };
