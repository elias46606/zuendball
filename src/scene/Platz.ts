// Die Spielszene: Platz, Figuren im Kreis, Ball. Zeigt nur, entscheidet nichts.
import Phaser from 'phaser';
import { figurSVG, ANKER, type Aussehen, type Pose, type Stil } from '../art/figure';
import { ballSVG, funkeSVG } from '../art/ball';

export interface SzeneSpieler {
  id: string; name: string; aussehen: Aussehen; herzen: number; herzenMax: number;
  pose: Pose; ich?: boolean; dran?: boolean;
}

export interface SzeneZustand {
  look: 'a' | 'b' | 'c';
  spieler: SzeneSpieler[];
  nerv: 0 | 1 | 2 | 3;
  lunte: number;
  passVon?: string;           // id: Kreidelinie des letzten Passes
  meldung?: { von: string; text: string; stufe: 'gewoehnlich' | 'selten' | 'extrem' };
  // Spielfläche in CSS-Pixeln: zwischen Frage oben und Eingabe unten
  flaeche: { x: number; y: number; w: number; h: number };
  heranruecken: boolean;      // Kamera rückt an mich heran, wenn ich dran bin
}

const STIL: Record<SzeneZustand['look'], Stil> = { a: 'kreis', b: 'sticker', c: 'blech' };
const SIGNAL = 0xe4ff1a;

const svgUrl = (s: string) => 'data:image/svg+xml;base64,' + btoa(String.fromCharCode(...new TextEncoder().encode(s)));

const HERZ = (voll: boolean) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-12 -11 24 22" width="48" height="44">
  <path d="M0 9 C -14 0 -11 -10 -5 -9 C -2 -9 0 -6 0 -5 C 0 -6 2 -9 5 -9 C 11 -10 14 0 0 9 Z" fill="${voll ? '#e5383b' : '#f3eadf'}" fill-opacity="${voll ? 1 : 0.55}" stroke="#2b1b14" stroke-width="2.4" stroke-linejoin="round"/>
  ${voll ? '<path d="M-6 -5 q-2 1 -2 4" stroke="#fff" stroke-opacity=".7" stroke-width="2" fill="none" stroke-linecap="round"/>' : ''}</svg>`;

export class Platz extends Phaser.Scene {
  private z!: SzeneZustand;
  private dpr = 1;

  constructor() { super('Platz'); }

  init(data: { zustand: SzeneZustand; dpr: number }) { this.z = data.zustand; this.dpr = data.dpr; }

  preload() {
    const z = this.z, stil = STIL[z.look];
    this.load.image('bg', `/bg/${z.look}.jpg`);
    const k = this.dpr * 1.6;
    for (const s of z.spieler) {
      const svg = figurSVG(s.aussehen, { pose: s.pose, ansicht: s.ich ? 'hinten' : 'vorne', stil, blick: s.ich ? 0 : blickZumBall(s, z) });
      this.load.svg('fig-' + s.id, svgUrl(svg), { width: 128 * k, height: 186 * k });
    }
    this.load.svg('ball', svgUrl(ballSVG({ nerv: z.nerv, stil, blick: -0.9, blickY: -0.7, lunte: z.lunte })), { width: 110 * k, height: 132 * k });
    this.load.svg('funke', svgUrl(funkeSVG()), { width: 40 * k, height: 40 * k });
    this.load.svg('herz1', svgUrl(HERZ(true)), { width: 24 * k, height: 22 * k });
    this.load.svg('herz0', svgUrl(HERZ(false)), { width: 24 * k, height: 22 * k });
  }

  create() {
    const z = this.z, cam = this.cameras.main;
    const W = this.scale.width / this.dpr, H = this.scale.height / this.dpr;
    cam.setZoom(this.dpr);
    cam.centerOn(W / 2, H / 2);

    // Hintergrund: füllt alles, Platzmitte liegt in der Spielfläche
    const bg = this.add.image(W / 2, 0, 'bg').setOrigin(0.5, 0);
    const bgScale = Math.max(W / bg.width, H / bg.height) * (z.look === 'a' ? 1.14 : 1.04);
    bg.setScale(bgScale);
    // Look A: Vereinsheim knapp unter der Frage, Eckfahne unten aus dem Bild
    if (z.look === 'a') bg.y = Math.min(0, z.flaeche.y - bg.displayHeight * 0.17);
    else bg.y = (H - bg.displayHeight) / 2;

    const f = z.flaeche;
    const n = z.spieler.length;
    const eng = f.h < 260;                       // offene Tastatur: flacher Kreis
    const basis = eng ? 0.7 : Math.min(1.2, f.h / 320);
    const skHinten = 0.66 * basis * 0.95, skVorne = (eng ? 0.86 : 1.06) * basis * 0.95;
    const kopfraum = 160 * skHinten + (eng ? 32 : 46);                    // Kopf und Herzen der hinteren Reihe
    const fussraum = 30;                                     // Namensschild unter mir
    const ry = Math.max(18, Math.min(125, (f.h - kopfraum - fussraum) / 2 - (eng ? 4 : 10)));
    const cy = f.y + kopfraum + ry;
    const cx = f.x + f.w / 2;
    const rx = Math.min(f.w / 2 - 58, 175);
    // Ich unten vorne (90°), die anderen gleichmäßig im Kreis
    const ichIdx = z.spieler.findIndex(s => s.ich);
    const pos = new Map<string, { x: number; y: number; s: number }>();
    z.spieler.forEach((s, i) => {
      const k = (i - ichIdx + n) % n;
      const winkel = Math.PI / 2 + (k / n) * Math.PI * 2;
      const x = cx + Math.cos(winkel) * rx, y = cy + Math.sin(winkel) * ry;
      const tiefe = (y - (cy - ry)) / (2 * ry);            // 0 hinten … 1 vorne
      const sk = s.ich ? skVorne : skHinten + (skVorne * 0.82 - skHinten) * tiefe;
      pos.set(s.id, { x, y, s: sk });
    });

    // Kreidelinie des letzten Passes
    if (z.passVon) {
      const a = pos.get(z.passVon)!, b = pos.get(z.spieler[ichIdx].id)!;
      const g = this.add.graphics().setDepth(1);
      const kurve = new Phaser.Curves.QuadraticBezier(new Phaser.Math.Vector2(a.x, a.y - 6), new Phaser.Math.Vector2((a.x + b.x) / 2, Math.min(a.y, b.y) - 70), new Phaser.Math.Vector2(b.x + 22, b.y - 14));
      const pts = kurve.getPoints(26);
      pts.forEach((p, i) => { if (i % 2 === 0 && i < pts.length - 2) { g.fillStyle(0xffffff, 0.25 + 0.6 * (i / pts.length)); g.fillCircle(p.x, p.y, 2.2); } });
    }

    for (const s of z.spieler) {
      const p = pos.get(s.id)!;
      const sc = p.s * s.aussehen.groesse;
      const tiefe = 10 + p.y;
      // Schatten zur Seite: Sonne steht tief links
      const schatten = this.add.ellipse(p.x + 14 * sc, p.y + 2, 70 * sc, 16 * sc, 0x16240e, z.look === 'a' ? 0.34 : 0.26).setDepth(tiefe - 1);
      schatten.setAngle(-4);
      if (s.dran) {
        const ring = this.add.ellipse(p.x, p.y + 1, 82 * sc, 24 * sc).setStrokeStyle(5, SIGNAL, 1).setDepth(tiefe - 0.5);
        this.add.ellipse(p.x, p.y + 1, 90 * sc, 28 * sc).setStrokeStyle(2.5, 0x1d2b10, 0.9).setDepth(tiefe - 0.6);
        ring.setFillStyle(SIGNAL, 0.18);
      }
      // Figur samt Nummer in einem Container, damit Sticker schräg kleben können
      const c = this.add.container(p.x, p.y + 12 * sc).setDepth(tiefe);
      const fig = this.make.image({ x: 0, y: 0, key: 'fig-' + s.id, add: false }).setOrigin(0.5, 172 / 186);
      fig.setScale((sc * 128) / fig.width);
      c.add(fig);
      const zahlFont = { a: 'Alfa Slab One', b: 'Bowlby One', c: 'Ultra' }[z.look];
      const farbe = hell(s.aussehen.trikot) ? '#1f2a44' : '#ffffff';
      if (s.ich) {
        // Name und Nummer auf dem Rücken
        const [rx2, ry2] = ANKER.ruecken;
        const px = rx2 * sc, py = (ry2 - 14) * sc;
        c.add(this.make.text({ x: px, y: py - 2 * sc, text: String(s.aussehen.nummer), add: false, style: { fontFamily: zahlFont, fontSize: `${Math.round(30 * sc * this.dpr)}px`, color: farbe, stroke: farbe === '#ffffff' ? '#2b1b14' : '#ffffff', strokeThickness: 2 * this.dpr } })
          .setOrigin(0.5).setScale(1 / this.dpr));
      } else if (s.pose !== 'jubeln' && s.pose !== 'panik') {
        const [bx2, by2] = ANKER.brust;
        c.add(this.make.text({ x: bx2 * sc, y: (by2 - 14) * sc, text: String(s.aussehen.nummer), add: false, style: { fontFamily: zahlFont, fontSize: `${Math.round(15 * sc * this.dpr)}px`, color: farbe } })
          .setOrigin(0.5).setScale(1 / this.dpr));
      }
      if (z.look === 'b') c.setAngle(((s.id.charCodeAt(0) * 37 + s.id.length * 11) % 9) - 4);
      // Herzen über dem Kopf
      const kopfY = p.y + 12 * sc + (ANKER.kopfOben - 14) * sc - 8;
      for (let h = 0; h < s.herzenMax; h++) {
        const hx = p.x + (h - (s.herzenMax - 1) / 2) * 17;
        const herz = this.add.image(hx, kopfY, h < s.herzen ? 'herz1' : 'herz0').setDepth(500 + tiefe);
        herz.setDisplaySize(17, 15.5);
      }
      // Namensschild unter den Füßen, im Stil des Looks
      const name = s.ich ? 'Du' : s.name;
      const basisStil = { fontFamily: 'Atkinson Hyperlegible Next', fontStyle: '800', fontSize: `${16 * this.dpr}px` };
      const stilJeLook: Record<string, Phaser.Types.GameObjects.Text.TextStyle> = {
        a: { color: '#ffffff', stroke: '#1c2a12', strokeThickness: 5 * this.dpr },
        b: { color: '#1f2a44', backgroundColor: '#fffaf0', padding: { x: 7 * this.dpr, y: 1 * this.dpr } },
        c: { color: '#fbf4e0', backgroundColor: '#b8241f', padding: { x: 8 * this.dpr, y: 1 * this.dpr } },
      };
      const dranStil = { color: '#1d2b10', backgroundColor: '#e4ff1a', padding: { x: 8 * this.dpr, y: 1 * this.dpr }, strokeThickness: 0 };
      const schild = this.add.text(p.x, p.y + 16, name, { ...basisStil, ...stilJeLook[z.look], ...(s.dran ? dranStil : {}) })
        .setOrigin(0.5, 0).setScale(1 / this.dpr).setDepth(600 + tiefe);
      if (z.look !== 'a' || s.dran) {
        const g = this.add.graphics().setDepth(599 + tiefe);
        g.lineStyle(2.5, s.dran ? 0x1d2b10 : z.look === 'b' ? 0x1f2a44 : 0x2b1b14, 1);
        g.setPosition(schild.x, schild.y);
        g.strokeRect(-schild.displayWidth / 2, 0, schild.displayWidth, schild.displayHeight);
        if (z.look === 'b') { schild.setAngle(-2); g.setAngle(-2); }
      }
      void schild;
    }

    // Ball am Fuß dessen, der dran ist
    const dran = z.spieler.find(s => s.dran)!;
    const dp = pos.get(dran.id)!;
    const bs = dp.s * 1.12;
    const bx = dp.x + 44 * bs, by = dp.y + 8;
    const glut = [0, 0.18, 0.34, 0.55][z.nerv];
    if (glut) {
      const g = this.add.circle(bx, by - 26 * bs, 54 * bs, 0xff6a1a, glut).setDepth(dp.y + 11).setBlendMode(Phaser.BlendModes.ADD);
      this.add.circle(bx, by - 26 * bs, 34 * bs, 0xffc23a, glut * 0.8).setDepth(dp.y + 11).setBlendMode(Phaser.BlendModes.ADD);
      void g;
    }
    this.add.ellipse(bx + 8 * bs, by + 1, 56 * bs, 12 * bs, 0x16240e, 0.35).setDepth(dp.y + 11);
    const ball = this.add.image(bx, by, 'ball').setOrigin(50 / 110, 90 / 132).setDepth(dp.y + 12);
    ball.setScale((110 * bs) / ball.width);
    ball.setAngle(-6);
    // Funke an der Luntenspitze
    const len = z.lunte, lx = 8 + 18 * len, ly = -44 - 26 * len;
    const rad = Phaser.Math.DegToRad(-6);
    const fx = bx + (lx * Math.cos(rad) - ly * Math.sin(rad)) * bs, fy = by + (lx * Math.sin(rad) + ly * Math.cos(rad)) * bs;
    this.add.image(fx, fy, 'funke').setDisplaySize(30 * bs * 1.6, 30 * bs * 1.6).setDepth(dp.y + 13).setBlendMode(Phaser.BlendModes.ADD);
    // ein paar Glutfunken und Qualm
    const rnd = new Phaser.Math.RandomDataGenerator(['zb']);
    for (let i = 0; i < 9; i++) {
      this.add.circle(fx + rnd.between(-14, 16), fy + rnd.between(-22, 6), rnd.realInRange(0.8, 2.2), i % 3 ? 0xffd23a : 0xfff3c0, 1).setDepth(dp.y + 14);
    }
    for (let i = 0; i < 4; i++) {
      this.add.circle(fx + 4 + i * 5, fy - 10 - i * 11, 5 + i * 3, 0xe8e2d6, 0.32 - i * 0.06).setDepth(dp.y + 9);
    }

    // Seltenheits-Meldung über dem, der zuletzt geantwortet hat
    if (z.meldung && !eng) {          // mit Tastatur ist die Meldung schon wieder weg: Platz ist knapp
      const p = pos.get(z.meldung.von)!;
      const sp = z.spieler.find(s => s.id === z.meldung!.von)!;
      const top = Math.max(f.y + (eng ? 34 : 48), p.y + (12 + ANKER.kopfOben - 14) * p.s * sp.aussehen.groesse - 30);
      const farben = { gewoehnlich: ['#fffaf0', '#2b1b14'], selten: ['#2f7fd6', '#ffffff'], extrem: ['#e5383b', '#ffffff'] }[z.meldung.stufe];
      const t = this.add.text(p.x, top, z.meldung.text, {
        fontFamily: 'Atkinson Hyperlegible Next', fontStyle: '800', fontSize: `${15 * this.dpr}px`, color: farben[1],
        backgroundColor: farben[0], padding: { x: 9 * this.dpr, y: 5 * this.dpr }, align: 'center',
      }).setOrigin(0.5, 1).setScale(1 / this.dpr).setDepth(900);
      const zm = z.heranruecken ? 1.08 : 1, rand = (W / 2 - t.displayWidth / 2 * zm - 10) / zm;
      t.x = Math.max(W / 2 - rand, Math.min(W / 2 + rand, p.x));
      const g = this.add.graphics().setDepth(899);
      g.fillStyle(0x2b1b14, 1);
      g.fillRoundedRect(t.x - t.displayWidth / 2 - 2.5, t.y - t.displayHeight - 2.5, t.displayWidth + 5, t.displayHeight + 5, 7);
      g.fillStyle(Phaser.Display.Color.HexStringToColor(farben[0]).color, 1);
      g.fillTriangle(p.x - 7, t.y - 1, p.x + 7, t.y - 1, p.x, t.y + 8);
      t.setBackgroundColor(farben[0]);
    }

    if (z.heranruecken) {
      cam.setZoom(this.dpr * 1.08);
      cam.centerOn(W / 2, H / 2 + f.h * 0.06);
    }
  }
}

function blickZumBall(s: SzeneSpieler, z: SzeneZustand): number {
  const i = z.spieler.indexOf(s), ich = z.spieler.findIndex(x => x.ich);
  const k = (i - ich + z.spieler.length) % z.spieler.length;
  const w = Math.PI / 2 + (k / z.spieler.length) * Math.PI * 2;
  return Math.max(-1, Math.min(1, -Math.cos(w) * 1.2));
}

function hell(hex: string): boolean {
  const n = parseInt(hex.slice(1), 16);
  return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 170;
}
