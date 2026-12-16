// Der Ball: alter Schnürball aus Leder mit Lunte. Reine Funktion, liefert SVG-Text.
// nerv 0 = döst, 1 = wach, 2 = nervös, 3 = gleich knallt's. Mitte (0,0), Radius 40.

import type { Stil } from './figure';

const OL = '#2b1b14';

export interface BallZeichnung {
  nerv: 0 | 1 | 2 | 3;
  blick?: number;        // -1 … 1, wohin er glotzt
  blickY?: number;       // -1 … 1
  stil: Stil;
  lunte?: number;        // 1 = volle Länge, 0 = abgebrannt
}

export function ballSVG(z: BallZeichnung): string {
  const n = z.nerv;
  const bx = (z.blick ?? 0) * 3.2, by = (z.blickY ?? 0) * 2.4;
  const leder = ['#b97838', '#bd7234', '#c4672e', '#cf5a2a'][n];
  const leder2 = ['#9a5c27', '#9d5826', '#a44c21', '#aa3f1d'][n];
  const naht = '#5a3216';
  const len = Math.max(0, Math.min(1, z.lunte ?? 1));

  // Lunte: aus dem Schnürschlitz oben, gebogen nach rechts oben
  const lx = 8 + 18 * len, ly = -44 - 26 * len;
  const lunte = `
    <path d="M0 -38 C 2 -52, ${lx - 12} ${ly + 10}, ${lx} ${ly}" stroke="${OL}" stroke-width="7.5" fill="none" stroke-linecap="round"/>
    <path d="M0 -38 C 2 -52, ${lx - 12} ${ly + 10}, ${lx} ${ly}" stroke="#d8c08a" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M0 -38 C 2 -52, ${lx - 12} ${ly + 10}, ${lx} ${ly}" stroke="#8a6a3a" stroke-width="4" fill="none" stroke-dasharray="1.6 2.6"/>
    <circle cx="${lx}" cy="${ly}" r="3.2" fill="#3a2414"/>`;

  const augen = (() => {
    if (n === 0) return `
      <path d="M-22 -4 q8 -5 16 0 M6 -4 q8 -5 16 0" stroke="${OL}" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M-21 -3 q7 6 14 0 M7 -3 q7 6 14 0" fill="#f6ecd2" stroke="${OL}" stroke-width="2.4"/>
      <circle cx="${-14 + bx}" cy="${-1}" r="2.2" fill="${OL}"/><circle cx="${14 + bx}" cy="${-1}" r="2.2" fill="${OL}"/>`;
    const ry = [0, 6.5, 8, 9.5][n], rx = [0, 6.5, 7.5, 8.5][n], pr = [0, 3.2, 2.4, 1.7][n];
    const deckel = n === 1 ? `<path d="M-21 -9 q7 -5 14 0 M7 -9 q7 -5 14 0" stroke="${OL}" stroke-width="3" fill="none" stroke-linecap="round"/>` : '';
    const adern = n === 3 ? `<path d="M-21 -2 l4 1 l2 -2 M21 -2 l-4 1 l-2 -2 M-17 4 l3 -2 M17 4 l-3 -2" stroke="#d6362c" stroke-width="1.2" fill="none"/>` : '';
    return `
      <ellipse cx="-14" cy="-2" rx="${rx}" ry="${ry}" fill="#fbf3dc" stroke="${OL}" stroke-width="2.6"/>
      <ellipse cx="14" cy="-2" rx="${rx}" ry="${ry}" fill="#fbf3dc" stroke="${OL}" stroke-width="2.6"/>
      ${adern}
      <circle cx="${-14 + bx}" cy="${-2 + by}" r="${pr}" fill="${OL}"/><circle cx="${14 + bx}" cy="${-2 + by}" r="${pr}" fill="${OL}"/>
      <circle cx="${-15 + bx}" cy="${-3.4 + by}" r="1" fill="#fff"/><circle cx="${13 + bx}" cy="${-3.4 + by}" r="1" fill="#fff"/>
      ${deckel}`;
  })();

  // Brauen sind Nähte: das macht ihn zum Lederball und nicht zum Glotzauge
  const brauen = [
    'M-24 -11 q10 -2 18 2 M6 -9 q8 -4 18 -2',
    'M-24 -15 q10 -6 18 0 M6 -13 q8 -6 18 -4',
    'M-23 -12 l16 -6 M7 -18 l16 6',
    'M-23 -11 l16 -8 M7 -19 l16 8',
  ][n];
  const stiche = (d: string) => `<path d="${d}" stroke="${naht}" stroke-width="3.4" fill="none" stroke-linecap="round"/>
    <path d="${d}" stroke="#f1dfb4" stroke-width="1.4" fill="none" stroke-dasharray="2 2.2" stroke-linecap="round"/>`;

  const mund = [
    'M-9 16 q9 2 18 0',
    'M-10 15 q10 6 20 -2',
    'M-11 17 q3.5 -4 7 0 q3.5 4 7 0 q3.5 -4 7 0',
    '',
  ][n];
  const mundSvg = n === 3
    ? `<rect x="-13" y="11" width="26" height="11" rx="4" fill="#5a1c18" stroke="${OL}" stroke-width="2.4"/>
       <path d="M-12 16.5 h24 M-6 11.5 v10 M0 11.5 v10 M6 11.5 v10" stroke="#f6ecd2" stroke-width="1.8"/>`
    : stiche(mund);

  const schweiss = n >= 2
    ? `<path d="M30 -22 q5 7 0 11 q-5 -4 0 -11z" fill="#9ad8ff" stroke="${OL}" stroke-width="1.8"/>` +
      (n === 3 ? `<path d="M-33 -14 q5 7 0 11 q-5 -4 0 -11z" fill="#9ad8ff" stroke="${OL}" stroke-width="1.8"/>` : '')
    : '';

  // Glut-Risse, wenn er gleich platzt
  const risse = n === 3
    ? `<g stroke="#ffb02e" stroke-width="2.2" fill="none" stroke-linecap="round" opacity=".95">
        <path d="M-36 8 l7 -2 l4 5 l6 -1"/><path d="M26 22 l5 -6 l6 1"/><path d="M-8 33 l4 -5 l6 2"/></g>
       <g stroke="#fff3c0" stroke-width=".9" fill="none"><path d="M-36 8 l7 -2 l4 5 l6 -1"/><path d="M26 22 l5 -6 l6 1"/></g>` : '';

  const glanz = z.stil === 'blech'
    ? `<path d="M-26 -24 q10 -14 26 -14" stroke="#fffdf0" stroke-width="6" stroke-opacity=".7" fill="none" stroke-linecap="round"/>`
    : `<path d="M-27 -20 q8 -13 22 -15" stroke="#fff4dc" stroke-width="5" stroke-opacity=".45" fill="none" stroke-linecap="round"/>`;

  const inhalt = `
    <defs><clipPath id="bk"><circle r="40"/></clipPath>
      <radialGradient id="bs" cx=".36" cy=".32" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#1a0a04" stop-opacity=".35"/></radialGradient></defs>
    ${lunte}
    <circle r="40" fill="${leder}"/>
    <g clip-path="url(#bk)">
      <path d="M-40 -14 C -20 -22, 20 -22, 40 -14 L40 -40 L-40 -40 Z" fill="${leder2}"/>
      <path d="M-40 30 C -18 20, 18 20, 40 30 L40 44 L-40 44 Z" fill="${leder2}"/>
      <path d="M-40 -14 C -20 -22, 20 -22, 40 -14 M-40 30 C -18 20, 18 20, 40 30 M-28 -18 C -34 2, -34 12, -30 26 M28 -18 C 34 2, 34 12, 30 26" stroke="${naht}" stroke-width="2.4" fill="none"/>
      <circle r="40" fill="url(#bs)"/>
      ${risse}
    </g>
    <circle r="40" fill="none" stroke="${OL}" stroke-width="3.4"/>
    <!-- Schnürung oben -->
    <path d="M-2 -38 v16" stroke="${naht}" stroke-width="4" stroke-linecap="round"/>
    <path d="M-5 -35 l6 3 M-5 -30 l6 3 M-5 -25 l6 3 M1 -35 l-6 3 M1 -30 l-6 3" stroke="#efe2bd" stroke-width="1.8" stroke-linecap="round"/>
    ${glanz}
    ${stiche(brauen)}
    ${augen}
    ${mundSvg}
    ${schweiss}`;

  const vb = '-50 -82 110 132';
  if (z.stil === 'sticker') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="220" height="264"><defs>
      <filter id="st" x="-20%" y="-20%" width="140%" height="140%">
        <feMorphology in="SourceAlpha" operator="dilate" radius="4.5" result="d"/>
        <feFlood flood-color="#fffdf6"/><feComposite in2="d" operator="in" result="rand"/>
        <feGaussianBlur in="d" stdDeviation="2" result="b"/><feOffset in="b" dx="2" dy="3" result="bo"/>
        <feFlood flood-color="#3a2a10" flood-opacity=".35"/><feComposite in2="bo" operator="in" result="sch"/>
        <feMerge><feMergeNode in="sch"/><feMergeNode in="rand"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
      <g filter="url(#st)">${inhalt}</g></svg>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="220" height="264">${inhalt}</svg>`;
}

// Funke an der Luntenspitze, als eigene Textur (Phaser lässt ihn flackern)
export function funkeSVG(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-20 -20 40 40" width="80" height="80">
    <defs><radialGradient id="g"><stop offset="0" stop-color="#fffbe6"/><stop offset=".35" stop-color="#ffd23a"/><stop offset=".7" stop-color="#ff7a1a" stop-opacity=".6"/><stop offset="1" stop-color="#ff4a00" stop-opacity="0"/></radialGradient></defs>
    <circle r="19" fill="url(#g)"/>
    <path d="M0 -16 L3 -4 L15 -6 L5 2 L11 13 L0 6 L-11 13 L-5 2 L-15 -6 L-3 -4 Z" fill="#fff3b0"/>
  </svg>`;
}
