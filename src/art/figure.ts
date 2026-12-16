// Figuren aus Teilen, als SVG-Text. Reine Funktion: kein DOM, kein Phaser.
// Koordinaten: Füße bei y = 0, Mitte bei x = 0. viewBox -64 -172 128 182.

export type Haar = 'kurz' | 'glatze' | 'locken' | 'vokuhila' | 'zopf' | 'iro' | 'scheitel';
export type Bart = 'keiner' | 'stoppel' | 'schnauzer' | 'vollbart';
export type Brille = 'keine' | 'rund' | 'sport';
export type Muster = 'uni' | 'streifen' | 'ringel' | 'schaerpe' | 'haelfte';
export type Statur = 'schmal' | 'normal' | 'kraeftig';
export type Pose = 'stehen' | 'annehmen' | 'passen' | 'panik' | 'jubeln' | 'umfallen' | 'bank';
export type Ansicht = 'vorne' | 'hinten';
export type Stil = 'kreis' | 'sticker' | 'blech';

export interface Aussehen {
  haut: number;          // Index in HAUT
  haar: Haar;
  haarFarbe: number;     // Index in HAARFARBE
  bart: Bart;
  brille: Brille;
  trikot: string;        // Hauptfarbe
  trikot2: string;       // Zweitfarbe
  muster: Muster;
  hose: string;
  stutzen: string;
  stutzen2: string;
  schuhe: string;
  nummer: number;
  statur: Statur;
  groesse: number;       // 0.9 bis 1.1, wendet Phaser an
}

export interface Zeichnung {
  pose: Pose;
  ansicht: Ansicht;
  stil: Stil;
  blick?: number;        // -1 links … 1 rechts, wohin die Pupillen schauen
}

export const HAUT = ['#f7d5bc', '#eec19c', '#d9a274', '#b97b4f', '#8e5735', '#5f3a23'];
export const HAARFARBE = ['#2a1d17', '#4b2f1d', '#7b4a25', '#e2b55c', '#b9542b', '#bdb7ae'];

const OL = '#2b1b14';            // Umriss: warmes Dunkelbraun, kein Schwarz
const SW = 3.2;                  // Umrissstärke

function dunkler(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * f), g = Math.round(((n >> 8) & 255) * f), b = Math.round((n & 255) * f);
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}

interface PoseWerte {
  armL: number; armR: number; beinL: number; beinR: number;
  kopf: number; koerperY: number; gesicht: Gesicht; schweiss?: boolean; faust?: boolean;
}
type Gesicht = 'ruhig' | 'konzentriert' | 'grinsen' | 'panik' | 'jubel' | 'ko' | 'gelangweilt';

const POSEN: Record<Pose, PoseWerte> = {
  stehen:   { armL: 10,  armR: -10,  beinL: 3,   beinR: -3,  kopf: 0,   koerperY: 0,  gesicht: 'ruhig' },
  annehmen: { armL: 38,  armR: -30,  beinL: 4,   beinR: -24, kopf: 4,   koerperY: 0,  gesicht: 'konzentriert' },
  passen:   { armL: 70,  armR: -20,  beinL: 6,   beinR: -58, kopf: -6,  koerperY: 0,  gesicht: 'grinsen' },
  panik:    { armL: 150, armR: -150, beinL: -7,  beinR: 7,   kopf: 0,   koerperY: 0,  gesicht: 'panik', schweiss: true },
  jubeln:   { armL: 160, armR: -165, beinL: 9,   beinR: -9,  kopf: -4,  koerperY: -3, gesicht: 'jubel', faust: true },
  umfallen: { armL: 115, armR: -100, beinL: 22,  beinR: -30, kopf: 10,  koerperY: 0,  gesicht: 'ko' },
  bank:     { armL: 18,  armR: -18,  beinL: 0,   beinR: 0,   kopf: 6,   koerperY: 14, gesicht: 'gelangweilt' },
};

const breite = (s: Statur) => (s === 'schmal' ? 0.9 : s === 'kraeftig' ? 1.14 : 1);

// ---------- Teile ----------

function bein(a: Aussehen, x: number, winkel: number, sitzend: boolean): string {
  const haut = HAUT[a.haut];
  if (sitzend) {
    // Oberschenkel zeigt zum Betrachter: kurzes Knie, Schienbein nach unten
    return `<g transform="translate(${x} -24)">
      <ellipse cx="0" cy="0" rx="7.5" ry="6" fill="${haut}" stroke="${OL}" stroke-width="${SW}"/>
      <rect x="-4.8" y="2" width="9.6" height="18" rx="4" fill="${a.stutzen}" stroke="${OL}" stroke-width="${SW}"/>
      <rect x="-4.8" y="5" width="9.6" height="3" fill="${a.stutzen2}"/>
      <ellipse cx="1.5" cy="21.5" rx="7.5" ry="4.5" fill="${a.schuhe}" stroke="${OL}" stroke-width="${SW}"/>
    </g>`;
  }
  return `<g transform="translate(${x} -38) rotate(${winkel})">
    <rect x="-4.6" y="-4" width="9.2" height="20" rx="4.2" fill="${haut}" stroke="${OL}" stroke-width="${SW}"/>
    <rect x="-4.9" y="13" width="9.8" height="18" rx="3.6" fill="${a.stutzen}" stroke="${OL}" stroke-width="${SW}"/>
    <rect x="-4.9" y="15.5" width="9.8" height="3.2" fill="${a.stutzen2}"/>
    <path d="M-1.6 21 v8" stroke="#ffffff" stroke-opacity=".35" stroke-width="2" stroke-linecap="round"/>
    <path d="M-6.5 31 q0 -4 6 -4 h3 q6.5 0 7.5 4.5 q0 3.5 -4 3.5 h-9.5 q-3 0 -3 -4z" fill="${a.schuhe}" stroke="${OL}" stroke-width="${SW}" stroke-linejoin="round"/>
    <path d="M-4 35.5 v1.4 M0 35.5 v1.4 M4 35.5 v1.4" stroke="${OL}" stroke-width="1.6" stroke-linecap="round"/>
  </g>`;
}

function arm(a: Aussehen, x: number, winkel: number, faust: boolean, aermel: string): string {
  const haut = HAUT[a.haut];
  const hand = faust
    ? `<rect x="-5" y="23" width="10" height="9" rx="3.5" fill="${haut}" stroke="${OL}" stroke-width="${SW}"/>`
    : `<circle cx="0" cy="27.5" r="4.8" fill="${haut}" stroke="${OL}" stroke-width="${SW}"/>`;
  return `<g transform="translate(${x} -86) rotate(${winkel})">
    <rect x="-3.8" y="6" width="7.6" height="20" rx="3.6" fill="${haut}" stroke="${OL}" stroke-width="${SW}"/>
    ${hand}
    <path d="M-6 -4 h12 v13 q0 2 -2 2 h-8 q-2 0 -2 -2z" fill="${aermel}" stroke="${OL}" stroke-width="${SW}" stroke-linejoin="round"/>
  </g>`;
}

function torsoPfad(a: Aussehen): string {
  const w = 18 * breite(a.statur), u = 15.5 * breite(a.statur);
  const hals = `M${-w} -86 Q${-w + 2} -92 ${-w + 10} -93 Q0 -88 ${w - 10} -93 Q${w - 2} -92 ${w} -86`;
  if (a.statur === 'kraeftig')
    return `${hals} L${w + 3} -74 Q${w + 9} -58 ${u + 1} -50 L${-u - 1} -50 Q${-w - 9} -58 ${-w - 3} -74 Z`;
  return `${hals} L${u} -50 L${-u} -50 Z`;
}

function trikotMuster(a: Aussehen, clip: string): string {
  const c2 = a.trikot2;
  let m = '';
  if (a.muster === 'streifen') for (let x = -28; x < 28; x += 9) m += `<rect x="${x}" y="-96" width="4.5" height="50" fill="${c2}"/>`;
  if (a.muster === 'ringel') for (let y = -88; y < -46; y += 9) m += `<rect x="-30" y="${y}" width="60" height="4.5" fill="${c2}"/>`;
  if (a.muster === 'schaerpe') m = `<path d="M-30 -92 L-18 -96 L30 -54 L30 -42 Z" fill="${c2}"/>`;
  if (a.muster === 'haelfte') m = `<rect x="0" y="-96" width="32" height="50" fill="${c2}"/>`;
  return m ? `<g clip-path="url(#${clip})">${m}</g>` : '';
}

function kopfVorne(a: Aussehen, z: Zeichnung, g: Gesicht): string {
  const haut = HAUT[a.haut], hf = HAARFARBE[a.haarFarbe];
  const blick = (z.blick ?? 0) * 1.6;
  const augen = (() => {
    if (g === 'jubel') return `<path d="M-13 -119 q4 -5 8 0 M5 -119 q4 -5 8 0" stroke="${OL}" stroke-width="2.8" fill="none" stroke-linecap="round"/>`;
    if (g === 'ko') return `<path d="M-12 -122 l6 6 M-6 -122 l-6 6 M6 -122 l6 6 M12 -122 l-6 6" stroke="${OL}" stroke-width="2.6" stroke-linecap="round"/>`;
    if (g === 'gelangweilt') return `<path d="M-13.5 -118 h9 M4.5 -118 h9" stroke="${OL}" stroke-width="2.6" stroke-linecap="round"/>
      <circle cx="${-9 + blick}" cy="-116.3" r="2.1" fill="${OL}"/><circle cx="${9 + blick}" cy="-116.3" r="2.1" fill="${OL}"/>`;
    const ry = g === 'panik' ? 6.2 : 5.1, pr = g === 'panik' ? 1.6 : 2.5;
    return `<ellipse cx="-9" cy="-118" rx="4.6" ry="${ry}" fill="#fff" stroke="${OL}" stroke-width="2"/>
      <ellipse cx="9" cy="-118" rx="4.6" ry="${ry}" fill="#fff" stroke="${OL}" stroke-width="2"/>
      <circle cx="${-9 + blick}" cy="-117.5" r="${pr}" fill="${OL}"/><circle cx="${9 + blick}" cy="-117.5" r="${pr}" fill="${OL}"/>
      <circle cx="${-9.8 + blick}" cy="-118.6" r=".9" fill="#fff"/><circle cx="${8.2 + blick}" cy="-118.6" r=".9" fill="#fff"/>`;
  })();
  const brauen: Record<Gesicht, string> = {
    ruhig: 'M-14 -126 q5 -3 9 -1 M5 -127 q4 -2 9 1',
    konzentriert: 'M-14 -128 l9 3 M5 -125 l9 -3',
    grinsen: 'M-14 -127 q5 -4 9 -1 M5 -128 q4 -3 9 1',
    panik: 'M-14 -127 l9 -4 M5 -131 l9 4',
    jubel: 'M-14 -129 q5 -4 9 -1 M5 -130 q4 -3 9 1',
    ko: 'M-14 -128 q5 -2 9 0 M5 -128 q4 -2 9 0',
    gelangweilt: 'M-14 -124 h9 M5 -124 h9',
  };
  const mund: Record<Gesicht, string> = {
    ruhig: `<path d="M-5 -104.5 q5 3.5 10 0" stroke="${OL}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`,
    konzentriert: `<path d="M-5 -104 h7" stroke="${OL}" stroke-width="2.4" stroke-linecap="round"/><path d="M1.5 -104 q2 4.5 4.5 0" fill="#e2626b" stroke="${OL}" stroke-width="1.8"/>`,
    grinsen: `<path d="M-7 -106 q7 8 14 0 z" fill="#7a2a22" stroke="${OL}" stroke-width="2.2" stroke-linejoin="round"/><path d="M-5.5 -105.4 h11" stroke="#fff" stroke-width="2"/>`,
    panik: `<ellipse cx="0" cy="-103.5" rx="4.2" ry="5.2" fill="#5a1c18" stroke="${OL}" stroke-width="2.2"/>`,
    jubel: `<path d="M-9 -108 q9 13 18 0 z" fill="#7a2a22" stroke="${OL}" stroke-width="2.2" stroke-linejoin="round"/><path d="M-3.5 -102.5 q3.5 2.5 7 0" fill="#e2626b"/>`,
    ko: `<path d="M-6 -104 q3 -3 6 0 q3 3 6 0" stroke="${OL}" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M2 -103 q2 5 5 1" fill="#e2626b" stroke="${OL}" stroke-width="1.6"/>`,
    gelangweilt: `<path d="M-4 -104 h8" stroke="${OL}" stroke-width="2.4" stroke-linecap="round"/>`,
  };
  const bart = (() => {
    if (a.bart === 'stoppel') return `<path d="M-20 -112 q2 16 20 18 q18 -2 20 -18 q-6 8 -20 9 q-14 -1 -20 -9z" fill="${hf}" opacity=".28"/>`;
    if (a.bart === 'schnauzer') return `<path d="M-9 -108 q4 -4 9 -2 q5 -2 9 2 q-2 4 -9 2.5 q-7 1.5 -9 -2.5z" fill="${hf}" stroke="${OL}" stroke-width="1.8" stroke-linejoin="round"/>`;
    if (a.bart === 'vollbart') return `<path d="M-24 -116 q-1 22 24 26 q25 -4 24 -26 q-5 10 -12 10 q-4 -6 -12 -5 q-8 -1 -12 5 q-7 0 -12 -10z" fill="${hf}" stroke="${OL}" stroke-width="2.2" stroke-linejoin="round"/>`;
    return '';
  })();
  const brille = (() => {
    if (a.brille === 'rund') return `<g fill="none" stroke="${OL}" stroke-width="2"><circle cx="-9" cy="-118" r="7"/><circle cx="9" cy="-118" r="7"/><path d="M-2 -118.5 h4 M-16 -119 l-10 -2 M16 -119 l10 -2"/></g>`;
    if (a.brille === 'sport') return `<path d="M-19 -124 h38 q1 9 -6 11 q-7 2 -10 -4 q-3 -2 -6 0 q-3 6 -10 4 q-7 -2 -6 -11z" fill="#2c6c8f" fill-opacity=".8" stroke="${OL}" stroke-width="2"/><path d="M-15 -122 l6 0" stroke="#fff" stroke-opacity=".7" stroke-width="1.6"/>`;
    return '';
  })();
  return `
    <circle cx="-26.5" cy="-115" r="5.6" fill="${haut}" stroke="${OL}" stroke-width="${SW}"/>
    <circle cx="26.5" cy="-115" r="5.6" fill="${haut}" stroke="${OL}" stroke-width="${SW}"/>
    ${haarHinten(a, 'vorne')}
    <ellipse cx="0" cy="-118" rx="26.5" ry="25.5" fill="${haut}" stroke="${OL}" stroke-width="${SW}"/>
    <path d="M14 -136 q14 10 10 30 q-6 10 -14 12 q12 -18 4 -42z" fill="${dunkler(haut, 0.84)}" opacity=".55"/>
    <ellipse cx="-15" cy="-108" rx="4.5" ry="2.6" fill="#e8806a" opacity=".38"/>
    <ellipse cx="15" cy="-108" rx="4.5" ry="2.6" fill="#e8806a" opacity=".38"/>
    ${bart}
    ${augen}
    <path d="${brauen[g]}" stroke="${a.haar === 'glatze' ? dunkler(haut, 0.55) : hf}" stroke-width="3.2" fill="none" stroke-linecap="round"/>
    <path d="M-1 -113 q3 3 0 5" stroke="${dunkler(haut, 0.6)}" stroke-width="2" fill="none" stroke-linecap="round"/>
    ${a.bart === 'vollbart' ? '' : mund[g]}
    ${a.bart === 'vollbart' ? `<g transform="translate(0 3)">${mund[g]}</g>` : ''}
    ${haarVorne(a)}
    ${brille}`;
}

function haarHinten(a: Aussehen, ansicht: Ansicht): string {
  const hf = HAARFARBE[a.haarFarbe];
  if (a.haar === 'vokuhila') return `<path d="M-24 -118 q-4 26 -10 32 q14 4 34 2 q20 2 34 -2 q-6 -6 -10 -32z" fill="${hf}" stroke="${OL}" stroke-width="${SW}" stroke-linejoin="round"/>`;
  if (a.haar === 'zopf') return ansicht === 'vorne'
    ? `<path d="M18 -136 q22 -4 20 20 q-1 16 -8 26 q-2 -18 -12 -28z" fill="${hf}" stroke="${OL}" stroke-width="${SW}" stroke-linejoin="round"/>`
    : `<path d="M-6 -128 q6 -4 12 0 q6 22 -2 46 q-4 4 -8 0 q-8 -24 -2 -46z" fill="${hf}" stroke="${OL}" stroke-width="${SW}" stroke-linejoin="round"/>`;
  return '';
}

function haarVorne(a: Aussehen): string {
  const hf = HAARFARBE[a.haarFarbe], hl = '#ffffff';
  switch (a.haar) {
    case 'glatze': return `<path d="M-14 -138 q8 -5 16 -3" stroke="${hl}" stroke-opacity=".55" stroke-width="3" stroke-linecap="round" fill="none"/>`;
    case 'kurz': return `<path d="M-26 -116 q-4 -30 26 -30 q30 0 26 30 q-4 -10 -8 -14 q-10 6 -24 2 q-10 -2 -14 -2 q-4 4 -6 14z" fill="${hf}" stroke="${OL}" stroke-width="${SW}" stroke-linejoin="round"/>
      <path d="M-12 -140 q8 -3 16 -1" stroke="${hl}" stroke-opacity=".3" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
    case 'scheitel': return `<path d="M-27 -112 q-6 -36 24 -34 q34 -2 30 30 q-6 -14 -14 -18 q-20 2 -30 -6 q-2 14 -10 28z" fill="${hf}" stroke="${OL}" stroke-width="${SW}" stroke-linejoin="round"/>
      <path d="M-4 -142 q-2 8 -8 13" stroke="${OL}" stroke-width="1.6" fill="none"/>`;
    case 'locken': {
      let c = '';
      const pts: Array<[number, number, number]> = [[-22, -128, 8], [-12, -139, 9], [2, -143, 9.5], [15, -139, 9], [23, -127, 8], [-25, -116, 6], [25, -116, 6]];
      for (const [x, y, r] of pts) c += `<circle cx="${x}" cy="${y}" r="${r}" fill="${hf}" stroke="${OL}" stroke-width="${SW}"/>`;
      for (const [x, y, r] of pts) c += `<circle cx="${x}" cy="${y}" r="${r - SW / 2}" fill="${hf}"/>`;
      return c + `<path d="M-14 -142 q4 -3 8 -1" stroke="${hl}" stroke-opacity=".3" stroke-width="2.2" fill="none"/>`;
    }
    case 'vokuhila': return `<path d="M-26 -118 q-2 -28 26 -28 q28 0 26 28 q-6 -8 -12 -10 q-8 4 -14 0 q-8 4 -14 0 q-8 2 -12 10z" fill="${hf}" stroke="${OL}" stroke-width="${SW}" stroke-linejoin="round"/>`;
    case 'zopf': return `<path d="M-27 -112 q-4 -34 27 -34 q30 0 27 30 q-10 -6 -14 -16 q-12 10 -40 20z" fill="${hf}" stroke="${OL}" stroke-width="${SW}" stroke-linejoin="round"/>
      <rect x="22" y="-134" width="6" height="7" rx="2" fill="#e8455a" stroke="${OL}" stroke-width="1.8" transform="rotate(25 25 -130)"/>`;
    case 'iro': return `<path d="M-7 -140 q0 -18 7 -22 q7 4 7 22 q-7 3 -14 0z" fill="${hf}" stroke="${OL}" stroke-width="${SW}" stroke-linejoin="round"/>
      <path d="M-22 -132 q4 -6 8 -6 M22 -132 q-4 -6 -8 -6" stroke="${hf}" stroke-opacity=".35" stroke-width="5" stroke-linecap="round"/>`;
  }
  return '';
}

function kopfHinten(a: Aussehen): string {
  const haut = HAUT[a.haut], hf = HAARFARBE[a.haarFarbe];
  const ohren = `<circle cx="-26.5" cy="-115" r="5.6" fill="${haut}" stroke="${OL}" stroke-width="${SW}"/><circle cx="26.5" cy="-115" r="5.6" fill="${haut}" stroke="${OL}" stroke-width="${SW}"/>`;
  const kopf = `<ellipse cx="0" cy="-118" rx="26.5" ry="25.5" fill="${haut}" stroke="${OL}" stroke-width="${SW}"/>`;
  let haar = '';
  switch (a.haar) {
    case 'glatze': haar = `<path d="M-12 -138 q8 -5 16 -3" stroke="#fff" stroke-opacity=".55" stroke-width="3" fill="none" stroke-linecap="round"/>`; break;
    case 'iro': haar = `<path d="M-7 -146 q0 -18 7 -20 q7 2 7 20 v40 q-7 4 -14 0z" fill="${hf}" stroke="${OL}" stroke-width="${SW}"/>`; break;
    case 'locken': {
      const pts: Array<[number, number, number]> = [[-22, -128, 8], [-12, -139, 9], [2, -143, 9.5], [15, -139, 9], [23, -127, 8], [-24, -114, 7], [24, -114, 7], [-14, -106, 8], [0, -103, 8.5], [14, -106, 8], [-6, -124, 9], [8, -124, 9]];
      for (const [x, y, r] of pts) haar += `<circle cx="${x}" cy="${y}" r="${r}" fill="${hf}" stroke="${OL}" stroke-width="${SW}"/>`;
      for (const [x, y, r] of pts) haar += `<circle cx="${x}" cy="${y}" r="${r - SW / 2}" fill="${hf}"/>`;
      break;
    }
    default:
      haar = `<path d="M-26.5 -116 q-1 -30 26.5 -30 q27.5 0 26.5 30 q-1 12 -6 18 q-20 6 -41 0 q-5 -6 -6 -18z" fill="${hf}" stroke="${OL}" stroke-width="${SW}" stroke-linejoin="round"/>
        <path d="M-10 -140 q8 -3 16 -1" stroke="#fff" stroke-opacity=".28" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
  }
  return ohren + kopf + haar + haarHinten(a, 'hinten');
}

// Lackglanz für Blechfiguren: harte, helle Lichtkanten von links oben
const GLANZ = `<g fill="none" stroke="#fffdf0" stroke-linecap="round">
  <path d="M-19 -128 q4 -12 16 -15" stroke-width="4.5" stroke-opacity=".75"/>
  <path d="M-21 -118 v3" stroke-width="3" stroke-opacity=".6"/>
  <path d="M-12 -86 q-3 14 -2 30" stroke-width="3.6" stroke-opacity=".55"/>
  <path d="M-11 -50 v8" stroke-width="2.6" stroke-opacity=".5"/>
  <path d="M10 -84 q4 14 2 30" stroke="#1a0f08" stroke-width="5" stroke-opacity=".14"/>
</g>`;

// ---------- Ganze Figur ----------

export interface FigurAnker { brust: [number, number]; ruecken: [number, number]; kopfOben: number; }

export const ANKER: FigurAnker = { brust: [0, -68], ruecken: [0, -70], kopfOben: -148 };

export function figurSVG(a: Aussehen, z: Zeichnung): string {
  const p = POSEN[z.pose];
  const sitz = z.pose === 'bank';
  const hinten = z.ansicht === 'hinten';
  const bw = breite(a.statur);
  const torso = torsoPfad(a);
  const aermel = a.muster === 'haelfte' ? a.trikot : a.trikot;
  const aermelR = a.muster === 'haelfte' ? a.trikot2 : a.trikot;

  const beine = sitz
    ? bein(a, -8, 0, true) + bein(a, 8, 0, true)
    : bein(a, -8.5, p.beinL, false) + bein(a, 8.5, p.beinR, false);

  const hose = `<path d="M${-16 * bw} -54 h${32 * bw} l2 18 q-8 2 -14 0 l-2 -6 l-2 6 q-6 2 -14 0z" fill="${a.hose}" stroke="${OL}" stroke-width="${SW}" stroke-linejoin="round"/>
    <path d="M${10 * bw} -52 q4 6 3 14" stroke="#000" stroke-opacity=".14" stroke-width="5" fill="none"/>`;

  const schatten = `<g clip-path="url(#tclip)"><path d="M${8 * bw} -96 q${14 * bw} 18 ${10 * bw} 50 h${20} v-50z" fill="#241433" opacity=".2"/>
    <path d="M${-15 * bw} -84 q-3 12 -1 26" stroke="#fff" stroke-opacity=".32" stroke-width="3" fill="none" stroke-linecap="round"/></g>`;
  const kragen = hinten
    ? `<path d="M-9 -92 q9 4 18 0" stroke="${a.trikot2}" stroke-width="3.2" fill="none" stroke-linecap="round"/>`
    : `<path d="M-8 -93 l8 9 l8 -9" stroke="${a.trikot2}" stroke-width="3.4" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
       <path d="M-8 -93 l8 9 l8 -9" stroke="${OL}" stroke-width="1.2" fill="none" transform="translate(0 2.2)" opacity=".6"/>`;

  const koerper = `
    <clipPath id="tclip"><path d="${torso}"/></clipPath>
    ${hose}
    <path d="${torso}" fill="${a.trikot}"/>
    ${trikotMuster(a, 'tclip')}
    ${schatten}
    <path d="${torso}" fill="none" stroke="${OL}" stroke-width="${SW}" stroke-linejoin="round"/>
    ${kragen}`;

  const armL = arm(a, -17 * bw, p.armL, !!p.faust, aermel);
  const armR = arm(a, 17 * bw, p.armR, !!p.faust, aermelR);

  const hals = `<rect x="-6" y="-97" width="12" height="9" fill="${dunkler(HAUT[a.haut], 0.88)}" stroke="${OL}" stroke-width="${SW}"/>`;
  const kopf = hinten ? kopfHinten(a) : kopfVorne(a, z, p.gesicht);
  const schweiss = p.schweiss
    ? `<path d="M30 -134 q4 6 0 9 q-4 -3 0 -9z M-32 -126 q4 6 0 9 q-4 -3 0 -9z" fill="#8fd3ff" stroke="${OL}" stroke-width="1.6"/>` : '';

  // Erhobene Arme liegen über dem Kopf, gebeugte Knie (Bank) vor der Hose
  const armeOben = Math.abs(p.armL) > 120 || Math.abs(p.armR) > 120;
  const inhalt = `
    ${sitz ? '' : ''}
    <g transform="translate(0 ${p.koerperY})">
      ${sitz ? '' : beine}
      ${armeOben || hinten ? '' : armL + armR}
      ${koerper}
      ${hinten && !armeOben ? armL + armR : ''}
      ${hals}
      <g transform="rotate(${p.kopf} 0 -96)">${kopf}${schweiss}</g>
      ${armeOben ? armL + armR : ''}
      ${z.stil === 'blech' ? GLANZ : ''}
    </g>
    ${sitz ? beine : ''}`;

  return huelle(inhalt, z.stil);
}

function huelle(inhalt: string, stil: Stil): string {
  const vb = '-64 -172 128 186';
  if (stil === 'sticker') {
    // Ausgeschnittener Sticker: dicker weißer Rand, leichter Schatten, Glanz
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="256" height="372">
      <defs>
        <filter id="st" x="-20%" y="-20%" width="140%" height="140%">
          <feMorphology in="SourceAlpha" operator="dilate" radius="5.5" result="d"/>
          <feFlood flood-color="#fffdf6"/><feComposite in2="d" operator="in" result="rand"/>
          <feGaussianBlur in="d" stdDeviation="2.2" result="b"/>
          <feOffset in="b" dx="2.5" dy="3.5" result="bo"/>
          <feFlood flood-color="#3a2a10" flood-opacity=".35"/><feComposite in2="bo" operator="in" result="sch"/>
          <feMerge><feMergeNode in="sch"/><feMergeNode in="rand"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
        <linearGradient id="gl" x1="0" y1="0" x2="1" y2="1"><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".28"/><stop offset=".62" stop-color="#fff" stop-opacity="0"/></linearGradient>
      </defs>
      <g filter="url(#st)">${inhalt}</g>
    </svg>`;
  }
  if (stil === 'blech') {
    // Lackierte Blechfigur: Standfuß, harter Glanz, Lackkanten
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="256" height="372">
      <defs>
</defs>
      <ellipse cx="0" cy="3" rx="30" ry="9" fill="#9aa3a8" stroke="${OL}" stroke-width="2.6"/>
      <ellipse cx="0" cy="1" rx="30" ry="9" fill="#d5dadc" stroke="${OL}" stroke-width="2.6"/>
      <ellipse cx="-8" cy="-1" rx="12" ry="3" fill="#fff" opacity=".6"/>
      ${inhalt}
    </svg>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="256" height="372">${inhalt}</svg>`;
}

// ---------- Würfeln ----------

const TRIKOTS: Array<[string, string]> = [
  ['#d8322f', '#ffffff'], ['#1f5fbf', '#ffffff'], ['#f2c230', '#1f2a44'], ['#1b8a4a', '#ffffff'],
  ['#ffffff', '#1f2a44'], ['#22303f', '#f2c230'], ['#e86a1c', '#1f2a44'], ['#7a1f35', '#7fc4e8'],
  ['#5aa8e0', '#ffffff'], ['#111827', '#e03131'],
];
const HAARE: Haar[] = ['kurz', 'glatze', 'locken', 'vokuhila', 'zopf', 'iro', 'scheitel'];
const BAERTE: Bart[] = ['keiner', 'keiner', 'stoppel', 'schnauzer', 'vollbart'];
const BRILLEN: Brille[] = ['keine', 'keine', 'keine', 'rund', 'sport'];
const MUSTER: Muster[] = ['uni', 'streifen', 'ringel', 'schaerpe', 'haelfte'];
const STATUREN: Statur[] = ['schmal', 'normal', 'normal', 'kraeftig'];

export function wuerfeln(zufall: () => number = Math.random): Aussehen {
  const w = <T>(l: readonly T[]) => l[Math.floor(zufall() * l.length)];
  const [t1, t2] = w(TRIKOTS);
  return {
    haut: Math.floor(zufall() * HAUT.length), haar: w(HAARE), haarFarbe: Math.floor(zufall() * HAARFARBE.length),
    bart: w(BAERTE), brille: w(BRILLEN), trikot: t1, trikot2: t2, muster: w(MUSTER),
    hose: zufall() < 0.5 ? '#ffffff' : '#1f2a44', stutzen: t1, stutzen2: t2, schuhe: w(['#1d1d1f', '#f4f4f0', '#e8455a', '#2b6fd6']),
    nummer: 1 + Math.floor(zufall() * 23), statur: w(STATUREN), groesse: 0.92 + zufall() * 0.16,
  };
}
