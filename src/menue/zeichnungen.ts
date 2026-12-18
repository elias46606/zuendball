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

// ---------- Etappe 5: Pokale für die Vitrine und die Tabelle ----------
const GOLD = '#e0a93a', GOLD_D = '#a8721c', SILBER = '#cfd6dc', SILBER_D = '#8b97a1';

/** Henkelpokal (Wochenpokal). leer = nur Kreide-Umriss (noch nicht gewonnen) */
export const pokal = (leer = false, farbe = GOLD, dunkel = GOLD_D) => {
  const f = leer ? 'none' : farbe, s = leer ? '#f5e7b8' : OL, d = leer ? '6 5' : '';
  return `<svg viewBox="0 0 80 96" aria-hidden="true">
  <path d="M20 12 C4 12 4 40 24 42 M60 12 C76 12 76 40 56 42" fill="none" stroke="${s}" stroke-width="5" stroke-dasharray="${d}"/>
  <path d="M16 8 H64 C64 34 56 48 40 50 C24 48 16 34 16 8 Z" fill="${f}" stroke="${s}" stroke-width="3.4" stroke-linejoin="round" stroke-dasharray="${d}"/>
  ${leer ? '' : `<path d="M24 14 C24 30 28 40 36 44" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="4" stroke-linecap="round"/><path d="M52 14 C52 28 50 38 44 44" fill="none" stroke="${dunkel}" stroke-width="3" stroke-linecap="round" opacity=".6"/>`}
  <path d="M34 50 H46 L44 64 H36 Z" fill="${f}" stroke="${s}" stroke-width="3" stroke-dasharray="${d}"/>
  <rect x="22" y="64" width="36" height="10" rx="2" fill="${leer ? 'none' : '#5e3a1f'}" stroke="${s}" stroke-width="3" stroke-dasharray="${d}"/>
  <rect x="16" y="74" width="48" height="16" rx="3" fill="${leer ? 'none' : '#8a5a33'}" stroke="${s}" stroke-width="3" stroke-dasharray="${d}"/>
  ${leer ? '' : `<rect x="26" y="78" width="28" height="8" rx="1" fill="${farbe}" stroke="${OL}" stroke-width="1.6"/>`}</svg>`;
};

/** Meisterschale (Monatsmeister) */
export const schale = (leer = false) => {
  const s = leer ? '#f5e7b8' : OL, d = leer ? '6 5' : '';
  return `<svg viewBox="0 0 96 96" aria-hidden="true">
  <ellipse cx="48" cy="54" rx="42" ry="34" fill="${leer ? 'none' : SILBER}" stroke="${s}" stroke-width="3.4" stroke-dasharray="${d}"/>
  <ellipse cx="48" cy="54" rx="30" ry="24" fill="${leer ? 'none' : '#e9eef2'}" stroke="${leer ? s : SILBER_D}" stroke-width="2.4" stroke-dasharray="${d}"/>
  ${leer ? '' : `<ellipse cx="48" cy="54" rx="13" ry="10" fill="${GOLD}" stroke="${OL}" stroke-width="2.4"/>
  ${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const w = (i / 8) * Math.PI * 2; return `<circle cx="${(48 + Math.cos(w) * 36).toFixed(1)}" cy="${(54 + Math.sin(w) * 29).toFixed(1)}" r="2.6" fill="${GOLD}" stroke="${OL}" stroke-width="1.2"/>`; }).join('')}
  <path d="M18 42 C24 30 36 24 50 23" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".7"/>`}</svg>`;
};

/** Wimpel mit Schrift (Seltenheits-Wimpel, Welt-Wimpel). farbe = Stoff */
export const wimpel = (text: string, farbe = '#c62f2b', leer = false) => {
  const s = leer ? '#f5e7b8' : OL, d = leer ? '6 5' : '';
  return `<svg viewBox="0 0 80 100" aria-hidden="true">
  <path d="M10 6 V96" stroke="${leer ? s : '#5e3a1f'}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${d}"/>
  <path d="M12 10 H72 L42 84 Z" fill="${leer ? 'none' : farbe}" stroke="${s}" stroke-width="3.2" stroke-linejoin="round" stroke-dasharray="${d}"/>
  ${leer ? '' : `<path d="M16 16 H66" stroke="#f5e7b8" stroke-width="3"/><path d="M14 10 L18 4 L22 10 L26 4 L30 10 L34 4 L38 10 L42 4 L46 10 L50 4 L54 10 L58 4 L62 10 L66 4 L70 10" fill="none" stroke="#f5e7b8" stroke-width="2"/>
  <text x="42" y="40" text-anchor="middle" font-family="Alfa Slab One, serif" font-size="13" fill="#f5e7b8" stroke="${OL}" stroke-width=".6">${text}</text>`}</svg>`;
};

/** Medaille am Band (Serie) */
export const medaille = (text: string, leer = false) => {
  const s = leer ? '#f5e7b8' : OL, d = leer ? '6 5' : '';
  return `<svg viewBox="0 0 80 100" aria-hidden="true">
  <path d="M22 4 L40 46 L58 4" fill="none" stroke="${s}" stroke-width="3" stroke-dasharray="${d}"/>
  ${leer ? '' : `<path d="M24 4 H36 L46 34 L40 46 Z" fill="#2c4f9e" stroke="${OL}" stroke-width="2.6"/><path d="M56 4 H44 L34 34 L40 46 Z" fill="#c62f2b" stroke="${OL}" stroke-width="2.6"/>`}
  <circle cx="40" cy="66" r="26" fill="${leer ? 'none' : GOLD}" stroke="${s}" stroke-width="3.4" stroke-dasharray="${d}"/>
  ${leer ? '' : `<circle cx="40" cy="66" r="19" fill="none" stroke="${GOLD_D}" stroke-width="2"/>
  <text x="40" y="73" text-anchor="middle" font-family="Alfa Slab One, serif" font-size="20" fill="${OL}">${text}</text>`}</svg>`;
};

/** Schaukasten-Symbol für die Leiste unten */
export const schaukasten = () => `<svg viewBox="0 0 48 40" aria-hidden="true">
  <rect x="4" y="4" width="40" height="30" rx="2" fill="#8a5a33" stroke="${OL}" stroke-width="3.2"/>
  <rect x="9" y="8" width="30" height="22" fill="#fffdf6" stroke="${OL}" stroke-width="2"/>
  <path d="M13 13 H35 M13 18 H35 M13 23 H30" stroke="${OL}" stroke-width="2" stroke-linecap="round"/>
  <path d="M30 9 L37 29" stroke="rgba(255,255,255,.7)" stroke-width="3"/>
  <path d="M14 34 V38 M34 34 V38" stroke="${OL}" stroke-width="3.2" stroke-linecap="round"/></svg>`;
