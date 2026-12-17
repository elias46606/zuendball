// Kleine Zeichnungen fürs Menü (keine Standard-Icons): Kleiderbügel, Album, Schloss, Tütchen, Stempel, Schal.
const OL = '#2b1b14';

export const buegel = () => `<svg viewBox="0 0 48 40" aria-hidden="true">
  <path d="M24 13 C24 8 30 8 30 4 C30 0 22 0 21 4" fill="none" stroke="${OL}" stroke-width="3.2" stroke-linecap="round"/>
  <path d="M24 13 L4 30 C2 32 3 35 6 35 L42 35 C45 35 46 32 44 30 Z" fill="#c9a06a" stroke="${OL}" stroke-width="3.2" stroke-linejoin="round"/>
  <path d="M10 31 L38 31" stroke="#a37a46" stroke-width="2.2" stroke-linecap="round"/></svg>`;

export const album = () => `<svg viewBox="0 0 48 40" aria-hidden="true">
  <rect x="6" y="4" width="34" height="32" rx="3" fill="#2d6b3e" stroke="${OL}" stroke-width="3.2"/>
  <rect x="6" y="4" width="7" height="32" rx="2" fill="#1d4f30" stroke="${OL}" stroke-width="3.2"/>
  <rect x="18" y="10" width="9" height="11" rx="1.5" fill="#fffdf6" stroke="${OL}" stroke-width="2.2" transform="rotate(-6 22 15)"/>
  <rect x="28" y="13" width="9" height="11" rx="1.5" fill="#f5e7b8" stroke="${OL}" stroke-width="2.2" transform="rotate(5 32 18)"/>
  <path d="M18 29 H36" stroke="#f5e7b8" stroke-width="2.2" stroke-linecap="round"/></svg>`;

export const schloss = () => `<svg viewBox="0 0 24 26" aria-hidden="true">
  <path d="M6.5 12 V8.5 C6.5 2.5 17.5 2.5 17.5 8.5 V12" fill="none" stroke="${OL}" stroke-width="3"/>
  <rect x="3" y="11" width="18" height="13" rx="3" fill="#d7a44a" stroke="${OL}" stroke-width="2.6"/>
  <circle cx="12" cy="16.5" r="2" fill="${OL}"/><path d="M12 17 V20.5" stroke="${OL}" stroke-width="2.2" stroke-linecap="round"/></svg>`;

/** Tütchen: Folienbeutel mit Zackenrand, Ball-Aufdruck. farbe = Tütchenfarbe */
export const tuete = (farbe = '#c62f2b', offen = false) => `<svg viewBox="0 0 80 104" aria-hidden="true">
  ${offen ? '' : `<path d="M8 12 L14 4 L20 12 L26 4 L32 12 L38 4 L44 12 L50 4 L56 12 L62 4 L68 12 L72 6 L72 16 L8 16 Z" fill="${farbe}" stroke="${OL}" stroke-width="3" stroke-linejoin="round"/>`}
  <path d="M8 ${offen ? 20 : 14} L72 ${offen ? 22 : 14} L74 92 C74 98 70 100 66 100 L14 100 C10 100 6 98 6 92 Z" fill="${farbe}" stroke="${OL}" stroke-width="3.2" stroke-linejoin="round"/>
  ${offen ? `<path d="M8 20 L13 15 L18 21 L24 15 L30 22 L36 16 L42 21 L48 15 L54 22 L60 16 L66 22 L72 22" fill="none" stroke="${OL}" stroke-width="3" stroke-linejoin="round"/>` : ''}
  <path d="M14 22 L18 92" stroke="rgba(255,255,255,.35)" stroke-width="5" stroke-linecap="round"/>
  <circle cx="40" cy="56" r="17" fill="#bd7234" stroke="${OL}" stroke-width="3"/>
  <path d="M28 49 C36 53 44 53 52 49 M27 62 C35 58 45 58 53 62 M40 39 V73" stroke="#7a4317" stroke-width="2" fill="none"/>
  <rect x="18" y="80" width="44" height="10" rx="2" fill="#f5e7b8" stroke="${OL}" stroke-width="2.2"/>
  <path d="M23 85 H57" stroke="${OL}" stroke-width="2" stroke-dasharray="3 3"/></svg>`;

/** Runder Vereinsstempel in Stempelblau, leicht schief */
export const stempel = (text: string, winkel = -12) => `<svg viewBox="-30 -30 60 60" aria-hidden="true" style="transform:rotate(${winkel}deg)">
  <circle r="25" fill="none" stroke="#2c4f9e" stroke-width="3" opacity=".88"/>
  <circle r="19" fill="none" stroke="#2c4f9e" stroke-width="1.4" opacity=".8"/>
  <text y="6" text-anchor="middle" font-family="Alfa Slab One, serif" font-size="16" fill="#2c4f9e" opacity=".9">${text}</text>
  <path d="M-15 -12 Q0 -20 15 -12" fill="none" stroke="#2c4f9e" stroke-width="1.4" opacity=".7"/>
  <path d="M-15 13 Q0 21 15 13" fill="none" stroke="#2c4f9e" stroke-width="1.4" opacity=".7"/></svg>`;

/** Fanschal in zwei Vereinsfarben mit Fransen */
export const schal = (f1: string, f2: string) => `<svg viewBox="0 0 120 22" preserveAspectRatio="none" aria-hidden="true">
  <rect x="6" y="2" width="108" height="16" rx="2" fill="${f1}" stroke="${OL}" stroke-width="2.4"/>
  ${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="${12 + i * 18}" y="3.2" width="9" height="13.6" fill="${f2}"/>`).join('')}
  <path d="M6 4 L1 4 M6 8 L1 8 M6 12 L1 12 M6 16 L1 16 M114 4 L119 4 M114 8 L119 8 M114 12 L119 12 M114 16 L119 16" stroke="${OL}" stroke-width="1.8"/></svg>`;

export const pfeilZurueck = () => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4 L7 12 L15 20" fill="none" stroke="${OL}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

export const lautsprecher = () => `<svg viewBox="0 0 28 24" aria-hidden="true"><path d="M3 9 H8 L14 4 V20 L8 15 H3 Z" fill="#f5e7b8" stroke="${OL}" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M18 8 C20 10 20 14 18 16 M21 5 C25 9 25 15 21 19" fill="none" stroke="#f5e7b8" stroke-width="2.4" stroke-linecap="round"/></svg>`;
