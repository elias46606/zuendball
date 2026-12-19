// Kurzfilme für TikTok mit unseren Figuren und dem Ball (360×640 CSS-Pixel, aufgenommen mit 3facher Dichte = 1080×1920).
// Bild für Bild: window.zeige(t) stellt den Zeitpunkt t (Sekunden) her, window.ton() rendert den Ton als WAV (base64).
// /tools/tiktok/film.html?szene=neuer|igor
import '@fontsource/atkinson-hyperlegible-next/800.css';
import '@fontsource/alfa-slab-one';
import { ballSVG } from '../../src/art/ball';
import { figurSVG, type Aussehen, type Pose } from '../../src/art/figure';
import { FIGUREN } from '../../src/spiel/kader';
import { SZENEN, type Szene } from './szenen';

const q = new URLSearchParams(location.search);
const S: Szene = SZENEN[q.get('szene') ?? 'neuer'];

// ---------- Hilfen ----------
const klemm = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lin = (t: number, a: number, b: number) => klemm((t - a) / (b - a));
const sanft = (x: number) => x * x * (3 - 2 * x);
const raus = (x: number) => 1 - Math.pow(1 - x, 3);
const feder = (x: number) => (x >= 1 ? 1 : 1 - Math.pow(2, -9 * x) * Math.cos(x * 9)); // federt beim Reinkommen
const mix = (a: number, b: number, x: number) => a + (b - a) * x;
function zufall(n: number) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

// Figuren: Breite in Pixeln bei Maßstab 1; Bild 128×186 Einheiten, Füße bei 172/186 der Höhe
const FB = 124, FH = FB * 186 / 128, FUSS = 172 / 186;
const BALL = 62; // Ballbreite bei Maßstab 1 (Bild 110×132 Einheiten, Mitte bei 50/110, 82/132)

const css = `
  :root { --ol: #2b1b14; --tafel: #1d4f30; --kreide: #f5e7b8; --rot: #c62f2b; --gruen: #2e8b45; --blau: #2c4f9e; }
  html, body { margin: 0; width: 360px; height: 640px; overflow: hidden; background: #000; }
  body { position: relative; font-family: 'Atkinson Hyperlegible Next', sans-serif; color: var(--kreide); }
  #welt { position: absolute; left: 0; top: 0; width: 360px; height: 640px; transform-origin: 0 0; }
  .grund { position: absolute; left: -40px; top: -60px; width: 440px; height: 782px; background: url(/bg/a2.jpg) center/cover; }
  .fig, .ball, .teil { position: absolute; left: 0; top: 0; transform-origin: 50% 92.5%; will-change: transform; }
  .ball { transform-origin: 45.5% 62%; }
  .schatten { position: absolute; width: 70px; height: 16px; border-radius: 50%; background: rgba(20,30,10,.32); }
  .blase { position: absolute; left: 0; top: 0; transform-origin: 50% 100%; background: #fffdf6; color: var(--ol); border: 3px solid var(--ol);
           border-radius: 14px; box-shadow: 0 4px 0 var(--ol); padding: 6px 12px 7px; font-weight: 800; font-size: 24px; line-height: 1.1; white-space: nowrap; }
  .blase::after { content: ''; position: absolute; left: calc(50% - 9px); bottom: -14px; border: 9px solid transparent; border-top: 12px solid var(--ol); border-bottom: 0; }
  .blase::before { content: ''; position: absolute; left: calc(50% - 6px); bottom: -8px; border: 6px solid transparent; border-top: 8px solid #fffdf6; border-bottom: 0; z-index: 1; }
  .marke { position: absolute; left: 0; top: 0; transform-origin: 50% 50%; font: 400 19px/1 'Alfa Slab One', serif; color: #fff; border: 3px solid var(--ol);
           border-radius: 9px; padding: 5px 10px 6px; box-shadow: 0 3px 0 var(--ol); white-space: nowrap; }
  .marke.passt { background: var(--gruen); } .marke.doppelt { background: var(--rot); } .marke.steil { background: var(--blau); } .marke.frage { background: #8a5a33; }
  .marke small { display: block; font: 800 15px/1.2 'Atkinson Hyperlegible Next', sans-serif; margin-top: 2px; text-align: center; }
  .rauch { position: absolute; left: 0; top: 0; border-radius: 50%; background: radial-gradient(circle at 40% 35%, #d8d2c4, #8d877b 75%); border: 3px solid rgba(43,27,20,.45); }
  .funke { position: absolute; left: 0; top: 0; width: 12px; height: 12px; border-radius: 50%; background: radial-gradient(#fffbe6, #ffd23a 45%, #ff7a1a 75%, transparent); }
  .leder { position: absolute; left: 0; top: 0; width: 18px; height: 12px; background: #b0582a; border: 2.5px solid var(--ol); border-radius: 3px 8px 4px 9px; }
  #tafel { position: absolute; left: 18px; right: 18px; top: 58px; background: var(--tafel); border: 4px solid var(--ol); border-radius: 10px;
           box-shadow: 0 5px 0 var(--ol), inset 0 0 0 3px #8a5a33; padding: 10px 16px 12px; font-weight: 800; font-size: 25px; line-height: 1.17; color: #fff8e6; text-align: center; }
  #tafel .klein { display: block; font-size: 15px; color: var(--kreide); opacity: .85; margin-bottom: 4px; }
  #knall { position: absolute; left: 0; right: 0; top: 232px; text-align: center; font: 400 64px/1 'Alfa Slab One', serif; color: #fff;
           -webkit-text-stroke: 3px var(--ol); text-shadow: 0 6px 0 var(--ol), 0 10px 24px rgba(0,0,0,.4); }
  #blitz { position: absolute; inset: 0; background: #fff6d6; pointer-events: none; }
  #pointe { position: absolute; left: 16px; right: 16px; top: 200px; text-align: center; padding: 12px 10px 16px; border-radius: 8px; background: rgba(18,36,20,.66); font: 400 36px/1.12 'Alfa Slab One', serif; color: #fff;
            -webkit-text-stroke: 2px var(--ol); text-shadow: 0 5px 0 var(--ol); }
  #ende { position: absolute; inset: 0; }
  #ende .grund2 { position: absolute; inset: -20px; background: url(/bg/a2.jpg) center/cover; filter: blur(4px) brightness(.55); }
  #ende .mitte { position: absolute; left: 22px; right: 22px; top: 150px; display: flex; flex-direction: column; align-items: center; gap: 16px; }
  #ende .titel { font: 400 60px/1 'Alfa Slab One', serif; -webkit-text-stroke: 2px var(--ol); text-shadow: 0 6px 0 var(--ol); }
  #ende .zeile { font: 400 27px/1.15 'Alfa Slab One', serif; text-align: center; color: #fff; -webkit-text-stroke: 1.2px var(--ol); text-shadow: 0 4px 0 var(--ol); }
  #ende .stempel { font: 400 26px 'Alfa Slab One', serif; color: #fff; background: var(--rot); border: 3px solid var(--ol); border-radius: 10px; padding: 6px 16px 8px; box-shadow: 0 4px 0 var(--ol); }
  #ende .eb { width: 150px; }
`;
document.head.insertAdjacentHTML('beforeend', `<style>${css}</style>`);

// ---------- Bühne aufbauen ----------
const welt = document.createElement('div'); welt.id = 'welt';
welt.innerHTML = '<div class="grund"></div>';
document.body.append(welt);
const el = <T extends HTMLElement>(html: string, eltern: HTMLElement = welt): T => {
  const d = document.createElement('div'); d.innerHTML = html.trim(); const e = d.firstElementChild as T; eltern.append(e); return e;
};

const svgUrl = (s: string) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
const cache = new Map<string, HTMLImageElement>();
const warten: Promise<unknown>[] = [];
function bildUrl(key: string, mach: () => string) {
  let i = cache.get(key);
  if (!i) { i = new Image(); i.src = svgUrl(mach()); cache.set(key, i); warten.push(i.decode().catch(() => {})); }
  return i.src;
}

const figs = S.leute.map((p) => {
  const schatten = el<HTMLDivElement>('<div class="schatten"></div>');
  const img = el<HTMLImageElement>('<img class="fig">');
  img.style.width = FB + 'px';
  return { p, a: FIGUREN[p.figur] as Aussehen, img, schatten };
});
const ballImg = el<HTMLImageElement>('<img class="ball">'); ballImg.style.width = BALL + 'px';
const blasen = S.sprueche.map((s) => {
  const b = el<HTMLDivElement>(`<div class="blase">${s.text}</div>`);
  const m = s.marke ? el<HTMLDivElement>(`<div class="marke ${s.marke.art}">${s.marke.text}${s.marke.klein ? `<small>${s.marke.klein}</small>` : ''}</div>`) : null;
  return { s, b, m };
});
const rauch = Array.from({ length: 11 }, () => el<HTMLDivElement>('<div class="rauch"></div>'));
const funken = Array.from({ length: 16 }, () => el<HTMLDivElement>('<div class="funke"></div>'));
const leder = Array.from({ length: 6 }, () => el<HTMLDivElement>('<div class="leder"></div>'));

const tafel = el<HTMLDivElement>(`<div id="tafel"><span class="klein">${S.stufe}</span>${S.frage}</div>`, document.body);
const knall = el<HTMLDivElement>('<div id="knall">KNALL!</div>', document.body);
const pointe = el<HTMLDivElement>(`<div id="pointe">${S.pointe.text}</div>`, document.body);
const blitz = el<HTMLDivElement>('<div id="blitz"></div>', document.body);
const ende = el<HTMLDivElement>(`<div id="ende"><div class="grund2"></div><div class="mitte">
  <img class="eb" src="${svgUrl(ballSVG({ nerv: 2, stil: 'kreis', lunte: 0.45, blick: 0.3, blickY: -0.4 }))}">
  <div class="titel">Zündball</div><div class="zeile">${S.ende}</div><div class="stempel">Link in Bio</div></div></div>`, document.body);

// ---------- Zustand zum Zeitpunkt t ----------
const fussBall = (i: number) => { const p = S.leute[i]; return { x: p.x + (p.x < 180 ? 30 : -30) * p.s, y: p.y - 6 * p.s }; };

function wo(t: number) {
  // Wer hat den Ball, und fliegt er gerade?
  let halter = S.start, flug: (typeof S.paesse)[number] | null = null;
  for (const p of S.paesse) {
    if (t >= p.t1) halter = p.nach;
    else if (t >= p.t0) { flug = p; break; }
  }
  return { halter, flug };
}

function nerv(t: number): 0 | 1 | 2 | 3 {
  let n = 1; for (const [ab, w] of S.nerv) if (t >= ab) n = w; return n as 0 | 1 | 2 | 3;
}

function pose(i: number, t: number): Pose {
  if (t >= S.knall && i === S.opfer) return 'umfallen';
  if (t >= S.knall + 0.5) return 'jubeln';
  const { halter, flug } = wo(t);
  if (flug && flug.von === i && t < flug.t0 + 0.25) return 'passen';
  if (flug && flug.nach === i && t > flug.t1 - 0.25) return 'annehmen';
  for (const [a, b, w, p] of S.posen) if (w === i && t >= a && t < b) return p;
  if (!flug && halter === i) return 'annehmen';
  return 'stehen';
}

function kamera(t: number) {
  // Schlüsselbilder [ab t, Maßstab, Blickpunkt x, y, Fahrtdauer]: ab t in Fahrtdauer (Standard 0,5 s) dorthin
  const k = S.kamera;
  let c = { s: k[0][1], fx: k[0][2], fy: k[0][3] };
  for (let j = 1; j < k.length && t >= k[j][0]; j++) {
    const x = sanft(lin(t, k[j][0], k[j][0] + (k[j][4] ?? 0.5)));
    c = { s: mix(c.s, k[j][1], x), fx: mix(c.fx, k[j][2], x), fy: mix(c.fy, k[j][3], x) };
  }
  return c;
}

function zeige(t: number) {
  const n = nerv(t);
  const { halter, flug } = wo(t);
  const kn = t - S.knall; // Zeit seit dem Knall
  // Zeitlupe nach dem Knall wie im Spiel (Figur fliegt)
  const zl = kn > 0 ? Math.min(kn, 0.25) + Math.max(0, kn - 0.25) * 0.45 : 0;

  // Kamera mit Wackeln
  const k = kamera(t);
  const wack = kn > 0 && kn < 0.7 ? (1 - kn / 0.7) * 9 : n >= 3 && t < S.knall ? 1.2 : 0;
  const wx = (zufall(Math.floor(t * 30)) - 0.5) * 2 * wack, wy = (zufall(Math.floor(t * 30) + 7) - 0.5) * 2 * wack;
  // Blickpunkt (fx, fy) wandert beim Reinzoomen zur Bildmitte (180, 330)
  const z = klemm((k.s - 1) / 0.4);
  const tx = mix(k.fx, 180, z) - k.fx * k.s + wx, ty = mix(k.fy, 330, z) - k.fy * k.s + wy;
  welt.style.transform = `translate(${tx}px, ${ty}px) scale(${k.s})`;
  // waagrecht im sichtbaren Bild halten (Weltkoordinaten bei aktueller Kamera)
  const imBild = (x: number, w: number) => klemm(x, (8 - tx) / k.s, (352 - tx) / k.s - w);

  // Ball
  let bx: number, by: number, rot = 0;
  if (flug) {
    const x = (t - flug.t0) / (flug.t1 - flug.t0), a = fussBall(flug.von), b = fussBall(flug.nach);
    bx = mix(a.x, b.x, x); by = mix(a.y, b.y, x) - Math.sin(Math.PI * x) * (flug.steil ? 170 : 80);
    rot = x * (flug.steil ? 720 : 360) * Math.sign(b.x - a.x || 1);
  } else { const f = fussBall(halter); bx = f.x; by = f.y; }
  const bs = flug ? mix(S.leute[flug.von].s, S.leute[flug.nach].s, (t - flug.t0) / (flug.t1 - flug.t0)) : S.leute[halter].s;
  const zit = n >= 2 && !flug && kn < 0 ? (n - 1) * 1.3 : 0;
  const jx = (zufall(t * 61) - 0.5) * 2 * zit, jy = (zufall(t * 53 + 3) - 0.5) * 2 * zit;
  const pump = n >= 3 && kn < 0 ? 1 + 0.06 * Math.sin(t * 22) + 0.08 * lin(t, S.knall - 1.2, S.knall) : 1;
  const lunte = klemm(1 - t / S.knall * 0.9, 0.05, 1);
  ballImg.src = bildUrl(`b${n}-${Math.round(lunte * 20)}`, () => ballSVG({ nerv: n, stil: 'kreis', lunte: Math.round(lunte * 20) / 20, blick: 0.2, blickY: -0.3 }));
  const bw = BALL * bs * pump;
  ballImg.style.width = BALL + 'px';
  ballImg.style.transform = `translate(${bx - BALL * 0.455 + jx}px, ${by - BALL * 132 / 110 * 0.62 + jy}px) scale(${bw / BALL}) rotate(${rot}deg)`;
  ballImg.style.filter = n >= 3 ? `drop-shadow(0 0 ${10 + 6 * Math.sin(t * 18)}px rgba(255,110,20,.9))` : n === 2 ? 'drop-shadow(0 0 6px rgba(255,150,40,.6))' : 'none';
  ballImg.style.opacity = kn >= 0 ? '0' : '1';

  // Figuren (Reihenfolge nach Tiefe: hinten zuerst)
  figs.forEach((f, i) => {
    const ps = pose(i, t);
    const zielX = flug ? bx : fussBall(halter).x;
    const blick = klemm((zielX - f.p.x) / 90, -1, 1);
    const bq = Math.round(blick * 4) / 4;
    f.img.src = bildUrl(`f${i}-${ps}-${bq}`, () => figurSVG(f.a, { pose: ps, ansicht: 'vorne', stil: 'kreis', blick: bq }));
    let x = f.p.x, y = f.p.y, dreh = 0, sk = f.p.s;
    const wipp = ps === 'jubeln' ? Math.abs(Math.sin(t * 9 + i)) * -10 : Math.sin(t * 2.4 + i * 1.7) * 1.2;
    if (i === S.opfer && kn > 0) {
      // fliegt wie im Spiel: Bogen, Drehung, kleiner werden
      const x1 = klemm(zl / 1.0);
      const r = f.p.x < 180 ? -1 : 1;
      x += r * 120 * x1; y += -Math.sin(Math.PI * x1 * 0.9) * 170 + x1 * 30; dreh = r * 540 * x1; sk *= 1 - 0.3 * x1;
    }
    const zitter = ps === 'panik' ? (zufall(t * 40 + i) - 0.5) * 3 : 0;
    f.img.style.transform = `translate(${x - FB / 2 + zitter}px, ${y - FH * FUSS + wipp}px) scale(${sk}) rotate(${dreh}deg)`;
    f.img.style.zIndex = String(Math.round(f.p.y));
    f.schatten.style.transform = `translate(${f.p.x - 35}px, ${f.p.y - 8}px) scale(${f.p.s * (i === S.opfer && kn > 0 ? 0.6 : 1)})`;
    f.schatten.style.zIndex = '1';
  });
  ballImg.style.zIndex = flug || kn > 0 ? '999' : String(Math.round(S.leute[halter].y) + 1);

  // Sprechblasen und Marken
  for (const { s, b, m } of blasen) {
    const p = S.leute[s.wer];
    const an = lin(t, s.t0, s.t0 + 0.3), aus = 1 - lin(t, s.t1 - 0.15, s.t1);
    const v = Math.min(feder(an), aus);
    const kopf = p.y - FH * p.s * FUSS * 0.98;
    const w = b.offsetWidth, h = b.offsetHeight;
    const x = imBild(p.x - w / 2, w), y = kopf - h - 14;
    b.style.transform = `translate(${x}px, ${y}px) scale(${Math.max(0.001, v)})`;
    b.style.opacity = v > 0.01 ? '1' : '0';
    b.style.zIndex = '1000';
    if (m && s.marke) {
      const mv = Math.min(feder(lin(t, s.marke.t, s.marke.t + 0.3)), aus);
      const mw = m.offsetWidth;
      m.style.transform = `translate(${imBild(p.x < 180 ? x + w - 18 : x - mw + 18, mw)}px, ${y - m.offsetHeight + 14}px) scale(${Math.max(0.001, mv)}) rotate(${-6 + 3 * zufall(s.t0)}deg)`;
      m.style.opacity = mv > 0.01 ? '1' : '0';
      m.style.zIndex = '1001';
    }
  }

  // Knall: Rauch, Funken, Lederfetzen
  const bp = fussBall(S.opfer);
  rauch.forEach((r, j) => {
    const x = lin(zl, 0, 1.4), wi = (j / rauch.length) * Math.PI * 2;
    const d = 14 + 70 * raus(x) * (0.6 + zufall(j) * 0.6), gr = (20 + 26 * zufall(j + 5)) * (0.5 + raus(x));
    r.style.width = r.style.height = gr + 'px';
    r.style.transform = `translate(${bp.x + Math.cos(wi) * d - gr / 2}px, ${bp.y - 30 + Math.sin(wi) * d * 0.7 - gr / 2 - 40 * x}px)`;
    r.style.opacity = kn > 0 ? String(0.85 * (1 - lin(zl, 0.4, 1.1))) : '0';
    r.style.zIndex = '1002';
  });
  funken.forEach((f, j) => {
    const wi = -Math.PI * (0.05 + 0.9 * zufall(j + 20)), v = 140 + 160 * zufall(j + 40), x = lin(zl, 0, 0.8);
    f.style.transform = `translate(${bp.x + Math.cos(wi) * v * x}px, ${bp.y - 20 + Math.sin(wi) * v * x + 200 * x * x}px)`;
    f.style.opacity = kn > 0 ? String(1 - x) : '0'; f.style.zIndex = '1003';
  });
  leder.forEach((l, j) => {
    const wi = -Math.PI * (0.1 + 0.8 * zufall(j + 60)), v = 200 + 120 * zufall(j + 70), x = lin(zl, 0, 1.2);
    l.style.transform = `translate(${bp.x + Math.cos(wi) * v * x}px, ${bp.y - 20 + Math.sin(wi) * v * x + 420 * x * x}px) rotate(${x * 600 * (j % 2 ? 1 : -1)}deg)`;
    l.style.opacity = kn > 0 && x < 1 ? '1' : '0'; l.style.zIndex = '1003';
  });

  // Tafel, Knall-Schrift, Pointe, Blitz, Abspann
  const tin = feder(lin(t, 0, 0.35));
  tafel.style.transform = `translateY(${(1 - tin) * -170}px)`;
  tafel.style.opacity = String(1 - lin(t, S.pointe.t - 0.2, S.pointe.t));
  const kv = kn > 0 ? feder(lin(kn, 0, 0.3)) * (1 - lin(kn, 0.9, 1.1)) : 0;
  knall.style.transform = `scale(${Math.max(0.001, kv * 1.1)}) rotate(${-5 + 3 * Math.sin(kn * 30) * (1 - lin(kn, 0, 0.5))}deg)`;
  knall.style.opacity = kv > 0.01 ? '1' : '0';
  const pv = feder(lin(t, S.pointe.t, S.pointe.t + 0.35)) * (1 - lin(t, S.endeT - 0.2, S.endeT));
  pointe.style.transform = `scale(${Math.max(0.001, pv)}) rotate(-3deg)`; pointe.style.opacity = pv > 0.01 ? '1' : '0';
  blitz.style.opacity = kn > 0 ? String(1 - lin(kn, 0.02, 0.18)) : '0';
  const ev = lin(t, S.endeT, S.endeT + 0.3);
  ende.style.opacity = String(ev);
  const kinder = ende.querySelectorAll<HTMLElement>('.mitte > *');
  kinder.forEach((c, j) => { const x = feder(lin(t, S.endeT + 0.1 + j * 0.18, S.endeT + 0.45 + j * 0.18)); c.style.transform = `translateY(${(1 - x) * 30}px) scale(${0.8 + 0.2 * x})`; c.style.opacity = String(x); });
  (kinder[0] as HTMLElement).style.transform += ` rotate(${Math.sin(t * 40) * 2}deg)`;
  return Promise.all(warten.splice(0));
}

// ---------- Ton (gleiche Rezepte wie src/spiel/ton.ts, aber offline gerendert) ----------
async function ton(): Promise<string> {
  const rate = 44100, dauer = S.dauer;
  const ctx = new OfflineAudioContext(2, Math.ceil(rate * dauer), rate);
  const haupt = ctx.createGain(); haupt.gain.value = 0.9;
  const comp = ctx.createDynamicsCompressor(); haupt.connect(comp).connect(ctx.destination);
  const rb = ctx.createBuffer(1, rate * 2, rate); const d = rb.getChannelData(0);
  let sd = 1; for (let i = 0; i < d.length; i++) { sd = (sd * 16807) % 2147483647; d[i] = (sd / 2147483647) * 2 - 1; }
  const huell = (g: GainNode, t: number, a: number, peak: number, du: number) => {
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + du);
  };
  const osz = (t: number, freq: number, typ: OscillatorType, du: number, laut: number, bis?: number) => {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = typ; o.frequency.setValueAtTime(freq, t);
    if (bis) o.frequency.exponentialRampToValueAtTime(bis, t + du);
    huell(g, t, 0.005, laut, du); o.connect(g).connect(haupt); o.start(t); o.stop(t + du + 0.05);
  };
  const rau = (t: number, du: number, laut: number, filter: BiquadFilterType, f1: number, f2?: number, qq = 1, a = 0.004) => {
    const s = ctx.createBufferSource(); s.buffer = rb; const f = ctx.createBiquadFilter(); f.type = filter; f.Q.value = qq;
    f.frequency.setValueAtTime(f1, t); if (f2) f.frequency.exponentialRampToValueAtTime(f2, t + du);
    const g = ctx.createGain(); huell(g, t, a, laut, du); s.connect(f).connect(g).connect(haupt); s.start(t, zufall(t) * 1.5); s.stop(t + du + a + 0.05);
  };
  const T: Record<string, (t: number) => void> = {
    tick: (t) => { const n = nerv(t); rau(t, 0.03, 0.22 + n * 0.06, 'bandpass', 2400 + n * 300, undefined, 6); },
    kick: (t) => { osz(t, 140, 'sine', 0.16, 0.9, 45); rau(t, 0.05, 0.35, 'lowpass', 1800); },
    flug: (t) => rau(t, 0.32, 0.22, 'bandpass', 700, 1600, 2),
    steilflug: (t) => rau(t, 0.6, 0.26, 'bandpass', 500, 2600, 2),
    annahme: (t) => { osz(t, 110, 'sine', 0.1, 0.5, 70); rau(t, 0.04, 0.2, 'lowpass', 900); },
    richtig: (t) => { osz(t, 660, 'triangle', 0.12, 0.28); osz(t + 0.07, 990, 'triangle', 0.16, 0.25); },
    steil: (t) => { osz(t, 500, 'sine', 0.38, 0.25, 1500); osz(t + 0.36, 1500, 'triangle', 0.14, 0.2); },
    doppelt: (t) => { osz(t, 220, 'square', 0.09, 0.14, 180); osz(t + 0.11, 180, 'square', 0.14, 0.14, 140); },
    tafel: (t) => { osz(t, 90, 'sine', 0.22, 0.7, 40); rau(t, 0.08, 0.3, 'lowpass', 900); },
    knall: (t) => { rau(t, 1.6, 1.0, 'lowpass', 2400, 120, 0.7, 0.002); rau(t, 0.25, 0.7, 'highpass', 1200, undefined, 0.5); osz(t, 90, 'sine', 1.1, 1.0, 28); osz(t + 0.02, 55, 'triangle', 1.3, 0.6, 25); },
    herz: (t) => { osz(t, 900, 'sine', 0.12, 0.3, 220); rau(t, 0.06, 0.2, 'highpass', 3000); },
    jubel: (t) => { rau(t, 1.8, 0.35, 'bandpass', 900, 1400, 0.6, 0.4); for (let i = 0; i < 4; i++) osz(t + 0.2 + i * 0.28, 1800 + zufall(t + i) * 900, 'sine', 0.18, 0.08, 2600); },
    ende: (t) => [523, 659, 784, 1046].forEach((f, i) => osz(t + i * 0.12, f, 'triangle', 0.22, 0.22)),
    stille: () => {},
  };
  // Ereignisse aus der Szene
  for (const p of S.paesse) { T.kick(p.t0); T[p.steil ? 'steilflug' : 'flug'](p.t0 + 0.02); T.annahme(p.t1); }
  for (const s of S.sprueche) if (s.marke) T[s.marke.art === 'passt' ? 'richtig' : s.marke.art === 'steil' ? 'steil' : s.marke.art === 'doppelt' ? 'doppelt' : 'stille'](s.marke.t);
  T.tafel(0.05);
  T.knall(S.knall); T.herz(S.knall + 0.35); T.jubel(S.knall + 0.6); T.ende(S.endeT + 0.2);
  // Ticken: wird schneller, je näher der Knall
  for (let t = 0.3; t < S.knall - 0.05;) { T.tick(t); const x = t / S.knall; t += mix(0.5, 0.1, Math.pow(x, 1.4)); }
  // Zischen der Lunte
  const zs = ctx.createBufferSource(); zs.buffer = rb; zs.loop = true;
  const zf = ctx.createBiquadFilter(); zf.type = 'highpass'; zf.frequency.setValueAtTime(4200, 0); zf.frequency.linearRampToValueAtTime(2000, S.knall);
  const zg = ctx.createGain(); zg.gain.setValueAtTime(0.0001, 0); zg.gain.linearRampToValueAtTime(0.012, 0.4); zg.gain.linearRampToValueAtTime(0.05, S.knall - 0.02); zg.gain.setValueAtTime(0, S.knall);
  zs.connect(zf).connect(zg).connect(haupt); zs.start(0); zs.stop(S.knall + 0.05);

  const buf = await ctx.startRendering();
  // WAV 16 Bit Stereo
  const ch = [buf.getChannelData(0), buf.getChannelData(1)], len = buf.length;
  const ab = new ArrayBuffer(44 + len * 4), v = new DataView(ab);
  const str = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + len * 4, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, len * 4, true);
  for (let i = 0, o = 44; i < len; i++) for (let c = 0; c < 2; c++, o += 2) v.setInt16(o, Math.max(-1, Math.min(1, ch[c][i])) * 0x7fff, true);
  let bin = ''; const u = new Uint8Array(ab); for (let i = 0; i < u.length; i += 0x8000) bin += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(bin);
}

Object.assign(window, { zeige, ton, dauer: S.dauer });
document.fonts.ready.then(() => zeige(0)).then(() => ((window as any).fertig = true));
