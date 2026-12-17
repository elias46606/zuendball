// Etappe 4: Entwürfe fürs Hauptmenü. ?s=start|spind|team|tag|pass|tuete
import '@fontsource/atkinson-hyperlegible-next/500.css';
import '@fontsource/atkinson-hyperlegible-next/700.css';
import '@fontsource/atkinson-hyperlegible-next/800.css';
import '@fontsource/alfa-slab-one';
import './styles/basis.css';
import './styles/menue.css';
import platzBild from './assets/platz-a.jpg';
import kabineBild from './assets/kabine.jpg';
import { figurSVG, type Aussehen, type Pose } from './art/figure';
import { ballSVG } from './art/ball';
import { FIGUREN, A } from './spiel/kader';
import * as Z from './menue/zeichnungen';

const q = new URLSearchParams(location.search);
const s = q.get('s') || 'start';
const app = document.getElementById('app')!;

const ICH: Aussehen = { ...FIGUREN[0] };
const url = (svg: string) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
const fig = (a: Aussehen, pose: Pose = 'stehen', blick = 0) => url(figurSVG(a, { pose, ansicht: 'vorne', stil: 'kreis', blick }));
const ball = (nerv: 0 | 1 | 2 | 3, blick = 0, lunte = 1) => url(ballSVG({ nerv, blick, stil: 'kreis', lunte }));

const VEREIN = { name: 'SC Freiburg', f1: '#c8102e', f2: '#1d1d1f' };
const LAND = { name: 'Deutschland', f1: '#1d1d1f', f2: '#f4f4f0' };

const nav = (aktiv: 'spind' | 'spielen' | 'album') => `
<nav class="leiste">
  <button class="${aktiv === 'spind' ? 'an' : ''}"><span class="zeichen">${Z.buegel()}</span>Spind</button>
  <button class="${aktiv === 'spielen' ? 'an' : ''}"><span class="zeichen ball"><img src="${ball(0, 0, 0.6)}" alt=""></span>Spielen</button>
  <button class="${aktiv === 'album' ? 'an' : ''}"><span class="zeichen">${Z.album()}</span>Album<b class="zahl">2</b></button>
</nav>`;

const passChip = () => `
<button class="pass-chip" aria-label="Spielerpass, Stufe 7">
  <span class="stufe-nr">7</span>
  <span class="pass-text"><b>Spielerpass</b><span class="balken"><i style="width:64%"></i></span></span>
</button>`;

function start() {
  app.style.setProperty('--bild', `url(${platzBild})`);
  app.className = 'look-a menue s-start';
  app.innerHTML = `
  <header class="kopf">${passChip()}<button class="rund" aria-label="Ton an">${Z.lautsprecher()}</button></header>
  <h1 class="titel">Zündball</h1>
  <section class="held">
    <img class="ich" src="${fig(ICH, 'jubeln', -0.3)}" alt="Deine Figur">
    <img class="ball-held" src="${ball(1, -1, 0.85)}" alt="">
    <div class="schild"><b>Elias</b><span class="schal">${Z.schal(VEREIN.f1, VEREIN.f2)}</span><span>${VEREIN.name}</span></div>
  </section>
  <section class="aushang">
    <span class="tesa l"></span><span class="tesa r"></span>
    <div class="aushang-kopf"><h2>Tagesaufgabe</h2><span class="datum">Do, 17. Dez.</span></div>
    <p>Fünf Fragen, je eine Antwort. Je seltener deine Antwort, desto mehr Punkte.</p>
    <div class="aushang-fuss"><span>Jule hat schon <b>2.480</b>.</span><button class="knopf klein">Anstoß</button></div>
  </section>
  <section class="spielen">
    <button class="knopf haupt">Mit Freunden spielen</button>
    <form class="code-zeile" onsubmit="return false"><input placeholder="Code" maxlength="4" aria-label="Raumcode"><button class="knopf neben">Rein</button></form>
    <button class="leise-link">Allein gegen Bots üben</button>
  </section>
  ${nav('spielen')}`;
}

const KATEGORIEN = ['Frisur', 'Bart', 'Brille', 'Trikot', 'Nummer', 'Schuhe', 'Fanschal'];

function spindRahmen(aktiv: string, inhalt: string, a: Aussehen) {
  app.className = 'look-a menue s-spind';
  app.style.setProperty('--bild', `url(${kabineBild})`);
  app.innerHTML = `
  <header class="kopf"><button class="rund zurueck" aria-label="Zurück">${Z.pfeilZurueck()}</button><h1 class="seiten-titel">Spind</h1><button class="knopf klein wuerfel">Würfeln</button></header>
  <section class="spind-figur"><img src="${fig(a, 'stehen', 0.2)}" alt="Deine Figur"><span class="nummer-schild">${a.nummer}</span></section>
  <section class="blatt">
    <div class="reiter">${KATEGORIEN.map((k) => `<button class="${k === aktiv ? 'an' : ''}">${k}</button>`).join('')}</div>
    ${inhalt}
  </section>
  ${nav('spind')}`;
}

function spind() {
  const haare: Array<[Aussehen['haar'], string, string?]> = [
    ['kurz', 'Kurz'], ['locken', 'Locken'], ['vokuhila', 'Vokuhila'], ['scheitel', 'Scheitel'],
    ['zopf', 'Zopf'], ['iro', 'Iro'], ['glatze', 'Glatze'], ['kurz', 'Matte', 'zu'],
  ];
  const kacheln = haare.map(([h, name, zu], i) => `
    <button class="kachel ${i === 1 ? 'an' : ''} ${zu ? 'zu' : ''}">
      <span class="kopf-ausschnitt"><img src="${fig({ ...ICH, haar: h, haarFarbe: zu ? 3 : ICH.haarFarbe })}" alt=""></span>
      <span class="k-name">${name}</span>
      ${zu ? `<span class="schloss">${Z.schloss()}</span><span class="woher">Stufe 12</span>` : ''}
      ${i === 5 ? '<span class="neu-zettel">neu</span>' : ''}
    </button>`).join('');
  spindRahmen('Frisur', `<div class="kacheln">${kacheln}</div>
    <div class="farben"><span class="f-titel">Haarfarbe</span>${['#2a1d17', '#4b2f1d', '#7b4a25', '#e2b55c', '#b9542b', '#bdb7ae'].map((c, i) => `<button style="--c:${c}" class="${i === 2 ? 'an' : ''}" aria-label="Farbe ${i + 1}"></button>`).join('')}</div>`,
  { ...ICH, haar: 'locken', haarFarbe: 2 });
}

function team() {
  const a = { ...ICH, haar: 'locken' as const, haarFarbe: 2 };
  const zeile = (wer: string, t: typeof VEREIN, hinweis: string) => `
    <div class="team-zeile">
      <span class="t-wer">${wer}</span>
      <button class="team-wahl"><span class="schal gross">${Z.schal(t.f1, t.f2)}</span><b>${t.name}</b><span class="aendern">ändern</span></button>
      <span class="t-hinweis">${hinweis}</span>
    </div>`;
  spindRahmen('Fanschal', `
    ${zeile('Lieblingsverein', VEREIN, 'Steht auf deinem Schild und im Spielerpass.')}
    ${zeile('Nationalteam', LAND, 'Bei WM- und EM-Fragen jubelt deine Figur mit.')}
    <label class="trikot-schalter"><input type="checkbox" checked><span class="haken"></span>Trikot in Vereinsfarben</label>
    <p class="klein-hinweis">Nur Name und Farben, keine Wappen.</p>`, { ...a, trikot: VEREIN.f1, trikot2: VEREIN.f2, stutzen: VEREIN.f1, muster: 'uni', hose: '#1d1d1f' });
}

function tag() {
  app.className = 'look-a menue s-tag';
  app.style.setProperty('--bild', `url(${platzBild})`);
  const zeilen = [
    ['Deutscher WM-Kader 2014', 'Christoph Kramer', 40, 632],
    ['Torschützenkönig Bundesliga', 'Theofanis Gekas', 120, 791],
    ['Teilnehmer WM 2022', 'Ecuador', 9, 417],
    ['Ballon-d’Or-Gewinner', 'Lothar Matthäus', 6, 358],
    ['Deutscher Meister', 'Eintracht Braunschweig', 18, 517],
  ] as const;
    app.innerHTML = `
  <header class="kopf"><button class="rund zurueck" aria-label="Zurück">${Z.pfeilZurueck()}</button><h1 class="seiten-titel">Tagesaufgabe</h1><span class="platzhalter"></span></header>
  <section class="bogen">
    <div class="bogen-kopf"><span>Spielbericht</span><span>Do, 17. Dezember</span></div>
    <ol class="bogen-zeilen">${zeilen.map(([f, a, n, p]) => `
      <li><span class="b-frage">${f}</span><span class="b-antwort">${a}</span>
        <span class="b-wert">etwa 1 von ${n}</span><b class="b-punkte">${p}</b></li>`).join('')}
    </ol>
    <div class="bogen-summe"><span>Endstand</span><b>2.715</b></div>
  </section>
  <section class="gruppe">
    <h2>Eure Gruppe heute</h2>
    <ol>
      <li class="ich-zeile"><img src="${fig(ICH)}" alt=""><span>Elias</span><b>2.715</b></li>
      <li><img src="${fig(FIGUREN[2])}" alt=""><span>Jule</span><b>2.480</b></li>
      <li><img src="${fig(FIGUREN[1])}" alt=""><span>Linus</span><b>1.310</b></li>
      <li class="offen"><img src="${fig(FIGUREN[3])}" alt=""><span>Kofi</span><b>spielt noch</b></li>
    </ol>
  </section>
  <div class="tag-knoepfe"><button class="knopf haupt">Ergebnis schicken</button></div>`;
}

function pass() {
  app.className = 'look-a menue s-pass';
  app.style.setProperty('--bild', `url(${platzBild})`);
  type Feld = { n: number; was: string; bild: string };
  const T = (f: string) => `<span class="lohn-bild">${Z.tuete(f)}</span>`;
  const kopfBild = (x: Partial<Aussehen>) => `<span class="lohn-bild kopf-ausschnitt"><img src="${fig({ ...ICH, ...x })}" alt=""></span>`;
  const felder: Feld[] = [
    { n: 5, was: 'Tütchen', bild: T('#c62f2b') }, { n: 6, was: 'Ringeltrikot', bild: kopfBild({ muster: 'ringel', trikot: '#2c4f9e', trikot2: '#fff' }) },
    { n: 7, was: 'Tütchen', bild: T('#1f5fbf') }, { n: 8, was: 'Schnauzer', bild: kopfBild({ bart: 'schnauzer' }) },
    { n: 9, was: 'Tütchen', bild: T('#c62f2b') }, { n: 10, was: 'Goldene Schuhe', bild: `<span class="lohn-bild schuh"></span>` },
    { n: 11, was: 'Tütchen', bild: T('#1b8a4a') }, { n: 12, was: 'Matte', bild: kopfBild({ haar: 'kurz', haarFarbe: 3 }) },
    { n: 13, was: 'Tütchen', bild: T('#c62f2b') }, { n: 14, was: 'Runde Brille', bild: kopfBild({ brille: 'rund' }) },
    { n: 15, was: 'Tütchen', bild: T('#1f5fbf') }, { n: 16, was: 'Legenden-Tütchen', bild: T('#c8892a') },
  ];
  app.innerHTML = `
  <header class="kopf"><button class="rund zurueck" aria-label="Zurück">${Z.pfeilZurueck()}</button><h1 class="seiten-titel">Spielerpass</h1><span class="platzhalter"></span></header>
  <section class="ausweis">
    <div class="foto kopf-ausschnitt"><img src="${fig(ICH)}" alt=""></div>
    <dl>
      <dt>Name</dt><dd>Elias</dd>
      <dt>Verein</dt><dd>${VEREIN.name}</dd>
      <dt>Saison</dt><dd>1, bis 31. März</dd>
    </dl>
    <div class="ausweis-stempel">${Z.stempel('7', -14)}</div>
  </section>
  <section class="fortschritt">
    <div class="f-zeile"><b>Stufe 7</b><span>noch 140 Punkte bis Stufe 8</span></div>
    <div class="f-balken"><i style="width:64%"></i></div>
    <ul class="wie"><li><b>+100</b> Tagesaufgabe</li><li><b>+50</b> Spiel zu Ende</li><li><b>+10</b> Steilpass</li></ul>
  </section>
  <section class="stempelfelder">
    ${felder.map((f) => `<div class="feld ${f.n <= 7 ? 'voll' : ''} ${f.n === 8 ? 'naechstes' : ''}">
      <span class="f-nr">${f.n}</span>${f.bild}<span class="f-was">${f.was}</span>
      ${f.n <= 7 ? `<span class="f-stempel">${Z.stempel(String(f.n), -10 + f.n * 7)}</span>` : ''}
    </div>`).join('')}
  </section>
  ${nav('spielen')}`;
}

type Karte = { name: string; rolle: string; satz: string; stufe: 'kreisliga' | 'bezirksliga' | 'landesliga' | 'legende'; nr: number; a: Aussehen; neu?: boolean };
const STUFEN = { kreisliga: 'Kreisliga', bezirksliga: 'Bezirksliga', landesliga: 'Landesliga', legende: 'Legende' };
function karteHTML(k: Karte, extra = '') {
  return `<article class="karte ${k.stufe} ${extra}">
    <div class="k-kopf"><span class="k-nr">${k.nr}</span><span class="k-stufe">${STUFEN[k.stufe]}</span></div>
    <div class="k-bild"><img src="${fig(k.a, k.stufe === 'legende' ? 'jubeln' : 'stehen')}" alt=""></div>
    <h3>${k.name}</h3><p class="k-rolle">${k.rolle}</p><p class="k-satz">${k.satz}</p>
    ${k.neu ? '<span class="neu-zettel">neu</span>' : ''}
  </article>`;
}

function tuete() {
  app.className = 'look-a menue s-tuete';
  app.style.setProperty('--bild', `url(${kabineBild})`);
  const karten: Karte[] = [
    { name: 'Horst', rolle: 'Platzwart seit 1987', satz: 'Kreidet die Linien nach Gefühl. Das Gefühl ist schief.', stufe: 'kreisliga', nr: 23,
      a: A({ haar: 'glatze', bart: 'schnauzer', haut: 1, trikot: '#5d6b52', trikot2: '#5d6b52', hose: '#3a4a35', stutzen: '#3a4a35', statur: 'kraeftig' }), neu: true },
    { name: 'Kalle Wendt', rolle: 'Ewiger Libero', satz: 'Spielt seit 31 Jahren Libero. Die Position gibt es seit 20 nicht mehr.', stufe: 'bezirksliga', nr: 8,
      a: A({ haar: 'vokuhila', haarFarbe: 3, bart: 'stoppel', trikot: '#f4f4f0', trikot2: '#1f2a44', muster: 'haelfte', hose: '#1f2a44', nummer: 5 }), neu: true },
    { name: 'Die Wucht', rolle: 'Mittelstürmerin, 2. Mannschaft', satz: 'Hat das Tornetz zweimal kaputtgeschossen. Einmal beim Aufwärmen.', stufe: 'legende', nr: 1,
      a: A({ haar: 'zopf', haarFarbe: 4, haut: 3, trikot: '#c62f2b', trikot2: '#f5e7b8', muster: 'schaerpe', hose: '#f5e7b8', nummer: 9, statur: 'kraeftig' }), neu: true },
  ];
  app.innerHTML = `
  <header class="kopf"><button class="rund zurueck" aria-label="Zurück">${Z.pfeilZurueck()}</button><h1 class="seiten-titel">Tütchen</h1><span class="platzhalter"></span></header>
  <section class="aufgerissen">${Z.tuete('#c62f2b', true)}</section>
  <section class="faecher">
    ${karteHTML(karten[0], 'links')}${karteHTML(karten[1], 'rechts')}${karteHTML(karten[2], 'mitte')}
  </section>
  <section class="tuete-fuss">
    <p><b>3 neue Karten</b> für dein Album. Eine doppelte wird zu 20 Pass-Punkten.</p>
    <button class="knopf haupt">Ins Album kleben</button>
    <button class="leise-link">Noch ein Tütchen öffnen (1 übrig)</button>
  </section>`;
}

({ start, spind, team, tag, pass, tuete } as Record<string, () => void>)[s]?.();
document.fonts.ready.then(() => setTimeout(() => (document.body.dataset.fertig = '1'), 300));
