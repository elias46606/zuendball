// Die bewegte Spielszene für Look A. Zeigt nur, entscheidet nichts: der Spielleiter sagt, was passiert.
import Phaser from 'phaser';
import { figurSVG, ANKER, type Aussehen, type Pose } from '../art/figure';
import { ballSVG, funkeSVG } from '../art/ball';
import platzBild from '../assets/platz-a.jpg';
import { tischSVG, TISCH } from '../art/tisch';

export interface Figur { id: string; name: string; aussehen: Aussehen; herzen: number; herzenMax: number; ich?: boolean }
export interface Flaeche { x: number; y: number; w: number; h: number }
export type BlasenArt = 'tippen' | 'richtig' | 'selten' | 'extrem' | 'falsch' | 'info';

const POSEN: Pose[] = ['stehen', 'annehmen', 'passen', 'panik', 'jubeln', 'umfallen', 'bank'];
const SIGNAL = 0xe4ff1a;
const OL = 0x2b1b14;
const LUNTE = [1, 0.74, 0.5, 0.27];

const svgUrl = (s: string) => 'data:image/svg+xml;base64,' + btoa(String.fromCharCode(...new TextEncoder().encode(s)));
const HERZ = (voll: boolean) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-12 -11 24 22" width="48" height="44">
  <path d="M0 9 C -14 0 -11 -10 -5 -9 C -2 -9 0 -6 0 -5 C 0 -6 2 -9 5 -9 C 11 -10 14 0 0 9 Z" fill="${voll ? '#e5383b' : '#f3eadf'}" fill-opacity="${voll ? 1 : 0.55}" stroke="#2b1b14" stroke-width="2.4" stroke-linejoin="round"/>
  ${voll ? '<path d="M-6 -5 q-2 1 -2 4" stroke="#fff" stroke-opacity=".7" stroke-width="2" fill="none" stroke-linecap="round"/>' : ''}</svg>`;

interface Pos { x: number; y: number; s: number }
interface FigObj {
  d: Figur; c: Phaser.GameObjects.Container; fig: Phaser.GameObjects.Image; nummer: Phaser.GameObjects.Text;
  schatten: Phaser.GameObjects.Ellipse; ring: Phaser.GameObjects.Ellipse; ring2: Phaser.GameObjects.Ellipse;
  herzen: Phaser.GameObjects.Image[]; schild: Phaser.GameObjects.Text; rahmen: Phaser.GameObjects.Graphics;
  pose: Pose; pos: Pos; raus: boolean; phase: number; posenTimer?: Phaser.Time.TimerEvent; weg: boolean;
  blase?: { c: Phaser.GameObjects.Container; bis: number; art: BlasenArt };
}

export interface SpielStart { figuren: Figur[]; dpr: number; flaeche: Flaeche; reduziert: boolean }

export class Spiel extends Phaser.Scene {
  private dpr = 1;
  private reduziert = false;
  private f!: Flaeche;
  private W = 390; private H = 844;
  private figs = new Map<string, FigObj>();
  private reihenfolge: string[] = [];
  private bg!: Phaser.GameObjects.Image;
  private ball!: Phaser.GameObjects.Container;
  private ballBild!: Phaser.GameObjects.Image;
  private funke!: Phaser.GameObjects.Image;
  private glut1!: Phaser.GameObjects.Arc; private glut2!: Phaser.GameObjects.Arc;
  private ballSchatten!: Phaser.GameObjects.Ellipse;
  private rauch!: Phaser.GameObjects.Particles.ParticleEmitter;
  private funken!: Phaser.GameObjects.Particles.ParticleEmitter;
  private bs = 1;                 // Ballgröße
  private nerv = 0;
  private blickRechts = false;
  private dran = '';
  private fliegt = false;
  private ichDran = false;
  private kreide!: Phaser.GameObjects.Graphics;
  private knallLaeuft = false;
  private eng = false;
  private sieger?: string[];
  private tisch?: Phaser.GameObjects.Image;

  constructor() { super('Spiel'); }

  init(d: SpielStart) {
    this.dpr = d.dpr; this.reduziert = d.reduziert; this.f = d.flaeche;
    // Felder überleben scene.restart(): alles vom letzten Spiel vergessen
    this.figs.clear(); this.sieger = undefined; this.tisch = undefined;
    this.dran = ''; this.fliegt = false; this.knallLaeuft = false; this.nerv = 0; this.ichDran = false;
    this.reihenfolge = d.figuren.map((x) => x.id);
    this.registry.set('figuren', d.figuren);
  }

  preload() {
    const figuren = this.registry.get('figuren') as Figur[];
    this.load.image('bg', platzBild);
    const k = this.dpr * 1.25;
    for (const s of figuren) {
      for (const pose of POSEN) {
        const svg = figurSVG(s.aussehen, { pose, ansicht: s.ich && pose !== 'umfallen' && pose !== 'bank' ? 'hinten' : 'vorne', stil: 'kreis', blick: 0 });
        this.load.svg(`fig-${s.id}-${pose}`, svgUrl(svg), { width: 128 * k, height: 186 * k });
      }
      // Für den Sieger auf dem Tisch: jubeln, von vorne (auch ich)
      this.load.svg(`fig-${s.id}-sieg`, svgUrl(figurSVG(s.aussehen, { pose: 'jubeln', ansicht: 'vorne', stil: 'kreis', blick: 0 })), { width: 128 * k, height: 186 * k });
    }
    for (let n = 0; n < 4; n++) for (const r of [false, true]) {
      this.load.svg(`ball-${n}-${r ? 'r' : 'l'}`, svgUrl(ballSVG({ nerv: n as 0, stil: 'kreis', blick: r ? 0.9 : -0.9, blickY: -0.6, lunte: LUNTE[n] })), { width: 110 * k, height: 132 * k });
    }
    this.load.svg('funke', svgUrl(funkeSVG()), { width: 40 * k, height: 40 * k });
    this.load.svg('herz1', svgUrl(HERZ(true)), { width: 24 * k, height: 22 * k });
    this.load.svg('herz0', svgUrl(HERZ(false)), { width: 24 * k, height: 22 * k });
    this.load.svg('tisch', svgUrl(tischSVG()), { width: TISCH.w * k, height: TISCH.h * k });
  }

  create() {
    const figuren = this.registry.get('figuren') as Figur[];
    const cam = this.cameras.main;
    cam.setZoom(this.dpr);
    this.W = this.scale.width / this.dpr; this.H = this.scale.height / this.dpr;
    cam.centerOn(this.W / 2, this.H / 2);

    // kleine Texturen für Partikel
    const g = this.make.graphics({}, false);
    g.fillStyle(0xffffff); g.fillCircle(16, 16, 16); g.generateTexture('punkt', 32, 32); g.clear();
    g.fillStyle(0x8a4f22); g.lineStyle(3, OL); g.fillRoundedRect(2, 2, 22, 16, 5); g.strokeRoundedRect(2, 2, 22, 16, 5); g.generateTexture('leder', 26, 20); g.clear();
    g.fillStyle(0xffffff); g.fillRect(0, 0, 10, 14); g.generateTexture('schnipsel', 10, 14); g.clear();
    g.fillStyle(0xe5383b); g.lineStyle(2, OL); g.fillTriangle(0, 0, 14, 4, 4, 14); g.strokeTriangle(0, 0, 14, 4, 4, 14); g.generateTexture('herzsplitter', 16, 16);
    g.destroy();

    this.bg = this.add.image(this.W / 2, 0, 'bg').setOrigin(0.5, 0).setDepth(-10);
    this.kreide = this.add.graphics().setDepth(1);

    for (const s of figuren) this.baueFigur(s);

    // Ball
    this.ballSchatten = this.add.ellipse(0, 0, 56, 12, 0x16240e, 0.35);
    this.glut1 = this.add.circle(0, 0, 54, 0xff6a1a, 0).setBlendMode(Phaser.BlendModes.ADD);
    this.glut2 = this.add.circle(0, 0, 34, 0xffc23a, 0).setBlendMode(Phaser.BlendModes.ADD);
    this.ballBild = this.make.image({ x: 0, y: 0, key: 'ball-0-l', add: false }).setOrigin(50 / 110, 90 / 132);
    this.funke = this.make.image({ x: 0, y: 0, key: 'funke', add: false }).setBlendMode(Phaser.BlendModes.ADD);
    this.ball = this.add.container(0, 0, [this.glut1, this.glut2, this.ballBild, this.funke]);
    this.rauch = this.add.particles(0, 0, 'punkt', {
      emitting: false, lifespan: { min: 900, max: 1600 }, speedY: { min: -38, max: -20 }, speedX: { min: -6, max: 14 },
      scale: { start: 0.12, end: 0.55 }, alpha: { start: 0.38, end: 0 }, tint: 0xe8e2d6,
    });
    this.funken = this.add.particles(0, 0, 'punkt', {
      emitting: false, lifespan: { min: 180, max: 420 }, speed: { min: 30, max: 90 }, angle: { min: 200, max: 340 },
      gravityY: 160, scale: { start: 0.09, end: 0 }, tint: [0xffd23a, 0xfff3c0, 0xff8a1a], blendMode: 'ADD',
    });

    this.layout(this.f, this.W, this.H, true);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.tweens.killAll());
  }

  // ---------- Aufbau ----------

  private baueFigur(s: Figur) {
    const schatten = this.add.ellipse(0, 0, 70, 16, 0x16240e, 0.34).setAngle(-4);
    const ring2 = this.add.ellipse(0, 0, 90, 28).setStrokeStyle(2.5, 0x1d2b10, 0.9).setVisible(false);
    const ring = this.add.ellipse(0, 0, 82, 24).setStrokeStyle(5, SIGNAL, 1).setFillStyle(SIGNAL, 0.18).setVisible(false);
    const c = this.add.container(0, 0);
    const fig = this.make.image({ x: 0, y: 0, key: `fig-${s.id}-stehen`, add: false }).setOrigin(0.5, 172 / 186);
    const farbe = hell(s.aussehen.trikot) ? '#1f2a44' : '#ffffff';
    const nummer = this.make.text({ x: 0, y: 0, text: String(s.aussehen.nummer), add: false, style: {
      fontFamily: 'Alfa Slab One', fontSize: `${Math.round((s.ich ? 30 : 15) * this.dpr * 1.1)}px`, color: farbe,
      stroke: s.ich ? (farbe === '#ffffff' ? '#2b1b14' : '#ffffff') : undefined, strokeThickness: s.ich ? 2 * this.dpr : 0 } }).setOrigin(0.5);
    c.add([fig, nummer]);
    const herzen: Phaser.GameObjects.Image[] = [];
    for (let h = 0; h < s.herzenMax; h++) herzen.push(this.add.image(0, 0, h < s.herzen ? 'herz1' : 'herz0').setDisplaySize(17, 15.5));
    const schild = this.add.text(0, 0, s.ich ? 'Du' : s.name, {
      fontFamily: 'Atkinson Hyperlegible Next', fontStyle: '800', fontSize: `${16 * this.dpr}px`, color: '#ffffff',
      stroke: '#1c2a12', strokeThickness: 5 * this.dpr, padding: { x: 8 * this.dpr, y: 1 * this.dpr },
    }).setOrigin(0.5, 0).setScale(1 / this.dpr);
    const rahmen = this.add.graphics();
    this.figs.set(s.id, { d: s, c, fig, nummer, schatten, ring, ring2, herzen, schild, rahmen, pose: 'stehen', pos: { x: 0, y: 0, s: 1 }, raus: false, phase: Math.random() * 6, weg: false });
  }

  /** Neu anordnen, z. B. wenn die Tastatur aufgeht. */
  layout(f: Flaeche, W: number, H: number, sofort = false) {
    this.f = f; this.W = W; this.H = H;
    const cam = this.cameras.main;
    cam.setZoom(this.dpr * (this.ichDran && !this.reduziert ? 1.06 : 1));
    cam.centerOn(W / 2, H / 2 + (this.ichDran && !this.reduziert ? f.h * 0.05 : 0));
    const s = Math.max(W / this.bg.width, H / this.bg.height) * 1.14;
    this.bg.setScale(s).setPosition(W / 2, Math.min(0, f.y - this.bg.displayHeight * 0.17));
    if (this.sieger) { this.platziereSieger(); return; }

    const aktiv = this.reihenfolge.filter((id) => !this.figs.get(id)!.raus);
    const n = aktiv.length;
    const eng = (this.eng = f.h < 260);
    const basis = eng ? 0.7 : Math.min(1.2, f.h / 330);
    const skHinten = 0.66 * basis * 0.95, skVorne = (eng ? 0.8 : 0.96) * basis * 0.95;
    const kopfraum = 160 * skHinten + (eng ? 32 : 46);
    // Ich stehe vorne unten am Rand der Fläche; die anderen im Halbkreis dahinter.
    // So steht nie jemand so dicht hinter mir, dass sich Köpfe und Namen überdecken.
    const ichY = f.y + f.h - (eng ? 24 : 34);
    const ry = Math.max(16, Math.min(120, (ichY - (f.y + kopfraum)) / 2 - (eng ? 6 : 16)));
    const cy = f.y + kopfraum + ry, cx = f.x + f.w / 2;
    const rx = Math.min(f.w / 2 - 58, 175);
    const ichIdx = Math.max(0, aktiv.findIndex((id) => this.figs.get(id)!.d.ich));
    if (eng) {
      // Tastatur offen, wenig Höhe: alle in einer Reihe, ich etwas weiter vorn und größer
      const rand = 44, schritt = (f.w - 2 * rand) / Math.max(1, n - 1);
      const ichSlot = Math.round((n - 1) / 2);
      const yReihe = f.y + kopfraum - 6;
      const slots = Array.from({ length: n }, (_, j) => j).filter((j) => j !== ichSlot);
      aktiv.forEach((id, i) => {
        const k = (i - ichIdx + n) % n;
        const o = this.figs.get(id)!;
        // Bei vielen Leuten im Zickzack, damit sich Namen und Herzen nicht überdecken
        const zick = n > 6 ? 24 : 6;
        if (k === 0) o.pos = { x: rand + ichSlot * schritt, y: Math.min(f.y + f.h - 22, yReihe + 18), s: skVorne };
        else o.pos = { x: rand + slots[k - 1] * schritt, y: yReihe + ((slots[k - 1] % 2) ? 0 : -zick), s: skHinten * (n > 6 ? 0.9 : 1) };
      });
    } else if (n > 5) {
      // Viele Leute: hinten eine Reihe quer über den Platz, vorne links und rechts neben mir.
      // Reihenfolge bleibt der Kreis: von links vorne über hinten nach rechts vorne.
      const m = n - 1;
      const vorne = m <= 6 ? 2 : 4, hinten = m - vorne, proSeite = vorne / 2;
      const yHinten = f.y + kopfraum - 4;
      const rxBreit = Math.min(f.w / 2 - 40, 178);
      const sHinten = skHinten * (m > 6 ? 0.84 : 0.92);
      const plaetze: Pos[] = [];
      // neben mir: nah = fast auf meiner Höhe ganz außen, weiter = schräg dahinter
      const seite = (v: number, t: number): Pos => {
        const tief = proSeite === 1 ? 0.15 : t;
        return { x: cx + v * rxBreit * (0.96 - 0.24 * tief), y: ichY - 26 - (ichY - 26 - yHinten) * (0.1 + 0.42 * tief), s: skVorne * 0.74 - (skVorne * 0.74 - sHinten) * tief * 0.6 };
      };
      // links vorne: von nah (unten außen) nach weiter hinten
      for (let j = 0; j < proSeite; j++) {
        const t = proSeite === 1 ? 0.5 : j / (proSeite - 1);
        plaetze.push(seite(-1, t));
      }
      for (let j = 0; j < hinten; j++) {
        const t = hinten === 1 ? 0.5 : j / (hinten - 1);
        const x = cx - rxBreit * 0.86 + 2 * rxBreit * 0.86 * t;
        // leichter Bogen und versetzt, damit Namen nicht auf einer Linie kleben
        plaetze.push({ x, y: yHinten - Math.sin(Math.PI * t) * 10 + (j % 2 ? 14 : 0), s: sHinten });
      }
      for (let j = proSeite - 1; j >= 0; j--) {
        const t = proSeite === 1 ? 0.5 : j / (proSeite - 1);
        plaetze.push(seite(1, t));
      }
      aktiv.forEach((id, i) => {
        const k = (i - ichIdx + n) % n;
        const o = this.figs.get(id)!;
        o.pos = k === 0 ? { x: cx, y: ichY, s: skVorne } : plaetze[k - 1];
      });
    } else aktiv.forEach((id, i) => {
      const k = (i - ichIdx + n) % n;
      const o = this.figs.get(id)!;
      if (k === 0) { o.pos = { x: cx, y: ichY, s: skVorne }; return; }
      // die anderen gleichmäßig auf dem Bogen von links über hinten nach rechts
      const w = Math.PI * (0.92 + (1.16 * k) / n);
      const x = cx + Math.cos(w) * rx, y = cy + Math.sin(w) * ry;
      const tiefe = (y - (cy - ry)) / (2 * ry);
      o.pos = { x, y, s: skHinten + (skVorne * 0.8 - skHinten) * Math.max(0, tiefe) };
    });
    // Ausgeschiedene sitzen klein am linken Rand
    this.reihenfolge.filter((id) => this.figs.get(id)!.raus).forEach((id, i) => {
      this.figs.get(id)!.pos = { x: 30 + i * 34, y: f.y + f.h - 8, s: 0.42 };
    });
    for (const o of this.figs.values()) this.stelleFigur(o, sofort);
    if (!this.fliegt) this.legeBall(this.dran, sofort);
  }

  private stelleFigur(o: FigObj, sofort: boolean) {
    const p = o.pos, sc = p.s * o.d.aussehen.groesse, tiefe = 10 + p.y;
    const ziel = { x: p.x, y: p.y + 12 * sc };
    o.fig.setScale((sc * 128) / o.fig.width);
    o.c.setDepth(tiefe);
    if (sofort || this.reduziert) o.c.setPosition(ziel.x, ziel.y);
    else this.tweens.add({ targets: o.c, x: ziel.x, y: ziel.y, duration: 380, ease: 'Sine.easeInOut' });
    const [rx, ry] = o.d.ich ? ANKER.ruecken : ANKER.brust;
    o.nummer.setPosition(rx * sc, (ry - 14 - (o.d.ich ? 2 : 0)) * sc).setScale(sc / (this.dpr * 1.1));
    o.nummer.setVisible(!o.raus && (o.d.ich || (o.pose !== 'jubeln' && o.pose !== 'panik' && o.pose !== 'umfallen')));
    o.schatten.setPosition(p.x + 14 * sc, p.y + 2).setSize(70 * sc, 16 * sc).setDepth(tiefe - 1).setVisible(!o.raus);
    o.ring.setPosition(p.x, p.y + 1).setSize(82 * sc, 24 * sc).setDepth(tiefe - 0.5);
    o.ring2.setPosition(p.x, p.y + 1).setSize(90 * sc, 28 * sc).setDepth(tiefe - 0.6);
    const kopfY = p.y + 12 * sc + (ANKER.kopfOben - 14) * sc - 8;
    o.herzen.forEach((h, i) => {
      h.setPosition(p.x + (i - (o.herzen.length - 1) / 2) * 17, kopfY).setDepth(500 + tiefe).setVisible(!o.raus);
    });
    o.schild.setPosition(p.x, p.y + 16).setDepth(600 + tiefe).setVisible(!o.raus || true);
    if (o.raus) o.schild.setPosition(p.x, p.y + 2).setAlpha(0.8);
    this.zeichneSchild(o);
    if (o.blase) this.stelleBlase(o);
  }

  private zeichneSchild(o: FigObj) {
    const dran = o.d.id === this.dran && !o.raus;
    o.schild.setStyle({ color: dran ? '#1d2b10' : '#ffffff', backgroundColor: dran ? '#e4ff1a' : '', strokeThickness: dran ? 0 : 5 * this.dpr });
    o.rahmen.clear().setDepth(o.schild.depth - 1).setPosition(o.schild.x, o.schild.y);
    if (dran) { o.rahmen.lineStyle(2.5, 0x1d2b10, 1); o.rahmen.strokeRect(-o.schild.displayWidth / 2, 0, o.schild.displayWidth, o.schild.displayHeight); }
    o.ring.setVisible(dran); o.ring2.setVisible(dran);
  }

  private ballZiel(id: string) {
    const o = this.figs.get(id);
    if (!o) return { x: this.W / 2, y: this.f.y + this.f.h / 2, bs: 1 };
    // Ball liegt auf der Seite zur Platzmitte (sonst ragt er rechts aus dem Bild); bei mir kleiner
    const bs = o.pos.s * (o.d.ich ? 0.9 : 1.12);
    const seite = o.d.ich || o.pos.x <= this.W / 2 + 4 ? 1 : -1;
    return { x: o.pos.x + seite * (o.d.ich ? 50 : 44) * bs, y: o.pos.y + (o.d.ich ? 2 : 8), bs };
  }

  private legeBall(id: string, sofort: boolean) {
    if (!id) { this.ball.setVisible(false); this.ballSchatten.setVisible(false); return; }
    const z = this.ballZiel(id);
    this.bs = z.bs;
    this.ballBild.setScale((110 * z.bs) / this.ballBild.width);
    this.ball.setVisible(true); this.ballSchatten.setVisible(true);
    if (sofort || this.reduziert) this.ball.setPosition(z.x, z.y);
    else this.tweens.add({ targets: this.ball, x: z.x, y: z.y, duration: 300 });
    this.ballSchatten.setPosition(z.x + 8 * z.bs, z.y + 1).setSize(56 * z.bs, 12 * z.bs);
    this.setzeBallTiefe(z.y);
    this.stelleBallTeile();
  }

  private setzeBallTiefe(y: number) {
    this.ball.setDepth(y + 12); this.ballSchatten.setDepth(y + 11);
  }

  private stelleBallTeile() {
    const bs = this.bs, n = this.nerv;
    this.ballBild.setTexture(`ball-${n}-${this.blickRechts ? 'r' : 'l'}`).setScale((110 * bs) / this.ballBild.width);
    const len = LUNTE[n], lx = 8 + 18 * len, ly = -44 - 26 * len;
    this.funke.setPosition(lx * bs, (ly - 8) * bs).setDisplaySize(30 * bs * 1.6, 30 * bs * 1.6);
    const glut = [0, 0.18, 0.34, 0.55][n];
    this.glut1.setPosition(0, -24 * bs).setRadius(54 * bs).setFillStyle(0xff6a1a, glut);
    this.glut2.setPosition(0, -24 * bs).setRadius(34 * bs).setFillStyle(0xffc23a, glut * 0.8);
  }

  // ---------- Steuerung von außen ----------

  setzeHerzen(id: string, herzen: number) {
    const o = this.figs.get(id); if (!o) return;
    o.d.herzen = herzen;
    o.herzen.forEach((h, i) => h.setTexture(i < herzen ? 'herz1' : 'herz0').setDisplaySize(17, 15.5));
  }

  setzePose(id: string, pose: Pose, fuer?: number) {
    const o = this.figs.get(id); if (!o || o.raus) return;
    o.posenTimer?.remove();
    o.pose = pose;
    o.fig.setTexture(`fig-${id}-${pose}`);
    o.nummer.setVisible(o.d.ich || (pose !== 'jubeln' && pose !== 'panik' && pose !== 'umfallen'));
    if (fuer) o.posenTimer = this.time.delayedCall(fuer, () => this.setzePose(id, this.grundPose(id)));
  }

  private grundPose(id: string): Pose {
    if (id !== this.dran) return 'stehen';
    return this.nerv >= 3 ? 'panik' : 'annehmen';
  }

  setzeDran(id: string, ichDran: boolean, sofort = false) {
    const alt = this.dran;
    this.dran = id; this.ichDran = ichDran;
    for (const o of this.figs.values()) {
      this.zeichneSchild(o);
      if (o.d.id !== alt || o.d.id === id) if (!o.posenTimer || o.d.id === id) this.setzePose(o.d.id, this.grundPose(o.d.id));
    }
    if (!this.fliegt) this.legeBall(id, sofort);
    // Kamera rückt heran, wenn ich dran bin
    if (!this.reduziert) {
      const cam = this.cameras.main;
      cam.zoomTo(this.dpr * (ichDran ? 1.06 : 1), 420, 'Sine.easeInOut', true);
      cam.pan(this.W / 2, this.H / 2 + (ichDran ? this.f.h * 0.05 : 0), 420, 'Sine.easeInOut', true);
    }
  }

  setzeNerv(n: number) {
    n = Math.max(0, Math.min(3, Math.round(n)));
    if (n === this.nerv) return;
    this.nerv = n;
    this.stelleBallTeile();
    if (this.dran && !this.fliegt) this.setzePose(this.dran, this.grundPose(this.dran));
  }

  /** Sofort nach dem Absenden: ausholen, bevor der Spielleiter antwortet (gefühlt ohne Verzögerung). */
  ausholen(id: string) {
    this.setzePose(id, 'passen', 650);
    if (!this.reduziert) this.tweens.add({ targets: this.ball, angle: { from: -4, to: 8 }, duration: 90, yoyo: true });
  }

  /** Ball fliegt von → an. Steilpass fliegt hoch über den Übersprungenen. */
  passe(von: string, an: string, steil: boolean, ueber?: string): Promise<void> {
    return new Promise((fertig) => {
      this.setzePose(von, 'passen', 600);
      const a = this.ballZiel(von), b = this.ballZiel(an);
      this.blickRechts = b.x > a.x;
      this.stelleBallTeile();
      this.zeichneKreide(von, an, steil);
      if (this.reduziert) { this.dran = an; this.legeBall(an, true); fertig(); return; }
      this.fliegt = true;
      const hoehe = steil ? 150 : 70 + Math.abs(b.x - a.x) * 0.12;
      const dauer = steil ? 620 : 420;
      const start = { x: this.ball.x, y: this.ball.y };
      const ziel = b;
      if (ueber) this.setzePose(ueber, 'panik', 700);
      this.tweens.addCounter({
        from: 0, to: 1, duration: dauer, ease: 'Sine.easeInOut',
        onUpdate: (tw) => {
          const t = tw.getValue() ?? 0;
          const x = start.x + (ziel.x - start.x) * t, yb = start.y + (ziel.y - start.y) * t;
          const y = yb - Math.sin(Math.PI * t) * hoehe;
          this.bs = a.bs + (b.bs - a.bs) * t;
          this.ballBild.setScale((110 * this.bs) / this.ballBild.width);
          this.ball.setPosition(x, y).setAngle(-6 + t * (b.x > a.x ? 360 : -360));
          this.ballSchatten.setPosition(x + 8 * this.bs, yb + 1).setSize(56 * this.bs * (1 - 0.4 * Math.sin(Math.PI * t)), 12 * this.bs).setAlpha(0.35 - 0.2 * Math.sin(Math.PI * t));
          this.setzeBallTiefe(Math.max(yb, start.y, ziel.y) + 20);
        },
        onComplete: () => {
          this.fliegt = false;
          this.ball.setAngle(-6);
          this.blickRechts = false;
          this.legeBall(this.dran || an, true);
          this.setzePose(an, 'annehmen');
          this.tweens.add({ targets: this.figs.get(an)!.c, y: '+=4', duration: 80, yoyo: true });
          fertig();
        },
      });
    });
  }

  private zeichneKreide(von: string, an: string, steil: boolean) {
    const a = this.figs.get(von)!.pos, b = this.figs.get(an)!.pos;
    const g = this.kreide.clear().setAlpha(1);
    const kurve = new Phaser.Curves.QuadraticBezier(new Phaser.Math.Vector2(a.x, a.y - 6), new Phaser.Math.Vector2((a.x + b.x) / 2, Math.min(a.y, b.y) - (steil ? 120 : 60)), new Phaser.Math.Vector2(b.x + 22, b.y - 14));
    const pts = kurve.getPoints(26);
    pts.forEach((p, i) => { if (i % 2 === 0 && i < pts.length - 2) { g.fillStyle(steil ? 0xffffff : 0xffffff, 0.25 + 0.6 * (i / pts.length)); g.fillCircle(p.x, p.y, steil ? 2.8 : 2.2); } });
    this.tweens.add({ targets: g, alpha: 0, delay: 1400, duration: 900 });
  }

  /** Falsche Antwort: Fahne, Ball bleibt, kurzes Kopfschütteln. */
  fehlversuch(id: string) {
    const o = this.figs.get(id); if (!o) return;
    if (this.reduziert) return;
    this.tweens.add({ targets: o.c, angle: { from: -5, to: 5 }, duration: 70, yoyo: true, repeat: 2, onComplete: () => o.c.setAngle(0) });
    this.tweens.add({ targets: this.ball, x: '+=7', duration: 60, yoyo: true, repeat: 1 });
  }

  // ---------- Sprechblasen ----------

  blase(id: string, text: string, art: BlasenArt, zusatz?: string, dauer = 1800) {
    const o = this.figs.get(id); if (!o || (o.raus && art !== 'info')) return;
    o.blase?.c.destroy();
    const farben: Record<BlasenArt, [number, string]> = {
      tippen: [0xfffdf6, '#2b1b14'], richtig: [0xfffdf6, '#2b1b14'], info: [0xfffdf6, '#2b1b14'],
      selten: [0x2f7fd6, '#ffffff'], extrem: [0xe5383b, '#ffffff'], falsch: [0xfffdf6, '#8b1d1a'],
    };
    const [bg, fg] = farben[art];
    const stil = { fontFamily: 'Atkinson Hyperlegible Next', fontStyle: '800', fontSize: `${(art === 'tippen' ? 16 : 16) * this.dpr}px`, color: fg };
    const t = this.make.text({ x: 0, y: 0, text: art === 'tippen' ? text + '▍' : text, add: false, style: stil }).setScale(1 / this.dpr).setOrigin(0.5, 1);
    const teile: Phaser.GameObjects.GameObject[] = [];
    let w = t.displayWidth, h = t.displayHeight;
    let z: Phaser.GameObjects.Text | undefined;
    if (zusatz) {
      z = this.make.text({ x: 0, y: 0, text: zusatz, add: false, style: { ...stil, fontStyle: '700', fontSize: `${15 * this.dpr}px` } }).setScale(1 / this.dpr).setOrigin(0.5, 1);
      w = Math.max(w, z.displayWidth); h += z.displayHeight;
    }
    const px = 10, py = 5;
    const g = this.make.graphics({}, false);
    g.fillStyle(OL, 1).fillRoundedRect(-w / 2 - px - 2.5, -h - py * 2 - 2.5, w + px * 2 + 5, h + py * 2 + 5, 9);
    g.fillStyle(bg, 1).fillRoundedRect(-w / 2 - px, -h - py * 2, w + px * 2, h + py * 2, 7);
    g.fillStyle(OL, 1).fillTriangle(-9, 1, 9, 1, 0, 11);
    g.fillStyle(bg, 1).fillTriangle(-6, -1, 6, -1, 0, 7);
    teile.push(g);
    if (z) { z.setPosition(0, -py); t.setPosition(0, -py - z.displayHeight); teile.push(t, z); }
    else { t.setPosition(0, -py); teile.push(t); }
    if (art === 'falsch') {
      const s = this.make.graphics({}, false).lineStyle(2.5, 0x8b1d1a, 1);
      const y = t.y - t.displayHeight / 2;
      s.lineBetween(-t.displayWidth / 2 - 2, y, t.displayWidth / 2 + 2, y);
      teile.push(s);
    }
    const c = this.add.container(0, 0, teile).setDepth(950);
    c.setSize(w + px * 2, h + py * 2);
    o.blase = { c, bis: this.time.now + dauer, art };
    this.stelleBlase(o);
    if (!this.reduziert && art !== 'tippen') { c.setScale(0.6); this.tweens.add({ targets: c, scale: 1, duration: 160, ease: 'Back.easeOut' }); }
  }

  private stelleBlase(o: FigObj) {
    if (!o.blase) return;
    const p = o.pos, sc = p.s * o.d.aussehen.groesse;
    const kopf = p.y + 12 * sc + (ANKER.kopfOben - 14) * sc - 20;
    const c = o.blase.c;
    const halb = c.width / 2;
    const cam = this.cameras.main;
    const zm = cam.zoom / this.dpr;
    // in Bildschirm-Pixeln rechnen: Kamera kann herangezoomt sein
    const links = cam.worldView.x + 8 / zm + halb, rechts = cam.worldView.x + (this.W - 8) / zm - halb;
    const oben = cam.worldView.y + (this.f.y + 6) / zm + c.height;
    c.setPosition(Math.max(links, Math.min(rechts, p.x)), Math.max(oben, kopf));
  }

  // ---------- Knall ----------

  knall(id: string, raus: boolean, nochHerzen: number): Promise<void> {
    return new Promise((fertig) => {
      const o = this.figs.get(id)!;
      this.knallLaeuft = true;
      const cam = this.cameras.main;
      // 1) kurze Stille: Ball zittert heftig
      this.setzePose(id, 'panik');
      const zittern = this.reduziert ? null : this.tweens.add({ targets: this.ball, x: '+=3', duration: 40, yoyo: true, repeat: 8 });
      this.time.delayedCall(420, () => {
        zittern?.stop();
        const bx = this.ball.x, by = this.ball.y - 24 * this.bs;
        // 2) Explosion
        this.ball.setVisible(false); this.ballSchatten.setVisible(false);
        this.blasenWeg();
        this.dran = '';
        for (const f of this.figs.values()) this.zeichneSchild(f);
        if (!this.reduziert) { cam.flash(220, 255, 247, 220); cam.shake(420, 0.014); }
        const ring = this.add.circle(bx, by, 10, 0xfff3c0, 0.9).setDepth(990).setBlendMode(Phaser.BlendModes.ADD);
        this.tweens.add({ targets: ring, radius: 140, alpha: 0, duration: 520, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
        const wolke = this.add.particles(0, 0, 'punkt', {
          emitting: false, lifespan: { min: 900, max: 1800 }, speed: { min: 40, max: 160 }, scale: { start: 0.7, end: 2.2 },
          alpha: { start: 0.75, end: 0 }, tint: [0xd8d0c2, 0xb9b0a2, 0x8e877c], rotate: { min: 0, max: 360 },
        }).setDepth(980);
        wolke.explode(26, bx, by);
        const feuer = this.add.particles(0, 0, 'punkt', {
          emitting: false, lifespan: { min: 300, max: 700 }, speed: { min: 120, max: 320 }, scale: { start: 0.5, end: 0 },
          tint: [0xfff3c0, 0xffc23a, 0xff6a1a], blendMode: 'ADD',
        }).setDepth(985);
        feuer.explode(40, bx, by);
        const leder = this.add.particles(0, 0, 'leder', {
          emitting: false, lifespan: 1400, speed: { min: 160, max: 340 }, angle: { min: 200, max: 340 }, gravityY: 520,
          rotate: { start: 0, end: 540 }, scale: { start: 0.7, end: 0.5 },
        }).setDepth(986);
        leder.explode(7, bx, by);
        this.time.delayedCall(2400, () => { wolke.destroy(); feuer.destroy(); leder.destroy(); });

        // 3) Zeitlupe: Figur fliegt, Herz platzt
        if (!this.reduziert) this.tweens.timeScale = 0.38;
        this.setzePose(id, 'umfallen');
        o.ring.setVisible(false); o.ring2.setVisible(false);
        const herz = o.herzen[nochHerzen];
        if (herz) this.platzeHerz(herz);
        const richtung = o.pos.x < this.W / 2 ? -1 : 1;
        const start = { x: o.c.x, y: o.c.y };
        if (this.reduziert) {
          this.tweens.add({ targets: o.c, alpha: 0.2, duration: 400, yoyo: true, onComplete: () => this.nachKnall(o, raus, fertig, start) });
        } else {
          this.tweens.addCounter({
            from: 0, to: 1, duration: 1000, ease: 'Linear',
            onUpdate: (tw) => {
              const t = tw.getValue() ?? 0;
              o.c.setPosition(start.x + richtung * 150 * t, start.y - Math.sin(Math.PI * t * 0.9) * 190 + t * 40);
              o.c.setAngle(richtung * 600 * t);
              o.c.setScale(1 - 0.35 * t);
            },
            onComplete: () => { this.tweens.timeScale = 1; this.nachKnall(o, raus, fertig, start); },
          });
        }
      });
    });
  }

  private platzeHerz(herz: Phaser.GameObjects.Image) {
    const splitter = this.add.particles(0, 0, 'herzsplitter', {
      emitting: false, lifespan: 900, speed: { min: 60, max: 160 }, gravityY: 300, rotate: { start: 0, end: 360 }, scale: { start: 0.9, end: 0.4 },
    }).setDepth(1000);
    splitter.explode(8, herz.x, herz.y);
    this.time.delayedCall(1400, () => splitter.destroy());
    const zw = herz.scaleX;
    this.tweens.add({ targets: herz, scaleX: zw * 1.9, scaleY: zw * 1.9, alpha: 0, duration: 260, onComplete: () => {
      herz.setTexture('herz0').setDisplaySize(17, 15.5).setAlpha(1);
    } });
  }

  private nachKnall(o: FigObj, raus: boolean, fertig: () => void, start: { x: number; y: number }) {
    // Figur kommt zurück (oder setzt sich auf die Bank)
    o.c.setAngle(0).setScale(1).setAlpha(1);
    if (raus) {
      o.raus = true;
      o.fig.setTexture(`fig-${o.d.id}-bank`);
      o.pose = 'bank';
      o.c.setAlpha(0.85);
      this.layout(this.f, this.W, this.H);
    } else {
      o.c.setPosition(start.x, start.y - 260);
      this.setzePose(o.d.id, 'umfallen');
      this.tweens.add({ targets: o.c, y: start.y, duration: this.reduziert ? 1 : 520, ease: 'Bounce.easeOut', onComplete: () => this.setzePose(o.d.id, 'stehen') });
    }
    this.knallLaeuft = false;
    fertig();
  }

  /** Verbindung weg (halb durchsichtig, „weg“ am Schild) oder ganz raus (auf die Bank). */
  setzeStatus(id: string, weg: boolean, raus: boolean) {
    const o = this.figs.get(id); if (!o) return;
    if (raus && !o.raus) {
      o.raus = true; o.pose = 'bank';
      o.fig.setTexture(`fig-${o.d.id}-bank`);
      o.c.setAlpha(0.85);
      this.layout(this.f, this.W, this.H);
    }
    if (o.weg !== weg) {
      o.weg = weg;
      if (!o.raus) o.c.setAlpha(weg ? 0.45 : 1);
      o.schild.setText((o.d.ich ? 'Du' : o.d.name) + (weg ? ' · weg' : ''));
      this.zeichneSchild(o);
    }
  }

  /** Von der Bank zurück aufs Feld (Comeback mit einem Herz). */
  zurueck(id: string) {
    const o = this.figs.get(id); if (!o || !o.raus) return;
    o.raus = false; o.pose = 'stehen';
    o.fig.setTexture(`fig-${id}-stehen`);
    o.c.setAlpha(o.weg ? 0.45 : 1); o.schild.setAlpha(1);
    this.setzeHerzen(id, 1);
    this.layout(this.f, this.W, this.H);
    if (!this.reduziert) this.tweens.add({ targets: o.c, y: '-=26', duration: 240, yoyo: true, repeat: 2, delay: 400, ease: 'Quad.easeOut' });
  }

  /** Abpfiff: Sieger jubeln auf dem Vereinsheim-Tisch, die anderen treten ab. */
  siegerAufTisch(ids: string[]) {
    this.ball.setVisible(false); this.ballSchatten.setVisible(false);
    this.funken.stop(); this.rauch.stop();
    this.dran = ''; this.ichDran = false;
    this.blasenWeg();
    const cam = this.cameras.main;
    cam.zoomTo(this.dpr, 300, 'Sine.easeInOut', true);
    cam.pan(this.W / 2, this.H / 2, 300, 'Sine.easeInOut', true);
    const sieger = (this.sieger = ids.slice(0, 3));
    this.tisch = this.add.image(this.W / 2, 0, 'tisch').setOrigin(0.5, TISCH.platteY / TISCH.h);
    for (const o of this.figs.values()) {
      o.posenTimer?.remove();
      o.ring.setVisible(false); o.ring2.setVisible(false);
      if (!sieger.includes(o.d.id)) {
        for (const x of [o.c, o.schatten, o.schild, o.rahmen, ...o.herzen]) this.tweens.add({ targets: x, alpha: 0, duration: 300 });
        continue;
      }
      o.raus = false; o.pose = 'jubeln';
      o.fig.setTexture(`fig-${o.d.id}-sieg`);
      o.c.setAlpha(1).setAngle(0);
    }
    this.platziereSieger();
    if (this.reduziert) return;
    const konfetti = this.add.particles(0, 0, 'schnipsel', {
      emitting: false, lifespan: 3200, speedX: { min: -70, max: 70 }, speedY: { min: 40, max: 130 }, gravityY: 25,
      rotate: { start: 0, end: 720 }, scale: { min: 0.5, max: 0.9 }, tint: [0xffffff, 0xd8322f, 0x1f5fbf, 0x1b8a4a, 0xf2c230],
    }).setDepth(990);
    for (let i = 0; i < 10; i++) this.time.delayedCall(i * 160, () => konfetti.explode(12, Math.random() * this.W, -10));
  }

  /** Tisch und Sieger nach der aktuellen Größe stellen (auch nach Größenänderung). */
  private platziereSieger() {
    const sieger = this.sieger!, tisch = this.tisch!;
    const breite = Math.min(320, this.W * 0.8);
    tisch.setScale(breite / tisch.width);
    const sc = (sieger.length > 1 ? 0.92 : 1.08) * Math.min(1.1, this.H / 760);
    // Tisch im oberen Drittel, Kopf und Herzen der Sieger passen darüber
    const tischY = Math.max(80 + 165 * sc, this.H * 0.3);
    tisch.setPosition(this.W / 2, tischY).setDepth(9 + tischY);
    sieger.forEach((id, i) => {
      const o = this.figs.get(id); if (!o) return;
      this.tweens.killTweensOf(o.c);
      o.pos = { x: this.W / 2 + (i - (sieger.length - 1) / 2) * breite * 0.3, y: tischY - 12 * sc * o.d.aussehen.groesse, s: sc };
      this.stelleFigur(o, true);
      o.schild.setPosition(o.pos.x, tischY + 66 * (breite / TISCH.w)).setDepth(1000).setAlpha(1);
      this.zeichneSchild(o);
      o.nummer.setVisible(false);
      o.schatten.setVisible(false);
      if (!this.reduziert) this.tweens.add({ targets: o.c, y: '-=18', duration: 260, yoyo: true, repeat: -1, repeatDelay: 140 + i * 60, ease: 'Quad.easeOut' });
    });
  }

  /** Neue Runde: Ball ist wieder ganz, Lunte frisch. */
  neuerBall(dran: string, ichDran: boolean) {
    this.nerv = 0;
    this.blasenWeg();
    this.ball.setVisible(true).setAlpha(1);
    this.setzeDran(dran, ichDran, true);
    this.legeBall(dran, true);
    if (!this.reduziert) { this.ball.setScale(0.2); this.tweens.add({ targets: this.ball, scale: 1, duration: 360, ease: 'Back.easeOut' }); }
  }

  /** Alle Sprechblasen weg (Knall, neue Runde). */
  blasenWeg() {
    for (const o of this.figs.values()) if (o.blase) { o.blase.c.destroy(); o.blase = undefined; }
  }

  /** Frage leer gespielt: alle jubeln. */
  jubel() {
    this.ball.setVisible(false); this.ballSchatten.setVisible(false);
    this.dran = '';
    for (const f of this.figs.values()) this.zeichneSchild(f);
    for (const o of this.figs.values()) if (!o.raus) {
      this.setzePose(o.d.id, 'jubeln', 3000);
      if (!this.reduziert) this.tweens.add({ targets: o.c, y: '-=14', duration: 220, yoyo: true, repeat: 5, delay: Math.random() * 200, ease: 'Quad.easeOut' });
    }
    if (this.reduziert) return;
    const konfetti = this.add.particles(0, 0, 'schnipsel', {
      emitting: false, lifespan: 2600, speedX: { min: -80, max: 80 }, speedY: { min: 40, max: 140 }, gravityY: 30,
      rotate: { start: 0, end: 720 }, scale: { min: 0.5, max: 0.9 }, tint: [0xffffff, 0xd8322f, 0x1f5fbf, 0x1b8a4a, 0xf2c230],
    }).setDepth(990);
    for (let i = 0; i < 6; i++) this.time.delayedCall(i * 120, () => konfetti.explode(14, Math.random() * this.W, this.f.y - 10));
    this.time.delayedCall(3200, () => konfetti.destroy());
  }

  /** Mittelpunkt einer Figur in CSS-Pixeln (für HTML darüber). */
  bildschirm(id: string) {
    const o = this.figs.get(id); if (!o) return null;
    const cam = this.cameras.main, zm = cam.zoom / this.dpr;
    return { x: (o.pos.x - cam.worldView.x) * zm, y: (o.pos.y - cam.worldView.y) * zm };
  }

  update(time: number) {
    const t = time / 1000;
    for (const o of this.figs.values()) {
      if (o.raus) {
        // Auf der Bank: nur Sprechblasen (Reaktionen) mitführen
        if (o.blase) this.stelleBlase(o);
        if (o.blase && time > o.blase.bis) { const c = o.blase.c; o.blase = undefined; this.tweens.add({ targets: c, alpha: 0, duration: 200, onComplete: () => c.destroy() }); }
        continue;
      }
      const sc = o.pos.s * o.d.aussehen.groesse;
      const atmen = this.reduziert ? 0 : Math.sin(t * 2.1 + o.phase) * 0.012;
      if (!this.knallLaeuft || o.d.id !== this.dran) o.fig.setScale((sc * 128) / o.fig.width, ((sc * 128) / o.fig.width) * (1 + atmen));
      if (o.blase) this.stelleBlase(o);
      if (o.blase && o.blase.art !== 'tippen' && time > o.blase.bis) {
        const c = o.blase.c; o.blase = undefined;
        this.tweens.add({ targets: c, alpha: 0, duration: 200, onComplete: () => c.destroy() });
      }
    }
    // Ball: wird nervöser, glüht, zittert, qualmt
    if (this.ball.visible && !this.fliegt && !this.knallLaeuft && !this.reduziert) {
      const n = this.nerv;
      const amp = [0.6, 1.6, 3.2, 5.5][n], tempo = [1.4, 3, 7, 16][n];
      this.ball.setAngle(-6 + Math.sin(t * tempo) * amp);
      const z = this.ballZiel(this.dran);
      if (n >= 2) this.ball.setPosition(z.x + (Math.random() - 0.5) * (n === 3 ? 2.6 : 1), z.y + (Math.random() - 0.5) * (n === 3 ? 1.6 : 0));
      const flack = 0.85 + Math.random() * 0.3;
      this.funke.setScale(((30 * this.bs * 1.6) / this.funke.width) * flack);
      const glut = [0, 0.18, 0.34, 0.55][n] * (0.8 + 0.4 * Math.abs(Math.sin(t * (2 + n * 2))));
      this.glut1.setAlpha(glut ? 1 : 0).setFillStyle(0xff6a1a, glut);
    }
    if (this.ball.visible && !this.knallLaeuft) {
      // Funke an der Luntenspitze, in Weltkoordinaten
      const w = this.ball.getLocalTransformMatrix();
      const lx = this.funke.x, ly = this.funke.y;
      const wx = w.a * lx + w.c * ly + w.tx, wy = w.b * lx + w.d * ly + w.ty;
      if (Math.random() < 0.12 + this.nerv * 0.12) this.rauch.emitParticleAt(wx, wy, 1);
      if (Math.random() < 0.2 + this.nerv * 0.2) this.funken.emitParticleAt(wx, wy, 1 + (this.nerv >= 2 ? 1 : 0));
      this.rauch.setDepth(this.ball.depth - 2); this.funken.setDepth(this.ball.depth + 1);
    }
  }
}

function hell(hex: string): boolean {
  const n = parseInt(hex.slice(1), 16);
  return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 170;
}
