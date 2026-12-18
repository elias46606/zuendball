// Hauptmenü (Look A): Start, Spind, Spielerpass, Album mit Tütchen, Tagesaufgabe. Alles im Gerät gespeichert.
import { figurSVG, HAUT, HAARFARBE, type Aussehen, type Pose } from '../art/figure';
import { ballSVG } from '../art/ball';
import { lies, schreib } from '../spiel/speicher';
import { TON, entsperren, setzeTon, tonAn } from '../spiel/ton';
import { HAARE, BAERTE, BRILLEN, MUSTER, STATUREN } from '../../shared/aussehen';
import {
  KARTEN, KARTEN_STUFEN, LAENDER, MAX_STUFE, PASS_PUNKTE, SCHUHFARBEN, TRIKOTFARBEN, VEREINE, belohnungFuer, passStufeFuer, teamNach, teil,
  type Belohnung, type Karte, type Team, type TeilArt,
} from '../profil/katalog';
import {
  bisNaechste, istFrei, kartenAnzahl, ladeProfil, oeffneTuete, punkteDazu, spielAussehen, stufe, stufenAnteil,
  type Aufstieg, type Profil, type TagAntwort, type TagErgebnis, type TuetenInhalt,
} from '../profil/profil';
import { FRAGEN_JE_TAG, SEKUNDEN_JE_FRAGE, heute, punkteFuer, tagesFragen, tausender, teilText } from '../profil/tag';
import { FRAGEN, NAMEN } from '../../shared/daten';
import { baueIndex, baueVorschlagIndex, pruefe, vorschlaege, type Index, type VorschlagIndex } from '../../shared/logik/erkennen';
import type { Art, Frage } from '../../shared/logik/typen';
import { wuerfeln } from '../art/figure';
import * as Z from './zeichnungen';
import { ladeEigene, speichereEigene } from '../profil/eigene';
import { pruefeEigene, zerlegeAntworten } from '../../shared/eigene';
import { EIGENE_MAX, type EigeneFrage } from '../../shared/protokoll';
import kabineBild from '../assets/kabine.jpg';
import * as T from '../netz/tabelle';
import { istTruppenCode } from '../../shared/protokoll';
import { monatName } from '../../shared/tag';

export type Seite = 'start' | 'spind' | 'pass' | 'album' | 'tuete' | 'tag' | 'eigene' | 'tabelle';
export interface Aktionen {
  /** Raum aufmachen (im Tipp aufrufen: setzt den Fokus fürs Eingabefeld) */
  freunde(): void;
  code(c: string): void;
  /** Übung gegen Bots, auf Wunsch nur mit eigenen Fragen */
  ueben(eigene?: EigeneFrage[]): void;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const url = (svg: string) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
const figurBilder = new Map<string, string>();
function fig(a: Aussehen, pose: Pose = 'stehen', blick = 0) {
  const k = JSON.stringify(a) + pose + blick;
  if (!figurBilder.has(k)) { if (figurBilder.size > 400) figurBilder.clear(); figurBilder.set(k, url(figurSVG(a, { pose, ansicht: 'vorne', stil: 'kreis', blick }))); }
  return figurBilder.get(k)!;
}
const ball = (nerv: 0 | 1 | 2 | 3, blick = 0, lunte = 1) => url(ballSVG({ nerv, blick, stil: 'kreis', lunte }));
const reduziert = matchMedia('(prefers-reduced-motion: reduce)').matches;

let P: Profil;
let wurzel: HTMLElement;
let A: Aktionen;
let seite: Seite = 'start';
let spindReiter = 'Frisur';
let mitServer = false;
let meldungen: string[] = [];

export const profil = () => P;
export function speichere() { schreib('zb-profil', JSON.stringify(P)); schreib('zb-name', P.name); }
export const meinAussehen = () => spielAussehen(P);

/** Pass-Punkte aus dem Spiel (Abpfiff, Steilpass). Meldet neue Stufen beim nächsten Blick ins Menü. */
export function passPunkte(n: number) {
  const auf = punkteDazu(P, n);
  speichere();
  for (const a of auf) meldungen.push(aufstiegText(a));
}

export function init(el: HTMLElement, aktionen: Aktionen) {
  wurzel = el; A = aktionen;
  P = ladeProfil(lies('zb-profil'), lies('zb-name') || '');
  wurzel.addEventListener('click', klick);
  wurzel.addEventListener('input', eingabe);
  wurzel.addEventListener('submit', (e) => e.preventDefault());
  window.addEventListener('popstate', (e) => {
    if (wurzel.hidden) return;
    const s = (e.state?.menue as Seite) || 'start';
    beendeTag();
    zeige(s, false);
  });
  const vv = window.visualViewport;
  const passe = () => {
    const h = vv ? vv.height : window.innerHeight;
    // Höhenstufe als data-Attribut (überlebt className-Wechsel): knapp = kleines Handy, eng = Tastatur offen
    wurzel.dataset.hoehe = h < 540 ? 'eng' : h < 720 ? 'knapp' : '';
    if (vv) { wurzel.style.height = `${vv.height}px`; wurzel.style.top = `${vv.offsetTop}px`; }
  };
  vv?.addEventListener('resize', passe); vv?.addEventListener('scroll', passe); window.addEventListener('resize', passe); passe();
}

export function setzeServer(ja: boolean) { mitServer = ja; if (!wurzel.hidden && seite === 'start') zeige('start', false); }

export function zeige(s: Seite, merken = true) {
  if (merken && s !== seite && s !== 'start') history.pushState({ menue: s }, '');
  seite = s;
  wurzel.hidden = false;
  wurzel.className = `menue-wurzel look-a menue s-${s === 'tuete' ? 'tuete' : s}`;
  wurzel.style.setProperty('--bild', s === 'spind' || s === 'tuete' || s === 'album' || s === 'tabelle' ? `url(${kabineBild})` : `url(${platzUrl})`);
  if (s !== 'eigene') eigeneOffen = null;
  ({ start, spind, pass, album, tuete: album, tag, eigene, tabelle })[s]();
  if (meldungen.length) zeigeMeldung(meldungen.splice(0).join(' · '));
}
export function verstecke() { beendeTag(); wurzel.hidden = true; }
let platzUrl = '';
export function setzePlatzBild(u: string) { platzUrl = u; }

function zurueck() { if (history.state?.menue) history.back(); else zeige('start', false); }

// ---------- kleine Bausteine ----------

const nav = (aktiv: 'spind' | 'spielen' | 'album' | 'tabelle') => `
<nav class="leiste vier">
  <button type="button" data-geh="spind" class="${aktiv === 'spind' ? 'an' : ''}"><span class="zeichen">${Z.buegel()}</span>Spind${P.neu.length ? '<b class="zahl punkt"></b>' : ''}</button>
  <button type="button" data-geh="start" class="${aktiv === 'spielen' ? 'an' : ''}"><span class="zeichen ball"><img src="${ball(0, 0, 0.6)}" alt=""></span>Spielen</button>
  <button type="button" data-geh="tabelle" class="${aktiv === 'tabelle' ? 'an' : ''}"><span class="zeichen">${Z.schaukasten()}</span>Tabelle</button>
  <button type="button" data-geh="album" class="${aktiv === 'album' ? 'an' : ''}"><span class="zeichen">${Z.album()}</span>Album${P.tueten + P.legendenTueten ? `<b class="zahl">${P.tueten + P.legendenTueten}</b>` : ''}</button>
</nav>`;

const kopf = (titel: string, rechts = '<span class="platzhalter"></span>') =>
  `<header class="kopf"><button type="button" class="rund zurueck" data-zurueck aria-label="Zurück">${Z.pfeilZurueck()}</button><h1 class="seiten-titel">${titel}</h1>${rechts}</header>`;

const tonKnopf = () => `<button type="button" class="rund ton-rund ${tonAn() ? '' : 'aus'}" data-ton aria-label="${tonAn() ? 'Ton ausschalten' : 'Ton einschalten'}" aria-pressed="${tonAn()}">${Z.lautsprecher()}</button>`;

function aufstiegText(a: Aufstieg) {
  return `Stufe ${a.stufe}! ${belohnungName(a.belohnung)}`;
}
function belohnungName(b: Belohnung) {
  return b.art === 'tuete' ? (b.legende ? 'Legenden-Tütchen' : 'Tütchen') : (teil(b.schluessel)?.name ?? 'Neues Teil');
}

let meldTimer = 0;
function zeigeMeldung(text: string) {
  let m = wurzel.querySelector<HTMLElement>('.menue-meldung');
  if (!m) { m = document.createElement('div'); m.className = 'menue-meldung'; m.setAttribute('role', 'status'); wurzel.appendChild(m); }
  m.textContent = text; m.classList.add('an');
  clearTimeout(meldTimer);
  meldTimer = window.setTimeout(() => m!.classList.remove('an'), 3200);
}

// ---------- Start ----------

function start() {
  const t = teamNach(P.verein);
  const datum = heute();
  const erg = P.tage[datum];
  const st = stufe(P.punkte);
  wurzel.innerHTML = `
  <header class="kopf">
    <button type="button" class="pass-chip" data-geh="pass" aria-label="Spielerpass, Stufe ${st}">
      <span class="stufe-nr">${st}</span><span class="pass-text"><b>Spielerpass</b><span class="balken"><i style="width:${Math.round(stufenAnteil(P.punkte) * 100)}%"></i></span></span>
    </button>${tonKnopf()}
  </header>
  <h1 class="titel">Zündball</h1>
  <section class="held">
    <button type="button" class="held-knopf" data-geh="spind" aria-label="Figur im Spind ändern">
      <img class="ich" src="${fig(spielAussehen(P), 'jubeln', -0.3)}" alt="">
      <img class="ball-held" src="${ball(1, -1, 0.85)}" alt="">
    </button>
    <button type="button" class="schild" data-name><b>${esc(P.name || 'Wie heißt du?')}</b>${t ? `<span class="schal">${Z.schal(t.f1, t.f2)}</span><span>${esc(t.name)}</span>` : ''}</button>
  </section>
  <section class="aushang">
    <span class="tesa l"></span><span class="tesa r"></span>
    <div class="aushang-kopf"><h2>Tagesaufgabe</h2><span class="datum">${datumKurz(datum)}</span></div>
    ${erg
      ? `<p>Heute geschafft: <b>${tausender(erg.punkte)} Punkte</b>. Morgen gibt’s fünf neue Fragen.</p>
         <div class="aushang-fuss"><span>${gestern()}</span><button type="button" class="knopf klein" data-geh="tag">Ansehen</button></div>`
      : `<p class="erklaer">Fünf Fragen, je eine Antwort. Je seltener deine Antwort, desto mehr Punkte.</p>
         <div class="aushang-fuss"><span>${gestern()}</span><button type="button" class="knopf klein" data-tag-los>Anstoß</button></div>`}
  </section>
  <section class="spielen">
    ${mitServer ? `
    <button type="button" class="knopf haupt" data-freunde>Mit Freunden spielen</button>
    <form class="code-zeile"><input data-code maxlength="4" autocomplete="off" autocorrect="off" spellcheck="false" autocapitalize="characters" enterkeyhint="go" placeholder="Code" aria-label="Raumcode"><button type="button" class="knopf neben" data-rein>Rein</button></form>
    <p class="start-fehler menue-fehler" role="alert"></p>
    <div class="leise-zeile"><button type="button" class="leise-link" data-ueben>Allein gegen Bots üben</button><button type="button" class="leise-link" data-geh="eigene">Eigene Fragen</button></div>` : `
    <button type="button" class="knopf haupt" data-ueben>Gegen Bots üben</button>
    <button type="button" class="leise-link" data-geh="eigene">Eigene Fragen</button>
    <p class="offline-hinweis">Mit Freunden spielen geht über die Adresse des Spiels, nicht in dieser Datei.</p>`}
  </section>
  ${nav('spielen')}`;
  if (!P.name) setTimeout(namensBlatt, 250);
}

function gestern() {
  const d = new Date(); d.setDate(d.getDate() - 1);
  const g = P.tage[heute(d)];
  return g ? `Gestern: <b>${tausender(g.punkte)}</b>` : '';
}
function datumKurz(datum: string) {
  const d = new Date(datum + 'T12:00:00');
  return d.toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' });
}

export function fehlerAmStart(text: string) {
  const f = wurzel.querySelector('.menue-fehler');
  if (f) f.textContent = text;
}

/** danach: läuft, sobald der Name steht (z. B. Einladung in eine Truppe) */
function namensBlatt(danach?: () => void) {
  if (wurzel.querySelector('.blatt-overlay')) return;
  const o = document.createElement('div');
  o.className = 'blatt-overlay';
  o.innerHTML = `<form class="name-blatt" data-name-form>
    <h2>Wie heißt du auf dem Platz?</h2>
    <input data-name-feld maxlength="14" autocomplete="nickname" autocapitalize="words" enterkeyhint="done" placeholder="Spitzname" value="${esc(P.name)}">
    <button type="submit" class="knopf haupt">Passt</button>
  </form>`;
  wurzel.appendChild(o);
  const f = o.querySelector<HTMLInputElement>('[data-name-feld]')!;
  o.querySelector('form')!.addEventListener('submit', (e) => {
    e.preventDefault();
    P.name = f.value.trim().slice(0, 14) || 'Neuling'; speichere();
    o.remove();
    if (danach) danach();
    else if (seite === 'start') zeige('start', false); else if (seite === 'spind') spind();
  });
}

// ---------- Spind ----------

const REITER = ['Frisur', 'Gesicht', 'Trikot', 'Schuhe', 'Nummer', 'Fanschal'];
const NAMEN_TEIL: Record<string, string> = {
  kurz: 'Kurz', glatze: 'Glatze', locken: 'Locken', vokuhila: 'Vokuhila', zopf: 'Zopf', iro: 'Iro', scheitel: 'Scheitel',
  keiner: 'Ohne', stoppel: 'Stoppeln', schnauzer: 'Schnauzer', vollbart: 'Vollbart', keine: 'Ohne', rund: 'Rund', sport: 'Sport',
  uni: 'Einfarbig', streifen: 'Streifen', ringel: 'Ringel', schaerpe: 'Schärpe', haelfte: 'Halb/halb', schmal: 'Schmal', normal: 'Normal', kraeftig: 'Kräftig',
};

function woher(art: TeilArt, wert: string) {
  const s = passStufeFuer(`${art}:${wert}`);
  return s ? `Stufe ${s}` : 'Tütchen';
}

function kachel(feld: keyof Aussehen, wert: string, art: TeilArt | null, vorschau: Aussehen, ausschnitt: 'kopf' | 'rumpf' | 'ganz' = 'kopf') {
  const zu = art ? !istFrei(P, art, wert) : false;
  const an = String(P.aussehen[feld]) === wert;
  const neu = art && P.neu.includes(`${art}:${wert}`);
  return `<button type="button" class="kachel ${an ? 'an' : ''} ${zu ? 'zu' : ''}" data-setze="${feld}" data-wert="${esc(wert)}" ${zu ? `data-zu="${art}:${wert}"` : ''} aria-pressed="${an}">
    <span class="${ausschnitt}-ausschnitt"><img src="${fig(vorschau)}" alt=""></span>
    <span class="k-name">${NAMEN_TEIL[wert] ?? wert}</span>
    ${zu ? `<span class="schloss">${Z.schloss()}</span><span class="woher">${woher(art!, wert)}</span>` : ''}
    ${neu ? '<span class="neu-zettel">neu</span>' : ''}
  </button>`;
}

function farben(feld: keyof Aussehen, titel: string, liste: Array<{ farbe: string; name: string; frei: boolean }>, art: TeilArt | null) {
  return `<div class="farben"><span class="f-titel">${titel}</span><div class="f-reihe">${liste.map((f) => {
    const zu = art ? !istFrei(P, art, f.farbe) : false;
    const an = String(P.aussehen[feld]) === f.farbe;
    const neu = art && P.neu.includes(`${art}:${f.farbe}`);
    return `<button type="button" style="--c:${f.farbe}" class="${an ? 'an' : ''} ${zu ? 'zu' : ''} ${neu ? 'neu' : ''}" data-setze="${feld}" data-wert="${f.farbe}" ${zu ? `data-zu="${art}:${f.farbe}"` : ''} aria-label="${f.name}${zu ? ' (gesperrt)' : ''}" aria-pressed="${an}">${zu ? Z.schloss() : ''}</button>`;
  }).join('')}</div></div>`;
}

function spind() {
  const a = P.aussehen;
  const r = spindReiter;
  let inhalt = '';
  if (r === 'Frisur') {
    inhalt = `<div class="kacheln">${HAARE.map((h) => kachel('haar', h, 'haar', { ...a, haar: h })).join('')}</div>
      ${farben('haarFarbe', 'Haarfarbe', HAARFARBE.map((c, i) => ({ farbe: String(i), name: `Farbe ${i + 1}`, frei: true })), null).replace(/--c:(\d)/g, (_, i) => `--c:${HAARFARBE[+i]}`)}`;
  } else if (r === 'Gesicht') {
    inhalt = `${farben('haut', 'Haut', HAUT.map((c, i) => ({ farbe: String(i), name: `Hautton ${i + 1}`, frei: true })), null).replace(/--c:(\d)/g, (_, i) => `--c:${HAUT[+i]}`)}
      <div class="kacheln vier">${BAERTE.map((b) => kachel('bart', b, 'bart', { ...a, bart: b })).join('')}</div>
      <div class="kacheln vier">${BRILLEN.map((b) => kachel('brille', b, 'brille', { ...a, brille: b })).join('')}</div>`;
  } else if (r === 'Trikot') {
    inhalt = `${P.vereinsTrikot ? '<p class="klein-hinweis oben">Gerade trägst du deine Vereinsfarben. Umstellen unter „Fanschal“.</p>' : ''}
      ${farben('trikot', 'Farbe', TRIKOTFARBEN, 'trikot')}
      ${farben('trikot2', 'Zweitfarbe', TRIKOTFARBEN, 'trikot')}
      <div class="kacheln drei">${MUSTER.map((m) => kachel('muster', m, 'muster', { ...a, muster: m }, 'rumpf')).join('')}</div>`;
  } else if (r === 'Schuhe') {
    inhalt = `${farben('hose', 'Hose', TRIKOTFARBEN.filter((f) => f.frei), null)}
      ${farben('schuhe', 'Schuhe', SCHUHFARBEN, 'schuhe')}
      <div class="kacheln drei">${STATUREN.map((s) => kachel('statur', s, null, { ...a, statur: s }, 'ganz')).join('')}</div>`;
  } else if (r === 'Nummer') {
    inhalt = `<div class="nummer-wahl">
      <button type="button" class="knopf neben" data-nummer="-1" aria-label="Nummer kleiner">−</button>
      <span class="nummer-gross">${a.nummer}</span>
      <button type="button" class="knopf neben" data-nummer="1" aria-label="Nummer größer">+</button></div>
      <div class="nummer-schnell">${[1, 4, 6, 7, 8, 9, 10, 11, 13, 23].map((n) => `<button type="button" class="${a.nummer === n ? 'an' : ''}" data-setze="nummer" data-wert="${n}">${n}</button>`).join('')}</div>`;
  } else {
    const v = teamNach(P.verein), l = teamNach(P.land);
    const zeile = (wer: string, t: Team | undefined, art: 'verein' | 'land') => `
      <div class="team-zeile"><span class="t-wer">${wer}</span>
        <button type="button" class="team-wahl" data-team-wahl="${art}">${t ? `<span class="schal gross">${Z.schal(t.f1, t.f2)}</span><b>${esc(t.name)}</b>` : '<b class="leer">noch keiner</b>'}<span class="aendern">${t ? 'ändern' : 'wählen'}</span></button></div>`;
    inhalt = `<label class="name-zeile"><span class="t-wer">Spitzname</span><input data-name-direkt maxlength="14" autocomplete="nickname" autocapitalize="words" enterkeyhint="done" value="${esc(P.name)}" placeholder="Spitzname"></label>
      ${zeile('Lieblingsverein', v, 'verein')}${zeile('Nationalteam', l, 'land')}
      <label class="trikot-schalter ${v ? '' : 'aus'}"><input type="checkbox" data-vereinstrikot ${P.vereinsTrikot ? 'checked' : ''} ${v ? '' : 'disabled'}><span class="haken"></span>Trikot in Vereinsfarben</label>
      <p class="klein-hinweis">Nur Name und Farben, keine Wappen.</p>`;
  }
  const zeigeA = spielAussehen(P);
  wurzel.innerHTML = `
  ${kopf('Spind', '<button type="button" class="knopf klein wuerfel" data-wuerfeln>Würfeln</button>')}
  <section class="spind-figur"><img src="${fig(zeigeA, 'stehen', 0.2)}" alt="Deine Figur"><span class="nummer-schild">${zeigeA.nummer}</span></section>
  <section class="blatt">
    <div class="reiter" role="tablist">${REITER.map((k) => `<button type="button" role="tab" aria-selected="${k === r}" class="${k === r ? 'an' : ''}" data-reiter="${k}">${k}</button>`).join('')}</div>
    <div class="blatt-inhalt">${inhalt}</div>
  </section>
  ${nav('spind')}`;
  const aktiv = wurzel.querySelector<HTMLElement>('.reiter .an');
  aktiv?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
}

function setze(feld: keyof Aussehen, wert: string) {
  const a = P.aussehen as unknown as Record<string, unknown>;
  const zahl = ['haut', 'haarFarbe', 'nummer'].includes(feld);
  a[feld] = zahl ? Number(wert) : wert;
  if (feld === 'trikot') a.stutzen = wert;
  if (feld === 'trikot2') a.stutzen2 = wert;
  // „neu“ ist gesehen, sobald man es anzieht
  P.neu = P.neu.filter((s) => !s.endsWith(':' + wert));
  speichere();
  spind();
}

function wuerfle() {
  for (let i = 0; i < 40; i++) {
    const w = wuerfeln();
    const ok = istFrei(P, 'haar', w.haar) && istFrei(P, 'bart', w.bart) && istFrei(P, 'brille', w.brille) && istFrei(P, 'muster', w.muster)
      && istFrei(P, 'trikot', w.trikot) && istFrei(P, 'trikot', w.trikot2) && istFrei(P, 'schuhe', w.schuhe)
      && TRIKOTFARBEN.some((f) => f.farbe === w.trikot) && TRIKOTFARBEN.some((f) => f.farbe === w.trikot2) && SCHUHFARBEN.some((f) => f.farbe === w.schuhe);
    if (ok) { P.aussehen = { ...w, nummer: P.aussehen.nummer, groesse: 1 }; break; }
  }
  speichere();
  spind();
}

function teamBlatt(art: 'verein' | 'land') {
  const liste = art === 'verein' ? VEREINE : LAENDER;
  const o = document.createElement('div');
  o.className = 'blatt-overlay';
  const gruppen = [...new Set(liste.map((t) => t.gruppe))];
  const zeilen = (filter: string) => gruppen.map((g) => {
    const ts = liste.filter((t) => t.gruppe === g && (!filter || t.name.toLowerCase().includes(filter)));
    return ts.length ? `<h3>${g}</h3>${ts.map((t) => `<button type="button" class="team-zeile-wahl ${(art === 'verein' ? P.verein : P.land) === t.id ? 'an' : ''}" data-team="${t.id}"><span class="schal gross">${Z.schal(t.f1, t.f2)}</span>${esc(t.name)}</button>`).join('')}` : '';
  }).join('');
  o.innerHTML = `<div class="team-blatt" role="dialog" aria-label="${art === 'verein' ? 'Lieblingsverein' : 'Nationalteam'} wählen">
    <div class="tb-kopf"><h2>${art === 'verein' ? 'Lieblingsverein' : 'Nationalteam'}</h2><button type="button" class="rund zurueck" data-zu aria-label="Schließen">${Z.pfeilZurueck()}</button></div>
    <input class="tb-suche" placeholder="Suchen" autocomplete="off" enterkeyhint="search" aria-label="Team suchen">
    <div class="tb-liste">${zeilen('')}<button type="button" class="team-zeile-wahl keiner" data-team="">Keiner</button></div>
  </div>`;
  wurzel.appendChild(o);
  const liste_ = o.querySelector('.tb-liste')!;
  o.querySelector<HTMLInputElement>('.tb-suche')!.addEventListener('input', (e) => {
    liste_.innerHTML = zeilen((e.target as HTMLInputElement).value.trim().toLowerCase()) + '<button type="button" class="team-zeile-wahl keiner" data-team="">Keiner</button>';
  });
  o.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-team]');
    if (t) {
      const id = t.dataset.team || null;
      if (art === 'verein') { P.verein = id; if (!id) P.vereinsTrikot = false; else if (!lies('zb-vt-gefragt')) { P.vereinsTrikot = true; schreib('zb-vt-gefragt', '1'); } }
      else P.land = id;
      speichere(); o.remove(); spind(); return;
    }
    if ((e.target as HTMLElement).closest('[data-zu]') || e.target === o) o.remove();
  });
}

// ---------- Spielerpass ----------

function pass() {
  const st = stufe(P.punkte);
  const t = teamNach(P.verein);
  const feld = (n: number) => {
    const b = belohnungFuer(n)!;
    const bild = b.art === 'tuete' ? `<span class="lohn-bild">${Z.tuete(b.legende ? '#c8892a' : ['#c62f2b', '#1f5fbf', '#1b8a4a'][n % 3])}</span>` : lohnBild(b.schluessel);
    return `<div class="feld ${n <= st ? 'voll' : ''} ${n === st + 1 ? 'naechstes' : ''}" ${n === st + 1 ? 'data-naechstes' : ''}>
      <span class="f-nr">${n}</span>${bild}<span class="f-was">${belohnungName(b)}</span>
      ${n <= st ? `<span class="f-stempel">${Z.stempel(String(n), -12 + ((n * 37) % 24))}</span>` : ''}</div>`;
  };
  wurzel.innerHTML = `
  ${kopf('Spielerpass')}
  <div class="rollen">
  <section class="ausweis">
    <div class="foto kopf-ausschnitt"><img src="${fig(spielAussehen(P))}" alt=""></div>
    <dl><dt>Name</dt><dd>${esc(P.name || '–')}</dd><dt>Verein</dt><dd>${t ? esc(t.name) : '–'}</dd><dt>Nummer</dt><dd>${P.aussehen.nummer}</dd></dl>
    <div class="ausweis-stempel">${Z.stempel(String(st), -14)}</div>
  </section>
  <section class="fortschritt">
    <div class="f-zeile"><b>Stufe ${st}</b><span>${st >= MAX_STUFE ? 'Ganz oben angekommen' : `noch ${bisNaechste(P.punkte)} Punkte bis Stufe ${st + 1}`}</span></div>
    <div class="f-balken"><i style="width:${Math.round(stufenAnteil(P.punkte) * 100)}%"></i></div>
    <ul class="wie"><li><b>+${PASS_PUNKTE.tagesaufgabe}</b> Tagesaufgabe</li><li><b>+${PASS_PUNKTE.spielEnde}</b> Spiel zu Ende</li><li><b>+${PASS_PUNKTE.steilpass}</b> Steilpass</li></ul>
  </section>
  <section class="stempelfelder">${Array.from({ length: MAX_STUFE - 1 }, (_, i) => feld(i + 2)).join('')}</section>
  </div>
  ${nav('spielen')}`;
  const n = wurzel.querySelector<HTMLElement>('[data-naechstes]');
  if (n) requestAnimationFrame(() => n.scrollIntoView({ block: 'center' }));
}

function lohnBild(schluessel: string) {
  const [art, wert] = schluessel.split(':') as [TeilArt, string];
  const a = { ...P.aussehen };
  if (art === 'haar') a.haar = wert as Aussehen['haar'];
  if (art === 'bart') a.bart = wert as Aussehen['bart'];
  if (art === 'brille') a.brille = wert as Aussehen['brille'];
  if (art === 'muster') { a.muster = wert as Aussehen['muster']; a.trikot2 = a.trikot === '#f4f4f0' ? '#1f2a44' : '#f4f4f0'; }
  if (art === 'trikot') { a.trikot = wert; a.muster = 'uni'; }
  if (art === 'schuhe') return `<span class="lohn-bild schuh" style="--c:${wert}"></span>`;
  return `<span class="lohn-bild ${art === 'muster' || art === 'trikot' ? 'rumpf' : 'kopf'}-ausschnitt rund-bild"><img src="${fig(a)}" alt=""></span>`;
}

// ---------- Album und Tütchen ----------

function karteHTML(k: Karte, extra = '', neu = false) {
  return `<article class="karte ${k.stufe} ${extra}">
    <div class="k-kopf"><span class="k-nr">${k.nr}</span><span class="k-stufe">${KARTEN_STUFEN[k.stufe].name}</span></div>
    <div class="k-bild"><img src="${fig(kartenAussehen(k), k.stufe === 'legende' ? 'jubeln' : 'stehen')}" alt=""></div>
    <h3>${esc(k.name)}</h3><p class="k-rolle">${esc(k.rolle)}</p><p class="k-satz">${esc(k.satz)}</p>
    ${neu ? '<span class="neu-zettel">neu</span>' : ''}
  </article>`;
}
const kartenAussehen = (k: Karte): Aussehen => ({
  haut: 1, haar: 'kurz', haarFarbe: 1, bart: 'keiner', brille: 'keine', trikot: '#c62f2b', trikot2: '#ffffff', muster: 'uni', hose: '#1f2a44',
  stutzen: k.a.trikot ?? '#c62f2b', stutzen2: k.a.trikot2 ?? '#ffffff', schuhe: '#1d1d1f', nummer: 0, statur: 'normal', groesse: 1, ...k.a,
});

let offenesTuetchen: TuetenInhalt[] | null = null;

function album() {
  const anz = kartenAnzahl(P);
  const tueten = P.tueten + P.legendenTueten;
  if (offenesTuetchen) return tuetenAnsicht();
  wurzel.innerHTML = `
  ${kopf('Album')}
  <div class="rollen">
  ${tueten ? `<section class="tueten-reihe">
    ${P.tueten ? `<button type="button" class="tuete-knopf" data-oeffne="normal">${Z.tuete('#c62f2b')}<span><b>Tütchen öffnen</b>${P.tueten > 1 ? `<small>${P.tueten} liegen bereit</small>` : ''}</span></button>` : ''}
    ${P.legendenTueten ? `<button type="button" class="tuete-knopf legende" data-oeffne="legende">${Z.tuete('#c8892a')}<span><b>Legenden-Tütchen</b><small>mindestens eine Landesliga-Karte</small></span></button>` : ''}
  </section>` : `<p class="album-hinweis">Neue Tütchen gibt’s im Spielerpass. Punkte sammelst du mit der Tagesaufgabe und mit Spielen.</p>`}
  <div class="album-kopf"><h2>Sammelalbum</h2><span><b>${anz}</b> von ${KARTEN.length}</span></div>
  <section class="album-raster">${KARTEN.map((k) => {
    const n = P.karten[k.nr] ?? 0;
    return n ? `<button type="button" class="album-karte ${k.stufe}" data-karte="${k.nr}" aria-label="${esc(k.name)}">
        <span class="ak-bild"><img src="${fig(kartenAussehen(k))}" alt=""></span><span class="ak-name">${esc(k.name)}</span><span class="ak-nr">${k.nr}</span>${n > 1 ? `<span class="ak-mal">×${n}</span>` : ''}</button>`
      : `<div class="album-luecke ${k.stufe}"><span>${k.nr}</span></div>`;
  }).join('')}</section>
  </div>
  ${nav('album')}`;
}

function oeffne(legende: boolean) {
  const r = oeffneTuete(P, Math.random, legende);
  if (!r) return;
  speichere();
  for (const a of r.aufstiege) meldungen.push(aufstiegText(a));
  offenesTuetchen = r.inhalt;
  entsperren();
  TON.kick();
  tuetenAnsicht(true);
}

function tuetenAnsicht(frisch = false) {
  const inhalt = offenesTuetchen!;
  wurzel.className = 'menue-wurzel look-a menue s-tuete';
  const stellen = ['links', 'rechts', 'mitte'];
  const karten = inhalt.map((x, i) => {
    if (x.art === 'karte') return karteHTML(KARTEN.find((k) => k.nr === x.nr)!, `${stellen[i]} ${frisch && !reduziert ? 'aufdecken' : ''}`, x.neu).replace('<article ', `<article style="--i:${i}" `);
    const t = teil(x.schluessel)!;
    return `<article class="karte teil-karte ${stellen[i]} ${frisch && !reduziert ? 'aufdecken' : ''}" style="--i:${i}">
      <div class="k-kopf"><span class="k-nr"></span><span class="k-stufe">Für deinen Spind</span></div>
      <div class="k-bild">${lohnBild(x.schluessel).replace('lohn-bild', 'lohn-gross')}</div>
      <h3>${esc(t.name)}</h3><p class="k-satz">Liegt ab jetzt im Spind.</p><span class="neu-zettel">neu</span></article>`;
  }).join('');
  const neue = inhalt.filter((x) => x.art === 'karte' && x.neu).length;
  const doppelt = inhalt.filter((x) => x.art === 'karte' && !x.neu).length;
  const teile = inhalt.filter((x) => x.art === 'teil').length;
  const satz = [neue ? `<b>${neue} neue ${neue === 1 ? 'Karte' : 'Karten'}</b>` : '', doppelt ? `${doppelt} doppelt (+${doppelt * PASS_PUNKTE.doppelteKarte} Pass-Punkte)` : '', teile ? 'ein neues Teil für den Spind' : ''].filter(Boolean).join(', ');
  const noch = P.tueten + P.legendenTueten;
  wurzel.innerHTML = `
  ${kopf('Tütchen')}
  <section class="aufgerissen ${frisch && !reduziert ? 'reissen' : ''}">${Z.tuete('#c62f2b', true)}</section>
  <section class="faecher">${karten}</section>
  <section class="tuete-fuss">
    <p>${satz}.</p>
    <button type="button" class="knopf haupt" data-einkleben>Ins Album kleben</button>
    ${noch ? `<button type="button" class="leise-link" data-oeffne="${P.tueten ? 'normal' : 'legende'}">Noch ein Tütchen öffnen (${noch} übrig)</button>` : ''}
  </section>`;
  if (frisch) setTimeout(() => (inhalt.some((x) => x.art === 'karte' && KARTEN.find((k) => k.nr === x.nr)!.stufe === 'legende') ? TON.jubel() : TON.richtig()), reduziert ? 0 : 1300);
}

function karteGross(nr: number) {
  const k = KARTEN.find((x) => x.nr === nr)!;
  const o = document.createElement('div');
  o.className = 'blatt-overlay karte-overlay';
  o.innerHTML = `<div class="karte-gross">${karteHTML(k)}</div><p class="tipp-zu">Tippen zum Schließen</p>`;
  o.addEventListener('click', () => o.remove());
  wurzel.appendChild(o);
}

// ---------- Tagesaufgabe ----------

interface TagLauf {
  datum: string; fragen: Frage[]; nr: number; idx: Index | null; seit: number; timer: number;
  antworten: TagAntwort[]; fertig: boolean; vorschlag?: string;
  /** zuletzt getippter Text (für den Server: er prüft, ob der Text die gewählte Antwort trifft) */
  letzte: string;
}
let lauf: TagLauf | null = null;
const vIndex = new Map<Art, VorschlagIndex>();
const vix = (a: Art) => { if (!vIndex.has(a)) vIndex.set(a, baueVorschlagIndex(NAMEN[a] ?? [])); return vIndex.get(a)!; };

function beendeTag() { if (lauf) { clearInterval(lauf.timer); lauf = null; } }

function tag() {
  const datum = heute();
  const erg = P.tage[datum];
  if (erg && !lauf) { void meldeTagErgebnis(datum); return tagErgebnis(datum, erg); }
  if (!lauf) {
    wurzel.innerHTML = `${kopf('Tagesaufgabe')}<section class="aushang gross"><h2>Gleich geht’s los</h2><p>Fünf Fragen, je ${SEKUNDEN_JE_FRAGE} Sekunden. Eine richtige Antwort reicht, je seltener, desto mehr Punkte. Falsche Versuche kosten nur Zeit.</p><button type="button" class="knopf haupt" data-tag-los>Anstoß</button></section>`;
    return;
  }
  tagFrage();
}

function starteTag() {
  entsperren();
  const datum = heute();
  if (P.tage[datum]) { zeige('tag'); return; }
  beendeTag();
  const fragen = tagesFragen(datum, FRAGEN);
  lauf = { datum, fragen, nr: 0, idx: null, seit: 0, timer: 0, antworten: [], fertig: false, letzte: '' };
  if (seite !== 'tag') history.pushState({ menue: 'tag' }, '');
  seite = 'tag';
  wurzel.className = 'menue-wurzel look-a menue s-tag spielt';
  naechsteFrage();
}

function naechsteFrage() {
  const l = lauf!;
  if (l.nr >= l.fragen.length) return tagFertig();
  const f = l.fragen[l.nr];
  l.idx = baueIndex(f, NAMEN);
  l.seit = performance.now(); l.vorschlag = undefined;
  tagFrage();
  clearInterval(l.timer);
  l.timer = window.setInterval(tagUhr, 200);
}

function tagFrage() {
  const l = lauf!;
  const f = l.fragen[l.nr];
  const hatteFokus = document.activeElement?.hasAttribute('data-tag-feld');
  wurzel.innerHTML = `
  <header class="kopf"><button type="button" class="rund zurueck" data-zurueck aria-label="Aufhören">${Z.pfeilZurueck()}</button><span class="tag-stand">Frage ${l.nr + 1} von ${l.fragen.length}</span><span class="tag-punkte">${tausender(l.antworten.reduce((s, x) => s + x.punkte, 0))} Pkt.</span></header>
  <section class="frage tag-tafel">
    <div class="frage-kopf"><span class="runde">Tagesaufgabe</span><span class="stufe">${({ stammtisch: 'Stammtisch', kenner: 'Kenner', nerd: 'Nerd' })[f.stufe]}</span></div>
    <p class="frage-text">${esc(f.text)}</p>${f.hinweis ? `<p class="frage-hinweis">${esc(f.hinweis)}</p>` : ''}
  </section>
  <section class="tag-mitte"><img class="tag-ball" src="${ball(0, 0, 1)}" alt=""><div class="tag-rueck" aria-live="polite"></div></section>
  <section class="dock tag-dock">
    <div class="lunte tag-lunte" aria-hidden="true"><div class="seil"></div><div class="asche"></div><span class="glut"></span></div>
    <div class="vorschlaege"></div>
    <form class="eingabe" data-tag-form autocomplete="off">
      <input data-tag-feld autocomplete="off" autocorrect="off" spellcheck="false" autocapitalize="words" enterkeyhint="send" aria-label="Deine Antwort" placeholder="Antwort tippen …">
      <button class="schuss" type="submit">Schuss!</button>
    </form>
  </section>`;
  const feld = wurzel.querySelector<HTMLInputElement>('[data-tag-feld]')!;
  wurzel.querySelector('[data-tag-form]')!.addEventListener('submit', (e) => { e.preventDefault(); tagSchuss(feld.value); });
  if (hatteFokus || l.nr === 0) feld.focus({ preventScroll: true });
  tagUhr();
}

function tagUhr() {
  const l = lauf;
  if (!l || l.fertig) return;
  const rest = 1 - (performance.now() - l.seit) / (SEKUNDEN_JE_FRAGE * 1000);
  const lunte = wurzel.querySelector<HTMLElement>('.tag-lunte');
  lunte?.style.setProperty('--rest', String(Math.max(0, rest)));
  const b = wurzel.querySelector<HTMLImageElement>('.tag-ball');
  const nerv = (rest > 0.6 ? 0 : rest > 0.35 ? 1 : rest > 0.15 ? 2 : 3) as 0 | 1 | 2 | 3;
  if (b && b.dataset.nerv !== String(nerv)) { b.src = ball(nerv, 0, Math.max(0.1, rest)); b.dataset.nerv = String(nerv); }
  if (rest <= 0) frageVorbei();
}

function rueck(html: string, art = '') {
  const r = wurzel.querySelector<HTMLElement>('.tag-rueck');
  if (r) { r.className = `tag-rueck ${art}`; r.innerHTML = html; }
}

function tagSchuss(text: string) {
  const l = lauf;
  if (!l || l.fertig || !l.idx) return;
  const f = l.fragen[l.nr];
  const p = pruefe(l.idx, text, new Set());
  if (p.art !== 'leer') l.letzte = text.slice(0, 80);
  const feld = wurzel.querySelector<HTMLInputElement>('[data-tag-feld]');
  const wackel = () => { const fo = wurzel.querySelector('.eingabe'); fo?.classList.remove('wackeln'); void (fo as HTMLElement)?.offsetWidth; fo?.classList.add('wackeln'); };
  if (p.art === 'richtig') return richtig(p.idx);
  if (p.art === 'leer') return;
  if (p.art === 'meinstdu') {
    l.vorschlag = f.antworten[p.idx].name;
    TON.doppelt(); wackel();
    rueck(`Meinst du <button type="button" class="vorschlag-knopf" data-tag-wahl="${p.idx}">${esc(l.vorschlag)}</button>?`, 'frage-zurueck');
    return;
  }
  if (p.art === 'mehrdeutig') {
    TON.doppelt();
    rueck(`Welcher? ${p.kandidaten.map((i) => `<button type="button" class="vorschlag-knopf" data-tag-wahl="${i}">${esc(f.antworten[i].name)}</button>`).join(' ')}`, 'frage-zurueck');
    return;
  }
  TON.doppelt(); wackel();
  rueck(p.art === 'unbekannt' ? 'Kenn ich nicht. Nochmal!' : 'Passt nicht. Nochmal!', 'fehler');
  if (feld) feld.select();
}

function richtig(i: number) {
  const l = lauf!;
  const a = l.fragen[l.nr].antworten[i];
  const pkt = punkteFuer(a.etwa_1_von);
  l.antworten.push({ frage: l.fragen[l.nr].text, name: a.name, etwa1von: a.etwa_1_von, punkte: pkt, id: l.fragen[l.nr].id, text: l.letzte, idx: i });
  clearInterval(l.timer);
  a.etwa_1_von >= 5 ? TON.steil() : TON.richtig();
  rueck(`<b>${esc(a.name)}</b><span>etwa 1 von ${a.etwa_1_von}</span><em>+${pkt}</em>`, 'treffer');
  const feld = wurzel.querySelector<HTMLInputElement>('[data-tag-feld]');
  if (feld) feld.value = '';
  wurzel.querySelector('.vorschlaege')!.innerHTML = '';
  l.nr++;
  setTimeout(() => { if (lauf === l) naechsteFrage(); }, 1700);
}

function frageVorbei() {
  const l = lauf!;
  clearInterval(l.timer);
  const f = l.fragen[l.nr];
  l.antworten.push({ frage: f.text, punkte: 0, id: f.id });
  TON.knall();
  const beispiele = [...f.antworten].sort((a, b) => b.etwa_1_von - a.etwa_1_von).slice(0, 3).map((a) => esc(a.name)).join(', ');
  rueck(`<b>Abgepfiffen.</b><span>Gegangen wären z. B. ${beispiele}.</span><button type="button" class="knopf klein" data-tag-weiter>Weiter</button>`, 'vorbei');
  l.nr++;
}

function tagFertig() {
  const l = lauf!;
  l.fertig = true; clearInterval(l.timer);
  const punkte = l.antworten.reduce((s, x) => s + x.punkte, 0);
  P.tage[l.datum] = { punkte, antworten: l.antworten };
  // alte Tage aufräumen (die letzten 60 reichen)
  const tage = Object.keys(P.tage).sort();
  for (const d of tage.slice(0, Math.max(0, tage.length - 60))) delete P.tage[d];
  const auf = punkteDazu(P, PASS_PUNKTE.tagesaufgabe);
  speichere();
  for (const a of auf) meldungen.push(aufstiegText(a));
  lauf = null;
  TON.ende();
  (document.activeElement as HTMLElement | null)?.blur();
  tagErgebnis(l.datum, P.tage[l.datum], true);
  if (meldungen.length) zeigeMeldung(meldungen.splice(0).join(' · '));
  void meldeTagErgebnis(l.datum);
}

/** Ergebnis an den Server (weltweite Liste, Truppe). Der Server rechnet nach; seine Punkte gelten für die Tabellen. */
let meldetGerade = '';
async function meldeTagErgebnis(datum: string) {
  const e = P.tage[datum];
  if (!mitServer || !e || e.gemeldet || meldetGerade === datum || e.antworten.some((a) => !a.id)) return;
  meldetGerade = datum;
  try {
    const r = await T.meldeTag(ich(), datum, e.antworten.map((a) => (a.name && a.text != null && a.idx != null ? { id: a.id!, text: a.text, idx: a.idx } : null)));
    e.gemeldet = true; e.welt = { platz: r.platz, von: r.von, prozent: r.prozent };
    speichere();
  } catch (err) {
    // 409: Tag vorbei oder alte Seite – nicht ewig neu versuchen
    if ((err as { status?: number }).status === 409) { e.gemeldet = true; speichere(); }
  } finally { meldetGerade = ''; }
  if (seite === 'tag' && !lauf && P.tage[datum]?.welt) tagErgebnis(datum, P.tage[datum]);
  else if (seite === 'tabelle') tabelle();
}

function tagErgebnis(datum: string, erg: TagErgebnis, frisch = false) {
  wurzel.className = 'menue-wurzel look-a menue s-tag';
  const verlauf = Object.entries(P.tage).filter(([d]) => d !== datum).sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, 4);
  wurzel.innerHTML = `
  ${kopf('Tagesaufgabe')}
  <section class="bogen ${frisch && !reduziert ? 'rein' : ''}">
    <div class="bogen-kopf"><span>Spielbericht</span><span>${new Date(datum + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'long' })}</span></div>
    <ol class="bogen-zeilen">${erg.antworten.map((a) => `
      <li><span class="b-frage">${esc(a.frage)}</span><span class="b-antwort ${a.name ? '' : 'nichts'}">${a.name ? esc(a.name) : 'abgepfiffen'}</span>
        <span class="b-wert">${a.etwa1von ? `etwa 1 von ${a.etwa1von}` : ''}</span><b class="b-punkte">${a.punkte}</b></li>`).join('')}
    </ol>
    <div class="bogen-summe"><span>Endstand</span><b>${tausender(erg.punkte)}</b></div>
  </section>
  ${erg.welt ? `<button type="button" class="welt-platz" data-geh="tabelle" data-tab="welt"><span>Weltweit heute</span><b>${tausender(erg.welt.platz)}. von ${tausender(erg.welt.von)}</b><span>besser als ${erg.welt.prozent} %</span></button>`
    : mitServer && !erg.gemeldet && erg.antworten.every((a) => a.id) ? '<p class="tag-hinweis">Wird für die Tabelle nachgerechnet …</p>' : ''}
  ${verlauf.length ? `<section class="gruppe verlauf"><h2>Deine letzten Tage</h2><ol>${verlauf.map(([d, e]) => `<li><span>${datumKurz(d)}</span><b>${tausender(e.punkte)}</b></li>`).join('')}</ol></section>`
    : `<p class="tag-hinweis">Morgen gibt’s fünf neue Fragen. Schick dein Ergebnis an die anderen, ohne Antworten zu verraten.</p>`}
  <div class="tag-knoepfe"><button type="button" class="knopf haupt" data-teilen-tag="${datum}">Ergebnis schicken</button></div>`;
}

async function teileTag(datum: string) {
  const e = P.tage[datum];
  if (!e) return;
  const text = teilText(datum, e.punkte, e.antworten.map((a) => a.etwa1von)) + (mitServer ? `\n${location.origin}` : '');
  const b = wurzel.querySelector<HTMLButtonElement>('[data-teilen-tag]')!;
  try {
    if (navigator.share) { await navigator.share({ text }); return; }
    await navigator.clipboard.writeText(text);
    b.textContent = 'Kopiert';
  } catch (err) {
    if ((err as Error).name === 'AbortError') return;
    b.textContent = 'Kopieren ging nicht';
  }
  setTimeout(() => { b.textContent = 'Ergebnis schicken'; }, 2400);
}

// ---------- Tabelle: Truppe, Weltweit, Pokale ----------

type TabReiter = 'truppe' | 'welt' | 'vitrine';
let tabReiter: TabReiter = 'truppe';
let weltArt: 'heute' | 'ewig' = 'heute';
let tabLauf = 0;
let raus = false;

/** Was der Server über mich wissen darf: Spitzname, Figur, Schal-Farben, Truppe. */
function ich(): T.Ich {
  const t = teamNach(P.verein) ?? teamNach(P.land);
  return { name: P.name, aussehen: spielAussehen(P), schal: t ? [t.f1, t.f2] : null, truppe: P.truppe };
}

const kopfKlein = (a: Aussehen | null) => a ? `<span class="t-kopf kopf-ausschnitt"><img src="${fig(a)}" alt=""></span>` : '<span class="t-kopf"></span>';
const mini = (k: string) => `<i>${k === 'p' ? Z.pokal() : k === 's' ? Z.schale() : Z.wimpel('1', '#2c4f9e')}</i>`;
const datumLang = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' });
const kasten = (inhalt: string) => `<section class="kasten"><div class="aushang-blatt">${inhalt}</div><span class="glas"></span></section>`;

function tabelle() {
  raus = false;
  const nr = ++tabLauf;
  const reiter = `<div class="t-reiter" role="tablist">${([['truppe', 'Unsere Truppe'], ['welt', 'Weltweit'], ['vitrine', 'Pokale']] as const)
    .map(([k, n]) => `<button type="button" role="tab" aria-selected="${tabReiter === k}" class="${tabReiter === k ? 'an' : ''}" data-tab="${k}">${n}</button>`).join('')}</div>`;
  const rechts = tabReiter === 'truppe' && P.truppe && mitServer ? '<button type="button" class="knopf klein" data-einladen>Einladen</button>' : undefined;
  wurzel.className = `menue-wurzel look-a menue s-tabelle${tabReiter === 'welt' ? ' s-welt' : tabReiter === 'vitrine' ? ' s-vitrine' : ''}`;
  const rahmen = (inhalt: string) => `${kopf('Tabelle', rechts)}${reiter}<div class="rollen t-rollen">${inhalt}</div>${nav('tabelle')}`;
  if (!mitServer) {
    wurzel.innerHTML = rahmen(`<section class="aushang gross"><h2>Nur online</h2><p>Tabelle und Pokale gibt es über die Adresse des Spiels, nicht in dieser Datei.</p></section>`);
    return;
  }
  if (tabReiter === 'truppe' && !P.truppe) { wurzel.innerHTML = rahmen(ohneTruppe()); return; }
  wurzel.innerHTML = rahmen(`${tabReiter === 'welt' ? umschalter() : ''}${kasten('<p class="t-laedt">Wird geholt …</p>')}`);
  const fertig = (html: string) => { if (nr === tabLauf && seite === 'tabelle') { wurzel.innerHTML = rahmen(html); } };
  const fehler = (err: unknown) => {
    const e = err as Error & { status?: number };
    // Truppe gibt es nicht mehr (nach einem Jahr ohne Spiel gelöscht oder alle ausgetreten)
    if (tabReiter === 'truppe' && e.status === 404) { P.truppe = null; speichere(); fertig(ohneTruppe('Eure Truppe gibt es nicht mehr. Gründet eine neue.')); return; }
    fertig(`${tabReiter === 'welt' ? umschalter() : ''}${kasten(`<p class="t-laedt">${esc(e.message)}</p><button type="button" class="knopf klein" data-nochmal-laden>Nochmal</button>`)}`);
  };
  // Heutiges Ergebnis noch nicht beim Server? Erst melden, dann die Liste holen.
  const vorher = P.tage[heute()] && !P.tage[heute()].gemeldet ? meldeTagErgebnis(heute()) : Promise.resolve();
  vorher.then(() => {
    if (tabReiter === 'truppe') return T.truppeStand(ich()).then((st) => fertig(truppeHTML(st)));
    if (tabReiter === 'welt') return T.weltListe(ich(), weltArt).then((l) => fertig(umschalter() + weltHTML(l)));
    return T.vitrine(ich()).then((v) => fertig(vitrineHTML(v)));
  }).catch(fehler);
}

function ohneTruppe(meldung = '') {
  return `<section class="aushang gross truppe-leer">
    <span class="tesa l"></span><span class="tesa r"></span>
    <h2>Eure Truppe</h2>
    ${meldung ? `<p class="menue-fehler">${esc(meldung)}</p>` : ''}
    <p>Eine feste Gruppe mit ewiger Tabelle: Jeder spielt die Tagesaufgabe, wann er will. Wer die Woche oder den Monat gewinnt, holt einen Pokal.</p>
    <button type="button" class="knopf haupt" data-truppe-neu>Truppe gründen</button>
    <form class="code-zeile" data-truppe-form><input data-truppen-code maxlength="5" autocomplete="off" autocorrect="off" spellcheck="false" autocapitalize="characters" enterkeyhint="go" placeholder="Code" aria-label="Truppen-Code"><button type="button" class="knopf neben" data-truppe-rein>Beitreten</button></form>
    <p class="t-fehler menue-fehler" role="alert"></p>
  </section>`;
}

function truppeHTML(st: T.TruppenStand) {
  const zeilen = st.mitglieder.map((m, i) => `<tr class="${m.ich ? 'ich' : ''}"><td class="pl">${i + 1}.</td><td>${kopfKlein(m.aussehen)}</td>
    <td class="l"><b>${esc(m.name)}</b><span class="t-pokale">${m.pokale.map(mini).join('')}</span></td><td>${m.tage}</td><td class="pkt">${tausender(m.punkte)}</td></tr>`).join('');
  const fuss = st.woche ? `<span>Diese Woche führt <b>${esc(st.woche.name)}</b> mit ${tausender(st.woche.punkte)}.</span><span class="ab-stempel">${Z.stempel('KW ' + st.woche.kw, -9)}</span>`
    : '<span>Diese Woche hat noch keiner gespielt.</span>';
  const neu = st.neu ? `<section class="neuigkeit"><span class="nz-bild">${st.neu.art === 'woche' ? Z.pokal() : st.neu.art === 'monat' ? Z.schale() : Z.wimpel('1:' + (st.neu.selten ?? ''), '#2c4f9e')}</span><p>${
    st.neu.art === 'woche' ? `<b>${esc(st.neu.name)}</b> holt den Wochenpokal (${st.neu.zeit}) mit ${tausender(st.neu.punkte)} Punkten.`
    : st.neu.art === 'monat' ? `<b>${esc(st.neu.name)}</b> holt die Monatsschale (${st.neu.zeit}) mit ${tausender(st.neu.punkte)} Punkten.`
    : `<b>${esc(st.neu.name)}</b> holt den Seltenheits-Wimpel (${st.neu.zeit}): ${esc(st.neu.antwort ?? '')}, etwa 1 von ${st.neu.selten}.`}</p></section>`
    : st.mitglieder.length < 2 ? `<section class="neuigkeit"><span class="nz-bild">${Z.pokal(true)}</span><p>Noch allein hier. Tipp oben auf <b>Einladen</b> und schick den Link an die anderen.</p></section>`
    : `<section class="neuigkeit"><span class="nz-bild">${Z.pokal(true)}</span><p>Der erste <b>Wochenpokal</b> wird nach dem Sonntag vergeben.</p></section>`;
  return `${kasten(`<div class="ab-kopf"><b>Die Truppe</b><span>Ewige Tabelle · Tagesaufgabe</span></div>
    <table class="ewig"><thead><tr><th>Pl.</th><th></th><th class="l">Name</th><th>Tage</th><th>Punkte</th></tr></thead><tbody>${zeilen}</tbody></table>
    <div class="ab-fuss">${fuss}</div>`)}
  ${neu}
  <p class="t-code">Code <b>${esc(st.code)}</b> · <button type="button" class="leise-link" data-truppe-raus>Truppe verlassen</button></p>`;
}

const umschalter = () => `<div class="w-umschalter" role="tablist"><button type="button" role="tab" aria-selected="${weltArt === 'heute'}" class="${weltArt === 'heute' ? 'an' : ''}" data-welt-art="heute">Heute</button><button type="button" role="tab" aria-selected="${weltArt === 'ewig'}" class="${weltArt === 'ewig' ? 'an' : ''}" data-welt-art="ewig">Ewig</button></div>`;

function weltHTML(l: T.WeltListe) {
  const zeige = 10;
  const zeile = (z: { name: string; schal: [string, string] | null; punkte: number; ich?: boolean }, platz: number) =>
    `<li class="${z.ich ? 'ich' : ''}"><span class="pl">${tausender(platz)}.</span><span class="w-schal">${z.schal ? Z.schal(z.schal[0], z.schal[1]) : ''}</span><b>${esc(z.name)}</b><span class="pkt">${tausender(z.punkte)}</span></li>`;
  // Platz bei Gleichstand: gleiche Punkte, gleicher Platz
  let platz = 0, vorher = -1;
  const oben = l.oben.slice(0, zeige).map((z, i) => { if (z.punkte !== vorher) { platz = i + 1; vorher = z.punkte; } return zeile(z, platz); }).join('');
  const ichDrin = l.oben.slice(0, zeige).some((z) => z.ich);
  const kopfZeile = l.art === 'heute' ? `${datumLang(l.datum)} · ${tausender(l.anzahl)} ${l.anzahl === 1 ? 'Spieler' : 'Spieler'}` : `Alle Tage · ${tausender(l.anzahl)} Spieler`;
  const fuss = l.ich ? `<span>Du bist besser als <b>${l.prozent} %</b> ${l.art === 'heute' ? 'heute' : 'aller Spieler'}.</span>`
    : `<span>${l.art === 'heute' ? 'Spiel die Tagesaufgabe, dann stehst du hier auch.' : 'Nach deiner ersten Tagesaufgabe stehst du hier auch.'}</span>${l.art === 'heute' && !P.tage[heute()] ? '<button type="button" class="knopf klein" data-tag-los>Anstoß</button>' : ''}`;
  return `${kasten(`<div class="ab-kopf"><b>Tagesaufgabe weltweit</b><span>${kopfZeile}</span></div>
    ${l.oben.length ? `<ol class="welt-liste">${oben}${l.ich && !ichDrin ? `<li class="luecke">…</li>${zeile(l.ich, l.ich.platz)}` : ''}</ol>` : '<p class="t-laedt">Heute hat noch keiner gespielt. Sei der Erste.</p>'}
    <div class="ab-fuss">${fuss}</div>`)}
  <p class="w-hinweis">Nur Spitznamen, keine Konten. Die Punkte rechnet der Server nach.</p>`;
}

function vitrineHTML(v: { welt: { serie: number; besteSerie: number; besterPlatz: number }; truppe: T.MeineTruppe | null }) {
  const fach = (bild: string, titel: string, wer: string, leer: boolean, anzahl = 0) => `<div class="pokal-fach ${leer ? 'leer' : ''}">
    <span class="pf-bild">${bild}${anzahl > 1 ? `<b class="pf-anzahl">×${anzahl}</b>` : ''}</span><span class="pf-schild"><b>${titel}</b><span>${wer}</span></span></div>`;
  const t = v.truppe, w = v.welt;
  const monat = monatName(heute());
  const monatText = !t ? 'erst mit Truppe' : t.monat ? 'bester Monat der Truppe' : t.monatLaeuft ? `${monat} läuft` : 'bester Monat der Truppe';
  const serie = (n: number) => w.besteSerie >= n ? `${n} Tage am Stück` : `noch ${n - w.serie} ${n - w.serie === 1 ? 'Tag' : 'Tage'}`;
  let neu = '';
  if (t?.monatLaeuft) {
    const ende = new Date(+heute().slice(0, 4), +heute().slice(5, 7), 0).getDate();
    neu = `<section class="neuigkeit"><span class="nz-bild">${Z.schale()}</span><p>Am ${ende}. ${monat} wird die <b>Monatsschale</b> vergeben. ${
      t.monatLaeuft.ichVorn ? 'Du liegst vorn.' : `Du liegst ${tausender(t.monatLaeuft.rueckstand)} hinter ${esc(t.monatLaeuft.fuehrer)}.`}</p></section>`;
  } else if (!t) neu = `<section class="neuigkeit"><span class="nz-bild">${Z.pokal(true)}</span><p>Wochenpokal und Monatsschale gibt es in einer <b>Truppe</b>. Gründe eine unter „Unsere Truppe“.</p></section>`;
  return `<section class="vitrine">
    <div class="regal">
      ${fach(Z.pokal(!t?.woche), 'Wochenpokal', t ? 'beste Woche der Truppe' : 'erst mit Truppe', !t?.woche, t?.woche)}
      ${fach(Z.schale(!t?.monat), 'Monatsschale', monatText, !t?.monat, t?.monat)}
      ${fach(Z.wimpel(t?.selten ? '1:' + t.selten.selten : '?', '#2c4f9e', !t?.selten), 'Seltenheits-Wimpel', t?.selten ? `${esc(t.selten.name)}, ${t.selten.zeit.slice(0, 3)}.` : 'seltenste Antwort im Monat', !t?.selten)}
    </div>
    <div class="regal">
      ${fach(Z.medaille('7', w.besteSerie < 7), 'Serie 7', serie(7), w.besteSerie < 7)}
      ${fach(Z.medaille('30', w.besteSerie < 30), 'Serie 30', serie(30), w.besteSerie < 30)}
      ${fach(Z.wimpel('Top 100', '#c62f2b', !(w.besterPlatz && w.besterPlatz <= 100)), 'Welt-Wimpel', w.besterPlatz && w.besterPlatz <= 100 ? `bester Platz: ${w.besterPlatz}.` : 'einmal Top 100 weltweit', !(w.besterPlatz && w.besterPlatz <= 100))}
    </div>
    <span class="glas"></span>
  </section>
  ${neu}`;
}

function truppeAktion(knopf: HTMLElement | null, tu: () => Promise<unknown>) {
  if (!P.name) return namensBlatt(() => truppeAktion(knopf, tu));
  if (knopf) (knopf as HTMLButtonElement).disabled = true;
  tu().then(() => { tabReiter = 'truppe'; if (seite !== 'tabelle') zeige('tabelle'); else tabelle(); })
    .catch((e: Error) => {
      if (knopf) (knopf as HTMLButtonElement).disabled = false;
      const f = wurzel.querySelector('.t-fehler'); if (f) f.textContent = e.message; else zeigeMeldung(e.message);
    });
}

function truppeBeitreten() {
  const f = wurzel.querySelector<HTMLInputElement>('[data-truppen-code]');
  const c = f?.value.trim().toUpperCase() ?? '';
  if (!istTruppenCode(c)) { const e = wurzel.querySelector('.t-fehler'); if (e) e.textContent = 'Der Truppen-Code hat fünf Buchstaben.'; f?.focus(); return; }
  truppeAktion(wurzel.querySelector('[data-truppe-rein]'), () => T.truppeRein(ich(), c).then(() => { P.truppe = c; speichere(); }));
}

function truppeVerlassen(b: HTMLElement) {
  if (!raus) { raus = true; b.textContent = 'Wirklich? Nochmal tippen'; return; }
  T.truppeRaus(ich()).then(() => { P.truppe = null; speichere(); tabelle(); }).catch((e: Error) => zeigeMeldung(e.message));
}

async function ladeEin(b: HTMLElement) {
  if (!P.truppe) return;
  const link = `${location.origin}/t/${P.truppe}`;
  const text = `Komm in unsere Zündball-Truppe (Code ${P.truppe}): ewige Tabelle für die Tagesaufgabe.`;
  try {
    if (navigator.share) { await navigator.share({ text, url: link }); return; }
    await navigator.clipboard.writeText(`${text}\n${link}`);
    b.textContent = 'Link kopiert';
  } catch (err) {
    if ((err as Error).name === 'AbortError') return;
    b.textContent = P.truppe;
  }
  setTimeout(() => { b.textContent = 'Einladen'; }, 2400);
}

/** Aufgerufen über einen Einladungslink /t/CODE. */
export function truppenEinladung(code: string) {
  tabReiter = 'truppe';
  zeige('tabelle', false);
  if (P.truppe === code) return;
  if (!P.name) return namensBlatt(() => { tabelle(); zeigeEinladung(code); });
  zeigeEinladung(code);
}

function zeigeEinladung(code: string) {
  const o = document.createElement('div');
  o.className = 'blatt-overlay';
  o.innerHTML = `<div class="name-blatt einladung-blatt" role="dialog" aria-label="Einladung">
    <h2>Truppe ${esc(code)}</h2>
    <p>${P.truppe ? `Du bist schon in Truppe ${esc(P.truppe)}. Wechseln? Deine Punkte dort bleiben dort.` : 'Du bist eingeladen. Rein in die ewige Tabelle?'}</p>
    <button type="button" class="knopf haupt" data-einladung-ja="${esc(code)}">${P.truppe ? 'Wechseln' : 'Beitreten'}</button>
    <button type="button" class="leise-link" data-einladung-nein>Nicht jetzt</button></div>`;
  wurzel.appendChild(o);
}

// ---------- Eigene Fragen ----------

/** null = Liste, -1 = neue Frage, sonst Nummer der Frage, die gerade geändert wird */
let eigeneOffen: number | null = null;
let loeschenGefragt = false;

function eigene() {
  const liste = ladeEigene();
  if (eigeneOffen !== null) return eigeneForm(liste);
  wurzel.innerHTML = `
  ${kopf('Eigene Fragen')}
  <section class="bogen eigene-bogen">
    <div class="bogen-kopf"><span>Fragenzettel</span><span>${liste.length ? `${liste.length} ${liste.length === 1 ? 'Frage' : 'Fragen'}` : 'leer'}</span></div>
    ${liste.length
      ? `<ol class="eigene-liste">${liste.map((f, i) => `<li><button type="button" data-eigene-auf="${i}"><b>${esc(f.text)}</b><span>${f.antworten.length} Antworten · ändern</span></button></li>`).join('')}</ol>`
      : `<p class="eigene-leer">Fragen für eure Runde, gern auch ohne Fußball. Zum Beispiel „Lehrer an unserer Schule“ oder „Wer war schon mal mit auf Tour?“.</p>`}
  </section>
  <section class="eigene-knoepfe">
    ${liste.length < EIGENE_MAX.fragen ? `<button type="button" class="knopf ${liste.length ? 'neben' : 'haupt'}" data-eigene-neu>Neue Frage</button>` : ''}
    ${liste.length ? '<button type="button" class="knopf haupt" data-eigene-ueben>Damit gegen Bots üben</button>' : ''}
    <p class="eigene-hinweis">Spielt ihr zusammen, schaltet der Chef sie in der Kabine dazu.</p>
  </section>`;
}

function eigeneForm(liste: EigeneFrage[]) {
  const alt = eigeneOffen !== null && eigeneOffen >= 0 ? liste[eigeneOffen] : undefined;
  loeschenGefragt = false;
  wurzel.innerHTML = `
  ${kopf(alt ? 'Frage ändern' : 'Neue Frage')}
  <form class="bogen eigene-form" data-eigene-form>
    <label class="e-label" for="e-text">Frage</label>
    <input id="e-text" data-e-text maxlength="${EIGENE_MAX.text}" autocomplete="off" enterkeyhint="next" placeholder="z. B. Lehrer an unserer Schule" value="${esc(alt?.text ?? '')}">
    <label class="e-label" for="e-antw">Antworten <span>eine pro Zeile, andere Schreibweisen mit /</span></label>
    <textarea id="e-antw" data-e-antw autocomplete="off" autocapitalize="words" spellcheck="false" placeholder="Herr Schmitt&#10;Frau Özdemir / Özdemir&#10;Herr Wagner">${esc(alt ? alt.antworten.map((a) => a.join(' / ')).join('\n') : '')}</textarea>
    <div class="e-fuss">
      <p class="e-stand" data-e-stand aria-live="polite"></p>
      ${alt ? '<button type="button" class="knopf klein e-loeschen" data-eigene-loeschen>Löschen</button>' : ''}
      <button type="submit" class="knopf haupt e-speichern">Speichern</button>
    </div>
  </form>`;
  wurzel.querySelector('[data-eigene-form]')!.addEventListener('submit', (e) => { e.preventDefault(); eigeneSpeichern(); });
  eigeneStand();
  if (!alt) wurzel.querySelector<HTMLInputElement>('[data-e-text]')!.focus({ preventScroll: true });
}

function eigeneEntwurf() {
  const text = wurzel.querySelector<HTMLInputElement>('[data-e-text]')?.value ?? '';
  const antworten = zerlegeAntworten(wurzel.querySelector<HTMLTextAreaElement>('[data-e-antw]')?.value ?? '');
  return { text, antworten };
}

function eigeneStand(fehler = false) {
  const st = wurzel.querySelector<HTMLElement>('[data-e-stand]');
  if (!st) return;
  const { text, antworten } = eigeneEntwurf();
  const n = antworten.length;
  const zuKurz = text.trim().length < 5;
  st.classList.toggle('fehler', fehler);
  st.textContent = n < 3 ? `${n} ${n === 1 ? 'Antwort' : 'Antworten'}, mindestens 3`
    : zuKurz && fehler ? 'Die Frage braucht noch ein paar Wörter.'
    : `${Math.min(n, EIGENE_MAX.antworten)} Antworten${n > EIGENE_MAX.antworten ? ` (mehr als ${EIGENE_MAX.antworten} gehen nicht)` : ''}`;
}

function eigeneSpeichern() {
  const f = pruefeEigene(eigeneEntwurf());
  if (!f) { eigeneStand(true); return; }
  const liste = ladeEigene();
  if (eigeneOffen !== null && eigeneOffen >= 0 && eigeneOffen < liste.length) liste[eigeneOffen] = f; else liste.push(f);
  speichereEigene(liste);
  eigeneOffen = null;
  (document.activeElement as HTMLElement | null)?.blur();
  eigene();
  zeigeMeldung('Gespeichert');
}

function eigeneLoeschen(b: HTMLElement) {
  if (!loeschenGefragt) { loeschenGefragt = true; b.textContent = 'Wirklich?'; return; }
  const liste = ladeEigene();
  if (eigeneOffen !== null && eigeneOffen >= 0) liste.splice(eigeneOffen, 1);
  speichereEigene(liste);
  eigeneOffen = null;
  eigene();
  zeigeMeldung('Gelöscht');
}

// ---------- Eingaben ----------

function klick(e: Event) {
  const z = e.target as HTMLElement;
  const el = z.closest<HTMLElement>('button, [data-karte]');
  if (!el || !wurzel.contains(el)) return;
  const d = el.dataset;
  if (d.geh) { entsperren(); beendeTag(); offenesTuetchen = null; if (d.tab) tabReiter = d.tab as TabReiter; if (d.geh === 'start') { if (history.state?.menue) history.back(); else zeige('start', false); } else zeige(d.geh as Seite); return; }
  if ('zurueck' in d) { beendeTag(); offenesTuetchen = null; if (seite === 'eigene' && eigeneOffen !== null) { eigeneOffen = null; eigene(); return; } zurueck(); return; }
  if (d.eigeneAuf) { eigeneOffen = Number(d.eigeneAuf); eigene(); return; }
  if ('eigeneNeu' in d) { eigeneOffen = -1; eigene(); return; }
  if ('eigeneLoeschen' in d) { eigeneLoeschen(el); return; }
  if ('eigeneUeben' in d) { if (!P.name) return namensBlatt(); entsperren(); A.ueben(ladeEigene()); return; }
  if ('ton' in d) { entsperren(); setzeTon(!tonAn()); el.outerHTML = tonKnopf(); return; }
  if ('name' in d) { namensBlatt(); return; }
  if ('freunde' in d) { if (!P.name) return namensBlatt(); A.freunde(); return; }
  if ('rein' in d) { codeRein(); return; }
  if ('ueben' in d) { if (!P.name) return namensBlatt(); A.ueben(); return; }
  if ('tagLos' in d) { if (!P.name) return namensBlatt(); starteTag(); return; }
  if ('tagWeiter' in d) { naechsteFrage(); wurzel.querySelector<HTMLInputElement>('[data-tag-feld]')?.focus({ preventScroll: true }); return; }
  if ('tagWahl' in d) { richtig(Number(d.tagWahl)); wurzel.querySelector<HTMLInputElement>('[data-tag-feld]')?.focus({ preventScroll: true }); return; }
  if ('tagVorschlag' in d) { if (el.dataset.schon) { delete el.dataset.schon; return; } waehleTagVorschlag(d.tagVorschlag!); return; }
  if ('teilenTag' in d) { teileTag(d.teilenTag!); return; }
  if (d.reiter) { spindReiter = d.reiter; spind(); return; }
  if (d.zu) { zeigeMeldung(passStufeFuer(d.zu) ? `Gibt’s ab Stufe ${passStufeFuer(d.zu)} im Spielerpass.` : 'Gibt’s nur in Tütchen.'); return; }
  if (d.setze) { setze(d.setze as keyof Aussehen, d.wert!); return; }
  if (d.nummer) { const n = (P.aussehen.nummer + Number(d.nummer) + 100) % 100; setze('nummer', String(n || (Number(d.nummer) > 0 ? 1 : 99))); return; }
  if ('wuerfeln' in d) { wuerfle(); return; }
  if (d.teamWahl) { teamBlatt(d.teamWahl as 'verein' | 'land'); return; }
  if (d.oeffne) { oeffne(d.oeffne === 'legende'); return; }
  if ('einkleben' in d) { offenesTuetchen = null; album(); return; }
  if (d.karte) { karteGross(Number(d.karte)); return; }
  if (d.tab) { tabReiter = d.tab as TabReiter; tabelle(); return; }
  if (d.weltArt) { weltArt = d.weltArt as 'heute' | 'ewig'; tabelle(); return; }
  if ('truppeNeu' in d) { truppeAktion(el, () => T.truppeGruenden(ich()).then((r) => { P.truppe = r.code; speichere(); })); return; }
  if ('truppeRein' in d) { truppeBeitreten(); return; }
  if ('einladen' in d) { ladeEin(el); return; }
  if ('truppeRaus' in d) { truppeVerlassen(el); return; }
  if ('einladungJa' in d) { const c = d.einladungJa!; wurzel.querySelector('.blatt-overlay')?.remove(); truppeAktion(null, () => T.truppeRein(ich(), c).then(() => { P.truppe = c; speichere(); })); return; }
  if ('einladungNein' in d) { wurzel.querySelector('.blatt-overlay')?.remove(); return; }
  if ('nochmalLaden' in d) { tabelle(); return; }
}

function eingabe(e: Event) {
  const t = e.target as HTMLInputElement;
  if (t.matches('[data-truppen-code]')) { t.value = t.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5); return; }
  if (t.matches('[data-code]')) { t.value = t.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); return; }
  if (t.matches('[data-vereinstrikot]')) { P.vereinsTrikot = t.checked; schreib('zb-vt-gefragt', '1'); speichere(); spind(); return; }
  if (t.matches('[data-e-text], [data-e-antw]')) { if (loeschenGefragt) { loeschenGefragt = false; const b = wurzel.querySelector('[data-eigene-loeschen]'); if (b) b.textContent = 'Löschen'; } eigeneStand(); return; }
  if (t.matches('[data-name-direkt]')) { P.name = t.value.trim().slice(0, 14); speichere(); return; }
  if (t.matches('[data-tag-feld]') && lauf) {
    const box = wurzel.querySelector('.vorschlaege')!;
    const v = vorschlaege(vix(lauf.fragen[lauf.nr].art), t.value);
    // Nur neu zeichnen, wenn sich etwas ändert (ein ausgetauschter Knopf verschluckt den laufenden Tipp)
    const da = [...box.querySelectorAll<HTMLElement>('button')];
    if (da.length === v.length && da.every((b, i) => b.dataset.tagVorschlag === v[i])) return;
    box.innerHTML = v.map((n) => `<button type="button" data-tag-vorschlag="${esc(n)}">${esc(n)}</button>`).join('');
    // Schon beim Berühren auswählen (iPad: Tipps gingen sonst manchmal verloren); preventDefault hält die Tastatur offen
    box.querySelectorAll<HTMLElement>('button').forEach((b) => b.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      if (!ev.isPrimary || ev.button > 0) return;
      b.dataset.schon = '1';
      waehleTagVorschlag(b.dataset.tagVorschlag!);
    }));
  }
}

function waehleTagVorschlag(n: string) {
  const f = wurzel.querySelector<HTMLInputElement>('[data-tag-feld]');
  if (f) { f.value = n; tagSchuss(f.value); f.focus({ preventScroll: true }); }
}

function codeRein() {
  const f = wurzel.querySelector<HTMLInputElement>('[data-code]');
  const c = f?.value.trim().toUpperCase() ?? '';
  if (!/^[A-HJ-NP-Z]{4}$/.test(c)) { fehlerAmStart('Der Code hat vier Buchstaben, z. B. KMBX.'); f?.focus(); return; }
  if (!P.name) return namensBlatt();
  A.code(c);
}

// Für Tests
export const _intern = { get lauf() { return lauf; }, FRAGEN_JE_TAG };
if (import.meta.env.DEV) {
  // Nur im Testbetrieb: heutige Fragen mit je einer seltenen Antwort
  (window as unknown as { zbTagAntworten: () => string[] }).zbTagAntworten = () => tagesFragen(heute(), FRAGEN).map((f) => f.antworten[f.antworten.length - 1].name);
}
