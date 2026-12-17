// Spielbericht als Bild (1080×1350, Hochformat für WhatsApp): Lokalzeitung „Kreisbote“, mit Siegerfoto vom Vereinsheim-Tisch.
import type { Bericht } from '../../shared/protokoll';
import { figurSVG, type Aussehen } from '../art/figure';
import { tischSVG, TISCH } from '../art/tisch';

export interface BerichtDaten {
  bericht: Bericht; spruch: string; datum: string;
  /** in Platzierungs-Reihenfolge */
  spieler: { name: string; platz: number; herzen: number; herzenMax: number; aussehen: Aussehen; sieger: boolean }[];
}

const B = 1080, H_MIN = 1350, H_MAX = 2000, R = 64;
const TINTE = '#1d1a16', PAPIER = '#ece5d3', ROT = '#6b2620';
const SLAB = '"Alfa Slab One", Georgia, serif', TEXT = '"Atkinson Hyperlegible Next", system-ui, sans-serif';

function bild(svg: string): Promise<HTMLImageElement> {
  const i = new Image();
  i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  return i.decode().then(() => i);
}

/** Text umbrechen; gibt die Zeilen zurück (höchstens max, letzte mit …). */
function zeilen(c: CanvasRenderingContext2D, text: string, breite: number, max = 99): string[] {
  const woerter = text.split(/\s+/);
  const aus: string[] = [];
  let z = '';
  for (const w of woerter) {
    const t = z ? z + ' ' + w : w;
    if (c.measureText(t).width > breite && z) { aus.push(z); z = w; } else z = t;
  }
  if (z) aus.push(z);
  if (aus.length > max) { const r = aus.slice(0, max); r[max - 1] = r[max - 1].replace(/\s*\S*$/, '') + ' …'; return r; }
  return aus;
}

function herz(c: CanvasRenderingContext2D, x: number, y: number, s: number, voll: boolean) {
  c.save(); c.translate(x, y); c.scale(s, s);
  const p = new Path2D('M0 9 C -14 0 -11 -10 -5 -9 C -2 -9 0 -6 0 -5 C 0 -6 2 -9 5 -9 C 11 -10 14 0 0 9 Z');
  c.fillStyle = voll ? '#c62f2b' : 'rgba(29,26,22,.12)'; c.fill(p);
  c.lineWidth = 2.2; c.strokeStyle = TINTE; c.stroke(p);
  c.restore();
}

export async function berichtBild(d: BerichtDaten): Promise<Blob> {
  await Promise.all([document.fonts.load(`400 40px ${SLAB}`), document.fonts.load(`800 30px ${TEXT}`), document.fonts.load(`700 30px ${TEXT}`)]).catch(() => undefined);
  // Erst groß zeichnen, am Ende auf die benutzte Höhe zuschneiden
  const cv = document.createElement('canvas');
  cv.width = B; cv.height = H_MAX;
  const c = cv.getContext('2d')!;
  c.fillStyle = TINTE; c.textBaseline = 'alphabetic';

  // Zeitungskopf
  c.font = `400 120px ${SLAB}`; c.fillText('Kreisbote', R, 158);
  c.fillRect(R, 184, B - 2 * R, 5); c.fillRect(R, 196, B - 2 * R, 2);
  c.fillStyle = ROT; c.font = `800 32px ${TEXT}`;
  c.fillText(`${d.datum} – Sport: Zündball nach ${d.bericht.runden} ${d.bericht.runden === 1 ? 'Runde' : 'Runden'}`, R, 248);
  c.fillStyle = TINTE;

  // Schlagzeile
  c.font = `400 74px ${SLAB}`;
  let y = 330;
  for (const z of zeilen(c, d.bericht.ueberschrift, B - 2 * R, 3)) { c.fillText(z, R, y); y += 82; }
  y -= 26;
  c.font = `italic 700 32px ${TEXT}`;
  for (const z of zeilen(c, d.spruch, B - 2 * R, 2)) { c.fillText(z, R, y); y += 42; }
  y += 18;

  // Foto: Sieger auf dem Tisch
  const fx = R, fy = y, fw = 470, fh = 430;
  const sieger = d.spieler.filter((s) => s.sieger).slice(0, 3);
  c.fillStyle = '#7fa65a'; c.fillRect(fx, fy, fw, fh);
  c.fillStyle = 'rgba(255,255,255,.09)';
  for (let i = 0; i < 6; i++) if (i % 2) c.fillRect(fx, fy + (i * fh) / 6, fw, fh / 6);
  c.fillStyle = '#b9d4e6'; c.fillRect(fx, fy, fw, 120);
  // Vereinsheim im Hintergrund
  c.fillStyle = '#efe3c8'; c.fillRect(fx + 300, fy + 54, 170, 80);
  c.fillStyle = '#8b3a2e'; c.beginPath(); c.moveTo(fx + 286, fy + 58); c.lineTo(fx + 385, fy + 16); c.lineTo(fx + fw + 4, fy + 58); c.closePath(); c.fill();
  c.fillStyle = '#4b6a7c'; c.fillRect(fx + 320, fy + 76, 30, 26); c.fillRect(fx + 420, fy + 76, 30, 26);
  c.fillStyle = '#6b4a2e'; c.fillRect(fx + 372, fy + 84, 28, 50);
  try {
    const tisch = await bild(tischSVG());
    const tb = 380, th = (tb / TISCH.w) * TISCH.h, tx = fx + (fw - tb) / 2, ty = fy + fh - th - 8;
    const fig = await Promise.all(sieger.map((s) => bild(figurSVG(s.aussehen, { pose: 'jubeln', ansicht: 'vorne', stil: 'kreis', blick: 0 }))));
    c.drawImage(tisch, tx, ty, tb, th);
    const gw = sieger.length > 1 ? 150 : 200, gh = (gw / 128) * 186;
    fig.forEach((im, i) => {
      const cx = fx + fw / 2 + (i - (fig.length - 1) / 2) * 130;
      c.drawImage(im, cx - gw / 2, ty + (TISCH.platteY / TISCH.h) * th - gh * (172 / 186), gw, gh);
    });
  } catch { /* Figuren lassen sich nicht zeichnen: Foto bleibt ohne */ }
  c.strokeStyle = TINTE; c.lineWidth = 4; c.strokeRect(fx, fy, fw, fh);
  c.fillStyle = TINTE; c.font = `italic 700 26px ${TEXT}`;
  const unter = sieger.length ? `Jubel auf dem Vereinsheim-Tisch: ${sieger.map((s) => s.name).join(', ')}` : 'Abpfiff am Vereinsheim';
  let uy = fy + fh + 36;
  for (const z of zeilen(c, unter, fw, 2)) { c.fillText(z, fx, uy); uy += 32; }

  // Rechte Spalte: Ergebnis
  const sx = fx + fw + 40, sw = B - R - sx;
  c.font = `400 40px ${SLAB}`; c.fillText('Ergebnis', sx, fy + 34);
  c.fillRect(sx, fy + 48, sw, 3);
  let ty2 = fy + 98;
  d.spieler.slice(0, 10).forEach((s) => {
    c.font = `400 32px ${SLAB}`; c.fillText(`${s.platz}.`, sx, ty2);
    c.font = `800 32px ${TEXT}`;
    const name = zeilen(c, s.name, sw - 70 - s.herzenMax * 30, 1)[0];
    c.fillText(name, sx + 52, ty2);
    for (let h = 0; h < s.herzenMax; h++) herz(c, B - R - 14 - (s.herzenMax - 1 - h) * 30, ty2 - 12, 1.15, h < s.herzen);
    c.fillStyle = 'rgba(29,26,22,.3)'; c.fillRect(sx, ty2 + 14, sw, 1.5); c.fillStyle = TINTE;
    ty2 += 52;
  });

  // Unten: Spalten
  y = Math.max(uy + 10, ty2 + 10, fy + fh + 90);
  const abschnitte: [string, string, string?][] = [];
  const b = d.bericht;
  if (b.seltenste) abschnitte.push(['Antwort des Tages', `„${b.seltenste.antwort}“ von ${b.seltenste.von}. Darauf kommt etwa 1 von ${b.seltenste.etwa1von}.`, b.seltenste.frage]);
  if (b.peinlich) abschnitte.push(['Szene des Spiels', b.peinlich]);
  if (b.steil) abschnitte.push(['Steilpass-König', `${b.steil.name}, ${b.steil.n}-mal über die Kette.`]);
  if (b.var) abschnitte.push(['Videobeweis', `Der Keller griff ${b.var}-mal ein.`]);
  for (const [kopf, text, klein] of abschnitte) {
    if (y > H_MAX - 300) break;
    c.fillRect(R, y, B - 2 * R, 3);
    c.font = `400 36px ${SLAB}`; c.fillText(kopf, R, y + 46);
    c.font = `700 31px ${TEXT}`;
    let zy = y + 88;
    for (const z of zeilen(c, text, B - 2 * R, 2)) { c.fillText(z, R, zy); zy += 40; }
    if (klein) { c.font = `700 26px ${TEXT}`; c.fillStyle = '#4a4038'; c.fillText(zeilen(c, klein, B - 2 * R, 1)[0], R, zy); c.fillStyle = TINTE; zy += 34; }
    y = zy + 12;
  }
  // Fuß
  const H = Math.min(H_MAX, Math.max(H_MIN, y + 110));
  c.fillRect(R, H - 82, B - 2 * R, 2);
  c.font = `800 28px ${TEXT}`; c.fillText('Zündball – das Fußball-Partyspiel für die Kabine', R, H - 40);
  // Auf Papier setzen (Papier mit feinem Raster unter die Zeichnung)
  const aus = document.createElement('canvas');
  aus.width = B; aus.height = H;
  const a = aus.getContext('2d')!;
  a.fillStyle = PAPIER; a.fillRect(0, 0, B, H);
  a.fillStyle = 'rgba(60,45,30,.07)';
  for (let yy = 0; yy < H; yy += 6) for (let x = (yy / 6) % 2 ? 3 : 0; x < B; x += 6) a.fillRect(x, yy, 1.6, 1.6);
  a.drawImage(cv, 0, 0);
  return new Promise((ok, fehl) => aus.toBlob((x) => (x ? ok(x) : fehl(new Error('Bild'))), 'image/png'));
}
