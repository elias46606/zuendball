// Etappe 1: Standbilder. Baut eine feste Spielsituation und rendert sie.
import Phaser from 'phaser';
import '@fontsource/atkinson-hyperlegible-next/500.css';
import '@fontsource/atkinson-hyperlegible-next/700.css';
import '@fontsource/atkinson-hyperlegible-next/800.css';
import '@fontsource/alfa-slab-one';
import '@fontsource/bowlby-one';
import '@fontsource/ultra';
import './styles/basis.css';
import './styles/look-a.css';
import './styles/look-b.css';
import './styles/look-c.css';
import { Platz, type SzeneZustand } from './scene/Platz';
import type { Aussehen } from './art/figure';
import { baueTastatur } from './ui/tastatur';

const q = new URLSearchParams(location.search);
const look = (q.get('look') || 'a') as 'a' | 'b' | 'c';
const tastatur = q.get('kb') === '1';
const app = document.getElementById('app')!;
app.classList.add('look-' + look, 'ich-dran');
if (tastatur) app.classList.add('mit-tastatur');
if (tastatur) baueTastatur(document.querySelector('.tastatur')!);

const A = (x: Partial<Aussehen>): Aussehen => ({
  haut: 1, haar: 'kurz', haarFarbe: 1, bart: 'keiner', brille: 'keine', trikot: '#d8322f', trikot2: '#ffffff', muster: 'uni',
  hose: '#ffffff', stutzen: '#d8322f', stutzen2: '#ffffff', schuhe: '#1d1d1f', nummer: 7, statur: 'normal', groesse: 1, ...x,
});

// Jeder trägt sein eigenes Trikot (selbst gebaut): so erkennt man bei zehn Leuten sofort, wer wer ist
const spieler: SzeneZustand['spieler'] = [
  { id: 'ich', name: 'Elias', ich: true, dran: true, pose: 'annehmen', herzen: 2, herzenMax: 3,
    aussehen: A({ trikot: '#c62f2b', trikot2: '#ffffff', muster: 'streifen', hose: '#1f2a44', stutzen: '#c62f2b', haar: 'kurz', haarFarbe: 2, nummer: 10, schuhe: '#e8455a' }) },
  { id: 'linus', name: 'Linus', pose: 'stehen', herzen: 3, herzenMax: 3,
    aussehen: A({ trikot: '#1f5fbf', trikot2: '#ffffff', muster: 'uni', hose: '#ffffff', stutzen: '#1f5fbf', haut: 0, haar: 'locken', haarFarbe: 4, brille: 'rund', nummer: 4, statur: 'schmal', groesse: 0.96 }) },
  { id: 'jule', name: 'Jule', pose: 'stehen', herzen: 1, herzenMax: 3,
    aussehen: A({ trikot: '#f2c230', trikot2: '#1f2a44', muster: 'schaerpe', hose: '#1f2a44', stutzen: '#f2c230', stutzen2: '#1f2a44', haut: 2, haar: 'zopf', haarFarbe: 0, nummer: 8, groesse: 0.94, schuhe: '#f4f4f0' }) },
  { id: 'kofi', name: 'Kofi', pose: 'stehen', herzen: 3, herzenMax: 3,
    aussehen: A({ trikot: '#1b8a4a', trikot2: '#ffffff', muster: 'ringel', hose: '#ffffff', stutzen: '#1b8a4a', haut: 4, haar: 'iro', haarFarbe: 0, nummer: 9, statur: 'kraeftig', groesse: 1.06, schuhe: '#2b6fd6' }) },
  { id: 'mats', name: 'Mats', pose: 'passen', herzen: 2, herzenMax: 3,
    aussehen: A({ trikot: '#ffffff', trikot2: '#1f2a44', muster: 'haelfte', hose: '#1f2a44', stutzen: '#ffffff', stutzen2: '#1f2a44', haut: 1, haar: 'glatze', bart: 'vollbart', haarFarbe: 3, nummer: 5, statur: 'kraeftig', groesse: 1.04 }) },
];

function start() {
  const W = window.innerWidth, H = tastatur ? 400 : window.innerHeight, dpr = window.devicePixelRatio || 1;
  const frage = document.querySelector('.frage')!.getBoundingClientRect();
  const dock = document.querySelector('.dock')!.getBoundingClientRect();
  const zustand: SzeneZustand = {
    look, spieler, nerv: 2, lunte: 0.62, passVon: 'mats',
    meldung: { von: 'mats', text: 'Kroos · etwa 1 von 2', stufe: 'gewoehnlich' },
    flaeche: { x: 0, y: frage.bottom, w: W, h: dock.top - frage.bottom },
    heranruecken: true,
  };
  const game = new Phaser.Game({
    type: Phaser.WEBGL, parent: 'buehne', transparent: false, backgroundColor: '#2f5a24',
    scale: { mode: Phaser.Scale.NONE, width: W * dpr, height: H * dpr, zoom: 1 / dpr },
    banner: false, scene: [],
  });
  game.scene.add('Platz', Platz, true, { zustand, dpr });
  game.events.once(Phaser.Core.Events.POST_RENDER, () => setTimeout(() => document.body.dataset.fertig = '1', 400));
}

document.fonts.ready.then(() => Promise.all([
  document.fonts.load('800 16px "Atkinson Hyperlegible Next"'), document.fonts.load('24px "Alfa Slab One"'),
  document.fonts.load('24px "Bowlby One"'), document.fonts.load('24px "Ultra"'),
])).then(start);
